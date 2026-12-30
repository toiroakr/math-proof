import { side, statementKey, type Figure, type XY } from '../core/figure';
import { parse } from '../core/statement';
import { connected } from '../core/trace';

export interface Shape { d: string; cls: string; color: string }
export interface Text { x: number; y: number; t: string; color: string }

const CHALK = ['yellow', 'pink', 'blue', 'lime', 'orange'];
/** 点から外側に出る印や数値のための余白と、点の名前のための余白 */
const PAD = 24;
const NAME_PAD = 13;

/** 図と印を、SVG に描く形に直す。free は点を自由に動かせる図で、点の名前を、線のないほうに置く。frame は枠に収める図で、図が途中で変わっても枠と点の名前の向きを変えないために使う */
export function drawing(figure: Figure, frame: Figure[] = [figure], free = false) {
  const at = (c: string) => figure.points[c];
  const [xs, ys] = [0, 1].map((i) => frame.flatMap((f) => Object.values(f.points).map((p) => p[i])));
  const [cx, cy] = [0, 1].map((i) => Object.values(frame[0].points).map((p) => p[i]));
  const center: XY = [(Math.min(...cx) + Math.max(...cx)) / 2, (Math.min(...cy) + Math.max(...cy)) / 2];

  const unit = ([x, y]: XY): XY => { const d = Math.hypot(x, y) || 1; return [x / d, y / d]; };
  const dir = (a: string, b: string) => unit([at(b)[0] - at(a)[0], at(b)[1] - at(a)[1]]);
  const mid = (s: string): XY => [(at(s[0])[0] + at(s[1])[0]) / 2, (at(s[0])[1] + at(s[1])[1]) / 2];

  const namesOf = (points: Figure['points']) => Object.entries(points).map(([c, p]) => {
    const d = unit(figure.labelDir?.[c] ?? [p[0] - center[0], p[1] - center[1]]);
    return { c, x: p[0] + d[0] * 17, y: p[1] + d[1] * 17 };
  });
  const names = free ? Object.entries(figure.points).map(([c, p]) => {
    const turns = Object.keys(figure.points).filter((x) => x !== c && connected(figure, c, x))
      .map((x) => Math.atan2(at(x)[1] - p[1], at(x)[0] - p[0])).sort((a, b) => a - b);
    // いちばん広く空いている向き
    const gaps = turns.map((t, i) => ({ t, gap: (turns[i + 1] ?? turns[0] + 2 * Math.PI) - t }));
    const { t, gap } = gaps.sort((a, b) => b.gap - a.gap)[0] ?? { t: 0, gap: 0 };
    return { c, x: p[0] + Math.cos(t + gap / 2) * 21, y: p[1] + Math.sin(t + gap / 2) * 21 };
  }) : namesOf(figure.points);
  const edge = frame.flatMap((f) => namesOf(f.points));

  // 余白は、点の名前と印がちょうど入る大きさにする
  const pad = free ? 32 : PAD;
  const lo = (ps: number[], ns: number[]) => Math.min(...ps.map((v) => v - pad), ...ns.map((v) => v - NAME_PAD));
  const hi = (ps: number[], ns: number[]) => Math.max(...ps.map((v) => v + pad), ...ns.map((v) => v + NAME_PAD));
  const [nx, ny] = [edge.map((n) => n.x), edge.map((n) => n.y)];
  const [x0, y0] = [lo(xs, nx), lo(ys, ny)];
  const box = { x: x0, y: y0, w: hi(xs, nx) - x0, h: hi(ys, ny) - y0 };

  /** 辺の等しさ：同じ本数の短い線 */
  function ticks(s: string, n: number): string {
    const [m, u] = [mid(s), dir(s[0], s[1])];
    // 交点と重ならないよう、中央から少しずらす
    const hidden = Object.values(figure.points).some((p) => Math.hypot(p[0] - m[0], p[1] - m[1]) < 12);
    return Array.from({ length: n }, (_, i) => {
      const o = (i - (n - 1) / 2) * 5 + (hidden ? 26 : 0);
      const [x, y] = [m[0] + u[0] * o, m[1] + u[1] * o];
      return `M${x - u[1] * 7} ${y + u[0] * 7}L${x + u[1] * 7} ${y - u[0] * 7}`;
    }).join('');
  }

  function arc([p, v, q]: string, n: number, right: boolean, base = 20): string {
    const [V, a, b] = [at(v), dir(v, p), dir(v, q)];
    if (right) {
      const r = 12;
      return `M${V[0] + a[0] * r} ${V[1] + a[1] * r}L${V[0] + (a[0] + b[0]) * r} ${V[1] + (a[1] + b[1]) * r}L${V[0] + b[0] * r} ${V[1] + b[1] * r}`;
    }
    const sweep = a[0] * b[1] - a[1] * b[0] > 0 ? 1 : 0;
    return Array.from({ length: n }, (_, i) => {
      const r = base + i * 4;
      return `M${V[0] + a[0] * r} ${V[1] + a[1] * r}A${r} ${r} 0 0 ${sweep} ${V[0] + b[0] * r} ${V[1] + b[1] * r}`;
    }).join('');
  }

  function arrow(s: string): string {
    // 平行の印は、向きをそろえて中央より手前に置く
    const [p, q] = at(s[0])[0] <= at(s[1])[0] ? [s[0], s[1]] : [s[1], s[0]];
    const [u, m] = [dir(p, q), mid(s)];
    const [x, y] = [m[0] - u[0] * 26, m[1] - u[1] * 26];
    return `M${x - u[0] * 8 - u[1] * 6} ${y - u[1] * 8 + u[0] * 6}L${x} ${y}L${x - u[0] * 8 + u[1] * 6} ${y - u[1] * 8 - u[0] * 6}`;
  }

  const line = (s: string) => `M${at(s[0])}L${at(s[1])}`;
  const area = (t: string) => `M${[...t].map((c) => at(c).join(' ')).join('L')}Z`;

  /** 出てくる点が、すべて図にあるか */
  const visible = (st: string) => (st.match(/[A-Z]/g) ?? []).every((c) => c in figure.points);

  function draw(marks: string[], printed: string[]) {
    const read = new Set(marks.map((m) => statementKey(figure, m)));
    const shapes: Shape[] = [];
    const texts: Text[] = [];
    const count = { seg: 0, ang: 0 };
    const seen = new Set<string>();
    let hue = 0;
    for (const m of [...printed, ...marks].filter(visible)) {
      const key = statementKey(figure, m);
      if (seen.has(key)) continue;
      seen.add(key);
      const s = parse(m);
      const color = read.has(key) ? CHALK[hue % CHALK.length] : 'white';
      if (s.kind === 'cong') continue;
      if (s.kind === 'seg') {
        const n = (count.seg++ % 3) + 1;
        for (const x of new Set([s.a, s.b].map((v) => [...v].sort().join('')))) shapes.push({ d: ticks(x, n), cls: 'mark', color });
        hue++;
      } else if (s.kind === 'ang') {
        const n = s.right ? 1 : (count.ang++ % 3) + 1;
        for (const x of new Set([s.a, s.b])) shapes.push({ d: arc(x, n, s.right, 18 + count.ang * 4), cls: 'mark', color });
        hue++;
      } else if (s.kind === 'para') {
        shapes.push({ d: arrow(s.a) + arrow(s.b), cls: 'mark', color });
        hue++;
      } else if (s.kind === 'equi') {
        const n = (count.seg++ % 3) + 1;
        for (const x of [s.tri[0] + s.tri[1], s.tri[1] + s.tri[2], s.tri[2] + s.tri[0]]) shapes.push({ d: ticks(x, n), cls: 'mark', color });
        hue++;
      } else if (s.kind === 'len') {
        const [p, u] = [mid(s.a), dir(s.a[0], s.a[1])];
        // 数値は三角形の外側に置く。まだ1辺しかかいていなくても、できあがりの図で外側になるほうにする
        const whole = frame[0];
        const tri = Object.keys(whole.points).find((c) => !s.a.includes(c) && [...s.a].every((v) => connected(whole, c, v)));
        const out = tri && side(whole, s.a[0], s.a[1], tri) > 0 ? -1 : 1;
        texts.push({ x: p[0] - u[1] * 30 * out, y: p[1] + u[0] * 16 * out, t: `${s.value}cm`, color });
        hue++;
      } else if (s.kind === 'deg') {
        const v = at(s.a[1]);
        const [a, b] = [dir(s.a[1], s.a[0]), dir(s.a[1], s.a[2])];
        const u = unit([a[0] + b[0], a[1] + b[1]]);
        shapes.push({ d: arc(s.a, 1, false, 15), cls: 'mark', color });
        texts.push({ x: v[0] + u[0] * 47, y: v[1] + u[1] * 45, t: `${s.value}°`, color });
        hue++;
      }
    }
    return { shapes, texts };
  }

  /** いま注目していることがらを太いチョークでなぞる */
  function spotlight(focus: string | null): Shape[] {
    if (!focus || !visible(focus)) return [];
    const s = parse(focus);
    const one = (d: string, cls = 'spot'): Shape => ({ d, cls, color: 'yellow' });
    const two = (d: string, cls = 'spot'): Shape => ({ d, cls, color: 'pink' });
    switch (s.kind) {
      case 'cong': return [one(area(s.a), 'fill'), two(area(s.b), 'fill')];
      case 'seg': case 'para': return [one(line(s.a)), two(line(s.b))];
      case 'ang': return [one(wedge(s.a), 'fill'), two(wedge(s.b), 'fill')];
      case 'len': return [one(line(s.a))];
      case 'deg': return [one(wedge(s.a), 'fill')];
      case 'mid': return [one(line(s.seg[0] + s.point)), two(line(s.point + s.seg[1]))];
      case 'bis': { const e = s.ray.replace(s.angle[1], ''); return [one(wedge(s.angle[0] + s.angle[1] + e), 'fill'), two(wedge(s.angle[2] + s.angle[1] + e), 'fill')]; }
      case 'equi': return [one(area(s.tri), 'fill')];
    }
  }

  function wedge([p, v, q]: string, r = 36): string {
    const [V, a, b] = [at(v), dir(v, p), dir(v, q)];
    return `M${V}L${V[0] + a[0] * r} ${V[1] + a[1] * r}A${r} ${r} 0 0 ${a[0] * b[1] - a[1] * b[0] > 0 ? 1 : 0} ${V[0] + b[0] * r} ${V[1] + b[1] * r}Z`;
  }

  return { box, names, line, wedge, draw, spotlight };
}
