import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { teamTheme } from '../lib/teamPattern';

/**
 * チーム一覧（画面いっぱいの斜めの帯）。
 * 帯は輪のようにつながっていて、クリックしたチームが左から 2 番目へ回ってきて広がる。
 * 右端から出た帯は左端へ回り込む（同じ帯を左右に並べて描いて、切れ目を見せない）。
 * データは public/teams.json（npm run build:teams がスプレッドシートから作る）。
 * 開いたチームは URL の #teams-<リーダーの MCID など> に残るので、そのまま共有できる。
 */

type Player = { name: string; face: string };
type Team = { id: string; name: string; members: Player[]; testers: Player[] };

const SKEW = 18; // 度。帯は右に傾く
const TAN = Math.tan((SKEW * Math.PI) / 180);
const GAP = 8; // 帯と帯のすき間
const OPEN_MAX = 980; // 開いた帯の幅（上限）
const ANIM_MS = 750;

const slug = (id: string) => id.replace(/^team_/, '');
const teamLabel = (t: Team) => t.name || `${t.members[0]?.name ?? t.id} のチーム`;
const num = (i: number) => String(i + 1).padStart(2, '0');
const mod = (a: number, n: number) => ((a % n) + n) % n;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

// 傾いた帯の中で、文字などをまっすぐ立たせる
const UPRIGHT = `skewX(${SKEW}deg)`;

function useTeams() {
  const [teams, setTeams] = useState<Team[] | null>(null);
  useEffect(() => {
    fetch('/teams.json')
      .then((r) => (r.ok ? r.json() : { teams: [] }))
      .then((d: { teams: Team[] }) => setTeams(d.teams))
      .catch(() => setTeams([]));
  }, []);
  return teams;
}

/** 画面の大きさ（デザイン座標＝ 1920×1080 基準の単位で） */
function useViewport(scale: number) {
  const [size, setSize] = useState({ w: 1920, h: 1080 });
  useLayoutEffect(() => {
    const fit = () => setSize({ w: window.innerWidth / scale, h: window.innerHeight / scale });
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [scale]);
  return size;
}

/**
 * 回転量 rot と開き具合 amt を、目標値へなめらかに動かす。
 * rot: 何本ぶん左へ回したか（小数あり）。amt: 0 = 全部閉じている、1 = 1 本開いている
 */
function useRing(rot: number, amt: number) {
  const [now, setNow] = useState({ rot, amt });
  const current = useRef(now);

  useEffect(() => {
    const from = current.current;
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = ease(clamp01((t - start) / ANIM_MS));
      const next = { rot: from.rot + (rot - from.rot) * p, amt: from.amt + (amt - from.amt) * p };
      current.current = next;
      setNow(next);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [rot, amt]);

  return now;
}

export default function Teams({ active, scale }: { active: boolean; scale: number }) {
  const teams = useTeams();
  const view = useViewport(scale);
  const n = teams?.length ?? 0;

  const [selected, setSelected] = useState<string | null>(null);
  const [rot, setRot] = useState(0);
  // 別のページを見ているあいだは閉じた状態で表示する
  const open = active ? selected : null;
  const openIndex = teams && open ? teams.findIndex((t) => t.id === open) : -1;

  /** チームを開く（左から 2 番目まで、近いほうの向きに回す）。null で閉じる */
  const select = useCallback(
    (index: number | null, updateUrl = true) => {
      if (!teams) return;
      if (index === null) {
        setSelected(null);
        if (updateUrl) history.replaceState(null, '', '#teams');
        return;
      }
      const t = teams[index];
      setSelected(t.id);
      setRot((r) => {
        let d = mod(index - 1 - r, n);
        if (d > n / 2) d -= n;
        return r + d;
      });
      if (updateUrl) history.replaceState(null, '', `#teams-${slug(t.id)}`);
    },
    [teams, n],
  );

  // URL の #teams-xxx から開く
  useEffect(() => {
    if (!teams) return;
    const read = () => {
      const [page, key] = window.location.hash.slice(1).split('-', 2) as [string, string?];
      if (page !== 'teams') return;
      const i = teams.findIndex((t) => slug(t.id) === key);
      select(i >= 0 ? i : null, false);
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [teams, select]);

  // Esc で閉じる、← → で隣のチームへ
  useEffect(() => {
    if (!active || n === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') select(null);
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const base = openIndex >= 0 ? openIndex : mod(Math.round(rot), n);
        select(mod(base + (e.key === 'ArrowRight' ? 1 : -1), n));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, n, openIndex, rot, select]);

  const ring = useRing(rot, openIndex >= 0 ? 1 : 0);

  // ---- 帯の位置と幅 ----
  // 輪の位置 r（0 = 一番左）ごとに幅が決まり、開いた帯は位置 1 に来る。F(r) は左端からの距離
  const total = view.w; // 全部の帯で画面の横幅ちょうど
  const even = n > 0 ? total / n : total;
  const openW = n > 1 ? Math.min(OPEN_MAX, total * 0.58) : total;
  const closedW = n > 1 ? (total - openW) / (n - 1) : total;
  const wc = even + (closedW - even) * ring.amt;
  const wo = even + (openW - even) * ring.amt;
  const F = (r: number) => r * wc + (wo - wc) * clamp01(r - 1);
  const overhang = (TAN * view.h) / 2; // 傾きで上下の端がはみ出す量

  return (
    <div
      className="absolute left-0 top-0 origin-top-left"
      style={{ width: view.w, height: view.h, transform: `scale(${scale})` }}
    >
      {teams && n === 0 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-[24px] text-sdc-6">
          <p className="font-title text-[96px]">チーム一覧</p>
          <p className="font-title text-[44px] text-sdc-4">エントリー受付中！</p>
        </div>
      )}

      {teams?.map((t, i) => {
        const r = mod(i - ring.rot, n);
        const x = F(r);
        const w = F(r + 1) - F(r);
        // 右端からはみ出した帯は左端にも、左端からはみ出した帯は右端にも描く
        const copies = [0];
        if (x + w + overhang > total) copies.push(-total);
        if (x < overhang) copies.push(total);
        const isOpen = i === openIndex;
        return copies.map((dx) => (
          <Strip
            key={`${t.id}:${dx}`}
            team={t}
            index={i}
            x={x + dx}
            w={w}
            height={view.h}
            open={isOpen}
            amt={isOpen ? ring.amt : 0}
            decoy={dx !== 0}
            onClick={() => select(isOpen ? null : i)}
          />
        ));
      })}

      {/* 白いロゴと、何チームいるか */}
      <div className="pointer-events-none absolute bottom-[56px] left-[64px] flex items-end gap-[24px] drop-shadow-[0_2px_10px_rgba(0,20,26,.45)]">
        <img
          src="/sdc2-logo-static.svg"
          alt="SDC#2"
          width={300}
          height={56}
          className="h-[56px] w-[300px] [filter:brightness(0)_invert(1)]"
        />
        {n > 0 && (
          <p className="pb-[2px] font-label text-[26px] font-bold leading-none tracking-[0.16em] text-white">
            {n} TEAMS
          </p>
        )}
      </div>
    </div>
  );
}

type StripProps = {
  team: Team;
  index: number;
  x: number;
  w: number;
  height: number;
  open: boolean;
  amt: number;
  /** 回り込みのために描いた写し（読み上げやキー操作の対象にしない） */
  decoy: boolean;
  onClick: () => void;
};

function Strip({ team, index, x, w, height, open, amt, decoy, onClick }: StripProps) {
  const theme = teamTheme(team.id);
  const label = teamLabel(team);
  const text = theme.lightText ? 'text-white' : 'text-sdc-6';
  const shadow = { textShadow: `0 1px 8px ${theme.shade}88` };
  // 細い帯では名前を消す。開いていく帯では閉じたときの表示を消す
  const numOpacity = clamp01((w - GAP - 46) / 40) * (1 - amt);
  const nameOpacity = clamp01((w - GAP - 70) / 40) * (1 - amt);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-label={`${num(index)} ${label}`}
      aria-hidden={decoy || undefined}
      tabIndex={decoy ? -1 : undefined}
      className="group absolute top-0 overflow-hidden outline-none ring-inset ring-white focus-visible:ring-4"
      style={{ left: x, width: Math.max(0, w - GAP), height, transform: `skewX(-${SKEW}deg)` }}
    >
      {/* 柄。帯の傾きを打ち消して、模様がゆがまないようにする */}
      <svg
        aria-hidden
        className="absolute inset-y-0 h-full transition-[filter] duration-300 group-hover:brightness-110"
        style={{ left: -260, width: 'calc(100% + 520px)', transform: UPRIGHT }}
        dangerouslySetInnerHTML={{ __html: theme.svg }}
      />

      {/* 閉じているとき: 番号とチーム名（帯に沿った縦書き） */}
      <span
        className={`absolute left-1/2 top-[64px] font-label text-[30px] font-bold ${text}`}
        style={{ ...shadow, opacity: numOpacity, transform: `translateX(-50%) ${UPRIGHT}` }}
      >
        {num(index)}
      </span>
      <span
        className={`absolute left-1/2 top-1/2 max-h-[640px] overflow-hidden text-ellipsis whitespace-nowrap font-title text-[40px] leading-none [writing-mode:vertical-rl] ${text}`}
        style={{ ...shadow, opacity: nameOpacity, transform: `translate(-50%, -50%) ${UPRIGHT} rotate(${SKEW}deg)` }}
      >
        {label}
      </span>

      {/* 開いたとき: メンバー */}
      {open && (
        <div
          className="absolute left-1/2 top-1/2 w-max min-w-[520px] max-w-[760px] rounded-[20px] bg-white/85 px-[36px] py-[32px] text-left shadow-[0_10px_40px_rgba(0,20,26,.25)] backdrop-blur-[8px]"
          style={{
            opacity: clamp01(amt * 1.6 - 0.6),
            transform: `translate(-50%, calc(-50% + ${(1 - amt) * 24}px)) ${UPRIGHT}`,
          }}
        >
          <p className="flex items-baseline gap-[18px]">
            <span className="font-label text-[32px] font-bold text-sdc-4">{num(index)}</span>
            <span className="truncate font-title text-[48px] leading-tight text-sdc-6">{label}</span>
          </p>
          <ul className="mt-[26px] flex gap-[16px]">
            {team.members.map((p, i) => (
              <Member key={p.name} player={p} leader={i === 0} />
            ))}
          </ul>
          {team.testers.length > 0 && (
            <div className="mt-[22px] flex flex-wrap items-center gap-x-[18px] gap-y-[8px] border-t-2 border-sdc-1 pt-[18px]">
              <span className="font-label text-[16px] font-bold tracking-[0.2em] text-sdc-4">TESTER</span>
              {team.testers.map((p) => (
                <span key={p.name} className="flex items-center gap-[8px]">
                  <Face player={p} size={36} />
                  <span className="font-mono text-[18px] font-bold text-sdc-5">{p.name}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </button>
  );
}

function Face({ player, size }: { player: Player; size: number }) {
  return (
    <img
      src={`/faces/${player.face}.png`}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      className="rounded-[6px] shadow-[0_2px_6px_rgba(0,20,26,.25)] [image-rendering:pixelated]"
      style={{ width: size, height: size }}
    />
  );
}

function Member({ player, leader }: { player: Player; leader: boolean }) {
  // 長い MCID（最大 16 文字）でも枠に収まるよう文字を小さくする
  const size = Math.min(19, 124 / (player.name.length * 0.6));
  return (
    <li className="flex w-[124px] flex-col items-center">
      <Face player={player} size={92} />
      <span className="mt-[10px] whitespace-nowrap font-mono font-bold text-sdc-6" style={{ fontSize: size }}>
        {player.name}
      </span>
      {leader && <span className="mt-[3px] font-label text-[12px] font-bold tracking-[0.2em] text-sdc-4">LEADER</span>}
    </li>
  );
}
