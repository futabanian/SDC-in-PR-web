/** Web Animations API で使う共通の動き */
export const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
/** 参加方法からチーム一覧へ移るのにかける時間 */
export const PASSAGE_MS = 1800;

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

/**
 * ページの題を、画面の下から大きく上がってきて、縮みながら title の場所に収まるように見せる。
 * ページごと動いている最中なので、title そのものではなく、画面に固定した大きな写しを動かして最後に入れ替わる
 */
export function landTitle(title: HTMLElement, page: Element) {
  const layer = page.closest('.deck');
  if (prefersReducedMotion() || !layer) return;
  const { width: w, height: h } = layer.getBoundingClientRect();
  const origin = page.getBoundingClientRect();
  const to = title.getBoundingClientRect();
  const size = parseFloat(getComputedStyle(title).fontSize);
  const big = Math.min(h * 0.3, (size / to.width) * w * 0.8); // 横幅の 8 割まで
  const zoom = big / size;

  const copy = title.cloneNode(true) as HTMLElement;
  copy.setAttribute('aria-hidden', 'true');
  Object.assign(copy.style, {
    position: 'absolute',
    left: '0',
    top: '0',
    margin: '0',
    transformOrigin: '0 0',
    fontFamily: getComputedStyle(title).fontFamily,
    fontSize: `${big}px`,
  });
  layer.append(copy);
  title.style.visibility = 'hidden';

  const x = (w - to.width * zoom) / 2;
  const y = (h - to.height * zoom) / 2;
  const flight = copy.animate(
    [
      { transform: `translate(${x}px, ${h * 1.1}px)`, offset: 0 },
      { transform: `translate(${x}px, ${h * 1.1}px)`, offset: 0.32, easing: 'cubic-bezier(0.25, 0.6, 0.25, 1)' }, // 前のページの文字に追いつかないように
      { transform: `translate(${x}px, ${y}px)`, offset: 0.62, easing: 'cubic-bezier(0.7, 0, 0.2, 1)' },
      { transform: `translate(${to.left - origin.left}px, ${to.top - origin.top}px) scale(${1 / zoom})`, offset: 1 },
    ],
    { duration: PASSAGE_MS, fill: 'both' },
  );
  const land = () => {
    title.style.visibility = '';
    copy.remove();
  };
  flight.onfinish = land;
  return () => {
    flight.cancel();
    land();
  };
}
