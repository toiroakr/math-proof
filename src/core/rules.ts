import { angKey, between, degrees, lineThrough, ray, segKey, side, type Figure } from './figure';
import { parse, type Kind, type SlotKind, type Statement } from './statement';

/** at は原因になった前提の番号。省略時は結論と根拠の組み合わせの問題 */
export interface RuleError { msg: string; at?: number }
type Of<K extends Kind> = Extract<Statement, { kind: K }>;
type Check = (fig: Figure, conclusion: Statement, premises: (Statement | null)[]) => RuleError | null;

export interface Rule {
  name: string;
  /** 証明文での書き方 */
  because: string;
  /** ヒントの問いかけ */
  ask: string;
  concludes: Kind[];
  premises: SlotKind[];
  /** 前提がまだ埋まっていなくても、分かる誤りはすぐ返す */
  check: Check;
}

const err = (msg: string, at?: number): RuleError => ({ msg, at });
const samePair = (a: string, b: string, x: string, y: string) => (a === x && b === y) || (a === y && b === x);

const sideOf = (tri: string, i: number) => segKey(tri.replace(tri[i], ''));
const angleOf = (fig: Figure, tri: string, i: number) => {
  const [p, q] = tri.replace(tri[i], '');
  return angKey(fig, p + tri[i] + q);
};

/** 等しい辺（角）が、合同な三角形の何番目の頂点に対応するか。辺は向かい合う頂点の番号。 */
function matchIndex(fig: Figure, c: Of<'cong'>, s: Of<'seg'> | Of<'ang'>): number {
  return [0, 1, 2].find((i) => (s.kind === 'seg'
    ? samePair(segKey(s.a), segKey(s.b), sideOf(c.a, i), sideOf(c.b, i))
    : samePair(angKey(fig, s.a), angKey(fig, s.b), angleOf(fig, c.a, i), angleOf(fig, c.b, i)))) ?? -1;
}

/** 合同条件に共通の確認。対応していない・重複している前提を見つけ、対応番号を渡す */
function congruence(extra: (idx: number[]) => RuleError | null): Check {
  return (fig, conclusion, premises) => {
    const c = conclusion as Of<'cong'>;
    const idx = premises.map((p) => (p ? matchIndex(fig, c, p as Of<'seg'> | Of<'ang'>) : NaN));
    const wrong = idx.indexOf(-1);
    if (wrong >= 0) {
      const what = premises[wrong]!.kind === 'seg' ? '辺' : '角';
      return err(`△${c.a}と△${c.b}の対応する${what}になっていません。頂点の順番を見くらべましょう。`, wrong);
    }
    for (let i = 0; i < idx.length; i++) {
      const dup = premises.findIndex((p, j) => j < i && p && p.kind === premises[i]?.kind && idx[j] === idx[i]);
      if (dup >= 0) return err('同じことがらを2回使っています。', i);
    }
    return extra(idx);
  };
}

const corresponding: Check = (fig, s, [p]) => {
  if (!p) return null;
  const c = p as Of<'cong'>;
  if (matchIndex(fig, c, s as Of<'seg'> | Of<'ang'>) >= 0) return null;
  return err(`△${c.a}≡△${c.b}からは、このことがらは出てきません。対応する頂点を確かめましょう。`, 0);
};

/** 平行線 p と、頂点が別々の2角の位置関係を調べる */
function parallelAngles(fig: Figure, p: Of<'para'>, s: Of<'ang'>): 'alternate' | 'corresponding' | null {
  const [P, Q] = [s.a[1], s.b[1]];
  if (P === Q) return null;
  const [l, m] = [lineThrough(fig, p.a[0], p.a[1]), lineThrough(fig, p.b[0], p.b[1])];
  const [lp, lq] = l.includes(P) && m.includes(Q) ? [l, m] : [m, l];
  if (!lp.includes(P) || !lq.includes(Q)) return null;
  // 角の2辺を「平行線の上の点」と「横切る線の上の点」に分ける
  const split = (ang: string, line: string) => {
    const arms = [ang[0], ang[2]];
    const on = arms.filter((x) => line.includes(x));
    return on.length === 1 ? { on: on[0], across: arms.find((x) => x !== on[0])! } : null;
  };
  const [x, y] = [split(s.a, lp), split(s.b, lq)];
  if (!x || !y) return null;
  const inward = [ray(fig, P, x.across) === ray(fig, P, Q), ray(fig, Q, y.across) === ray(fig, Q, P)];
  const outward = [between(fig, x.across, P, Q), between(fig, y.across, Q, P)];
  const sameSide = side(fig, P, Q, x.on) === side(fig, P, Q, y.on);
  if (inward[0] && inward[1] && !sameSide) return 'alternate';
  if (((inward[0] && outward[1]) || (outward[0] && inward[1])) && sameSide) return 'corresponding';
  return null;
}

const parallel = (want: 'alternate' | 'corresponding', angleFirst: boolean): Check => (fig, s, [p]) => {
  if (!p) return null;
  const [para, ang] = (angleFirst ? [s, p] : [p, s]) as [Of<'para'>, Of<'ang'>];
  if (parallelAngles(fig, para, ang) === want) return null;
  return err(`${para.a}∥${para.b}と見くらべると、この2つの角は${want === 'alternate' ? '錯角' : '同位角'}ではありません。`, 0);
};

/** 等辺 s と底角 a が同じ三角形のものか */
function isosceles(fig: Figure, s: Of<'seg'>, a: Of<'ang'>): boolean {
  const apex = [...s.a].find((c) => s.b.includes(c));
  if (!apex || segKey(s.a) === segKey(s.b)) return false;
  const [b, c] = [s.a.replace(apex, ''), s.b.replace(apex, '')];
  if (lineThrough(fig, b, c).includes(apex)) return false;
  return samePair(angKey(fig, a.a), angKey(fig, a.b), angKey(fig, apex + b + c), angKey(fig, apex + c + b));
}

/** 角 whole から part を取りのぞいた残り */
function restOfAngle(fig: Figure, whole: string, part: string): string | null {
  if (whole[1] !== part[1]) return null;
  const v = whole[1];
  const w = [ray(fig, v, whole[0]), ray(fig, v, whole[2])];
  const p = [ray(fig, v, part[0]), ray(fig, v, part[2])];
  const shared = w.find((x) => p.includes(x));
  if (!shared) return null;
  const rest = w.find((x) => x !== shared)! + v + p.find((x) => x !== shared)!;
  if (rest[0] === rest[2]) return null;
  return Math.abs(degrees(fig, whole) - degrees(fig, part) - degrees(fig, rest)) < 0.01 ? angKey(fig, rest) : null;
}

const triSides = (t: string) => [0, 1, 2].map((i) => sideOf(t, i));
const triAngles = (fig: Figure, t: string) => [0, 1, 2].map((i) => angleOf(fig, t, i));

export const RULES = {
  given: {
    name: '仮定', because: '仮定', ask: '問題文と図の印を見直してみましょう。書いてある条件を使えませんか？',
    concludes: ['seg', 'ang', 'para', 'len', 'deg', 'mid', 'bis', 'equi'], premises: [],
    check: () => null, // 問題文にあるかどうかは proof.ts で見る
  },
  sss: {
    name: '3組の辺が等しい', because: '3組の辺がそれぞれ等しい', ask: '等しい辺を3組見つけられませんか？',
    concludes: ['cong'], premises: ['seg', 'seg', 'seg'],
    check: congruence(() => null),
  },
  sas: {
    name: '2組の辺とその間の角が等しい', because: '2組の辺とその間の角がそれぞれ等しい', ask: '等しい辺が2組あります。その間の角はどうでしょう？',
    concludes: ['cong'], premises: ['seg', 'ang', 'seg'],
    check: congruence(([s, a, t]) => (a === s || a === t
      ? err('この角は、2組の辺の「間」にありません。', 1) : null)),
  },
  asa: {
    name: '1組の辺とその両端の角が等しい', because: '1組の辺とその両端の角がそれぞれ等しい', ask: '等しい角が2組あります。その間の辺はどうでしょう？',
    concludes: ['cong'], premises: ['ang', 'seg', 'ang'],
    check: congruence(([a, s, b]) => (a === s || b === s
      ? err('この角は、辺の「両端」の角ではありません。', a === s ? 0 : 2) : null)),
  },
  rhs: {
    name: '直角三角形の斜辺と他の1辺が等しい', because: '直角三角形の斜辺と他の1辺がそれぞれ等しい', ask: '直角三角形です。斜辺ともう1つ、辺が等しくありませんか？',
    concludes: ['cong'], premises: ['right', 'seg', 'seg'],
    check: congruence(([r, s, t]) => (!isNaN(r + s + t) && r !== s && r !== t
      ? err('斜辺（直角の向かいの辺）が入っていません。', 1) : null)),
  },
  rha: {
    name: '直角三角形の斜辺と1つの鋭角が等しい', because: '直角三角形の斜辺と1つの鋭角がそれぞれ等しい', ask: '直角三角形です。斜辺と、もう1つの角はどうでしょう？',
    concludes: ['cong'], premises: ['right', 'seg', 'ang'],
    check: congruence(([r, s, a]) => {
      if (!isNaN(r + s) && r !== s) return err('この辺は斜辺（直角の向かいの辺）ではありません。', 1);
      return a === r ? err('直角ではなく、鋭角を入れましょう。', 2) : null;
    }),
  },
  cpSide: {
    name: '合同な図形の対応する辺', because: '合同な図形の対応する辺は等しい', ask: 'この2つの辺をふくむ、合同な三角形はありませんか？',
    concludes: ['seg'], premises: ['cong'], check: corresponding,
  },
  cpAngle: {
    name: '合同な図形の対応する角', because: '合同な図形の対応する角は等しい', ask: 'この2つの角をふくむ、合同な三角形はありませんか？',
    concludes: ['ang'], premises: ['cong'], check: corresponding,
  },
  sameValue: {
    name: '数値が同じ', because: '', ask: '書いてある数値を見くらべてみましょう。',
    concludes: ['seg', 'ang'], premises: ['val', 'val'],
    check: (fig, s, ps) => {
      const keys = s.kind === 'seg' ? [segKey(s.a), segKey(s.b)] : [angKey(fig, (s as Of<'ang'>).a), angKey(fig, (s as Of<'ang'>).b)];
      const used: string[] = [];
      for (const [i, p] of ps.entries()) {
        if (!p) continue;
        const k = p.kind === 'len' ? segKey(p.a) : angKey(fig, (p as Of<'deg'>).a);
        const right = (p.kind === 'len') === (s.kind === 'seg') && keys.includes(k);
        if (!right) return err(`この数値は、いま比べたい${s.kind === 'seg' ? '辺' : '角'}のものではありません。`, i);
        if (used.includes(k)) return err('もう一方の数値も必要です。', i);
        used.push(k);
      }
      const [x, y] = ps as (Of<'len'> | null)[];
      return x && y && x.value !== y.value ? err('2つの数値がちがいます。') : null;
    },
  },
  angleSum: {
    name: '三角形の内角の和は180°', because: '三角形の内角の和は180°だ', ask: '三角形の残り2つの角は分かっていませんか？',
    concludes: ['deg'], premises: ['deg', 'deg'],
    check: (fig, s, ps) => {
      const all = [s, ...ps] as (Of<'deg'> | null)[];
      const [c, x, y] = all;
      // 結論の角の2辺の先にある2頂点が、残りの角
      const [p, v, q] = c!.a;
      const rest = [angKey(fig, v + p + q), angKey(fig, v + q + p)];
      for (const [i, a] of [x, y].entries()) {
        if (a && !rest.includes(angKey(fig, a.a))) return err(`∠${c!.a}と同じ三角形の、残りの角を入れましょう。`, i);
      }
      if (!x || !y) return null;
      if (angKey(fig, x.a) === angKey(fig, y.a)) return err('同じ角を2回使っています。', 1);
      return c!.value + x.value + y.value === 180 ? null : err('3つの角をたすと180°になりません。');
    },
  },
  vertical: {
    name: '対頂角', because: '対頂角は等しい', ask: '2直線が交わってできる、向かい合う角です。',
    concludes: ['ang'], premises: [],
    check: (fig, s) => {
      const { a, b } = s as Of<'ang'>;
      const opp = (x: string, y: string) => between(fig, x, a[1], y);
      const ok = a[1] === b[1] && ((opp(a[0], b[0]) && opp(a[2], b[2])) || (opp(a[0], b[2]) && opp(a[2], b[0])));
      return ok ? null : err('この2つの角は、対頂角の位置にありません。');
    },
  },
  commonSide: {
    name: '共通な辺', because: '共通な辺だ', ask: '2つの三角形の両方にふくまれる辺です。',
    concludes: ['seg'], premises: [],
    check: (_, s) => (segKey((s as Of<'seg'>).a) === segKey((s as Of<'seg'>).b) ? null : err('この2つは別の辺なので、「共通」とはいえません。')),
  },
  commonAngle: {
    name: '共通な角', because: '共通な角だ', ask: '2つの三角形の両方にふくまれる角です。',
    concludes: ['ang'], premises: [],
    check: (fig, s) => (angKey(fig, (s as Of<'ang'>).a) === angKey(fig, (s as Of<'ang'>).b) ? null : err('この2つは別の角なので、「共通」とはいえません。')),
  },
  alternate: {
    name: '平行線の錯角', because: '平行線の錯角は等しい', ask: '平行な2直線に、もう1本の直線が交わっています。',
    concludes: ['ang'], premises: ['para'], check: parallel('alternate', false),
  },
  correspondingAngle: {
    name: '平行線の同位角', because: '平行線の同位角は等しい', ask: '平行な2直線に、もう1本の直線が交わっています。',
    concludes: ['ang'], premises: ['para'], check: parallel('corresponding', false),
  },
  alternateConverse: {
    name: '錯角が等しい → 平行', because: '錯角が等しい', ask: '平行をいうには、どの角が等しければよいでしょう？',
    concludes: ['para'], premises: ['ang'], check: parallel('alternate', true),
  },
  midpoint: {
    name: '中点の性質', because: '', ask: '中点は、線分をどのように分けますか？',
    concludes: ['seg'], premises: ['mid'],
    check: (_, s, [p]) => {
      if (!p) return null;
      const { point, seg } = p as Of<'mid'>;
      const { a, b } = s as Of<'seg'>;
      return samePair(segKey(a), segKey(b), segKey(point + seg[0]), segKey(point + seg[1])) ? null
        : err(`${point}が${seg}の中点であることからは、${point}${seg[0]}＝${point}${seg[1]}がいえます。`, 0);
    },
  },
  bisector: {
    name: '角の二等分線の性質', because: '', ask: '二等分線は、角をどのように分けますか？',
    concludes: ['ang'], premises: ['bis'],
    check: (fig, s, [p]) => {
      if (!p) return null;
      const { ray: r, angle } = p as Of<'bis'>;
      const { a, b } = s as Of<'ang'>;
      const end = r.replace(angle[1], '');
      return samePair(angKey(fig, a), angKey(fig, b), angKey(fig, angle[0] + angle[1] + end), angKey(fig, angle[2] + angle[1] + end)) ? null
        : err(`${r}が二等分しているのは∠${angle}です。`, 0);
    },
  },
  isoBase: {
    name: '二等辺三角形の底角', because: '二等辺三角形の底角は等しい', ask: '2辺が等しい三角形はありませんか？',
    concludes: ['ang'], premises: ['seg'],
    check: (fig, s, [p]) => (!p || isosceles(fig, p as Of<'seg'>, s as Of<'ang'>) ? null
      : err('この2辺を等しい辺とする二等辺三角形の、底角になっていません。', 0)),
  },
  isoConverse: {
    name: '2つの角が等しい → 二等辺三角形', because: '2つの角が等しい三角形は二等辺三角形だ', ask: '2つの角が等しい三角形はありませんか？',
    concludes: ['seg'], premises: ['ang'],
    check: (fig, s, [p]) => (!p || isosceles(fig, s as Of<'seg'>, p as Of<'ang'>) ? null
      : err('この2角を底角とする二等辺三角形の、等しい辺になっていません。', 0)),
  },
  equiSide: {
    name: '正三角形の辺', because: '正三角形の辺はすべて等しい', ask: 'この2辺をもつ正三角形はありませんか？',
    concludes: ['seg'], premises: ['equi'],
    check: (_, s, [p]) => {
      if (!p) return null;
      const sides = triSides((p as Of<'equi'>).tri);
      const { a, b } = s as Of<'seg'>;
      return sides.includes(segKey(a)) && sides.includes(segKey(b)) ? null
        : err(`この2辺は、どちらも△${(p as Of<'equi'>).tri}の辺、にはなっていません。`, 0);
    },
  },
  equiAngle: {
    name: '正三角形の角は60°', because: '正三角形の1つの角は60°だ', ask: 'それぞれの角は、何度でしょう？',
    concludes: ['ang'], premises: ['equi', 'equi'],
    check: (fig, s, ps) => {
      const { a, b } = s as Of<'ang'>;
      const has = (p: Statement, x: string) => triAngles(fig, (p as Of<'equi'>).tri).includes(angKey(fig, x));
      for (const [i, p] of ps.entries()) {
        if (p && !has(p, a) && !has(p, b)) return err('この正三角形の角は、比べたい2角にふくまれていません。', i);
      }
      const [x, y] = ps;
      return !x || !y || (has(x, a) && has(y, b)) || (has(x, b) && has(y, a)) ? null : err('もう一方の角の正三角形も必要です。', 1);
    },
  },
  addAngle: {
    name: '等しい角に共通の角をたす', because: '等しい角に共通の角をたした角は等しい', ask: '2つの角を、等しい部分と重なった部分に分けてみましょう。',
    concludes: ['ang'], premises: ['ang'],
    check: (fig, s, [p]) => {
      if (!p) return null;
      const [c, q] = [s as Of<'ang'>, p as Of<'ang'>];
      const ok = [[q.a, q.b], [q.b, q.a]].some(([x, y]) => {
        const rest = restOfAngle(fig, c.a, x);
        return rest !== null && rest === restOfAngle(fig, c.b, y);
      });
      return ok ? null : err('この角に同じ角をたしても、上の角にはなりません。', 0);
    },
  },
} satisfies Record<string, Rule>;

export type RuleId = keyof typeof RULES;
export const rule = (id: RuleId): Rule => RULES[id];

/** 画面に出す根拠の名前。数値の比較は、辺か角かで言い分ける */
/** 「数値が同じ」「中点の性質」のように、理由の言葉を書かず、条件から結果がそのまま出るもの */
export const isDirect = (id: RuleId | null) => !!id && !rule(id).because;
/** 条件と結果を囲むブロックにするもの。合同条件と、条件から結果がそのまま出るもの */
export const isBlock = (id: RuleId | null) => isDirect(id) || (!!id && rule(id).concludes.includes('cong'));

export function reasonName(id: RuleId, st: string | null): string {
  if (id !== 'sameValue' || !st) return rule(id).name;
  return parse(st).kind === 'seg' ? '辺の長さが同じ' : '角の大きさが同じ';
}

export function checkRule(fig: Figure, id: RuleId, conclusion: string, premises: (string | null)[]): RuleError | null {
  const s = parse(conclusion);
  if (!rule(id).concludes.includes(s.kind)) return err(`「${rule(id).name}」からは、このことがらはいえません。`);
  return rule(id).check(fig, s, premises.map((p) => (p ? parse(p) : null)));
}
