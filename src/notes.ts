import type { Problem, Solution } from './core/proof';

/**
 * 問題文と図から集めたこと。
 * 毎回、条件を見つけるところから解いてほしいので、保存はしない。
 */
export interface Notes {
  given: string[];
  goal: boolean;
  found: Solution[];
}

export const NO_NOTES: Notes = { given: [], goal: false, found: [] };

/** 集める3つの手順に共通の受けわたし。集め残しがあっても、いつでも onNext で進める */
export interface StepProps {
  problem: Problem;
  notes: Notes;
  onNotes: (n: Notes) => void;
  onNext: () => void;
  nextName: string;
}
