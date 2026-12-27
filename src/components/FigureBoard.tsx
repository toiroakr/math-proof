import { useMemo } from 'react';
import type { Figure } from '../core/figure';
import { drawing } from './drawing';

interface Props {
  figure: Figure;
  /** 印をつけることがら */
  marks?: string[];
  /** 太いチョークでなぞることがら */
  focus?: string | null;
}

export function FigureBoard({ figure, marks = [], focus = null }: Props) {
  const { box, names, line, draw, spotlight } = useMemo(() => drawing(figure), [figure]);
  const { shapes, texts } = draw(marks);
  return (
    <div className="blackboard">
      <svg viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} role="img" aria-label={`図形。点は${Object.keys(figure.points).join('、')}`}>
        {spotlight(focus).map((s, i) => <path key={i} d={s.d} className={`${s.cls} ${s.color}`} />)}
        {figure.segments.map((s) => <path key={s} d={line(s)} className="edge" />)}
        {shapes.map((s, i) => <path key={i} d={s.d} className={`${s.cls} ${s.color}`} />)}
        {texts.map((t, i) => <text key={i} x={t.x} y={t.y} className="num">{t.t}</text>)}
        {names.map((n) => <text key={n.c} x={n.x} y={n.y}>{n.c}</text>)}
      </svg>
    </div>
  );
}
