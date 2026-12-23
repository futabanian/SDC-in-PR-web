import { useCallback, useEffect, useState, type ComponentType } from 'react';
import { BackgroundWord, Logo, Tonbo } from './components/Chrome';
import DotNav from './components/DotNav';
import Intro from './components/Intro';
import Stage from './components/Stage';
import { useRoster, type Roster } from './hooks/useRoster';
import { useStageScale } from './hooks/useStageScale';
import { useSlideNav, type Gesture } from './hooks/useSlideNav';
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
  /** true: 共通の枠（1920×1080 の台紙・ロゴ・トンボ）を使わず、画面いっぱいに自由に描くページ */
  fullBleed?: boolean;
  Body: ComponentType<{ active: boolean; roster: Roster }>;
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
  const { index, goTo } = useSlideNav(IDS, ready, onGesture);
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
      <div className="deck" data-intro={intro !== 'done'}>
        <div className="deck-track" style={{ transform: `translateY(${-index * 100}%)` }}>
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
              >
                {fullBleed ? (
                  <Body active={active} roster={roster} />
                ) : (
                  <Stage scale={scale}>
                    {bg && <BackgroundWord name={bg} />}
                    <Body active={active} roster={roster} />
                    <Logo />
                    <Tonbo />
                  </Stage>
                )}
              </section>
            );
          })}
        </div>
      </div>
      {/* チームの紹介を開いているあいだと、名前が画面の端まで来るスマホの一覧では、ページ送りの点を隠す */}
      <div
        inert={!ready || !!team}
        className={`transition-opacity ${team ? 'duration-200' : 'duration-700'} ${ready && !team ? '' : 'opacity-0'} ${fullBleed ? 'max-md:hidden' : ''}`}
      >
        <DotNav items={SLIDES} index={index} onSelect={goTo} ink={fullBleed} />
      </div>
      {intro !== 'done' && <Intro scale={scale} onReveal={onReveal} onDone={onIntroDone} />}
    </div>
  );
}
