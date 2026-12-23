/** Web Animations API で使う共通の動き */
export const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** el を、from の位置と大きさから今の場所まで動かす */
export function flyFrom(el: Element, from: DOMRect, delay = 0) {
  if (prefersReducedMotion()) return;
  el.getAnimations().forEach((a) => a.cancel());
  const to = el.getBoundingClientRect();
  if (!to.width || !from.width) return;
  el.animate(
    [
      {
        transformOrigin: '0 0',
        transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})`,
        opacity: 1,
      },
      { transformOrigin: '0 0', transform: 'none', opacity: 1 },
    ],
    { duration: 620, delay, easing: EASE_OUT, fill: 'backwards' },
  );
}

/** el を、少しずらした位置から今の場所へ出す */
export function enterFrom(el: Element, transform: string, delay = 0) {
  if (prefersReducedMotion()) return;
  el.animate([{ transform }, { transform: 'none' }], { duration: 520, delay, easing: EASE_OUT, fill: 'backwards' });
}
