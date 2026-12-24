import { useCallback, useEffect, useRef, useState } from 'react';

const GESTURE_IDLE_MS = 180; // ホイールが止まってから次のジェスチャーとみなすまで
const SWIPE_MIN_PX = 50;

export type Gesture = 'up' | 'down' | 'left' | 'right';

const pageOfHash = () => window.location.hash.slice(1).split('-')[0];

/**
 * ホイール・スワイプ・キーボードで 1 枚ずつ切り替えるスライド送り。
 * 表示中のスライドは URL の #ハッシュ と同期する。
 * travelMs は切り替えにかかる時間。動いているあいだは次の入力を受け付けない。
 * onGesture はページ送りの前に呼ばれ、true を返すとページは切り替わらない（チーム紹介を閉じる・隣のチームへ、など）。
 */
export function useSlideNav(
  ids: readonly string[],
  travelMs: (from: number, to: number) => number,
  enabled = true,
  onGesture?: (g: Gesture, id: string) => boolean,
) {
  // #teams-kouki789 のように「ページ ID-ページ内の場所」も受け付ける（- より前がページ）
  const fromHash = useCallback(() => {
    const i = ids.indexOf(pageOfHash());
    return i >= 0 ? i : 0;
  }, [ids]);

  // from は直前にいたページ。開いたばかりなら null
  const [{ index, from }, setAt] = useState<{ index: number; from: number | null }>(() => ({
    index: fromHash(),
    from: null,
  }));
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
      lockUntil.current = now + travelMs(indexRef.current, target);
      setAt({ index: target, from: indexRef.current });
      indexRef.current = target;
    },
    [ids.length, travelMs],
  );
  /** 上下はページ送り、左右はページ側が受け取らなければ何もしない。受け取り手がいたら true */
  const gesture = useCallback(
    (g: Gesture) => {
      if (!enabledRef.current || performance.now() < lockUntil.current) return false;
      if (onGesture?.(g, ids[indexRef.current])) return true;
      if (g === 'up' || g === 'down') goTo(indexRef.current + (g === 'down' ? 1 : -1));
      return false;
    },
    [goTo, ids, onGesture],
  );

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
      const vertical = Math.abs(e.deltaY) >= Math.abs(e.deltaX);
      const delta = vertical ? e.deltaY : e.deltaX;
      if (consumed || Math.abs(delta) < 6) return;
      consumed = true;
      if (vertical) gesture(delta > 0 ? 'down' : 'up');
      else gesture(delta > 0 ? 'right' : 'left');
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.clearTimeout(idleTimer);
    };
  }, [gesture]);

  // スワイプ
  useEffect(() => {
    let start: { x: number; y: number } | null = null;
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      start = t ? { x: t.clientX, y: t.clientY } : null;
    };
    const onMove = (e: TouchEvent) => e.preventDefault();
    const onEnd = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      if (!start || !t) return;
      const dx = start.x - t.clientX;
      const dy = start.y - t.clientY;
      start = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN_PX) return;
      if (Math.abs(dx) > Math.abs(dy)) gesture(dx > 0 ? 'right' : 'left');
      else gesture(dy > 0 ? 'down' : 'up');
    };
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd);
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
    };
  }, [gesture]);

  // キーボード
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const keys: Record<string, Gesture> = {
        ArrowDown: 'down',
        PageDown: 'down',
        ArrowUp: 'up',
        PageUp: 'up',
        ArrowLeft: 'left',
        ArrowRight: 'right',
      };
      if (e.key in keys) {
        e.preventDefault();
        gesture(keys[e.key]);
      } else if (e.key === ' ') {
        // ボタンやリンクを選んでいるときの Space は、そのボタンを押す操作
        if (e.target instanceof Element && e.target.closest('button, a')) return;
        e.preventDefault();
        gesture(e.shiftKey ? 'up' : 'down');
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
  }, [goTo, gesture, ids.length]);

  return { index, from, goTo };
}
