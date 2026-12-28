import { useState } from 'react';
import type { TextPart } from '../core/proof';
import { label } from '../core/statement';
import type { CollectProps } from '../notes';
import { classes } from './classes';
import { pickText } from './pickText';
import { Question } from './Question';

/** 条件とは別に、証明したいこと（結論）を見つける */
export function ReadGoal({ problem, notes, onNotes, blocks }: CollectProps) {
  const [message, setMessage] = useState('');
  const [level, setLevel] = useState(0);

  const pick = (t: TextPart) => {
    if (notes.goal) return;
    setLevel(0);
    if (t.goal) { setMessage(''); onNotes({ ...notes, goal: true }); }
    else if (t.sts) setMessage(`「${t.text}」は、わかっている条件のほうです。これから証明することを探しましょう。`);
    else setMessage(`「${t.text}」は、証明することではありません。`);
  };
  const askHint = () => { setMessage(''); setLevel(Math.min(2, level + 1)); };

  return (
    <main className="play">
      <Question
        problem={problem} marks={notes.given}
        phrase={pickText(pick, (t) => (t.goal
          ? classes(notes.goal && 'goal', level === 2 && 'glow')
          : t.sts?.every((s) => notes.given.includes(s)) && 'cond'))}
      />
      <section className="work panel">
        {blocks}
        <h2 className="title">{notes.goal ? '証明したいことが見つかりました' : 'この問題で、証明したいことは？'}</h2>
        <div className="talk">
          <p role="status">
            {notes.goal ? `わかっている条件から「${label(problem.solution.st)}」をいうのが、この問題のゴールです。`
              : level ? '「〜を証明しなさい」の前を読みましょう。'
              : message || '問題文の、証明したいことが書いてあるところをタップしましょう。'}
          </p>
          {!notes.goal && <button type="button" className="hint" onClick={askHint}>{level === 1 ? 'もっとヒント' : 'ヒント'}</button>}
        </div>
      </section>
    </main>
  );
}
