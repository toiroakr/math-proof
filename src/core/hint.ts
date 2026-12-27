import { statementKey } from './figure';
import { find, givens, isGiven, openSlots, walk, type Problem, type ProofNode, type Slot, type Solution } from './proof';
import { checkRule, rule, type RuleId } from './rules';
import { fits, SLOT_LABEL } from './statement';

export interface Hint {
  slot: Slot;
  /** 1回目に見せる問いかけ */
  ask: string;
  /** 2回目に光らせるピース */
  piece?: { st: string } | { rule: RuleId };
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
  if (slot.part === 'why') {
    const s = known.get(key(n.st!));
    if (!s && isGiven(problem, n.st!)) return { slot, ask: rule('given').ask, piece: { rule: 'given' } };
    if (!s) return { slot, ask: 'このことがらを使わない道すじもあります。別のことがらに置きかえてみましょう。' };
    return { slot, ask: rule(s.rule).ask, piece: { rule: s.rule } };
  }

  let parent: ProofNode | undefined;
  walk(root, (m, path) => { if (m.id === n.id) parent = path.at(-1); });
  const ps = parent?.st ? known.get(key(parent.st)) : undefined;
  if (!parent || !ps || ps.rule !== parent.rule) {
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
