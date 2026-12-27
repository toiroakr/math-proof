import { useRef, useState } from 'react';
import type { Figure } from '../core/figure';
import { extend, whyNotShape } from '../core/trace';
import type { Trace } from './FigureBoard';

export interface Tracer {
  trace: Trace | null;
  draft: string[];
  error: string;
  clear: () => void;
  erase: () => void;
}

/** 図の点をなぞって、合同な三角形を2つ作る。goal はヒントで順に光らせる答え */
export function useTrace(figure: Figure, on: boolean, goal: string[] | null, onDone: (items: string[]) => void): Tracer {
  // 1回の動きで何点も通るので、最新の値を ref でも持つ
  const [draft, setState] = useState<string[]>(['']);
  const now = useRef(draft);
  const [error, setError] = useState('');
  const set = (d: string[]) => { now.current = d; setState(d); };
  const max = 3;
  const onTrack = goal && draft.every((t, i) => goal[i]?.startsWith(t));

  return {
    draft,
    error,
    clear: () => { set(['']); setError(''); },
    erase: () => {
      const d = draft.at(-1) || draft.length === 1 ? draft : draft.slice(0, -1);
      set([...d.slice(0, -1), d.at(-1)!.slice(0, -1)]);
      setError('');
    },
    trace: !on ? null : {
      draft,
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
        const no = whyNotShape(figure, 'tri', item, d.length === 2 ? d[0] : undefined);
        if (no) {
          setError(no);
          set([...d.slice(0, -1), '']);
        } else if (d.length < 2) set([...d, '']);
        else {
          set(['']);
          onDone(d);
        }
      },
    },
  };
}
