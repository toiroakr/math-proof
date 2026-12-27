import { useEffect, useMemo, useRef, useState } from 'react';
import { hint, type Hint } from '../core/hint';
import {
  clearRule, clearStatement, evaluate, find, givens, openSlots, putRule, putStatement, STAGES, start,
  textParts, walk, whyNotRule, whyNotStatement, type Problem, type ProofNode, type Slot, type Stage,
} from '../core/proof';
import { rule, type RuleId } from '../core/rules';
import { label, parse } from '../core/statement';
import { circled, writeup } from '../core/writeup';
import { PROBLEMS } from '../problems';
import { markCleared, useCleared } from '../progress';
import { classes } from './classes';
import { extend, whyNotTriangle } from '../core/trace';
import { FigureBoard, type Trace } from './FigureBoard';
import { ProofGraph } from './ProofGraph';
import { useDrag } from './useDrag';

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

function nextStep(problem: Problem, stage: Stage) {
  if (stage < 3) return { href: `#${problem.id}-${stage + 1}`, text: `「${STAGES[stage].name}」でもう一度` };
  const p = PROBLEMS[PROBLEMS.indexOf(problem) + 1];
  return p ? { href: `#${p.id}-1`, text: `次の問題「${p.title}」` } : { href: '#', text: '問題をえらぶ' };
}

export function PlayView({ problem, stage }: { problem: Problem; stage: Stage }) {
  const [root, setRoot] = useState(() => start(problem, stage));
  const [sel, setSel] = useState<Slot | null>(() => openSlots(root)[0] ?? null);
  const [history, setHistory] = useState<ProofNode[]>([]);
  const [message, setMessage] = useState('');
  const [looking, setLooking] = useState<string | null>(null);
  const [nudge, setNudge] = useState<{ hint: Hint; glow: boolean } | null>(null);
  // なぞっている途中の三角形。1回の動きで何点も通るので、最新の値を ref でも持つ
  const [draft, setDraftState] = useState<string[]>(['']);
  const draftNow = useRef(draft);
  const setDraft = (d: string[]) => { draftNow.current = d; setDraftState(d); };
  const cleared = useCleared();

  const status = useMemo(() => evaluate(problem, root), [problem, root]);
  const lines = useMemo(() => writeup(problem, root), [problem, root]);
  const given = useMemo(() => givens(problem), [problem]);
  const selNode = sel && find(root, sel.id);
  const errors = [...status.errors];
  const removable = !!selNode && (sel.part === 'st'
    ? !!selNode.st && !selNode.lockSt
    : !!selNode.rule && !selNode.lockRule);
  const next = nextStep(problem, stage);

  // 問題文の数値は最初から図に書いておく
  const marks = given.filter((s) => /cm$|^∠\w{3}=\d/.test(s));
  const used = new Set<string>();
  walk(root, (n) => {
    if (!n.st) return;
    used.add(n.st);
    if (n.kind !== 'goal' && !status.errors.has(n.id)) marks.push(n.st);
  });

  useEffect(() => { if (status.proven) markCleared(problem.id, stage); }, [status.proven, problem.id, stage]);

  // ピースを置いたら、グラフが見えるところまで動かす
  const placed = useRef(false);
  useEffect(() => {
    if (!placed.current) return;
    placed.current = false;
    document.querySelector('.graph')?.scrollIntoView({ block: 'nearest' });
  }, [root]);

  function show(tree: ProofNode, slot: Slot | null): void {
    setRoot(tree);
    setSel(slot);
    setMessage('');
    setNudge(null);
    setLooking(null);
    setDraft(['']);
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
    const tree = start(problem, stage);
    setHistory([...history, root]);
    show(tree, openSlots(tree)[0]);
  }

  function place(p: Piece, target?: number): void {
    const part = partOf(p);
    let id = target ?? (sel?.part === part && fits(selNode, p) ? sel.id : undefined);
    // 選んでいる場所に入らないピースは、入る空きを探して入れる
    id ??= openSlots(root).find((s) => s.part === part && fits(find(root, s.id), p))?.id;
    if (id === undefined) {
      setMessage(sel?.part === part && selNode ? whyNot(selNode, p)! : 'いま、このピースが入る空きはありません。');
      return;
    }
    const no = whyNot(find(root, id)!, p);
    if (no) { setMessage(no); return; }

    const { tree, node } = edit(id, (n) => ('st' in p ? putStatement(problem, n, p.st) : putRule(n, p.rule)));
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
    if (again && !nudge.glow) setDraft(['']);
    setNudge({ hint: h, glow: again });
    setSel(h.slot);
    setMessage('');
  }

  const { drag, grab, suppressClick } = useDrag<Piece>((p, el) => {
    const slot = el?.closest<HTMLElement>('[data-slot]')?.dataset.slot;
    if (slot) place(p, parseInt(slot, 10));
  });

  const target = nudge?.glow && nudge.hint.piece && 'st' in nudge.hint.piece ? parse(nudge.hint.piece.st) : null;
  const goal = target?.kind === 'cong' ? [target.a, target.b] : null;
  const onTrack = goal && draft.every((t, i) => goal[i].startsWith(t));
  const trace: Trace | null = sel?.part === 'st' && selNode?.kind === 'cong' && !selNode.lockSt && !status.proven ? {
    draft,
    next: onTrack ? goal[draft.length - 1][draft.at(-1)!.length] : undefined,
    onPoint: (c) => {
      const d = draftNow.current;
      setMessage('');
      setDraft([...d.slice(0, -1), extend(problem.figure, d.at(-1)!, c)]);
    },
    onRelease: () => {
      const d = draftNow.current;
      const tri = d.at(-1)!;
      if (tri.length < 3) return;
      const no = whyNotTriangle(problem.figure, tri, d.length === 2 ? d[0] : undefined);
      if (no) {
        setMessage(no);
        setDraft([...d.slice(0, -1), '']);
      } else if (d.length === 1) setDraft([tri, '']);
      else place({ st: `△${d[0]}≡△${tri}` });
    },
  } : null;
  const erase = () => {
    const d = draft.at(-1) || draft.length === 1 ? draft : draft.slice(0, -1);
    setDraft([...d.slice(0, -1), d.at(-1)!.slice(0, -1)]);
  };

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
    >{nameOf(p)}</button>
  );

  const prompt = !openSlots(root).length ? '赤いところを見直して、別のピースに入れかえましょう。'
    : trace ? (draft.length === 1
      ? '合同になりそうな三角形を、図の点をなぞって作りましょう。'
      : `△${draft[0]}と重なる順に、もう1つの三角形をなぞりましょう。`)
    : sel?.part === 'why' ? 'なぜそれがいえるのか、根拠をえらびましょう。' : '空きに入ることがらをえらびましょう。';

  return (
    <>
      <header className="bar">
        <a href="#" className="back">問題一覧</a>
        <h1>{problem.title}</h1>
        <nav aria-label="ステップ">
          {STAGES.map((s) => (
            <a key={s.id} href={`#${problem.id}-${s.id}`} aria-current={s.id === stage ? 'step' : undefined}>
              {s.name}{cleared[problem.id]?.includes(s.id) && <span aria-label="クリア済み"> ✓</span>}
            </a>
          ))}
        </nav>
      </header>

      <main className={classes('play', drag && 'dragging')}>
        <section className={classes('question', trace && 'trace')} aria-label="問題">
          <p className="text">
            {textParts(problem).map((t, i) => (t.st
              ? <button key={i} {...handlers({ st: t.st })} className="phrase">{t.text}</button>
              : t.text))}
          </p>
          <FigureBoard figure={problem.figure} marks={marks} focus={looking ?? (status.proven || draft.join('') ? null : selNode?.st)} trace={trace} />
        </section>

        <section className="work" aria-label="証明ツリー">
          <p className="lead">{STAGES[stage - 1].lead}</p>
          <ProofGraph
            root={root} sel={sel} status={status} onLook={setLooking}
            onSelect={(slot) => { setSel(slot); setLooking(null); setMessage(''); setDraft(['']); }}
          />
          {errors.length > 0 && (
            <ul className="errors" role="status">
              {errors.map(([id, msg]) => <li key={id}><b>{label(find(root, id)!.st!)}</b>：{msg}</li>)}
            </ul>
          )}
          {status.proven && (
            <div className="clear" role="status">
              <strong>証明完成！</strong>
              <span>仮定から結論まで、すべてつながりました。</span>
              <a className="primary" href={next.href}>{next.text}</a>
            </div>
          )}
        </section>

        <section className="answer" aria-label="証明文">
          <h2>証明文</h2>
          {lines.map((l, i) => <p key={i}><span>{l.text}</span>{l.no && <b>…{circled(l.no)}</b>}</p>)}
        </section>
      </main>

      {!status.proven && (
        <aside className={classes('tray', sel?.part === 'why' ? 'for-why' : 'for-st')} aria-label="ピース">
          <div className="talk">
            <p role="status">{message || nudge?.hint.ask || prompt}</p>
            <button type="button" onClick={askHint}>{nudge?.hint.piece && !nudge.glow ? 'もっとヒント' : 'ヒント'}</button>
            {removable && <button type="button" onClick={remove}>はずす</button>}
            <button type="button" disabled={!history.length} onClick={undo}>もどす</button>
            <button type="button" disabled={!history.length} onClick={reset}>最初から</button>
          </div>
          <div className="pieces">
            <div className="facts">
              {trace ? (
                <>
                  <h2>図の点をなぞるか、点の名前をえらぶ</h2>
                  <div className="built" aria-live="polite">
                    <span className={classes('one', draft.length === 1 && 'now')}>△{draft[0].padEnd(3, '＿')}</span>
                    ≡
                    <span className={classes('two', draft.length === 2 && 'now')}>△{(draft[1] ?? '').padEnd(3, '＿')}</span>
                  </div>
                  <div>
                    {Object.keys(problem.figure.points).sort().map((c) => (
                      <button
                        key={c} type="button" className={classes('piece point', trace.next === c && 'glow')}
                        onClick={() => { trace.onPoint(c); trace.onRelease(); }}
                      >{c}</button>
                    ))}
                    <button type="button" className="piece erase" disabled={!draft.join('')} onClick={erase}>1つ消す</button>
                  </div>
                </>
              ) : (
                <>
                  <h2>問題文から</h2>
                  <div>{given.map((st) => button({ st }))}</div>
                  <h2>図から考える</h2>
                  <div>{problem.pieces.map((st) => button({ st }))}</div>
                </>
              )}
            </div>
            <div className="reasons">
              <h2>根拠</h2>
              <div>{problem.rules.map((r) => button({ rule: r }))}</div>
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
