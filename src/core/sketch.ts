import { lineThrough, type Figure } from './figure';
import { textParts, type Problem, type TextPart } from './proof';
import { parse } from './statement';
import { connected } from './trace';

/** 問題文から読み取ったこと */
export interface Reading {
  /** 「△ABCで」のように、図の形だけを決めるところのうち、タップしたもの */
  shapes: string[];
  given: string[];
  goal: boolean;
}

const sides = ([a, b, c]: string) => [a + b, b + c, c + a];
const rays = ([p, v, q]: string) => [v + p, v + q];

/** ことがらに出てくる線 */
export function linesOf(st: string): string[] {
  const s = parse(st);
  switch (s.kind) {
    case 'seg': case 'para': return [s.a, s.b];
    case 'ang': return [...rays(s.a), ...rays(s.b)];
    case 'cong': return [...sides(s.a), ...sides(s.b)];
    case 'len': return [s.a];
    case 'deg': return rays(s.a);
    case 'mid': return [...s.seg].map((p) => p + s.point);
    case 'bis': return [s.ray, ...rays(s.angle)];
    case 'equi': return sides(s.tri);
  }
}

/**
 * 問題文のその部分を読んだことになっているか。
 * 「△ABCで」のような形の説明は、タップしなくても、続けて書いてある条件をすべて読めば決まる。
 * あとに条件が続かないものは、すべての条件を読んだときに決まる
 */
export function isRead(p: Problem, r: Reading): (t: TextPart) => boolean {
  const parts = textParts(p);
  const known = (t: TextPart) => t.sts!.every((s) => r.given.includes(s));
  const settled = (t: TextPart) => {
    const after = parts.slice(parts.findIndex((x) => x.text === t.text) + 1);
    const end = after.findIndex((x) => x.draws && !x.sts);
    const conds = (end < 0 ? after : after.slice(0, end)).filter((x) => x.sts);
    return (conds.length ? conds : parts.filter((x) => x.sts)).every(known);
  };
  return (t) => (t.goal ? r.goal : t.sts ? known(t) : !!t.draws && (r.shapes.includes(t.text) || settled(t)));
}

/** 決まった図の形。タップしたものと、条件がそろって自動で決まったもの */
export const settledShapes = (p: Problem, r: Reading) => textParts(p).filter((t) => t.draws && !t.sts && isRead(p, r)(t)).map((t) => t.text);

/** 問題文の、まだ読んでいない条件 */
export const unread = (p: Problem, r: Reading) => textParts(p).filter((t) => t.sts && !isRead(p, r)(t));

/** BM と MC がかけたら BC もかけている、というように、つながった線を1本にまとめる。full はできあがりの図 */
export function joinLines(full: Figure, figure: Figure): Figure {
  const whole = full.segments.filter(([a, b]) => {
    if (!figure.points[a] || !figure.points[b]) return false;
    const l = lineThrough(figure, a, b);
    const on = l.slice(Math.min(l.indexOf(a), l.indexOf(b)), Math.max(l.indexOf(a), l.indexOf(b)) + 1);
    return [...on].every((c, i) => !i || connected(figure, on[i - 1], c));
  });
  const key = (s: string) => [...s].sort().join('');
  const inWhole = (s: string) => whole.some((w) => connected({ ...figure, segments: [w] }, s[0], s[1]));
  const segments = [...whole, ...figure.segments.filter((s) => !inWhole(s))];
  return { ...figure, segments: segments.filter((s, i) => segments.findIndex((t) => key(t) === key(s)) === i) };
}

/**
 * 問題文から読み取ったことだけでかいた図。
 * 読んでいない点や線は出さず、まだわからないこと（等しい、平行など）は、成り立たない形にしておく。
 * 図に条件が書いてある問題では、図も問題の一部なので、最初から全部かく
 */
export function sketch(p: Problem, r: Reading): Figure {
  if (p.figureGivens) return p.figure;
  const full = p.figure;
  const known = textParts(p).filter(isRead(p, r)).flatMap((t) => [...(t.draws ?? []), ...(t.sts ?? []).flatMap(linesOf)]);
  const seen = new Set(known.join(''));
  // 証明したいことは、まだわかっていないことなので、点の位置を決めない。両端の点がわかっている線だけを足す
  const drawn = [...known, ...(r.goal ? linesOf(p.solution.st).filter((l) => [...l].every((c) => seen.has(c))) : [])];
  const pose = p.loose?.((st) => r.given.includes(st)) ?? full.points;
  const figure: Figure = {
    ...full,
    points: Object.fromEntries(Object.keys(full.points).filter((c) => seen.has(c)).map((c) => [c, pose[c]])),
    segments: drawn.filter((d) => d.length === 2),
    lines: full.lines?.map((l) => [...l].filter((c) => seen.has(c)).join('')).filter((l) => l.length > 2),
  };
  return joinLines(full, figure);
}

/** 読み取り方しだいで現れる形のすべて。図の枠の大きさを、途中で変えないために使う */
export function poses(p: Problem): Figure[] {
  const { loose } = p;
  if (!loose) return [p.figure];
  const parts = textParts(p).flatMap((t) => (t.sts ? [t.sts] : []));
  return Array.from({ length: 2 ** parts.length }, (_, bits) => {
    const known = parts.flatMap((sts, i) => (bits & (1 << i) ? sts : []));
    return { ...p.figure, points: loose((st) => known.includes(st)) };
  }).reverse();
}

/** 「△ABCで」「線分ABとCDが点Oで交わり」のような文の途中の言い方を、それだけで読める形にする */
export const shapeName = (text: string) => text.replace(/[でのに]$/, '').replace(/交わり$/, '交わる').replace(/とり$/, 'とる').replace(/をE$/, 'がE');
