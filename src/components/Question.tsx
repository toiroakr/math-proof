import type { ReactNode, Ref } from 'react';
import { textParts, type Problem, type TextPart } from '../core/proof';
import { FigureBoard, type Trace } from './FigureBoard';

interface Props {
  problem: Problem;
  marks: string[];
  focus?: string | null;
  trace?: Trace | null;
  ref?: Ref<HTMLElement>;
  /** 条件と結論の部分の表示。省略すると下線だけ引く */
  phrase?: (part: TextPart, key: number) => ReactNode;
}

const underline = (t: TextPart, key: number) => <span key={key} className={`phrase ${t.goal ? 'goal' : 'cond'}`}>{t.text}</span>;

export function Question({ problem, marks, focus, trace, ref, phrase = underline }: Props) {
  return (
    <section className="question" aria-label="問題">
      <p className="text">{textParts(problem).map((t, i) => (t.sts || t.goal ? phrase(t, i) : t.text))}</p>
      <figure ref={ref}><FigureBoard figure={problem.figure} marks={marks} focus={focus} trace={trace} /></figure>
    </section>
  );
}
