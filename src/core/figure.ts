import { parse } from './statement';

export type XY = [number, number];

export interface Figure {
  points: Record<string, XY>;
  /** 描画する線分 */
  segments: string[];
  /** 3点以上が並ぶ直線（並び順）。∠ABD と ∠ABC が同じ角かどうかなどの判定に使う */
  lines?: string[];
  /** 点の名前を置く向き。省略時は図の中心から外向き */
  labelDir?: Record<string, XY>;
}

const sorted = (s: string) => [...s].sort().join('');

export const segKey = sorted;

/** p と q を通る直線上の点（並び順） */
export function lineThrough(fig: Figure, p: string, q: string): string {
  return fig.lines?.find((l) => l.includes(p) && l.includes(q)) ?? p + q;
}

/** 頂点 v から p へ向かう半直線の代表点 */
export function ray(fig: Figure, v: string, p: string): string {
  const l = lineThrough(fig, v, p);
  const iv = l.indexOf(v);
  const forward = l.indexOf(p) > iv;
  return sorted(forward ? l.slice(iv + 1) : l.slice(0, iv))[0];
}

/** v が p と q の間にあり、一直線に並んでいるか */
export function between(fig: Figure, p: string, v: string, q: string): boolean {
  const l = lineThrough(fig, p, q);
  const [a, b, c] = [l.indexOf(p), l.indexOf(v), l.indexOf(q)];
  return b >= 0 && (a - b) * (c - b) < 0;
}

export function angKey(fig: Figure, [p, v, q]: string): string {
  return v + sorted(ray(fig, v, p) + ray(fig, v, q));
}

/** 直線 pq のどちら側に x があるか */
export function side(fig: Figure, p: string, q: string, x: string): number {
  const [P, Q, X] = [fig.points[p], fig.points[q], fig.points[x]];
  return Math.sign((Q[0] - P[0]) * (X[1] - P[1]) - (Q[1] - P[1]) * (X[0] - P[0]));
}

export function degrees(fig: Figure, [p, v, q]: string): number {
  const [P, V, Q] = [fig.points[p], fig.points[v], fig.points[q]];
  const d = Math.atan2(P[1] - V[1], P[0] - V[0]) - Math.atan2(Q[1] - V[1], Q[0] - V[0]);
  const a = Math.abs((d * 180) / Math.PI) % 360;
  return a > 180 ? 360 - a : a;
}

const pair = (x: string, y: string) => [x, y].sort().join('=');

/** 書き方のちがい（AB と BA、対応順の入れかえなど）を吸収したキー */
export function statementKey(fig: Figure, text: string): string {
  const s = parse(text);
  switch (s.kind) {
    case 'seg': return `seg ${pair(segKey(s.a), segKey(s.b))}`;
    case 'ang': return `ang ${pair(angKey(fig, s.a), angKey(fig, s.b))}`;
    case 'para': return `para ${pair(sorted(lineThrough(fig, s.a[0], s.a[1])), sorted(lineThrough(fig, s.b[0], s.b[1])))}`;
    case 'cong': {
      const zip = (x: string, y: string) => [...x].map((c, i) => c + y[i]).sort().join(',');
      return `cong ${[zip(s.a, s.b), zip(s.b, s.a)].sort()[0]}`;
    }
    case 'len': return `len ${segKey(s.a)} ${s.value}`;
    case 'deg': return `deg ${angKey(fig, s.a)} ${s.value}`;
    default: return text;
  }
}
