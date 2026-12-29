import { useEffect, useState } from 'react';
import { CONDITIONS, targetOf, whyNotJudge } from '../core/hypothesis';
import { statementKey } from '../core/figure';
import type { Solution } from '../core/proof';
import { finderGroups, read, stepTo, type Finder } from '../core/reading';
import { reasonName, rule, type RuleId } from '../core/rules';
import { label } from '../core/statement';
import { markOf } from '../mode';
import { allRead } from '../notes';
import { markCleared } from '../progress';
import { classes } from './classes';
import { Bar, Finished, type ViewProps } from './Frame';
import { PickInput } from './PickInput';
import { Question } from './Question';
import { Restart } from './Restart';
import { usePick } from './usePick';

/**
 * 問題文も図もわかっているところから、合同をいうのに足りない辺や角を、図から見つける練習。
 * find-judge では、そのあと、使える合同条件もえらぶ
 */
export function FindView({ problem, mode }: ViewProps) {
  const notes = allRead(problem);
  const { given } = notes;
  const target = targetOf(problem);
  const judging = mode === 'find-judge';
  const [found, setFound] = useState<Solution[]>([]);
  const [finder, setFinder] = useState<Finder | null>(null);
  const [message, setMessage] = useState('');
  /** 1: 言葉で手がかり、2: 探し方を光らせる、3: タップする場所を光らせる */
  const [level, setLevel] = useState(0);
  const [answer, setAnswer] = useState<RuleId | null>(null);

  const facts = [...given, ...found.map((s) => s.st)];
  const has = (st: string) => facts.some((f) => statementKey(problem.figure, f) === statementKey(problem.figure, st));
  const want = target.kids.find((k) => !has(k.st));
  const step = want ? stepTo(problem, want.st, found) : null;
  const next = step === 'given' ? null : step;
  const done = judging ? answer !== null : !want;
  useEffect(() => { if (done) markCleared(problem.id, markOf(mode)); }, [done, problem.id, mode]);

  const picker = usePick(
    problem.figure, finder, level === 3 && next && finder?.id === next.finder.id ? next.items : null,
    () => setMessage(''),
    (items) => {
      const r = read(problem, found, finder!, items);
      if ('error' in r) { setMessage(r.error); return; }
      setFound([...found, r.found]);
      setMessage(`見つけました！ ${label(r.found.st)}（${reasonName(r.found.rule, r.found.st)}）`);
      setFinder(null);
      picker.clear();
      setLevel(0);
    },
  );
  const choose = (f: Finder | null) => {
    setFinder(f);
    setMessage('');
    picker.clear();
    setLevel(level === 2 && f && f.id === next?.finder.id ? 3 : 0);
  };
  const judge = (id: RuleId) => {
    const no = whyNotJudge(problem, target.st, id, facts);
    if (no) { setLevel(0); setMessage(no); } else setAnswer(id);
  };
  const askHint = () => {
    setMessage('');
    if (finder && next) {
      if (finder.id === next.finder.id) { if (level < 3 && !picker.onTrack(next.items)) picker.clear(); setLevel(3); } else { setFinder(null); picker.clear(); setLevel(2); }
    } else setLevel(Math.min(2, level + 1));
  };

  const [a, b] = target.st.split('≡');
  const prompt = finder ? finder.ask
    : level === 1 && next ? rule(next.finder.rule).ask
    : level === 2 && next ? `「${next.finder.name}」で探してみましょう。`
    : level && judging ? '等しい辺と角は、それぞれ何組そろいましたか？ 位置も見ましょう。'
    : judging ? '足りないものを図から探しましょう。3つそろったと思ったら、合同条件をえらびます。'
    : '合同をいうのに、あと何が等しければいいですか？ 図から探しましょう。';

  return (
    <>
      <Bar problem={problem} mode={mode} />
      <main className="play">
        <Question problem={problem} notes={notes} marks={facts} pick={done ? null : picker.board} focus={done ? target.st : null} />
        <section className="work panel">
          {done ? (
            <Finished problem={problem} mode={mode} title={judging ? '正解！' : '見つかりました！'}>
              {judging ? `「${rule(answer!).because}」から、${target.st}がいえます。` : `これで、${target.st}をいうのに必要なものがそろいました。`}
            </Finished>
          ) : <>
            <h2 className="title">{a}と{b}で、等しいところは？</h2>
            <div className="talk">
              <p role="status">{picker.error || message || prompt}</p>
              <button type="button" className="hint" onClick={askHint}>{level === 1 ? 'もっとヒント' : 'ヒント'}</button>
              {finder && <button type="button" onClick={() => choose(null)}>探し方をかえる</button>}
            </div>
            <div className="pieces">
              {finder ? <PickInput picker={picker} /> : <>
                {finderGroups(problem).map((g) => (
                  <div key={g.title}>
                    <h2>{g.title}</h2>
                    <div>{g.finders.map((f) => <button key={f.id} type="button" onClick={() => choose(f)} className={classes('piece reason', level === 2 && f.id === next?.finder.id && 'glow')}>{f.name}</button>)}</div>
                  </div>
                ))}
                {judging && (
                  <div>
                    <h2>そろったら、合同条件をえらぶ</h2>
                    <div>{CONDITIONS.map((id) => <button key={id} type="button" onClick={() => judge(id)} className={classes('piece fact', level === 2 && !want && id === target.rule && 'glow')}>{rule(id).name}</button>)}</div>
                  </div>
                )}
              </>}
            </div>
          </>}
          <div className="notes">
            <section>
              <h2>わかっていること</h2>
              <ul>
                {given.map((st) => <li key={st}><b>{label(st)}</b><span>条件</span></li>)}
                {found.map((s) => <li key={s.st}><b>{label(s.st)}</b><span>{reasonName(s.rule, s.st)}</span></li>)}
              </ul>
            </section>
          </div>
        </section>
      </main>
      {found.length > 0 && !done && <Restart onRestart={() => { setFound([]); choose(null); setLevel(0); }} />}
    </>
  );
}
