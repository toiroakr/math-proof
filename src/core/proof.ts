import { statementKey, type Figure } from './figure';
import { checkRule, rule, type RuleError, type RuleId } from './rules';
import { fits, label, parse, type SlotKind } from './statement';

/** 模範解答。別解も正解になるので、穴うめとヒントのためだけに使う */
export interface Solution { st: string; rule: RuleId; kids: Solution[] }
export const S = (st: string, r: RuleId, ...kids: Solution[]): Solution => ({ st, rule: r, kids });

export interface Problem {
  id: string;
  title: string;
  /** {表示|ことがら} の部分が条件になる。1つの表示から複数いえるときは ; で区切る */
  text: string;
  figure: Figure;
  /** 問題文ではなく、図に印や数値でかいてある条件 */
  figureGivens?: string[];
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

/** 問題文の一部。sts があれば条件、goal なら証明したいこと */
export type TextPart = { text: string; sts?: string[]; goal?: true };
export function textParts(problem: Problem): TextPart[] {
  const goal = label(problem.solution.st);
  return problem.text.split(/(\{[^}]+\})/).filter(Boolean).flatMap((t): TextPart[] => {
    if (t[0] === '{') {
      const [text, st = text] = t.slice(1, -1).split('|');
      return [{ text, sts: st.split(';') }];
    }
    const i = t.indexOf(`${goal}を証明`);
    return i < 0 ? [{ text: t }] : [{ text: t.slice(0, i) }, { text: goal, goal: true }, { text: t.slice(i + goal.length) }];
  });
}

export function givens(problem: Problem): string[] {
  return [...textParts(problem).flatMap((p) => p.sts ?? []), ...(problem.figureGivens ?? [])];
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

/** 問題文の条件はそのまま出発点になり、図から読み取ったこと（found）は理由ごと入る */
export function putStatement(problem: Problem, n: ProofNode, st: string, found: Solution[] = []): void {
  n.st = st;
  const key = statementKey(problem.figure, st);
  const card = isGiven(problem, st) ? S(st, 'given') : found.find((s) => statementKey(problem.figure, s.st) === key);
  if (n.lockRule && n.rule !== card?.rule) return;
  const fixed = (s: Solution, kind: SlotKind): ProofNode =>
    node(kind, { st: s.st, rule: s.rule, lockSt: true, lockRule: true, kids: s.kids.map((k, i) => fixed(k, rule(s.rule).premises[i])) });
  n.rule = card?.rule ?? null;
  n.kids = card ? card.kids.map((k, i) => fixed(k, rule(card.rule).premises[i])) : [];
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
    if (n.rule === 'given') e = isGiven(problem, n.st) ? null : { msg: 'これは、問題文や図に書かれた条件ではありません。ここには条件が入ります。' };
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
