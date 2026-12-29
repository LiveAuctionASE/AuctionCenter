import type { CatalogueLot } from '../../types/access';
import { StatusBadge } from '../atoms/StatusBadge';

const labels = {
  draft: 'Draft',
  ready: 'Ready for publication',
  published: 'Published',
};
const tones = {
  draft: 'warning',
  ready: 'info',
  published: 'success',
} as const;

export function LotStatusBadge({ status }: { status: CatalogueLot['status'] }) {
  return (
    <StatusBadge tone={tones[status]} dot>
      {labels[status]}
    </StatusBadge>
  );
}
