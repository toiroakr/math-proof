import type { Problem } from '../core/proof';
import { isCalculation } from '../core/reading';
import { reasonName } from '../core/rules';
import { label } from '../core/statement';
import type { Notes } from '../notes';

type Row = { st: string; from: string };

function List({ title, rows }: { title: string; rows: Row[] }) {
  if (!rows.length) return null;
  return (
    <section>
      <h2>{title}</h2>
      <ul>{rows.map((r) => <li key={r.st}><b>{label(r.st)}</b><span>{r.from}</span></li>)}</ul>
    </section>
  );
}

/** 見つけた条件と、それが書いてあった場所 */
export function GivenList({ problem, notes }: { problem: Problem; notes: Notes }) {
  const rows = notes.given.map((st) => ({ st, from: problem.figureGivens?.includes(st) ? '図の印' : '問題文' }));
  return <div className="notes"><List title="見つけた条件" rows={rows} /></div>;
}

/** 図からいえたことと、その理由 */
export function FoundList({ notes }: { notes: Notes }) {
  const rows = (calc: boolean) => notes.found.filter((s) => isCalculation(s.rule) === calc).map((s) => ({ st: s.st, from: reasonName(s.rule, s.st) }));
  return (
    <div className="notes">
      <List title="計算で求めたこと" rows={rows(true)} />
      <List title="等しいとわかったこと" rows={rows(false)} />
    </div>
  );
}
