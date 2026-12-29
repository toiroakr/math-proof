import type { Problem } from '../core/proof';
import { settledShapes } from '../core/sketch';
import { label } from '../core/statement';
import type { Notes } from '../notes';

type Row = { text: string; from: string };

function List({ title, rows }: { title: string; rows: Row[] }) {
  if (!rows.length) return null;
  return (
    <section>
      <h2>{title}</h2>
      <ul>{rows.map((r) => <li key={r.text}><b>{r.text}</b><span>{r.from}</span></li>)}</ul>
    </section>
  );
}

/** 問題文と図から読み取ったこと */
export function GivenList({ problem, notes }: { problem: Problem; notes: Notes }) {
  const rows = [
    ...settledShapes(problem, notes).map((t) => ({ text: t.replace(/[でのに]$/, ''), from: '図の形' })),
    ...notes.given.map((st) => ({ text: label(st), from: problem.figureGivens?.includes(st) ? '図の印' : '条件' })),
  ];
  return <div className="notes"><List title="読み取ったこと" rows={rows} /></div>;
}
