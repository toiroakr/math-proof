import type { ReactNode } from 'react';
import type { TextPart } from '../core/proof';
import { classes } from './classes';

/** 図や条件にならない部分も、タップできるようにする。答えの場所を見た目で教えないため */
const chunks = (t: TextPart): TextPart[] => (t.sts || t.goal || t.draws ? [t]
  : (t.text.match(/[^、。]+|[、。]/g) ?? []).map((text) => ({ text })));

/** 問題文のどこでもタップできる表示を作る。見た目はふつうの文章のままにする */
export const pickText = (onPick: (t: TextPart) => void, look: (t: TextPart) => string | false | undefined) =>
  (part: TextPart, key: number): ReactNode => chunks(part).map((t, i) => (/^[、。]$/.test(t.text) ? t.text : (
    // 長い文でも途中で折り返せるよう、button ではなく span にする
    <span
      key={`${key}-${i}`} role="button" tabIndex={0} onClick={() => onPick(t)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(t); } }}
      className={classes('phrase', 'pick', look(t))}
    >{t.text}</span>
  )));
