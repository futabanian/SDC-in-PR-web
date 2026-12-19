import { useCallback, useEffect, useState } from 'react';
import { Heading } from '../components/Chrome';
import { CrownIcon } from '../components/Icons';
import { delay } from '../lib/delay';
import { teamTheme } from '../lib/teamPattern';

/**
 * チーム一覧。チームごとの斜めの帯が並び、クリックした帯が広がってメンバーが見える。
 * データは public/teams.json（npm run build:teams がスプレッドシートから作る）。
 * 開いたチームは URL の #teams-<リーダーの MCID など> に残るので、そのまま共有できる。
 */

type Player = { name: string; face: string };
type Team = { id: string; name: string; members: Player[]; testers: Player[] };

// 帯を並べる範囲（デザイン座標）と傾き
const ROW = { left: 190, top: 440, width: 1540, height: 510 };
const SKEW = 18; // 度。帯は右に傾く
const GAP = 10;
const OPEN_W = 860; // 開いた帯の幅

const slug = (id: string) => id.replace(/^team_/, '');
const teamLabel = (t: Team) => t.name || `${t.members[0]?.name ?? t.id} のチーム`;
const num = (i: number) => String(i + 1).padStart(2, '0');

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

export default function Teams({ active }: { active: boolean }) {
  const teams = useTeams();
  const [selected, setOpen] = useState<string | null>(null);
  // 別のページを見ているあいだは閉じた状態で表示する
  const open = active ? selected : null;

  // URL の #teams-xxx と開いているチームを合わせる
  useEffect(() => {
    if (!teams) return;
    const read = () => {
      const [page, key] = window.location.hash.slice(1).split('-', 2) as [string, string?];
      if (page !== 'teams') return;
      setOpen(teams.find((t) => slug(t.id) === key)?.id ?? null);
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [teams]);

  const select = useCallback((id: string | null) => {
    setOpen(id);
    history.replaceState(null, '', id ? `#teams-${slug(id)}` : '#teams');
  }, []);

  // Esc で閉じる
  useEffect(() => {
    if (!active || !open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && select(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, open, select]);

  const n = teams?.length ?? 0;
  // 開いた帯が OPEN_W になるよう、閉じた帯との伸び率の比を決める
  const closedW = n > 1 ? (ROW.width - GAP * (n - 1) - OPEN_W) / (n - 1) : OPEN_W;
  const openGrow = OPEN_W / Math.max(closedW, 1);

  return (
    <>
      <Heading
        title="チーム一覧"
        lead={
          teams === null ? (
            '読み込み中…'
          ) : n === 0 ? (
            'エントリー受付中！'
          ) : (
            <>
              <span className="text-sdc-4">{n}チーム</span>がエントリー中！
            </>
          )
        }
      />

      <div
        className="absolute flex"
        style={{ ...ROW, gap: GAP, transform: `skewX(-${SKEW}deg)` }}
      >
        {teams?.map((t, i) => (
          <Strip
            key={t.id}
            team={t}
            index={i}
            open={open === t.id}
            someOpen={open !== null}
            grow={open === t.id ? openGrow : 1}
            onClick={() => select(open === t.id ? null : t.id)}
          />
        ))}
      </div>
    </>
  );
}

type StripProps = {
  team: Team;
  index: number;
  open: boolean;
  someOpen: boolean;
  grow: number;
  onClick: () => void;
};

function Strip({ team, index, open, someOpen, grow, onClick }: StripProps) {
  const theme = teamTheme(team.id);
  const label = teamLabel(team);
  const text = theme.lightText ? 'text-white' : 'text-sdc-6';
  const shadow = { textShadow: `0 1px 6px ${theme.shade}66` };

  return (
    // 伸び縮みは外側、登場アニメーション（.reveal）は内側に分ける（transition が打ち消し合わないように）
    <div
      className="group relative min-w-0 transition-[flex-grow] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
      style={{ flexGrow: grow, flexBasis: 0 }}
    >
      <button
        type="button"
        onClick={onClick}
        aria-expanded={open}
        aria-label={`${num(index)} ${label}`}
        className="reveal absolute inset-0 overflow-hidden rounded-[10px] outline-none ring-sdc-pink ring-offset-2 ring-offset-sdc-paper transition-[box-shadow,filter] duration-300 hover:brightness-110 focus-visible:ring-4"
        style={{ ...delay(250 + index * 45), boxShadow: open ? '0 18px 40px rgba(0,20,26,.28)' : undefined }}
      >
        {/* 柄。帯の傾きを打ち消して、模様がゆがまないようにする */}
        <svg
          aria-hidden
          className="absolute inset-y-0 left-[-120px] right-[-120px] h-full"
          style={{ width: 'calc(100% + 240px)', transform: UPRIGHT }}
          dangerouslySetInnerHTML={{ __html: theme.svg }}
        />

        {/* 閉じているとき: 番号とチーム名（帯に沿った縦書き） */}
        <span
          className={`absolute left-1/2 top-[22px] font-label text-[26px] font-bold transition-opacity duration-300 ${text} ${
            open ? 'opacity-0' : ''
          }`}
          style={{ ...shadow, transform: `translateX(-50%) ${UPRIGHT}` }}
        >
          {num(index)}
        </span>
        <span
          className={`absolute left-1/2 top-1/2 max-h-[380px] overflow-hidden text-ellipsis whitespace-nowrap font-title text-[30px] leading-none transition-opacity duration-300 [writing-mode:vertical-rl] ${text} ${
            open || (someOpen && !open) ? 'opacity-0' : ''
          }`}
          style={{ ...shadow, transform: `translate(-50%, -50%) ${UPRIGHT} rotate(${SKEW}deg)` }}
        >
          {label}
        </span>

        {/* 開いたとき: メンバー */}
        <div
          className={`absolute left-1/2 top-1/2 w-[720px] rounded-[18px] bg-white/85 px-[30px] py-[28px] text-left shadow-[0_8px_30px_rgba(0,20,26,.18)] backdrop-blur-[6px] transition-[opacity,transform] duration-500 ${
            open ? 'opacity-100 delay-200' : 'pointer-events-none opacity-0'
          }`}
          style={{ transform: `translate(-50%, ${open ? '-50%' : '-46%'}) ${UPRIGHT}` }}
          aria-hidden={!open}
        >
          <p className="flex items-baseline gap-[18px]">
            <span className="font-label text-[30px] font-bold text-sdc-4">{num(index)}</span>
            <span className="truncate font-title text-[44px] leading-tight text-sdc-6">{label}</span>
          </p>
          <ul className="mt-[22px] flex justify-between">
            {team.members.map((p, i) => (
              <Member key={p.name} player={p} leader={i === 0} />
            ))}
            {Array.from({ length: Math.max(0, 5 - team.members.length) }, (_, i) => (
              <li key={`empty-${i}`} className="w-[128px]" aria-hidden />
            ))}
          </ul>
          {team.testers.length > 0 && (
            <div className="mt-[20px] flex items-center gap-[16px] border-t-2 border-sdc-1 pt-[16px]">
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
      </button>
    </div>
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
  const size = Math.min(19, 128 / (player.name.length * 0.6));
  return (
    <li className="relative flex w-[128px] flex-col items-center">
      {leader && <CrownIcon className="absolute -top-[22px] h-[20px] w-[52px]" />}
      <Face player={player} size={88} />
      <span className="mt-[10px] whitespace-nowrap font-mono font-bold text-sdc-6" style={{ fontSize: size }}>
        {player.name}
      </span>
      {leader && <span className="mt-[2px] font-label text-[12px] font-bold tracking-[0.2em] text-sdc-4">LEADER</span>}
    </li>
  );
}
