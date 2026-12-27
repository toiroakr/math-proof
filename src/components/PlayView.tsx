import { useState } from 'react';
import { STAGES, type Problem, type Stage } from '../core/proof';
import { nextReading } from '../core/reading';
import { NO_NOTES, readNotes, saveNotes, useCleared, type Notes } from '../progress';
import { BuildTree } from './BuildTree';
import { ReadFigure } from './ReadFigure';
import { ReadText } from './ReadText';
import { Restart } from './Restart';

type Phase = 1 | 2 | 3;
const PHASES: { id: Phase; name: string }[] = [
  { id: 1, name: '条件を読む' },
  { id: 2, name: '図を読む' },
  { id: 3, name: 'ツリーを組む' },
];

/** 集めたことから、どこまで進めるか */
const reach = (problem: Problem, n: Notes): Phase => (!n.goal ? 1 : nextReading(problem, n.found) ? 2 : 3);

export function PlayView({ problem, stage }: { problem: Problem; stage: Stage }) {
  const cleared = useCleared();
  const [notes, setNotes] = useState(() => readNotes(problem));
  const open = reach(problem, notes);
  const [phase, setPhase] = useState<Phase>(open);
  // 前の画面にもどっても、組みかけのツリーは残しておく
  const [built, setBuilt] = useState(phase === 3);

  const save = (n: Notes) => { setNotes(n); saveNotes(problem.id, n); };
  const go = (p: Phase) => {
    setPhase(p);
    if (p === 3) setBuilt(true);
    scrollTo(0, 0);
  };

  const restart = () => {
    save(NO_NOTES);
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

      {phase === 1 && <ReadText problem={problem} notes={notes} onNotes={save} onNext={() => go(2)} />}
      {phase === 2 && <ReadFigure problem={problem} notes={notes} onNotes={save} onNext={() => go(3)} />}
      {built && <div hidden={phase !== 3}><BuildTree problem={problem} stage={stage} notes={notes} /></div>}
      {notes.given.length > 0 && <Restart onRestart={restart} />}
    </>
  );
}
