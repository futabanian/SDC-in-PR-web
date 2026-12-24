import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react';
import type { Roster } from '../hooks/useRoster';
import { layoutLineup } from '../lib/lineup';
import { EASE_OUT, enterFrom, flyFrom, landTitle, prefersReducedMotion } from '../lib/motion';
import { inkOf, loadTeamFont, TEAM_FONT, TEAM_TRACKING } from '../lib/teamFont';
import { labelOf, nameOf, type Player, type Team } from '../lib/teams';

/**
 * チーム一覧。画面いっぱいにチーム名を流し込み、名前のうしろにメンバーの顔を並べる。
 * 名前を押すと、その名前と顔がそのまま大きくなって紹介になる。上へスクロールか × で一覧へ戻る。
 * ほかのページと違って台紙（1920×1080）を使わず、実際の画面の大きさに合わせて組む。
 */

type Rects = { index: number; name: DOMRect; faces: DOMRect[] };

/** 名前と顔の、いまの位置と大きさ */
function measure(root: Element, index: number): Rects {
  const name = root.querySelector('[data-part="name"]')!.getBoundingClientRect();
  const faces = [...root.querySelectorAll('[data-part="face"]')].map((el) => el.getBoundingClientRect());
  return { index, name, faces };
}
function fly(root: Element, from: Rects) {
  flyFrom(root.querySelector('[data-part="name"]')!, from.name);
  root.querySelectorAll('[data-part="face"]').forEach((el, i) => from.faces[i] && flyFrom(el, from.faces[i], i * 25));
}

function useWindowSize() {
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const fit = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return size;
}

/** 書体が読み込めたか（読み込む前の幅で大きさを決めないため） */
function useTeamFont() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    loadTeamFont().finally(() => setReady(true));
  }, []);
  return ready;
}

type Props = { active: boolean; arriving: boolean; roster: Roster };

export default function Teams({ active, arriving, roster }: Props) {
  const { teams, open, setOpen, move } = roster;
  const { w, h } = useWindowSize();
  const fontReady = useTeamFont();
  const [hovered, setHovered] = useState<number | null>(null);

  // 画面の余白。大きな画面で 100px 前後、スマホで 20px
  const margin = Math.max(20, Math.min(w, h * 1.78) * 0.052);
  const bar = Math.max(26, Math.min(h * 0.052, w * 0.075)); // 上の列（ロゴなど）の高さ
  const lockup = Math.min(bar, w * 0.06); // ロゴと題の高さ。スマホでは人数まで 1 列に収まるように小さく

  const list = useRef<HTMLUListElement>(null);
  const itemAt = (i: number) => list.current?.children[i];

  // ---- 一覧の組み版: 名前の幅を測って、左右がぴったり揃うように並べる ----
  useLayoutEffect(() => {
    const el = list.current;
    if (!el || !teams?.length) return;
    const items = [...el.children] as HTMLElement[];
    items.forEach((c) => (c.style.fontSize = '100px'));
    const widths = items.map((c) => c.offsetWidth / 100);
    layoutLineup(widths, el.clientWidth, el.clientHeight, Math.min(h * 0.2, w * 0.16)).forEach((p, i) => {
      items[i].style.fontSize = `${p.size}px`;
      items[i].style.left = `${p.left}px`;
      items[i].style.top = `${p.top}px`;
    });
  }, [teams, w, h, fontReady]);

  // ---- ほかのページから来たとき、題が大きく現れてから上の列に収まる ----
  const root = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const listed = useRef(true);
  useLayoutEffect(() => {
    listed.current = open === null;
  }, [open]);
  useLayoutEffect(() => {
    if (arriving && listed.current) return landTitle(title.current!, root.current!);
  }, [arriving]);

  // ---- 一覧と紹介のあいだで、名前と顔を飛ばす ----
  const [openedFrom, setOpenedFrom] = useState<Rects | null>(null);
  const closedFrom = useRef<Rects | null>(null);
  const wasOpen = useRef(false);

  const onOpen = (i: number) => {
    const item = itemAt(i);
    setOpenedFrom(item ? measure(item, i) : null);
    setHovered(null);
    setOpen(i);
  };
  useLayoutEffect(() => {
    if (open === null && wasOpen.current && closedFrom.current) {
      const item = list.current?.children[closedFrom.current.index];
      if (item) {
        // 戻ってくるチームは最初から濃く、いちばん手前に。ほかのチームは遅れて出てくる（index.css）
        const front = { duration: 640 };
        item.animate([{ zIndex: 1 }, { zIndex: 1 }], front);
        item.firstElementChild!.animate([{ opacity: 1 }, { opacity: 1 }], front);
        fly(item, closedFrom.current);
      }
    }
    wasOpen.current = open !== null;
  }, [open]);

  useEffect(() => {
    if (!active || open === null) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, open, setOpen]);

  const people = teams?.reduce((sum, t) => sum + t.members.length, 0) ?? 0;
  const focused = hovered !== null ? teams?.[hovered] : undefined;

  return (
    // 地の水色は、ページではなく画面のほうに敷いてある（index.css の .deck-flood）
    <div
      ref={root}
      className="absolute inset-0 overflow-hidden text-sdc-6"
      style={
        {
          fontFamily: TEAM_FONT,
          '--enter': arriving ? 'calc(var(--travel) * 0.8)' : '300ms', // 題が収まりかけてから名前を出す
        } as CSSProperties
      }
    >
      {teams?.length === 0 && (
        <p className="absolute leading-none" style={{ left: margin, bottom: margin, fontSize: Math.min(h * 0.2, w * 0.11) }}>
          もうすぐ公開！
        </p>
      )}

      <ul
        ref={list}
        className="lineup absolute"
        data-focus={hovered !== null}
        data-open={open !== null}
        inert={open !== null}
        style={{
          left: margin,
          right: margin,
          top: margin * 0.7 + bar * 1.75,
          bottom: margin * 0.7,
        }}
        onPointerLeave={() => setHovered(null)}
      >
        {teams?.map((t, i) => (
          <li key={t.id} className="lineup-item absolute" data-on={hovered === i} style={{ '--i': i } as CSSProperties}>
            <button
              type="button"
              aria-label={`${labelOf(t)}（${t.members.map((p) => p.name).join('、')}）`}
              className="flex items-center whitespace-nowrap leading-[1.16] outline-none focus-visible:underline focus-visible:decoration-[0.08em] focus-visible:underline-offset-[0.12em]"
              onClick={() => onOpen(i)}
              onFocus={(e) => e.currentTarget.matches(':focus-visible') && setHovered(i)}
              onBlur={() => setHovered(null)}
              // enter ではなく move。紹介を閉じたとき、たまたまカーソルの下にあるチームを光らせない
              onPointerMove={(e) => {
                if (e.pointerType !== 'mouse' || hovered === i) return;
                setHovered(i);
                if (!prefersReducedMotion())
                  e.currentTarget.querySelectorAll('[data-part="face"]').forEach((el, k) => hop(el, k * 35));
              }}
            >
              <Name team={t} />
              <span className="flex" style={{ marginLeft: '0.22em', gap: '0.09em' }}>
                {t.members.map((p) => (
                  <Face key={p.name} player={p} size="0.8em" />
                ))}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {teams && open !== null && (
        <Profile
          teams={teams}
          index={open}
          from={openedFrom}
          closedFrom={closedFrom}
          w={w}
          h={h}
          margin={margin}
          top={margin * 0.7 + bar}
        />
      )}

      {/* 上の列: ロゴと題、いまの状態に合わせたひとこと */}
      <div
        className="lineup-bar absolute flex items-center justify-between"
        style={{ left: margin, right: margin, top: margin * 0.7, height: bar, fontSize: Math.max(13, lockup * 0.52) }}
      >
        <img
          src="/sdc2-logo-static.svg"
          alt="SDC#2"
          className="page-logo w-auto shrink-0 [filter:brightness(0)_invert(1)]"
          style={{ height: lockup }}
        />
        <h2
          ref={title}
          className={`shrink-0 whitespace-nowrap leading-none text-white transition-opacity duration-200 ${open !== null ? 'opacity-0' : ''}`}
          style={{ fontSize: lockup * 0.98, letterSpacing: `${TEAM_TRACKING}em`, marginLeft: '0.5em', marginRight: 'auto' }}
        >
          チーム一覧
        </h2>
        {open !== null ? (
          <div className="absolute right-0 flex" style={{ gap: bar * 0.5 }}>
            <Control label="前のチーム" size={bar} onClick={() => move(-1)} Icon={ArrowLeft} />
            <Control label="次のチーム" size={bar} onClick={() => move(1)} Icon={ArrowRight} />
            <Control label="一覧にもどる" size={bar} onClick={() => setOpen(null)} Icon={X} />
          </div>
        ) : (
          teams &&
          teams.length > 0 && (
            <p className="flex flex-wrap justify-end gap-x-[1em] whitespace-nowrap pl-[1em] leading-[1.1]">
              {focused
                ? focused.members.map((p) => <span key={p.name}>{p.name}</span>)
                : `${teams.length}組 ${people}名`}
            </p>
          )
        )}
      </div>
    </div>
  );
}

function hop(el: Element, delay = 0) {
  el.animate([{ transform: 'none' }, { transform: 'translateY(-11%)', easing: 'ease-in' }, { transform: 'none' }], {
    duration: 260,
    delay,
    easing: 'ease-out',
  });
}

/** 画面いっぱいの紹介。名前は横幅いっぱい、メンバーはその下に並ぶ */
function Profile({
  teams,
  index,
  from,
  closedFrom,
  w,
  h,
  margin,
  top,
}: {
  teams: Team[];
  index: number;
  /** 一覧でその名前と顔があった場所。URL から直接開いたときは null */
  from: Rects | null;
  /** 閉じるときに、ここへ最後の場所を書いて一覧へ渡す */
  closedFrom: RefObject<Rects | null>;
  w: number;
  h: number;
  margin: number;
  top: number;
}) {
  const root = useRef<HTMLDivElement>(null);
  // 画面に出ているチーム。切り替えのときは、前のチームが退場してから入れ替える
  const [shown, setShown] = useState(index);
  const direction = useRef<1 | -1>(1);
  const moved = useRef(false);

  const team = teams[shown];
  const images = team.images ?? [];
  const portrait = w < h;
  const stacked = portrait || images.length > 0;

  // 顔が画面の外に隠れている位置。並んで立つときは下、縦に積むときは左
  const hidden = useRef('');
  useLayoutEffect(() => {
    hidden.current = stacked ? 'translateX(-300%)' : 'translateY(130%)';
  }, [stacked]);

  // ---- 登場: 一覧から開いたときは名前と顔が飛んでくる。それ以外は顔が下からせり上がる ----
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    el.getAnimations({ subtree: true }).forEach((a) => a.cancel()); // 前のチームの退場を片付ける
    if (from && from.index === shown && !moved.current) {
      fly(el, from);
    } else {
      enterFrom(el.querySelector('[data-part="name"]')!, `translateX(${direction.current * 6}%)`);
      el.querySelectorAll('[data-part="face"]').forEach((f, i) => enterFrom(f, hidden.current, i * 45));
    }
    el.querySelectorAll('[data-part="text"]').forEach((t) =>
      t.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, delay: 320, fill: 'backwards' }),
    );
    const image = el.querySelector('[data-part="image"]');
    if (image && !prefersReducedMotion())
      image.animate([{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0)' }], {
        duration: 620,
        delay: 80,
        easing: EASE_OUT,
        fill: 'backwards',
      });
  }, [shown, from]);

  // ---- 切り替え: 顔が下へ引っ込んでから次のチームへ ----
  useEffect(() => {
    if (index === shown) return;
    const n = teams.length;
    direction.current = (index - shown + n) % n <= n / 2 ? 1 : -1;
    moved.current = true;
    const out = { duration: 170, easing: 'cubic-bezier(0.6, 0, 0.9, 0.4)', fill: 'forwards' } as const;
    if (!prefersReducedMotion()) {
      root.current
        ?.querySelectorAll('[data-part="face"]')
        .forEach((f) => f.animate({ transform: hidden.current }, out));
      root.current?.querySelectorAll('[data-part="name"], [data-part="text"]').forEach((e) => e.animate({ opacity: 0 }, out));
      root.current?.querySelector('[data-part="image"]')?.animate([{ clipPath: 'inset(0)' }, { clipPath: 'inset(100% 0 0 0)' }], out);
    }
    const timer = window.setTimeout(() => setShown(index), 170);
    return () => window.clearTimeout(timer);
  }, [index, shown, teams.length]);

  // ---- 閉じる: 最後の場所を一覧に渡す ----
  const shownRef = useRef(shown);
  useLayoutEffect(() => {
    shownRef.current = shown;
  }, [shown]);
  useLayoutEffect(() => {
    const el = root.current;
    return () => {
      if (el) closedFrom.current = measure(el, shownRef.current);
    };
  }, [closedFrom]);

  // ---- 名前: 横幅いっぱいまで大きく（短い名前は高さで止める） ----
  const boxW = w - margin * 2;
  const { main, suffix } = nameOf(team);
  const ink = inkOf(main);
  // のチーム は半分の大きさで、すこし空けて続く（Name）
  const inkRight = suffix ? ink.advance + 0.125 + inkOf(suffix).right / 2 : ink.right;
  const nameMax = h * (portrait ? 0.17 : images.length ? 0.22 : team.appeal ? 0.17 : 0.28);
  const nameSize = Math.min(nameMax, boxW / (inkRight - ink.left));
  const nameTop = top + h * 0.035;

  // ---- 名前から下: 文章・メンバー・画像を、同じ上端と下端（bodyTop / bottom）、同じ右端に揃える ----
  const space = Math.max(14, h * 0.035);
  const bodyTop = nameTop + nameSize * 1.15 + space;
  const bottom = stacked ? margin * 0.7 : 0;
  const bodyH = h - bodyTop - bottom;

  const count = Math.max(1, team.members.length);
  const longest = Math.max(...team.members.map((p) => p.name.length));
  const gap = stacked ? h * 0.01 : boxW * 0.018;
  // メンバー: ふだんは画面の下端に大きな顔を並べて立たせる。画像があるときと縦長の画面では縦に積む
  const stackH = portrait ? h * (images.length ? 0.28 : 0.55) : bodyH * 0.62;
  const face = stacked
    ? Math.min((stackH - gap * (count - 1)) / count, portrait ? w * (images.length ? 0.2 : 0.4) : h * 0.085)
    : Math.min((boxW - gap * (count - 1)) / count, h * 0.38);
  const membersH = face * count + gap * (count - 1);

  // 画像: ほかの画像は、メンバーの顔と同じ大きさの四角で下に並べる
  const thumb = images.length > 1 ? face : 0;
  const thumbsH = thumb ? thumb + gap : 0;
  const imageW = portrait ? boxW : Math.min(((bodyH - thumbsH) * 16) / 9, boxW * 0.62);
  const imageH = portrait ? (imageW * 9) / 16 : bodyH - thumbsH;
  const textW = images.length && !portrait ? boxW - imageW - margin * 0.6 : boxW;
  const textSize = Math.max(14, Math.min(h * 0.026, textW * 0.044));

  // MCID は全員同じ大きさ。いちばん長い名前（16 文字まで）が収まるように決める
  const label = stacked
    ? Math.min(face * 0.4, h * 0.04, (textW - face * 1.3) / (longest * 0.66 + 3.6))
    : Math.min(h * 0.03, face / (longest * 0.7));

  return (
    <div ref={root} className="absolute inset-0">
      <h2 className="absolute flex leading-[1.15]" style={{ left: margin - ink.left * nameSize, top: nameTop, fontSize: nameSize }}>
        <Name team={team} />
      </h2>

      {team.appeal && (
        <p
          data-part="text"
          className="absolute whitespace-pre-line font-body font-normal leading-[1.8] tracking-normal [word-break:auto-phrase]"
          // 1 行目の文字の頭を bodyTop に合わせる（行間の半分だけ上げる）
          style={{ left: margin, top: bodyTop - textSize * 0.45, width: textW, fontSize: textSize }}
        >
          {team.appeal}
        </p>
      )}

      {images.length > 0 && (
        <Images
          key={team.id}
          images={images}
          alt={labelOf(team)}
          width={imageW}
          height={imageH}
          thumb={thumb}
          gap={gap}
          style={{ right: margin, bottom: portrait ? bottom + membersH + space : bottom }}
        />
      )}

      <ul className={`absolute flex ${stacked ? 'flex-col' : ''}`} style={{ left: margin, bottom, gap }}>
        {team.members.map((p, i) => (
          <li
            key={p.name}
            className={stacked ? 'flex items-center' : 'flex flex-col-reverse justify-start'}
            style={{ gap: stacked ? face * 0.25 : label * 0.5, width: stacked ? undefined : face }}
          >
            <Face player={p} size={face} />
            <p
              data-part="text"
              className={`whitespace-nowrap leading-[1.3] ${stacked ? 'flex items-baseline gap-[0.6em]' : ''}`}
              style={{ fontSize: label }}
            >
              {i === 0 && <span className={`text-white ${stacked ? 'order-1 text-[0.7em]' : 'block'}`}>リーダー</span>}
              {p.name}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 作品の画像。2 枚以上あるときは、下に並ぶ小さな四角か、画像そのものを押して切り替える */
function Images({
  images,
  alt,
  width,
  height,
  thumb,
  gap,
  style,
}: {
  images: string[];
  alt: string;
  width: number;
  height: number;
  thumb: number;
  gap: number;
  style: CSSProperties;
}) {
  // prev は、次の画像がせり上がるあいだ後ろに残しておく
  const [{ at, prev }, setAt] = useState<{ at: number; prev: number | null }>({ at: 0, prev: null });
  const show = (i: number) => i !== at && setAt({ at: i, prev: at });
  const many = images.length > 1;
  return (
    <div data-part="image" className="absolute" style={{ ...style, width }}>
      <button
        type="button"
        disabled={!many}
        onClick={() => show((at + 1) % images.length)}
        aria-label={many ? `次の画像（${at + 1}/${images.length}）` : alt}
        className="relative block w-full overflow-hidden outline-none focus-visible:ring-4 focus-visible:ring-white"
        style={{ height }}
      >
        {prev !== null && <img src={images[prev]} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        <img
          key={at}
          src={images[at]}
          alt={alt}
          className={`absolute inset-0 h-full w-full object-cover ${prev !== null ? 'image-rise' : ''}`}
        />
      </button>
      {many && (
        <div className="flex" style={{ gap, marginTop: gap }}>
          {images.map((src, i) => (
            <button
              key={i}
              type="button"
              onClick={() => show(i)}
              aria-label={`画像 ${i + 1}`}
              aria-current={i === at}
              className={`outline-none transition-opacity duration-200 focus-visible:ring-4 focus-visible:ring-white ${
                i === at ? '' : 'opacity-40 hover:opacity-100'
              }`}
            >
              <img src={src} alt="" className="block object-cover" style={{ width: thumb, height: thumb }} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Name({ team }: { team: Team }) {
  const { main, suffix } = nameOf(team);
  const spacing = { letterSpacing: `${TEAM_TRACKING}em` }; // em は書いた要素の大きさで決まるので、それぞれに付ける
  return (
    <span data-part="name" className="inline-block whitespace-nowrap" style={spacing}>
      {main}
      {suffix && (
        <span className="ml-[0.25em] text-[0.5em]" style={spacing}>
          {suffix}
        </span>
      )}
    </span>
  );
}

function Face({ player, size }: { player: Player; size: number | string }) {
  return (
    <img
      data-part="face"
      src={`/faces/${player.face}.png`}
      alt=""
      draggable={false}
      className="block shrink-0 [image-rendering:pixelated]"
      style={{ width: size, height: size }}
    />
  );
}

function Control({
  label,
  size,
  onClick,
  Icon,
}: {
  label: string;
  size: number;
  onClick: () => void;
  Icon: typeof X;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="outline-none transition-colors hover:text-white focus-visible:text-white"
    >
      <Icon style={{ width: size, height: size }} strokeWidth={3} />
    </button>
  );
}
