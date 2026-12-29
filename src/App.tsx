import { useEffect, useSyncExternalStore } from 'react';
import { HomeView } from './components/HomeView';
import { PlayView } from './components/PlayView';
import { PROBLEMS } from './problems';

const subscribe = (f: () => void) => {
  addEventListener('hashchange', f);
  return () => removeEventListener('hashchange', f);
};

export function App() {
  // URL は #問題ID（例: #crossing）で、読み取りだけなら後ろに /read を付ける。以前の #crossing-2 の形でも開ける
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  useEffect(() => { scrollTo(0, 0); }, [hash]);

  const [name, mode] = hash.slice(1).split('/');
  const id = name.replace(/-[123]$/, '');
  const problem = PROBLEMS.find((p) => p.id === id);
  return problem ? <PlayView key={id} problem={problem} mode={mode === 'read' ? 'read' : 'proof'} /> : <HomeView />;
}
