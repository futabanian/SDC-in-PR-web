// チーム一覧のデータとスキンの顔画像を作る。
//   入力: 環境変数 TEAMS_URL（GAS の Web アプリ URL）。なければ teams.local.json（git 管理外）
//   出力: public/teams.json, public/faces/<uuid>.png（どちらも git 管理外。デプロイ時に毎回作る）
// 使い方: npm run build:teams
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const OUT_JSON = 'public/teams.json';
const FACE_DIR = 'public/faces';
const FACE_PX = 64; // 8×8 の顔を 8 倍に（ドットのまま拡大）
const UNKNOWN = 'unknown';

async function loadSource() {
  if (process.env.TEAMS_URL) {
    const res = await fetch(process.env.TEAMS_URL, { redirect: 'follow' });
    if (!res.ok) throw new Error(`TEAMS_URL の取得に失敗: ${res.status}`);
    return res.json();
  }
  if (existsSync('teams.local.json')) return JSON.parse(await readFile('teams.local.json', 'utf8'));
  console.warn('TEAMS_URL も teams.local.json もないので、チーム 0 件で作ります');
  return { teams: [] };
}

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
  throw new Error(`${url} → 429 が続きました`);
}

/** MCID → { name（正しい大文字小文字）, uuid }。10 件ずつまとめて問い合わせる */
async function lookupProfiles(names) {
  const found = new Map();
  for (let i = 0; i < names.length; i += 10) {
    const chunk = names.slice(i, i + 10);
    const list = await getJson('https://api.minecraftservices.com/minecraft/profile/lookup/bulk/byname', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(chunk),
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
  if (!url) return false;
  const skin = Buffer.from(await (await fetch(url)).arrayBuffer());
  const crop = (left) => sharp(skin).extract({ left, top: 8, width: 8, height: 8 }).png().toBuffer();
  const [face, hat] = await Promise.all([crop(8), crop(40)]);
  await sharp(face)
    .composite([{ input: hat }])
    .png()
    .toBuffer()
    .then((b) => sharp(b).resize(FACE_PX, FACE_PX, { kernel: 'nearest' }).png().toFile(`${FACE_DIR}/${uuid}.png`));
  return true;
}

async function saveUnknownFace() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" shape-rendering="crispEdges">
    <rect width="8" height="8" fill="#99A8AD"/><rect y="5" width="8" height="3" fill="#7E8E94"/>
    <rect x="1" y="3" width="2" height="1" fill="#fff"/><rect x="5" y="3" width="2" height="1" fill="#fff"/>
    <rect x="2" y="3" width="1" height="1" fill="#00141A"/><rect x="5" y="3" width="1" height="1" fill="#00141A"/></svg>`;
  await sharp(Buffer.from(svg)).resize(FACE_PX, FACE_PX, { kernel: 'nearest' }).png().toFile(`${FACE_DIR}/${UNKNOWN}.png`);
}

const source = await loadSource();
await mkdir(FACE_DIR, { recursive: true });
await saveUnknownFace();

const allNames = [...new Set(source.teams.flatMap((t) => [t.leader, ...t.members, ...t.testers]).filter(Boolean))];
const profiles = await lookupProfiles(allNames);

const faceOk = new Map();
for (const { uuid } of profiles.values()) {
  try {
    faceOk.set(uuid, await saveFace(uuid));
  } catch (e) {
    console.warn(`顔の取得に失敗: ${uuid} (${e.message})`);
    faceOk.set(uuid, false);
  }
}

const player = (mcid) => {
  const p = profiles.get(mcid.toLowerCase());
  if (!p) console.warn(`見つからない MCID: ${mcid}`);
  return { name: p?.name ?? mcid, face: p && faceOk.get(p.uuid) ? p.uuid : UNKNOWN };
};

const teams = source.teams.map((t) => ({
  id: t.id,
  name: t.name,
  members: [t.leader, ...t.members].filter(Boolean).map(player),
  testers: t.testers.map(player),
}));

await writeFile(OUT_JSON, JSON.stringify({ updatedAt: source.updatedAt ?? new Date().toISOString(), teams }, null, 2));
console.log(`${OUT_JSON}: ${teams.length} チーム / ${allNames.length} 人（顔 ${[...faceOk.values()].filter(Boolean).length} 枚）`);
