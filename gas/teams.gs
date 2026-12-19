/**
 * SDC#2 チーム一覧を Web サイトへ渡す Google Apps Script。
 * エントリー管理のスプレッドシートに「拡張機能 → Apps Script」から貼り付けて使う。
 *
 * できること
 *   1. Web アプリとして公開すると、受付済みチームの JSON を返す（サイトのビルド時に読みに来る）
 *   2. シートのメニュー「SDC → サイトに反映」で、GitHub のデプロイを動かす
 *
 * 公開するのは「TEAM ID / チーム名 / チームリーダー / 開発メンバー / テスター」だけ。
 * 受付にチェックが入っていないチームは出さない。
 *
 * 初回の設定（README の手順も参照）
 *   - SHEET_NAME を実際のシート名に合わせる
 *   - デプロイ → 新しいデプロイ → 種類「ウェブアプリ」、実行ユーザー「自分」、アクセス「全員」
 *     → 表示された URL を GitHub リポジトリの Variables に TEAMS_URL として登録
 *   - プロジェクトの設定 → スクリプト プロパティに GITHUB_TOKEN を登録
 *     （fine-grained token。対象リポジトリだけ、Actions: Read and write）
 */

const SHEET_NAME = 'チーム'; // ← 実際のシート名に変える
const GITHUB_REPO = 'futabanian/SDC-in-PR-web';
const WORKFLOW_FILE = 'deploy.yml';
const BRANCH = 'master';

// 見出し（1 行目）の文字で列を探す。列の並びを変えても動く
const COLUMNS = {
  id: 'TEAM ID',
  name: 'チーム名',
  leader: 'チームリーダー',
  members: '開発メンバー',
  testers: 'テスター',
  accepted: '受付',
};

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('SDC')
    .addItem('サイトに反映', 'publishToSite')
    .addItem('公開される内容を確認', 'previewTeams')
    .addToUi();
}

/** Web アプリの入口。受付済みチームを JSON で返す */
function doGet() {
  const body = JSON.stringify({ updatedAt: new Date().toISOString(), teams: readTeams() });
  return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
}

function readTeams() {
  const sheet = SpreadsheetApp.getActive().getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error(`シート「${SHEET_NAME}」が見つかりません。SHEET_NAME を確認してください`);
  const [header, ...rows] = sheet.getDataRange().getValues();
  const col = {};
  for (const [key, title] of Object.entries(COLUMNS)) {
    const i = header.findIndex((h) => String(h).trim() === title);
    if (i < 0) throw new Error(`見出し「${title}」の列が見つかりません`);
    col[key] = i;
  }
  // セル内の改行・カンマ・空白区切りのどれでも MCID を拾う
  const ids = (v) =>
    String(v || '')
      .split(/[\s,、]+/)
      .map((s) => s.trim())
      .filter(Boolean);

  return rows
    .filter((r) => r[col.accepted] === true && String(r[col.id]).trim())
    .map((r) => ({
      id: String(r[col.id]).trim(),
      name: String(r[col.name] || '').trim(),
      leader: String(r[col.leader] || '').trim(),
      members: ids(r[col.members]),
      testers: ids(r[col.testers]),
    }));
}

/** 公開される内容をダイアログで確認する */
function previewTeams() {
  const teams = readTeams();
  const text = teams
    .map((t, i) => `${i + 1}. ${t.name || '(チーム名なし)'} … ${[t.leader, ...t.members].join(', ')}`)
    .join('\n');
  SpreadsheetApp.getUi().alert(`${teams.length} チームが公開されます`, text || '(なし)', SpreadsheetApp.getUi().ButtonSet.OK);
}

/** GitHub のデプロイ（ビルド時にこのスクリプトの JSON を読みに来る）を動かす */
function publishToSite() {
  const ui = SpreadsheetApp.getUi();
  const token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) {
    ui.alert('スクリプト プロパティに GITHUB_TOKEN が設定されていません');
    return;
  }
  const res = UrlFetchApp.fetch(
    `https://api.github.com/repos/${GITHUB_REPO}/actions/workflows/${WORKFLOW_FILE}/dispatches`,
    {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
      payload: JSON.stringify({ ref: BRANCH }),
      muteHttpExceptions: true,
    },
  );
  if (res.getResponseCode() === 204) {
    ui.alert('サイトの更新を始めました。数分で反映されます。');
  } else {
    ui.alert(`更新に失敗しました（${res.getResponseCode()}）\n${res.getContentText()}`);
  }
}
