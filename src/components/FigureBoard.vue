<script setup lang="ts">
import { computed } from 'vue';
import { statementKey, type Figure, type XY } from '../core/figure';
import { parse } from '../core/statement';

const props = defineProps<{ figure: Figure; marks: string[]; focus?: string | null }>();

const CHALK = ['yellow', 'pink', 'blue', 'lime', 'orange'];
const PAD = 34;

const at = (c: string) => props.figure.points[c];
const xs = computed(() => Object.values(props.figure.points));
const box = computed(() => {
  const [x, y] = [0, 1].map((i) => xs.value.map((p) => p[i]));
  const [x0, y0] = [Math.min(...x) - PAD, Math.min(...y) - PAD];
  return { x: x0, y: y0, w: Math.max(...x) + PAD - x0, h: Math.max(...y) + PAD - y0 };
});
const center = computed<XY>(() => [box.value.x + box.value.w / 2, box.value.y + box.value.h / 2]);

const unit = ([x, y]: XY): XY => { const d = Math.hypot(x, y) || 1; return [x / d, y / d]; };
const dir = (a: string, b: string) => unit([at(b)[0] - at(a)[0], at(b)[1] - at(a)[1]]);
const mid = (s: string): XY => [(at(s[0])[0] + at(s[1])[0]) / 2, (at(s[0])[1] + at(s[1])[1]) / 2];

const names = computed(() => Object.entries(props.figure.points).map(([c, p]) => {
  const d = unit(props.figure.labelDir?.[c] ?? [p[0] - center.value[0], p[1] - center.value[1]]);
  return { c, x: p[0] + d[0] * 17, y: p[1] + d[1] * 17 };
}));

interface Shape { d: string; cls: string; color: string }
interface Text { x: number; y: number; t: string; color: string }

/** 辺の等しさ：同じ本数の短い線 */
function ticks(s: string, n: number): string {
  const [m, u] = [mid(s), dir(s[0], s[1])];
  // 交点と重ならないよう、中央から少しずらす
  const hidden = Object.values(props.figure.points).some((p) => Math.hypot(p[0] - m[0], p[1] - m[1]) < 12);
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

const drawn = computed(() => {
  const shapes: Shape[] = [];
  const texts: Text[] = [];
  const count = { seg: 0, ang: 0 };
  const seen = new Set<string>();
  let hue = 0;
  for (const m of props.marks) {
    const key = statementKey(props.figure, m);
    if (seen.has(key)) continue;
    seen.add(key);
    const s = parse(m);
    const color = CHALK[hue % CHALK.length];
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
    } else if (s.kind === 'len') {
      const [p, u] = [mid(s.a), dir(s.a[0], s.a[1])];
      const tri = [...Object.keys(props.figure.points)].filter((c) => props.figure.segments.some((g) => g.includes(c) && g.includes(s.a[0])) && props.figure.segments.some((g) => g.includes(c) && g.includes(s.a[1])) && !s.a.includes(c))[0];
      const out = tri && (at(tri)[0] - p[0]) * -u[1] + (at(tri)[1] - p[1]) * u[0] > 0 ? -1 : 1;
      texts.push({ x: p[0] - u[1] * 18 * out, y: p[1] + u[0] * 16 * out, t: `${s.value}cm`, color: 'white' });
    } else if (s.kind === 'deg') {
      const v = at(s.a[1]);
      const [a, b] = [dir(s.a[1], s.a[0]), dir(s.a[1], s.a[2])];
      const u = unit([a[0] + b[0], a[1] + b[1]]);
      shapes.push({ d: arc(s.a, 1, false, 15), cls: 'mark', color: 'white' });
      texts.push({ x: v[0] + u[0] * 47, y: v[1] + u[1] * 45, t: `${s.value}°`, color: 'white' });
    }
  }
  return { shapes, texts };
});

/** いま注目していることがらを太いチョークでなぞる */
const spot = computed<Shape[]>(() => {
  if (!props.focus) return [];
  const s = parse(props.focus);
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
});

function wedge([p, v, q]: string): string {
  const [V, a, b] = [at(v), dir(v, p), dir(v, q)];
  const r = 36;
  return `M${V}L${V[0] + a[0] * r} ${V[1] + a[1] * r}A${r} ${r} 0 0 ${a[0] * b[1] - a[1] * b[0] > 0 ? 1 : 0} ${V[0] + b[0] * r} ${V[1] + b[1] * r}Z`;
}
</script>

<template>
  <div class="blackboard">
    <svg :viewBox="`${box.x} ${box.y} ${box.w} ${box.h}`" role="img" :aria-label="`図形。点は${Object.keys(figure.points).join('、')}`">
      <path v-for="(s, i) in spot" :key="`f${i}`" :d="s.d" :class="[s.cls, s.color]" />
      <path v-for="s in figure.segments" :key="s" :d="line(s)" class="edge" />
      <path v-for="(s, i) in drawn.shapes" :key="i" :d="s.d" :class="[s.cls, s.color]" />
      <text v-for="(t, i) in drawn.texts" :key="`t${i}`" :x="t.x" :y="t.y" class="num">{{ t.t }}</text>
      <text v-for="n in names" :key="n.c" :x="n.x" :y="n.y">{{ n.c }}</text>
    </svg>
  </div>
</template>
