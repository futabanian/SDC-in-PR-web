import { useCallback, useEffect, useRef, useState } from 'react';

const TRANSITION_LOCK_MS = 850; // 切り替えアニメーション中は次の入力を受け付けない
const GESTURE_IDLE_MS = 180; // ホイールが止まってから次のジェスチャーとみなすまで
const SWIPE_MIN_PX = 50;

const pageOfHash = () => window.location.hash.slice(1).split('-')[0];

/**
 * ホイール・スワイプ・キーボードで 1 枚ずつ切り替えるスライド送り。
 * 表示中のスライドは URL の #ハッシュ と同期する。
 */
export function useSlideNav(ids: readonly string[], enabled = true) {
  // #teams-kouki789 のように「ページ ID-ページ内の場所」も受け付ける（- より前がページ）
  const fromHash = useCallback(() => {
    const i = ids.indexOf(pageOfHash());
    return i >= 0 ? i : 0;
  }, [ids]);

  const [index, setIndex] = useState(fromHash);
  const [direction, setDirection] = useState<1 | -1>(1);
  const indexRef = useRef(index);
  const lockUntil = useRef(0);
  const enabledRef = useRef(enabled);
  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  const goTo = useCallback(
    (next: number) => {
      const target = Math.max(0, Math.min(ids.length - 1, next));
      const now = performance.now();
      if (!enabledRef.current || target === indexRef.current || now < lockUntil.current) return;
      lockUntil.current = now + TRANSITION_LOCK_MS;
      setDirection(target > indexRef.current ? 1 : -1);
      indexRef.current = target;
      setIndex(target);
    },
    [ids.length],
  );
  const step = useCallback((d: number) => goTo(indexRef.current + d), [goTo]);

  // URL を表示中のスライドに合わせる（同じページ内の場所が付いていれば残す）
  useEffect(() => {
    if (pageOfHash() !== ids[index]) history.replaceState(null, '', `#${ids[index]}`);
  }, [ids, index]);

  // 戻る/進む・リンクでハッシュが変わったとき
  useEffect(() => {
    const onHash = () => goTo(fromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [fromHash, goTo]);

  // ホイール: 1 ジェスチャー（慣性スクロール含む）で 1 枚だけ進む
  useEffect(() => {
    let consumed = false;
    let idleTimer: number | undefined;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => (consumed = false), GESTURE_IDLE_MS);
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (consumed || Math.abs(delta) < 6) return;
      consumed = true;
      step(delta > 0 ? 1 : -1);
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.clearTimeout(idleTimer);
    };
  }, [step]);

  // スワイプ
  useEffect(() => {
    let startY: number | null = null;
    const onStart = (e: TouchEvent) => (startY = e.touches[0]?.clientY ?? null);
    const onMove = (e: TouchEvent) => e.preventDefault();
    const onEnd = (e: TouchEvent) => {
      if (startY === null) return;
      const dy = startY - (e.changedTouches[0]?.clientY ?? startY);
      if (Math.abs(dy) >= SWIPE_MIN_PX) step(dy > 0 ? 1 : -1);
      startY = null;
    };
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd);
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
    };
  }, [step]);

  // キーボード
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const next: Record<string, number> = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 };
      if (e.key in next) {
        e.preventDefault();
        step(next[e.key]);
      } else if (e.key === ' ') {
        e.preventDefault();
        step(e.shiftKey ? -1 : 1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        goTo(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        goTo(ids.length - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goTo, step, ids.length]);

  return { index, direction, goTo };
}
