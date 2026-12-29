import { useState } from 'react';
import { CONDITIONS, targetOf, whyNotJudge } from '../core/hypothesis';
import { rule, type RuleId } from '../core/rules';
import { parse } from '../core/statement';
import { markOf } from '../mode';
import { markCleared } from '../progress';
import { classes } from './classes';
import { FigureBoard } from './FigureBoard';
import { Bar, Finished, type ViewProps } from './Frame';

/** 図の印だけを見て、どの合同条件にあてはまるかを見分ける練習 */
export function JudgeView({ problem, mode }: ViewProps) {
  const target = targetOf(problem);
  const facts = target.kids.map((k) => k.st);
  const [message, setMessage] = useState('');
  const [level, setLevel] = useState(0);
  const [done, setDone] = useState(false);
  const s = parse(target.st);
  const names = s.kind === 'cong' ? `△${s.a}と△${s.b}` : '';

  const choose = (id: RuleId) => {
    const no = whyNotJudge(problem, target.st, id, facts);
    if (no) { setMessage(no); return; }
    setDone(true);
    markCleared(problem.id, markOf(mode));
  };

  return (
    <>
      <Bar problem={problem} mode={mode} />
      <main className="play">
        <section className="question" aria-label="問題">
          <p className="text">{names}で、図の同じ印を付けたところが、それぞれ等しいとわかっています。</p>
          <figure><FigureBoard figure={problem.figure} marks={facts} focus={target.st} /></figure>
        </section>
        <section className="work panel">
          {done ? (
            <Finished problem={problem} mode={mode} title="正解！">「{rule(target.rule).because}」から、{target.st}がいえます。</Finished>
          ) : <>
            <h2 className="title">どの合同条件が使える？</h2>
            <div className="talk">
              <p role="status">{level === 1 ? '等しい辺と角は、それぞれ何組ありますか？ 位置も見ましょう。' : message || '図の印を見て、えらびましょう。'}</p>
              <button type="button" className="hint" onClick={() => { setMessage(''); setLevel(Math.min(2, level + 1)); }}>{level === 1 ? 'もっとヒント' : 'ヒント'}</button>
            </div>
            <div className="pieces">
              <div><div>
                {CONDITIONS.map((id) => (
                  <button key={id} type="button" className={classes('piece reason', level === 2 && id === target.rule && 'glow')} onClick={() => { if (level === 1) setLevel(0); choose(id); }}>{rule(id).name}</button>
                ))}
              </div></div>
            </div>
          </>}
        </section>
      </main>
    </>
  );
}
