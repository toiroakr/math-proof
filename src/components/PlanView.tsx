import { useState } from 'react';
import { CONDITIONS, elements, goalsAbove, outerOf, wayBy, whyNotJudge, whyNotTriangles, whyNotUse } from '../core/hypothesis';
import { isGiven } from '../core/proof';
import { rule, type RuleId } from '../core/rules';
import { label, parse } from '../core/statement';
import { markOf } from '../mode';
import { allRead } from '../notes';
import { markCleared } from '../progress';
import { classes } from './classes';
import { Bar, Finished, type ViewProps } from './Frame';
import { Question } from './Question';
import { TraceInput } from './TraceInput';
import { useTrace } from './useTrace';

/** どの三角形の合同がいえればよいか、どの合同条件でいけそうかの仮説を立て、あと何がいえればよいかを考える練習。それをどうやっていうかは問わない */
export function PlanView({ problem, mode }: ViewProps) {
  const notes = allRead(problem);
  const outer = outerOf(problem);
  const goal = problem.solution.st;
  /** 合同をいう三角形。三角形の合同を証明する問題では、はじめから決まっている */
  const [tris, setTris] = useState<string | null>(outer === problem.solution ? outer.st : null);
  const above = [...goalsAbove(problem, outer), ...(tris ? [tris] : [])];
  const all = tris ? elements(problem, tris) : [];
  const [id, setId] = useState<RuleId | null>(null);
  const [picks, setPicks] = useState<string[]>([]);
  const [tried, setTried] = useState<RuleId[]>([]);
  const [message, setMessage] = useState('');
  const [level, setLevel] = useState(0);
  const [done, setDone] = useState(false);

  const tracer = useTrace(problem.figure, !tris, level === 2 ? outer.st.replaceAll('△', '').split('≡') : null, ([a, b]) => {
    const st = `△${a}≡△${b}`;
    const no = whyNotTriangles(problem, st);
    setLevel(0);
    if (no) { setMessage(no); return; }
    setTris(st);
    setMessage(`そうですね。${st}がいえれば、「${goal}」がいえます。では、どの合同条件でいけそうですか？`);
  });

  const best = tris && id && wayBy(problem, tris, id, above);
  const way = tris && [outer.rule, ...CONDITIONS].find((c) => wayBy(problem, tris, c, above));
  const lack = picks.filter((st) => !isGiven(problem, st));
  const toggle = (st: string) => {
    const after = picks.includes(st) ? picks.filter((x) => x !== st) : [...picks.slice(0, 2), st];
    setPicks(after);
    setLevel(0);
    setMessage('');
    if (after.length < 3) return;
    const no = whyNotJudge(problem, tris!, id!, after) ?? after.map((x) => whyNotUse(problem, x, above)).find(Boolean);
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

  const s = parse(goal);
  const where = s.kind === 'seg' || s.kind === 'ang' ? `${goal.split('=').join('をふくむ三角形と、')}をふくむ三角形を、図から探しましょう。`
    : '平行をいうには、錯角か同位角が等しければいいですね。その角をふくむ三角形を、図から探しましょう。';
  const text = !tris ? (level ? where : 'まだ証明できなくてかまいません。使えそうな三角形を2つ、対応する頂点の順になぞりましょう。')
    : !id ? (level && way ? rule(way).ask : 'わかっていることを見て、いけそうな合同条件の仮説を立てましょう。')
    : !level ? `「${rule(id).name}」でいくなら、等しいといいたい3つはどれですか？`
    : best ? 'まず、もうわかっているものを入れましょう。残りは、図を見て、いえそうなものを考えます。'
    : 'この合同条件に必要な3つは、そろいそうにありません。';

  return (
    <>
      <Bar problem={problem} mode={mode} />
      <main className="play">
        <Question problem={problem} notes={notes} marks={[...notes.given, ...picks]} focus={tris} trace={done ? null : tracer.trace} />
        <section className="work panel">
          {done ? (
            <Finished problem={problem} mode={mode} title="いい仮説です！">
              {lack.length ? `あと「${lack.map(label).join('」「')}」がいえれば、` : 'もう3つともわかっているので、'}「{rule(id!).name}」で{tris}を証明できます。{tris !== goal && `そこから、「${goal}」もいえます。`}
            </Finished>
          ) : <>
            <h2 className="title">{id ? 'あと何がいえればいい？' : tris ? `${tris}は、どの合同条件でいけそう？` : `「${goal}」をいうには、どの三角形の合同がいえればいい？`}</h2>
            <div className="talk">
              <p role="status">{tracer.error || message || text}</p>
              <button type="button" className="hint" onClick={() => { setMessage(''); if (level) tracer.clear(); setLevel(Math.min(2, level + 1)); }}>{level === 1 ? 'もっとヒント' : 'ヒント'}</button>
              {id && <button type="button" className={classes(level > 0 && !best && 'glow')} onClick={rethink}>仮説を見直す</button>}
            </div>
            <div className="pieces">
              {!tris ? <TraceInput tracer={tracer} figure={problem.figure} /> : !id ? (
                <div><div>
                  {CONDITIONS.map((c) => (
                    <button key={c} type="button" className={classes('piece reason', level === 2 && c === way && 'glow')} onClick={() => { setId(c); setMessage(''); setLevel(0); }}>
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
