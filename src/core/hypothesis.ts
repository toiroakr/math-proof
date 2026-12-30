import { statementKey } from './figure';
import { givens, isGiven, type Problem, type Solution } from './proof';
import { readable } from './reading';
import { checkRule, rule, type RuleId } from './rules';
import { fits, parse } from './statement';

/** 合同条件。選択肢から答えがわからないよう、どの問題でも全部出す */
export const CONDITIONS: RuleId[] = ['sss', 'sas', 'asa', 'rhs', 'rha'];

const same = (p: Problem, a: string) => (b: string) => statementKey(p.figure, a) === statementKey(p.figure, b);
const flat = (s: Solution): Solution[] => [s, ...s.kids.flatMap(flat)];

/** △≡△ から出てくる、対応する3組の辺と3組の角。教材と同じことがらなら、その書き方にそろえる */
export function elements(p: Problem, tris: string): string[] {
  const s = parse(tris);
  if (s.kind !== 'cong') return [];
  const written = [...givens(p), ...flat(p.solution).map((x) => x.st), ...p.pieces];
  const take = (sign: string) => (is: number[]) => {
    const st = [s.a, s.b].map((t) => sign + is.map((i) => t[i]).join('')).join('=');
    return written.find(same(p, st)) ?? st;
  };
  return [...[[0, 1], [1, 2], [2, 0]].map(take('')), ...[[2, 0, 1], [0, 1, 2], [1, 2, 0]].map(take('∠'))];
}

/** 練習に使う合同。図からいえることだけで示せる、いちばん手前のもの */
export const targetOf = (p: Problem): Solution =>
  flat(p.solution).findLast((s) => parse(s.st).kind === 'cong')!;

/** 証明したいことを直接いうための合同。証明したいことから逆向きに考えたとき、最初に出てくるもの */
export const outerOf = (p: Problem): Solution =>
  flat(p.solution).find((s) => parse(s.st).kind === 'cong')!;

/** なぞった2つの三角形の合同が、証明の見通しとして使えない理由。使えるなら null */
export function whyNotTriangles(p: Problem, tris: string): string | null {
  const outer = outerOf(p);
  if (same(p, outer.st)(tris)) return null;
  const goal = p.solution.st;
  const corners = (st: string) => st.split('≡').map((t) => [...t].sort().join('')).sort().join();
  if (corners(tris) === corners(outer.st)) return 'その2つの三角形でよさそうです。対応する頂点の順に、なぞり直しましょう。';
  // 合同から直接出てくること。平行をいうときは、そのための等しい角
  const link = flat(p.solution).find((s) => s.kids.includes(outer))!.st;
  if (!elements(p, tris).some(same(p, link))) return `${tris}がいえても、「${goal}」はいえません。`;
  if (CONDITIONS.some((id) => wayBy(p, tris, id, [...goalsAbove(p, outer), tris]))) return null;
  return `「${goal}」につながる三角形ですが、わかっていることをもっと使いやすい三角形が、ほかにあります。`;
}

/** 等しいとわかっていること（facts）が、その合同条件にあてはまらない理由。あてはまれば null */
export function whyNotJudge(p: Problem, tris: string, id: RuleId, facts: string[]): string | null {
  const known = elements(p, tris).filter((st) => facts.some(same(p, st)));
  if (choicesOf(known).some((picks) => matches(p, tris, id, picks))) return null;
  const { premises, name } = rule(id);
  if (premises.includes('right') && !known.some((st) => fits(st, 'right'))) return '直角の印がないので、直角三角形とはいえません。';
  const sides = known.filter((st) => parse(st).kind === 'seg').length;
  const need = premises.filter((k) => k === 'seg').length;
  const count = (s: number, a: number) => [s && `辺が${s}組`, a && `角が${a}組`].filter(Boolean).join('、') || 'まだありません';
  const have = `等しいとわかっているのは、${count(sides, known.length - sides)}${known.length ? 'です' : ''}。`;
  if (sides < need || known.length - sides < 3 - need) return `${have}「${name}」には、等しい${count(need, 3 - need)}いります。`;
  return `${have}数は足りていますが、辺と角の位置が「${name}」と合いません。`;
}

/** 3つの選び方 */
const choicesOf = (all: string[]) => all.flatMap((a, i) => all.slice(i + 1).flatMap((b, j) => all.slice(i + j + 2).map((c) => [a, b, c])));

/** 選んだ3つが、その合同条件の形になっているか */
function matches(p: Problem, tris: string, id: RuleId, picks: string[]): boolean {
  const rest = [...picks];
  const kids = rule(id).premises.flatMap((kind) => {
    const i = rest.findIndex((st) => fits(st, kind));
    return i < 0 ? [] : rest.splice(i, 1);
  });
  return kids.length === 3 && checkRule(p.figure, id, tris, kids) === null;
}

/** そのことがらのいい方の手間。いえそうになければ Infinity。above は、いま示そうとしていること */
function effort(p: Problem, st: string, above: string[]): number {
  if (above.some(same(p, st))) return Infinity;
  if (isGiven(p, st)) return 0;
  if (readable(p).some((s) => same(p, st)(s.st))) return 1;
  // 模範解答の途中で、別の合同を使って示していること
  return flat(p.solution).some((s) => (s.rule === 'cpSide' || s.rule === 'cpAngle') && same(p, st)(s.st)) ? 9 : Infinity;
}

const choices = (p: Problem, tris: string, id: RuleId, placed: string[]) => choicesOf(elements(p, tris))
  .filter((picks) => placed.every((x) => picks.some(same(p, x))) && matches(p, tris, id, picks));

/** その仮説で証明できる3つの選び方。もう入れたもの（placed）は使う。できなければ null */
export function wayBy(p: Problem, tris: string, id: RuleId, above: string[], placed: string[] = []): string[] | null {
  const cost = (picks: string[]) => picks.reduce((n, st) => n + effort(p, st, above), 0);
  return choices(p, tris, id, placed).filter((x) => cost(x) < Infinity).sort((x, y) => cost(x) - cost(y))[0] ?? null;
}

/** その合同を使って、最後にいいたいこと。途中の根拠には使えない */
export const goalsAbove = (p: Problem, target: Solution): string[] =>
  flat(p.solution).filter((s) => flat(s).includes(target)).map((s) => s.st);

/** 証明の途中で使えそうにない理由。使えそうなら null */
export function whyNotUse(p: Problem, st: string, above: string[]): string | null {
  if (effort(p, st, above) < Infinity) return null;
  return above.some(same(p, st)) ? `「${st}」は、これから証明したいことなので使えません。`
    : `「${st}」は、いまわかることからは、いえそうにありません。`;
}

/** その仮説が行きづまる理由 */
export function whyStuck(p: Problem, tris: string, id: RuleId, above: string[]): string {
  const lack = choices(p, tris, id, []).map((picks) => picks.filter((st) => effort(p, st, above) === Infinity)).sort((x, y) => x.length - y.length)[0];
  if (!lack) return 'この三角形には、直角とわかっている角がありません。';
  const circular = lack.find((st) => above.some(same(p, st)));
  return circular ? `「${circular}」が必要になりますが、それは、いま証明しようとしていることです。`
    : `「${lack[0]}」が必要になりますが、いまわかることからは、いえそうにありません。`;
}
