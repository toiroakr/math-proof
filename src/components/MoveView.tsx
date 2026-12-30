import { useMemo, useState } from 'react';
import type { XY } from '../core/figure';
import { always, areaOf, begin, conditions, drag, holds, markedAs, measure, whereTo } from '../core/move';
import type { TextPart } from '../core/proof';
import { poses } from '../core/sketch';
import { parse } from '../core/statement';
import { markOf } from '../mode';
import { NO_NOTES } from '../notes';
import { markCleared } from '../progress';
import { classes } from './classes';
import { FigureBoard, type Move } from './FigureBoard';
import { Bar, Finished, type ViewProps } from './Frame';
import { pickText } from './pickText';
import { Question } from './Question';
import { Restart } from './Restart';

/**
 * 条件に合っていない図を、点を指で動かして、条件に合わせる練習。
 * 条件がどういう意味かを手で確かめ、合わせたあとの図から、証明することに自分で気づく。
 * read-draw では、どんな条件があるかも、問題文から自分で見つける
 */
export function MoveView({ problem, mode }: ViewProps) {
  const reading = mode === 'read-draw';
  const all = useMemo(() => conditions(problem), [problem]);
  const area = useMemo(() => areaOf(poses(problem)), [problem]);
  const first = useMemo(() => begin(problem, area), [problem, area]);
  const quiz = useMemo(() => always(problem, area), [problem, area]);
  // 図をどこまで動かしても、枠と大きさは変えない
  const frame = useMemo(() => [problem.figure, { ...problem.figure, points: { p: [area.x[0], area.y[0]] as XY, q: [area.x[1], area.y[1]] as XY } }], [problem, area]);

  const [points, setPoints] = useState(first);
  /** 合わせ終わった条件。このあとは、どの点を動かしても守られる */
  const [held, setHeld] = useState<string[]>([]);
  /** 指をはなせば合う条件 */
  const [near, setNear] = useState<string[]>([]);
  /** 問題文から見つけた条件 */
  const [found, setFound] = useState<string[]>(reading ? [] : all.map((c) => c.st));
  const [grip, setGrip] = useState<string | null>(null);
  const [moved, setMoved] = useState(false);
  const [message, setMessage] = useState('');
  /** 1: 言葉で手がかり、2: 動かす点と行き先を見せる */
  const [level, setLevel] = useState(0);
  const [hint, setHint] = useState<Move['hint']>(null);
  const [done, setDone] = useState(false);

  const met = [...held, ...near];
  const listed = all.filter((c) => found.includes(c.st));
  const next = listed.find((c) => !met.includes(c.st));
  const fitted = held.length === all.length;
  const figure = { ...problem.figure, points };
  const nameOf = (sts: string[]) => all.filter((c) => sts.includes(c.st)).map((c) => `「${c.name}」`).join('');
  const calm = () => { setLevel(0); setHint(null); };

  const move: Move = {
    held: grip,
    hint,
    onStart: (c) => { setGrip(c); setMessage(''); },
    onMove: (c, to) => {
      const r = drag(problem, points, c, to, held, listed.map((x) => x.st).filter((st) => !held.includes(st)), area);
      setPoints(r.points);
      setNear(r.met);
      setMoved(true);
    },
    onEnd: () => {
      setGrip(null);
      if (near.length) {
        setHeld([...held, ...near]);
        setMessage(`${nameOf(near)}に合いました！`);
        setNear([]);
        calm();
      } else if (hint) setHint(null);
    },
  };

  const finish = () => { setDone(true); calm(); markCleared(problem.id, markOf(mode)); };
  const choose = (st: string) => {
    calm();
    if (st === quiz.answer) { finish(); return; }
    setMessage(holds(problem, points, st, 2) ? `いまはたまたま「${st}」に見えますが、点を動かすと、ちがってきます。ためしてみましょう。`
      : `いまの図では、${measure(problem, points, st)}です。「${st}」は、いつもはなりたちません。`);
  };
  const tapText = (t: TextPart) => {
    calm();
    const mine = all.filter((c) => c.part.text === t.text);
    if (!mine.length) { setMessage(t.goal ? `「${t.text}」は、これから証明することです。わかっていることを探しましょう。` : `「${t.text}」には、図を合わせる条件はありません。`); return; }
    if (found.includes(mine[0].st)) { setMessage(`${nameOf(mine.map((c) => c.st))}は、もう見つけています。`); return; }
    setFound([...found, ...mine.map((c) => c.st)]);
    setMessage(`見つけました！ ${mine[0].means}`);
  };
  const check = () => {
    calm();
    if (next) setMessage(`「${next.name}」に、まだ合っていません。`);
    else if (!fitted) setMessage('問題文に、まだ図に入れていない条件があります。もう一度、はじめから読んでみましょう。');
    else finish();
  };
  const askHint = () => {
    setMessage('');
    const to = Math.min(2, level + 1);
    setLevel(to);
    if (to === 2 && next) setHint(whereTo(problem, points, next.st, held, area));
  };
  const restart = () => {
    setPoints(first); setHeld([]); setNear([]); setFound(reading ? [] : all.map((c) => c.st));
    setMoved(false); setMessage(''); calm(); setDone(false);
  };

  const asking = fitted && !reading;
  const { answer } = quiz;
  const goal = problem.solution.st;
  const text = next ? (level === 2 ? (hint ? `点${hint.point}を、黄色い丸のところまで動かしてみましょう。` : '図の点を、いろいろ動かしてみましょう。') : level ? next.means : moved || held.length ? `次は「${next.name}」に合わせましょう。どの点から動かしてもかまいません。` : 'この図は、まだ条件に合っていません。点を指で動かして、合わせましょう。')
    : asking ? (level ? (level === 2 ? `「${answer}」に注目して、点を動かしてみましょう。` : '点を大きく動かして、長さや角をくらべてみましょう。') : '条件に合ったまま、図はまだ動かせます。点を動かしながら考えましょう。')
    : reading && fitted && level ? 'もう全部合っています。「全部合わせた」を押しましょう。'
    : level ? '「＝」「∥」「中点」「垂線」「二等分線」のような、わかっていることを探しましょう。' : '問題文で、わかっていることをタップしましょう。';
  const marks = [...met.map(markedAs), ...(done ? [answer] : [])];
  const lost = level === 2 && !next ? all.find((c) => !found.includes(c.st)) : null;
  const board = { marks, move, frame, focus: done || (asking && level === 2) ? answer : null };

  return (
    <>
      <Bar problem={problem} mode={mode} />
      <main className="play">
        {reading ? (
          <Question
            problem={problem} notes={NO_NOTES} figure={figure} {...board}
            phrase={pickText(tapText, (t) => classes(
              all.some((c) => c.part.text === t.text && found.includes(c.st)) && 'cond',
              !!lost && lost.part.text === t.text && 'glow',
            ))}
          />
        ) : (
          <section className="question" aria-label="図">
            <figure><FigureBoard figure={figure} {...board} /></figure>
          </section>
        )}
        <section className="work panel">
          {done ? (
            <Finished problem={problem} mode={mode} title={reading ? '条件に合う図の完成！' : '見つけました！'}>
              {`点を動かしても、いつも「${answer}」です。${parse(goal).kind === 'cong' ? `△${goal.slice(1).split('≡').join('と')}も、いつもぴったり重なります。` : ''}条件には書いていないのに、必ずそうなります。そのわけを説明するのが、証明です。`}
            </Finished>
          ) : <>
            <h2 className="title">{asking ? '条件には書いていないのに、いつもなりたつのは？' : '図を、条件に合わせよう'}</h2>
            <div className="talk">
              <p role="status">{message || text}</p>
              <button type="button" className="hint" onClick={askHint}>{level === 1 ? 'もっとヒント' : 'ヒント'}</button>
              {reading && <button type="button" onClick={check}>全部合わせた</button>}
            </div>
            {asking && (
              <div className="pieces"><div><div>
                {quiz.choices.map((st) => <button key={st} type="button" className={classes('piece fact', level === 2 && st === answer && 'glow')} onClick={() => choose(st)}>{st}</button>)}
              </div></div></div>
            )}
          </>}
          {!done && !asking && (
            <ul className="conds" aria-label="図を合わせる条件">
              {listed.map((c) => (
                <li key={c.st} className={classes(met.includes(c.st) && 'met', level > 0 && c === next && 'wanted')}>
                  <b>{c.name}</b>
                  <small>{moved && !met.includes(c.st) && measure(problem, points, c.st)}</small>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
      {(moved || (reading && found.length > 0)) && !done && <Restart onRestart={restart} />}
    </>
  );
}
