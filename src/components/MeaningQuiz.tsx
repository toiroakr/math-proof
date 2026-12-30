import { useState } from 'react';
import { choicesFor, type Meaning } from '../meanings';
import { classes } from './classes';

interface Props {
  meaning: Meaning;
  onRight: () => void;
  /** 図で見せる、いま選んだこと */
  onLook: (st: string | null) => void;
}

/** 1つの条件だけを見て、そこから何がいえるかを答える */
export function MeaningQuiz({ meaning, onRight, onLook }: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  /** 1: ことばの意味、2: 答えを光らせる */
  const [level, setLevel] = useState(0);
  const wrong = meaning.wrong.find((w) => w.st === picked);

  const choose = (st: string) => {
    setLevel(0);
    if (st === meaning.answer) { onLook(null); onRight(); return; }
    setPicked(st);
    onLook(st);
  };
  const askHint = () => { setPicked(null); onLook(null); setLevel(Math.min(2, level + 1)); };

  return (
    <>
      <p className="given">{meaning.name}</p>
      <h2 className="title">この条件から、何がいえる？</h2>
      <div className="talk">
        <p role="status">{wrong ? wrong.why : level ? meaning.means : '図でそう見えるだけで、いえないことも混ざっています。'}</p>
        <button type="button" className="hint" onClick={askHint}>{level === 1 ? 'もっとヒント' : 'ヒント'}</button>
      </div>
      <div className="choices">
        {choicesFor(meaning).map((st) => (
          <button key={st} type="button" className={classes('piece fact', st === picked && 'no', level === 2 && st === meaning.answer && 'glow')} onClick={() => choose(st)}>{st}</button>
        ))}
      </div>
    </>
  );
}
