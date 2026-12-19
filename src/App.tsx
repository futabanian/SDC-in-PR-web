import { useCallback, useEffect, useState, type ComponentType } from 'react';
import { BackgroundWord, Logo, Tonbo } from './components/Chrome';
import DotNav from './components/DotNav';
import Intro from './components/Intro';
import Stage from './components/Stage';
import { useStageScale } from './hooks/useStageScale';
import { useSlideNav } from './hooks/useSlideNav';
import About from './slides/About';
import Entry from './slides/Entry';
import Prize from './slides/Prize';
import Schedule from './slides/Schedule';
import Teams from './slides/Teams';

type Slide = { id: string; label: string; bg?: string; Body: ComponentType<{ active: boolean }> };

// id に "-" は使わない（URL の #teams-xxx の "-" より前をページとして読むため）
const SLIDES: Slide[] = [
  { id: 'about', label: 'SDCとは？', bg: 'whatis', Body: About },
  { id: 'prize', label: '賞金・表彰', bg: 'prize', Body: Prize },
  { id: 'schedule', label: 'スケジュール', bg: 'schedule', Body: Schedule },
  { id: 'entry', label: '参加方法', bg: 'entry', Body: Entry },
  // TODO: 背景の英字 TEAMS の素材が届いたら bg: 'teams' を足す
  { id: 'teams', label: 'チーム一覧', Body: Teams },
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

  const { index, goTo } = useSlideNav(IDS, ready);
  const scale = useStageScale();

  // タブのタイトルを表示中のページに合わせる（1 ページ目はサイト名だけ）
  useEffect(() => {
    document.title = index === 0 ? SITE_TITLE : `${SLIDES[index].label} | SDC#2`;
  }, [index]);

  return (
    <div className="paper-noise h-full">
      <h1 className="sr-only">SDC#2 — Server Develop Camp in Player Realms</h1>
      {/* ページは縦に並び、表示中のページが画面に来るよう列ごと動かす。
          スクロールはホイール等を useSlideNav が受けて 1 ページ単位にしている */}
      <div className="deck" data-intro={intro !== 'done'}>
        <div className="deck-track" style={{ transform: `translateY(${-index * 100}%)` }}>
          {SLIDES.map(({ id, label, bg, Body }, i) => {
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
                <Stage scale={scale}>
                  {bg && <BackgroundWord name={bg} />}
                  <Body active={active} />
                  <Logo />
                  <Tonbo />
                </Stage>
              </section>
            );
          })}
        </div>
      </div>
      <div className={`transition-opacity duration-700 ${ready ? '' : 'pointer-events-none opacity-0'}`}>
        <DotNav items={SLIDES} index={index} onSelect={goTo} />
      </div>
      {intro !== 'done' && <Intro scale={scale} onReveal={onReveal} onDone={onIntroDone} />}
    </div>
  );
}
