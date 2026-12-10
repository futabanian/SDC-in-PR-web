// SDC#2 の掲載内容。文言や数字の変更はここだけで済むようにまとめています。

export const DISCORD_URL = 'https://discord.gg/GXsAXGGG95';

export const about = {
  lead: '「一週間で最高のマイクラサーバーを作る」イベントです！',
  flow: [
    { icon: 'team', label: 'チームを組む' },
    { icon: 'laptop', label: 'テーマに沿った\nサーバーを作る' },
    { icon: 'trophy', label: '1位をめざせ！' },
  ],
} as const;

export const prize = {
  total: '¥40,000',
  // 表彰台は左から 優秀賞・最優秀賞・優秀賞
  podium: [
    { name: '優秀賞', amount: '¥10,000', count: '2組', rank: 2 },
    { name: '最優秀賞', amount: '¥20,000', count: '1組', rank: 1 },
    { name: '優秀賞', amount: '¥10,000', count: '2組', rank: 2 },
  ],
  others: [
    { name: 'プレイヤー賞', count: '1組', reward: '1,000,000 RC' },
    { name: '審査員特別賞', count: '若干組', reward: '300,000 RC' },
    { name: '子サーバー賞', count: '1組', reward: '300,000 RC' },
    { name: '参加賞', count: '条件達成チーム', reward: 'プレミアム1か月', accent: true },
  ],
  notes: [
    '参加賞は、イベントへの十分な参加が認められたチームのリーダーに贈られます。',
    '各賞には、記載以外の賞品も含まれます。',
    '賞金については、記載金額をチームメンバーで均等配分してお渡しいたします。',
    'Realm Coin については、記載された額をチームメンバー全員にお渡しいたします。',
  ],
} as const;

/** 2026/12/12 から 19 日分（12/30 まで）の日付マス */
const WEEK = ['日', '月', '火', '水', '木', '金', '土'];
export const scheduleDays = Array.from({ length: 19 }, (_, i) => {
  const date = new Date(2026, 11, 12 + i);
  return { day: date.getDate(), week: WEEK[date.getDay()], dow: date.getDay() };
});

/** 日付マスの列番号（1 始まり）で期間を指定 */
export const schedule = {
  lead: '開発期間は一週間を予定しています。',
  bars: [
    { kind: 'entry', label: 'エントリー受付', period: '12/12 12:00 ~ 12/23 23:59', from: 1, to: 12 },
    { kind: 'dev', label: '開発期間', period: '12/20 13:00 ~ 12/27 12:59', from: 9, to: 16 },
  ],
  marks: [
    { kind: 'review', label: '審査', start: '12/27 13:00 ~', from: 16, to: 17 },
    { kind: 'award', label: '表彰', start: '12/29 ~', from: 18, to: 19 },
  ],
} as const;

export const entry = {
  lead: { em: '4ステップ', rest: 'でエントリー完了！' },
  steps: [
    { num: '01', title: '準備', text: 'Minecraft Java版を\nご準備ください！' },
    { num: '02', title: '参加', text: '公式Discordへ参加', href: DISCORD_URL },
    { num: '03', title: '申請', text: '#ticket にて 申請' },
    { num: '04', title: '手続き', text: '運営からの案内に\n沿って手続き' },
    { num: '', title: '完了', text: 'エントリー完了！\n開発開始をお楽しみに', goal: true },
  ],
  period: { label: 'エントリー受付', value: '12/12 12:00 ~ 12/23 23:59' },
} as const;
