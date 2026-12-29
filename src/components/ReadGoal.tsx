import { useState } from 'react';
import type { TextPart } from '../core/proof';
import { parse, type Kind } from '../core/statement';
import type { CollectProps } from '../notes';
import { classes } from './classes';
import { pickText } from './pickText';
import { lineOf, Question } from './Question';

/** 証明問題の種類。どの問題でも同じ選択肢を出す */
const KINDS: { kind: Kind; name: string; flow: string }[] = [
  { kind: 'cong', name: '三角形の合同を証明する問題', flow: '合同条件にあてはまる3つを探していきましょう。' },
  { kind: 'seg', name: '合同を使って、辺が等しいことを証明する問題', flow: 'その辺をふくむ三角形の合同がいえれば、証明できそうです。' },
  { kind: 'ang', name: '合同を使って、角が等しいことを証明する問題', flow: 'その角をふくむ三角形の合同がいえれば、証明できそうです。' },
  { kind: 'para', name: '合同を使って、平行を証明する問題', flow: '平行をいうには、等しい角が必要です。その角をふくむ三角形の合同を考えていきましょう。' },
];

/** まず証明したいこと（結論）を見つけ、どんな証明問題かを見分ける */
export function ReadGoal({ problem, notes, onNotes, blocks }: CollectProps) {
  const [message, setMessage] = useState('');
  const [level, setLevel] = useState(0);

  const line = lineOf(problem, notes);
  const goal = problem.solution.st;
  const kind = KINDS.find((k) => k.kind === parse(goal).kind)!;
  const choose = (k: Kind) => {
    setLevel(0);
    if (k === kind.kind) { setMessage(''); onNotes({ ...notes, kind: true }); }
    else setMessage(`証明したいのは「${goal}」です。「=」「≡」「∥」のどれで結ばれた、何と何のことですか？`);
  };
  const pick = (t: TextPart) => {
    if (notes.goal) return;
    setLevel(0);
    if (t.goal) { setMessage(''); onNotes({ ...notes, goal: true }); }
    else if (t.sts) setMessage(`「${t.text}」は、問題文からわかることのほうです。これから証明することを探しましょう。`);
    else setMessage(`「${t.text}」は、証明することではありません。`);
  };
  const askHint = () => { setMessage(''); setLevel(Math.min(2, level + 1)); };

  return (
    <main className="play">
      <Question
        problem={problem} notes={notes} marks={notes.given}
        phrase={pickText(pick, (t) => classes(line(t), t.goal && level === 2 && !notes.goal && 'glow'))}
      />
      <section className="work panel">
        {blocks}
        <h2 className="title">{notes.goal ? (notes.kind ? '証明したいことがわかりました' : 'これは、どんな証明問題？') : 'この問題で、証明したいことは？'}</h2>
        <div className="talk">
          <p role="status">
            {notes.kind ? `「${goal}」を証明します。${kind.flow}`
              : notes.goal ? message || (level ? `「${goal}」は、何と何の関係を表していますか？` : `「${goal}」を証明する問題ですね。種類を見分けましょう。`)
              : level ? '「〜を証明しなさい」の前を読みましょう。'
              : message || '問題文の、証明したいことが書いてあるところをタップしましょう。'}
          </p>
          {!notes.kind && <button type="button" className="hint" onClick={askHint}>{level === 1 ? 'もっとヒント' : 'ヒント'}</button>}
        </div>
        {notes.goal && !notes.kind && (
          <div className="pieces">
            <div><div>
              {KINDS.map((k) => <button key={k.kind} type="button" className={classes('piece reason', level === 2 && k === kind && 'glow')} onClick={() => choose(k.kind)}>{k.name}</button>)}
            </div></div>
          </div>
        )}
      </section>
    </main>
  );
}
