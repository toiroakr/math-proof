import type { ReactNode } from 'react';
import type { Problem } from '../core/proof';
import { clearedIn, LEVELS, levelHref, levelOf, markOf, nextOf, type Mode } from '../mode';
import { useCleared } from '../progress';

export interface ViewProps { problem: Problem; mode: Mode }

/** 問題の画面の、いちばん上の帯 */
export function Bar({ problem, mode }: ViewProps) {
  const cleared = useCleared()[problem.id]?.includes(markOf(mode));
  return (
    <header className="bar">
      <a href={levelHref(mode)} className="back">レベル{levelOf(mode).no}</a>
      <h1>{problem.title}{cleared && <span aria-label="クリア済み"> ✓</span>}</h1>
    </header>
  );
}

/** このくらいクリアしたら、残りがあっても、次のレベルへの入口を見せる */
const ENOUGH = 3;

/** 問題が終わったときの表示 */
export function Finished({ problem, mode, title, children }: ViewProps & { title: string; children: ReactNode }) {
  const next = nextOf(problem, mode);
  const enough = clearedIn(useCleared(), mode) >= ENOUGH;
  const up = LEVELS[levelOf(mode).no];
  return (
    <div className="clear" role="status">
      <strong>{title}</strong>
      <span>{children}</span>
      <div className="next">
        {enough && up && next.href !== levelHref(up.id) && <a className="secondary" href={levelHref(up.id)}>レベル{up.no}へ進む</a>}
        <a className="primary" href={next.href}>{next.text}</a>
      </div>
    </div>
  );
}
