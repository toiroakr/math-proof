import { useState } from 'react';
import { finderGroups, isCalculation, nextReading, read, type Finder } from '../core/reading';
import { reasonName, rule } from '../core/rules';
import { label } from '../core/statement';
import type { StepProps } from '../notes';
import { classes } from './classes';
import { NoteList } from './NoteList';
import { Question } from './Question';
import { PickInput } from './PickInput';
import { usePick } from './usePick';

interface Props extends StepProps { onConditions: () => void }

/** ③ 合同を考える前に、図からいえることを理由つきで集める */
export function ReadFigure({ problem, notes, onNotes, onNext, nextName, onConditions }: Props) {
  const [finder, setFinder] = useState<Finder | null>(null);
  const [message, setMessage] = useState('');
  /** 0: なし、1: 問いかけ、2: 見方を光らせる、3: タップする場所を光らせる */
  const [level, setLevel] = useState(0);
  const reading = nextReading(problem, notes.found, notes.given);
  /** 図からいえることが残っているのに、条件が足りなくて進めない */
  const stuck = reading === 'conditions';
  const next = stuck ? null : reading;

  const choose = (f: Finder | null) => {
    setFinder(f);
    setMessage('');
    picker.clear();
    if (level === 2) setLevel(f && f.id === next?.finder.id ? 3 : 0);
    else setLevel(0);
  };

  const picker = usePick(
    problem.figure, finder, level === 3 && next && finder?.id === next.finder.id ? next.items : null,
    () => setMessage(''),
    (items) => {
      const r = read(problem, notes.found, finder!, items, notes.given);
      if ('error' in r) { setMessage(r.error); return; }
      onNotes({ ...notes, found: [...notes.found, r.found] });
      setMessage(`${isCalculation(r.found.rule) ? '求められました！' : '見つけました！'} ${label(r.found.st)}（${reasonName(r.found.rule, r.found.st)}）`);
      setFinder(null);
      picker.clear();
      setLevel(0);
    },
  );

  const askHint = () => {
    if (!next) {
      setLevel(1);
      setMessage(stuck ? 'いま集めた条件だけでは、これ以上はいえません。条件を読み直してみましょう。' : '証明に使うことは、もう見つかっています。');
      return;
    }
    setMessage('');
    if (finder) {
      // 答えの途中まで合っているときは、選んだものを残す
      if (finder.id === next.finder.id) { if (level < 3 && !picker.onTrack(next.items)) picker.clear(); setLevel(3); } else { setFinder(null); picker.clear(); setLevel(2); }
    } else setLevel(Math.min(2, level + 1));
  };

  const prompt = finder ? finder.ask
    : level && next ? (level === 1 ? rule(next.finder.rule).ask : `「${next.finder.name}」で探してみましょう。`)
    : '合同を考える前に、図からいえることを集めます。何を探しますか？';

  return (
    <main className="play">
      <Question problem={problem} notes={notes} marks={[...notes.given, ...notes.found.map((s) => s.st)]} pick={picker.board} />
      <section className="work panel">
        <h2 className="title">図からいえることは？</h2>
        <div className="talk">
          <p role="status">{picker.error || message || prompt}</p>
          <button type="button" className="hint" onClick={askHint}>ヒント</button>
          {stuck && level > 0 && <button type="button" className="glow" onClick={onConditions}>条件を読み直す</button>}
          {finder && <button type="button" onClick={() => choose(null)}>探し方をかえる</button>}
        </div>
        <div className="pieces">
          {finder ? <PickInput picker={picker} /> : (
            finderGroups(problem).map((g) => <div key={g.title}>
              <h2>{g.title}</h2>
              <div>
                {g.finders.map((f) => (
                  <button
                    key={f.id} type="button" onClick={() => choose(f)}
                    className={classes('piece reason', level === 2 && f.id === next?.finder.id && 'glow')}
                  >{f.name}</button>
                ))}
              </div>
            </div>)
          )}
        </div>
        <NoteList problem={problem} notes={notes} goal />
        <button type="button" className="go" onClick={onNext}>{nextName}</button>
      </section>
    </main>
  );
}
