import type { Solution } from './core/proof';

/**
 * 問題文と図から集めたこと。
 * 毎回、条件を見つけるところから順に解いてほしいので、保存も、ほかの難しさへの引き継ぎもしない。
 */
export interface Notes {
  given: string[];
  goal: boolean;
  found: Solution[];
}

export const NO_NOTES: Notes = { given: [], goal: false, found: [] };
