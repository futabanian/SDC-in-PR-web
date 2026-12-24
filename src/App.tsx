import { useCallback, useEffect, useState, type ComponentType, type CSSProperties } from 'react';
import { BackgroundWord, Logo, Tonbo } from './components/Chrome';
import DotNav from './components/DotNav';
import Intro from './components/Intro';
import Stage from './components/Stage';
import { useRoster, type Roster } from './hooks/useRoster';
import { useStageScale } from './hooks/useStageScale';
import { useSlideNav, type Gesture } from './hooks/useSlideNav';
import { PASSAGE_MS, prefersReducedMotion } from './lib/motion';
import { labelOf } from './lib/teams';
import About from './slides/About';
import Entry from './slides/Entry';
import Prize from './slides/Prize';
import Schedule from './slides/Schedule';
import Teams from './slides/Teams';

type Slide = {
  id: string;
  label: string;
  bg?: string;
  /** true: 共通の枠（1920×1080 の台紙・ロゴ・トンボ）を使わず、水色の地の画面いっぱいに自由に描くページ */
  fullBleed?: boolean;
  /** arriving … ほかのページから移ってきたところか（直接開いたときは false） */
  Body: ComponentType<{ active: boolean; arriving: boolean; roster: Roster }>;
};

// id に "-" は使わない（URL の #teams-xxx の "-" より前をページとして読むため）
const SLIDES: Slide[] = [
  { id: 'about', label: 'SDCとは？', bg: 'whatis', Body: About },
  { id: 'prize', label: '賞金・表彰', bg: 'prize', Body: Prize },
  { id: 'schedule', label: 'スケジュール', bg: 'schedule', Body: Schedule },
  { id: 'entry', label: '参加方法', bg: 'entry', Body: Entry },
  { id: 'teams', label: 'チーム一覧', fullBleed: true, Body: Teams },
];
const IDS = SLIDES.map((s) => s.id);
const SITE_TITLE = 'SDC#2';

// 紙のページと水色のページのあいだには 1 画面ぶんの間（ま）がある。長めにかけて通り抜けながら、地の色を変える
const GAP_AT = SLIDES.findIndex((s) => s.fullBleed);
const TRAVEL_MS = { normal: 850, enter: PASSAGE_MS, leave: 1200 };
const travelMs = (from: number, to: number) => {
  if (!SLIDES[from].fullBleed === !SLIDES[to].fullBleed || prefersReducedMotion()) return TRAVEL_MS.normal;
  return SLIDES[to].fullBleed ? TRAVEL_MS.enter : TRAVEL_MS.leave;
};

export default function App() {
  // オープニング: 'playing' → ページを出す 'revealed' → 消える 'done'。動きを減らす設定なら飛ばす
  const [intro, setIntro] = useState<'playing' | 'revealed' | 'done'>(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'done' : 'playing',
  );
  const onReveal = useCallback(() => setIntro('revealed'), []);
  const onIntroDone = useCallback(() => setIntro('done'), []);
  const ready = intro !== 'playing';

  const roster = useRoster();
  const { teams, open, setOpen, move } = roster;
  const onGesture = useCallback(
    (g: Gesture, id: string) => {
      if (id !== 'teams' || open === null) return false;
      if (g === 'up') setOpen(null);
      else if (g !== 'down') move(g === 'right' ? 1 : -1);
      return true;
    },
    [open, setOpen, move],
  );
  const { index, from, goTo } = useSlideNav(IDS, travelMs, ready, onGesture);
  const scale = useStageScale();

  // タブのタイトルを表示中のページに合わせる（1 ページ目はサイト名だけ、チームを開いていればチーム名）
  const { id, label, fullBleed } = SLIDES[index];
  const team = id === 'teams' && open !== null ? teams?.[open] : undefined;
  useEffect(() => {
    document.title = index === 0 ? SITE_TITLE : `${team ? labelOf(team) : label} | SDC#2`;
  }, [index, label, team]);

  return (
    <div className="paper-noise h-full">
      <h1 className="sr-only">SDC#2 — Server Develop Camp in Player Realms</h1>
      {/* ページは縦に並び、表示中のページが画面に来るよう列ごと動かす。
          スクロールはホイール等を useSlideNav が受けて 1 ページ単位にしている */}
      <div
        className="deck"
        data-intro={intro !== 'done'}
        style={{ '--travel': `${from === null ? TRAVEL_MS.normal : travelMs(from, index)}ms` } as CSSProperties}
      >
        <div className="deck-flood" data-on={!!fullBleed} />
        <div className="deck-track" style={{ transform: `translateY(${-(index + (index >= GAP_AT ? 1 : 0)) * 100}%)` }}>
          {SLIDES.map(({ id, label, bg, fullBleed, Body }, i) => {
            const active = ready && i === index;
            return (
              <section
                key={id}
                id={id}
                aria-label={label}
                aria-hidden={!active}
                inert={!active}
                data-active={active}
                className="page"
                style={i >= GAP_AT ? { top: '100%' } : undefined}
              >
                {fullBleed ? (
                  <Body active={active} arriving={active && from !== null} roster={roster} />
                ) : (
                  <Stage scale={scale}>
                    {bg && <BackgroundWord name={bg} />}
                    <Body active={active} arriving={active && from !== null} roster={roster} />
                    <Logo />
                    <Tonbo />
                  </Stage>
                )}
              </section>
            );
          })}
        </div>
      </div>
      {/* チームの紹介を開いているあいだと、余白が狭くて点が顔に重なる画面の一覧では、ページ送りの点を隠す */}
      <div
        inert={!ready || !!team}
        className={`transition-opacity ${team ? 'duration-200' : 'duration-700'} ${ready && !team ? '' : 'opacity-0'} ${fullBleed ? 'dots-on-lineup' : ''}`}
      >
        <DotNav items={SLIDES} index={index} onSelect={goTo} ink={fullBleed} />
      </div>
      {intro !== 'done' && <Intro scale={scale} page={id} white={fullBleed} onReveal={onReveal} onDone={onIntroDone} />}
    </div>
  );
}
