import type { ReactNode } from 'react';
import type { TextPart } from '../core/proof';
import { classes } from './classes';

/** 条件でも結論でもない部分も、同じ枠でタップできるようにする。答えの場所を見た目で教えないため */
const chunks = (t: TextPart): TextPart[] => (t.sts || t.goal ? [t]
  : (t.text.match(/[^、。]+|[、。]/g) ?? []).map((text) => ({ text })));

/** 問題文を、タップできる枠に区切って表示する。open が false なら枠を消す */
export const pickText = (onPick: (t: TextPart) => void, look: (t: TextPart) => string | false | undefined, open: boolean) =>
  (part: TextPart, key: number): ReactNode => chunks(part).map((t, i) => (/^[、。]$/.test(t.text) ? t.text : (
    // 長い文でも途中で折り返せるよう、button ではなく span にする
    <span
      key={`${key}-${i}`} role="button" tabIndex={0} onClick={() => onPick(t)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(t); } }}
      className={classes('phrase', open && 'pick', look(t))}
    >{t.text}</span>
  )));
