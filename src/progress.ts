import { reactive } from 'vue';
import type { Stage } from './core/proof';

const KEY = 'math-proof:cleared';

function load(): Record<string, Stage[]> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    return {};
  }
}

/** 問題ごとの、クリアしたステップ */
export const cleared = reactive(load());

export function markCleared(id: string, stage: Stage): void {
  if (cleared[id]?.includes(stage)) return;
  cleared[id] = [...(cleared[id] ?? []), stage];
  try {
    localStorage.setItem(KEY, JSON.stringify(cleared));
  } catch {
    // 保存できない環境でも、解くことはできる
  }
}
