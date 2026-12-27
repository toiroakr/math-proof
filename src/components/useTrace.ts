import { useRef, useState } from 'react';
import type { Figure } from '../core/figure';
import { extend, LENGTH, whyNotShape, type Shape } from '../core/trace';
import type { Trace } from './FigureBoard';

export interface Spec { shape: Shape; count: 1 | 2; id?: string }
export interface Tracer {
  spec: Spec | null;
  trace: Trace | null;
  draft: string[];
  error: string;
  clear: () => void;
  erase: () => void;
}

/** 図の点をなぞって、辺・角・三角形を1つか2つ作る。goal はヒントで順に光らせる答え */
export function useTrace(figure: Figure, spec: Spec | null, goal: string[] | null, onDone: (items: string[]) => void): Tracer {
  // 1回の動きで何点も通るので、最新の値を ref でも持つ
  const [draft, setState] = useState<string[]>(['']);
  const now = useRef(draft);
  const [error, setError] = useState('');
  const set = (d: string[]) => { now.current = d; setState(d); };
  const max = spec ? LENGTH[spec.shape] : 0;
  const onTrack = goal && draft.every((t, i) => goal[i]?.startsWith(t));

  return {
    spec,
    draft,
    error,
    clear: () => { set(['']); setError(''); },
    erase: () => {
      const d = draft.at(-1) || draft.length === 1 ? draft : draft.slice(0, -1);
      set([...d.slice(0, -1), d.at(-1)!.slice(0, -1)]);
      setError('');
    },
    trace: spec && {
      draft,
      closed: spec.shape === 'tri',
      next: onTrack ? goal[draft.length - 1][draft.at(-1)!.length] : undefined,
      onPoint: (c) => {
        const d = now.current;
        setError('');
        set([...d.slice(0, -1), extend(figure, d.at(-1)!, c, max)]);
      },
      onRelease: () => {
        const d = now.current;
        const item = d.at(-1)!;
        if (item.length < max) return;
        const no = whyNotShape(figure, spec.shape, item, d.length === 2 ? d[0] : undefined);
        if (no) {
          setError(no);
          set([...d.slice(0, -1), '']);
        } else if (d.length < spec.count) set([...d, '']);
        else {
          set(['']);
          onDone(d);
        }
      },
    },
  };
}
