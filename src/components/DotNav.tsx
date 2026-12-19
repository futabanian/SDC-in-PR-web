type Props = {
  items: readonly { id: string; label: string }[];
  index: number;
  onSelect: (i: number) => void;
  /** 色の濃い背景の上では白い点にする */
  light?: boolean;
};

/** 画面右端のページ送りドット。ホバーでページ名を表示 */
export default function DotNav({ items, index, onSelect, light = false }: Props) {
  const on = light ? 'bg-white shadow-[0_0_6px_rgba(0,20,26,.5)]' : 'bg-sdc-4';
  const off = light
    ? 'bg-white/60 shadow-[0_0_6px_rgba(0,20,26,.5)] group-hover:bg-white/90'
    : 'bg-sdc-4/35 group-hover:bg-sdc-4/70';
  return (
    <nav aria-label="ページ" className="fixed right-4 top-1/2 z-20 -translate-y-1/2 md:right-7">
      <ul className="flex flex-col items-end gap-4">
        {items.map((item, i) => {
          const active = i === index;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onSelect(i)}
                aria-current={active ? 'page' : undefined}
                className="group flex items-center gap-3 rounded-full p-1 outline-none focus-visible:ring-2 focus-visible:ring-sdc-3"
              >
                <span
                  className="whitespace-nowrap rounded-full bg-sdc-paper/90 px-2 py-0.5 font-body text-sm font-bold text-sdc-5 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
                >
                  {item.label}
                </span>
                <span
                  className={`block w-2.5 rounded-full transition-all duration-300 ${
                    active ? `h-7 ${on}` : `h-2.5 ${off}`
                  }`}
                />
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
