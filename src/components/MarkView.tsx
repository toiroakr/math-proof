import { useState } from 'react';
import { textParts, type TextPart } from '../core/proof';
import { meaningsOf } from '../meanings';
import { markOf } from '../mode';
import { NO_NOTES } from '../notes';
import { markCleared } from '../progress';
import { classes } from './classes';
import { Bar, Finished, type ViewProps } from './Frame';
import { MeaningQuiz } from './MeaningQuiz';
import { pickText } from './pickText';
import { Question } from './Question';
import { Restart } from './Restart';

/**
 * 問題文から条件を見つけて、図に印を付ける練習。
 * 「AB=AC」のような条件は見つけるだけで印が付き、中点や垂線などは、何がいえるかを答えると印が付く
 */
export function MarkView({ problem, mode }: ViewProps) {
  const parts = textParts(problem).filter((t) => t.sts);
  const meanings = meaningsOf(problem);
  const marksOf = (t: TextPart) => {
    const mine = meanings.filter((m) => t.sts!.includes(m.st));
    return mine.length ? mine.map((m) => m.mark) : t.sts!;
  };
  /** 図に付けた印 */
  const [marks, setMarks] = useState<string[]>([]);
  const [now, setNow] = useState<string | null>(null);
  const [look, setLook] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [level, setLevel] = useState(0);
  const [done, setDone] = useState(false);

  const isDone = (t: TextPart) => marksOf(t).every((m) => marks.includes(m));
  const part = parts.find((t) => t.text === now);
  const quiz = part && meanings.find((m) => part.sts!.includes(m.st) && !marks.includes(m.mark));
  const next = parts.find((t) => !isDone(t));

  const tap = (t: TextPart) => {
    setLevel(0);
    setLook(null);
    setNow(null);
    if (!t.sts) {
      setMessage(t.goal ? `「${t.text}」は、これから証明することです。印を付けるのは、わかっていることだけです。`
        : t.draws ? `「${t.text}」は、図の形の説明です。印を付けることは、ほかにあります。` : `「${t.text}」には、印を付けることはありません。`);
    } else if (isDone(t)) setMessage(`「${t.text}」の印は、もう付いています。`);
    else if (meanings.some((m) => t.sts!.includes(m.st))) { setMessage(''); setNow(t.text); }
    else {
      setMarks([...marks, ...t.sts]);
      setMessage(`見つけました！ 図に「${t.sts[0]}」の印を付けました。`);
    }
  };
  const answer = () => {
    setMarks([...marks, quiz!.mark]);
    setMessage(`正解！ 図に「${quiz!.answer}」の印を付けました。`);
  };
  const check = () => {
    setLevel(0);
    if (next) setMessage('問題文に、まだ印を付けていない条件があります。もう一度、はじめから読んでみましょう。');
    else { setDone(true); markCleared(problem.id, markOf(mode)); }
  };
  const askHint = () => {
    setMessage(next ? '' : 'もう全部付いています。「全部付けた」を押しましょう。');
    setLevel(Math.min(2, level + 1));
  };

  return (
    <>
      <Bar problem={problem} mode={mode} />
      <main className="play">
        <Question
          problem={problem} notes={NO_NOTES} figure={problem.figure} marks={marks} focus={look}
          phrase={pickText(tap, (t) => classes(!!t.sts && isDone(t) && 'cond', !!quiz && now === t.text && 'now', !quiz && level === 2 && !!next && t.text === next.text && 'glow'))}
        />
        <section className="work panel">
          {done ? <Finished problem={problem} mode={mode} title="印が全部付きました！">わかっていることが、図を見ればひと目でわかるようになりました。</Finished>
            : quiz ? <MeaningQuiz key={quiz.name} meaning={quiz} onRight={answer} onLook={setLook} />
            : <>
              <h2 className="title">問題文の条件を、図の印にしよう</h2>
              <div className="talk">
                <p role="status">{message || (level ? '「＝」「∥」「中点」「垂線」「二等分線」のような、わかっていることを探しましょう。' : '問題文で、わかっていることをタップしましょう。')}</p>
                <button type="button" className="hint" onClick={askHint}>{level === 1 ? 'もっとヒント' : 'ヒント'}</button>
                <button type="button" onClick={check}>全部付けた</button>
              </div>
            </>}
        </section>
      </main>
      {marks.length > 0 && !done && <Restart onRestart={() => { setMarks([]); setNow(null); setLook(null); setMessage(''); setLevel(0); }} />}
    </>
  );
}
