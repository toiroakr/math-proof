import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { layout } from '../core/layout';
import type { ProofNode, Slot, Status } from '../core/proof';
import { classes } from './classes';

interface Props {
  root: ProofNode;
  /** 図にかいてある条件 */
  printed: string[];
  sel: Slot | null;
  status: Status;
  /** 証明文と対応させて光らせるノード */
  lit: string[];
  onSelect: (slot: Slot) => void;
  onLook: (st: string | null) => void;
  /** 同じ枠の中に重ねる証明文 */
  cover?: ReactNode;
  /** 文章になっている間は、パズルをかくす */
  covered: boolean;
  /** パズルから文章へ動いている間は、拡大・縮小できない */
  moving: boolean;
  /** 拡大・縮小の横に並べるボタン */
  children?: ReactNode;
}

/** 自動で縮めるのは、文字が読める大きさまで。それ以上はスクロールで見る */
const READABLE = 0.88;
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

export function ProofGraph({ root, printed, sel, status, lit, onSelect, onLook, cover, covered, moving, children }: Props) {
  const graph = useMemo(() => layout(root), [root]);
  const view = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 800, h: 480 });
  /** null は自動 */
  const [zoom, setZoom] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = view.current!;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const whole = Math.min(1, size.w / graph.w, size.h / graph.h);
  const scale = zoom ?? (status.proven ? whole : Math.max(READABLE, whole));
  const picked = sel && `${sel.id}:${sel.part}`;

  // 選んでいるノードを、いつも見える位置に置く
  useLayoutEffect(() => {
    const el = view.current!;
    const n = graph.nodes.find((g) => g.key === picked);
    if (!n) return;
    el.scrollLeft = (n.x + n.w / 2) * scale - el.clientWidth / 2;
    el.scrollTop = (n.y + n.h / 2) * scale - el.clientHeight / 2;
  }, [graph, picked, scale, size]);

  // マウスでは、余白をつかんで動かせる（タッチは普通のスクロール）
  const pan = useRef<{ x: number; y: number } | null>(null);
  const grab = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || e.button !== 0 || (e.target as Element).closest('button')) return;
    pan.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!pan.current) return;
    e.currentTarget.scrollBy(pan.current.x - e.clientX, pan.current.y - e.clientY);
    pan.current = { x: e.clientX, y: e.clientY };
  };
  const release = () => { pan.current = null; };

  const step = (by: number) => setZoom(clamp(scale * by, 0.3, 1.6));

  return (
    <div className="graph">
      <div className="area">
        <div className={classes('view', covered && 'covered')} ref={view} onPointerDown={grab} onPointerMove={move} onPointerUp={release} onPointerCancel={release}>
          <div className="sheet" style={{ width: graph.w * scale, height: graph.h * scale }}>
            <div className="stage" style={{ width: graph.w, height: graph.h, transform: `scale(${scale})` }}>
              <svg width={graph.w} height={graph.h} aria-hidden="true">
                <defs>
                  {['wait', 'ok'].map((id) => (
                    <marker key={id} id={`arrow-${id}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                      <path d="M0 0L10 5L0 10z" className={id} />
                    </marker>
                  ))}
                </defs>
                {graph.edges.map((e) => {
                  const state = status.done.has(parseInt(e.from, 10)) ? 'ok' : 'wait';
                  return <path key={`${e.from}>${e.to}`} d={e.d} className={`edge ${state}`} markerEnd={`url(#arrow-${state})`} />;
                })}
              </svg>
              {graph.nodes.map(({ key, part, node, text, x, y, w, h }) => (
                <button
                  key={key} type="button" data-slot={key} aria-pressed={key === picked || lit.includes(key)}
                  className={classes(
                    'node', part,
                    !(part === 'st' ? node.st : node.rule) && 'empty',
                    node.kind === 'goal' && 'goal',
                    status.done.has(node.id) && 'done',
                    part === 'st' && status.errors.has(node.id) && 'bad',
                    key === picked && 'picked',
                    lit.length > 0 && (lit.includes(key) ? 'lit' : 'faint'),
                  )}
                  style={{ left: x, top: y, width: w, height: h }}
                  onClick={() => onSelect({ id: node.id, part })}
                  onPointerEnter={() => onLook(node.st)} onPointerLeave={() => onLook(null)}
                >
                  {part === 'st' && node.kind === 'goal' && <small>証明したいこと</small>}
                  {part === 'st' && node.rule === 'given' && <small>{node.st && printed.includes(node.st) ? '図の印より' : '条件'}</small>}
                  <span>{text}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
        {cover}
      </div>
      <div className="zoom">
        {children}
        {!covered && !moving && <>
          <i />
          <button type="button" className="by" aria-label="縮小" onClick={() => step(1 / 1.25)}>−</button>
          <button type="button" className="by" aria-label="拡大" onClick={() => step(1.25)}>＋</button>
          <button type="button" onClick={() => setZoom(scale === whole ? Math.max(READABLE, whole) : whole)}>{scale === whole && whole < READABLE ? 'もとの大きさ' : '全体を見る'}</button>
        </>}
      </div>
    </div>
  );
}
