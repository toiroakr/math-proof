import { useLayoutEffect, useRef } from 'react';
import { circled, type Line, type Part } from '../core/writeup';
import { classes } from './classes';
import { morph } from './morph';

export type Phase = 'puzzle' | 'toText' | 'text' | 'toPuzzle';
interface Props {
  lines: Line[];
  phase: Phase;
  onPhase: (p: Phase) => void;
  /** 光らせているノード */
  lit: string[];
  onLight: (keys: string[]) => void;
}

/** 完成したパズルを見せてから、動き出すまでの間 */
const PAUSE = 600;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** ①や「△ABCと△DEF」のように、ほかの行に書いたことがらを指すだけの部分。ノードの行き先にはならない */
const isMention = (text: string) => /^[①-⑳]$|^△.+と△/.test(text);

/** 改行してよいまとまりに分ける。「から、」の途中や「、」の前では改行しない */
const phrases = (parts: Part[]): Part[][] => parts.reduce<Part[][]>((units, p) => {
  const last = units.at(-1);
  if (!p.keys && last?.length === 1 && last[0].keys && !last[0].keys[0].endsWith('why')) last.push(p);
  else units.push([p]);
  return units;
}, []);

/** 証明文。パズルと同じ枠の中に重ねて置き、ノードがその場で並びかわって文章になる */
export function ProofText({ lines, phase, onPhase, lit, onLight }: Props) {
  const text = useRef<HTMLDivElement>(null);

  // 完成したら文章に変わり始め、証明が消えたらパズルの表示にもどす
  useLayoutEffect(() => {
    onPhase('toText');
    return () => onPhase('puzzle');
  }, [onPhase]);

  useLayoutEffect(() => {
    if (phase !== 'toText' && phase !== 'toPuzzle') return;
    const forward = phase === 'toText';
    const end = forward ? 'text' : 'puzzle';
    if (still()) { onPhase(end); return; }

    const el = text.current!;
    const area = el.closest<HTMLElement>('.area')!;
    let undo = () => {};
    if (forward) {
      el.style.display = 'none';
      area.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    const timer = window.setTimeout(() => {
      el.style.display = '';
      undo = morph(area, el, forward, () => onPhase(end));
    }, forward ? PAUSE : 0);
    return () => { clearTimeout(timer); el.style.display = ''; undo(); };
  }, [phase, onPhase]);

  const isLit = (keys: string[]) => keys.some((k) => lit.includes(k));

  const piece = ({ text, keys }: Part, i: number) => {
    if (!keys) return text;
    const press = () => onLight(isLit(keys) ? [] : keys);
    return (
      <span
        key={i} data-keys={keys.join(' ')} role="button" tabIndex={0} aria-pressed={isLit(keys)}
        className={classes(keys[0].endsWith('why') ? 'why' : 'st', isMention(text) && 'mention', isLit(keys) && 'lit')}
        onClick={press} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(); } }}
      >{text}</span>
    );
  };

  return (
    <div ref={text} role="group" aria-label="証明文" hidden={phase === 'puzzle'} className={classes('lines', phase !== 'text' && 'busy')}>
      {lines.map((l, i) => (
        <p key={i} className={l.block?.rows === 1 ? 'row' : undefined} data-block={l.block?.keys.join(' ')} data-rows={l.block?.rows}>
          <span>{phrases(l.parts).map((ps, j) => <span key={j} className="unit">{ps.map(piece)}</span>)}</span>
          {l.no && (l.block ? <b>{piece({ text: `…${circled(l.no)}`, keys: l.block.keys }, 0)}</b> : <b>…{circled(l.no)}</b>)}
        </p>
      ))}
    </div>
  );
}
