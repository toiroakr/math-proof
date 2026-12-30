import { useEffect, useSyncExternalStore } from 'react';
import { HomeView } from './components/HomeView';
import { FindView } from './components/FindView';
import { JudgeView } from './components/JudgeView';
import { LevelView } from './components/LevelView';
import { PlayView } from './components/PlayView';
import { fitsMode, LEVELS, setMode } from './mode';
import { MarkView } from './components/MarkView';
import { MeaningView } from './components/MeaningView';
import { PlanView } from './components/PlanView';
import { PROBLEMS } from './problems';

const subscribe = (f: () => void) => {
  addEventListener('hashchange', f);
  return () => removeEventListener('hashchange', f);
};

export function App() {
  // URL は #問題ID（例: #crossing）で、レベル9以外は後ろに /read のように付ける。レベルの一覧は #level/番号。以前の #crossing-2 の形でも開ける
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  useEffect(() => { scrollTo(0, 0); }, [hash]);

  const [name, kind] = hash.slice(1).split('/');
  const id = name.replace(/-[123]$/, '');
  const problem = PROBLEMS.find((p) => p.id === id);
  const mode = (problem && LEVELS.find((l) => l.id === kind && fitsMode(problem, l.id))?.id) ?? 'all';
  useEffect(() => { if (problem) setMode(mode); }, [problem, mode]);
  const level = name === 'level' ? LEVELS[Number(kind) - 1] : undefined;
  if (level) return <LevelView level={level} />;
  if (!problem) return <HomeView />;
  const View = { read: PlayView, build: PlayView, all: PlayView, mean: MeaningView, 'read-mark': MarkView, find: FindView, 'find-judge': FindView, judge: JudgeView, plan: PlanView }[mode];
  return <View key={`${id}/${mode}`} problem={problem} mode={mode} />;
}
