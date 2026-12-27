import { angKey, degrees, lineThrough, ray, segKey, type Figure, type XY } from './figure';
import { connected } from './trace';

export type Pickable = 'seg' | 'ang';

const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const pairs = <T>(xs: T[]) => xs.flatMap((a, i) => xs.slice(i + 1).map((b) => [a, b] as const));

export const pickKey = (fig: Figure, shape: Pickable, item: string) => (shape === 'seg' ? segKey(item) : angKey(fig, item));

/** 図の中にあるすべての辺、または角。角の名前には、頂点に近い点を使う */
function items(fig: Figure, shape: Pickable): string[] {
  const names = Object.keys(fig.points).sort();
  if (shape === 'seg') return pairs(names).filter(([a, b]) => connected(fig, a, b)).map(([a, b]) => a + b);
  return names.flatMap((v) => {
    const near = names.filter((p) => p !== v && connected(fig, v, p)).sort((a, b) => dist(fig.points[a], fig.points[v]) - dist(fig.points[b], fig.points[v]));
    const rays = near.filter((p, i) => near.findIndex((q) => ray(fig, v, q) === ray(fig, v, p)) === i).sort();
    return pairs(rays).filter(([a, b]) => !lineThrough(fig, a, b).includes(v)).map(([a, b]) => a + v + b);
  });
}

function toSegment(fig: Figure, [a, b]: string, [x, y]: XY): number {
  const [A, B] = [fig.points[a], fig.points[b]];
  const d: XY = [B[0] - A[0], B[1] - A[1]];
  const t = Math.max(0, Math.min(1, ((x - A[0]) * d[0] + (y - A[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2)));
  return dist([A[0] + d[0] * t, A[1] + d[1] * t], [x, y]);
}

/** 角の内側から、どれだけ外れているか（度）。0 なら内側 */
function outside(fig: Figure, [a, v, b]: string, at: XY): number {
  const f: Figure = { ...fig, points: { ...fig.points, '*': at } };
  const off = (degrees(f, `${a}${v}*`) + degrees(f, `*${v}${b}`) - degrees(f, a + v + b)) / 2;
  return off < 1 ? 0 : off;
}

/** タップしたところにある辺または角。重なっているときは、小さい順にすべて返す。px は画面の1ピクセルの長さ */
export function pickAt(fig: Figure, shape: Pickable, at: XY, px: number): string[] {
  const all = items(fig, shape);
  if (shape === 'seg') {
    const d = new Map(all.map((s) => [s, toSegment(fig, s, at)]));
    const best = Math.min(...d.values());
    if (best > 28 * px) return [];
    return all.filter((s) => d.get(s)! < best + 0.5)
      .sort((s, t) => dist(fig.points[s[0]], fig.points[s[1]]) - dist(fig.points[t[0]], fig.points[t[1]]));
  }
  const from = (s: string) => dist(fig.points[s[1]], at);
  const near = all.filter((s) => from(s) < 80 * px).sort((s, t) => from(s) - from(t));
  // 内側をタップした角を優先し、なければ、いちばん近い頂点でいちばん外れの少ない角にする
  const v = (near.find((s) => outside(fig, s, at) === 0) ?? near.filter((s) => from(s) < 30 * px)[0])?.[1];
  const here = near.filter((s) => s[1] === v);
  const best = Math.min(...here.map((s) => outside(fig, s, at)));
  return here.filter((s) => outside(fig, s, at) <= best).sort((s, t) => degrees(fig, s) - degrees(fig, t));
}

export interface Target { item: string; spot: XY }

/** ほかの辺や角をふくまない、いちばん小さいもの。タップできる場所として見せる */
export function targets(fig: Figure, shape: Pickable): Target[] {
  return items(fig, shape).map((item) => {
    const [a, b, c] = [...item].map((p) => fig.points[p]);
    if (shape === 'seg') return { item, spot: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as XY };
    const [da, dc] = [dist(a, b), dist(c, b)];
    const u: XY = [(a[0] - b[0]) / da + (c[0] - b[0]) / dc, (a[1] - b[1]) / da + (c[1] - b[1]) / dc];
    const l = Math.hypot(...u);
    return { item, spot: [b[0] + (u[0] / l) * 26, b[1] + (u[1] / l) * 26] as XY };
  }).filter(({ item }) => (shape === 'seg'
    ? !Object.keys(fig.points).some((p) => !item.includes(p) && lineThrough(fig, item[0], item[1]).includes(p) && toSegment(fig, item, fig.points[p]) < 0.5)
    : !Object.keys(fig.points).some((p) => !item.includes(p) && connected(fig, item[1], p)
      && ![item[0], item[2]].some((q) => ray(fig, item[1], q) === ray(fig, item[1], p)) && outside(fig, item, fig.points[p]) === 0)));
}

/** その辺や角を選ぶときに、タップするとよい場所 */
export const spotOf = (fig: Figure, shape: Pickable, item: string): XY | undefined =>
  targets(fig, shape).find((t) => pickAt(fig, shape, t.spot, 1).some((s) => pickKey(fig, shape, s) === pickKey(fig, shape, item)))?.spot;
