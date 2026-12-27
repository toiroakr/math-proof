import { useState } from 'react';
import { textParts, type Problem, type TextPart } from '../core/proof';
import { label } from '../core/statement';
import type { Notes } from '../progress';
import { classes } from './classes';
import { NoteList } from './NoteList';
import { Question } from './Question';

interface Props { problem: Problem; notes: Notes; onNotes: (n: Notes) => void; onNext: () => void }

/** 条件でも結論でもない部分も、名前や読点の区切りでタップできるようにする。答えの場所を見た目で教えないため */
const chunks = (t: TextPart): TextPart[] => (t.sts || t.goal ? [t]
  : (t.text.match(/[△∠]?[A-Z]+|[^A-Z△∠、。]+|[、。]/g) ?? []).map((text) => ({ text })));

/** ① 問題文から、わかっている条件と、証明したいことを見つける */
export function ReadText({ problem, notes, onNotes, onNext }: Props) {
  const [message, setMessage] = useState('');
  /** 1: 言葉で手がかりを出す、2: 場所を光らせる */
  const [level, setLevel] = useState(0);
  const conditions = textParts(problem).filter((t) => t.sts);
  const has = (t: TextPart) => !!t.sts?.every((s) => notes.given.includes(s));
  const left = conditions.filter((t) => !has(t));

  const pick = (t: TextPart) => {
    setLevel(0);
    if (!t.sts && !t.goal) {
      setMessage(left.length
        ? `「${t.text}」だけでは、条件になりません。等しい、平行、中点など、何かがいえるところを探しましょう。`
        : `「${t.text}」ではありません。「〜を証明しなさい」の前を読みましょう。`);
    } else if (t.goal) {
      if (left.length) setMessage(`「${t.text}」は、これから証明することです。わかっている条件ではありません。`);
      else { setMessage(''); onNotes({ ...notes, goal: true }); }
    } else if (has(t)) {
      setMessage(left.length ? 'それは、もう見つけています。' : 'それは、わかっている条件のほうです。');
    } else {
      setMessage(left.length > 1 ? `条件を図に書きこみました：${t.sts!.map(label).join('、')}` : '');
      onNotes({ ...notes, given: [...notes.given, ...t.sts!] });
    }
  };

  const prompt = left.length ? '問題文を読んで、わかっている条件をすべてタップしましょう。'
    : notes.goal ? '条件と結論がそろいました。' : '条件はそろいました。では、証明したいことはどれですか？';
  const clue = left.length ? '「＝」や「∥」のほかに、「中点」「二等分線」「垂線」「正三角形」のような言葉も条件になります。'
    : '「〜を証明しなさい」の前を読みましょう。';
  const target = left[0]?.text ?? label(problem.solution.st);

  return (
    <main className="play">
      <Question
        problem={problem} marks={notes.given}
        phrase={(part, key) => chunks(part).map((t, i) => (/^[、。]$/.test(t.text) ? t.text : (
          // 長い文でも途中で折り返せるよう、button ではなく span にする
          <span
            key={`${key}-${i}`} role="button" tabIndex={0} onClick={() => pick(t)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(t); } }}
            className={classes('phrase', 'pick', has(t) && 'cond', t.goal && notes.goal && 'goal', level === 2 && (t.sts || t.goal) && t.text === target && 'glow')}
          >{t.text}</span>
        )))}
      />
      <section className="work panel">
        {notes.goal
          ? <button type="button" className="go" onClick={onNext}>図を読む</button>
          : null}
        <div className="talk">
          <p role="status">
            {level ? clue : message || prompt}
            {left.length > 0 && <small>（あと{left.length}つ）</small>}
          </p>
          {!notes.goal && <button type="button" className="hint" onClick={() => { setMessage(''); setLevel(Math.min(2, level + 1)); }}>{level === 1 ? 'もっとヒント' : 'ヒント'}</button>}
        </div>
        <NoteList problem={problem} notes={notes} />
      </section>
    </main>
  );
}
