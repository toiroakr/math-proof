import type { Problem } from '../core/proof';
import { reasonName } from '../core/rules';
import { label } from '../core/statement';
import type { Notes } from '../notes';

export function NoteList({ problem, notes }: { problem: Problem; notes: Notes }) {
  if (!notes.given.length) return null;
  return (
    <section className="notes" aria-label="集めたこと">
      <h2>集めたこと</h2>
      <ul>
        {notes.goal && <li><b>{label(problem.solution.st)}</b><span>証明したいこと（結論）</span></li>}
        {notes.given.map((st) => <li key={st}><b>{label(st)}</b><span>{problem.figureGivens?.includes(st) ? '図の印の条件' : '問題文の条件'}</span></li>)}
        {notes.found.map((s) => <li key={s.st}><b>{label(s.st)}</b><span>{reasonName(s.rule, s.st)}</span></li>)}
      </ul>
    </section>
  );
}
