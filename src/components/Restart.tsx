import { useState } from 'react';

/** 集めたことが消えるので、もう一度たしかめてから実行する */
export function Restart({ onRestart }: { onRestart: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return <div className="restart"><button type="button" onClick={() => setAsking(true)}>この問題をはじめからやり直す</button></div>;
  }
  return (
    <div className="restart" role="group" aria-label="やり直しの確認">
      <p>集めたことと、組み立て途中の証明が消えます。クリアの記録（✓）は残ります。</p>
      <button type="button" className="yes" onClick={onRestart}>消してやり直す</button>
      <button type="button" autoFocus onClick={() => setAsking(false)}>やめる</button>
    </div>
  );
}
