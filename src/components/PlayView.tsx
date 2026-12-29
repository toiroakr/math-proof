import { useEffect, useState } from 'react';
import { PLAY_STAGE, type Problem } from '../core/proof';
import { NO_NOTES } from '../notes';
import { useCleared } from '../progress';
import { Blocks, type Block } from './Blocks';
import { BuildTree } from './BuildTree';
import { Question } from './Question';
import { ReadConditions } from './ReadConditions';
import { ReadFigure } from './ReadFigure';
import { ReadGoal } from './ReadGoal';
import { Restart } from './Restart';

export function PlayView({ problem }: { problem: Problem }) {
  const cleared = useCleared()[problem.id]?.includes(PLAY_STAGE);
  const [notes, setNotes] = useState(NO_NOTES);
  const [active, setActive] = useState<Block | null>(null);
  // ほかのブロックを開いても、組み立て途中の証明は残しておく
  const [started, setStarted] = useState(false);

  const open = (b: Block) => {
    setActive(b);
    if (b === 'proof' && notes.goal) setStarted(true);
  };

  // スマホでは、選んだブロックの作業に使うものが1画面に入る位置まで動かす
  useEffect(() => {
    if (!active || matchMedia('(min-width: 1000px)').matches) return;
    const target = active === 'proof' ? '.blocks' : '.question';
    [...document.querySelectorAll<HTMLElement>(target)].find((e) => e.offsetParent)?.scrollIntoView({ block: 'start' });
  }, [active]);

  const restart = () => {
    setNotes(NO_NOTES);
    setStarted(false);
    setActive(null);
    scrollTo(0, 0);
  };

  const blocks = <Blocks problem={problem} notes={notes} active={active} started={started} onOpen={open} />;
  const work = { problem, notes, onNotes: setNotes, blocks };
  const waiting = active === null || (active === 'proof' && !notes.goal);

  return (
    <>
      <header className="bar">
        <a href="#" className="back">問題一覧</a>
        <h1>{problem.title}{cleared && <span aria-label="クリア済み"> ✓</span>}</h1>
      </header>

      {waiting && (
        <main className="play">
          <Question problem={problem} notes={notes} marks={[...notes.given, ...notes.found.map((s) => s.st)]} />
          <section className="work panel">
            {blocks}
            <p className="guide" role="status">
              {active === null ? 'どのブロックからでも始められます。えらんで、中身を集めましょう。'
                : '何を証明するのかが決まると、組み立てを始められます。先に「証明したいこと」をえらびましょう。'}
            </p>
          </section>
        </main>
      )}
      {active === 'given' && <ReadConditions {...work} />}
      {active === 'goal' && <ReadGoal {...work} />}
      {active === 'figure' && <ReadFigure {...work} onOpen={open} />}
      {started && <div hidden={active !== 'proof'}><BuildTree problem={problem} notes={notes} blocks={blocks} onOpen={open} /></div>}
      {(notes.given.length > 0 || notes.shapes.length > 0 || notes.goal || notes.found.length > 0) && <Restart onRestart={restart} />}
    </>
  );
}
