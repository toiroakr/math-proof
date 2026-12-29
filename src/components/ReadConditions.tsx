import { useState } from 'react';
import { MARKERS, markerOf, readMark, type Marker } from '../core/marks';
import type { TextPart } from '../core/proof';
import { settledShapes, unread } from '../core/sketch';
import { label } from '../core/statement';
import type { CollectProps } from '../notes';
import { classes } from './classes';
import { GivenList } from './NoteList';
import { pickText } from './pickText';
import { lineOf, Question } from './Question';
import { PickInput } from './PickInput';
import { usePick } from './usePick';

/** 問題文を読んで、図をかきながら条件を見つける。図に条件が書いてある問題では、印も読む。集め残しがあっても、いつでもほかのブロックへ移れる */
export function ReadConditions({ problem, notes, onNotes, blocks }: CollectProps) {
  const [message, setMessage] = useState('');
  const [marker, setMarker] = useState<Marker | null>(null);
  /** 1: 言葉で手がかり、2: 場所を光らせる、3: タップする場所を光らせる */
  const [level, setLevel] = useState(0);

  const onFigure = problem.figureGivens ?? [];
  const textLeft = unread(problem, notes);
  const figureLeft = onFigure.filter((s) => !notes.given.includes(s));
  const left = textLeft.length + figureLeft.length;
  // ヒントは、文の条件がそろってから図の印に進む。印を読んでいる途中なら、その印を優先する
  const mark = figureLeft.map(markerOf).find((m) => m.marker === marker) ?? figureLeft.map(markerOf)[0];

  const add = (sts: string[], shapes: string[] = []) => {
    const after = { ...notes, given: [...notes.given, ...sts], shapes: [...notes.shapes, ...shapes] };
    const auto = settledShapes(problem, after).filter((t) => !shapes.includes(t) && !settledShapes(problem, notes).includes(t));
    onNotes(after);
    setMessage(sts.length
      ? `見つけました！ ${sts.map(label).join('、')}${auto.length ? `。これで${auto.map((t) => `「${t}」`).join('')}も決まりました。` : ''}`
      : '読み取ったところまで、図をかきました。');
    setLevel(0);
  };

  const picker = usePick(
    problem.figure, marker, level === 3 && mark?.marker === marker ? mark.items : null,
    () => setMessage(''),
    (items) => {
      const st = readMark(problem, marker!, items);
      if (!st) setMessage(marker!.no);
      else if (notes.given.includes(st)) setMessage('それは、もう見つけています。');
      else { add([st]); setMarker(null); picker.clear(); }
    },
  );

  const choose = (m: Marker | null) => {
    setMarker(m);
    setMessage('');
    picker.clear();
    setLevel(level === 2 && m && m === mark?.marker ? 3 : 0);
  };

  const line = lineOf(problem, notes);
  const pick = (t: TextPart) => {
    setLevel(0);
    if (t.goal) setMessage(`「${t.text}」は、これから証明することです。まだわかっていません。`);
    else if (!t.sts && onFigure.length && /印|等しい/.test(t.text)) setMessage('どこが等しいかは、図の印を見るとわかります。下から「図の印の読み方」をえらびましょう。');
    else if (!t.sts && !t.draws) setMessage(`「${t.text}」だけでは、図も条件も決まりません。図の形や、等しい、平行、中点などが書いてあるところを探しましょう。`);
    else if (line(t)) setMessage('それは、もう読み取っています。');
    else add(t.sts ?? [], t.sts ? [] : [t.text]);
  };

  const askHint = () => {
    if (!left) { setMessage('問題文からわかることは、もう全部読み取っています。'); return; }
    setMessage('');
    if (marker && mark) {
      if (marker === mark.marker) { if (level < 3 && !picker.onTrack(mark.items)) picker.clear(); setLevel(3); } else { setMarker(null); picker.clear(); setLevel(2); }
    } else setLevel(Math.min(2, level + 1));
  };

  const prompt = marker ? marker.ask
    : onFigure.length ? '問題文か図から、条件を集めましょう。問題文は、書いてあるところをタップします。'
    : '問題文をタップすると、わかったところまで図ができていきます。';
  const clue = textLeft.length ? '「＝」や「∥」のほかに、「中点」「二等分線」「垂線」「正三角形」のような言葉も条件になります。'
    : level === 1 ? '図の中に、まだ読んでいない白い印や数値があります。' : `図に「${mark?.marker.name}」があります。`;

  return (
    <main className="play">
      <Question
        problem={problem} notes={notes} marks={notes.given} pick={picker.board}
        phrase={pickText(pick, (t) => classes(line(t), level === 2 && t.text === textLeft[0]?.text && 'glow'))}
      />
      <section className="work panel">
        {blocks}
        <h2 className="title">{onFigure.length ? '問題文と図からわかることは？' : '問題文からわかることは？'}</h2>
        <div className="talk">
          <p role="status">
            {picker.error || message || (level && left && !marker ? clue : prompt)}
          </p>
          <button type="button" className="hint" onClick={askHint}>{level === 1 ? 'もっとヒント' : 'ヒント'}</button>
          {marker && <button type="button" onClick={() => choose(null)}>読み方をかえる</button>}
        </div>
        {!notes.given.length && !notes.shapes.length && !onFigure.length && (
          <p className="example">
            <b>例</b>
            <span>△PQRで、<mark>PQ=PR<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11V4.5a1.5 1.5 0 0 1 3 0V10l5.6 1.2a2 2 0 0 1 1.6 2.3L18.3 19a3 3 0 0 1-3 2.5h-3.6a3 3 0 0 1-2.4-1.2L5.5 15.2a1.5 1.5 0 0 1 2.3-1.9L9 14.5z" /></svg></mark>のとき…</span>
          </p>
        )}
        {onFigure.length > 0 && (
          <div className="pieces">
            {marker ? <PickInput picker={picker} /> : (
              <div>
                <h2>図の印の読み方</h2>
                <div>
                  {MARKERS.map((m) => (
                    <button
                      key={m.id} type="button" onClick={() => choose(m)}
                      className={classes('piece reason', level === 2 && !textLeft.length && m === mark?.marker && 'glow')}
                    >{m.name}</button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        <GivenList problem={problem} notes={notes} />
      </section>
    </main>
  );
}
