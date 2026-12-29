import type { ProofNode } from './proof';
import { isBlock, reasonName } from './rules';
import { label, parse, SLOT_LABEL } from './statement';

export interface Box { x: number; y: number; w: number; h: number }
/** 画面に描くノード。1つの ProofNode は「ことがら」と「根拠」の2つに分かれる */
export interface GraphNode extends Box {
  key: string;
  part: 'st' | 'why';
  node: ProofNode;
  text: string;
  /** 条件と結果を囲むブロック。外側のものから順に、中のノードより先に並べる */
  group?: boolean;
}
/** 前提 → 根拠 → 結論 の向きの矢印。ブロックの中では、条件から結果へ直接つなぐ。from / to は GraphNode の key */
export interface GraphEdge { from: string; to: string; d: string }
export interface Graph { w: number; h: number; nodes: GraphNode[]; edges: GraphEdge[] }

const FACT_H = 54;
const RULE_H = 50;
const GAP_X = 14;
const GAP_Y = 34;
/** ブロックの内側の余白と、見出しの高さ */
const INSET = 10;
const TITLE_H = 26;
const PAD = 14;

const textWidth = (t: string, size: number) =>
  [...t].reduce((w, c) => w + (c.charCodeAt(0) < 0x100 ? 0.7 : 1), 0) * size;

export const factText = (n: ProofNode) => {
  if (n.st) return label(n.st);
  return n.kind === 'goal' ? '' : SLOT_LABEL[n.kind];
};
/** 問題文の条件は出発点なので、上に根拠のノードを作らない */
const hasRuleNode = (n: ProofNode) => n.rule !== 'given' && !!(n.st || n.rule);
const ruleText = (n: ProofNode) => (n.rule ? reasonName(n.rule, n.st) : n.st && parse(n.st).kind === 'cong' ? '合同条件は？' : 'なぜ？');

const factW = (n: ProofNode) => Math.max(n.kind === 'goal' ? 124 : 92, textWidth(factText(n), 16) + 26);
const ruleW = (n: ProofNode) => (hasRuleNode(n) ? Math.min(156, Math.max(84, textWidth(ruleText(n), 15) + 22)) : 0);
const kidsW = (n: ProofNode) => n.kids.reduce((w, k) => w + treeW(k), 0) + GAP_X * Math.max(0, n.kids.length - 1);
const treeW = (n: ProofNode): number => (isBlock(n.rule)
  ? Math.max(factW(n), textWidth(ruleText(n), 14), kidsW(n)) + INSET * 2
  : Math.max(factW(n), ruleW(n), kidsW(n)));

/** ブロックの上端が、結果のノードからどれだけ上にあるか。中のブロックも囲む */
const rise = (n: ProofNode): number => (isBlock(n.rule) ? GAP_Y + FACT_H + Math.max(0, ...n.kids.map(rise)) + TITLE_H + INSET / 2 : 0);

/** 結論をいちばん下に置き、根拠と前提を上へ積んでいく */
export function layout(root: ProofNode): Graph {
  const blocks: GraphNode[] = [];
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];

  // y は結論を 0 として上向きに負で置き、最後にずらす。
  // ceiling は、このノードを囲むブロックの上端。条件がいえる理由は、ブロックの外に出す
  const place = (n: ProofNode, left: number, y: number, ceiling = y): GraphNode => {
    const center = left + treeW(n) / 2;
    const fact: GraphNode = { key: `${n.id}:st`, part: 'st', node: n, text: factText(n), x: center - factW(n) / 2, y, w: factW(n), h: FACT_H };
    nodes.push(fact);
    if (!hasRuleNode(n)) return fact;
    let x = center - kidsW(n) / 2;
    if (isBlock(n.rule)) {
      const top = y - rise(n);
      blocks.push({ key: `${n.id}:why`, part: 'why', node: n, text: ruleText(n), group: true, x: left, y: top, w: treeW(n), h: rise(n) + FACT_H + INSET });
      for (const k of n.kids) {
        edges.push({ from: place(k, x, y - GAP_Y - FACT_H, Math.min(top, ceiling)).key, to: fact.key, d: '' });
        x += treeW(k) + GAP_X;
      }
      return fact;
    }
    const why: GraphNode = { key: `${n.id}:why`, part: 'why', node: n, text: ruleText(n), x: center - ruleW(n) / 2, y: ceiling - GAP_Y - RULE_H, w: ruleW(n), h: RULE_H };
    nodes.push(why);
    edges.push({ from: why.key, to: fact.key, d: '' });
    for (const k of n.kids) {
      edges.push({ from: place(k, x, why.y - GAP_Y - FACT_H).key, to: why.key, d: '' });
      x += treeW(k) + GAP_X;
    }
    return fact;
  };
  place(root, PAD, 0);
  nodes.unshift(...blocks);

  const top = Math.min(...nodes.map((n) => n.y)) - PAD;
  for (const n of nodes) n.y -= top;
  const byKey = new Map(nodes.map((n) => [n.key, n]));
  for (const e of edges) {
    const [a, b] = [byKey.get(e.from)!, byKey.get(e.to)!];
    const [x1, y1, x2, y2] = [a.x + a.w / 2, a.y + a.h, b.x + b.w / 2, b.y - 3];
    const bend = (y2 - y1) * 0.55;
    e.d = `M${x1} ${y1}C${x1} ${y1 + bend} ${x2} ${y2 - bend} ${x2} ${y2}`;
  }
  return { w: treeW(root) + PAD * 2, h: Math.max(...nodes.map((n) => n.y + n.h)) + PAD, nodes, edges };
}
