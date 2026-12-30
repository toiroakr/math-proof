import { useEffect, useRef, useState } from 'react';
import type { Figure, XY } from '../core/figure';

const TIME = 600;

/** 図の点を、前の位置から新しい位置へなめらかに動かす。still なら、指についていくよう、すぐに動かす。新しく現れた線もわかるようにする */
export function useGlide(figure: Figure, still = false): { shown: Figure; isNew: (segment: string) => boolean } {
  const first = useRef(new Set(figure.segments));
  const now = useRef(figure.points);
  const [points, setPoints] = useState(figure.points);

  useEffect(() => {
    const from = now.current;
    const moved = Object.entries(figure.points).some(([c, p]) => from[c] && Math.hypot(p[0] - from[c][0], p[1] - from[c][1]) > 0.5);
    const show = (t: number) => {
      const s = t * t * (3 - 2 * t);
      now.current = Object.fromEntries(Object.entries(figure.points).map(([c, p]) => {
        const f = from[c] ?? p;
        return [c, [f[0] + (p[0] - f[0]) * s, f[1] + (p[1] - f[1]) * s] as XY];
      }));
      setPoints(now.current);
    };
    if (still || !moved || matchMedia('(prefers-reduced-motion: reduce)').matches) { show(1); return; }
    const began = performance.now();
    let tick = 0;
    const step = (at: number) => {
      const t = Math.min(1, Math.max(0, (at - began) / TIME));
      show(t);
      if (t < 1) tick = requestAnimationFrame(step);
    };
    tick = requestAnimationFrame(step);
    return () => cancelAnimationFrame(tick);
  }, [figure, still]);

  // 点が増えた直後の描画でも、まだ動かしていない点はそのまま新しい位置に置く
  const shown = { ...figure, points: Object.fromEntries(Object.keys(figure.points).map((c) => [c, points[c] ?? figure.points[c]])) };
  return { shown, isNew: (s) => !first.current.has(s) };
}
