import { useLayoutEffect, useState } from 'react';

export const STAGE_W = 1920;
export const STAGE_H = 1080;

/** 1920×1080 のデザイン座標をウィンドウに収める倍率 */
export const stageScale = () => Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);

export function useStageScale() {
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const fit = () => setScale(stageScale());
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  return scale;
}
