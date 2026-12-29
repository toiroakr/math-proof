import type { Problem } from '../core/proof';
import { label } from '../core/statement';
import type { Notes } from '../notes';
import { classes } from './classes';

export type Block = 'given' | 'goal' | 'figure' | 'proof';
export const BLOCK_NAME: Record<Block, string> = {
  given: '問題文からわかること', goal: '証明したいこと', figure: '図からいえること', proof: '証明',
};

interface Props {
  problem: Problem;
  notes: Notes;
  active: Block | null;
  started: boolean;
  onOpen: (b: Block) => void;
}

/** はじめから置いてある4つのブロック。どれからでも選べて、集めたことが中に入っていく */
export function Blocks({ problem, notes, active, started, onOpen }: Props) {
  const inside: Record<Block, string[]> = {
    given: notes.given.length ? notes.given.map(label) : notes.shapes.length ? ['図の形'] : [],
    goal: notes.goal ? [label(problem.solution.st)] : [],
    figure: notes.found.map((s) => label(s.st)),
    proof: started ? ['組み立て中'] : [],
  };
  return (
    <div className="blocks" role="group" aria-label="ブロック">
      {(Object.keys(BLOCK_NAME) as Block[]).map((b) => (
        <button
          key={b} type="button" data-block={b} aria-pressed={b === active} onClick={() => onOpen(b)}
          className={classes('block', b, !inside[b].length && 'empty')}
        >
          <b>{BLOCK_NAME[b]}</b>
          <span>{inside[b].join('、') || (b === 'proof' ? 'これから' : '？')}</span>
        </button>
      ))}
    </div>
  );
}
