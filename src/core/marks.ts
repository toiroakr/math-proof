import { angKey, segKey, statementKey } from './figure';
import type { Problem } from './proof';
import { parse } from './statement';
import type { Shape } from './trace';

/** 図にかかれた印や数値の読み方 */
export interface Marker {
  id: 'seg' | 'ang' | 'right' | 'para' | 'len' | 'deg';
  name: string;
  shape: Exclude<Shape, 'tri'>;
  count: 1 | 2;
  ask: string;
  /** 図にその印がないとき */
  no: string;
}

export const MARKERS: Marker[] = [
  { id: 'seg', name: '等しい辺の印', shape: 'seg', count: 2, ask: '同じ印が付いた辺を、2つタップしましょう。', no: 'この2つの辺には、同じ印が付いていません。' },
  { id: 'ang', name: '等しい角の印', shape: 'ang', count: 2, ask: '同じ印が付いた角を、2つタップしましょう。', no: 'この2つの角には、同じ印が付いていません。' },
  { id: 'right', name: '直角の印', shape: 'ang', count: 2, ask: '直角の印が付いた角を、2つタップしましょう。', no: 'この2つの角の両方には、直角の印が付いていません。' },
  { id: 'para', name: '平行の印', shape: 'seg', count: 2, ask: '平行の印（矢印）が付いた辺を、2つタップしましょう。', no: 'この2つの辺には、平行の印が付いていません。' },
  { id: 'len', name: '辺の長さ', shape: 'seg', count: 1, ask: '長さが書いてある辺を、1つタップしましょう。', no: 'この辺には、長さが書いてありません。' },
  { id: 'deg', name: '角の大きさ', shape: 'ang', count: 1, ask: '大きさが書いてある角を、1つタップしましょう。', no: 'この角には、大きさが書いてありません。' },
];

export function markerOf(st: string): { marker: Marker; items: string[] } {
  const s = parse(st);
  const id = s.kind === 'ang' && s.right ? 'right' : s.kind;
  const marker = MARKERS.find((m) => m.id === id);
  if (!marker || !('a' in s)) throw new Error(`図の印にできません: ${st}`);
  return { marker, items: 'b' in s ? [s.a, s.b] : [s.a] };
}

/** タップしたところに、その印があるか。あれば条件を返す */
export function readMark(p: Problem, m: Marker, [a, b]: string[]): string | null {
  const fig = p.figure;
  return (p.figureGivens ?? []).find((st) => {
    if (markerOf(st).marker !== m) return false;
    const s = parse(st);
    if (s.kind === 'len') return segKey(s.a) === segKey(a);
    if (s.kind === 'deg') return angKey(fig, s.a) === angKey(fig, a);
    const made = m.id === 'para' ? `${a}∥${b}` : m.shape === 'seg' ? `${a}=${b}` : `∠${a}=∠${b}`;
    return statementKey(fig, made) === statementKey(fig, st);
  }) ?? null;
}
