import { statementKey } from './figure';
import { CONDITIONS, wayBy, whyStuck } from './hypothesis';
import { find, givens, openSlots, walk, type Problem, type ProofNode, type Slot, type Solution } from './proof';
import { checkRule, rule, type RuleId } from './rules';
import { fits, parse, SLOT_LABEL } from './statement';

export interface Hint {
  slot: Slot;
  /** 1回目に見せる問いかけ */
  ask: string;
  /** 2回目に光らせるピース */
  piece?: { st: string } | { rule: RuleId };
  /** いまの合同条件（仮説）では、行きづまる */
  stuck?: boolean;
}

/** 次に埋めるとよい場所と、その手がかり。空きがなければ null */
export function hint(problem: Problem, root: ProofNode, prefer?: Slot | null): Hint | null {
  const slots = openSlots(root);
  const slot = slots.find((s) => s.id === prefer?.id && s.part === prefer.part) ?? slots[0];
  if (!slot) return null;
  const key = (st: string) => statementKey(problem.figure, st);
  const known = new Map<string, Solution>();
  const collect = (s: Solution) => { known.set(key(s.st), s); s.kids.forEach(collect); };
  collect(problem.solution);

  const n = find(root, slot.id)!;
  let path: ProofNode[] = [];
  walk(root, (m, p) => { if (m.id === n.id) path = p; });
  const parent = path.at(-1);
  const above = (nodes: ProofNode[]) => nodes.flatMap((m) => (m.st ? [m.st] : []));

  // 合同条件の仮説を立てるところ。どの条件でもうまくいかない三角形なら、三角形から見直す
  if (slot.part === 'why' && !n.lockKids && parse(n.st!).kind === 'cong') {
    const ways = CONDITIONS.filter((id) => wayBy(problem, n.st!, id, above(path)));
    const model = known.get(key(n.st!))?.rule;
    const id = ways.find((x) => x === model) ?? ways[0];
    if (id) return { slot, ask: rule(id).ask, piece: { rule: id } };
    const tris = parent?.st ? known.get(key(parent.st))?.kids[0]?.st : undefined;
    return {
      slot: { id: n.id, part: 'st' }, piece: tris ? { st: tris } : undefined,
      ask: `「${n.st}」では、どの合同条件でも行きづまりそうです。三角形の組や、頂点の順番を見直しましょう。`,
    };
  }
  // 仮説に必要な3つを入れるところ。模範解答とちがう仮説でも、うまくいくならそのまま進める
  if (slot.part === 'st' && parent?.st && parent.rule && !parent.lockKids && parse(parent.st).kind === 'cong') {
    const goals = above(path);
    const others = parent.kids.filter((k) => k.id !== n.id && k.st);
    const way = (kids: ProofNode[]) => wayBy(problem, parent.st!, parent.rule!, goals, above(kids));
    const st = way(others)?.find((x) => fits(x, n.kind as keyof typeof SLOT_LABEL) && !others.some((k) => key(k.st!) === key(x)));
    if (st) return { slot, ask: rule(parent.rule).ask, piece: { st } };
    if (!way([])) return { slot, stuck: true, ask: `この仮説では、${whyStuck(problem, parent.st, parent.rule, goals)}仮説を見直しましょう。` };
    const wrong = others.find((k) => way(others.filter((x) => x !== k))) ?? others[0];
    return { slot: { id: wrong.id, part: 'st' }, ask: `「${wrong.st}」は、この仮説の3つにはうまく組み合わさりません。ほかのものに入れかえてみましょう。` };
  }
  if (slot.part === 'why') {
    const s = known.get(key(n.st!));
    if (!s) return { slot, ask: 'このことがらを使わない道すじもあります。別のことがらに置きかえてみましょう。' };
    const ask = n.lockKids ? 'そろっている3つのうち、等しい辺は何組、等しい角は何組ありますか？ 辺と角の位置も見ましょう。' : rule(s.rule).ask;
    return { slot, ask, piece: { rule: s.rule } };
  }

  const ps = parent?.st ? known.get(key(parent.st)) : undefined;
  if (!parent || !ps || (ps.rule !== parent.rule && !parent.lockKids)) {
    return { slot, ask: `ここには「${SLOT_LABEL[n.kind as keyof typeof SLOT_LABEL]}」が入ります。うまく見つからないときは、上の根拠をかえてみましょう。` };
  }
  const used = parent.kids.flatMap((k) => (k.st ? [key(k.st)] : []));
  const want = ps.kids.find((k) => {
    if (used.includes(key(k.st)) || !fits(k.st, n.kind as keyof typeof SLOT_LABEL)) return false;
    if (!n.rule) return true;
    if (n.rule === 'given') return k.rule === 'given';
    return checkRule(problem.figure, n.rule, k.st, n.kids.map((c) => c.st)) === null;
  });
  if (!want) return { slot, ask: 'となりに入れたことがらを、もう一度確かめてみましょう。' };
  const given = givens(problem).some((g) => key(g) === key(want.st));
  return { slot, ask: rule(want.rule).ask, piece: { st: given ? givens(problem).find((g) => key(g) === key(want.st))! : want.st } };
}
