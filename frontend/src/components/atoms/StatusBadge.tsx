import type { ReactNode } from 'react';
// A short lifecycle label, such as "Open for bidding". The text says it all;
// the colour only repeats it.
export function StatusBadge({
  tone,
  children,
}: {
  tone: string;
  children: ReactNode;
}) {
  return (
    <span className={`status-badge status-badge-${tone}`}>{children}</span>
  );
}
