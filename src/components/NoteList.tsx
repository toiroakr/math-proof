import type { Problem } from '../core/proof';
import { reasonName } from '../core/rules';
import { label } from '../core/statement';
import type { Notes } from '../notes';
import { classes } from './classes';

/** 集めたこと。goal を付けると、結論の欄も（まだなら空のまま）見せる */
export function NoteList({ problem, notes, goal }: { problem: Problem; notes: Notes; goal?: boolean }) {
  if (!notes.given.length) return null;
  return (
    <div className="notes">
      <section>
        <h2>わかっている条件</h2>
        <ul>
          {notes.given.map((st) => (
            <li key={st}><b>{label(st)}</b><span>{problem.figureGivens?.includes(st) ? '図の印' : '問題文'}</span></li>
          ))}
        </ul>
      </section>
      {notes.found.length > 0 && (
        <section>
          <h2>図から読み取ったこと</h2>
          <ul>{notes.found.map((s) => <li key={s.st}><b>{label(s.st)}</b><span>{reasonName(s.rule, s.st)}</span></li>)}</ul>
        </section>
      )}
      {goal && (
        <section className={classes('aim', !notes.goal && 'empty')}>
          <h2>証明したいこと（結論）</h2>
          <b>{notes.goal ? label(problem.solution.st) : '？'}</b>
        </section>
      )}
    </div>
  );
}
