import { statementKey } from './figure';
import type { Problem, ProofNode } from './proof';
import { isDirect, rule } from './rules';
import { label, parse } from './statement';

/** 証明文の一部。keys は、対応するグラフのノード（layout の key と同じ書き方） */
export interface Part { text: string; keys?: string[] }
export interface Line {
  text: string;
  parts: Part[];
  no?: number;
  /** この行から始まる、条件と結果を囲むブロック。rows 行ぶんを囲む */
  block?: { keys: string[]; rows: number };
}

const BLANK = '＿＿＿';
export const circled = (n: number) => String.fromCodePoint(0x245f + n);
const isCong = (n: ProofNode) => n.kind === 'cong' || (!!n.st && parse(n.st).kind === 'cong');
const join = <T>(xs: T[], sep: T): T[] => xs.flatMap((x, i) => (i ? [sep, x] : [x]));

/** ツリーを、答案の書き方の文章にする。未完成の部分は空欄になる */
export function writeup(problem: Problem, root: ProofNode): Line[] {
  const lines: Line[] = [];
  const written = new Map<string, Line>();
  let count = 0;
  const keyOf = (n: ProofNode) => (n.st ? statementKey(problem.figure, n.st) : `blank ${n.id}`);

  // 同じことがらは1回しか書かないので、対応するノードが2つ以上になることがある
  const same = new Map<string, ProofNode[]>();
  const collect = (n: ProofNode): void => { same.set(keyOf(n), [...(same.get(keyOf(n)) ?? []), n]); n.kids.forEach(collect); };
  collect(root);
  const twins = (n: ProofNode) => same.get(keyOf(n))!;
  const fact = (n: ProofNode, text = n.st ? label(n.st) : BLANK): Part => ({ text, keys: twins(n).map((m) => `${m.id}:st`) });
  const whyKeys = (n: ProofNode) => twins(n).filter((m) => m.rule === n.rule).map((m) => `${m.id}:why`);
  const reason = (n: ProofNode, text: string): Part => ({ text, keys: whyKeys(n) });

  const push = (parts: Part[]): Line => {
    const line: Line = { text: parts.map((p) => p.text).join(''), parts };
    lines.push(line);
    return line;
  };

  const emit = (n: ProofNode, numbered: boolean): Line => {
    const key = keyOf(n);
    let line = written.get(key);
    if (!line) {
      if (isCong(n)) line = emitCong(n);
      else {
        n.kids.filter((k) => k.rule !== 'given').forEach((k) => emit(k, false));
        line = push(sentence(n));
        if (isDirect(n.rule)) line.block = { keys: whyKeys(n), rows: 1 };
      }
      written.set(key, line);
    }
    if (numbered && !line.no) line.no = ++count;
    return line;
  };

  const sentence = (n: ProofNode): Part[] => {
    if (!n.rule) return [{ text: `${BLANK}から、` }, fact(n)];
    if (n.rule === 'given') return [{ text: '仮定より、' }, fact(n)];
    const facts = n.kids.filter((k) => !isCong(k));
    const from = join(facts.map((k) => fact(k)), { text: '、' });
    // 「MはBCの中点」のように文になっている仮定は「より」でつなげない
    const isPhrase = facts.some((k) => ['mid', 'bis', 'equi'].includes(k.kind));
    const { because } = rule(n.rule);
    if (!from.length) return [reason(n, because), { text: 'から、' }, fact(n)];
    if (!because) return [...from, { text: isPhrase ? 'だから、' : 'より、' }, fact(n)];
    return [...from, { text: isPhrase ? 'で、' : 'より、' }, reason(n, because), { text: 'から、' }, fact(n)];
  };

  const emitCong = (n: ProofNode): Line => {
    // 前提の中で別の合同を使うときは、先にそちらを書き終える
    const inner = (k: ProofNode): void => { if (isCong(k)) emit(k, false); else k.kids.forEach(inner); };
    n.kids.forEach(inner);
    const c = n.st ? parse(n.st) : null;
    const first = lines.length;
    const intro = push([fact(n, c?.kind === 'cong' ? `△${c.a}と△${c.b}` : `${BLANK}と${BLANK}`), { text: 'で、' }]);
    const nos = n.kids.map((k) => ({ no: emit(k, true).no!, k })).sort((a, b) => a.no - b.no);
    push([
      ...join(nos.map(({ no, k }) => fact(k, circled(no))), { text: '、' }),
      { text: nos.length ? 'より、' : '' },
      n.rule ? reason(n, rule(n.rule).because) : { text: BLANK },
      { text: 'から、' },
    ]);
    const last = push([fact(n)]);
    if (n.rule) intro.block = { keys: whyKeys(n), rows: lines.length - first };
    return last;
  };

  emit(root, false);
  return lines;
}
