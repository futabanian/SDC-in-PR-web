/** チーム一覧の書体。SDC Team は LINE Seed JP ExtraBold のサブセット（src/index.css の @font-face） */
export const TEAM_FONT = '"SDC Team", "SDC Title", sans-serif'; // 収録されていない漢字は SDC Title で出す
/** 名前の字間（em） */
export const TEAM_TRACKING = -0.02;

/** 読み込む前の幅で大きさを決めないように、読み込みを待つ */
export const loadTeamFont = () => document.fonts.load(`100px ${TEAM_FONT}`, 'Aあ');

/**
 * 見えている文字の左端と右端（文字の大きさを 1 としたとき）。
 * 文字の左右には字ごとの余白があるので、ほかの要素と端を揃えるときに使う
 */
export function inkOf(text: string) {
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.font = `100px ${TEAM_FONT}`;
  const m = ctx.measureText(text);
  const spacing = TEAM_TRACKING * [...text].length;
  return {
    left: -m.actualBoundingBoxLeft / 100,
    right: m.actualBoundingBoxRight / 100 + spacing - TEAM_TRACKING,
    advance: m.width / 100 + spacing,
  };
}
