import { useState } from 'react';
import type { Problem, TextPart } from '../core/proof';
import { label } from '../core/statement';
import type { Notes } from '../notes';
import { classes } from './classes';
import { NoteList } from './NoteList';
import { pickText } from './pickText';
import { Question } from './Question';

interface Props { problem: Problem; notes: Notes; onNotes: (n: Notes) => void; onNext: () => void }

/** ② 条件とは別に、証明したいこと（結論）を見つける */
export function ReadGoal({ problem, notes, onNotes, onNext }: Props) {
  const [message, setMessage] = useState('');
  const [level, setLevel] = useState(0);

  const pick = (t: TextPart) => {
    if (notes.goal) return;
    setLevel(0);
    if (t.goal) { setMessage(''); onNotes({ ...notes, goal: true }); }
    else if (t.sts) setMessage(`「${t.text}」は、もうわかっている条件です。これから証明することを探しましょう。`);
    else setMessage(`「${t.text}」は、証明することではありません。`);
  };
  const askHint = () => { setMessage(''); setLevel(Math.min(2, level + 1)); };

  return (
    <main className="play">
      <Question
        problem={problem} marks={notes.given}
        phrase={pickText(pick, (t) => (t.goal
          ? classes(notes.goal && 'goal', level === 2 && 'glow')
          : t.sts && 'cond'), !notes.goal)}
      />
      <section className="work panel">
        <h2 className="title">{notes.goal ? '結論が見つかりました' : 'この問題で、証明したいことは？'}</h2>
        <div className="talk">
          <p role="status">
            {notes.goal ? `わかっている条件から「${label(problem.solution.st)}」をいうのが、この問題のゴールです。`
              : level ? '「〜を証明しなさい」の前を読みましょう。'
              : message || '証明したいことを「結論」といいます。問題文の枠から、1つタップしましょう。'}
          </p>
          {!notes.goal && <button type="button" className="hint" onClick={askHint}>{level === 1 ? 'もっとヒント' : 'ヒント'}</button>}
        </div>
        {notes.goal && <button type="button" className="go" onClick={onNext}>次へ：図を読む</button>}
        <NoteList problem={problem} notes={notes} goal />
      </section>
    </main>
  );
}
