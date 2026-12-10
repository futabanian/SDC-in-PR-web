import type { ReactNode } from 'react';
import { STAGE_H, STAGE_W } from '../hooks/useStageScale';

/** デザイン座標で組んだ 1 ページ分の中身を、親（1 画面ぶんの .page）の中央に拡大縮小して置く */
export default function Stage({ scale, children }: { scale: number; children: ReactNode }) {
  return (
    <div
      className="absolute left-1/2 top-1/2"
      style={{
        width: STAGE_W,
        height: STAGE_H,
        transform: `translate(-50%, -50%) scale(${scale})`,
      }}
    >
      {children}
    </div>
  );
}
