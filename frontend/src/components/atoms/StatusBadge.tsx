import type { ReactNode } from 'react';
import type { AuctionPhase, LotPhase } from '../../utils/lifecycle';

export function StatusBadge({
  tone = 'neutral',
  children,
  dot = false,
}: {
  tone?: 'neutral' | 'success' | 'info' | 'warning' | AuctionPhase | LotPhase;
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
