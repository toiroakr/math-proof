import { lineThrough, segKey, type Figure } from './figure';
import { pickKey, type Pickable } from './pick';
import { textParts, type Problem, type TextPart } from './proof';
import { joinLines, linesOf, shapeName } from './sketch';
import { label, parse } from './statement';
import { connected } from './trace';

/** 自分で図にかき入れる、1つの情報 */
export interface Card {
  part: TextPart;
  name: string;
  /** 必要な線 */
  lines: string[];
  /** 印や数値をかき入れるところ */
  spot?: { shape: Pickable; items: string[] };
}

function spotOf(st: string): Card['spot'] {
  const s = parse(st);
  switch (s.kind) {
    case 'seg': case 'para': return { shape: 'seg', items: [s.a, s.b] };
    case 'ang': return { shape: 'ang', items: [s.a, s.b] };
    case 'len': return { shape: 'seg', items: [s.a] };
    case 'deg': return { shape: 'ang', items: [s.a] };
    case 'mid': return { shape: 'seg', items: [...s.seg].map((c) => c + s.point) };
    case 'bis': { const e = s.ray.replace(s.angle[1], ''); return { shape: 'ang', items: [s.angle[0], s.angle[2]].map((c) => c + s.angle[1] + e) }; }
    default: return undefined;
  }
}

const unique = (lines: string[]) => lines.filter((l, i) => lines.findIndex((m) => segKey(m) === segKey(l)) === i);

/** 問題文の情報を、図にかき入れるカードにする。証明したいことは、ほかに出てこない線があるときだけ */
export function cards(p: Problem): Card[] {
  const all = textParts(p).filter((t) => t.sts || t.draws || t.goal).map((part): Card => {
    const [st] = part.sts ?? [];
    return {
      part,
      name: part.goal ? part.text : st && /^(mid|bis|equi)/.test(st) ? label(st) : st ? part.text : shapeName(part.text),
      lines: unique([...(part.draws ?? []).filter((d) => d.length === 2), ...(part.goal ? linesOf(p.solution.st) : (part.sts ?? []).flatMap(linesOf))]),
      spot: st ? spotOf(st) : undefined,
    };
  });
  const others = { ...p.figure, segments: all.filter((c) => !c.part.goal).flatMap((c) => c.lines) };
  return all.filter((c) => !c.part.goal || c.lines.some(([a, b]) => !connected(others, a, b)));
}

/** 途中の図。点は全部見せておき、線は自分でひいたものだけ */
export const drawnFigure = (p: Problem, known: string[], segments: string[]): Figure =>
  joinLines(p.figure, { ...p.figure, points: p.loose?.((st) => known.includes(st)) ?? p.figure.points, segments });

export const missingLines = (fig: Figure, card: Card) => card.lines.filter(([a, b]) => !connected(fig, a, b));

/** ひいた線が、その情報に出てくる線（またはその一部）か */
export function belongs(fig: Figure, card: Card, [a, b]: string): boolean {
  const need = card.lines.find((l) => segKey(l) === segKey(a + b));
  return !!need || card.lines.some((l) => {
    const on = lineThrough(fig, l[0], l[1]);
    if (on.length < 3 || !on.includes(a) || !on.includes(b)) return false;
    // 情報に出てくる線をつなげた範囲をこえて、のばさない
    const used = card.lines.filter((m) => on.includes(m[0]) && on.includes(m[1])).flatMap((m) => [...m].map((c) => on.indexOf(c)));
    return [a, b].every((c) => on.indexOf(c) >= Math.min(...used) && on.indexOf(c) <= Math.max(...used));
  });
}

export function isRightSpot(fig: Figure, card: Card, items: string[]): boolean {
  const { shape, items: want } = card.spot!;
  const keys = (xs: string[]) => xs.map((x) => pickKey(fig, shape, x)).sort().join();
  return keys(items) === keys(want);
}

/** 中点や二等分線も、等しい印で図にかく */
export const markedAs = (st: string): string => {
  const s = parse(st);
  if (s.kind !== 'mid' && s.kind !== 'bis') return st;
  const { items } = spotOf(st)!;
  return s.kind === 'mid' ? items.join('=') : items.map((i) => `∠${i}`).join('=');
};
