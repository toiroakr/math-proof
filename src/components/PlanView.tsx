import { useState } from 'react';
import { CONDITIONS, elements, goalsAbove, targetOf, wayBy, whyNotJudge, whyNotUse } from '../core/hypothesis';
import { isGiven } from '../core/proof';
import { rule, type RuleId } from '../core/rules';
import { label } from '../core/statement';
import { markOf } from '../mode';
import { allRead } from '../notes';
import { markCleared } from '../progress';
import { classes } from './classes';
import { Bar, Finished, type ViewProps } from './Frame';
import { Question } from './Question';

/** どの合同条件でいけそうかの仮説を立て、あと何がいえればよいかを考える練習。それをどうやっていうかは問わない */
export function PlanView({ problem, mode }: ViewProps) {
  const notes = allRead(problem);
  const target = targetOf(problem);
  const above = goalsAbove(problem, target);
  const all = elements(problem, target.st);
  const [id, setId] = useState<RuleId | null>(null);
  const [picks, setPicks] = useState<string[]>([]);
  const [tried, setTried] = useState<RuleId[]>([]);
  const [message, setMessage] = useState('');
  const [level, setLevel] = useState(0);
  const [done, setDone] = useState(false);

  const best = id && wayBy(problem, target.st, id, above);
  const lack = picks.filter((st) => !isGiven(problem, st));
  const toggle = (st: string) => {
    const after = picks.includes(st) ? picks.filter((x) => x !== st) : [...picks.slice(0, 2), st];
    setPicks(after);
    setLevel(0);
    setMessage('');
    if (after.length < 3) return;
    const no = whyNotJudge(problem, target.st, id!, after) ?? after.map((x) => whyNotUse(problem, x, above)).find(Boolean);
    if (no) { setMessage(no); return; }
    setDone(true);
    markCleared(problem.id, markOf(mode));
  };
  const rethink = () => {
    setTried([...tried, id!]);
    setId(null);
    setPicks([]);
    setLevel(0);
    setMessage('仮説を見直しましょう。ほかの合同条件ならどうですか？');
  };
  const wrong = best ? picks.filter((x) => !best.includes(x)) : [];
  const hintAt = (st: string) => level === 2 && !!best && (wrong.length ? wrong[0] === st : best.includes(st) && !picks.includes(st));

  const text = !id ? (level ? rule(target.rule).ask : 'わかっていることを見て、いけそうな合同条件の仮説を立てましょう。')
    : !level ? `「${rule(id).name}」でいくなら、等しいといいたい3つはどれですか？`
    : best ? 'まず、もうわかっているものを入れましょう。残りは、図を見て、いえそうなものを考えます。'
    : 'この合同条件に必要な3つは、そろいそうにありません。';

  return (
    <>
      <Bar problem={problem} mode={mode} />
      <main className="play">
        <Question problem={problem} notes={notes} marks={[...notes.given, ...picks]} focus={target.st} />
        <section className="work panel">
          {done ? (
            <Finished problem={problem} mode={mode} title="いい仮説です！">
              {lack.length ? `あと「${lack.map(label).join('」「')}」がいえれば、` : 'もう3つともわかっているので、'}「{rule(id!).name}」で{target.st}を証明できます。
            </Finished>
          ) : <>
            <h2 className="title">{id ? 'あと何がいえればいい？' : `${target.st}は、どの合同条件でいけそう？`}</h2>
            <div className="talk">
              <p role="status">{message || text}</p>
              <button type="button" className="hint" onClick={() => { setMessage(''); setLevel(Math.min(2, level + 1)); }}>{level === 1 ? 'もっとヒント' : 'ヒント'}</button>
              {id && <button type="button" className={classes(level > 0 && !best && 'glow')} onClick={rethink}>仮説を見直す</button>}
            </div>
            <div className="pieces">
              {!id ? (
                <div><div>
                  {CONDITIONS.map((c) => (
                    <button key={c} type="button" className={classes('piece reason', level === 2 && c === target.rule && 'glow')} onClick={() => { setId(c); setMessage(''); setLevel(0); }}>
                      {rule(c).name}{tried.includes(c) && <small>（見直した仮説）</small>}
                    </button>
                  ))}
                </div></div>
              ) : [all.slice(0, 3), all.slice(3)].map((sts, i) => (
                <div key={i}>
                  <h2>{i ? '対応する角' : '対応する辺'}</h2>
                  <div>
                    {sts.map((st) => (
                      <button key={st} type="button" aria-pressed={picks.includes(st)} className={classes('piece choice', hintAt(st) && 'glow')} onClick={() => toggle(st)}>
                        {st}{isGiven(problem, st) && <small>わかっている</small>}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>}
        </section>
      </main>
    </>
  );
}
