import type { ReactNode } from 'react';
import { givens, type Problem, type Solution } from './core/proof';

/**
 * 問題文と図から集めたこと。
 * 毎回、条件を見つけるところから解いてほしいので、保存はしない。
 */
export interface Notes {
  /** 「△ABCで」のように、図の形だけを決めるところのうち、タップしたもの。タップしなくても、条件を読めば決まる */
  shapes: string[];
  given: string[];
  goal: boolean;
  /** どんな証明問題かを見分けたか */
  kind: boolean;
  /** 証明を組み立てながら、図から見つけたこと */
  found: Solution[];
}

export const NO_NOTES: Notes = { shapes: [], given: [], goal: false, kind: false, found: [] };

/** 問題文と図を、全部読み終えた状態 */
export const allRead = (p: Problem): Notes => ({ ...NO_NOTES, given: givens(p), goal: true, kind: true });

/** 集める2つのブロックに共通の受けわたし */
export interface CollectProps {
  problem: Problem;
  notes: Notes;
  onNotes: (n: Notes) => void;
  /** 作業の上に置く、3つのブロック */
  blocks: ReactNode;
}
