import { statementKey, type Figure, type XY } from './figure';
import { checkRule, rule, type RuleError, type RuleId } from './rules';
import { fits, label, parse, type SlotKind } from './statement';

/** 模範解答。別解も正解になるので、穴うめとヒントのためだけに使う */
export interface Solution { st: string; rule: RuleId; kids: Solution[] }
export const S = (st: string, r: RuleId, ...kids: Solution[]): Solution => ({ st, rule: r, kids });

export interface Problem {
  id: string;
  title: string;
  /**
   * {表示|ことがら} の部分が条件になる。1つの表示から複数いえるときは ; で区切る。
   * [表示|線や点] の部分は図の形だけを決める。条件にも、{表示|ことがら|線や点} と書きそえられる
   */
  text: string;
  /** 問題文をすべて読んだときの図 */
  figure: Figure;
  /** 途中の図の点の位置。まだわからない条件は、成り立たないようにずらす */
  loose?: (known: (st: string) => boolean) => Record<string, XY>;
  /** 問題文ではなく、図に印や数値でかいてある条件 */
  figureGivens?: string[];
  /** 仮定以外のことがらのピース。△≡△ は図をなぞって作るので入れない */
  pieces: string[];
  rules: RuleId[];
  solution: Solution;
}

/** 1: 穴うめ、2: 骨組みだけ、3: 白紙から。画面では、いまは PLAY_STAGE だけを使う */
export type Stage = 1 | 2 | 3;
export const PLAY_STAGE: Stage = 3;

export interface ProofNode {
  id: number;
  kind: SlotKind | 'goal';
  st: string | null;
  rule: RuleId | null;
  /** 最初から埋まっていて動かせない部分 */
  lockSt: boolean;
  lockRule: boolean;
  /** 前提が先に決まっていて、そこから使える根拠をえらぶ部分 */
  lockKids: boolean;
  kids: ProofNode[];
}

let nextId = 1;
const node = (kind: ProofNode['kind'], p: Partial<ProofNode> = {}): ProofNode =>
  ({ id: nextId++, kind, st: null, rule: null, lockSt: false, lockRule: false, lockKids: false, kids: [], ...p });

const slotsOf = (id: RuleId) => rule(id).premises.map((k) => node(k));

/** 問題文の一部。sts があれば条件、goal なら証明したいこと。draws は、そこを読むとかける線や点 */
export type TextPart = { text: string; sts?: string[]; draws?: string[]; goal?: true };
export function textParts(problem: Problem): TextPart[] {
  const goal = label(problem.solution.st);
  return problem.text.split(/(\{[^}]+\}|\[[^\]]+\])/).filter(Boolean).flatMap((t): TextPart[] => {
    if (t[0] === '{') {
      const [text, st = text, draws] = t.slice(1, -1).split('|');
      return [{ text, sts: st.split(';'), draws: draws?.split(' ') }];
    }
    if (t[0] === '[') {
      const [text, draws] = t.slice(1, -1).split('|');
      return [{ text, draws: draws.split(' ') }];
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
  // どの段階でも、使う合同条件は自分でえらぶ
  const congruent = (s: Solution) => rule(s.rule).concludes[0] === 'cong';
  // 条件と、合同条件の名前を空ける
  const locked = (s: Solution, kind: ProofNode['kind'], blank = false): ProofNode => node(kind, {
    st: blank ? null : s.st,
    lockSt: !blank,
    rule: congruent(s) ? null : s.rule,
    lockRule: !congruent(s),
    lockKids: congruent(s),
    kids: s.kids.map((k, i) => locked(k, rule(s.rule).premises[i], k.rule === 'given')),
  });
  const skeleton = (s: Solution, kind: ProofNode['kind']): ProofNode => {
    const isCong = congruent(s);
    return node(kind, {
      st: s.st,
      lockSt: true,
      rule: isCong ? null : s.rule,
      lockRule: !isCong,
      kids: isCong ? [] : s.kids.map((k, i) => skeleton(k, rule(s.rule).premises[i])),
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

/** 先に決まっている前提を、根拠の空きの順に並べる。種類や数が合わなければ null */
function arrange(n: ProofNode, id: RuleId): ProofNode[] | null {
  const rest = [...n.kids];
  const out = rule(id).premises.flatMap((kind) => {
    const i = rest.findIndex((k) => k.st && fits(k.st, kind));
    return i < 0 ? [] : rest.splice(i, 1);
  });
  return rest.length || out.length < rule(id).premises.length ? null : out;
}

/** そろっている前提からは、その合同条件がいえない理由。いえるときは null */
export function whyNotCondition(problem: Problem, n: ProofNode, id: RuleId): string | null {
  if (!n.lockKids) return null;
  if (n.kids.some((k) => !k.st)) return '先に、上の空いているところを入れましょう。';
  const kids = arrange(n, id);
  if (!kids) {
    const segs = n.kids.filter((k) => parse(k.st!).kind === 'seg').length;
    const have = [segs && `辺が${segs}組`, n.kids.length - segs && `角が${n.kids.length - segs}組`].filter(Boolean).join('、');
    return `そろっているのは、等しい${have}です。「${rule(id).name}」とは合いません。`;
  }
  return checkRule(problem.figure, id, n.st!, kids.map((k) => k.st))?.msg ?? null;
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
  if (n.lockKids) {
    n.rule = id;
    n.kids = arrange(n, id) ?? n.kids;
    return;
  }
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
  if (!n.lockKids) n.kids = [];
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
  const visit = (n: ProofNode): void => {
    const why = !!n.st && !n.rule;
    if (!n.st) out.push({ id: n.id, part: 'st' });
    if (why && !n.lockKids) out.push({ id: n.id, part: 'why' });
    n.kids.forEach(visit);
    // 前提から根拠をえらぶところは、前提を埋めたあとに回す
    if (why && n.lockKids) out.push({ id: n.id, part: 'why' });
  };
  visit(root);
  return out;
}
