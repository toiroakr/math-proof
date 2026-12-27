import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

export interface Drag<T> { item: T; x: number; y: number }

/**
 * マウスとペンのドラッグ。タッチはスクロールとぶつかるので、タップだけにする。
 * suppressClick は、ドラッグ直後に届く click を1回だけ無視するためのもの。
 */
export function useDrag<T>(onDrop: (item: T, target: Element | null) => void) {
  const [drag, setDrag] = useState<Drag<T> | null>(null);
  const drop = useRef(onDrop);
  useEffect(() => { drop.current = onDrop; });
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  const dragged = useRef(false);

  const grab = (e: ReactPointerEvent, item: T) => {
    dragged.current = false;
    if (e.pointerType === 'touch' || e.button !== 0) return;
    const [x0, y0] = [e.clientX, e.clientY];
    const listeners = new AbortController();
    const finish = () => { listeners.abort(); stop.current = null; setDrag(null); };
    stop.current?.();
    stop.current = () => listeners.abort();
    const { signal } = listeners;

    addEventListener('pointermove', (m) => {
      if (!dragged.current && Math.hypot(m.clientX - x0, m.clientY - y0) <= 6) return;
      dragged.current = true;
      setDrag({ item, x: m.clientX, y: m.clientY });
    }, { signal });
    addEventListener('pointerup', (u) => {
      finish();
      if (dragged.current) drop.current(item, document.elementFromPoint(u.clientX, u.clientY));
    }, { signal });
    addEventListener('pointercancel', finish, { signal });
  };

  const suppressClick = () => {
    const was = dragged.current;
    dragged.current = false;
    return was;
  };

  return { drag, grab, suppressClick };
}
