import type { ReactNode, Ref } from 'react';
import { textParts, type Problem, type TextPart } from '../core/proof';
import type { Notes } from '../notes';
import { FigureBoard, type Trace } from './FigureBoard';
import type { BoardPick } from './usePick';

interface Props {
  problem: Problem;
  /** 集めたところだけ、問題文に下線を引く */
  notes?: Notes;
  marks: string[];
  focus?: string | null;
  trace?: Trace | null;
  pick?: BoardPick | null;
  ref?: Ref<HTMLElement>;
  /** 問題文の各部分の表示。省略すると、集めた条件と証明したいことに下線を引く */
  phrase?: (part: TextPart, key: number) => ReactNode;
}

const underline = (notes?: Notes) => (t: TextPart, key: number) => (!(t.goal ? notes?.goal : t.sts?.every((s) => notes?.given.includes(s))) ? t.text : <span key={key} className={`phrase ${t.goal ? 'goal' : 'cond'}`}>{t.text}</span>);

export function Question({ problem, notes, marks, focus, trace, pick, ref, phrase = underline(notes) }: Props) {
  return (
    <section className="question" aria-label="問題">
      <p className="text">{textParts(problem).map((t, i) => phrase(t, i))}</p>
      <figure ref={ref}><FigureBoard figure={problem.figure} printed={problem.figureGivens} marks={marks} focus={focus} trace={trace} pick={pick} /></figure>
    </section>
  );
}
