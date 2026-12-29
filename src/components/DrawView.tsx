import { useEffect, useMemo, useState } from 'react';
import { belongs, cards, drawnFigure, isRightSpot, markedAs, missingLines, type Card } from '../core/draw';
import type { TextPart } from '../core/proof';
import { poses } from '../core/sketch';
import { extend } from '../core/trace';
import { markOf } from '../mode';
import { NO_NOTES } from '../notes';
import { markCleared } from '../progress';
import { classes } from './classes';
import { FigureBoard, type Trace } from './FigureBoard';
import { Bar, Finished, type ViewProps } from './Frame';
import { PickInput } from './PickInput';
import { pickText } from './pickText';
import { Question } from './Question';
import { Restart } from './Restart';
import { usePick } from './usePick';

/**
 * わかっていることを、自分で図にする練習。点は最初から置いてあり、線をひいて、印や数値をかき入れる。
 * draw では情報をカードで見せ、read-draw では、かけることを問題文から自分で見つける
 */
export function DrawView({ problem, mode }: ViewProps) {
  const reading = mode === 'read-draw';
  const all = useMemo(() => cards(problem), [problem]);
  const [lines, setLines] = useState<string[]>([]);
  /** かき終えた情報（問題文での書き方） */
  const [drawn, setDrawn] = useState<string[]>([]);
  const [now, setNow] = useState<string | null>(null);
  const [from, setFrom] = useState('');
  const [message, setMessage] = useState('');
  /** 1: 言葉で手がかり、2: 場所を光らせる */
  const [level, setLevel] = useState(0);
  const [done, setDone] = useState(false);

  const known = useMemo(() => all.filter((c) => drawn.includes(c.part.text)).flatMap((c) => c.part.sts ?? []), [all, drawn]);
  const figure = useMemo(() => drawnFigure(problem, known, lines), [problem, known, lines]);
  const frame = useMemo(() => poses(problem), [problem]);
  const card = all.find((c) => c.part.text === now) ?? null;
  const need = card ? missingLines(figure, card) : [];
  const left = all.filter((c) => !drawn.includes(c.part.text));

  const complete = (c: Card) => {
    const after = [...drawn, c.part.text];
    setDrawn(after);
    setNow(null);
    setLevel(0);
    setMessage(`「${c.name}」を図にかけました！`);
    // 読み取りもする練習では、全部かけたかどうかも自分で決める
    if (!reading && all.every((x) => after.includes(x.part.text))) finish();
  };
  const finish = () => { setDone(true); markCleared(problem.id, markOf(mode)); };

  const drawLine = (s: string) => {
    setFrom('');
    if (!belongs(figure, card!, s)) { setMessage(`${s}は、「${card!.name}」に出てくる線ではありません。`); return; }
    const after = [...lines, s];
    setLines(after);
    setMessage('');
    if (!missingLines({ ...figure, segments: after }, card!).length) {
      setLevel(0);
      if (!card!.spot) complete(card!);
    }
  };
  const goal = level === 2 && need.length ? (need.find((l) => l.includes(from)) ?? need[0]) : null;
  const trace: Trace | null = card && need.length ? {
    draft: [from],
    next: goal ? (from === goal[0] ? goal[1] : from === goal[1] ? goal[0] : goal[0]) : undefined,
    onPoint: (c) => { setMessage(''); setFrom(extend(figure, from, c, 2)); },
    onRelease: () => { if (from.length === 2) drawLine(from); },
  } : null;

  const marking = card && !need.length ? card.spot : undefined;
  const picker = usePick(
    figure, marking ? { shape: marking.shape, count: marking.items.length as 1 | 2 } : null, level === 2 && marking ? marking.items : null,
    () => setMessage(''),
    (items) => {
      picker.clear();
      if (isRightSpot(figure, card!, items)) complete(card!);
      else setMessage(`「${card!.name}」をかくのは、そこではありません。もう一度えらびましょう。`);
    },
    marking?.items,
  );

  const open = (c: Card) => {
    setLevel(0);
    setFrom('');
    picker.clear();
    if (drawn.includes(c.part.text)) { setMessage('それは、もう図にかいてあります。'); return; }
    setMessage('');
    setNow(c.part.text);
    // 線がもう全部あって、印もいらないなら、かき終わっている
    if (!missingLines(figure, c).length && !c.spot) complete(c);
  };
  const tapText = (t: TextPart) => {
    const c = all.find((x) => x.part.text === t.text);
    if (c) open(c);
    else { setLevel(0); setNow(null); setMessage(t.goal ? `「${t.text}」に出てくる線は、ほかのところを読めば全部かけます。` : `「${t.text}」だけでは、図にかけることはありません。`); }
  };
  const check = () => {
    if (left.length) { setNow(null); setLevel(0); setMessage(left.some((c) => !c.part.goal) ? '問題文に、まだ図にかいていないことがあります。もう一度、はじめから読んでみましょう。' : 'わかっていることは、全部かけています。証明したいことに出てくる線は、全部ありますか？'); } else finish();
  };
  const askHint = () => {
    setMessage('');
    if (!card && !left.length) { setMessage('もう全部かけています。'); return; }
    if (level && marking && !picker.onTrack(marking.items)) picker.clear();
    if (level) setFrom('');
    setLevel(Math.min(2, level + 1));
  };
  // 光っている情報を開いたら、続けて線や印の場所も自分で考える
  useEffect(() => { setLevel(0); }, [now]);

  const how = marking ? (marking.shape === 'seg' ? '辺' : '角') : '';
  const prompt = done ? '' : !card ? (reading ? (level ? '「△ABC」「交わる」「＝」「∥」「中点」のように、図にかけるところを探しましょう。' : '問題文で、図にかけるところをタップしましょう。') : level ? '線をひく情報から始めると、かきやすくなります。' : 'どの情報からかきますか？ カードをえらびましょう。')
    : need.length ? (level ? `「${card.name}」には、${need.join('、')}の線が必要です。` : `「${card.name}」に出てくる線をひきましょう。点から点へ、指でなぞります。`)
    : level ? `「${card.name}」は、どの${how}のことですか？ 図の同じ名前のところを探しましょう。`
    : `「${card.name}」を図にかき入れます。${marking!.items.length === 1 ? `その${how}を` : `あてはまる${how}を2つ`}タップしましょう。`;
  const marks = known.map(markedAs);
  const board = { trace: done ? null : trace, pick: done || trace ? null : picker.board };
  const look = (c: Card) => (c.part.goal ? 'card-goal' : c.part.sts ? 'fact' : 'card-shape');

  return (
    <>
      <Bar problem={problem} mode={mode} />
      <main className="play">
        {reading ? (
          <Question
            problem={problem} notes={NO_NOTES} figure={figure} marks={marks} {...board}
            phrase={pickText(tapText, (t) => {
              const c = all.find((x) => x.part.text === t.text);
              const line = t.goal ? 'goal' : t.sts ? 'cond' : 'shape';
              return classes(c && drawn.includes(t.text) && line, c && now === t.text && 'now', !card && level === 2 && c && c === left[0] && 'glow');
            })}
          />
        ) : (
          <section className="question" aria-label="図">
            <figure><FigureBoard figure={figure} frame={frame} marks={marks} {...board} /></figure>
          </section>
        )}
        <section className="work panel">
          {done ? <Finished problem={problem} mode={mode} title="図の完成！">{reading ? '問題文からわかることを、' : 'わかっていることを、'}全部図にかけました。</Finished> : <>
            <h2 className="title">{card ? card.name : reading ? '図にかけることは？' : 'わかっていることを、図にかこう'}</h2>
            <div className="talk">
              <p role="status">{picker.error || message || prompt}</p>
              <button type="button" className="hint" onClick={askHint}>{level === 1 ? 'もっとヒント' : 'ヒント'}</button>
              {card && <button type="button" onClick={() => { setNow(null); setFrom(''); setMessage(''); picker.clear(); }}>ほかの情報にする</button>}
              {reading && !card && <button type="button" onClick={check}>全部かけた</button>}
            </div>
            {!reading && (
              <div className="cards">
                {all.map((c) => (
                  <button
                    key={c.part.text} type="button" aria-pressed={c === card} onClick={() => open(c)}
                    className={classes('piece', look(c), drawn.includes(c.part.text) && 'ok dim', !card && level === 2 && c === left[0] && 'glow')}
                  >{drawn.includes(c.part.text) && '✓ '}{c.name}{c.part.goal && <small>（証明したいこと）</small>}</button>
                ))}
              </div>
            )}
            {trace && (
              <div className="points" role="group" aria-label="点の名前でもえらべます">
                {Object.keys(figure.points).sort().map((c) => (
                  <button
                    key={c} type="button" className={classes('piece point', trace.next === c && 'glow')}
                    onClick={() => { const s = extend(figure, from, c, 2); setMessage(''); if (s.length === 2) drawLine(s); else setFrom(s); }}
                  >{c}</button>
                ))}
              </div>
            )}
            {marking && <div className="pieces"><PickInput picker={picker} /></div>}
          </>}
        </section>
      </main>
      {(drawn.length > 0 || lines.length > 0) && !done && <Restart onRestart={() => { setLines([]); setDrawn([]); setNow(null); setFrom(''); setMessage(''); picker.clear(); }} />}
    </>
  );
}
