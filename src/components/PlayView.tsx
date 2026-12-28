import { useState } from 'react';
import { PLAY_STAGE, type Problem } from '../core/proof';
import { NO_NOTES } from '../notes';
import { useCleared } from '../progress';
import { BuildTree } from './BuildTree';
import { ReadConditions } from './ReadConditions';
import { ReadFigure } from './ReadFigure';
import { ReadGoal } from './ReadGoal';
import { Restart } from './Restart';

type Phase = 1 | 2 | 3 | 4;
const PHASES: { id: Phase; name: string; todo?: string }[] = [
  { id: 1, name: '条件' },
  { id: 2, name: '証明したいこと', todo: '証明したいことを見つける' },
  { id: 3, name: '図を読む', todo: '図を読む' },
  { id: 4, name: '証明', todo: '証明を組み立てる' },
];

export function PlayView({ problem }: { problem: Problem }) {
  const cleared = useCleared()[problem.id]?.includes(PLAY_STAGE);
  const [notes, setNotes] = useState(NO_NOTES);
  const [phase, setPhase] = useState<Phase>(1);
  /** 足りないものを探しに戻ったときの、もどり先（あとに入れたものから順にもどる） */
  const [trail, setTrail] = useState<Phase[]>([]);
  // 前の手順にもどっても、組み立て途中の証明は残しておく
  const [built, setBuilt] = useState(false);

  const show = (p: Phase, from: Phase[] = []) => {
    setPhase(p);
    setTrail(from);
    if (p === 4 && notes.goal) setBuilt(true);
    scrollTo(0, 0);
  };
  const goBack = (p: Phase) => show(p, [...trail, phase]);

  const home = trail.at(-1);
  const step = {
    problem, notes, onNotes: setNotes,
    onNext: () => (home ? show(home, trail.slice(0, -1)) : show(phase + 1 as Phase)),
    nextName: home ? `「${PHASES[home - 1].name}」にもどる` : `次へ：${PHASES[phase]?.todo}`,
  };

  const restart = () => {
    setNotes(NO_NOTES);
    setBuilt(false);
    show(1);
  };

  return (
    <>
      <header className="bar">
        <a href="#" className="back">問題一覧</a>
        <h1>{problem.title}{cleared && <span aria-label="クリア済み"> ✓</span>}</h1>
      </header>
      <nav className="steps" aria-label="解く順番">
        {PHASES.map((p) => (
          <button
            key={p.id} type="button" onClick={() => show(p.id)}
            className={p.id < phase ? 'past' : undefined} aria-current={p.id === phase ? 'step' : undefined}
          >{p.id}. {p.name}</button>
        ))}
      </nav>

      {phase === 1 && <ReadConditions {...step} />}
      {phase === 2 && <ReadGoal {...step} />}
      {phase === 3 && <ReadFigure {...step} onConditions={() => goBack(1)} />}
      {phase === 4 && !notes.goal && (
        <main className="play">
          <section className="work panel">
            <h2 className="title">証明したいことが、まだ決まっていません</h2>
            <p>何を証明するのかがわからないと、組み立てを始められません。</p>
            <button type="button" className="go" onClick={() => goBack(2)}>証明したいことを見つける</button>
          </section>
        </main>
      )}
      {built && <div hidden={phase !== 4}><BuildTree problem={problem} notes={notes} onBack={goBack} /></div>}
      {(notes.given.length > 0 || notes.goal || notes.found.length > 0) && <Restart onRestart={restart} />}
    </>
  );
}
