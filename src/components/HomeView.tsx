import { label } from '../core/statement';
import { hrefOf, markOf, fitsMode, LADDER, setMode, stepOf, useMode, type Mode } from '../mode';
import { CHAPTERS, PROBLEMS } from '../problems';
import { useCleared } from '../progress';
import { FigureBoard } from './FigureBoard';

/** 図ができあがったところから始める練習 */
const READY: Mode[] = ['find', 'judge', 'plan', 'find-judge', 'build'];

export function HomeView() {
  const cleared = useCleared();
  const mode = useMode();
  return (
    <>
      <header className="top">
        <h1>証明パズル</h1>
        <p>「これを証明するには、何がいえればいい？」と逆向きにたどって、問題文の条件までつなげるパズルです。つながると、証明文ができあがります。</p>
      </header>
      <main className="home">
        <section className="ladder" role="radiogroup" aria-label="練習の種類">
          <h2>どこを練習する？</h2>
          {LADDER.map((l) => (
            <div key={l.title}>
              <h3>{l.title}</h3>
              <div>
                {l.steps.map((s) => {
                  const mine = PROBLEMS.filter((p) => fitsMode(p, s.id));
                  return (
                    <button key={s.id} type="button" role="radio" aria-checked={s.id === mode} onClick={() => setMode(s.id)}>
                      {s.name}<small>{mine.filter((p) => cleared[p.id]?.includes(markOf(s.id))).length}/{mine.length}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <p>{stepOf(mode).about}</p>
        </section>
        {CHAPTERS.map((c) => ({ ...c, problems: c.problems.filter((p) => fitsMode(p, mode)) })).filter((c) => c.problems.length).map((c) => (
          <section key={c.title}>
            <h2>{c.title}</h2>
            <ul className="problems">
              {c.problems.map((p) => {
                const done = cleared[p.id]?.includes(markOf(mode));
                return (
                  <li key={p.id}>
                    <a className="card" href={hrefOf(p, mode)}>
                      {/* 自分でかく前に、できあがりの図を見せない */}
                      {(done || p.figureGivens || READY.includes(mode)) && <FigureBoard figure={p.figure} printed={p.figureGivens} />}
                      <strong>{p.title}{done && <span className="done"> ✓ クリア</span>}</strong>
                      {/* 証明までしない練習では、証明したいことは出さない */}
                      {(mode === 'all' || mode === 'build') && <span className="prove">{label(p.solution.st)} を証明</span>}
                    </a>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </main>
    </>
  );
}
