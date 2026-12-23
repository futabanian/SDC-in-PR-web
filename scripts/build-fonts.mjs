// サイトで使う文字だけに絞った Web フォント（woff2）を作る。
//   入力: assets-src/fonts/*.ttf
//   出力: public/fonts/sdc-title.woff2, sdc-team.woff2, sdc-body.woff2
// 文言に新しい漢字を足したら、もう一度実行すること: npm run build:fonts
//
// 源暎ぬるゴシックは SIL OFL 1.1（予約フォント名「源暎/GenEi」）。
// サブセット化は改変にあたるため、フォント内の名前を「SDC Title」に変えて書き出す。
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import fonteditor from 'fonteditor-core';

const { Font, woff2 } = fonteditor;

const FONTS = [
  { src: 'assets-src/fonts/GenEiNuGothic-EB.ttf', out: 'public/fonts/sdc-title.woff2', family: 'SDC Title' },
  { src: 'assets-src/fonts/LINESeedJP-ExtraBold.ttf', out: 'public/fonts/sdc-team.woff2', family: 'SDC Team' },
  { src: 'assets-src/fonts/rounded-mplus-2m-medium.ttf', out: 'public/fonts/sdc-body.woff2', family: 'SDC Body' },
];

// 文言を変えても困らないよう、英数字・かな・記号はすべて含める
const ranges = [
  [0x20, 0x7e], // ASCII
  [0xa5, 0xa5], // ¥
  [0xd7, 0xd7], // ×
  [0x2010, 0x2027], // ダッシュ・引用符・…
  [0x203b, 0x203b], // ※
  [0x2190, 0x2193], // 矢印
  [0x3000, 0x303f], // 和文記号
  [0x3041, 0x309f], // ひらがな
  [0x30a0, 0x30ff], // カタカナ
  [0xff01, 0xff5e], // 全角英数・記号
];

async function sourceFiles(dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await sourceFiles(p)));
    else if (/\.(tsx?|html)$/.test(entry.name)) out.push(p);
  }
  return out;
}

const codepoints = new Set();
for (const [from, to] of ranges) for (let c = from; c <= to; c++) codepoints.add(c);
for (const file of [...(await sourceFiles('src')), 'index.html']) {
  for (const ch of await readFile(file, 'utf8')) codepoints.add(ch.codePointAt(0));
}
// チーム名（npm run update:teams の出力。update:teams は最後にこのスクリプトも動かす）
if (existsSync('public/teams.json')) {
  for (const ch of await readFile('public/teams.json', 'utf8')) codepoints.add(ch.codePointAt(0));
}

await woff2.init();
for (const { src, out, family } of FONTS) {
  const font = Font.create(await readFile(src), {
    type: 'ttf',
    subset: [...codepoints],
    hinting: false,
  });
  const data = font.get();
  data.name = {
    ...data.name,
    fontFamily: family,
    fullName: family,
    postScriptName: family.replace(/\s/g, ''),
    uniqueSubFamily: family,
    preferredFamily: family,
  };
  font.set(data);
  await writeFile(out, font.write({ type: 'woff2', toBuffer: true }));
  const { size } = await stat(out);
  console.log(`${out}  ${(size / 1024).toFixed(0)} KB  (${data.glyf.length} glyphs)`);
}
