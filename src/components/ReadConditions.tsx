import { useState } from 'react';
import { MARKERS, markerOf, readMark, type Marker } from '../core/marks';
import { textParts, type Problem, type TextPart } from '../core/proof';
import { label } from '../core/statement';
import type { Notes } from '../notes';
import { classes } from './classes';
import { NoteList } from './NoteList';
import { pickText } from './pickText';
import { Question } from './Question';
import { PickInput } from './PickInput';
import { usePick } from './usePick';

interface Props { problem: Problem; notes: Notes; onNotes: (n: Notes) => void; onNext: () => void }

/** ① 問題文と図の印から、わかっている条件をすべて見つける */
export function ReadConditions({ problem, notes, onNotes, onNext }: Props) {
  const [message, setMessage] = useState('');
  const [marker, setMarker] = useState<Marker | null>(null);
  /** 1: 言葉で手がかり、2: 場所を光らせる、3: タップする場所を光らせる */
  const [level, setLevel] = useState(0);

  const onFigure = problem.figureGivens ?? [];
  const has = (t: TextPart) => !!t.sts?.every((s) => notes.given.includes(s));
  const textLeft = textParts(problem).filter((t) => t.sts && !has(t));
  const figureLeft = onFigure.filter((s) => !notes.given.includes(s));
  const left = textLeft.length + figureLeft.length;
  // ヒントは、文の条件がそろってから図の印に進む。印を読んでいる途中なら、その印を優先する
  const mark = figureLeft.map(markerOf).find((m) => m.marker === marker) ?? figureLeft.map(markerOf)[0];

  const add = (sts: string[]) => {
    onNotes({ ...notes, given: [...notes.given, ...sts] });
    setMessage(left > 1 ? `見つけました！ ${sts.map(label).join('、')}` : '');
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

  const pick = (t: TextPart) => {
    setLevel(0);
    if (!left) return;
    if (t.goal) setMessage(`「${t.text}」は、これから証明することです。わかっている条件ではありません。`);
    else if (!t.sts && onFigure.length && /印|等しい/.test(t.text)) setMessage('どこが等しいかは、図の印を見るとわかります。下から「図の印の読み方」をえらびましょう。');
    else if (!t.sts) setMessage(`「${t.text}」だけでは、条件になりません。等しい、平行、中点など、何かがいえるところを探しましょう。`);
    else if (has(t)) setMessage('それは、もう見つけています。');
    else add(t.sts);
  };

  const askHint = () => {
    setMessage('');
    if (marker && mark) {
      if (marker === mark.marker) { if (level < 3 && !picker.onTrack(mark.items)) picker.clear(); setLevel(3); } else { setMarker(null); picker.clear(); setLevel(2); }
    } else setLevel(Math.min(2, level + 1));
  };

  const prompt = marker ? marker.ask
    : left ? (onFigure.length
      ? '問題文か図から、条件をすべて集めましょう。問題文は、書いてあるところをタップします。'
      : '問題文の、条件が書いてあるところをタップしましょう。')
    : `${notes.given.length}つの条件は、証明の中で理由なしに使えます。`;
  const clue = textLeft.length ? '「＝」や「∥」のほかに、「中点」「二等分線」「垂線」「正三角形」のような言葉も条件になります。'
    : level === 1 ? '図の中に、まだ読んでいない白い印や数値があります。' : `図に「${mark?.marker.name}」があります。`;

  return (
    <main className="play">
      <Question
        problem={problem} marks={notes.given} pick={picker.board}
        phrase={pickText(pick, (t) => classes(has(t) && 'cond', level === 2 && !!t.sts && t.text === textLeft[0]?.text && 'glow'))}
      />
      <section className="work panel">
        <h2 className="title">{left ? 'わかっている条件は？' : '条件がすべてそろいました'}</h2>
        <div className="talk">
          <p role="status">
            {picker.error || message || (level && !marker ? clue : prompt)}
            {left > 0 && <small>（あと{left}つ）</small>}
          </p>
          {left > 0 && <button type="button" className="hint" onClick={askHint}>{level === 1 ? 'もっとヒント' : 'ヒント'}</button>}
          {marker && <button type="button" onClick={() => choose(null)}>読み方をかえる</button>}
        </div>
        {!notes.given.length && !onFigure.length && (
          <p className="example">
            <b>例</b>
            <span>△PQRで、<mark>PQ=PR<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11V4.5a1.5 1.5 0 0 1 3 0V10l5.6 1.2a2 2 0 0 1 1.6 2.3L18.3 19a3 3 0 0 1-3 2.5h-3.6a3 3 0 0 1-2.4-1.2L5.5 15.2a1.5 1.5 0 0 1 2.3-1.9L9 14.5z" /></svg></mark>のとき…</span>
          </p>
        )}
        {!left && <button type="button" className="go" onClick={onNext}>次へ：証明したいことを見つける</button>}
        {onFigure.length > 0 && left > 0 && (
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
        <NoteList problem={problem} notes={notes} />
      </section>
    </main>
  );
}
