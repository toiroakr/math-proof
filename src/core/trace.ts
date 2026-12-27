import { between, lineThrough, type Figure } from './figure';

/** 図の2点が、かかれている線で結ばれているか */
export function connected(fig: Figure, p: string, q: string): boolean {
  return fig.segments.some((s) => {
    const l = lineThrough(fig, s[0], s[1]);
    const [i, j] = [l.indexOf(s[0]), l.indexOf(s[1])].sort((a, b) => a - b);
    const on = l.slice(i, j + 1);
    return on.includes(p) && on.includes(q);
  });
}

/** なぞっている三角形に点を足す。直線の途中で通りすぎた点は、先の点に置きかえる */
export function extend(fig: Figure, tri: string, c: string): string {
  if (tri.includes(c)) return tri;
  if (tri.length >= 2 && between(fig, tri.at(-2)!, tri.at(-1)!, c)) return tri.slice(0, -1) + c;
  return tri.length < 3 ? tri + c : tri;
}

/** 三角形として使えない理由。使えるときは null */
export function whyNotTriangle(fig: Figure, tri: string, first?: string): string | null {
  const [a, b, c] = tri;
  if (lineThrough(fig, a, b).includes(c)) return `${a}、${b}、${c}は一直線に並んでいるので、三角形になりません。`;
  const gap = [[a, b], [b, c], [c, a]].find(([p, q]) => !connected(fig, p, q));
  if (gap) return `${gap[0]}と${gap[1]}を結ぶ線が図にありません。`;
  if (first && [...first].every((x) => tri.includes(x))) return '1つ目と同じ三角形です。もう1つの三角形をなぞりましょう。';
  return null;
}
