import { useState } from 'react';
import { givens, STAGES, type Problem, type Stage } from '../core/proof';
import { nextReading } from '../core/reading';
import { NO_NOTES, type Notes } from '../notes';
import { useCleared } from '../progress';
import { BuildTree } from './BuildTree';
import { ReadConditions } from './ReadConditions';
import { ReadFigure } from './ReadFigure';
import { ReadGoal } from './ReadGoal';
import { Restart } from './Restart';

type Phase = 1 | 2 | 3 | 4;
const PHASES: { id: Phase; name: string }[] = [
  { id: 1, name: '条件' },
  { id: 2, name: '証明したいこと' },
  { id: 3, name: '図を読む' },
  { id: 4, name: 'ツリー' },
];

/** 集めたことから、どこまで進めるか */
const reach = (problem: Problem, n: Notes): Phase => {
  if (givens(problem).some((s) => !n.given.includes(s))) return 1;
  if (!n.goal) return 2;
  return nextReading(problem, n.found) ? 3 : 4;
};

export function PlayView({ problem, stage }: { problem: Problem; stage: Stage }) {
  const cleared = useCleared();
  const [notes, setNotes] = useState(NO_NOTES);
  const open = reach(problem, notes);
  const [phase, setPhase] = useState<Phase>(1);
  // 前の画面にもどっても、組みかけのツリーは残しておく
  const [built, setBuilt] = useState(false);

  const go = (p: Phase) => {
    setPhase(p);
    if (p === 4) setBuilt(true);
    scrollTo(0, 0);
  };

  const restart = () => {
    setNotes(NO_NOTES);
    setBuilt(false);
    go(1);
  };

  return (
    <>
      <header className="bar">
        <a href="#" className="back">問題一覧</a>
        <h1>{problem.title}</h1>
        <nav aria-label="むずかしさ">
          {STAGES.map((s) => (
            <a key={s.id} href={`#${problem.id}-${s.id}`} aria-current={s.id === stage ? 'step' : undefined}>
              {s.name}{cleared[problem.id]?.includes(s.id) && <span aria-label="クリア済み"> ✓</span>}
            </a>
          ))}
        </nav>
      </header>
      <nav className="steps" aria-label="解く順番">
        {PHASES.map((p) => (
          <button
            key={p.id} type="button" disabled={p.id > open} onClick={() => go(p.id)}
            className={p.id < open ? 'past' : undefined} aria-current={p.id === phase ? 'step' : undefined}
          >{p.id}. {p.name}</button>
        ))}
      </nav>

      {phase === 1 && <ReadConditions problem={problem} notes={notes} onNotes={setNotes} onNext={() => go(2)} />}
      {phase === 2 && <ReadGoal problem={problem} notes={notes} onNotes={setNotes} onNext={() => go(3)} />}
      {phase === 3 && <ReadFigure problem={problem} notes={notes} onNotes={setNotes} onNext={() => go(4)} />}
      {built && <div hidden={phase !== 4}><BuildTree problem={problem} stage={stage} notes={notes} /></div>}
      {notes.given.length > 0 && <Restart onRestart={restart} />}
    </>
  );
}
