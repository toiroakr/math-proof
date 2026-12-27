import { useEffect, useSyncExternalStore } from 'react';
import { HomeView } from './components/HomeView';
import { PlayView } from './components/PlayView';
import type { Stage } from './core/proof';
import { PROBLEMS } from './problems';

const subscribe = (f: () => void) => {
  addEventListener('hashchange', f);
  return () => removeEventListener('hashchange', f);
};

export function App() {
  // URL は #問題ID-ステップ（例: #crossing-2）
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  useEffect(() => { scrollTo(0, 0); }, [hash]);

  const m = hash.match(/^#(.+)-([123])$/);
  const problem = m && PROBLEMS.find((p) => p.id === m[1]);
  return problem ? <PlayView key={hash} problem={problem} stage={+m[2] as Stage} /> : <HomeView />;
}
