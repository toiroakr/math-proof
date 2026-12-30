import { useMemo, type ReactNode, type Ref } from 'react';
import type { Figure } from '../core/figure';
import { textParts, type Problem, type TextPart } from '../core/proof';
import { isRead, poses, sketch } from '../core/sketch';
import type { Notes } from '../notes';
import { FigureBoard, type Move, type Trace } from './FigureBoard';
import type { BoardPick } from './usePick';

interface Props {
  problem: Problem;
  /** 読み取ったところだけ、図にかき、問題文に下線を引く */
  notes: Notes;
  marks: string[];
  /** 自分でかいた図。省略すると、読み取ったことからかく */
  figure?: Figure;
  focus?: string | null;
  trace?: Trace | null;
  pick?: BoardPick | null;
  move?: Move | null;
  /** 枠に収める図。省略すると、読み取り方しだいで現れる形 */
  frame?: Figure[];
  ref?: Ref<HTMLElement>;
  /** 問題文の各部分の表示。省略すると、集めた条件と証明したいことに下線を引く */
  phrase?: (part: TextPart, key: number) => ReactNode;
}

/** 読み取ったところに引く下線の種類。まだなら false */
export const lineOf = (problem: Problem, notes: Notes) => {
  const read = isRead(problem, notes);
  return (t: TextPart) => read(t) && (t.goal ? 'goal' : t.sts ? 'cond' : 'shape');
};
const underline = (look: ReturnType<typeof lineOf>) => (t: TextPart, key: number) => {
  const line = look(t);
  return line ? <span key={key} className={`phrase ${line}`}>{t.text}</span> : t.text;
};

export function Question({ problem, notes, marks, figure: own, focus, trace, pick, move, frame: given, ref, phrase = underline(lineOf(problem, notes)) }: Props) {
  const read = useMemo(() => sketch(problem, notes), [problem, notes]);
  const frame = useMemo(() => poses(problem), [problem]);
  return (
    <section className="question" aria-label="問題">
      <p className="text">{textParts(problem).map((t, i) => phrase(t, i))}</p>
      <figure ref={ref}><FigureBoard figure={own ?? read} frame={given ?? frame} printed={problem.figureGivens} marks={marks} focus={focus} trace={trace} pick={pick} move={move} /></figure>
    </section>
  );
}
