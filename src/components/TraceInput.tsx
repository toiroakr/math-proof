import type { Figure } from '../core/figure';
import { LENGTH } from '../core/trace';
import { classes } from './classes';
import type { Tracer } from './useTrace';

const SIGN = { seg: '', ang: '∠', tri: '△' };

/** なぞっている形の表示と、点の名前でも選べるボタン */
export function TraceInput({ tracer: { spec, trace, draft, erase }, figure }: { tracer: Tracer; figure: Figure }) {
  if (!spec || !trace) return null;
  const box = (i: number) => (
    <span className={classes(i ? 'two' : 'one', draft.length === i + 1 && 'now')}>
      {SIGN[spec.shape]}{(draft[i] ?? '').padEnd(LENGTH[spec.shape], '＿')}
    </span>
  );
  return (
    <div className="facts">
      <h2>図の点をなぞるか、点の名前をえらぶ</h2>
      <div className="built" aria-live="polite">
        {box(0)}
        {spec.count === 2 && <>{spec.shape === 'tri' ? '≡' : spec.id === 'para' ? '∥' : '='}{box(1)}</>}
      </div>
      <div>
        <button type="button" className="piece erase" disabled={!draft.join('')} onClick={erase}>1つ消す</button>
        {Object.keys(figure.points).sort().map((c) => (
          <button
            key={c} type="button" className={classes('piece point', trace.next === c && 'glow')}
            onClick={() => { trace.onPoint(c); trace.onRelease(); }}
          >{c}</button>
        ))}
      </div>
    </div>
  );
}
