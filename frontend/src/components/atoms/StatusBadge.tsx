import type { ReactNode } from 'react';
import type { AuctionLifecycle } from '../../types/auction';
import type { LotPhase } from '../../utils/lifecycle';

export function StatusBadge({
  tone = 'neutral',
  children,
  dot = false,
}: {
  tone?:
    'neutral' | 'success' | 'info' | 'warning' | AuctionLifecycle | LotPhase;
  dot?: boolean;
  children: ReactNode;
}) {
  return (
    <span
      className={`status-badge status-badge-${tone}${dot ? ' status-badge-dot' : ''}`}
    >
      {children}
    </span>
  );
}
