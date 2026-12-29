import { degrees, statementKey } from './figure';
import { givens, S, type Problem, type Solution } from './proof';
import { checkRule, rule, type RuleId } from './rules';
import { fits, parse } from './statement';
import { trianglesWith, type Shape } from './trace';

/** 図の読み取り方。合同を使わずにいえることだけを扱う */
export interface Finder {
  id: string;
  rule: RuleId;
  name: string;
  shape: Exclude<Shape, 'tri'>;
  /** 選ぶ数。「共通な辺」や「残りの角」は1つ */
  count: 1 | 2;
  ask: string;
}

const F = (r: RuleId, shape: Finder['shape'], count: 1 | 2, ask: string, name = rule(r).name, id: string = r): Finder =>
  ({ id, rule: r, name, shape, count, ask });

export const FINDERS: Finder[] = [
  F('sameValue', 'seg', 2, '長さの数値が同じ辺を、2つタップしましょう。', '辺の長さが同じ', 'sameLength'),
  F('sameValue', 'ang', 2, '大きさの数値が同じ角を、2つタップしましょう。', '角の大きさが同じ', 'sameDegree'),
  F('angleSum', 'ang', 1, '残り2つの角がわかっている三角形で、まだわからない角をタップしましょう。', '内角の和から求める角'),
  F('commonSide', 'seg', 1, '2つの三角形の両方に入っている辺を、タップしましょう。'),
  F('commonAngle', 'ang', 1, '2つの三角形の両方に入っている角を、タップしましょう。'),
  F('vertical', 'ang', 2, '2直線が交わったところで、向かい合う角を2つタップしましょう。'),
  F('alternate', 'ang', 2, '平行な2直線にななめの線が交わってできる、互いちがいの角を2つタップしましょう。'),
  F('correspondingAngle', 'ang', 2, '平行な2直線にななめの線が交わってできる、同じ位置の角を2つタップしましょう。'),
  F('midpoint', 'seg', 2, '中点で分けられた2つの辺を、タップしましょう。', '中点で分けた辺'),
  F('bisector', 'ang', 2, '二等分線で分けられた2つの角を、タップしましょう。', '二等分線で分けた角'),
  F('isoBase', 'ang', 2, '二等辺三角形の、等しい角を2つタップしましょう。'),
  F('equiSide', 'seg', 2, '同じ正三角形の辺を、2つタップしましょう。'),
  F('equiAngle', 'ang', 2, '2つの正三角形から、角を1つずつタップしましょう。'),
  F('addAngle', 'ang', 2, 'すでに等しいとわかった角に、同じ角をたしてできる角を、2つタップしましょう。'),
];

/** 比べて「等しい」をいう前に、大きさそのものを求める根拠 */
export const isCalculation = (id: RuleId) => id === 'angleSum';

const FROM_WORDS: RuleId[] = ['sameValue', 'midpoint', 'bisector', 'equiSide', 'equiAngle'];

/** 探し方を、大きさを求めるものと、等しいものを見つけるもの（図の形から・条件から）に分ける */
export const finderGroups = (p: Problem) => {
  const equal = findersOf(p).filter((f) => !isCalculation(f.rule));
  return [
    { title: '図の形から、等しい辺や角を見つける', finders: equal.filter((f) => !FROM_WORDS.includes(f.rule)) },
    { title: '条件の数値や言葉から、等しい辺や角を見つける', finders: equal.filter((f) => FROM_WORDS.includes(f.rule)) },
    { title: 'わからない大きさを求める', finders: findersOf(p).filter((f) => isCalculation(f.rule)) },
  ];
};

export const isReadingRule = (id: RuleId) => FINDERS.some((f) => f.rule === id);
/** 正三角形などの特別な図でだけ使う探し方 */
const SPECIAL: RuleId[] = ['equiSide', 'equiAngle', 'addAngle'];
/** 選択肢から使うものがわからないよう、特別なもの以外はどの問題でも同じ一覧にする */
export const findersOf = (p: Problem) => FINDERS.filter((f) => !SPECIAL.includes(f.rule) || p.rules.includes(f.rule));

const sameAs = (p: Problem, a: string) => (b: string) => statementKey(p.figure, a) === statementKey(p.figure, b);

const flat = (s: Solution): Solution[] => [...s.kids.flatMap(flat), s];
const usesCongruence = (s: Solution) => flat(s).some((x) => parse(x.st).kind === 'cong');

/** 模範解答で使う「図から読み取れること」。見つける順に並べ、大きさを求めるものを先にする */
export function readingSteps(p: Problem): Solution[] {
  const all = flat(p.solution).filter((s) => s.rule !== 'given' && !usesCongruence(s));
  const steps = all.filter((s, i) => all.findIndex((t) => sameAs(p, s.st)(t.st)) === i);
  return [...steps.filter((s) => isCalculation(s.rule)), ...steps.filter((s) => !isCalculation(s.rule))];
}

/** 選んだものから、ことがらを作る。教材と同じことがらなら、その書き方にそろえる */
function toStatement(p: Problem, f: Finder, [a, b = a]: string[]): string {
  const st = f.rule === 'angleSum' ? `∠${a}=${Math.round(degrees(p.figure, a))}°`
    : f.shape === 'seg' ? `${a}=${b}` : `∠${a}=∠${b}`;
  return [...p.pieces, ...readingSteps(p).map((s) => s.st)].find(sameAs(p, st)) ?? st;
}

/** 集めた条件（given）と、これまでに見つけたことから、それがいえるかを確かめる */
export function read(p: Problem, found: Solution[], f: Finder, items: string[], given = givens(p)): { found: Solution } | { error: string } {
  const st = toStatement(p, f, items);
  if (sameAs(p, st)(p.solution.st)) return { error: 'それは、これから証明することです。ここではまだ使えません。' };
  if (found.some((s) => sameAs(p, st)(s.st))) return { error: 'それは、もう見つけています。' };
  if (f.count === 1 && f.rule !== 'angleSum' && trianglesWith(p.figure, f.shape, items[0]) < 2) {
    return { error: `これは、2つの三角形の両方に入っている${f.shape === 'seg' ? '辺' : '角'}ではありません。` };
  }
  const known = [...given.map((g) => S(g, 'given')), ...found];
  const tuples = rule(f.rule).premises.reduce<Solution[][]>(
    (ts, kind) => ts.flatMap((t) => known.filter((k) => fits(k.st, kind)).map((k) => [...t, k])), [[]]);
  const errors = new Set<string>();
  for (const kids of tuples) {
    const e = checkRule(p.figure, f.rule, st, kids.map((k) => k.st));
    if (!e) {
      // 前提が2つのときは、ことがらの左辺・右辺と同じ順に並べる
      const s = parse(st);
      const swap = f.rule === 'sameValue' && 'a' in s && ![...s.a].every((c) => kids[0].st.includes(c));
      return { found: S(st, f.rule, ...(swap ? kids.reverse() : kids)) };
    }
    errors.add(e.msg);
  }
  if (f.rule === 'angleSum') return { error: 'この角をふくむ三角形で、残り2つの角がまだわかっていません。' };
  if (!errors.size) return { error: `「${f.name}」は、いまわかっていることからはいえません。` };
  return { error: errors.size === 1 ? [...errors][0] : `これは「${f.name}」にはなっていません。` };
}

/** そのことがらを見つけるときの、読み取り方と選ぶもの */
export function howToRead(p: Problem, st: string, r: RuleId): { finder: Finder; items: string[] } | null {
  const s = parse(st);
  if (s.kind !== 'seg' && s.kind !== 'ang' && s.kind !== 'deg') return null;
  const finder = findersOf(p).find((f) => f.rule === r && f.shape === (s.kind === 'seg' ? 'seg' : 'ang'));
  if (!finder) return null;
  return { finder, items: finder.count === 1 || s.kind === 'deg' ? [s.a] : [s.a, s.b] };
}

/** st を図からいうために、次に見つけること。先に問題文の条件が必要なら 'given'、図からはいえないなら null */
export function stepTo(p: Problem, st: string, found: Solution[], given = givens(p)): { finder: Finder; items: string[] } | 'given' | null {
  const target = readable(p).find((s) => sameAs(p, st)(s.st));
  if (!target) return null;
  const visit = (s: Solution): Solution | 'given' => {
    for (const k of s.kids) {
      if (k.rule === 'given' ? !given.some(sameAs(p, k.st)) : !found.some((f) => sameAs(p, k.st)(f.st))) return k.rule === 'given' ? 'given' : visit(k);
    }
    return s;
  };
  const next = visit(target);
  return next === 'given' ? next : howToRead(p, next.st, next.rule);
}

/** 合同を使わなくてもいえるピースを、すべて見つけたもの */
export function readable(p: Problem): Solution[] {
  const found: Solution[] = [];
  for (let grew = true; grew;) {
    grew = false;
    for (const st of [...readingSteps(p).map((s) => s.st), ...p.pieces]) {
      for (const f of findersOf(p)) {
        const how = howToRead(p, st, f.rule);
        const r = how && !found.some((s) => sameAs(p, st)(s.st)) ? read(p, found, how.finder, how.items) : null;
        if (r && 'found' in r && sameAs(p, st)(r.found.st)) { found.push(r.found); grew = true; }
      }
    }
  }
  return found;
}
