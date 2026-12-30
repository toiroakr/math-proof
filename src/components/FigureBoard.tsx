import { useMemo, useRef, type MouseEvent, type PointerEvent } from 'react';
import type { Figure } from '../core/figure';
import { targets } from '../core/pick';
import { connected } from '../core/trace';
import { drawing } from './drawing';
import { useGlide } from './useGlide';
import type { BoardPick } from './usePick';

/** 図の点をなぞって三角形を作っているときの状態 */
export interface Trace {
  /** なぞっている形（1つまたは2つ） */
  draft: string[];
  /** ヒントで光らせる点 */
  next?: string;
  onPoint: (c: string) => void;
  onRelease: () => void;
}

interface Props {
  figure: Figure;
  /** 図の枠に収めておく形。省略すると、いまの図だけ */
  frame?: Figure[];
  /** 最初から図にかいてある条件。読み取るまでは白い印で見せる */
  printed?: string[];
  /** 印をつけることがら */
  marks?: string[];
  /** 太いチョークでなぞることがら */
  focus?: string | null;
  trace?: Trace | null;
  pick?: BoardPick | null;
}

export function FigureBoard({ figure, frame, printed = [], marks = [], focus = null, trace = null, pick = null }: Props) {
  const { shown, isNew } = useGlide(figure);
  const { box, names, line, wedge, draw, spotlight } = useMemo(() => drawing(shown, frame), [shown, frame]);
  const { shapes, texts } = draw(marks, printed);
  const spots = useMemo(() => (pick ? targets(figure, pick.shape) : []), [figure, pick?.shape]);
  /** 線の端でも交点でもなく、名前だけでは場所がわからない点 */
  const lonely = Object.keys(figure.points).filter((c) => !figure.segments.some((s) => s.includes(c))
    && figure.segments.filter((s) => connected({ ...figure, segments: [s] }, s[0], c)).length < 2);
  const svg = useRef<SVGSVGElement>(null);
  const tracing = useRef(false);

  /** 指の近くの点。なぞっている途中は、かすっただけの点を拾わないよう範囲をせまくする */
  const pointAt = (e: PointerEvent, reach: number) => {
    const m = svg.current!.getScreenCTM()!;
    const [c, d] = Object.entries(figure.points)
      .map(([k, [x, y]]) => [k, Math.hypot(m.a * x + m.e - e.clientX, m.d * y + m.f - e.clientY)] as const)
      .sort((a, b) => a[1] - b[1])[0] ?? ['', Infinity];
    return d <= reach ? c : null;
  };
  const touch = (e: PointerEvent, reach: number) => {
    const c = pointAt(e, reach);
    if (c) trace!.onPoint(c);
  };
  const tap = (e: MouseEvent) => {
    const m = svg.current!.getScreenCTM()!;
    pick!.onTap([(e.clientX - m.e) / m.a, (e.clientY - m.f) / m.d], 1 / m.a);
  };
  const shape = (item: string, r?: number) => (item.length === 2 ? line(item) : wedge(item, r));
  const handlers = pick ? { onClick: tap } : trace ? {
    onPointerDown: (e: PointerEvent) => { tracing.current = true; svg.current!.setPointerCapture(e.pointerId); touch(e, 30); },
    onPointerMove: (e: PointerEvent) => { if (tracing.current) touch(e, 15); },
    onPointerUp: () => { if (tracing.current) { tracing.current = false; trace.onRelease(); } },
    onPointerCancel: () => { tracing.current = false; },
  } : {};
  const colors = ['yellow', 'pink'];

  return (
    <div className="blackboard">
      <svg ref={svg} {...handlers} className={pick ? 'picking' : trace ? 'tracing' : undefined} viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} role={pick ? 'group' : 'img'} aria-label={names.length ? `図形。点は${Object.keys(figure.points).join('、')}` : 'まだ何もかいていない図'}>
        {spotlight(focus).map((s, i) => <path key={i} d={s.d} className={`${s.cls} ${s.color}`} />)}
        {figure.segments.map((s) => <path key={s} d={line(s)} className={isNew(s) ? 'edge new' : 'edge'} pathLength={isNew(s) ? 1 : undefined} />)}
        {!trace && lonely.map((c) => <circle key={c} cx={shown.points[c][0]} cy={shown.points[c][1]} r="4" className="point" />)}
        {pick && spots.map((t) => (
          <path
            key={t.item} d={shape(t.item, 30)} className={`target ${pick.shape}`}
            role="button" tabIndex={0} aria-label={(pick.shape === 'ang' ? '∠' : '') + t.item}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick.onTap(t.spot, 1); } }}
          />
        ))}
        {pick?.picks.map((t, i) => t && <path key={`p${i}`} d={shape(t, 46 - i * 8)} className={`${pick.shape === 'seg' ? 'path' : 'picked'} ${colors[i]}`} />)}
        {trace?.draft.map((t, i) => t && (
          <path key={`t${i}`} className={`path ${colors[i]}`} d={`M${[...t].map((c) => figure.points[c].join(' ')).join('L')}${t.length === 3 ? 'Z' : ''}`} />
        ))}
        {trace && Object.entries(figure.points).map(([c, [x, y]]) => {
          const i = trace.draft.findLastIndex((t) => t.includes(c));
          return <circle key={c} cx={x} cy={y} r={i < 0 ? 5 : 7} className={i < 0 ? 'dot' : `dot on ${colors[i]}`} />;
        })}
        {trace?.next && <circle cx={figure.points[trace.next][0]} cy={figure.points[trace.next][1]} r="13" className="ring" />}
        {pick?.ring && <circle cx={pick.ring[0]} cy={pick.ring[1]} r="16" className="ring" />}
        {shapes.map((s, i) => <path key={i} d={s.d} className={`${s.cls} ${s.color}`} />)}
        {texts.map((t, i) => <text key={i} x={t.x} y={t.y} className={`num ${t.color}`}>{t.t}</text>)}
        {names.map((n) => <text key={n.c} x={n.x} y={n.y}>{n.c}</text>)}
      </svg>
      {!names.length && <p className="blank">問題文からわかることを読むと、ここに図ができていきます。</p>}
    </div>
  );
}
