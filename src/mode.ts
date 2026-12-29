import { useSyncExternalStore } from 'react';
import { PLAY_STAGE, type Problem } from './core/proof';
import { PROBLEMS } from './problems';
import type { Mark } from './progress';

/** どの力を練習するか。1つずつから始めて、だんだん組み合わせる */
export type Mode = 'read' | 'draw' | 'find' | 'judge' | 'read-draw' | 'plan' | 'find-judge' | 'build' | 'all';
interface Step { id: Mode; name: string; about: string }

export const LADDER: { title: string; steps: Step[] }[] = [
  {
    title: '1つずつ',
    steps: [
      { id: 'read', name: '読み取る', about: '何を証明する問題か、何がわかっているかを、問題文や図から見つけます。図は自動でかかれます。' },
      { id: 'draw', name: '作図する', about: 'わかっていることを見て、線をひき、印や数値をかき入れます。' },
      { id: 'find', name: '図から見つける', about: 'わかっていることと図から、合同をいうのに足りない、等しい辺や角を見つけます。' },
      { id: 'judge', name: '合同条件を見分ける', about: '図の印を見て、どの合同条件にあてはまるかをえらびます。' },
    ],
  },
  {
    title: '組み合わせる',
    steps: [
      { id: 'read-draw', name: '読み取って作図する', about: '問題文から図にかけることを見つけて、自分で図にします。' },
      { id: 'plan', name: '仮説を立てる', about: 'どの合同条件でいけそうかを決めて、あと何がいえればいいかを考えます。それをどうやっていうかは、まだ考えなくてかまいません。' },
      { id: 'find-judge', name: '見つけて合同条件をいう', about: '足りない辺や角を図から見つけて、使える合同条件をえらびます。' },
      { id: 'build', name: '証明を組み立てる', about: '問題文の読み取りと図は終わっています。仮説を立てて、証明を完成させます。' },
    ],
  },
  { title: '全部通して', steps: [{ id: 'all', name: 'はじめから証明まで', about: '問題文を読み取って、仮説を立て、証明を完成させます。' }] },
];
export const STEPS = LADDER.flatMap((l) => l.steps);
export const stepOf = (mode: Mode) => STEPS.find((s) => s.id === mode)!;

/** 図に条件が書いてある問題は、最初から図があるので、作図の練習には使わない */
export const fitsMode = (p: Problem, mode: Mode) => !(p.figureGivens && (mode === 'draw' || mode === 'read-draw'));

/** クリアの記録に使う名前。番号は、段階を分ける前からの記録と同じもの */
export const markOf = (mode: Mode): Mark => (mode === 'read' ? 0 : mode === 'all' ? PLAY_STAGE : mode);

/** URL は、はじめから証明までが #問題ID、ほかは #問題ID/練習の種類 */
export const hrefOf = (problem: Problem, mode: Mode) => `#${problem.id}${mode === 'all' ? '' : `/${mode}`}`;

export function nextOf(problem: Problem, mode: Mode): { href: string; text: string } {
  const p = PROBLEMS.slice(PROBLEMS.indexOf(problem) + 1).find((x) => fitsMode(x, mode));
  return p ? { href: hrefOf(p, mode), text: `次の問題「${p.title}」` } : { href: '#', text: '問題をえらぶ' };
}
/** 同じ問題でできる、次の練習 */
export const harderOf = (problem: Problem, mode: Mode): Step | undefined =>
  STEPS.slice(STEPS.findIndex((s) => s.id === mode) + 1).find((s) => fitsMode(problem, s.id));

const KEY = 'math-proof:mode';
const load = (): Mode => {
  try {
    const saved = localStorage.getItem(KEY);
    return STEPS.find((s) => s.id === saved)?.id ?? 'all';
  } catch {
    return 'all';
  }
};
let mode = load();
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => { listeners.delete(f); };
};

/** 一覧でえらんだ練習。次に開いたときも同じにする */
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
