import type { ProofNode, Slot, Status } from '../core/proof';
import { rule } from '../core/rules';
import { label, SLOT_LABEL } from '../core/statement';
import { classes } from './classes';

interface Props {
  node: ProofNode;
  sel: Slot | null;
  status: Status;
  onSelect: (slot: Slot) => void;
  onLook: (st: string | null) => void;
  onRemove: () => void;
}

export function TreeNode({ node, ...play }: Props) {
  const { sel, status, onSelect, onLook, onRemove } = play;
  const error = status.errors.get(node.id);
  const picked = (part: Slot['part']) => sel?.id === node.id && sel.part === part;
  const removable = (picked('st') && node.st && !node.lockSt)
    || (picked('why') && node.rule && !node.lockRule && node.rule !== 'given');

  return (
    <li>
      <div className={classes('node', status.done.has(node.id) && 'done', error && 'bad')}>
        <button
          type="button" className={classes('st', !node.st && 'empty', picked('st') && 'picked')}
          data-slot={`${node.id}:st`} aria-pressed={picked('st')}
          onClick={() => onSelect({ id: node.id, part: 'st' })}
          onPointerEnter={() => onLook(node.st)} onPointerLeave={() => onLook(null)}
        >
          {node.kind === 'goal' && <small>結論</small>}
          {node.st ? label(node.st) : node.kind !== 'goal' && SLOT_LABEL[node.kind]}
        </button>
        {(node.st || node.rule) && (
          <button
            type="button" className={classes('why', !node.rule && 'empty', picked('why') && 'picked')}
            data-slot={`${node.id}:why`} aria-pressed={picked('why')}
            onClick={() => onSelect({ id: node.id, part: 'why' })}
          >
            {node.rule ? rule(node.rule).name : 'なぜ？'}
          </button>
        )}
        {removable && <button type="button" className="remove" onClick={onRemove}>はずす</button>}
      </div>
      {error && <p className="error">{error}</p>}
      {node.kids.length > 0 && <ul>{node.kids.map((k) => <TreeNode key={k.id} node={k} {...play} />)}</ul>}
    </li>
  );
}
