import { useLayoutEffect, useRef, useState } from 'react';
import { circled, type Line } from '../core/writeup';
import { classes } from './classes';

interface Props {
  lines: Line[];
  /** 光らせているノード */
  lit: string[];
  onLight: (keys: string[]) => void;
}

type Phase = 'toText' | 'text' | 'toPuzzle' | 'puzzle';
const FLY = 620;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const nodeOf = (key: string) => document.querySelector<HTMLElement>(`.graph [data-slot="${key}"]`);

/** ページの中の位置。飛んでいる途中でスクロールしても、ずれないようにする */
const place = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
};

/** ノードの写しを、from から to へ飛ばす */
function fly(node: HTMLElement, from: Element, to: Element, delay: number): HTMLElement {
  const [a, b, own] = [place(from), place(to), { w: node.offsetWidth, h: node.offsetHeight }];
  const ghost = node.cloneNode(true) as HTMLElement;
  ghost.className = `${node.className} flying`;
  Object.assign(ghost.style, { left: '0', top: '0' });
  ghost.removeAttribute('data-slot');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.tabIndex = -1;
  document.body.append(ghost);
  const at = (r: typeof a, el: Element) => {
    // 文の側では、文字の大きさが文とそろうようにする
    const s = el === node ? r.h / own.h : Math.min(1, Math.max(0.5, (r.w * 1.3) / own.w));
    return `translate(${r.x + r.w / 2 - own.w / 2}px, ${r.y + r.h / 2 - own.h / 2}px) scale(${s})`;
  };
  ghost.animate([
    { transform: at(a, from), opacity: 0 },
    { transform: at(a, from), opacity: 1, offset: 0.12 },
    { transform: at(b, to), opacity: 1, offset: 0.82 },
    { transform: at(b, to), opacity: 0 },
  ], { duration: FLY, delay, easing: 'cubic-bezier(.45, 0, .2, 1)', fill: 'both' });
  return ghost;
}

/** 完成した証明を、パズルから飛んでくる動きで文章にする。文とパズルは、どちらを押しても対応がわかる */
export function ProofText({ lines, lit, onLight }: Props) {
  const [phase, setPhase] = useState<Phase>('toText');
  const box = useRef<HTMLDivElement>(null);
  const flying = phase === 'toText' || phase === 'toPuzzle';

  useLayoutEffect(() => {
    if (phase !== 'toText' && phase !== 'toPuzzle') return;
    const forward = phase === 'toText';
    const end = forward ? 'text' : 'puzzle';
    if (still()) { setPhase(end); return; }

    const rows = [...box.current!.children] as HTMLElement[];
    const ghosts: HTMLElement[] = [];
    const played: Animation[] = [];
    const timers: number[] = [];
    const later = (f: () => void, ms: number) => { timers.push(window.setTimeout(f, ms)); };
    rows.forEach((r) => { r.style.opacity = forward ? '0' : '1'; });

    const gap = Math.min(520, 5200 / rows.length);
    const start = forward ? 500 : 0;
    rows.forEach((_, i) => {
      const row = forward ? rows[i] : rows[rows.length - 1 - i];
      later(() => {
        const below = row.getBoundingClientRect().bottom - innerHeight + 24;
        if (forward && below > 0) scrollBy({ top: below, behavior: 'smooth' });
        const parts = [...row.querySelectorAll<HTMLElement>('[data-keys]')];
        parts.forEach((part, j) => {
          for (const node of part.dataset.keys!.split(' ').map(nodeOf)) {
            if (!node) continue;
            ghosts.push(forward ? fly(node, node, part, j * 70) : fly(node, part, node, j * 70));
            played.push(node.animate(
              [{ filter: 'none' }, { filter: 'brightness(1.12) drop-shadow(0 0 7px #e0b400)' }, { filter: 'none' }],
              { duration: 480, delay: forward ? 0 : FLY * 0.75 + j * 70 },
            ));
          }
        });
        played.push(row.animate(
          { opacity: forward ? [0, 1] : [1, 0] },
          { duration: 260, delay: forward ? FLY * 0.72 + parts.length * 35 : 0, fill: 'both' },
        ));
      }, start + i * gap);
    });
    later(() => setPhase(end), start + rows.length * gap + FLY + 350);

    return () => {
      timers.forEach(clearTimeout);
      ghosts.forEach((g) => g.remove());
      played.forEach((a) => a.cancel());
      rows.forEach((r) => { r.style.opacity = ''; });
    };
  }, [phase]);

  const change = () => {
    onLight([]);
    if (phase === 'toText') setPhase('text');
    else if (phase === 'toPuzzle') setPhase('puzzle');
    else setPhase(phase === 'text' ? 'toPuzzle' : 'toText');
    if (phase === 'text') document.querySelector('.graph')?.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' });
  };
  const isLit = (keys: string[]) => keys.some((k) => lit.includes(k));

  return (
    <section className="answer" aria-label="証明文">
      <header>
        <h2>証明文</h2>
        <button type="button" onClick={change}>{flying ? 'とばす' : phase === 'text' ? 'パズルにもどす' : '証明文にする'}</button>
      </header>
      {phase === 'text' && <p className="tip">文かパズルをタップすると、もう一方のどこにあたるかが光ります。</p>}
      <div ref={box} hidden={phase === 'puzzle'} className={classes('lines', flying && 'busy')}>
        {lines.map((l, i) => (
          <p key={i}>
            <span>
              {l.parts.map((p, j) => (p.keys ? (
                <span
                  key={j} data-keys={p.keys.join(' ')} role="button" tabIndex={0} aria-pressed={isLit(p.keys)}
                  className={classes(p.keys[0].endsWith('why') ? 'why' : 'st', isLit(p.keys) && 'lit')}
                  onClick={() => onLight(isLit(p.keys!) ? [] : p.keys!)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onLight(isLit(p.keys!) ? [] : p.keys!); } }}
                >{p.text}</span>
              ) : p.text))}
            </span>
            {l.no && <b>…{circled(l.no)}</b>}
          </p>
        ))}
      </div>
    </section>
  );
}
