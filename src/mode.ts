import { useSyncExternalStore } from 'react';
import { PLAY_STAGE, type Problem } from './core/proof';
import { meaningsOf } from './meanings';
import { PROBLEMS } from './problems';
import type { Cleared, Mark } from './progress';

/** どの力を使うか。1つの力だけのレベルから始めて、だんだん組み合わせる */
export type Mode = 'read' | 'mean' | 'find' | 'judge' | 'read-mark' | 'plan' | 'find-judge' | 'build' | 'all';
export interface Level {
  id: Mode;
  no: number;
  /** 何をするレベルか */
  name: string;
  /** やり方。レベルの最初に見せる */
  how: string[];
  /** 図ができあがったところから始めるか */
  figure?: true;
}

export const LEVELS: Level[] = ([
  { id: 'read', name: '問題文を読み取る', how: ['問題文を読んで、証明したいことをタップします。', 'わかっていることをタップします。図は自動でかかれます。', '全部見つけたと思ったら、「答え合わせ」を押します。'] },
  { id: 'mean', name: '条件から、何がいえるかを答える', figure: true, how: ['「MはBCの中点」のような条件を、1つだけ見ます。', 'その条件からいえることを、3つの中からえらびます。', '図でそう見えるだけのことに、だまされないようにしましょう。'] },
  { id: 'find', name: '等しい辺や角を図から見つける', figure: true, how: ['「対頂角」「共通な辺」のような探し方をえらびます。', '図の中の、あてはまる辺や角をタップします。'] },
  { id: 'judge', name: '合同条件を見分ける', figure: true, how: ['図の印を見て、等しい辺と角がどこにあるかを確かめます。', 'あてはまる合同条件を、5つの中からえらびます。'] },
  { id: 'read-mark', name: '問題文の条件を、図の印にする', figure: true, how: ['問題文から、わかっていることを見つけてタップします。', '中点や垂線などは、何がいえるかを答えると、図に印が付きます。', '全部付けたと思ったら、「全部付けた」を押します。'] },
  { id: 'plan', name: '証明の仮説を立てる', figure: true, how: ['証明したいことをいうには、どの三角形の合同がいえればいいかを考えて、図をなぞります。', 'いけそうな合同条件と、必要な3つをえらびます。', 'うまくいかなければ、仮説を見直します。'] },
  { id: 'find-judge', name: '等しいところを見つけて、合同をいう', figure: true, how: ['足りない辺や角を、図から見つけます。', '3つそろったら、使える合同条件をえらびます。'] },
  { id: 'build', name: '証明を組み立てる', figure: true, how: ['問題文の読み取りと図は、もう終わっています。', '証明したいことから逆向きに、必要なものを入れていきます。', '全部つながったら、証明の完成です。'] },
  { id: 'all', name: '問題文から証明まで、全部自分でする', how: ['問題文を読み取って、図を作ります。', '仮説を立てて、足りないものを見つけます。', '証明を完成させます。'] },
] satisfies Omit<Level, 'no'>[]).map((l, i) => ({ ...l, no: i + 1 }));
export const levelOf = (mode: Mode) => LEVELS.find((l) => l.id === mode)!;
export const levelHref = (mode: Mode) => `#level/${levelOf(mode).no}`;

/** 条件の意味を考えるレベルには、中点や垂線などの条件がある問題だけを出す */
export const fitsMode = (p: Problem, mode: Mode) => !(mode === 'mean' || mode === 'read-mark') || meaningsOf(p).length > 0;
export const problemsOf = (mode: Mode) => PROBLEMS.filter((p) => fitsMode(p, mode));

/** クリアの記録に使う名前。番号は、レベルを分ける前からの記録と同じもの */
export const markOf = (mode: Mode): Mark => (mode === 'read' ? 0 : mode === 'all' ? PLAY_STAGE : mode);

/** URL は、はじめから証明までが #問題ID、ほかは #問題ID/レベルの名前 */
export const hrefOf = (problem: Problem, mode: Mode) => `#${problem.id}${mode === 'all' ? '' : `/${mode}`}`;

export const clearedIn = (cleared: Cleared, mode: Mode) => problemsOf(mode).filter((p) => cleared[p.id]?.includes(markOf(mode))).length;

/** まだクリアしていない最初の問題。全部クリアしていたら、はじめの問題 */
export function firstOf(mode: Mode, cleared: Cleared): string {
  const all = problemsOf(mode);
  return hrefOf(all.find((p) => !cleared[p.id]?.includes(markOf(mode))) ?? all[0], mode);
}

/** 次に進むところ。レベルの最後の問題なら、次のレベル */
export function nextOf(problem: Problem, mode: Mode): { href: string; text: string } {
  const all = problemsOf(mode);
  const p = all[all.indexOf(problem) + 1];
  if (p) return { href: hrefOf(p, mode), text: '次の問題へ' };
  const up = LEVELS[levelOf(mode).no];
  return up ? { href: levelHref(up.id), text: `レベル${up.no}へ進む` } : { href: '#', text: 'レベル一覧へ' };
}

const KEY = 'math-proof:mode';
const load = (): Mode => {
  try {
    const saved = localStorage.getItem(KEY);
    return LEVELS.find((l) => l.id === saved)?.id ?? 'read';
  } catch {
    return 'read';
  }
};
let mode = load();
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => { listeners.delete(f); };
};

/** 最後に解いたレベル。次に開いたときは、そこから続ける */
export const useMode = (): Mode => useSyncExternalStore(subscribe, () => mode);
export function setMode(m: Mode): void {
  if (m === mode) return;
  mode = m;
  try {
    localStorage.setItem(KEY, m);
  } catch {
    // 保存できない環境でも、切りかえはできる
  }
  listeners.forEach((f) => f());
}
