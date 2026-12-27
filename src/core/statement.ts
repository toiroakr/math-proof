/**
 * ことがら（命題）。問題データや保存では文字列のまま扱い、判定のときに parse する。
 *   AB=DE / ∠ABC=∠DEF / ∠ADB=∠ADC=90° / △ABC≡△DEF / AB∥DC
 *   AB=5cm / ∠ABC=70° / mid M AB / bis AD BAC / equi ABC
 */
export type Statement =
  | { kind: 'seg'; a: string; b: string }
  | { kind: 'ang'; a: string; b: string; right: boolean }
  | { kind: 'cong'; a: string; b: string }
  | { kind: 'para'; a: string; b: string }
  | { kind: 'len'; a: string; value: number }
  | { kind: 'deg'; a: string; value: number }
  | { kind: 'mid'; point: string; seg: string }
  | { kind: 'bis'; ray: string; angle: string }
  | { kind: 'equi'; tri: string };

export type Kind = Statement['kind'];

/** ツリーの空きスロットの形。どのことがらがはまるかを決める。 */
export type SlotKind = 'seg' | 'ang' | 'right' | 'cong' | 'para' | 'val' | 'deg' | 'mid' | 'bis' | 'equi';

export const SLOT_LABEL: Record<SlotKind, string> = {
  seg: '辺＝辺',
  ang: '角＝角',
  right: '直角＝直角',
  cong: '△≡△',
  para: '平行',
  val: '数値',
  deg: '角の大きさ',
  mid: '中点',
  bis: '二等分線',
  equi: '正三角形',
};

const cache = new Map<string, Statement>();

export function parse(text: string): Statement {
  let s = cache.get(text);
  if (!s) {
    s = parseRaw(text);
    cache.set(text, s);
  }
  return s;
}

function parseRaw(t: string): Statement {
  let m: RegExpMatchArray | null;
  if ((m = t.match(/^△(\w{3})≡△(\w{3})$/))) return { kind: 'cong', a: m[1], b: m[2] };
  if ((m = t.match(/^∠(\w{3})=∠(\w{3})(=90°)?$/))) return { kind: 'ang', a: m[1], b: m[2], right: !!m[3] };
  if ((m = t.match(/^∠(\w{3})=(\d+)°$/))) return { kind: 'deg', a: m[1], value: +m[2] };
  if ((m = t.match(/^(\w\w)∥(\w\w)$/))) return { kind: 'para', a: m[1], b: m[2] };
  if ((m = t.match(/^([A-Z]{2})=(\d+)cm$/))) return { kind: 'len', a: m[1], value: +m[2] };
  if ((m = t.match(/^([A-Z]{2})=([A-Z]{2})$/))) return { kind: 'seg', a: m[1], b: m[2] };
  if ((m = t.match(/^mid (\w) (\w\w)$/))) return { kind: 'mid', point: m[1], seg: m[2] };
  if ((m = t.match(/^bis (\w\w) (\w{3})$/))) return { kind: 'bis', ray: m[1], angle: m[2] };
  if ((m = t.match(/^equi (\w{3})$/))) return { kind: 'equi', tri: m[1] };
  throw new Error(`ことがらとして読めません: ${t}`);
}

export function label(text: string): string {
  const s = parse(text);
  switch (s.kind) {
    case 'mid': return `${s.point}は${s.seg}の中点`;
    case 'bis': return `${s.ray}は∠${s.angle}の二等分線`;
    case 'equi': return `△${s.tri}は正三角形`;
    default: return text;
  }
}

export function fits(text: string, slot: SlotKind): boolean {
  const s = parse(text);
  if (slot === 'val') return s.kind === 'len' || s.kind === 'deg';
  if (slot === 'right') return s.kind === 'ang' && s.right;
  return s.kind === slot;
}
