import { useState } from 'react';
import { meaningsOf } from '../meanings';
import { markOf } from '../mode';
import { markCleared } from '../progress';
import { FigureBoard } from './FigureBoard';
import { Bar, Finished, type ViewProps } from './Frame';
import { MeaningQuiz } from './MeaningQuiz';

/** 中点や垂線などの条件を1つずつ見て、そこからいえることを答える練習 */
export function MeaningView({ problem, mode }: ViewProps) {
  const all = meaningsOf(problem);
  const [n, setN] = useState(0);
  const [right, setRight] = useState(false);
  const [look, setLook] = useState<string | null>(null);
  const now = all[n];
  const last = n === all.length - 1;
  const reason = `${now.means}だから、「${now.answer}」がいえます。`;

  const answer = () => {
    setRight(true);
    if (last) markCleared(problem.id, markOf(mode));
  };
  return (
    <>
      <Bar problem={problem} mode={mode} />
      <main className="play">
        <section className="question" aria-label="図">
          <figure><FigureBoard figure={problem.figure} marks={all.slice(0, right ? n + 1 : n).map((m) => m.mark)} focus={right ? now.answer : look} /></figure>
        </section>
        <section className="work panel">
          {!right ? <MeaningQuiz key={n} meaning={now} onRight={answer} onLook={setLook} />
            : last ? <Finished problem={problem} mode={mode} title="正解！">{reason}</Finished>
            : <>
              <p className="given">{now.name}</p>
              <h2 className="title">正解！</h2>
              <p className="reason-text" role="status">{reason}</p>
              <button type="button" className="start onward" onClick={() => { setN(n + 1); setRight(false); setLook(null); }}>次の条件へ</button>
            </>}
        </section>
      </main>
    </>
  );
}
