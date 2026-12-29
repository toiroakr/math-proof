import { useSyncExternalStore } from 'react';
import { PLAY_STAGE, type Problem } from './core/proof';
import { PROBLEMS } from './problems';
import type { Mark } from './progress';

/** どこまで解くか。read は問題文の読み取りだけ、proof は証明を完成させるまで */
export type Mode = 'read' | 'proof';
export const MODES: { id: Mode; name: string; about: string }[] = [
  { id: 'read', name: '読み取りだけ', about: '証明はしません。何を証明する問題か、何がわかっているかを、問題文と図から見つけます。' },
  { id: 'proof', name: '証明まで', about: '問題文を読み取って、仮説を立て、証明を完成させます。' },
];

/** クリアの記録に使う番号 */
export const markOf = (mode: Mode): Mark => (mode === 'read' ? 0 : PLAY_STAGE);

/** URL は、証明までが #問題ID、読み取りだけが #問題ID/read */
export const hrefOf = (problem: Problem, mode: Mode) => `#${problem.id}${mode === 'read' ? '/read' : ''}`;

export function nextOf(problem: Problem, mode: Mode): { href: string; text: string } {
  const p = PROBLEMS[PROBLEMS.indexOf(problem) + 1];
  return p ? { href: hrefOf(p, mode), text: `次の問題「${p.title}」` } : { href: '#', text: '問題をえらぶ' };
}

const KEY = 'math-proof:mode';
const load = (): Mode => {
  try {
    return localStorage.getItem(KEY) === 'read' ? 'read' : 'proof';
  } catch {
    return 'proof';
  }
};
let mode = load();
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => { listeners.delete(f); };
};

/** 一覧でえらんだ解き方。次に開いたときも同じにする */
export const useMode = (): Mode => useSyncExternalStore(subscribe, () => mode);
export function setMode(m: Mode): void {
  mode = m;
  try {
    localStorage.setItem(KEY, m);
  } catch {
    // 保存できない環境でも、切りかえはできる
  }
  listeners.forEach((f) => f());
}
