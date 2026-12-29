import { angKey, between, lineThrough, segKey, type Figure } from './figure';

/** 図の中の形：辺は2点、角と三角形は3点 */
export type Shape = 'seg' | 'ang' | 'tri';

/** 図の2点が、かかれている線で結ばれているか */
export function connected(fig: Figure, p: string, q: string): boolean {
  return fig.segments.some((s) => {
    const l = lineThrough(fig, s[0], s[1]);
    const [i, j] = [l.indexOf(s[0]), l.indexOf(s[1])].sort((a, b) => a - b);
    const on = l.slice(i, j + 1);
    return on.includes(p) && on.includes(q);
  });
}

/** その辺、角、三角形が、図にかいてあるか */
export const isDrawn = (fig: Figure, shape: Shape, item: string) => [...item].every((c) => c in fig.points) && whyNotShape(fig, shape, item) === null;

/** なぞっている形に点を足す。直線の途中で通りすぎた点は、先の点に置きかえる */
export function extend(fig: Figure, item: string, c: string, max = 3): string {
  if (item.includes(c)) return item;
  if (item.length >= 2 && between(fig, item.at(-2)!, item.at(-1)!, c)) return item.slice(0, -1) + c;
  return item.length < max ? item + c : item;
}

/** その形として使えない理由。使えるときは null */
export function whyNotShape(fig: Figure, shape: Shape, item: string, first?: string): string | null {
  const [a, b, c] = item;
  const what = { seg: '辺', ang: '角', tri: '三角形' }[shape];
  if (c && lineThrough(fig, a, b).includes(c)) return `${a}、${b}、${c}は一直線に並んでいるので、${what}になりません。`;
  const sides = { seg: [[a, b]], ang: [[a, b], [b, c]], tri: [[a, b], [b, c], [c, a]] }[shape];
  const gap = sides.find(([p, q]) => !connected(fig, p, q));
  if (gap) return `${gap[0]}と${gap[1]}を結ぶ線が図にありません。`;
  if (!first) return null;
  const same = shape === 'ang' ? angKey(fig, first) === angKey(fig, item) : segKey(first) === segKey(item);
  return same ? `1つ目と同じ${what}です。もう1つの${what}をなぞりましょう。` : null;
}

/** 図の中にある三角形 */
export function triangles(fig: Figure): string[] {
  const c = Object.keys(fig.points);
  return c.flatMap((a, i) => c.slice(i + 1).flatMap((b, j) => c.slice(i + j + 2).map((d) => a + b + d)))
    .filter((t) => whyNotShape(fig, 'tri', t) === null);
}

/** その辺または角をもつ三角形の数 */
export function trianglesWith(fig: Figure, shape: 'seg' | 'ang', item: string): number {
  return triangles(fig).filter(([a, b, c]) => (shape === 'seg'
    ? [a + b, b + c, c + a].some((s) => segKey(s) === segKey(item))
    : [a + b + c, b + c + a, c + a + b].some((s) => angKey(fig, s) === angKey(fig, item)))).length;
}
