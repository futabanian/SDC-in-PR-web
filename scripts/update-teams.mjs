// チーム一覧を更新する。
//   1. スプレッドシートの「SDC → サイト用データをコピー」でコピーする
//   2. npm run update:teams          … クリップボードから読む
//      npm run update:teams -- a.json … ファイルから読む
// 作るもの: public/teams.json, public/faces/<uuid>.png, public/fonts/*.woff2（どれも git に入れて公開する）
// 途中で失敗したときは teams.json を書き換えない。
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const OUT_JSON = 'public/teams.json';
const FACE_DIR = 'public/faces';
const FACE_PX = 64; // 8×8 の顔を 8 倍に（ドットのまま拡大）
const UNKNOWN = 'unknown';

/** 直し方のわかる失敗。スタックトレースを出さずに終わる */
class UserError extends Error {}

// ---- 入力 ----

function readClipboard() {
  const [cmd, ...args] = {
    win32: ['powershell', '-NoProfile', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-Clipboard -Raw'],
    darwin: ['pbpaste'],
  }[process.platform] ?? ['xclip', '-selection', 'clipboard', '-o'];
  return execFileSync(cmd, args, { encoding: 'utf8' });
}

const SHEET_ERROR = /^#(REF!|N\/A|VALUE!|NAME\?|DIV\/0!|NUM!|NULL!|ERROR!)$/;

/** @returns {{ id: string, name: string, leader: string, members: string[] }[]} */
function parseTeams(text, from) {
  let data;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    data = null;
  }
  if (!Array.isArray(data?.teams))
    throw new UserError(
      `${from} にチームのデータがありません。\nスプレッドシートの「SDC → サイト用データをコピー」を押してから、もう一度実行してください。`,
    );
  if (!data.teams.length) throw new UserError('チームが 0 件です。シートの「受付」にチェックが入っているか確認してください。');

  const isText = (v) => typeof v === 'string';
  const seen = new Set();
  return data.teams.map((t, i) => {
    if (!isText(t.id) || !t.id || !isText(t.name) || !isText(t.leader) || !Array.isArray(t.members) || !t.members.every(isText))
      throw new UserError(`${i + 1} 番目のチームのデータが壊れています。コピーし直してください。`);
    const broken = [t.id, t.name, t.leader, ...t.members].find((v) => SHEET_ERROR.test(v));
    if (broken)
      throw new UserError(
        `「${t.name || t.id}」に、シートの数式エラー「${broken}」が入っています。チーム一覧は前のままです。\nシートのそのチームの行を直してから、コピーし直してください。`,
      );
    if (seen.has(t.id)) throw new UserError(`TEAM ID「${t.id}」が 2 回出てきます。シートを直してください。`);
    seen.add(t.id);
    const members = [...new Set([t.leader, ...t.members].filter(Boolean))];
    if (!members.length) throw new UserError(`「${t.name || t.id}」にメンバーがいません。シートを直してください。`);
    return { id: t.id, name: t.name, members };
  });
}

// ---- Minecraft のプレイヤー情報 ----

async function getJson(url, init) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, init);
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
      continue;
    }
    if (res.status === 204 || res.status === 404) return null;
    if (!res.ok) throw new Error(`${url} → ${res.status}`);
    return res.json();
  }
  throw new Error(`${url} → 混み合っています`);
}

/** MCID → { name（正しい大文字小文字）, uuid }。10 件ずつまとめて問い合わせる */
async function lookupProfiles(mcids) {
  // MCID に使えない文字が 1 件でもあると 10 件まとめて断られるので、先に除く（「見つかりません」と表示される）
  const names = mcids.filter((n) => /^\w{1,16}$/.test(n));
  const found = new Map();
  for (let i = 0; i < names.length; i += 10) {
    const list = await getJson('https://api.minecraftservices.com/minecraft/profile/lookup/bulk/byname', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(names.slice(i, i + 10)),
    });
    for (const p of list ?? []) found.set(p.name.toLowerCase(), { name: p.name, uuid: p.id });
  }
  return found;
}

/** スキン画像から顔（8×8）と帽子レイヤーを切り出して重ね、拡大して保存 */
async function saveFace(uuid) {
  const profile = await getJson(`https://sessionserver.mojang.com/session/minecraft/profile/${uuid}`);
  const prop = profile?.properties?.find((p) => p.name === 'textures');
  const url = prop && JSON.parse(Buffer.from(prop.value, 'base64').toString()).textures?.SKIN?.url;
  if (!url) throw new Error('スキンがありません');
  const res = await fetch(url);
  if (!res.ok) throw new Error(`スキン → ${res.status}`);
  const skin = Buffer.from(await res.arrayBuffer());
  const crop = (left) => sharp(skin).extract({ left, top: 8, width: 8, height: 8 }).png().toBuffer();
  const [face, hat] = await Promise.all([crop(8), crop(40)]);
  const merged = await sharp(face).composite([{ input: hat }]).png().toBuffer();
  await sharp(merged).resize(FACE_PX, FACE_PX, { kernel: 'nearest' }).png().toFile(`${FACE_DIR}/${uuid}.png`);
}

/** 顔がわからない人の代わりの顔 */
async function saveUnknownFace() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" shape-rendering="crispEdges">
    <rect width="8" height="8" fill="#99A8AD"/><rect y="5" width="8" height="3" fill="#7E8E94"/>
    <rect x="1" y="3" width="2" height="1" fill="#fff"/><rect x="5" y="3" width="2" height="1" fill="#fff"/>
    <rect x="2" y="3" width="1" height="1" fill="#00141A"/><rect x="5" y="3" width="1" height="1" fill="#00141A"/></svg>`;
  await sharp(Buffer.from(svg)).resize(FACE_PX, FACE_PX, { kernel: 'nearest' }).png().toFile(`${FACE_DIR}/${UNKNOWN}.png`);
}

// ---- 前回との違い ----

const title = (t) => t.name || `${t.members[0].name} のチーム`;

function printDiff(before, after) {
  const old = new Map(before.map((t) => [t.id, t]));
  const now = new Set(after.map((t) => t.id));
  const added = after.filter((t) => !old.has(t.id)).map(title);
  const removed = before.filter((t) => !now.has(t.id)).map(title);
  const changed = after.flatMap((t) => {
    const o = old.get(t.id);
    if (!o) return [];
    const names = (x) => x.members.map((p) => p.name);
    const notes = [
      o.name !== t.name && `名前「${o.name || 'なし'}」→「${t.name || 'なし'}」`,
      ...names(t).filter((n) => !names(o).includes(n)).map((n) => `+${n}`),
      ...names(o).filter((n) => !names(t).includes(n)).map((n) => `-${n}`),
    ].filter(Boolean);
    return notes.length ? [`${title(t)}（${notes.join('、')}）`] : [];
  });
  for (const [label, list] of [['追加', added], ['変更', changed], ['削除', removed]])
    if (list.length) console.log(`  ${label} ${list.length}: ${list.join('、')}`);
  if (!added.length && !changed.length && !removed.length) console.log('  前回から変更はありません');
}

// ---- 本体 ----

let written = false; // teams.json を書き換えたか

async function main() {
  const file = process.argv[2];
  if (file && !existsSync(file)) throw new UserError(`ファイル ${file} が見つかりません。`);
  const source = parseTeams(file ? await readFile(file, 'utf8') : readClipboard(), file ?? 'クリップボード');

  console.log(`${source.length} チームのスキンを取得しています…`);
  const profiles = await lookupProfiles([...new Set(source.flatMap((t) => t.members))]);
  await mkdir(FACE_DIR, { recursive: true });
  await saveUnknownFace();

  const warnings = [];
  const faces = new Set([UNKNOWN]);
  const loadFace = async ({ name, uuid }) => {
    try {
      await saveFace(uuid);
      faces.add(uuid);
    } catch (e) {
      // 前に取れた顔があれば、それを使い続ける
      const kept = existsSync(`${FACE_DIR}/${uuid}.png`);
      if (kept) faces.add(uuid);
      warnings.push(`${name} のスキンが取れませんでした（${e.message}）。${kept ? '前回の顔を使います' : '灰色の顔になります'}`);
    }
  };
  const queue = [...profiles.values()];
  while (queue.length) await Promise.all(queue.splice(0, 5).map(loadFace)); // 相手に負担をかけないよう 5 人ずつ

  const teams = source.map((t) => ({
    id: t.id,
    name: t.name,
    members: t.members.map((mcid) => {
      const p = profiles.get(mcid.toLowerCase());
      if (!p) warnings.push(`MCID「${mcid}」が見つかりません（${t.name || t.id}）。つづりを確認してください。灰色の顔になります`);
      return { name: p?.name ?? mcid, face: p && faces.has(p.uuid) ? p.uuid : UNKNOWN };
    }),
  }));

  const before = existsSync(OUT_JSON) ? JSON.parse(await readFile(OUT_JSON, 'utf8')).teams : [];
  await writeFile(OUT_JSON, JSON.stringify({ teams }, null, 2) + '\n');
  written = true;
  for (const f of await readdir(FACE_DIR)) if (!faces.has(f.replace(/\.png$/, ''))) await rm(`${FACE_DIR}/${f}`);
  execFileSync(process.execPath, ['scripts/build-fonts.mjs'], { stdio: ['ignore', 'ignore', 'inherit'] });

  console.log(`\n更新しました: ${teams.length} チーム / ${teams.reduce((n, t) => n + t.members.length, 0)} 人`);
  printDiff(before, teams);
  if (warnings.length) console.log(`\n確認してください:\n${warnings.map((w) => `  ・${w}`).join('\n')}`);
  console.log('\nnpm run dev で見た目を確認してから、commit して push すると公開されます。');
}

try {
  await main();
} catch (e) {
  const state = written ? 'チーム一覧は書き換えましたが、最後まで終わっていません。もう一度実行してください。' : '更新できませんでした。チーム一覧は前のままです。';
  console.error(e instanceof UserError ? `\n${e.message}` : `\n${state}\n${e.stack}`);
  process.exitCode = 1;
}
