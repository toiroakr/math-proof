import { useEffect, useSyncExternalStore } from 'react';
import { HomeView } from './components/HomeView';
import { DrawView } from './components/DrawView';
import { FindView } from './components/FindView';
import { JudgeView } from './components/JudgeView';
import { PlayView } from './components/PlayView';
import { fitsMode, STEPS } from './mode';
import { PlanView } from './components/PlanView';
import { PROBLEMS } from './problems';

const subscribe = (f: () => void) => {
  addEventListener('hashchange', f);
  return () => removeEventListener('hashchange', f);
};

export function App() {
  // URL は #問題ID（例: #crossing）で、練習なら後ろに /read のように種類を付ける。以前の #crossing-2 の形でも開ける
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  useEffect(() => { scrollTo(0, 0); }, [hash]);

  const [name, kind] = hash.slice(1).split('/');
  const id = name.replace(/-[123]$/, '');
  const problem = PROBLEMS.find((p) => p.id === id);
  if (!problem) return <HomeView />;
  const mode = STEPS.find((x) => x.id === kind && fitsMode(problem, x.id))?.id ?? 'all';
  const View = { read: PlayView, build: PlayView, all: PlayView, draw: DrawView, 'read-draw': DrawView, find: FindView, 'find-judge': FindView, judge: JudgeView, plan: PlanView }[mode];
  return <View key={`${id}/${mode}`} problem={problem} mode={mode} />;
}
