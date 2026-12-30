import { describe, expect, it } from 'vitest';
import { degrees, statementKey, type Figure } from '../src/core/figure';
import { hint } from '../src/core/hint';
import { layout } from '../src/core/layout';
import {
  evaluate, find, givens, isGiven, putRule, putStatement, start, textParts, walk, whyNotCondition, whyNotRule, whyNotStatement,
  type Problem, type ProofNode, type Solution, type Stage,
} from '../src/core/proof';
import { checkRule, rule, RULES, type RuleId } from '../src/core/rules';
import { parse } from '../src/core/statement';
import { markerOf, MARKERS, readMark } from '../src/core/marks';
import { finderGroups, howToRead, read, readable, readingSteps, stepTo, FINDERS } from '../src/core/reading';
import { always, areaOf, begin, conditions, drag, holds as fitted, markedAs, whereTo } from '../src/core/move';
import { poses } from '../src/core/sketch';
import { CONDITIONS, goalsAbove, outerOf, targetOf, wayBy, whyNotJudge, whyNotTriangles, whyNotUse } from '../src/core/hypothesis';
import { pickAt, pickKey, spotOf, targets } from '../src/core/pick';
import { extend, triangles, whyNotShape } from '../src/core/trace';
import { sketch, unread } from '../src/core/sketch';
import { writeup } from '../src/core/writeup';
import { PROBLEMS } from '../src/problems';

const byId = (id: string) => PROBLEMS.find((p) => p.id === id)!;
const dist = (f: Figure, [p, q]: string) => Math.hypot(f.points[p][0] - f.points[q][0], f.points[p][1] - f.points[q][1]);
const near = (a: number, b: number, tol = 0.1) => Math.abs(a - b) < tol;

/** 図の座標の上で本当に成り立っているか（エンジンとは独立の確認） */
function holds(f: Figure, text: string): boolean {
  const s = parse(text);
  switch (s.kind) {
    case 'seg': return near(dist(f, s.a), dist(f, s.b));
    case 'ang': return near(degrees(f, s.a), degrees(f, s.b)) && (!s.right || near(degrees(f, s.a), 90));
    case 'cong': return [[0, 1], [1, 2], [0, 2]].every(([i, j]) => near(dist(f, s.a[i] + s.a[j]), dist(f, s.b[i] + s.b[j])));
    case 'para': {
      const d = [s.a, s.b].map(([p, q]) => [f.points[q][0] - f.points[p][0], f.points[q][1] - f.points[p][1]]);
      return near((d[0][0] * d[1][1] - d[0][1] * d[1][0]) / dist(f, s.a) / dist(f, s.b), 0, 0.001);
    }
    case 'len': return true;
    case 'deg': return near(degrees(f, s.a), s.value);
    case 'mid': return near(dist(f, s.point + s.seg[0]), dist(f, s.point + s.seg[1]));
    case 'bis': return near(degrees(f, s.angle[0] + s.ray), degrees(f, s.angle[2] + s.ray));
    case 'equi': return [0, 1, 2].every((i) => near(dist(f, s.tri[i] + s.tri[(i + 1) % 3]), dist(f, s.tri.slice(0, 2))));
  }
}

/** なぞって作れる △≡△ のすべて（対応順のちがいもふくむ） */
function traceable(f: Figure): string[] {
  const tris = triangles(f);
  const orders = ([a, b, d]: string) => [a + b + d, a + d + b, b + a + d, b + d + a, d + a + b, d + b + a];
  return tris.flatMap((t, i) => tris.slice(i + 1).flatMap((u) => orders(u).map((v) => `△${t}≡△${v}`)));
}

/** 読み取りのヒントだけに従って、図から必要なことを集める */
/** 図からはいえず、合同を示してはじめていえるピース */
const beyond = (p: Problem) => p.pieces.filter((st) => !readable(p).some((r) => statementKey(p.figure, r.st) === statementKey(p.figure, st)));

function readByHints(p: Problem): Solution[] {
  const found: Solution[] = [];
  for (const { st } of readingSteps(p)) {
    while (!found.some((f) => f.st === st)) {
      const h = stepTo(p, st, found);
      if (!h || h === 'given') throw new Error(`${p.id}: 条件がそろっているのに進めない`);
      const r = read(p, found, h.finder, h.items);
      if ('error' in r) throw new Error(`${p.id} ${h.finder.name}: ${r.error}`);
      found.push(r.found);
    }
  }
  return found;
}

const flat = (s: Solution): Solution[] => [s, ...s.kids.flatMap(flat)];

/** ヒントだけに従って最後まで解く */
function solveByHints(p: Problem, stage: Stage): ProofNode {
  const root = start(p, stage);
  const found = readByHints(p);
  for (let i = 0; i < 60; i++) {
    const h = hint(p, root);
    if (!h) break;
    if (!h.piece) throw new Error(`${p.id}: ヒントが行き止まり ${h.ask}`);
    const n = find(root, h.slot.id)!;
    if ('st' in h.piece) {
      expect(whyNotStatement(n, h.piece.st)).toBeNull();
      putStatement(p, n, h.piece.st, found);
    } else {
      expect(whyNotRule(n, h.piece.rule)).toBeNull();
      expect(whyNotCondition(p, n, h.piece.rule)).toBeNull();
      putRule(n, h.piece.rule);
    }
  }
  return root;
}

describe.each(PROBLEMS.map((p) => [p.id, p] as const))('問題 %s', (_, p) => {
  const steps = flat(p.solution);

  it('仮定と模範解答が図の上で成り立つ', () => {
    for (const st of [...givens(p), ...steps.map((s) => s.st)]) expect(holds(p.figure, st), st).toBe(true);
  });

  it('模範解答のピースがすべて手元にある', () => {
    const keys = [...givens(p), ...p.pieces].map((s) => statementKey(p.figure, s));
    expect(new Set(keys).size).toBe(keys.length);
    for (const s of steps.slice(1)) {
      const c = parse(s.st);
      if (c.kind === 'cong') {
        expect(whyNotShape(p.figure, 'tri', c.a), s.st).toBeNull();
        expect(whyNotShape(p.figure, 'tri', c.b, c.a), s.st).toBeNull();
      } else expect(keys, s.st).toContain(statementKey(p.figure, s.st));
    }
    for (const s of steps) {
      if (s.rule === 'given') expect(isGiven(p, s.st), s.st).toBe(true);
      else expect(p.rules, s.rule).toContain(s.rule);
    }
  });

  it.each([1, 2, 3] as Stage[])('ステップ%i は未完成で始まり、ヒントに従えば完成する', (stage) => {
    expect(evaluate(p, start(p, stage)).proven).toBe(false);
    const root = solveByHints(p, stage);
    const r = evaluate(p, root);
    expect([...r.errors.values()]).toEqual([]);
    expect(r.proven).toBe(true);
    expect(writeup(p, root).map((l) => l.text).join('')).not.toContain('＿');
    // 証明文とパズルは、どのノードも残さず対応する
    const inText = new Set(writeup(p, root).flatMap((l) => [...l.parts.flatMap((t) => t.keys ?? []), ...(l.block?.keys ?? [])]));
    expect([...inText].sort()).toEqual(layout(root).nodes.map((n) => n.key).sort());
  });

  it('グラフのノードは重ならず、エッジは下向きにつながる', () => {
    const { nodes, edges, w, h } = layout(solveByHints(p, 3));
    for (const [i, a] of nodes.entries()) {
      expect(a.x >= 0 && a.y >= 0 && a.x + a.w <= w && a.y + a.h <= h).toBe(true);
      for (const b of nodes.slice(i + 1)) {
        // ブロックは、自分の条件と結果をすっぽり囲む。ほかに中に入るのは、入れ子のブロックとその中身だけ
        const holdsAll = a.x <= b.x && a.y <= b.y && b.x + b.w <= a.x + a.w && b.y + b.h <= a.y + a.h;
        if (a.group && b.part === 'st' && [a.node, ...a.node.kids].includes(b.node)) expect(holdsAll, `${a.text} ⊃ ${b.text}`).toBe(true);
        if (a.group && holdsAll && (b.group || b.part === 'st')) continue;
        expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${a.text} / ${b.text}`).toBe(true);
      }
    }
    expect(edges).toHaveLength(nodes.filter((n) => !n.group).length - 1);
    const y = (key: string) => nodes.find((n) => n.key === key)!.y;
    for (const e of edges) expect(y(e.from)).toBeLessThan(y(e.to));
  });

  it('正しい前提から、図と合わない結論は出ない', () => {
    const all = [...givens(p), ...p.pieces, p.solution.st, ...traceable(p.figure)];
    const facts = all.filter((s) => holds(p.figure, s));
    const lies = all.filter((s) => !holds(p.figure, s));
    for (const id of Object.keys(RULES) as RuleId[]) {
      if (id === 'given') continue;
      const n = rule(id).premises.length;
      const tuples = Array.from({ length: n }).reduce<string[][]>((t) => t.flatMap((x) => facts.map((s) => [...x, s])), [[]]);
      for (const c of lies.filter((s) => rule(id).concludes.includes(parse(s).kind))) {
        for (const t of tuples) {
          const typed = t.every((s, i) => whyNotStatement({ kind: rule(id).premises[i], lockSt: false } as ProofNode, s) === null);
          if (typed && !checkRule(p.figure, id, c, t)) throw new Error(`${id}: ${t} => ${c}`);
        }
      }
    }
  });
});

describe('誤りの指摘', () => {
  const kite = byId('two-congruences').figure;
  const cross = byId('crossing').figure;

  it('間の角でなければ2辺夾角は使えない', () => {
    expect(checkRule(kite, 'sas', '△ABC≡△ADC', ['AB=AD', '∠ABC=∠ADC', 'BC=DC'])).toBeNull();
    expect(checkRule(kite, 'sas', '△ABC≡△ADC', ['AB=AD', '∠BAC=∠DAC', 'BC=DC'])).toMatchObject({ at: 1 });
  });
  it('対応順がちがう三角形は、埋まっている分だけですぐ分かる', () => {
    expect(checkRule(cross, 'sas', '△OAC≡△ODB', ['OA=OB', null, null])).toMatchObject({ at: 0 });
    expect(checkRule(cross, 'sas', '△OAC≡△OBD', ['OA=OB', null, null])).toBeNull();
  });
  it('同じ前提を2回使えない', () => {
    expect(checkRule(kite, 'sss', '△ABC≡△ADC', ['AB=AD', 'AD=AB', 'BC=DC'])).toMatchObject({ at: 1 });
  });
  it('対頂角・錯角・同位角の位置を見分ける', () => {
    expect(checkRule(cross, 'vertical', '∠AOC=∠BOD', [])).toBeNull();
    expect(checkRule(cross, 'vertical', '∠AOC=∠AOD', [])).not.toBeNull();
    const f: Figure = { points: { A: [0, 0], P: [50, 0], B: [100, 0], C: [0, 50], Q: [70, 50], D: [140, 50], T: [30, -50] }, segments: [], lines: ['APB', 'CQD', 'TPQ'] };
    expect(checkRule(f, 'alternate', '∠APQ=∠DQP', ['AB∥CD'])).toBeNull();
    expect(checkRule(f, 'alternate', '∠APQ=∠CQP', ['AB∥CD'])).not.toBeNull();
    expect(checkRule(f, 'correspondingAngle', '∠TPB=∠PQD', ['AB∥CD'])).toBeNull();
    expect(checkRule(f, 'correspondingAngle', '∠TPA=∠PQD', ['AB∥CD'])).not.toBeNull();
  });
  it('斜辺でない辺では直角三角形の合同条件は使えない', () => {
    const f = byId('altitudes').figure;
    expect(checkRule(f, 'rha', '△ABD≡△ACE', ['∠ADB=∠AEC=90°', 'AB=AC', '∠BAD=∠CAE'])).toBeNull();
    expect(checkRule(f, 'rha', '△ABD≡△ACE', ['∠ADB=∠AEC=90°', 'BD=CE', '∠BAD=∠CAE'])).toMatchObject({ at: 1 });
  });
  it('問題文にないことがらを仮定にはできない', () => {
    const p = byId('crossing');
    const root = start(p, 3);
    putRule(root, 'given');
    expect(evaluate(p, root).errors.get(root.id)).toContain('条件ではありません');
  });
  it('穴うめでも、仮定のことがらは最初から埋まっていない', () => {
    for (const p of PROBLEMS) {
      walk(start(p, 1), (n) => { if (n.rule === 'given') expect(n.st).toBeNull(); });
    }
  });
  it('どの段階でも、合同条件は自分でえらぶ', () => {
    for (const p of PROBLEMS) for (const stage of [1, 2, 3] as Stage[]) {
      walk(start(p, stage), (n) => { if (n.st && parse(n.st).kind === 'cong') expect(n.rule, `${p.id} ${stage}`).toBeNull(); });
    }
  });
  it('穴うめでは、そろった3つに合う合同条件だけがえらべる', () => {
    const p = byId('parallelogram');
    const cong = start(p, 1).kids[0];
    cong.kids.forEach((k) => expect(k.st).not.toBeNull());
    expect(whyNotCondition(p, cong, 'sas')).toContain('辺が1組、角が2組');
    expect(whyNotCondition(p, cong, 'asa')).toBeNull();
    const sq = byId('figure-right');
    const c = start(sq, 1).kids[0];
    expect(whyNotCondition(sq, c, 'rhs')).toContain('先に');
    [c.kids[0].st, c.kids[2].st] = ['∠ABC=∠ADC=90°', 'AB=AD'];
    expect(whyNotCondition(sq, c, 'sas')).toContain('間');
    expect(whyNotCondition(sq, c, 'rhs')).toBeNull();
  });
  it('結論そのものを根拠にする循環は認めない', () => {
    const p = byId('crossing');
    const root = start(p, 3);
    putRule(root, 'cpSide');
    putStatement(p, root.kids[0], '△OAC≡△OBD');
    putRule(root.kids[0], 'sss');
    putStatement(p, root.kids[0].kids[0], 'BD=AC');
    expect(evaluate(p, root).errors.get(root.kids[0].kids[0].id)).toContain('いま証明しようとしている');
  });
});

describe('図から読み取る', () => {
  const by = (id: string) => FINDERS.find((f) => f.id === id)!;
  const cross = byId('crossing');
  it('正しくなぞれば、理由つきで見つかる', () => {
    expect(read(cross, [], by('vertical'), ['COA', 'DOB'])).toMatchObject({ found: { st: '∠AOC=∠BOD', rule: 'vertical' } });
    expect(read(byId('numbers'), [], by('sameLength'), ['BA', 'ED'])).toMatchObject({ found: { st: 'AB=DE', kids: [{ rule: 'given' }, { rule: 'given' }] } });
  });
  it('ちがうときは理由を返す', () => {
    expect(read(cross, [], by('vertical'), ['AOC', 'AOD'])).toMatchObject({ error: expect.stringContaining('対頂角') });
    expect(read(cross, [], by('commonSide'), ['AC'])).toMatchObject({ error: expect.stringContaining('両方に入っている辺') });
    expect(read(byId('equilateral'), [], by('addAngle'), ['ACE', 'DCB'])).toMatchObject({ error: expect.stringContaining('いまわかっていることからはいえません') });
  });
  it('残りの角は、大きさまで求まる', () => {
    expect(read(byId('angle-sum'), [], by('angleSum'), ['ACB'])).toMatchObject({ found: { st: '∠ACB=60°' } });
  });
  it('証明しないとわからないことは、読み取りでは見つからない', () => {
    for (const p of PROBLEMS) {
      const known = readable(p);
      for (const s of known) expect(holds(p.figure, s.st), s.st).toBe(true);
      for (const s of readingSteps(p)) expect(known.map((k) => k.st)).toContain(s.st);
      expect(readingSteps(p).length, p.id).toBeGreaterThan(0);
    }
    expect(beyond(cross)).toEqual(['∠OAC=∠OBD', '∠ACO=∠BDO']);
    expect(beyond(byId('two-congruences'))).toContain('∠BAE=∠DAE');
  });
  it('探し方の一覧は、特別な図のほかはどの問題でも同じ', () => {
    const list = (p: Problem) => finderGroups(p).flatMap((g) => g.finders.map((f) => f.id));
    const common = list(cross);
    expect(common).toHaveLength(11);
    for (const p of PROBLEMS) {
      const l = list(p);
      if (p.id !== 'equilateral') expect(l, p.id).toEqual(common);
      for (const s of readingSteps(p)) expect(howToRead(p, s.st, s.rule), s.st).not.toBeNull();
    }
  });
  it('証明したいことそのものは、図から読み取ったことにできない', () => {
    expect(read(byId('iso-base'), [], by('isoBase'), ['ABC', 'ACB'])).toMatchObject({ error: expect.stringContaining('これから証明する') });
  });
  it('残りの角は、角を比べるより先に求める', () => {
    const p = byId('angle-sum');
    expect(readingSteps(p)[0].st).toBe('∠ACB=60°');
expect(readingSteps(p).slice(1).every((x) => x.rule === 'sameValue')).toBe(true);
  });
  it('答えの辺や角は、すべて図のタップで選べる', () => {
    for (const p of PROBLEMS) {
      const f = p.figure;
      for (const shape of ['seg', 'ang'] as const) {
        for (const t of targets(f, shape)) expect(pickAt(f, shape, t.spot, 1)[0], `${p.id} ${t.item}`).toBe(t.item);
      }
      const goals = [
        ...(p.figureGivens ?? []).map(markerOf).flatMap((m) => m.items.map((i) => [m.marker.shape, i] as const)),
        ...readingSteps(p).flatMap((s) => { const h = howToRead(p, s.st, s.rule)!; return h.items.map((i) => [h.finder.shape, i] as const); }),
      ];
      for (const [shape, item] of goals) {
        const at = spotOf(f, shape, item)!;
        expect(at, `${p.id} ${item}`).toBeDefined();
        expect(pickAt(f, shape, at, 1).map((s) => pickKey(f, shape, s))).toContain(pickKey(f, shape, item));
      }
    }
  });
  it('重なっている辺や角は、小さい順に選べる', () => {
    expect(pickAt(byId('two-congruences').figure, 'seg', [120, 50], 1)).toEqual(['AE', 'AC']);
    expect(pickAt(byId('kite').figure, 'ang', [105, 25], 1)).toEqual(['BAC', 'BAD']);
    expect(pickAt(byId('kite').figure, 'seg', [-60, 0], 1)).toEqual([]);
  });
  it('集めていない条件は、図を読むときに使えない', () => {
    const p = byId('parallel');
    expect(read(p, [], by('alternate'), ['OAB', 'ODC'], [])).toHaveProperty('error');
    expect(read(p, [], by('alternate'), ['OAB', 'ODC'], ['AB∥CD'])).toHaveProperty('found');
    expect(stepTo(p, '∠OAB=∠ODC', [], [])).toBe('given');
    expect(stepTo(p, 'OB=OC', [])).toBeNull();
    // 条件がいらないことは、条件を集める前でもいえる
    expect(stepTo(cross, '∠AOC=∠BOD', [], [])).toMatchObject({ finder: { rule: 'vertical' } });
  });
  it('図の印は、意味と場所の両方が合ったときだけ条件になる', () => {
    for (const p of PROBLEMS) {
      for (const st of p.figureGivens ?? []) {
        const { marker, items } = markerOf(st);
        expect(readMark(p, marker, items), st).toBe(st);
        expect(readMark(p, marker, items.toReversed()), st).toBe(st);
        for (const m of MARKERS) if (m !== marker && m.shape === marker.shape) expect(readMark(p, m, [items[0], items[1] ?? items[0]])).not.toBe(st);
        // 本文にも書いてあると、図を読む意味がなくなる
        expect(textParts(p).flatMap((t) => t.sts ?? [])).not.toContain(st);
      }
    }
    expect(readMark(byId('figure-marks'), MARKERS[0], ['OA', 'OC'])).toBeNull();
  });
  it('問題文から、条件と結論を取り出せる', () => {
    for (const p of PROBLEMS) expect(textParts(p).filter((t) => t.goal), p.id).toHaveLength(1);
  });
});

describe('合同条件の仮説を立てる', () => {
  const at = (id: string, tris: string, r: RuleId, placed: string[] = []) => {
    const p = byId(id);
    const root = start(p, 3);
    const c = parse(p.solution.st).kind === 'cong' ? root : (putRule(root, p.solution.rule), root.kids[0]);
    if (c !== root) putStatement(p, c, tris);
    putRule(c, r);
    for (const st of placed) putStatement(p, c.kids.find((k) => !k.st && whyNotStatement(k, st) === null)!, st, readable(p));
    const open = c.kids.find((k) => !k.st)!;
    return hint(p, root, { id: open.id, part: 'st' })!;
  };
  it('証明したいことが必要になる仮説は、行きづまる', () => {
    expect(at('crossing', '△OAC≡△OBD', 'sss', ['OA=OB', 'OC=OD'])).toMatchObject({ stuck: true, ask: expect.stringMatching(/「AC=BD」.*いま証明しようとしていること/) });
  });
  it('いえないことや直角が必要になる仮説も、行きづまる', () => {
    expect(at('numbers', '', 'sss')).toMatchObject({ stuck: true, ask: expect.stringContaining('「AC=DF」') });
    expect(at('crossing', '△OAC≡△OBD', 'rhs')).toMatchObject({ stuck: true, ask: expect.stringContaining('直角') });
  });
  it('うまくいく仮説なら、足りないものを教える', () => {
    expect(at('crossing', '△OAC≡△OBD', 'sas', ['OA=OB', 'OC=OD'])).toMatchObject({ piece: { st: '∠AOC=∠BOD' } });
    // 模範解答とちがう三角形
    expect(at('altitudes', '△ABD≡△ACE', 'rha', ['∠ADB=∠AEC=90°', 'AB=AC'])).toMatchObject({ piece: { st: '∠BAD=∠CAE' } });
  });
  it('入れたものが仮説の3つに合わないときは、入れかえをすすめる', () => {
    const h = at('two-congruences', '△ABE≡△ADE', 'sas', ['BE=DE']);
    expect(h).toMatchObject({ ask: expect.stringContaining('「BE=DE」は、この仮説の3つには') });
    expect(h.stuck).toBeUndefined();
    expect(at('two-congruences', '△ABE≡△ADE', 'sas', ['AB=AD', '∠BAE=∠DAE'])).toMatchObject({ piece: { st: 'AE=AE' } });
  });
  it('対応する順番がちがう三角形では、三角形から見直す', () => {
    const p = byId('crossing');
    const root = start(p, 3);
    putRule(root, 'cpSide');
    putStatement(p, root.kids[0], '△OAC≡△ODB');
    expect(hint(p, root)).toMatchObject({ slot: { part: 'st' }, piece: { st: '△OAC≡△OBD' } });
  });
});

describe('図をなぞる', () => {
  const f = byId('two-congruences').figure;
  const run = (s: string) => [...s].reduce((t, c) => extend(f, t, c), '');
  it('直線の途中で通った点は、三角形の頂点にしない', () => {
    expect(run('BAEC')).toBe('BAC');
    expect(run('AECB')).toBe('ACB');
    expect(run('ABE')).toBe('ABE');
    expect(run('ABCEA')).toBe('ABC');
  });
  it('三角形にならない3点や、線のない3点は使えない', () => {
    expect(whyNotShape(f, 'tri', 'ACE')).toContain('一直線');
    expect(whyNotShape(byId('parallelogram').figure, 'tri', 'ABD')).toContain('結ぶ線');
    expect(whyNotShape(f, 'tri', 'BAC', 'ABC')).toContain('同じ三角形');
  });
});

it('模範解答とちがう道すじでも正解になる', () => {
  const p = byId('altitudes');
  const root = start(p, 3);
  putRule(root, 'cpSide');
  const c = root.kids[0];
  putStatement(p, c, '△ABD≡△ACE');
  putRule(c, 'rha');
  const r = read(p, [], FINDERS.find((f) => f.rule === 'commonAngle')!, ['BAC']);
  if ('error' in r) throw new Error(r.error);
  ['∠ADB=∠AEC=90°', 'AB=AC', '∠BAD=∠CAE'].forEach((s, i) => putStatement(p, c.kids[i], s, [r.found]));
  expect(evaluate(p, root).proven).toBe(true);
});

it('答案の形の証明文になる', () => {
  const text = (id: string) => writeup(byId(id), solveByHints(byId(id), 3)).map((l) => l.text + (l.no ? ` (${l.no})` : ''));
  expect(text('crossing')).toEqual([
    '△OACと△OBDで、',
    '仮定より、OA=OB (1)',
    '対頂角は等しいから、∠AOC=∠BOD (2)',
    '仮定より、OC=OD (3)',
    '(1)、(2)、(3)より、2組の辺とその間の角がそれぞれ等しいから、'.replace(/\((\d)\)/g, (_, n) => '①②③'[n - 1]),
    '△OAC≡△OBD',
    '合同な図形の対応する辺は等しいから、AC=BD',
  ]);
  expect(text('two-congruences')).toMatchInlineSnapshot(`
    [
      "△ABCと△ADCで、",
      "仮定より、AB=AD (1)",
      "仮定より、BC=DC (2)",
      "共通な辺だから、AC=AC (3)",
      "①、②、③より、3組の辺がそれぞれ等しいから、",
      "△ABC≡△ADC",
      "△ABEと△ADEで、",
      "合同な図形の対応する角は等しいから、∠BAE=∠DAE (4)",
      "共通な辺だから、AE=AE (5)",
      "①、④、⑤より、2組の辺とその間の角がそれぞれ等しいから、",
      "△ABE≡△ADE",
      "合同な図形の対応する辺は等しいから、BE=DE",
    ]
  `);
  expect(text('angle-sum')).toMatchInlineSnapshot(`
    [
      "△ABCと△DEFで、",
      "∠ABC=50°、∠DEF=50°より、∠ABC=∠DEF (1)",
      "BC=6cm、EF=6cmより、BC=EF (2)",
      "∠BAC=70°、∠ABC=50°より、三角形の内角の和は180°だから、∠ACB=60°",
      "∠ACB=60°、∠DFE=60°より、∠ACB=∠DFE (3)",
      "①、②、③より、1組の辺とその両端の角がそれぞれ等しいから、",
      "△ABC≡△DEF",
    ]
  `);
  expect(text('equilateral')).toMatchInlineSnapshot(`
    [
      "△ACEと△DCBで、",
      "△ACDは正三角形で、正三角形の辺はすべて等しいから、AC=DC (1)",
      "△ACDは正三角形、△CBEは正三角形で、正三角形の1つの角は60°だから、∠ACD=∠ECB",
      "∠ACD=∠ECBより、等しい角に共通の角をたした角は等しいから、∠ACE=∠DCB (2)",
      "△CBEは正三角形で、正三角形の辺はすべて等しいから、CE=CB (3)",
      "①、②、③より、2組の辺とその間の角がそれぞれ等しいから、",
      "△ACE≡△DCB",
      "合同な図形の対応する辺は等しいから、AE=DB",
    ]
  `);
});

describe('問題文から図をかく', () => {
  const texts = PROBLEMS.filter((p) => !p.figureGivens);
  const conds = (p: Problem) => textParts(p).flatMap((t) => (t.sts ? [t.sts] : []));
  const subsets = <T>(xs: T[]) => Array.from({ length: 2 ** xs.length }, (_, b) => xs.filter((_, i) => b & (1 << i)));

  it.each(texts.map((p) => [p.id, p] as const))('%s：途中の図では、わかった条件だけが成り立つ', (_, p) => {
    const size = (points: Figure['points'], s: string) => dist({ ...p.figure, points }, s);
    const ok = (points: Figure['points'], st: string) => {
      const s = parse(st);
      return s.kind === 'len' ? near(size(points, s.a) / size(p.figure.points, s.a), 1, 0.01) : holds({ ...p.figure, points }, st);
    };
    for (const known of subsets(conds(p))) {
      const points = p.loose!((st) => known.flat().includes(st));
      expect(Object.keys(points).sort()).toEqual(Object.keys(p.figure.points).sort());
      for (const st of conds(p).flat()) expect(ok(points, st), `${known} のとき ${st}`).toBe(known.flat().includes(st));
      // 点の並びはどの形でも同じで、点どうしが近づきすぎない
      for (const l of p.figure.lines ?? []) {
        expect(near(size(points, l[0] + l[1]) + size(points, l[1] + l[2]), size(points, l[0] + l[2]), 0.1), `${known} のとき ${l}`).toBe(true);
      }
      const names = Object.keys(points);
      for (const [i, a] of names.entries()) for (const b of names.slice(i + 1)) expect(size(points, a + b), `${known} のとき ${a}${b}`).toBeGreaterThan(25);
    }
    const all = p.loose!(() => true);
    for (const [c, [x, y]] of Object.entries(p.figure.points)) expect(Math.hypot(all[c][0] - x, all[c][1] - y), c).toBeLessThan(0.1);
  });

  it.each(texts.map((p) => [p.id, p] as const))('%s：最初は何もなく、すべて読むと、もとの図になる', (_, p) => {
    expect(sketch(p, { shapes: [], given: [], goal: false }).points).toEqual({});
    // 「△ABCで」のような形の説明は、タップしなくてよい
    const all = { shapes: [], given: givens(p), goal: true };
    expect(unread(p, all)).toEqual([]);
    const done = sketch(p, all);
    const lines = (f: Figure) => f.segments.map((s) => [...s].sort().join('')).sort();
    expect(Object.keys(done.points).sort()).toEqual(Object.keys(p.figure.points).sort());
    expect(lines(done)).toEqual(lines(p.figure));
    expect(triangles(done).sort()).toEqual(triangles(p.figure).sort());
    // どこまで読んだ図でも、かけない線は出ない
    for (const known of subsets(conds(p))) for (const goal of [false, true]) {
      const f = sketch(p, { shapes: [], given: known.flat(), goal });
      for (const s of f.segments) for (const c of s) expect(f.points[c], s).toBeDefined();
    }
  });

  it('読んだところに出てくる線だけをかく', () => {
    const read = (id: string, r: Partial<Parameters<typeof sketch>[1]>) => sketch(byId(id), { shapes: [], given: [], goal: false, ...r });
    expect(read('numbers', { given: ['AB=5cm'] }).segments).toEqual(['AB']);
    expect(Object.keys(read('numbers', { given: ['AB=5cm'] }).points)).toEqual(['A', 'B']);
    expect(read('numbers', { given: ['∠ABC=60°'] }).segments.sort()).toEqual(['AB', 'BC']);
    expect(read('numbers', { given: ['AB=5cm', 'BC=7cm'] }).segments.sort()).toEqual(['AB', 'BC']);
    expect(read('numbers', { given: ['AB=5cm', 'BC=7cm', '∠ABC=60°'] }).segments.sort()).toEqual(['AB', 'BC', 'CA']);
    expect(read('numbers', { shapes: ['△ABCで'] }).segments.sort()).toEqual(['AB', 'BC', 'CA']);
    const f = read('crossing', { shapes: ['線分ABとCDが点Oで交わり'], given: ['OA=OB'] });
    expect(f.segments.sort()).toEqual(['AB', 'CD']);
    expect(holds(f, 'OA=OB')).toBe(true);
    expect(holds(f, 'OC=OD')).toBe(false);
  });
});

describe('力ごとの練習', () => {
  it.each(PROBLEMS.map((p) => [p.id, p] as const))('%s：合同条件は、1つだけがあてはまる', (_, p) => {
    const t = targetOf(p);
    const facts = t.kids.map((k) => k.st);
    expect(CONDITIONS.filter((id) => whyNotJudge(p, t.st, id, facts) === null)).toEqual([t.rule]);
    // 仮説の練習でも、模範解答の3つで正解になる
    const above = goalsAbove(p, t);
    expect(facts.map((st) => whyNotUse(p, st, above))).toEqual([null, null, null]);
    expect(wayBy(p, t.st, t.rule, above)).not.toBeNull();
    expect(whyNotUse(p, p.solution.st, above)).not.toBeNull();
    // 図からいえることだけでそろう
    for (const k of t.kids) expect(k.rule === 'given' || readable(p).some((r) => r.st === k.st), k.st).toBe(true);
  });
});

describe('どの三角形の合同をいえばよいか', () => {
  it.each(PROBLEMS.map((p) => [p.id, p] as const))('%s：模範解答の三角形なら、書き方をかえても進める', (_, p) => {
    const outer = outerOf(p);
    const [a, b] = outer.st.replaceAll('△', '').split('≡');
    const turn = (t: string) => t[1] + t[2] + t[0];
    expect(whyNotTriangles(p, outer.st)).toBeNull();
    expect(whyNotTriangles(p, `△${turn(b)}≡△${turn(a)}`)).toBeNull();
    expect(whyNotTriangles(p, `△${a}≡△${turn(b)}`)).toMatch('対応する頂点の順');
    expect(wayBy(p, outer.st, outer.rule, goalsAbove(p, outer))).not.toBeNull();
  });
  it('ほかの三角形でも、証明できるなら進める', () => {
    expect(whyNotTriangles(byId('altitudes'), '△ABD≡△ACE')).toBeNull();
  });
  it('証明したいことが出てこない三角形では、進めない', () => {
    expect(whyNotTriangles(byId('two-congruences'), '△ABC≡△ADC')).toMatch('いえません');
    expect(whyNotTriangles(byId('two-congruences'), '△CBE≡△CDE')).toMatch('ほかにあります');
  });
});

describe('点を動かして、条件に合う図にする', () => {
  const movable = PROBLEMS.filter((p) => !p.figureGivens).map((p) => [p.id, p] as const);
  it.each(movable)('%s：ヒントの点を動かせば、どの順でも全部の条件に合う', (_, p) => {
    const all = conditions(p).map((c) => c.st);
    const area = areaOf(poses(p));
    for (const order of [all, all.toReversed()]) {
      let at = begin(p, area);
      const held: string[] = [];
      // 最初から合っている条件はない
      expect(all.filter((st) => fitted(p, at, st, 3))).toEqual([]);
      for (let n = 0; n < 20 && held.length < all.length; n++) {
        const st = order.find((x) => !held.includes(x))!;
        const hint = whereTo(p, at, st, held, area);
        expect(hint, `${st} のヒント`).not.toBeNull();
        const from = at[hint!.point];
        let met: string[] = [];
        for (let k = 1; k <= 12; k++) {
          const to = [0, 1].map((i) => from[i] + ((hint!.to[i] - from[i]) * k) / 12) as [number, number];
          const r = drag(p, at, hint!.point, to, held, all.filter((x) => !held.includes(x)), area);
          at = r.points;
          met = r.met;
        }
        held.push(...met);
        for (const x of held) expect(fitted(p, at, x), `${x} を守る`).toBe(true);
      }
      expect(held.toSorted()).toEqual(all.toSorted());
      // 証明することは、合わせた図でもなりたつ
      if (!p.solution.st.includes('≡')) expect(fitted(p, at, p.solution.st)).toBe(true);
    }
    for (const st of all) expect(() => parse(markedAs(st))).not.toThrow();
  });
  it.each(movable)('%s：いつもなりたつことを、1つだけ選べる', (_, p) => {
    const { answer, choices } = always(p, areaOf(poses(p)));
    expect(choices).toHaveLength(3);
    expect(choices).toContain(answer);
    expect(conditions(p).map((c) => c.st)).not.toContain(answer);
  });
  it.each(movable)('%s：でたらめに動かしたあとでも、ヒントで最後まで進める', (_, p) => {
    let seed = 5;
    const random = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280 - 0.5; };
    const all = conditions(p).map((c) => c.st);
    const area = areaOf(poses(p));
    for (let game = 0; game < 8; game++) {
      let at = begin(p, area);
      const held: string[] = [];
      const go = (c: string, to: [number, number]) => {
        const from = at[c];
        let met: string[] = [];
        for (let k = 1; k <= 12; k++) {
          const r = drag(p, at, c, [from[0] + ((to[0] - from[0]) * k) / 12, from[1] + ((to[1] - from[1]) * k) / 12], held, all.filter((x) => !held.includes(x)), area);
          at = r.points;
          met = r.met;
        }
        held.push(...met);
      };
      for (let n = 0; n < 30 && held.length < all.length; n++) {
        const c = Object.keys(at)[Math.floor((random() + 0.5) * Object.keys(at).length)];
        go(c, [at[c][0] + random() * 160, at[c][1] + random() * 160]);
        const st = all.find((x) => !held.includes(x));
        if (!st) break;
        const hint = whereTo(p, at, st, held, area);
        expect(hint, `${st}（${held.join('、')} のあと）`).not.toBeNull();
        go(hint!.point, hint!.to);
      }
      expect(held.toSorted()).toEqual(all.toSorted());
    }
  });
});
