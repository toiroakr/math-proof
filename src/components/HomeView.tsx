import { label } from '../core/statement';
import { hrefOf, markOf, MODES, setMode, useMode } from '../mode';
import { CHAPTERS } from '../problems';
import { useCleared } from '../progress';
import { FigureBoard } from './FigureBoard';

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
        <div className="modes" role="radiogroup" aria-label="どこまで解くか">
          {MODES.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={m.id === mode} onClick={() => setMode(m.id)}>{m.name}</button>
          ))}
          <p>{MODES.find((m) => m.id === mode)!.about}</p>
        </div>
        {CHAPTERS.map((c) => (
          <section key={c.title}>
            <h2>{c.title}</h2>
            <ul className="problems">
              {c.problems.map((p) => {
                const done = cleared[p.id]?.includes(markOf(mode));
                return (
                  <li key={p.id}>
                    <a className="card" href={hrefOf(p, mode)}>
                      {/* 自分でかく前に、できあがりの図を見せない */}
                      {(done || p.figureGivens) && <FigureBoard figure={p.figure} printed={p.figureGivens} />}
                      <strong>{p.title}{done && <span className="done"> ✓ クリア</span>}</strong>
                      {/* 読み取りの練習では、証明したいことも自分で見つける */}
                      {mode === 'proof' && <span className="prove">{label(p.solution.st)} を証明</span>}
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
