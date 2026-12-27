import type { ReactNode, Ref } from 'react';
import { textParts, type Problem, type TextPart } from '../core/proof';
import { FigureBoard, type Trace } from './FigureBoard';
import type { BoardPick } from './usePick';

interface Props {
  problem: Problem;
  marks: string[];
  focus?: string | null;
  trace?: Trace | null;
  pick?: BoardPick | null;
  ref?: Ref<HTMLElement>;
  /** 問題文の各部分の表示。省略すると、条件と結論に下線を引く */
  phrase?: (part: TextPart, key: number) => ReactNode;
}

const underline = (t: TextPart, key: number) => (!t.sts && !t.goal ? t.text : <span key={key} className={`phrase ${t.goal ? 'goal' : 'cond'}`}>{t.text}</span>);

export function Question({ problem, marks, focus, trace, pick, ref, phrase = underline }: Props) {
  return (
    <section className="question" aria-label="問題">
      <p className="text">{textParts(problem).map((t, i) => phrase(t, i))}</p>
      <figure ref={ref}><FigureBoard figure={problem.figure} printed={problem.figureGivens} marks={marks} focus={focus} trace={trace} pick={pick} /></figure>
    </section>
  );
}
