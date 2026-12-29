import { PLAY_STAGE } from '../core/proof';
import { label } from '../core/statement';
import { CHAPTERS } from '../problems';
import { useCleared } from '../progress';
import { FigureBoard } from './FigureBoard';

export function HomeView() {
  const cleared = useCleared();
  return (
    <>
      <header className="top">
        <h1>証明パズル</h1>
        <p>「これを証明するには、何がいえればいい？」と逆向きにたどって、問題文の条件までつなげるパズルです。つながると、証明文ができあがります。</p>
      </header>
      <main className="home">
        {CHAPTERS.map((c) => (
          <section key={c.title}>
            <h2>{c.title}</h2>
            <ul className="problems">
              {c.problems.map((p) => {
                const done = cleared[p.id]?.includes(PLAY_STAGE);
                return (
                  <li key={p.id}>
                    <a className="card" href={`#${p.id}`}>
                      {/* 自分でかく前に、できあがりの図を見せない */}
                      {(done || p.figureGivens) && <FigureBoard figure={p.figure} printed={p.figureGivens} />}
                      <strong>{p.title}{done && <span className="done"> ✓ クリア</span>}</strong>
                      <span className="prove">{label(p.solution.st)} を証明</span>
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
