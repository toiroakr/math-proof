import { useSyncExternalStore } from 'react';
import type { Stage } from './core/proof';

const KEY = 'math-proof:cleared';
type Cleared = Record<string, Stage[]>;

function load(): Cleared {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    return {};
  }
}

let cleared = load();
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => { listeners.delete(f); };
};

/** 問題ごとの、クリアしたステップ */
export const useCleared = (): Cleared => useSyncExternalStore(subscribe, () => cleared);

export function markCleared(id: string, stage: Stage): void {
  if (cleared[id]?.includes(stage)) return;
  cleared = { ...cleared, [id]: [...(cleared[id] ?? []), stage] };
  try {
    localStorage.setItem(KEY, JSON.stringify(cleared));
  } catch {
    // 保存できない環境でも、解くことはできる
  }
  listeners.forEach((f) => f());
}
