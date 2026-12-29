import { useEffect, useMemo, useRef, useState } from 'react';
import { statementKey } from '../core/figure';
import { hint, type Hint } from '../core/hint';
import {
  clearRule, clearStatement, evaluate, find, isGiven, openSlots, putRule, putStatement, PLAY_STAGE, start, whyNotCondition,
  walk, whyNotRule, whyNotStatement, type Problem, type ProofNode, type Slot,
} from '../core/proof';
import { CONDITIONS } from '../core/hypothesis';
import { finderGroups, isReadingRule, read, readable, stepTo, type Finder } from '../core/reading';
import { checkRule, reasonName, rule, type RuleId } from '../core/rules';
import { sketch } from '../core/sketch';
import { label, parse } from '../core/statement';
import { isDrawn } from '../core/trace';
import { writeup } from '../core/writeup';
import { PROBLEMS } from '../problems';
import type { CollectProps } from '../notes';
import { markCleared } from '../progress';
import { BLOCK_NAME, type Block } from './Blocks';
import { classes } from './classes';
import { PickInput } from './PickInput';
import { ProofGraph } from './ProofGraph';
import { ProofText, type Phase } from './ProofText';
import { Question } from './Question';
import { TraceInput } from './TraceInput';
import { useDrag } from './useDrag';
import { usePick } from './usePick';
import { useTrace } from './useTrace';

type Piece = { st: string } | { rule: RuleId };

const partOf = (p: Piece): Slot['part'] => ('st' in p ? 'st' : 'why');
const nameOf = (p: Piece) => ('st' in p ? label(p.st) : rule(p.rule).name);
const samePiece = (a: Piece, b: Piece) => ('st' in a ? 'st' in b && a.st === b.st : 'rule' in b && a.rule === b.rule);
const whyNot = (n: ProofNode, p: Piece) => ('st' in p ? whyNotStatement(n, p.st) : whyNotRule(n, p.rule));
const fits = (n: ProofNode | null, p: Piece) => !!n && whyNot(n, p) === null;

/** 空きがなくなったのに完成していないとき、入れかえる場所を選んでおく */
function slotToFix(problem: Problem, tree: ProofNode): Slot | null {
  const [id] = evaluate(problem, tree).errors.keys();
  const n = id === undefined ? null : find(tree, id);
  return n && { id: n.id, part: n.lockSt ? 'why' : 'st' };
}

function nextStep(problem: Problem) {
  const p = PROBLEMS[PROBLEMS.indexOf(problem) + 1];
  return p ? { href: `#${p.id}`, text: `次の問題「${p.title}」` } : { href: '#', text: '問題をえらぶ' };
}

/** ボタンを押したときの、パズルと証明文の切りかえ。動いている途中なら最後までとばす */
const NEXT_PHASE: Record<Phase, Phase> = { puzzle: 'toText', toText: 'text', text: 'toPuzzle', toPuzzle: 'puzzle' };

interface Props extends CollectProps { onOpen: (b: Block) => void }

/**
 * 証明したいことから逆向きに、証明のツリーを組む。合同条件は仮説としてえらび、足りないものを図から探して埋める。
 * 仮説が合っているかは教えない。行きづまったら、自分で見直す
 */
export function BuildTree({ problem, notes, onNotes, blocks, onOpen }: Props) {
  const [root, setRoot] = useState(() => start(problem, PLAY_STAGE));
  const [sel, setSel] = useState<Slot | null>(() => openSlots(root)[0] ?? null);
  const [history, setHistory] = useState<ProofNode[]>([]);
  const [message, setMessage] = useState('');
  /** 完成したあと、証明文とパズルの対応を見せるために光らせるノード */
  const [lit, setLit] = useState<string[]>([]);
  /** 完成したあと、パズルと証明文のどちらを見せているか */
  const [phase, setPhase] = useState<Phase>('puzzle');
  /** 手元にないことがらを、図の辺や角をタップして書いているところか */
  const [proving, setProving] = useState(false);
  /** 図からいえることを探しているところか。finder は、えらんだ探し方 */
  const [wantsSearch, setSearching] = useState(false);
  const [chosen, setFinder] = useState<Finder | null>(null);
  /** 行きづまって見直した仮説 */
  const [tried, setTried] = useState<string[]>([]);
  const [looking, setLooking] = useState<string | null>(null);
  const [nudge, setNudge] = useState<{ hint: Hint; glow: boolean } | null>(null);

  const status = useMemo(() => evaluate(problem, root), [problem, root]);
  const lines = useMemo(() => writeup(problem, root), [problem, root]);
  // 使えるのは、自分で集めたものだけ
  const { given } = notes;
  const found = notes.found.map((f) => f.st);
  const reasons = [...CONDITIONS, ...problem.rules.filter((id) => !isReadingRule(id) && !CONDITIONS.includes(id))];
  const same = (a: string) => (b: string) => statementKey(problem.figure, a) === statementKey(problem.figure, b);
  const inHand = (st: string) => [...given, ...found].find(same(st));
  /** 手元にないことがらを、どこで見つけるか。prove は、合同を示してはじめていえること */
  const whereIs = (st: string): 'given' | 'figure' | 'prove' => (isGiven(problem, st) ? 'given'
    : readable(problem).some((r) => same(st)(r.st)) ? 'figure' : 'prove');
  const want = nudge?.glow && nudge.hint.piece && 'st' in nudge.hint.piece ? nudge.hint.piece.st : null;
  const target = want ? parse(want) : null;
  /** いまかけている図。さわれるのは、読み取ったところだけ */
  const seen = useMemo(() => sketch(problem, notes), [problem, notes]);
  /** △≡△ や等しい辺・角を、いまの図の上で選べるか */
  const drawn = (st: string) => {
    const s = parse(st);
    if (s.kind !== 'cong' && s.kind !== 'seg' && s.kind !== 'ang') return true;
    const shape = s.kind === 'cong' ? 'tri' : s.kind;
    return isDrawn(seen, shape, s.a) && isDrawn(seen, shape, s.b);
  };
  const whither = () => {
    if (!want || inHand(want)) return null;
    if (target!.kind === 'cong') return drawn(want) ? null : 'given';
    const where = whereIs(want);
    return !drawn(want) || (where === 'figure' && step === 'given') ? 'given' : where;
  };
  /** 図からいうために、次に見つけること */
  const step = want && !inHand(want) ? stepTo(problem, want, notes.found, given) : null;
  const missing = whither();
  // 先に問題文を読むことになったら、探すのをやめて、問題文へのボタンを見せる
  const searching = wantsSearch && missing !== 'given';
  const finder = searching ? chosen : null;
  const selNode = sel && find(root, sel.id);
  let above: ProofNode | null = null;
  walk(root, (n, path) => { if (n.id === sel?.id) above = path.at(-1) ?? null; });
  /** いま入れようとしているところの、合同条件の仮説 */
  const hypo = above as ProofNode | null;
  const inHypo = !!hypo?.rule && CONDITIONS.includes(hypo.rule);
  const errors = [...status.errors];
  const removable = !!selNode && (sel.part === 'st'
    ? !!selNode.st && !selNode.lockSt
    : !!selNode.rule && !selNode.lockRule && !isReadingRule(selNode.rule));
  const next = nextStep(problem);

  const marks = [...given, ...found];
  const used = new Set<string>();
  walk(root, (n) => {
    if (!n.st) return;
    used.add(n.st);
    if (n.kind !== 'goal' && !status.errors.has(n.id)) marks.push(n.st);
  });

  useEffect(() => { if (status.proven) markCleared(problem.id, PLAY_STAGE); }, [status.proven, problem.id]);

  // 横に長い手札の外にあっても、ヒントで光ったピースが見えるようにする
  useEffect(() => {
    if (nudge?.glow) document.querySelector('.tray .piece.glow')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [nudge]);

  // ピースを置いたら、グラフが見えるところまで動かす
  const placed = useRef(false);
  const figure = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!placed.current) return;
    placed.current = false;
    figure.current?.scrollIntoView({ block: 'nearest' });
    document.querySelector('.graph')?.scrollIntoView({ block: 'nearest' });
  }, [root]);

  function show(tree: ProofNode, slot: Slot | null): void {
    setRoot(tree);
    setSel(slot);
    setMessage('');
    setNudge(null);
    setLooking(null);
    setLit([]);
    stopInput();
  }

  /** core の操作はツリーを直接書きかえるので、複製に対して行う */
  function edit(id: number, change: (n: ProofNode) => void): { tree: ProofNode; node: ProofNode } {
    const tree = structuredClone(root);
    const node = find(tree, id)!;
    change(node);
    setHistory([...history, root]);
    return { tree, node };
  }

  function undo(): void {
    const last = history.at(-1);
    if (!last) return;
    setHistory(history.slice(0, -1));
    show(last, openSlots(last)[0] ?? null);
  }

  function reset(): void {
    const tree = start(problem, PLAY_STAGE);
    setHistory([...history, root]);
    show(tree, openSlots(tree)[0]);
  }

  function place(p: Piece, target?: number, cards = notes.found): void {
    const part = partOf(p);
    let id = target ?? (sel?.part === part && fits(selNode, p) ? sel.id : undefined);
    // 選んでいる場所に入らないピースは、入る空きを探して入れる
    id ??= openSlots(root).find((s) => s.part === part && fits(find(root, s.id), p))?.id;
    if (id === undefined) {
      setMessage(sel?.part === part && selNode ? whyNot(selNode, p)! : 'いま、このピースが入る空きはありません。');
      return;
    }
    const at = find(root, id)!;
    const no = whyNot(at, p) ?? ('rule' in p ? whyNotCondition(problem, at, p.rule) : null);
    if (no) { setMessage(no); return; }

    const { tree, node } = edit(id, (n) => ('st' in p ? putStatement(problem, n, p.st, cards) : putRule(n, p.rule)));
    const open = openSlots(tree);
    const inside = new Set<number>();
    walk(node, (n) => inside.add(n.id));
    placed.current = true;
    show(tree, open.find((s) => inside.has(s.id)) ?? open[0] ?? slotToFix(problem, tree));
  }

  function remove(): void {
    if (!sel) return;
    const { tree } = edit(sel.id, sel.part === 'st' ? clearStatement : clearRule);
    show(tree, sel);
  }

  function askHint(): void {
    const h = hint(problem, root, sel);
    if (!h) {
      setMessage('すべて埋まっています。赤いところを見直してみましょう。');
      return;
    }
    const again = nudge?.hint.slot.id === h.slot.id && nudge.hint.slot.part === h.slot.part;
    if (again && !tracer.trace?.next) tracer.clear();
    if (again && finder && step && step !== 'given') {
      if (finder.id !== step.finder.id) { setFinder(null); picker.clear(); } else if (!picker.onTrack(step.items)) picker.clear();
    }
    setNudge({ hint: h, glow: again });
    setSel(h.slot);
    setMessage('');
  }

  const { drag, grab, suppressClick } = useDrag<Piece>((p, el) => {
    const slot = el?.closest<HTMLElement>('[data-slot]')?.dataset.slot;
    if (slot) place(p, parseInt(slot, 10));
  });

  // 「△≡△」の空きは、図をなぞって作る
  const tracing = sel?.part === 'st' && selNode?.kind === 'cong' && !selNode.lockSt && !status.proven;
  const tracer = useTrace(
    seen,
    tracing,
    target?.kind === 'cong' && !missing ? [target.a, target.b] : null,
    ([a, b]) => place({ st: `△${a}≡△${b}` }),
  );
  // 合同を示してはじめていえることは、図の辺や角をタップして自分で書く
  const shape = sel?.part === 'st' && !selNode?.lockSt && (selNode?.kind === 'seg' || selNode?.kind === 'ang') ? selNode.kind : null;
  const picking = proving && !!shape && missing !== 'given';
  const picker = usePick(
    seen, searching ? finder : picking ? { shape: shape!, count: 2 } : null,
    searching ? (step && step !== 'given' && step.finder.id === finder?.id ? step.items : null) : missing === 'prove' && target?.kind === shape && target && 'b' in target ? [target.a, target.b] : null,
    () => setMessage(''),
    (items) => {
      if (searching) { discover(items); return; }
      const [a, b] = items;
      const written = shape === 'seg' ? `${a}=${b}` : `∠${a}=∠${b}`;
      const st = inHand(written) ?? problem.pieces.find(same(written)) ?? written;
      const where = inHand(st) ? null : whereIs(st);
      if (where === 'given') setMessage('それは、合同を使わなくてもわかっています。「問題文からわかること」に集めてから使いましょう。');
      else if (where === 'figure') setMessage('それは、合同を使わなくてもいえます。「図から探す」で見つけましょう。');
      else place({ st });
    },
  );
  /** 図から見つけたことを集め、いまの空きに合うなら、そのまま入れる */
  function discover(items: string[]): void {
    const r = read(problem, notes.found, finder!, items, given);
    if ('error' in r) { setMessage(r.error); return; }
    const all = [...notes.found, r.found];
    const { st } = r.found;
    onNotes({ ...notes, found: all });
    const kids = hypo?.kids.map((k) => (k.id === sel?.id ? st : k.st)) ?? [];
    const good = inHypo && fits(selNode, { st }) && !checkRule(problem.figure, hypo!.rule!, hypo!.st!, kids);
    if (good) place({ st }, sel!.id, all);
    else { stopInput(); setSearching(!!nudge?.glow); }
    setMessage(`見つけました！ ${label(st)}（${reasonName(r.found.rule, st)}）`);
  }
  function rethink(): void {
    setTried([...tried, hypo!.st! + hypo!.rule!]);
    setSel({ id: hypo!.id, part: 'why' });
    stopInput();
    setNudge(null);
    setMessage('仮説を見直しましょう。使えるものは、残しておきます。ほかの合同条件ならどうですか？');
  }
  function stopInput(): void {
    tracer.clear();
    picker.clear();
    setProving(false);
    setSearching(false);
    setFinder(null);
  }
  useEffect(() => { if (tracing || picking || finder) figure.current?.scrollIntoView({ block: 'nearest' }); }, [tracing, picking, finder]);

  /** 押す・ドラッグする・図で光らせる、の共通の動き */
  const handlers = (p: Piece) => ({
    type: 'button' as const,
    onClick: () => { if (!suppressClick()) place(p); },
    onPointerDown: (e: React.PointerEvent) => grab(e, p),
    onPointerEnter: () => { if ('st' in p) setLooking(p.st); },
    onPointerLeave: () => setLooking(null),
  });
  const button = (p: Piece) => (
    <button
      key={nameOf(p)} {...handlers(p)}
      className={classes(
        'piece', 'st' in p ? 'fact' : 'reason',
        !fits(selNode, p) && 'dim',
        'st' in p && used.has(p.st) && 'used',
        nudge?.glow && nudge.hint.piece && samePiece(nudge.hint.piece, p) && 'glow',
      )}
    >{nameOf(p)}{'rule' in p && selNode?.st && tried.includes(selNode.st + p.rule) && <small>（見直した仮説）</small>}</button>
  );

  const settled = selNode && (sel.part === 'st' ? selNode.lockSt : selNode.lockRule);
  const prompt = !openSlots(root).length ? '赤いところを見直して、別のピースに入れかえましょう。'
    : settled ? 'ここは決まっています。空いているところをえらびましょう。'
    : tracing ? (tracer.draft.length === 1
      ? '合同になりそうな三角形を、図でなぞりましょう。'
      : `△${tracer.draft[0]}と重なる順に、もう1つをなぞりましょう。`)
    : sel?.part === 'why' && selNode?.lockKids ? 'そろった3つを見て、どの合同条件が使えるかえらびましょう。'
    : sel?.part === 'why' && selNode?.st && parse(selNode.st).kind === 'cong' ? 'いまわかっていることから、使えそうな合同条件の仮説を立てましょう。ちがっていたら、あとで見直せます。'
    : sel?.part === 'why' ? 'なぜそれがいえるのか、根拠をえらびましょう。'
    : searching ? (finder ? finder.ask : '図の中で、何を探しますか？')
    : picking ? `合同を使って等しいといいたい${shape === 'seg' ? '辺' : '角'}を、図で2つタップしましょう。`
    : ![...given, ...found].some((st) => fits(selNode, { st }) && !used.has(st)) ? (inHypo ? `「${rule(hypo!.rule!).name}」をいうのに、あと何が等しければいいですか？ それは、いえそうですか？` : 'ここに入るものを、問題文や図から探しましょう。')
    : inHypo ? `「${rule(hypo!.rule!).name}」をいうための3つを、入れていきましょう。` : 'わかっていることから、えらびましょう。';
  const lack = missing === 'given' ? (want && !drawn(want) ? 'それは、まだ図にかいていません。問題文を読みましょう。' : 'それは、まだ集めていません。問題文からわかることを探しましょう。')
    : missing === 'figure' ? (searching ? null : '足りないものは、合同を使わなくても、図からいえます。')
    : missing === 'prove' && !picking ? 'それは、条件や図だけではいえません。合同を使って示しましょう。' : null;
  /** わかっていることを並べる。いまの空きに入るものを先にする */
  const source = (b: 'given' | 'figure', title: string, sts: string[], more: string, onMore: () => void) => (
    <section className={b}>
      <h2>{title}</h2>
      <div>
        {[...sts].sort((x, y) => Number(fits(selNode, { st: y })) - Number(fits(selNode, { st: x }))).map((st) => button({ st }))}
        <button type="button" className={classes('piece more', missing === b && 'glow')} onClick={onMore}>{more}</button>
      </div>
    </section>
  );
  const finders = finderGroups(problem).map((g) => (
    <section key={g.title}>
      <h2>{g.title}</h2>
      <div>
        {g.finders.map((f) => (
          <button
            key={f.id} type="button" onClick={() => { setFinder(f); setMessage(''); picker.clear(); }}
            className={classes('piece reason', !!nudge?.glow && !!step && step !== 'given' && step.finder.id === f.id && 'glow')}
          >{f.name}</button>
        ))}
      </div>
    </section>
  ));

  return (
    <>
      <main className={classes('play', drag && 'dragging')}>
        <Question
          ref={figure} problem={problem} notes={notes} marks={marks} trace={tracer.trace} pick={picker.board}
          focus={looking ?? (status.proven || tracer.draft.join('') ? null : selNode?.st)}
        />

        <section className="work" aria-label="証明の組み立て">
          {blocks}
          <p className="lead">証明したいことから逆向きに「それをいうには何が必要？」と考えて、証明を組み立てましょう。</p>
          <ProofGraph
            root={root} printed={problem.figureGivens ?? []} sel={status.proven ? null : sel} status={status} lit={lit} onLook={setLooking}
            covered={phase === 'text'} moving={phase === 'toText' || phase === 'toPuzzle'}
            cover={status.proven && <ProofText lines={lines} phase={phase} onPhase={setPhase} lit={lit} onLight={setLit} />}
            onSelect={(slot) => {
              const key = `${slot.id}:${slot.part}`;
              if (status.proven) { setLit(lit.includes(key) ? [] : [key]); return; }
              setSel(slot); setLooking(null); setMessage(''); stopInput();
            }}
          >
            {status.proven && (
              <button type="button" className="turn" onClick={() => setPhase(NEXT_PHASE[phase])}>
                {phase === 'puzzle' ? '証明文にする' : phase === 'text' ? 'パズルにもどす' : 'とばす'}
              </button>
            )}
            <button type="button" disabled={!history.length} onClick={reset}>証明を消す</button>
            {removable && <button type="button" onClick={remove}>はずす</button>}
          </ProofGraph>
          {errors.length > 0 && (
            <ul className="errors" role="status">
              {errors.map(([id, msg]) => <li key={id}><b>{label(find(root, id)!.st!)}</b>：{msg}</li>)}
            </ul>
          )}
          {status.proven && phase === 'puzzle' && <p className="tip">「証明文にする」を押すと、このパズルがそのまま証明文に変わります。</p>}
          {phase === 'text' && <p className="tip">気になるところをタップしてから「パズルにもどす」を押すと、パズルのどこにあたるかがわかります。</p>}
          {status.proven && (
            <div className="clear" role="status">
              <strong>証明完成！</strong>
              <span>条件から証明したいことまで、すべてつながりました。</span>
              <a className="primary" href={next.href}>{next.text}</a>
            </div>
          )}
        </section>
      </main>

      {!status.proven && (
        <aside className={classes('tray', sel?.part === 'why' ? 'for-why' : 'for-st')} aria-label="ピース">
          <div className="talk">
            <p role="status">{message || tracer.error || picker.error || lack || (!searching && !picking && nudge?.hint.ask) || prompt}</p>
            <button type="button" className="hint" onClick={askHint}>{nudge?.hint.piece && !nudge.glow ? 'もっとヒント' : 'ヒント'}</button>
            {picking || searching ? <button type="button" onClick={() => { setMessage(''); if (finder) { setFinder(null); picker.clear(); } else stopInput(); }}>{finder ? '探し方をかえる' : 'やめる'}</button>
              : <button type="button" disabled={!history.length} onClick={undo}>もどす</button>}
          </div>
          <div className="pieces">
            {tracing ? <>
              <TraceInput tracer={tracer} figure={seen} />
              {missing === 'given' && <button type="button" className="piece more glow" onClick={() => onOpen('given')}>問題文を読む</button>}
            </> : picking || finder ? <PickInput picker={picker} /> : searching ? <div className="sources search">{finders}</div> : (
              <div className="sources">
                {source('given', BLOCK_NAME.given, given, given.length ? '問題文を読み直す' : '問題文を読む', () => onOpen('given'))}
                {source('figure', '図からいえること', found, '図から探す', () => { setMessage(''); setSearching(true); })}
                {shape && (
                  <section>
                    <h2>どちらにもないとき</h2>
                    <div>{inHypo && <button type="button" className={classes('piece more', nudge?.hint.stuck && 'glow')} onClick={rethink}>仮説を見直す</button>}<button type="button" className={classes('piece more', missing === 'prove' && 'glow')} onClick={() => { setMessage(''); setProving(true); }}>合同を使って示す</button></div>
                  </section>
                )}
              </div>
            )}
            <div className="reasons">
              <h2>根拠</h2>
              <div>{reasons.map((r) => button({ rule: r }))}</div>
            </div>
          </div>
        </aside>
      )}

      {drag && (
        <div className={classes('ghost piece', 'st' in drag.item ? 'fact' : 'reason')} style={{ left: drag.x, top: drag.y }}>
          {nameOf(drag.item)}
        </div>
      )}
    </>
  );
}
