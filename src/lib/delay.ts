import type { CSSProperties } from 'react';

/** 登場アニメーションの遅れ（ミリ秒）を .reveal / .grow-x / .grow-y に渡す style */
export const delay = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;
