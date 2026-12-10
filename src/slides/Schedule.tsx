import { Heading } from '../components/Chrome';
import { schedule, scheduleDays } from '../content';
import { delay } from '../lib/delay';

const DAY_BORDER: Record<number, string> = { 0: 'border-sdc-pink', 6: 'border-sdc-3' };

const BAR_STYLE = {
  entry: 'bg-sdc-1 border-sdc-2',
  dev: 'bg-sdc-2 border-sdc-4',
} as const;
const MARK_STYLE = {
  review: 'bg-sdc-3 border-sdc-5 text-sdc-6',
  award: 'bg-sdc-4 border-sdc-5 text-white',
} as const;

export default function Schedule() {
  return (
    <>
      <Heading title="スケジュール" lead={schedule.lead} />

      {/* すりガラスのパネル */}
      <div
        className="reveal absolute left-[86px] top-[448px] h-[471px] w-[1746px] rounded-[16px] border border-sdc-6/20 bg-[#d9d9d9]/30 backdrop-blur-[2px]"
        style={delay(150)}
      />

      <div
        className="absolute left-[113px] top-[468px] grid gap-x-[16.2px] gap-y-[18px]"
        style={{ gridTemplateColumns: 'repeat(19, 74px)', gridAutoRows: '73px' }}
      >
        {/* 日付のマス */}
        {scheduleDays.map((d, i) => (
          <div
            key={d.day}
            className={`reveal flex flex-col items-center justify-center rounded-[12px] border-2 ${
              DAY_BORDER[d.dow] ?? 'border-sdc-5'
            }`}
            style={{ gridRow: 1, gridColumn: i + 1, ...delay(250 + i * 25) }}
          >
            <span className="font-label text-[30px] font-bold leading-none text-black">{d.day}</span>
            <span className="mt-[5px] font-body text-[14px] font-bold leading-none text-black">{d.week}</span>
          </div>
        ))}

        {/* 期間のバー */}
        {schedule.bars.map((bar, i) => (
          <div
            key={bar.kind}
            className={`grow-x flex items-center gap-[36px] rounded-[12px] border-2 pl-[24px] ${BAR_STYLE[bar.kind]}`}
            style={{ gridRow: i + 2, gridColumn: `${bar.from} / ${bar.to + 1}`, ...delay(800 + i * 250) }}
          >
            <span className="font-title text-[26px] font-black text-sdc-6">{bar.label}</span>
            <span className="font-mono text-[31px] font-bold text-sdc-5">{bar.period}</span>
          </div>
        ))}

        {/* 審査・表彰 */}
        {schedule.marks.map((mark, i) => (
          <div key={mark.kind} className="contents">
            <span
              className="reveal self-center justify-self-end pr-[8px] font-mono text-[31px] font-bold text-sdc-5"
              style={{ gridRow: i + 4, gridColumn: `1 / ${mark.from}`, ...delay(1300 + i * 250) }}
            >
              {mark.start}
            </span>
            <div
              className={`reveal flex items-center justify-center rounded-[12px] border-2 font-title text-[28px] font-black ${MARK_STYLE[mark.kind]}`}
              style={{ gridRow: i + 4, gridColumn: `${mark.from} / ${mark.to + 1}`, ...delay(1300 + i * 250) }}
            >
              {mark.label}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
