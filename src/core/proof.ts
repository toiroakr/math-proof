import { statementKey, type Figure } from './figure';
import { checkRule, rule, type RuleError, type RuleId } from './rules';
import { fits, label, parse, type SlotKind } from './statement';

/** 模範解答。別解も正解になるので、穴うめとヒントのためだけに使う */
export interface Solution { st: string; rule: RuleId; kids: Solution[] }
export const S = (st: string, r: RuleId, ...kids: Solution[]): Solution => ({ st, rule: r, kids });

export interface Problem {
  id: string;
  title: string;
  /** {表示|ことがら} の部分がピースになる */
  text: string;
  /** 本文には出さないが、仮定として使ってよいことがら */
  alsoGiven?: string[];
  figure: Figure;
  /** 仮定以外のことがらのピース。△≡△ は図をなぞって作るので入れない */
  pieces: string[];
  rules: RuleId[];
  solution: Solution;
}

export type Stage = 1 | 2 | 3;
export const STAGES: { id: Stage; name: string; lead: string }[] = [
  { id: 1, name: '穴うめ', lead: '根拠はそろっています。空いているところに、ことがらを入れましょう。' },
  { id: 2, name: '骨組みだけ', lead: '注目する三角形は決まっています。合同がいえる理由を組み立てましょう。' },
  { id: 3, name: '白紙から', lead: '結論から逆向きに「それをいうには何が必要？」と考えて、ツリーを上へ伸ばしましょう。' },
];

export interface ProofNode {
  id: number;
  kind: SlotKind | 'goal';
  st: string | null;
  rule: RuleId | null;
  /** 最初から埋まっていて動かせない部分 */
  lockSt: boolean;
  lockRule: boolean;
  kids: ProofNode[];
}

let nextId = 1;
const node = (kind: ProofNode['kind'], p: Partial<ProofNode> = {}): ProofNode =>
  ({ id: nextId++, kind, st: null, rule: null, lockSt: false, lockRule: false, kids: [], ...p });

const slotsOf = (id: RuleId) => rule(id).premises.map((k) => node(k));

export type TextPart = { text: string; st?: string };
export function textParts(problem: Problem): TextPart[] {
  return problem.text.split(/(\{[^}]+\})/).filter(Boolean).map((t) => {
    if (t[0] !== '{') return { text: t };
    const [text, st] = t.slice(1, -1).split('|');
    return { text, st: st ?? text };
  });
}

export function givens(problem: Problem): string[] {
  return [...textParts(problem).flatMap((p) => (p.st ? [p.st] : [])), ...(problem.alsoGiven ?? [])];
}

export function isGiven(problem: Problem, st: string): boolean {
  const k = statementKey(problem.figure, st);
  return givens(problem).some((g) => statementKey(problem.figure, g) === k);
}

export function start(problem: Problem, stage: Stage): ProofNode {
  // 合同条件の前提と、仮定のことがらを空ける
  const locked = (s: Solution, kind: ProofNode['kind'], blank = false): ProofNode => node(kind, {
    st: blank ? null : s.st,
    lockSt: !blank,
    rule: s.rule,
    lockRule: true,
    kids: s.kids.map((k, i) => locked(k, rule(s.rule).premises[i], k.rule === 'given' || rule(s.rule).concludes[0] === 'cong')),
  });
  const skeleton = (s: Solution, kind: ProofNode['kind']): ProofNode => {
    const isCong = rule(s.rule).concludes[0] === 'cong';
    const withRule = !isCong || kind === 'goal';
    return node(kind, {
      st: s.st,
      lockSt: true,
      rule: withRule ? s.rule : null,
      lockRule: withRule,
      kids: isCong ? (withRule ? slotsOf(s.rule) : []) : s.kids.map((k, i) => skeleton(k, rule(s.rule).premises[i])),
    });
  };
  if (stage === 1) return locked(problem.solution, 'goal');
  if (stage === 2) return skeleton(problem.solution, 'goal');
  return node('goal', { st: problem.solution.st, lockSt: true });
}

export function walk(root: ProofNode, visit: (n: ProofNode, path: ProofNode[]) => void, path: ProofNode[] = []): void {
  visit(root, path);
  root.kids.forEach((k) => walk(k, visit, [...path, root]));
}

export function find(root: ProofNode, id: number): ProofNode | null {
  let hit: ProofNode | null = null;
  walk(root, (n) => { if (n.id === id) hit = n; });
  return hit;
}

/** そのままでは置けない理由。置けるときは null */
export function whyNotStatement(n: ProofNode, st: string): string | null {
  if (n.lockSt) return 'ここは最初から決まっています。';
  return n.kind !== 'goal' && !fits(st, n.kind) ? 'この空きとは、ことがらの種類がちがいます。' : null;
}

export function whyNotRule(n: ProofNode, id: RuleId): string | null {
  if (n.lockRule) return 'この根拠は最初から決まっています。';
  if (!n.st) return '先に、ことがらを入れましょう。';
  return rule(id).concludes.includes(parse(n.st).kind)
    ? null : `「${rule(id).name}」からは、「${label(n.st)}」の形のことがらはいえません。`;
}

/** 問題文にあることがらは、それ以上の根拠がいらない出発点になる */
export function putStatement(problem: Problem, n: ProofNode, st: string): void {
  n.st = st;
  if (n.lockRule) return;
  n.rule = isGiven(problem, st) ? 'given' : null;
  n.kids = [];
}

/** 根拠をかえても、形の合う前提は残す */
export function putRule(n: ProofNode, id: RuleId): void {
  const old = n.kids.filter((k) => k.st);
  n.rule = id;
  n.kids = slotsOf(id).map((slot) => {
    const i = old.findIndex((k) => fits(k.st!, slot.kind as SlotKind));
    return i < 0 ? slot : { ...old.splice(i, 1)[0], kind: slot.kind };
  });
}

export function clearStatement(n: ProofNode): void {
  n.st = null;
  if (!n.lockRule) { n.rule = null; n.kids = []; }
}

export function clearRule(n: ProofNode): void {
  n.rule = null;
  n.kids = [];
}

export interface Status { proven: boolean; errors: Map<number, string>; done: Set<number> }

export function evaluate(problem: Problem, root: ProofNode): Status {
  const errors = new Map<number, string>();
  const done = new Set<number>();
  const { figure } = problem;

  const visit = (n: ProofNode, above: string[]): boolean => {
    const key = n.st && statementKey(figure, n.st);
    const kidsOk = n.kids.map((k) => visit(k, key ? [...above, key] : above)).every(Boolean);
    if (!n.st || !key) return false;
    if (above.includes(key)) {
      errors.set(n.id, 'これは、いま証明しようとしていることです。根拠には使えません。');
      return false;
    }
    if (!n.rule) return false;
    let e: RuleError | null;
    if (n.rule === 'given') e = isGiven(problem, n.st) ? null : { msg: 'これは問題文に書かれていません。ここには問題文の条件が入ります。' };
    else e = checkRule(figure, n.rule, n.st, n.kids.map((k) => k.st));
    if (e) {
      const at = e.at === undefined ? n.id : n.kids[e.at].id;
      if (!errors.has(at)) errors.set(at, e.msg);
      return false;
    }
    if (!kidsOk) return false;
    done.add(n.id);
    return true;
  };

  return { proven: visit(root, []), errors, done };
}

export interface Slot { id: number; part: 'st' | 'why' }

export function openSlots(root: ProofNode): Slot[] {
  const out: Slot[] = [];
  walk(root, (n) => {
    if (!n.st) out.push({ id: n.id, part: 'st' });
    else if (!n.rule) out.push({ id: n.id, part: 'why' });
  });
  return out;
}
