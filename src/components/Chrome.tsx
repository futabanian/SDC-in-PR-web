import type { ReactNode } from 'react';
import { delay } from '../lib/delay';

/** 四隅のトンボ（＋） */
export function Tonbo() {
  const pos = ['left-[75px] top-[75px]', 'right-[75px] top-[75px]', 'left-[75px] bottom-[75px]', 'right-[75px] bottom-[75px]'];
  return (
    <>
      {pos.map((p) => (
        <span key={p} aria-hidden className={`absolute ${p} h-[25px] w-[25px]`}>
          <span className="absolute left-0 top-1/2 h-[3px] w-full -translate-y-1/2 bg-sdc-4" />
          <span className="absolute left-1/2 top-0 h-full w-[3px] -translate-x-1/2 bg-sdc-4" />
        </span>
      ))}
    </>
  );
}

/**
 * SDC#2 ロゴ（各ページのヘッダー）。動かない版を使う。
 * アニメーション版だと、オープニングから切り替わって表示された瞬間に組み上がりが最初からやり直しになり、一瞬消える
 */
export function Logo() {
  return (
    <img
      src="/sdc2-logo-static.svg"
      alt="SDC#2"
      width={355}
      height={67}
      className="page-logo absolute left-[782px] top-[56px] h-[67px] w-[355px]"
    />
  );
}

/** 背景に薄く敷く大きな英字（public/bg/*.webp。npm run build:backgrounds で生成） */
export function BackgroundWord({ name }: { name: string }) {
  return (
    <img
      src={`/bg/${name}.webp`}
      alt=""
      aria-hidden
      decoding="async"
      className="pointer-events-none absolute left-[100px] top-[100px] h-[869px] w-[1720px] select-none"
    />
  );
}

/** 各ページ共通の見出し（タイトル＋リード文） */
export function Heading({ title, lead }: { title: string; lead: ReactNode }) {
  return (
    <>
      <h2
        className="reveal absolute inset-x-0 top-[150px] text-center font-title text-[124px] font-black leading-none tracking-[0.02em] text-sdc-6"
        style={delay(0)}
      >
        {title}
      </h2>
      <p
        className="reveal absolute inset-x-0 top-[326px] text-center font-title text-[52px] font-black leading-none text-sdc-6"
        style={delay(120)}
      >
        {lead}
      </p>
    </>
  );
}
