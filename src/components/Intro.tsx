import { useCallback, useEffect, useState } from 'react';
import { STAGE_H, STAGE_W, stageScale } from '../hooks/useStageScale';
import Stage from './Stage';

/**
 * アクセス時のオープニング。
 *   0. 少しのあいだ無地の画面のまま待つ（読み込み直後にいきなり動き出さないように）
 *   1. 画面中央でロゴが組み上がり、その下に正式名称が 1 文字ずつ浮かび上がる
 *   2. ロゴが開いたページのロゴの位置へ飛んでいき、背景が晴れてページが現れる
 * クリック・キー・ホイールで 2 へ早送りできる。
 */

// 時間（ミリ秒）。START_DELAY 以外は、動き始めてからの時間
const START_DELAY = 500; // アクセスしてから動き始めるまで
const NAME_START = 450; // ロゴが組み上がり始めてすぐ名称も出し始める
const NAME_STEP = 16; // 1 文字ごとの間隔
const FLY_AT = 2400; // ロゴが飛び始める（2.5 秒前後でページ 1 へ）
const FLY_MS = 1000;
const REVEAL_AFTER = 300; // 飛び始めてからページの中身を出し始めるまで

// 紙のページのロゴ（Chrome.tsx の Logo）と同じ位置と大きさ。動かす前の基準にする
const LOGO = { left: 782, top: 56, width: 355, height: 67 };
const CENTER_Y = 470;
const CENTER_SCALE = 2.6;
// 組み上がるアニメーション付きのロゴ。アニメーションは画像を読み込んだ時点で始まるので、
// 待ち時間（START_DELAY）が終わってから <img> を置いて読み込ませる
const INTRO_LOGO_SRC = '/sdc2-logo.svg';
const centerShift = CENTER_Y - (LOGO.top + LOGO.height / 2);

/** page のロゴ（.page-logo）にぴったり重なる transform。チーム一覧だけロゴの場所が違うので、実物を測って決める */
function landingOn(page: string) {
  const r = document.querySelector(`#${page} .page-logo`)?.getBoundingClientRect();
  if (!r) return 'none';
  const scale = stageScale();
  const x = (r.left + r.width / 2 - window.innerWidth / 2) / scale + STAGE_W / 2 - (LOGO.left + LOGO.width / 2);
  const y = (r.top + r.height / 2 - window.innerHeight / 2) / scale + STAGE_H / 2 - (LOGO.top + LOGO.height / 2);
  return `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${(r.width / scale / LOGO.width).toFixed(4)})`;
}

// 頭文字（S・D・C と P・R）だけ色を変える
const NAME: { text: string; tone?: 'sdc' | 'pr' }[] = [
  { text: 'S', tone: 'sdc' },
  { text: 'erver ' },
  { text: 'D', tone: 'sdc' },
  { text: 'evelop ' },
  { text: 'C', tone: 'sdc' },
  { text: 'amp in ' },
  { text: 'P', tone: 'pr' },
  { text: 'layer ' },
  { text: 'R', tone: 'pr' },
  { text: 'ealms' },
];
const TONE = { sdc: 'text-sdc-3', pr: 'text-sdc-pink' } as const;

type Props = {
  scale: number;
  /** 開いたページの ID */
  page: string;
  /** ロゴが白いページか */
  white?: boolean;
  onReveal: () => void;
  onDone: () => void;
};

export default function Intro({ scale, page, white = false, onReveal, onDone }: Props) {
  const [started, setStarted] = useState(false);
  const [landing, setLanding] = useState<string | null>(null); // 飛び始めたら、着地の transform
  const flying = landing !== null;
  const fly = useCallback(() => setLanding(landingOn(page)), [page]);

  // 少し待ってから動き始め、決まった時間で飛ばす
  useEffect(() => {
    const t = window.setTimeout(() => setStarted(true), START_DELAY);
    return () => window.clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!started || flying) return;
    const t = window.setTimeout(fly, FLY_AT);
    return () => window.clearTimeout(t);
  }, [started, flying, fly]);

  // 操作されたら早送り
  useEffect(() => {
    if (flying) return;
    const skip = () => {
      setStarted(true);
      fly();
    };
    const opts = { once: true } as const;
    window.addEventListener('pointerdown', skip, opts);
    window.addEventListener('keydown', skip, opts);
    window.addEventListener('wheel', skip, opts);
    return () => {
      window.removeEventListener('pointerdown', skip);
      window.removeEventListener('keydown', skip);
      window.removeEventListener('wheel', skip);
    };
  }, [flying, fly]);

  // 飛び始めたら、少し遅れてページを出し、飛び終わったら消える
  useEffect(() => {
    if (!flying) return;
    const t1 = window.setTimeout(onReveal, REVEAL_AFTER);
    const t2 = window.setTimeout(onDone, FLY_MS + 100);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [flying, onReveal, onDone]);

  let charIndex = 0;

  return (
    <div
      aria-hidden
      className={`fixed inset-0 transition-[background-color] duration-[900ms] ease-out ${
        flying ? 'pointer-events-none bg-sdc-paper/0' : 'bg-sdc-paper'
      }`}
    >
      <Stage scale={scale}>
        {started && (
          <>
            <div
              className="absolute"
              style={{
                ...LOGO,
                transform: landing ?? `translateY(${centerShift}px) scale(${CENTER_SCALE})`,
                transition: `transform ${FLY_MS}ms cubic-bezier(0.7, 0, 0.2, 1)`,
              }}
            >
              <img
                src={INTRO_LOGO_SRC}
                alt=""
                className={`absolute h-full w-full ${white ? 'transition-opacity delay-300 duration-500' : ''} ${white && flying ? 'opacity-0' : ''}`}
              />
              {white && (
                <img
                  src="/sdc2-logo-static.svg"
                  alt=""
                  className={`absolute h-full w-full transition-opacity duration-500 [filter:brightness(0)_invert(1)] ${flying ? '' : 'opacity-0'}`}
                />
              )}
            </div>
            <p
              className={`absolute inset-x-0 top-[590px] whitespace-pre text-center font-mono text-[40px] font-bold tracking-[0.06em] text-sdc-5 transition-[opacity,transform] duration-500 ${
                flying ? '-translate-y-[20px] opacity-0' : ''
              }`}
            >
              {NAME.map(({ text, tone }) =>
                [...text].map((ch) => {
                  const i = charIndex++;
                  return (
                    <span
                      key={i}
                      className={`intro-char inline-block ${tone ? TONE[tone] : ''}`}
                      style={{
                        animationDelay: `${NAME_START + i * NAME_STEP}ms`,
                      }}
                    >
                      {ch}
                    </span>
                  );
                }),
              )}
            </p>
          </>
        )}
      </Stage>
    </div>
  );
}
