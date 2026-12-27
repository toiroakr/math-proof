import { useState } from 'react';
import { MARKERS, markerOf, readMark, type Marker } from '../core/marks';
import { textParts, type Problem, type TextPart } from '../core/proof';
import { label } from '../core/statement';
import type { Notes } from '../notes';
import { classes } from './classes';
import { NoteList } from './NoteList';
import { Question } from './Question';
import { TraceInput } from './TraceInput';
import { useTrace } from './useTrace';

interface Props { problem: Problem; notes: Notes; onNotes: (n: Notes) => void; onNext: () => void }

/** 条件でも結論でもない部分も、名前や読点の区切りでタップできるようにする。答えの場所を見た目で教えないため */
const chunks = (t: TextPart): TextPart[] => (t.sts || t.goal ? [t]
  : (t.text.match(/[△∠]?[A-Z]+|[^A-Z△∠、。]+|[、。]/g) ?? []).map((text) => ({ text })));

/** ① 問題文と図の印から、わかっている条件と、証明したいことを見つける */
export function ReadConditions({ problem, notes, onNotes, onNext }: Props) {
  const [message, setMessage] = useState('');
  const [marker, setMarker] = useState<Marker | null>(null);
  /** 1: 言葉で手がかり、2: 場所を光らせる、3: なぞる点を光らせる */
  const [level, setLevel] = useState(0);

  const onFigure = problem.figureGivens ?? [];
  const has = (t: TextPart) => !!t.sts?.every((s) => notes.given.includes(s));
  const textLeft = textParts(problem).filter((t) => t.sts && !has(t));
  const figureLeft = onFigure.filter((s) => !notes.given.includes(s));
  const left = textLeft.length + figureLeft.length;
  // ヒントは、文の条件がそろってから図の印に進む。印を読んでいる途中なら、その印を優先する
  const mark = figureLeft.map(markerOf).find((m) => m.marker === marker) ?? figureLeft.map(markerOf)[0];
  const target = textLeft[0]?.text ?? (left ? null : label(problem.solution.st));

  const add = (sts: string[]) => {
    onNotes({ ...notes, given: [...notes.given, ...sts] });
    setMessage(left > 1 ? `見つけました！ ${sts.map(label).join('、')}` : '');
    setLevel(0);
  };

  const tracer = useTrace(
    problem.figure, marker, level === 3 && mark?.marker === marker ? mark.items : null,
    (items) => {
      const st = readMark(problem, marker!, items);
      if (!st) setMessage(marker!.no);
      else if (notes.given.includes(st)) setMessage('それは、もう見つけています。');
      else { add([st]); setMarker(null); }
    },
  );

  const choose = (m: Marker | null) => {
    setMarker(m);
    setMessage('');
    tracer.clear();
    setLevel(level === 2 && m && m === mark?.marker ? 3 : 0);
  };

  const pick = (t: TextPart) => {
    setLevel(0);
    if (!t.sts && !t.goal) {
      setMessage(left
        ? `「${t.text}」だけでは、条件になりません。等しい、平行、中点など、何かがいえるところを探しましょう。`
        : `「${t.text}」ではありません。「〜を証明しなさい」の前を読みましょう。`);
    } else if (t.goal) {
      if (left) setMessage(`「${t.text}」は、これから証明することです。わかっている条件ではありません。`);
      else { setMessage(''); onNotes({ ...notes, goal: true }); }
    } else if (has(t)) {
      setMessage(left ? 'それは、もう見つけています。' : 'それは、わかっている条件のほうです。');
    } else add(t.sts!);
  };

  const askHint = () => {
    setMessage('');
    if (marker && mark) {
      if (marker === mark.marker) { if (!tracer.trace?.next) tracer.clear(); setLevel(3); } else { setMarker(null); tracer.clear(); setLevel(2); }
    } else setLevel(Math.min(2, level + 1));
  };

  const prompt = marker ? marker.ask
    : left ? (onFigure.length
      ? '条件をすべて集めましょう。文はタップ、図の印は下から読み方をえらびます。'
      : '問題文を読んで、わかっている条件をすべてタップしましょう。')
    : notes.goal ? '条件と結論がそろいました。' : '条件はそろいました。では、証明したいことはどれですか？ 問題文からタップしましょう。';
  const clue = !left ? '「〜を証明しなさい」の前を読みましょう。'
    : textLeft.length ? '「＝」や「∥」のほかに、「中点」「二等分線」「垂線」「正三角形」のような言葉も条件になります。'
    : level === 1 ? '図の中に、まだ読んでいない白い印や数値があります。' : `図に「${mark?.marker.name}」があります。`;

  return (
    <main className="play">
      <Question
        problem={problem} marks={notes.given} trace={tracer.trace}
        phrase={(part, key) => chunks(part).map((t, i) => (/^[、。]$/.test(t.text) ? t.text : (
          // 長い文でも途中で折り返せるよう、button ではなく span にする
          <span
            key={`${key}-${i}`} role="button" tabIndex={0} onClick={() => pick(t)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(t); } }}
            className={classes('phrase', 'pick', has(t) && 'cond', t.goal && notes.goal && 'goal', level === 2 && (t.sts || t.goal) && t.text === target && 'glow')}
          >{t.text}</span>
        )))}
      />
      <section className="work panel">
        {notes.goal && <button type="button" className="go" onClick={onNext}>図を読む</button>}
        <div className="talk">
          <p role="status">
            {tracer.error || message || (level && !marker ? clue : prompt)}
            {left > 0 && <small>（あと{left}つ）</small>}
          </p>
          {!notes.goal && <button type="button" className="hint" onClick={askHint}>{level === 1 ? 'もっとヒント' : 'ヒント'}</button>}
          {marker && <button type="button" onClick={() => choose(null)}>読み方をかえる</button>}
        </div>
        {onFigure.length > 0 && left > 0 && (
          <div className="pieces">
            {marker ? <TraceInput tracer={tracer} figure={problem.figure} /> : (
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
