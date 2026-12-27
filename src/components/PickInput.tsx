import { classes } from './classes';
import type { Picker } from './usePick';

/** 図からタップして選んだ辺や角の表示 */
export function PickInput({ picker: { spec, picks, slot, others, glow, choose, focus } }: { picker: Picker }) {
  if (!spec) return null;
  const [sign, what] = spec.shape === 'seg' ? ['', '辺'] : ['∠', '角'];
  const box = (i: number) => (
    <button type="button" className={classes(i ? 'two' : 'one', slot === i && 'now')} onClick={() => focus(i)}>
      {picks[i] ? sign + picks[i] : <small>{what}をタップ</small>}
    </button>
  );
  return (
    <div className="facts">
      <h2>図の{what}を、そのままタップ</h2>
      <div className="built" aria-live="polite">
        {box(0)}
        {spec.count === 2 && <>{spec.id === 'para' ? '∥' : '='}{box(1)}</>}
      </div>
      {others.length > 0 && (
        <div className="others">
          <span>ここに重なっている{what}：</span>
          {others.map((s) => <button key={s} type="button" className={classes('piece point', s === glow && 'glow')} onClick={() => choose(s)}>{sign}{s}</button>)}
        </div>
      )}
    </div>
  );
}
