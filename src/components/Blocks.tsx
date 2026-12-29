import type { Problem } from '../core/proof';
import { label } from '../core/statement';
import type { Mode } from '../mode';
import type { Notes } from '../notes';
import { classes } from './classes';

export type Block = 'goal' | 'given' | 'proof' | 'check';
export const BLOCK_NAME: Record<Block, string> = {
  goal: '証明したいこと', given: '問題文からわかること', proof: '証明', check: '答え合わせ',
};

interface Props {
  problem: Problem;
  notes: Notes;
  active: Block | null;
  started: boolean;
  /** 読み取りだけの練習では、証明のかわりに答え合わせを置く */
  mode: Mode;
  onOpen: (b: Block) => void;
}

/** はじめから置いてある3つのブロック。どれからでも選べて、集めたことが中に入っていく */
export function Blocks({ problem, notes, active, started, mode, onOpen }: Props) {
  const inside: Record<Block, string[]> = {
    given: notes.given.map(label),
    goal: notes.goal ? [label(problem.solution.st)] : [],
    proof: started ? ['組み立て中'] : [],
    check: [],
  };
  return (
    <div className="blocks" role="group" aria-label="ブロック">
      {(['goal', 'given', mode === 'read' ? 'check' : 'proof'] as const).map((b) => (
        <button
          key={b} type="button" data-block={b} aria-pressed={b === active} onClick={() => onOpen(b)}
          className={classes('block', b, !inside[b].length && 'empty')}
        >
          <b>{BLOCK_NAME[b]}</b>
          <span>{inside[b].join('、') || (b === 'proof' ? 'これから' : b === 'check' ? '全部読み取れたと思ったら' : '？')}</span>
        </button>
      ))}
    </div>
  );
}
