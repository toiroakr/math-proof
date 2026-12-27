import { statementKey } from './figure';
import type { Problem, ProofNode } from './proof';
import { rule } from './rules';
import { label, parse } from './statement';

export interface Line { text: string; no?: number }

const BLANK = '＿＿＿';
export const circled = (n: number) => String.fromCodePoint(0x245f + n);
const show = (n: ProofNode) => (n.st ? label(n.st) : BLANK);
const isCong = (n: ProofNode) => n.kind === 'cong' || (!!n.st && parse(n.st).kind === 'cong');

/** ツリーを、答案の書き方の文章にする。未完成の部分は空欄になる */
export function writeup(problem: Problem, root: ProofNode): Line[] {
  const lines: Line[] = [];
  const written = new Map<string, Line>();
  let count = 0;
  const keyOf = (n: ProofNode) => (n.st ? statementKey(problem.figure, n.st) : `blank ${n.id}`);

  const emit = (n: ProofNode, numbered: boolean): Line => {
    const key = keyOf(n);
    let line = written.get(key);
    if (!line) {
      if (isCong(n)) line = emitCong(n);
      else {
        n.kids.filter((k) => k.rule !== 'given').forEach((k) => emit(k, false));
        line = { text: sentence(n) };
        lines.push(line);
      }
      written.set(key, line);
    }
    if (numbered && !line.no) line.no = ++count;
    return line;
  };

  const sentence = (n: ProofNode): string => {
    if (!n.rule) return `${BLANK}から、${show(n)}`;
    if (n.rule === 'given') return `仮定より、${show(n)}`;
    const facts = n.kids.filter((k) => !isCong(k));
    const from = facts.map(show).join('、');
    // 「MはBCの中点」のように文になっている仮定は「より」でつなげない
    const isPhrase = facts.some((k) => ['mid', 'bis', 'equi'].includes(k.kind));
    const because = rule(n.rule).because;
    if (!from) return `${because}から、${show(n)}`;
    if (isPhrase) return `${from}${because ? `で、${because}から` : 'だから'}、${show(n)}`;
    return `${from}より、${because ? `${because}から、` : ''}${show(n)}`;
  };

  const emitCong = (n: ProofNode): Line => {
    // 前提の中で別の合同を使うときは、先にそちらを書き終える
    const inner = (k: ProofNode): void => { if (isCong(k)) emit(k, false); else k.kids.forEach(inner); };
    n.kids.forEach(inner);
    const c = n.st ? parse(n.st) : null;
    lines.push({ text: c?.kind === 'cong' ? `△${c.a}と△${c.b}で、` : `${BLANK}と${BLANK}で、` });
    const nos = n.kids.map((k) => emit(k, true).no!).sort((a, b) => a - b);
    const why = n.rule ? `${rule(n.rule).because}から、` : `${BLANK}から、`;
    lines.push({ text: `${nos.length ? `${nos.map(circled).join('、')}より、` : ''}${why}` });
    const line: Line = { text: show(n) };
    lines.push(line);
    return line;
  };

  emit(root, false);
  return lines;
}
