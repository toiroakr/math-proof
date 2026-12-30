import { degrees, lineThrough, statementKey, type Figure, type XY } from './figure';
import { elements, outerOf } from './hypothesis';
import { givens, textParts, type Problem, type TextPart } from './proof';
import { parse } from './statement';
import { connected, triangles } from './trace';

/**
 * 点を指で動かして、条件に合う図にする練習の計算。
 * 図は連立方程式とみなす。動かした点を指の位置に置いてから、守る条件が全部なりたつところまで、図を少しずつ直す
 */
type Points = Record<string, XY>;

/** 図で合わせる、1つの条件。「垂線BD、CE」のようにまとめて書いてあるものは、1つずつに分ける */
export interface Condition {
  st: string;
  name: string;
  /** 問題文で書いてあるところ */
  part: TextPart;
  /** どういう意味か */
  means: string;
}

const other = (angle: string, v: string) => angle.replace(v, '');

export function conditions(p: Problem): Condition[] {
  return textParts(p).filter((t) => t.sts).flatMap((part): Condition[] => {
    const st = part.sts![0];
    const s = parse(st);
    switch (s.kind) {
      case 'seg': return [{ st, part, name: st, means: `${s.a}と${s.b}を、同じ長さにします。` }];
      case 'len': return [{ st, part, name: st, means: `${s.a}の長さを、${s.value}cmにします。` }];
      case 'deg': return [{ st, part, name: st, means: `${s.a[1]}のところの角を、${s.value}°にします。` }];
      case 'para': return [{ st, part, name: st, means: `${s.a}と${s.b}を、同じ向きにします。のばしても交わりません。` }];
      case 'mid': return [{ st, part, name: `${s.point}は${s.seg}の中点`, means: `${s.point}を、${s.seg}のちょうど真ん中に置きます。` }];
      case 'bis': return [{ st, part, name: `${s.ray}は∠${s.angle}の二等分線`, means: `${s.ray}が、∠${s.angle}を同じ大きさの2つに分けるようにします。` }];
      case 'equi': return [{ st, part, name: `△${s.tri}は正三角形`, means: `△${s.tri}の3つの辺を、全部同じ長さにします。` }];
      case 'ang': return [s.a, s.b].map((a) => {
        // 直角の頂点をのせている線と、そこに引いた垂線に分ける
        const [on, from] = [a[0], a[2]].map((c) => lineThrough(p.figure, a[1], c)).sort((x, y) => y.length - x.length);
        const base = on[0] + on.at(-1);
        const foot = [...from].sort((x, y) => Number(x === a[1]) - Number(y === a[1])).join('');
        return { st: `∠${a}=∠${a}=90°`, part, name: `${foot}⊥${base}`, means: `${foot}と${base}が、直角に交わるようにします。` };
      });
      default: return [];
    }
  });
}

const minus = (p: XY, q: XY): XY => [p[0] - q[0], p[1] - q[1]];
const far = (p: XY, q: XY) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const size = (at: Points, [a, b]: string) => far(at[a], at[b]);
const cross = (u: XY, v: XY) => (u[0] * v[1] - u[1] * v[0]) / (Math.hypot(...u) * Math.hypot(...v) || 1);
/** 角のずれを、長さのずれと同じくらいの重さで比べるための倍率 */
const TURN = 100;

/** 1cm を図の中のどれだけの長さにするか */
export function scale(p: Problem): number {
  const s = givens(p).map(parse).find((x) => x.kind === 'len');
  return s ? size(p.figure.points, s.a) / s.value : 25;
}

const halves = (ray: string, angle: string) => [angle[0], angle[2]].map((c) => c + angle[1] + other(ray, angle[1]));

/** 条件からのずれ。全部 0 なら、なりたっている */
function gaps(p: Problem, at: Points, st: string): number[] {
  const s = parse(st);
  const deg = (a: string) => (degrees({ ...p.figure, points: at }, a) * Math.PI) / 180;
  switch (s.kind) {
    case 'seg': return [size(at, s.a) - size(at, s.b)];
    case 'len': return [size(at, s.a) - s.value * scale(p)];
    case 'deg': return [(deg(s.a) - (s.value * Math.PI) / 180) * TURN];
    case 'ang': return s.right ? [s.a, s.b].map((a) => (deg(a) - Math.PI / 2) * TURN) : [(deg(s.a) - deg(s.b)) * TURN];
    case 'para': return [cross(minus(at[s.a[1]], at[s.a[0]]), minus(at[s.b[1]], at[s.b[0]])) * TURN];
    case 'mid': { const [a, b] = [at[s.seg[0]], at[s.seg[1]]]; return [0, 1].map((i) => at[s.point][i] - (a[i] + b[i]) / 2); }
    case 'bis': { const [a, b] = halves(s.ray, s.angle); return [(deg(a) - deg(b)) * TURN]; }
    case 'equi': { const [a, b, c] = s.tri; return [size(at, a + b) - size(at, b + c), size(at, b + c) - size(at, c + a)]; }
    case 'cong': return [];
  }
}

/** 一直線に並ぶ点のずれ */
const lineGaps = (p: Problem, at: Points) => (p.figure.lines ?? []).flatMap((l) => {
  const [a, b] = [at[l[0]], at[l.at(-1)!]];
  return [...l.slice(1, -1)].map((c) => cross(minus(b, a), minus(at[c], a)) * far(at[c], a));
});

export const holds = (p: Problem, at: Points, st: string, error = 0.5) => gaps(p, at, st).every((g) => Math.abs(g) < error);

/** 連立一次方程式を解く（掃き出し法） */
function linear(m: number[][], r: number[]): number[] {
  const a = m.map((row, i) => [...row, r[i]]);
  for (let i = 0; i < a.length; i++) {
    const top = a.reduce((best, row, j) => (j >= i && Math.abs(row[i]) > Math.abs(a[best][i]) ? j : best), i);
    [a[i], a[top]] = [a[top], a[i]];
    for (let j = 0; j < a.length; j++) {
      if (j === i || !a[i][i]) continue;
      const k = a[j][i] / a[i][i];
      a[j] = a[j].map((v, x) => v - k * a[i][x]);
    }
  }
  return a.map((row, i) => (row[i] ? row.at(-1)! / row[i] : 0));
}

/** 条件が全部なりたつ、いちばん近い図。ease は点の動きやすさ。見つからなければ null */
function settle(p: Problem, from: Points, sts: string[], ease: (c: string) => number): Points | null {
  const names = Object.keys(from);
  const all = (at: Points) => [...lineGaps(p, at), ...sts.flatMap((st) => gaps(p, at, st))];
  let at = from;
  for (let n = 0; n < 25; n++) {
    const r = all(at);
    if (r.every((g) => Math.abs(g) < 0.01)) return at;
    const H = 1e-4;
    // 点を少しずらしたときの、ずれの変わり方
    const slopes = names.flatMap((c) => [0, 1].map((i) => {
      const moved = { ...at, [c]: at[c].map((v, k) => (k === i ? v + H : v)) as XY };
      return all(moved).map((g, k) => (g - r[k]) / H);
    }));
    const w = names.flatMap((c) => [ease(c), ease(c)]);
    const y = linear(r.map((_, i) => r.map((_, j) => slopes.reduce((t, s, k) => t + w[k] * s[i] * s[j], i === j ? 1e-7 : 0))), r);
    const step = slopes.map((s, k) => -w[k] * s.reduce((t, v, i) => t + v * y[i], 0));
    const cap = Math.min(1, 40 / Math.max(...step.map(Math.abs), 1e-9));
    at = Object.fromEntries(names.map((c, i) => [c, [at[c][0] + step[2 * i] * cap, at[c][1] + step[2 * i + 1] * cap] as XY]));
  }
  return null;
}

export interface Area { x: [number, number]; y: [number, number] }
/** 点を動かせる範囲 */
export function areaOf(frame: Figure[]): Area {
  const [x, y] = [0, 1].map((i) => frame.flatMap((f) => Object.values(f.points).map((q) => q[i])));
  const [left, right, top, bottom] = [Math.min(...x) - 25, Math.max(...x) + 25, Math.min(...y) - 25, Math.max(...y) + 25];
  // 横に長い図でも、上下に動かせるようにする
  const more = Math.max(0, (right - left) * 0.62 - (bottom - top)) / 2;
  return { x: [left, right], y: [top - more, bottom + more] };
}

const clamp = ([x, y]: XY, area: Area): XY => [Math.min(Math.max(x, area.x[0]), area.x[1]), Math.min(Math.max(y, area.y[0]), area.y[1])];

/** 図がつぶれたり、裏返ったり、点の順が入れかわったりしていないか */
function isSound(p: Problem, at: Points, area: Area, room = 16, thin = 0.12): boolean {
  const names = Object.keys(at);
  const inside = names.every((c) => [area.x, area.y].every(([lo, hi], i) => at[c][i] >= lo - 1 && at[c][i] <= hi + 1));
  const apart = names.every((a, i) => names.slice(i + 1).every((b) => far(at[a], at[b]) > room));
  const inOrder = (p.figure.lines ?? []).every((l) => [...l.slice(1, -1)].every((c, i) => {
    const [a, b] = [at[l[i]], at[l[i + 2]]];
    return (at[c][0] - a[0]) * (b[0] - at[c][0]) + (at[c][1] - a[1]) * (b[1] - at[c][1]) > 0;
  }));
  const bend = (q: Points, [a, b, c]: string) => cross(minus(q[b], q[a]), minus(q[c], q[a]));
  return inside && apart && inOrder && triangles(p.figure).every((t) => bend(at, t) * Math.sign(bend(p.figure.points, t)) > thin);
}

/** 条件に、あと少しで合うところまで来たら、ぴったり合わせる */
const SNAP = 8;

/** 点 c を指の位置まで動かした図。守る条件（held）はなりたったまま、近くに来た条件（open）には吸いつける */
export function drag(p: Problem, at: Points, c: string, to: XY, held: string[], open: string[], area: Area): { points: Points; met: string[] } {
  const on = (p.figure.lines ?? []).filter((l) => l.slice(1, -1).includes(c));
  let goal = clamp(to, area);
  // 線の上の点は、線にそって動かす
  if (on.length === 1) {
    const [a, b] = [at[on[0][0]], at[on[0].at(-1)!]];
    const u = minus(b, a);
    const k = ((goal[0] - a[0]) * u[0] + (goal[1] - a[1]) * u[1]) / (u[0] ** 2 + u[1] ** 2);
    goal = [a[0] + u[0] * k, a[1] + u[1] * k];
  }
  let points = at;
  for (const t of [1, 0.5, 0.2]) {
    const start = { ...at, [c]: [0, 1].map((i) => at[c][i] + (goal[i] - at[c][i]) * t) as XY };
    const next = settle(p, start, held, (x) => (x === c ? 0.02 : 1));
    if (next && isSound(p, next, area)) { points = next; break; }
  }
  const met: string[] = [];
  for (const st of open) {
    const next = settle(p, points, [...held, ...met, st], () => 1);
    if (next && isSound(p, next, area) && Object.keys(next).every((x) => far(next[x], points[x]) < SNAP)) {
      points = next;
      met.push(st);
    }
  }
  return { points, met };
}

/** 指で少しずつ動かしたときの、最後の図 */
function swipe(p: Problem, at: Points, c: string, to: XY, held: string[], open: string[], area: Area, steps = 8) {
  const from = at[c];
  let now = { points: at, met: [] as string[] };
  for (let k = 1; k <= steps; k++) now = drag(p, now.points, c, [0, 1].map((i) => from[i] + ((to[i] - from[i]) * k) / steps) as XY, held, open, area);
  return now;
}

/** はじめの図。どの条件にも、はっきり合っていないものにする */
export function begin(p: Problem, area: Area): Points {
  const base = p.loose?.(() => false) ?? p.figure.points;
  const sts = conditions(p).map((c) => c.st);
  // 問題ごとに、いつも同じ図になる乱数
  let seed = [...p.id].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) % 233280;
  const random = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280 - 0.5; };
  /** いちばん合いそうな条件に合わせるまでの遠さ */
  const gap = (at: Points) => Math.min(...sts.map((st) => {
    const next = settle(p, at, [st], () => 1);
    return next ? Math.max(...Object.keys(at).map((c) => far(next[c], at[c]))) : 0;
  }));
  let best = { at: base, gap: gap(base) };
  for (let n = 0; n < 200 && best.gap < SNAP * 2.5; n++) {
    const moved = Object.fromEntries(Object.entries(base).map(([c, [x, y]]) => [c, clamp([x + random() * 90, y + random() * 90], area)]));
    const at = settle(p, moved, [], () => 1);
    if (!at || !isSound(p, at, area, 42, 0.35)) continue;
    const g = gap(at);
    if (g > best.gap) best = { at, gap: g };
  }
  return best.at;
}

/** ヒントで見せる、動かす点とその行き先。1つの点を1回動かすだけで合うところを、近いほうから探す */
export function whereTo(p: Problem, at: Points, st: string, held: string[], area: Area): { point: string; to: XY } | null {
  const names = Object.keys(at);
  const plans = [1e-4, 0.02, 1].flatMap((rest) => names.flatMap((c) => {
    const next = settle(p, at, [...held, st], (x) => (x === c ? 1 : rest));
    return next && far(next[c], at[c]) > 1 ? [{ point: c, to: next[c], cost: far(next[c], at[c]) }] : [];
  })).sort((a, b) => a.cost - b.cost);
  const wander = [40, 100].flatMap((r) => names.flatMap((c) => Array.from({ length: 8 }, (_, i) => (
    { point: c, to: [at[c][0] + r * Math.cos((i * Math.PI) / 4), at[c][1] + r * Math.sin((i * Math.PI) / 4)] as XY, cost: r }))));
  const direct = plans.find((x) => swipe(p, at, x.point, x.to, held, [st], area).met.length);
  if (direct) return direct;
  // 1回では合わないときは、枠の中で合わせられるところまで、いちばん近づく動かし方にする
  const left = (now: Points) => {
    const next = settle(p, now, [...held, st], () => 1);
    if (!next) return Infinity;
    const out = Math.max(...Object.values(next).map((q) => far(q, clamp(q, area))));
    return Math.max(...names.map((c) => far(next[c], now[c]))) + out * 3;
  };
  const best = wander.map((x) => ({ ...x, left: left(swipe(p, at, x.point, x.to, held, [], area, 3).points) })).sort((a, b) => a.left - b.left)[0];
  return best.left < left(at) - 1 ? best : null;
}

/** 条件に出てくる長さや角の、いまの大きさ */
export function measure(p: Problem, at: Points, st: string): string {
  const fig = { ...p.figure, points: at };
  const cm = (s: string) => `${s} ${(size(at, s) / scale(p)).toFixed(1)}cm`;
  const deg = (a: string) => `∠${a} ${Math.round(degrees(fig, a))}°`;
  const s = parse(st);
  switch (s.kind) {
    case 'seg': return [s.a, s.b].map(cm).join('、');
    case 'len': return cm(s.a);
    case 'deg': return deg(s.a);
    case 'ang': return [...new Set([s.a, s.b])].map(deg).join('、');
    case 'mid': return [...s.seg].map((c) => cm(c + s.point)).join('、');
    case 'bis': return halves(s.ray, s.angle).map(deg).join('、');
    case 'equi': return [s.tri[0] + s.tri[1], s.tri[1] + s.tri[2], s.tri[2] + s.tri[0]].map(cm).join('、');
    case 'para': {
      const tilt = Math.asin(Math.min(1, Math.abs(gaps(p, at, st)[0]) / TURN));
      return `向きのちがい ${Math.round((tilt * 180) / Math.PI)}°`;
    }
    case 'cong': return '';
  }
}

/** 条件に合わせたまま、図をいろいろに動かしたもの */
function variations(p: Problem, area: Area): Points[] {
  const held = conditions(p).map((c) => c.st);
  const names = Object.keys(p.figure.points);
  let at = p.figure.points;
  return names.flatMap((c, i) => [[-34, 22], [27, -31]].map(([x, y], k) => {
    const turn = (i + k) % 2 ? -1 : 1;
    at = drag(p, at, c, [at[c][0] + x * turn, at[c][1] + y], held, [], area).points;
    return at;
  }));
}

/** 条件に書いていないのに、いつもなりたつこと（answer）と、そう見えることがあっても、いつもではないこと */
export function always(p: Problem, area: Area): { answer: string; choices: string[] } {
  const outer = outerOf(p);
  const same = (a: string) => (b: string) => statementKey(p.figure, a) === statementKey(p.figure, b);
  const all = elements(p, outer.st);
  const goal = p.solution.st;
  const known = [...outer.kids.map((k) => k.st), ...givens(p)];
  const answer = goal !== outer.st ? goal : all.find((st) => !known.some(same(st)) && st.split('=')[0] !== st.split('=')[1])!;
  const looks = variations(p, area);
  const sign = parse(answer).kind === 'ang' ? '∠' : '';
  const pairs = all.filter((st) => st.startsWith('∠') === !!sign).map((st) => st.replaceAll('∠', '').replace('=90°', '').split('='));
  const wrong = pairs.flatMap(([a], i) => pairs.flatMap(([, b], j) => (i === j ? [] : [`${sign}${a}=${sign}${b}`])))
    .filter((st) => !looks.every((at) => holds(p, at, st, 2)))
    .filter((st) => !sign ? st.split('=').every(([a, b]) => connected(p.figure, a, b)) : true)
    // 正しいものと同じ辺や角が出てくるものを先にする
    .sort((x, y) => Number(answer.split(/[=∥]/).some((a) => y.includes(a))) - Number(answer.split(/[=∥]/).some((a) => x.includes(a))))
    .slice(0, 2);
  // 位置で答えがわからないよう、問題ごとに並びをかえる
  const place = [...p.id].reduce((n, c) => n + c.charCodeAt(0), 0) % (wrong.length + 1);
  return { answer, choices: wrong.toSpliced(place, 0, answer) };
}

/** 中点や二等分線も、等しい印で図にかく */
export function markedAs(st: string): string {
  const s = parse(st);
  if (s.kind === 'mid') return [...s.seg].map((c) => c + s.point).join('=');
  if (s.kind === 'bis') return halves(s.ray, s.angle).map((a) => `∠${a}`).join('=');
  return st;
}
