/** チーム一覧で使うデータ。public/teams.json（npm run update:teams が作る）の形 */
export type Player = { name: string; face: string };
export type Team = {
  id: string;
  /** 空のことがある（まだチーム名が決まっていない） */
  name: string;
  /** 先頭がリーダー */
  members: Player[];
  /** 作品の画像。入っていれば、開いたときに大きく出る */
  images?: string[];
  /** アピールポイント */
  appeal?: string;
};

/** URL に使う短い ID（#teams-kouki789） */
export const slugOf = (t: Team) => t.id.replace(/^team_/, '');

/** チーム名。決まっていなければ「<リーダー> のチーム」（suffix は小さく添える） */
export function nameOf(t: Team): { main: string; suffix: string } {
  return t.name ? { main: t.name, suffix: '' } : { main: t.members[0]?.name ?? slugOf(t), suffix: 'のチーム' };
}
export const labelOf = (t: Team) => {
  const { main, suffix } = nameOf(t);
  return suffix ? `${main} ${suffix}` : main;
};
