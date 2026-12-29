import { clearedIn, firstOf, LEVELS, levelHref, levelOf, problemsOf, useMode } from '../mode';
import { useCleared } from '../progress';
import { classes } from './classes';

/** レベルの一覧。何をえらべばよいか迷わないよう、いちばん上のボタンだけで始められるようにする */
export function HomeView() {
  const cleared = useCleared();
  const mode = useMode();
  // 全部クリアしたレベルの続きは、次のレベル
  const now = LEVELS.slice(levelOf(mode).no - 1).find((l) => clearedIn(cleared, l.id) < problemsOf(l.id).length) ?? levelOf(mode);
  // 初めてのレベルは、先にやり方を見せる
  const href = clearedIn(cleared, now.id) ? firstOf(now.id, cleared) : levelHref(now.id);
  const begun = Object.keys(cleared).length > 0;
  return (
    <>
      <header className="top">
        <h1>証明パズル</h1>
        <p>図形の証明を、やさしいところから1つずつ練習します。レベルが上がると、できることが増えて、最後は自分で証明が書けるようになります。</p>
        <a className="start" href={href}>{begun ? `つづきから（レベル${now.no}）` : `レベル${now.no}からはじめる`}</a>
      </header>
      <main className="home">
        <ol className="levels">
          {LEVELS.map((l) => {
            const [n, all] = [clearedIn(cleared, l.id), problemsOf(l.id).length];
            return (
              <li key={l.id}>
                <a href={levelHref(l.id)} className={classes('level', begun && l === now && 'now', n === all && 'all')}>
                  <strong>レベル{l.no}</strong>
                  <span>{l.name}</span>
                  <progress value={n} max={all} aria-label="クリアした問題" />
                  <small>{n === all ? '✓ 全部クリア' : `${n} / ${all}問`}</small>
                </a>
              </li>
            );
          })}
        </ol>
      </main>
    </>
  );
}
