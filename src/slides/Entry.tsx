import { ChevronRight, ExternalLink } from 'lucide-react';
import { Heading } from '../components/Chrome';
import { entry } from '../content';
import { delay } from '../lib/delay';

const CARD_W = 297;
const PITCH = 355;
const LEFT = 101;

export default function Entry() {
  return (
    <>
      <Heading
        title="参加方法"
        lead={
          <>
            <span className="text-sdc-4">{entry.lead.em}</span>
            {entry.lead.rest}
          </>
        }
      />

      {entry.steps.map((s, i) => {
        const goal = 'goal' in s;
        const href = 'href' in s ? s.href : undefined;
        const body = (
          <>
            {s.num && <span className="font-label text-[24px] font-bold tracking-[0.2em] text-sdc-4">{s.num}</span>}
            <span className={`font-title text-[58px] font-black leading-none text-sdc-6 ${s.num ? 'mt-[30px]' : ''}`}>
              {s.title}
            </span>
            <span className="mt-[34px] flex items-center gap-[6px] whitespace-pre-line text-center font-body text-[24px] font-medium leading-[1.6] text-sdc-4">
              {s.text}
              {href && <ExternalLink className="h-[20px] w-[20px]" strokeWidth={2.5} aria-hidden />}
            </span>
          </>
        );
        const className = `reveal absolute top-[450px] flex h-[373px] flex-col items-center rounded-[22px] bg-white/85 ${
          goal ? 'border-[3px] border-sdc-pink pt-[78px]' : 'border-2 border-sdc-2 pt-[38px]'
        } ${href ? 'transition-colors hover:border-sdc-3 hover:bg-white focus-visible:outline focus-visible:outline-4 focus-visible:outline-sdc-3' : ''}`;
        const style = { left: LEFT + i * PITCH, width: CARD_W, ...delay(250 + i * 150) };
        return href ? (
          <a key={s.title} href={href} target="_blank" rel="noopener noreferrer" className={className} style={style}>
            {body}
          </a>
        ) : (
          <div key={s.title} className={className} style={style}>
            {body}
          </div>
        );
      })}

      {entry.steps.slice(0, -1).map((s, i) => (
        <ChevronRight
          key={s.title}
          aria-hidden
          className="reveal absolute top-[617px] h-[40px] w-[40px] text-sdc-3"
          strokeWidth={3.5}
          style={{ left: LEFT + CARD_W + 9 + i * PITCH, ...delay(330 + i * 150) }}
        />
      ))}

      <p
        className="reveal absolute inset-x-0 top-[880px] flex items-baseline justify-center gap-[34px]"
        style={delay(1100)}
      >
        <span className="font-title text-[32px] font-black text-sdc-6">{entry.period.label}</span>
        <span className="font-mono text-[34px] font-bold text-sdc-5">{entry.period.value}</span>
      </p>
    </>
  );
}
