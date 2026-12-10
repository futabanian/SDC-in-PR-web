import { ChevronDown, ChevronRight } from 'lucide-react';
import { Heading } from '../components/Chrome';
import { LaptopIcon, TeamIcon, TrophyIcon } from '../components/Icons';
import { about } from '../content';
import { delay } from '../lib/delay';

const ICONS = { team: TeamIcon, laptop: LaptopIcon, trophy: TrophyIcon } as const;
const COLUMN_X = [400, 960, 1520];

export default function About() {
  return (
    <>
      <Heading title="SDCとは？" lead={about.lead} />

      {about.flow.map((item, i) => {
        const Icon = ICONS[item.icon];
        return (
          <div
            key={item.icon}
            className="reveal absolute top-[490px] flex w-[520px] flex-col items-center"
            style={{ left: COLUMN_X[i] - 260, ...delay(260 + i * 180) }}
          >
            <Icon className="h-[290px] w-[290px] text-sdc-4" />
            <p className="mt-[40px] whitespace-pre-line text-center font-title text-[50px] font-black leading-[1.45] text-sdc-6">
              {item.label}
            </p>
          </div>
        );
      })}

      {[680, 1240].map((x, i) => (
        <ChevronRight
          key={x}
          aria-hidden
          className="reveal absolute top-[600px] h-[48px] w-[48px] text-sdc-3"
          strokeWidth={3}
          style={{ left: x - 24, ...delay(350 + i * 180) }}
        />
      ))}

      <div
        className="reveal absolute inset-x-0 bottom-[22px] flex flex-col items-center text-sdc-4"
        style={delay(900)}
        aria-hidden
      >
        <span className="font-label text-[20px] font-bold tracking-[0.3em]">SCROLL</span>
        <ChevronDown className="nudge h-[32px] w-[32px]" strokeWidth={2.5} />
      </div>
    </>
  );
}
