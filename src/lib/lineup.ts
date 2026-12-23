/**
 * フェスのポスターのような組み版。順番は変えずに行へ分け、どの行も左右がぴったり揃う大きさにする。
 * 行ごとに文字の大きさが変わるので、大きさの差がなるべく小さく、かつ高さを使い切る分け方を選ぶ。
 */

const GAP = 0.62; // 名前どうしの間（文字の大きさに対する割合）
const LEADING = 1.16; // 行の高さ（同上）
const SQUEEZE = 0.93; // 高さが少し足りないだけなら、文字を縮めずに行間をここまで詰める

export type Placed = { left: number; top: number; size: number };

/**
 * @param widths 文字の大きさを 1 としたときの、それぞれの幅
 * @param maxSize 文字の大きさの上限（チームが少ないとき、名前が大きくなりすぎないように）
 */
export function layoutLineup(widths: number[], boxW: number, boxH: number, maxSize: number): Placed[] {
  const n = widths.length;
  const sums = [0];
  widths.forEach((w) => sums.push(sums[sums.length - 1] + w));
  /** i 番目から j 番目の手前までを 1 行にしたときの文字の大きさ */
  const sizeOf = (i: number, j: number) => Math.min(maxSize, boxW / (sums[j] - sums[i] + GAP * (j - i - 1)));

  /** 行の大きさが target に近くなる分け方（各行の先頭の番号） */
  const split = (target: number) => {
    const cost = [0];
    const from = [0];
    for (let j = 1; j <= n; j++) {
      cost[j] = Infinity;
      for (let i = j - 1; i >= 0; i--) {
        const c = cost[i] + Math.log(sizeOf(i, j) / target) ** 2;
        if (c < cost[j]) {
          cost[j] = c;
          from[j] = i;
        }
      }
    }
    const rows: [number, number][] = [];
    for (let j = n; j > 0; j = from[j]) rows.unshift([from[j], j]);
    return { rows, cost: cost[n] / rows.length };
  };

  let best: { rows: [number, number][]; scale: number } | null = null;
  let bestScore = Infinity;
  for (let target = maxSize; target > 6; target *= 0.97) {
    const { rows, cost } = split(target);
    const height = rows.reduce((sum, [i, j]) => sum + sizeOf(i, j) * LEADING, 0);
    // 高さが余れば行間が空き、足りなければ全体が縮む。縮むと左右が揃わなくなるので重く見る
    const slack = Math.log(boxH / (height * SQUEEZE));
    const score = cost + (slack >= 0 ? slack * 0.5 : -slack * 30);
    if (score < bestScore) {
      bestScore = score;
      best = { rows, scale: Math.min(1, boxH / (height * SQUEEZE)) };
    }
  }
  if (!best) return [];

  const { rows, scale } = best;
  const sizes = rows.map(([i, j]) => sizeOf(i, j) * scale);
  const used = sizes.reduce((sum, s) => sum + s * LEADING, 0);
  // 余った高さは行間へ。空きすぎるときは上に寄せる
  const extra = rows.length > 1 ? Math.min((boxH - used) / (rows.length - 1), (used / rows.length) * 0.5) : 0;

  const placed: Placed[] = [];
  let top = 0;
  rows.forEach(([i, j], r) => {
    let left = 0;
    for (let k = i; k < j; k++) {
      placed.push({ left, top, size: sizes[r] });
      left += (widths[k] + GAP) * sizes[r];
    }
    top += sizes[r] * LEADING + extra;
  });
  return placed;
}
