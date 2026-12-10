import React, { useEffect, useRef } from 'react';

interface MoveListProps {
  history: string[];
}

/**
 * Moves as a horizontal strip on small screens and a two-column table on
 * large ones. Both keep the latest move in view.
 */
export const MoveList: React.FC<MoveListProps> = ({ history }) => {
  const stripRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    stripRef.current?.scrollTo({ left: stripRef.current.scrollWidth, behavior: 'smooth' });
    tableRef.current?.scrollTo({ top: tableRef.current.scrollHeight, behavior: 'smooth' });
  }, [history.length]);

  if (history.length === 0) {
    return <div className="px-4 py-3 text-xs text-zinc-500 text-center">No moves yet.</div>;
  }

  const rows: { n: number; white: string; black?: string }[] = [];
  for (let i = 0; i < history.length; i += 2) {
    rows.push({ n: i / 2 + 1, white: history[i], black: history[i + 1] });
  }
  const lastIndex = history.length - 1;
  const moveClass = (index: number) =>
    `px-1.5 py-0.5 rounded font-mono ${
      index === lastIndex ? 'bg-zinc-600/70 text-white' : 'text-zinc-300'
    }`;

  return (
    <>
      <div ref={stripRef} className="lg:hidden flex items-center gap-1 overflow-x-auto scrollbar-hide px-3 py-2.5 text-[13px] whitespace-nowrap">
        {rows.map((row, r) => (
          <React.Fragment key={row.n}>
            <span className="text-zinc-500 font-mono text-xs ml-1">{row.n}.</span>
            <span className={moveClass(r * 2)}>{row.white}</span>
            {row.black && <span className={moveClass(r * 2 + 1)}>{row.black}</span>}
          </React.Fragment>
        ))}
      </div>

      <div ref={tableRef} className="hidden lg:block flex-1 min-h-0 overflow-y-auto scrollbar-hide">
        <table className="w-full text-sm">
          <tbody>
            {rows.map((row, r) => (
              <tr key={row.n} className={r % 2 === 0 ? 'bg-zinc-800/40' : ''}>
                <td className="w-12 pl-4 py-1.5 text-zinc-500 font-mono text-xs">{row.n}.</td>
                <td className="py-1"><span className={moveClass(r * 2)}>{row.white}</span></td>
                <td className="py-1 pr-3">
                  {row.black && <span className={moveClass(r * 2 + 1)}>{row.black}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};
