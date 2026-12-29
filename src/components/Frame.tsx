import type { ReactNode } from 'react';
import type { Problem } from '../core/proof';
import { harderOf, hrefOf, markOf, nextOf, stepOf, type Mode } from '../mode';
import { useCleared } from '../progress';

export interface ViewProps { problem: Problem; mode: Mode }

/** 問題の画面の、いちばん上の帯 */
export function Bar({ problem, mode }: ViewProps) {
  const cleared = useCleared()[problem.id]?.includes(markOf(mode));
  return (
    <header className="bar">
      <a href="#" className="back">問題一覧</a>
      <h1>{problem.title}{cleared && <span aria-label="クリア済み"> ✓</span>}</h1>
      {mode !== 'all' && <span className="mode">{stepOf(mode).name}</span>}
    </header>
  );
}

/** 練習が終わったときの表示。同じ練習の次の問題と、同じ問題での次の練習に進める */
export function Finished({ problem, mode, title, children }: ViewProps & { title: string; children: ReactNode }) {
  const next = nextOf(problem, mode);
  const harder = harderOf(problem, mode);
  return (
    <div className="clear" role="status">
      <strong>{title}</strong>
      <span>{children}</span>
      <div className="next">
        {harder && <a className="secondary" href={hrefOf(problem, harder.id)}>この問題で「{harder.name}」</a>}
        <a className="primary" href={next.href}>{next.text}</a>
      </div>
    </div>
  );
}
