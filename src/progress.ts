import { useSyncExternalStore } from 'react';
import type { Problem, Solution, Stage } from './core/proof';
import { stillValid } from './core/reading';

/** ブラウザに残す記録。保存できない環境でも、開いている間は使える */
function store<T extends object>(key: string) {
  let value: Record<string, T> = {};
  try {
    value = JSON.parse(localStorage.getItem(key) ?? '{}');
  } catch {
    // 読めない記録は捨てる
  }
  const listeners = new Set<() => void>();
  const subscribe = (f: () => void) => {
    listeners.add(f);
    return () => { listeners.delete(f); };
  };
  return {
    use: () => useSyncExternalStore(subscribe, () => value),
    get: () => value,
    set: (id: string, v: T) => {
      value = { ...value, [id]: v };
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        // 保存できなくても続ける
      }
      listeners.forEach((f) => f());
    },
  };
}

const cleared = store<Stage[]>('math-proof:cleared');

/** 問題ごとの、クリアしたステップ */
export const useCleared = cleared.use;

export function markCleared(id: string, stage: Stage): void {
  const done = cleared.get()[id] ?? [];
  if (!done.includes(stage)) cleared.set(id, [...done, stage]);
}

/** 問題文と図から集めたこと。同じ問題なら、次のステップでもそのまま使える */
export interface Notes {
  given: string[];
  goal: boolean;
  found: Solution[];
}

const notes = store<Notes>('math-proof:notes');
export const NO_NOTES: Notes = { given: [], goal: false, found: [] };

export function readNotes(problem: Problem): Notes {
  const n = notes.get()[problem.id] ?? NO_NOTES;
  return { ...n, found: n.found.filter((s) => stillValid(problem, s)) };
}
export const saveNotes = (id: string, n: Notes) => notes.set(id, n);
