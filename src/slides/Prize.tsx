import { Heading } from '../components/Chrome';
import { CrownIcon } from '../components/Icons';
import { prize } from '../content';
import { delay } from '../lib/delay';

// 表彰台（左・中央・右）の位置と高さ。デザイン座標
const PODIUM = [
  { left: 111, top: 820, labelTop: 673 },
  { left: 381, top: 703, labelTop: 452 },
  { left: 651, top: 820, labelTop: 673 },
];

export default function Prize() {
  return (
    <>
      <Heading
        title="賞金・表彰"
        lead={
          <>
            賞金総額 <span className="text-sdc-4">{prize.total}</span>
            <span className="ml-[30px] tracking-[0.5em]">！！</span>
          </>
        }
      />

      {/* 表彰台 */}
      {prize.podium.map((tier, i) => {
        const pos = PODIUM[i];
        const first = tier.rank === 1;
        const order = first ? 2 : i === 0 ? 0 : 1; // 優秀賞 → 優秀賞 → 最優秀賞 の順に登場
        return (
          <div key={i}>
            <div
              className={`grow-y absolute w-[258px] rounded-t-[16px] border-[3px] ${
                first ? 'border-sdc-4 bg-sdc-4' : 'border-sdc-2 bg-sdc-1'
              }`}
              style={{ left: pos.left, top: pos.top, height: 970 - pos.top, ...delay(250 + order * 220) }}
            >
              <span
                className={`absolute inset-x-0 text-center font-title text-white ${
                  first ? 'top-[110px] text-[42px]' : 'top-[62px] text-[30px]'
                }`}
              >
                {tier.count}
              </span>
            </div>
            <div
              className="reveal absolute flex w-[258px] flex-col items-center"
              style={{ left: pos.left, top: pos.labelTop, ...delay(500 + order * 220) }}
            >
              {first && <CrownIcon className="h-[42px] w-[110px]" />}
              <p className={`font-title font-black text-sdc-6 ${first ? 'mt-[18px] text-[50px]' : 'text-[42px]'}`}>
                {tier.name}
              </p>
              <p className={`font-title leading-none text-sdc-4 ${first ? 'mt-[16px] text-[64px]' : 'mt-[22px] text-[50px]'}`}>
                {tier.amount}
              </p>
            </div>
          </div>
        );
      })}

      {/* その他の賞 */}
      <ul className="absolute left-[991px] top-[443px] flex w-[818px] flex-col gap-[16px]">
        {prize.others.map((award, i) => (
          <li
            key={award.name}
            className={`reveal flex h-[86px] items-center gap-[20px] rounded-[14px] bg-white/85 pl-[24px] pr-[28px] ${
              'accent' in award ? 'border-[3px] border-sdc-pink' : 'border-2 border-sdc-2'
            }`}
            style={delay(700 + i * 110)}
          >
            <span className="flex-1 font-title text-[34px] font-black text-sdc-6">{award.name}</span>
            <span className="rounded-full bg-sdc-5 px-[16px] py-[5px] font-title text-[20px] text-white">
              {award.count}
            </span>
            <span className="font-title text-[32px] text-sdc-5">{award.reward}</span>
          </li>
        ))}
      </ul>

      <ul
        className="reveal absolute left-[991px] top-[864px] w-[860px] font-body text-[18.5px] font-medium leading-[1.68] text-sdc-5"
        style={delay(1200)}
      >
        {prize.notes.map((note) => (
          <li key={note}>※ {note}</li>
        ))}
      </ul>
    </>
  );
}
