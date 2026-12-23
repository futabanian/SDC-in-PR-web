/**
 * SDC#2 チーム一覧を Web サイトへ渡す Google Apps Script。
 *
 * 使い方
 *   エントリー管理のスプレッドシートで「拡張機能 → Apps Script」を開き、この内容を全部貼り付けて保存。
 *   シートを開き直すと、メニューに「SDC → サイト用データをコピー」が出る。
 *   押して出てきた文字をコピーし、PC で npm run update:teams を実行する（README 参照）。
 *
 * 書き出すのは、受付にチェックが入ったチームの「TEAM ID / チーム名 / チームリーダー / 開発メンバー」だけ。
 * 外部への公開や送信はしない。
 */

// 見出しの文字で列を探す。シート名や列の並びを変えても動く
const COLUMNS = {
  id: 'TEAM ID',
  name: 'チーム名',
  leader: 'チームリーダー',
  members: '開発メンバー',
  accepted: '受付',
};
const HEADER_ROWS = 5; // 見出しは上から 5 行のどこかにあるものとする

function onOpen() {
  SpreadsheetApp.getUi().createMenu('SDC').addItem('サイト用データをコピー', 'showTeams').addToUi();
}

/** 見出しがそろっているシートを探す。いま開いているシートを優先する */
function findTable() {
  const book = SpreadsheetApp.getActive();
  for (const sheet of [book.getActiveSheet(), ...book.getSheets()]) {
    const values = sheet.getDataRange().getValues();
    for (let r = 0; r < Math.min(HEADER_ROWS, values.length); r++) {
      const header = values[r].map((v) => String(v).trim());
      const col = {};
      for (const key of Object.keys(COLUMNS)) col[key] = header.indexOf(COLUMNS[key]);
      if (Object.values(col).every((i) => i >= 0)) return { col, rows: values.slice(r + 1) };
    }
  }
  throw new Error(`見出し「${Object.values(COLUMNS).join(' / ')}」がそろったシートが見つかりません`);
}

function readTeams() {
  const { col, rows } = findTable();
  const text = (v) => String(v === null || v === undefined ? '' : v).trim();
  return rows
    .filter((r) => r[col.accepted] === true && text(r[col.id]))
    .map((r) => ({
      id: text(r[col.id]),
      name: text(r[col.name]),
      leader: text(r[col.leader]),
      // セル内の改行・カンマ・空白区切りのどれでも MCID を拾う
      members: text(r[col.members])
        .split(/[\s,、]+/)
        .filter(Boolean),
    }));
}

/** 書き出す内容を、確認用の一覧とコピー用の文字で表示する */
function showTeams() {
  const teams = readTeams();
  const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const list = teams
    .map((t) => `<li><b>${escape(t.name || '（チーム名なし）')}</b> ${escape([t.leader, ...t.members].join(', '))}</li>`)
    .join('');
  const html = `<!doctype html>
<style>
  body { font: 14px/1.6 sans-serif; margin: 0; color: #00141a; }
  ol { margin: 0 0 12px; padding-left: 2em; max-height: 230px; overflow: auto; }
  textarea { box-sizing: border-box; width: 100%; height: 70px; font: 11px monospace; }
  button { margin-top: 10px; padding: 8px 20px; font: bold 14px sans-serif; border: 0; border-radius: 4px; background: #008fb3; color: #fff; cursor: pointer; }
</style>
<ol>${list}</ol>
<textarea id="data" readonly>${escape(JSON.stringify({ teams }))}</textarea>
<button id="copy">コピー</button> <span id="done"></span>
<script>
  document.getElementById('copy').onclick = function () {
    document.getElementById('data').select();
    var ok = document.execCommand('copy');
    document.getElementById('done').textContent = ok
      ? 'コピーしました。PC で npm run update:teams を実行してください'
      : 'コピーできませんでした。上の文字を Ctrl+C でコピーしてください';
  };
</script>`;
  SpreadsheetApp.getUi().showModalDialog(
    HtmlService.createHtmlOutput(html).setWidth(560).setHeight(420),
    `サイトに載る ${teams.length} チーム`,
  );
}
