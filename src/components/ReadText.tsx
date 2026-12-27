import { useState } from 'react';
import { textParts, type Problem, type TextPart } from '../core/proof';
import { label } from '../core/statement';
import type { Notes } from '../progress';
import { classes } from './classes';
import { NoteList } from './NoteList';
import { Question } from './Question';

interface Props { problem: Problem; notes: Notes; onNotes: (n: Notes) => void; onNext: () => void }

/** ① 問題文から、わかっている条件と、証明したいことを見つける */
export function ReadText({ problem, notes, onNotes, onNext }: Props) {
  const [message, setMessage] = useState('');
  const [glow, setGlow] = useState(false);
  const conditions = textParts(problem).filter((t) => t.sts);
  const has = (t: TextPart) => !!t.sts?.every((s) => notes.given.includes(s));
  const left = conditions.filter((t) => !has(t));

  const pick = (t: TextPart) => {
    setGlow(false);
    if (t.goal) {
      if (left.length) setMessage(`「${t.text}」は、これから証明することです。わかっている条件ではありません。`);
      else { setMessage(''); onNotes({ ...notes, goal: true }); }
    } else if (has(t)) {
      setMessage(left.length ? 'それは、もう見つけています。' : 'それは、わかっている条件のほうです。');
    } else {
      setMessage(`条件を図に書きこみました：${t.sts!.map(label).join('、')}`);
      onNotes({ ...notes, given: [...notes.given, ...t.sts!] });
    }
  };

  const prompt = left.length ? '問題文から、わかっている条件をすべて見つけて、タップしましょう。'
    : notes.goal ? '条件と結論がそろいました。' : '条件はそろいました。では、証明したいことはどれですか？';
  const target = left[0]?.text ?? label(problem.solution.st);

  return (
    <main className="play">
      <Question
        problem={problem} marks={notes.given}
        phrase={(t, key) => (
          <button
            key={key} type="button" onClick={() => pick(t)}
            className={classes('phrase', has(t) && 'cond', t.goal && notes.goal && 'goal', glow && t.text === target && 'glow')}
          >{t.text}</button>
        )}
      />
      <section className="work panel">
        {notes.goal
          ? <button type="button" className="go" onClick={onNext}>図を読む</button>
          : null}
        <div className="talk">
          <p role="status">
            {left.length ? message || prompt : message && notes.goal ? message : prompt}
            {left.length > 0 && <small>（あと{left.length}つ）</small>}
          </p>
          {!notes.goal && <button type="button" className="hint" onClick={() => setGlow(true)}>ヒント</button>}
        </div>
        <NoteList problem={problem} notes={notes} />
      </section>
    </main>
  );
}
