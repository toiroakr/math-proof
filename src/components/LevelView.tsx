import { label } from '../core/statement';
import { firstOf, fitsMode, hrefOf, LEVELS, levelHref, markOf, type Level } from '../mode';
import { CHAPTERS } from '../problems';
import { useCleared } from '../progress';
import { FigureBoard } from './FigureBoard';

/** 1つのレベルの、やり方と問題の一覧 */
export function LevelView({ level }: { level: Level }) {
  const cleared = useCleared();
  const mode = level.id;
  const done = (id: string) => !!cleared[id]?.includes(markOf(mode));
  const chapters = CHAPTERS.map((c) => ({ ...c, problems: c.problems.filter((p) => fitsMode(p, mode)) })).filter((c) => c.problems.length);
  const begun = chapters.some((c) => c.problems.some((p) => done(p.id)));
  const next = LEVELS[level.no];
  return (
    <>
      <header className="bar">
        <a href="#" className="back">レベル一覧</a>
        <h1>レベル{level.no}</h1>
      </header>
      <main className="home">
        <section className="how">
          <h2>{level.name}</h2>
          <ol>{level.how.map((h) => <li key={h}>{h}</li>)}</ol>
          <a className="start" href={firstOf(mode, cleared)}>{begun ? 'つづきから' : 'はじめる'}</a>
        </section>
        {chapters.map((c) => (
          <section key={c.title}>
            <h2>{c.title}</h2>
            <ul className="problems">
              {c.problems.map((p) => (
                <li key={p.id}>
                  <a className="card" href={hrefOf(p, mode)}>
                    {/* 自分でかく前に、できあがりの図を見せない */}
                    {(done(p.id) || p.figureGivens || level.figure) && <FigureBoard figure={p.figure} printed={p.figureGivens} />}
                    <strong>{p.title}{done(p.id) && <span className="done"> ✓ クリア</span>}</strong>
                    {/* 証明までしないレベルでは、証明したいことは出さない */}
                    {(mode === 'all' || mode === 'build') && <span className="prove">{label(p.solution.st)} を証明</span>}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {next && <p className="up"><a href={levelHref(next.id)}>レベル{next.no}「{next.name}」を見る</a></p>}
      </main>
    </>
  );
}
