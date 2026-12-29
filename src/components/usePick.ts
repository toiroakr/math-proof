import { useState } from 'react';
import type { Figure, XY } from '../core/figure';
import { pickAt, pickKey, spotOf, type Pickable } from '../core/pick';

export interface PickSpec { id?: string; shape: Pickable; count: 1 | 2 }

/** 図の上に出す、選んでいるものとタップの受け口 */
export interface BoardPick {
  shape: Pickable;
  picks: string[];
  /** ヒントで光らせる場所 */
  ring?: XY;
  onTap: (at: XY, px: number) => void;
}

export interface Picker {
  spec: PickSpec | null;
  board: BoardPick | null;
  picks: string[];
  /** 次に入れる番号 */
  slot: number;
  /** いま選んだ場所に重なっている、ほかの辺や角 */
  others: string[];
  error: string;
  /** 選んだものが、すべて答えにふくまれているか */
  onTrack: (goal: string[]) => boolean;
  /** ヒントで光らせる、others の中の答え */
  glow?: string;
  choose: (item: string) => void;
  focus: (slot: number) => void;
  clear: () => void;
}

interface State { picks: string[]; slot: number; last: { slot: number; at: XY; found: string[] } | null; error: string }
const EMPTY: State = { picks: [], slot: 0, last: null, error: '' };

/**
 * 図の辺や角をタップして、1つか2つ選ぶ。そろったらすぐ onDone で確かめる。
 * prefer は、重なっているところをタップしたときに先に選ぶもの。かく場所が決まっている作図で使う
 */
export function usePick(figure: Figure, spec: PickSpec | null, goal: string[] | null, onChange: () => void, onDone: (items: string[]) => void, prefer: string[] = []): Picker {
  const [state, setState] = useState(EMPTY);
  const { picks, slot, last } = state;
  const same = (a: string) => (b: string | undefined) => !!spec && !!b && pickKey(figure, spec.shape, a) === pickKey(figure, spec.shape, b);
  const onTrack = (g: string[]) => picks.every((p) => !p || g.some(same(p)));

  const put = (item: string, i: number, at: XY, found: string[]) => {
    const next = [...picks];
    next[i] = item;
    const count = spec!.count;
    const empty = Array.from({ length: count }, (_, k) => k).find((k) => !next[k]);
    const twice = count === 2 && empty === undefined && same(next[0])(next[1]);
    onChange();
    setState({
      picks: next, slot: empty ?? i, last: { slot: i, at, found },
      error: twice ? `1つ目と同じ${spec!.shape === 'seg' ? '辺' : '角'}です。もう1つをタップしましょう。` : '',
    });
    if (empty === undefined && !twice) onDone(next);
  };

  const onTap = (at: XY, px: number) => {
    const wanted = (s: string) => prefer.some(same(s)) && !picks.some(same(s));
    const all = pickAt(figure, spec!.shape, at, px);
    const found = [...all.filter(wanted), ...all.filter((s) => !wanted(s))];
    if (!found.length) return;
    // 同じ場所をもう一度タップしたら、重なっている次のものに切りかえる
    const now = last && Math.hypot(at[0] - last.at[0], at[1] - last.at[1]) < 30 * px ? found.findIndex(same(picks[last.slot])) : -1;
    if (last && now >= 0) {
      if (found.length > 1) put(found[(now + 1) % found.length], last.slot, at, found);
      return;
    }
    const wrong = goal ? picks.findIndex((p) => p && !goal.some(same(p))) : -1;
    put(found[0], wrong >= 0 ? wrong : slot, at, found);
  };

  const ringItem = goal?.find((g) => !picks.some(same(g)));
  const others = last ? last.found.filter((s) => !same(s)(picks[last.slot])) : [];
  return {
    spec, picks, slot, error: state.error, onTrack,
    others,
    glow: ringItem && !(last && goal!.some(same(picks[last.slot]))) ? others.find(same(ringItem)) : undefined,
    choose: (item) => { if (last) put(item, last.slot, last.at, last.found); },
    focus: (i) => setState({ ...state, slot: i, last: null }),
    clear: () => setState(EMPTY),
    board: spec && { shape: spec.shape, picks, onTap, ring: ringItem ? spotOf(figure, spec.shape, ringItem) : undefined },
  };
}
