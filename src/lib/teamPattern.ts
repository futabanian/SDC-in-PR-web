/**
 * チームごとの柄（グラデーション＋幾何学模様）を、チーム ID から自動で作る。
 * 同じ ID からは毎回同じ柄ができ、ID が違えばほぼ必ず違う柄になる。
 *
 * 組み合わせの要素
 *   配色   … OKLCH で色相・明るさ・彩度・色の数（3〜5）・並び方（4 種）・向きを乱数で決める
 *   模様   … 下の PATTERNS から 1 つ（3 割の確率でもう 1 つ重ねる）。大きさ・線の太さ・角度も乱数
 *   仕上げ … 模様の消え方（上から／下から／中央だけ／全体）、ざらつきの有無
 */

// ---------- 乱数（ID から決まる） ----------
function hashSeed(str: string) {
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  return h1 >>> 0;
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rng = {
  next: () => number;
  range: (min: number, max: number) => number;
  int: (min: number, max: number) => number;
  pick: <T>(list: readonly T[]) => T;
  chance: (p: number) => boolean;
};

function makeRng(seed: string): Rng {
  const next = mulberry32(hashSeed(seed));
  const range = (min: number, max: number) => min + (max - min) * next();
  return {
    next,
    range,
    int: (min, max) => Math.floor(range(min, max + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    chance: (p) => next() < p,
  };
}

// ---------- 色（OKLCH → sRGB） ----------
function oklchToRgb(L: number, C: number, h: number) {
  const a = C * Math.cos((h * Math.PI) / 180);
  const b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const lin = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return lin.map((v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
}

/** 表示できない鮮やかさなら、色相と明るさを保ったまま彩度を下げる */
function oklchToHex(L: number, C: number, h: number) {
  let c = C;
  let rgb = oklchToRgb(L, c, h);
  while (c > 0 && rgb.some((v) => v < -0.001 || v > 1.001)) {
    c -= 0.005;
    rgb = oklchToRgb(L, c, h);
  }
  return `#${rgb.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')}`;
}

type Stop = { offset: number; L: number; color: string };

/**
 * 並び方: 暗→明（夕暮れ）／明→暗／中央が明るい（もや）／似た 2 色を行き来（さざなみ）
 * ※ 乱数を引く順番と回数を変えると全チームの柄が変わるので、変えるときは結果を見比べること
 */
function makePalette(r: Rng): Stop[] {
  const count = r.int(3, 5);
  const hue = r.range(0, 360);
  const drift = r.range(-90, 90); // 端から端までの色相の動き
  const chroma = r.range(0.03, 0.15);
  const scheme = r.pick(['rise', 'fall', 'haze', 'duo'] as const);
  const dark = r.range(0.2, 0.35);
  const light = r.range(0.8, 0.95);

  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    let L: number;
    if (scheme === 'rise') L = dark + (light - dark) * t;
    else if (scheme === 'fall') L = light - (light - dark) * t;
    else if (scheme === 'haze') L = dark + (light - dark) * (1 - Math.abs(t - 0.5) * 2);
    else L = (dark + light) / 2 + (i % 2 === 0 ? -0.13 : 0.13);
    // さざなみは隣り合う色相（15〜40 度差）だけを行き来させる。離れた色同士だと濁って見えるため
    const h = scheme === 'duo' ? hue + (i % 2) * Math.sign(drift) * (15 + (Math.abs(drift) / 90) * 25) : hue + drift * t;
    const c = chroma * (0.6 + 0.4 * Math.sin(t * Math.PI)); // 端は少し落ち着かせる
    return { offset: t, L, color: oklchToHex(L, c, ((h % 360) + 360) % 360) };
  });
}

// ---------- 模様 ----------
// 1 タイル分の SVG。線・塗りは currentColor。s: 基本の大きさ、w: 線の太さ
type Tile = { w: number; h: number; body: string };
type PatternFn = (s: number, w: number, r: Rng) => Tile;

const f = (n: number) => +n.toFixed(2);
const SQ3 = Math.sqrt(3);

const PATTERNS: Record<string, PatternFn> = {
  // 平行線（ハッチング）
  hatch: (s, w) => ({ w: s, h: s, body: `<rect width="${f(w)}" height="${s}" fill="currentColor"/>` }),
  // 太さの違う 2 本組の線
  pinstripe: (s, w) => ({
    w: s * 1.6,
    h: s,
    body: `<rect width="${f(w * 2)}" height="${s}" fill="currentColor"/><rect x="${f(w * 4)}" width="${f(w * 0.6)}" height="${s}" fill="currentColor"/>`,
  }),
  // 方眼
  grid: (s, w) => ({
    w: s,
    h: s,
    body: `<path d="M0 0H${s}M0 0V${s}" stroke="currentColor" stroke-width="${f(w)}" fill="none"/>`,
  }),
  // 網目（交差線）
  crosshatch: (s, w) => ({
    w: s,
    h: s,
    body: `<path d="M0 0L${s} ${s}M${s} 0L0 ${s}" stroke="currentColor" stroke-width="${f(w)}" fill="none"/>`,
  }),
  // 網点
  halftone: (s, w) => {
    const rad = f(Math.max(w * 0.9, s * 0.16));
    return {
      w: s,
      h: s,
      body: [`0 0`, `${s} 0`, `0 ${s}`, `${s} ${s}`, `${s / 2} ${s / 2}`]
        .map((p) => `<circle cx="${p.split(' ')[0]}" cy="${p.split(' ')[1]}" r="${rad}" fill="currentColor"/>`)
        .join(''),
    };
  },
  // 輪の網点
  rings: (s, w) => {
    const rad = f(s * 0.3);
    return {
      w: s,
      h: s,
      body: [
        [0, 0],
        [s, 0],
        [0, s],
        [s, s],
        [s / 2, s / 2],
      ]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${rad}" stroke="currentColor" stroke-width="${f(w)}" fill="none"/>`)
        .join(''),
    };
  },
  // 重なり合う円（七宝）
  shippo: (s, w) => {
    const h = s / 2;
    return {
      w: s,
      h: s,
      body: [
        [0, 0],
        [s, 0],
        [0, s],
        [s, s],
        [h, h],
      ]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${f(h * Math.SQRT2)}" stroke="currentColor" stroke-width="${f(w)}" fill="none"/>`)
        .join(''),
    };
  },
  // 波線
  waves: (s, w, r) => {
    const a = f(s * r.range(0.15, 0.35));
    return {
      w: s * 2,
      h: s,
      body: `<path d="M0 ${s / 2}Q${s / 2} ${f(s / 2 - a * 2)} ${s} ${s / 2}T${s * 2} ${s / 2}" stroke="currentColor" stroke-width="${f(w)}" fill="none"/>`,
    };
  },
  // 山形（ジグザグ）
  zigzag: (s, w, r) => {
    const a = f(s * r.range(0.2, 0.45));
    return {
      w: s,
      h: s,
      body: `<path d="M0 ${f(s / 2 + a / 2)}L${s / 2} ${f(s / 2 - a / 2)}L${s} ${f(s / 2 + a / 2)}" stroke="currentColor" stroke-width="${f(w)}" fill="none" stroke-linejoin="miter"/>`,
    };
  },
  // 菱形
  diamonds: (s, w, r) => {
    const h = f(s * r.range(1, 1.8));
    return {
      w: s,
      h,
      body: `<path d="M${s / 2} 0L${s} ${h / 2}L${s / 2} ${h}L0 ${h / 2}Z" stroke="currentColor" stroke-width="${f(w)}" fill="none"/>`,
    };
  },
  // 三角形の格子（鱗）
  triangles: (s, w) => {
    const h = f(s * (SQ3 / 2));
    return {
      w: s,
      h: f(h * 2),
      body: `<path d="M0 0H${s}M0 ${h}H${s}M0 0L${s / 2} ${h}L${s} 0M0 ${f(h * 2)}L${s / 2} ${h}L${s} ${f(h * 2)}" stroke="currentColor" stroke-width="${f(w)}" fill="none"/>`,
    };
  },
  // 亀甲（六角形）
  hexagons: (s, w) => {
    const a = s / 2; // 辺の長さ
    const h = f(a * SQ3);
    return {
      w: f(a * 3),
      h,
      body: `<path d="M0 ${f(h / 2)}L${f(a / 2)} 0H${f(a * 1.5)}L${f(a * 2)} ${f(h / 2)}L${f(a * 1.5)} ${h}H${f(a / 2)}ZM${f(a * 2)} ${f(h / 2)}H${f(a * 3)}" stroke="currentColor" stroke-width="${f(w)}" fill="none"/>`,
    };
  },
  // 青海波（重なる半円）
  seigaiha: (s, w, r) => {
    const rings = r.int(2, 4);
    const R = s / 2;
    const arcs = (cx: number, cy: number) =>
      Array.from({ length: rings }, (_, i) => {
        const rr = f((R * (rings - i)) / rings);
        return `M${f(cx - rr)} ${cy}A${rr} ${rr} 0 0 1 ${f(cx + rr)} ${cy}`;
      }).join('');
    return {
      w: s,
      h: R,
      body: `<path d="${arcs(R, R)}${arcs(0, R / 2)}${arcs(s, R / 2)}" stroke="currentColor" stroke-width="${f(w)}" fill="none"/>`,
    };
  },
  // トゥルシェ（四分円をつなぐ曲線）。配置もチームごとに変わる
  truchet: (s, w, r) => {
    const h = s / 2;
    let d = '';
    for (let y = 0; y < 2; y++)
      for (let x = 0; x < 2; x++) {
        const ox = x * s;
        const oy = y * s;
        d += r.chance(0.5)
          ? `M${ox + h} ${oy}A${h} ${h} 0 0 1 ${ox} ${oy + h}M${ox + s} ${oy + h}A${h} ${h} 0 0 0 ${ox + h} ${oy + s}`
          : `M${ox + h} ${oy}A${h} ${h} 0 0 0 ${ox + s} ${oy + h}M${ox} ${oy + h}A${h} ${h} 0 0 1 ${ox + h} ${oy + s}`;
      }
    return { w: s * 2, h: s * 2, body: `<path d="${d}" stroke="currentColor" stroke-width="${f(w)}" fill="none"/>` };
  },
  // 杉綾（ヘリンボーン）
  herringbone: (s, w) => ({
    w: s,
    h: s,
    body: `<path d="M0 0L${s / 2} ${s / 2}L0 ${s}M${s / 2} ${-s / 2}L${s} 0L${s / 2} ${s / 2}M${s} 0L${s / 2} ${s / 2}L${s} ${s}M${s / 2} ${s / 2}L${s} ${s}L${s / 2} ${f(s * 1.5)}" stroke="currentColor" stroke-width="${f(w)}" fill="none"/>`,
  }),
  // 入れ子の四角
  nested: (s, w, r) => {
    const n = r.int(2, 4);
    return {
      w: s,
      h: s,
      body: Array.from({ length: n }, (_, i) => {
        const inset = f((s / 2) * (i / n) + w);
        return `<rect x="${inset}" y="${inset}" width="${f(s - inset * 2)}" height="${f(s - inset * 2)}" stroke="currentColor" stroke-width="${f(w)}" fill="none"/>`;
      }).join(''),
    };
  },
  // 十字
  crosses: (s, w) => {
    const a = f(s * 0.2);
    const c = s / 2;
    return {
      w: s,
      h: s,
      body: `<path d="M${f(c - a)} ${c}H${f(c + a)}M${c} ${f(c - a)}V${f(c + a)}" stroke="currentColor" stroke-width="${f(w)}" stroke-linecap="round"/>`,
    };
  },
  // 同心円（大きな輪の連なり）
  concentric: (s, w, r) => {
    const n = r.int(3, 6);
    const c = s / 2;
    return {
      w: s,
      h: s,
      body: Array.from(
        { length: n },
        (_, i) => `<circle cx="${c}" cy="${c}" r="${f((c * (i + 1)) / n)}" stroke="currentColor" stroke-width="${f(w)}" fill="none"/>`,
      ).join(''),
    };
  },
};

export const PATTERN_NAMES = Object.keys(PATTERNS);

// ---------- 組み立て ----------
export type TeamTheme = {
  /** <svg> の中身（width/height は 100% で使う） */
  svg: string;
  /** 文字を白にするか（背景が暗いとき true） */
  lightText: boolean;
  /** 一番暗い色。文字の影などに使う */
  shade: string;
};

const cache = new Map<string, TeamTheme>();

export function teamTheme(seed: string): TeamTheme {
  const hit = cache.get(seed);
  if (hit) return hit;

  const r = makeRng(seed);
  const uid = `t${hashSeed(seed).toString(36)}`;
  const stops = makePalette(r);
  const meanL = stops.reduce((sum, s) => sum + s.L, 0) / stops.length;
  const lightText = meanL < 0.6;

  // グラデーションの向き（帯は縦長なので縦方向を多めに）
  const angle = r.pick([90, 90, 90, 270, 270, 60, 120, 0]);
  const rad = (angle * Math.PI) / 180;
  const gx = f(0.5 - Math.cos(rad) / 2);
  const gy = f(0.5 - Math.sin(rad) / 2);

  // 模様の色: 全体が暗ければ明るい線、明るければ暗い線
  const ink = meanL < 0.6 ? '#ffffff' : stops.reduce((a, b) => (a.L < b.L ? a : b)).color;

  const layer = (id: string, scaleMin: number, scaleMax: number, opacity: number) => {
    const name = r.pick(PATTERN_NAMES);
    const s = f(r.range(scaleMin, scaleMax));
    const w = f(r.range(0.6, Math.max(1, s * 0.12)));
    const tile = PATTERNS[name](s, w, r);
    const rot = f(r.pick([0, 0, 45, -45, 30, -30, 60, 15, 90]) + r.range(-4, 4));
    return {
      def: `<pattern id="${id}" width="${tile.w}" height="${tile.h}" patternUnits="userSpaceOnUse" patternTransform="rotate(${rot})">${tile.body}</pattern>`,
      rect: `<rect width="100%" height="100%" fill="url(#${id})" opacity="${f(opacity)}"/>`,
    };
  };

  const layers = [layer(`${uid}p1`, 7, 26, r.range(0.35, 0.7))];
  if (r.chance(0.3)) layers.push(layer(`${uid}p2`, 14, 48, r.range(0.15, 0.3)));

  // 模様の消え方
  const fade = r.pick(['down', 'up', 'band', 'full', 'down', 'up'] as const);
  const fadeStops = {
    down: '<stop offset="0" stop-color="#fff"/><stop offset="0.85" stop-color="#fff" stop-opacity="0"/>',
    up: '<stop offset="0.15" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/>',
    band: '<stop offset="0.1" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff"/><stop offset="0.9" stop-color="#fff" stop-opacity="0"/>',
    full: '<stop offset="0" stop-color="#fff" stop-opacity="0.85"/><stop offset="1" stop-color="#fff" stop-opacity="0.85"/>',
  }[fade];

  const grain = r.chance(0.35)
    ? `<filter id="${uid}g"><feTurbulence type="fractalNoise" baseFrequency="${f(r.range(0.6, 1.1))}" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 ${f(r.range(0.5, 0.9))} -0.35"/></filter>`
    : '';

  const svg =
    `<defs>` +
    `<linearGradient id="${uid}bg" x1="${gx}" y1="${gy}" x2="${f(1 - gx)}" y2="${f(1 - gy)}">` +
    stops.map((s) => `<stop offset="${f(s.offset)}" stop-color="${s.color}"/>`).join('') +
    `</linearGradient>` +
    `<linearGradient id="${uid}fade" x1="0" y1="0" x2="0" y2="1">${fadeStops}</linearGradient>` +
    `<mask id="${uid}m"><rect width="100%" height="100%" fill="url(#${uid}fade)"/></mask>` +
    layers.map((l) => l.def).join('') +
    grain +
    `</defs>` +
    `<rect width="100%" height="100%" fill="url(#${uid}bg)"/>` +
    `<g mask="url(#${uid}m)" color="${ink}">${layers.map((l) => l.rect).join('')}</g>` +
    (grain ? `<rect width="100%" height="100%" filter="url(#${uid}g)" opacity="0.5" style="mix-blend-mode:soft-light"/>` : '');

  const shade = stops.reduce((a, b) => (a.L < b.L ? a : b)).color;
  const theme = { svg, lightText, shade };
  cache.set(seed, theme);
  return theme;
}
