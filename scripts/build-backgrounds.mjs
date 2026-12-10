// 背景の大きな英字（Figma から書き出した SVG。中身は PNG の埋め込み）を
// Web 用の WebP に変換する。
//   入力: assets-src/backgrounds/{whatis,prize,schedule,entry}.svg（git 管理外）
//   出力: public/bg/{name}.webp
// 使い方: npm run build:backgrounds
import { mkdir, readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const SRC = 'assets-src/backgrounds';
const OUT = 'public/bg';
const WIDTH = 1720; // デザイン座標（1920×1080）上の表示幅

await mkdir(OUT, { recursive: true });
const files = (await readdir(SRC)).filter((f) => f.endsWith('.svg'));
if (files.length === 0) throw new Error(`${SRC} に SVG がありません`);

for (const file of files) {
  const name = path.basename(file, '.svg');
  const out = path.join(OUT, `${name}.webp`);
  // 英字は <image> だけ。書き出し時に紛れ込んだ <path>（スライドの矢印など）は取り除く
  const svg = (await readFile(path.join(SRC, file), 'utf8')).replace(/<path\b[^>]*\/>/g, '');
  await sharp(Buffer.from(svg), { limitInputPixels: false })
    .resize({ width: WIDTH })
    .webp({ quality: 80, alphaQuality: 70, effort: 6 })
    .toFile(out);
  const { size } = await stat(out);
  console.log(`${out}  ${(size / 1024).toFixed(0)} KB`);
}
