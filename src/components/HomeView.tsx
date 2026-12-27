import { STAGES } from '../core/proof';
import { label } from '../core/statement';
import { CHAPTERS } from '../problems';
import { useCleared } from '../progress';
import { FigureBoard } from './FigureBoard';

export function HomeView() {
  const cleared = useCleared();
  return (
    <>
      <header className="top">
        <h1>証明ツリーパズル</h1>
        <p>「これを証明するには、何がいえればいい？」と逆向きにたどって、問題文の条件までつなげるパズルです。つながると、証明文ができあがります。</p>
      </header>
      <main className="home">
        {CHAPTERS.map((c) => (
          <section key={c.title}>
            <h2>{c.title}</h2>
            <ul className="problems">
              {c.problems.map((p) => {
                const isDone = (id: number) => cleared[p.id]?.some((s) => s === id);
                const next = STAGES.find((s) => !isDone(s.id))?.id ?? 3;
                return (
                  <li key={p.id}>
                    <a className="card" href={`#${p.id}-${next}`}>
                      <FigureBoard figure={p.figure} printed={p.figureGivens} />
                      <strong>{p.title}</strong>
                      <span className="prove">{label(p.solution.st)} を証明</span>
                    </a>
                    <nav aria-label={`${p.title}のステップ`}>
                      {STAGES.map((s) => (
                        <a key={s.id} href={`#${p.id}-${s.id}`} className={isDone(s.id) ? 'done' : undefined}>
                          {s.name}{isDone(s.id) && <span aria-label="クリア済み"> ✓</span>}
                        </a>
                      ))}
                    </nav>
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
