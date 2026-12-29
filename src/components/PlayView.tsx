import { useEffect, useState } from 'react';
import type { Problem } from '../core/proof';
import { hrefOf, markOf, nextOf, type Mode } from '../mode';
import { unread } from '../core/sketch';
import { NO_NOTES } from '../notes';
import { markCleared, useCleared } from '../progress';
import { Blocks, type Block } from './Blocks';
import { BuildTree } from './BuildTree';
import { Question } from './Question';
import { ReadConditions } from './ReadConditions';
import { ReadGoal } from './ReadGoal';
import { Restart } from './Restart';

export function PlayView({ problem, mode }: { problem: Problem; mode: Mode }) {
  const cleared = useCleared()[problem.id]?.includes(markOf(mode));
  const [notes, setNotes] = useState(NO_NOTES);
  const [active, setActive] = useState<Block | null>(null);
  // ほかのブロックを開いても、組み立て途中の証明は残しておく
  const [started, setStarted] = useState(false);

  /** 読み取りの答え合わせ。足りないものがどちらにあるかだけを伝え、数や場所は教えない */
  const lack = !notes.goal || !notes.kind ? '「証明したいこと」が、まだはっきりしていません。何を証明する、どんな問題ですか？'
    : unread(problem, notes).length ? '問題文からわかることが、まだ残っています。もう一度、はじめから読んでみましょう。'
    : problem.figureGivens?.some((s) => !notes.given.includes(s)) ? '図からわかることが、まだ残っています。図の印や数値を、もう一度見てみましょう。' : null;
  const next = nextOf(problem, mode);

  const open = (b: Block) => {
    setActive(b);
    if (b === 'check' && !lack) markCleared(problem.id, markOf('read'));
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

  const blocks = <Blocks problem={problem} notes={notes} active={active} started={started} mode={mode} onOpen={open} />;
  const work = { problem, notes, onNotes: setNotes, blocks };
  const waiting = active === null || active === 'check' || (active === 'proof' && !notes.goal);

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
            {active === 'check' && !lack ? (
              <div className="clear" role="status">
                <strong>読み取り完成！</strong>
                <span>証明したいことと、わかっていることが、全部見つかりました。</span>
                <div className="next">
                  <a className="secondary" href={hrefOf(problem, 'proof')} onClick={() => open('proof')}>この問題の証明に進む</a>
                  <a className="primary" href={next.href}>{next.text}</a>
                </div>
              </div>
            ) : <p className="guide" role="status">
              {active === 'check' ? lack : active === null ? 'まず、問題文をざっと読みましょう。何を証明する問題ですか？'
                : '何を証明するのかが決まると、始められます。先に「証明したいこと」をえらびましょう。'}
            </p>}
          </section>
        </main>
      )}
      {active === 'given' && <ReadConditions {...work} />}
      {active === 'goal' && <ReadGoal {...work} />}
      {started && <div hidden={active !== 'proof'}><BuildTree {...work} onOpen={open} /></div>}
      {(notes.given.length > 0 || notes.shapes.length > 0 || notes.goal || notes.found.length > 0) && <Restart onRestart={restart} />}
    </>
  );
}
