import type { ReactNode } from 'react';
import { Button } from '../atoms/Button';

type AlertProps = {
  tone: 'error' | 'success';
  title: string;
  children?: ReactNode;
  onRetry?: () => void;
  isRetrying?: boolean;
};

// Errors are announced right away; success messages politely.
export function Alert({
  tone,
  title,
  children,
  onRetry,
  isRetrying = false,
}: AlertProps) {
  return (
    <div
      className={`alert alert-${tone}`}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <strong>{title}</strong>
      {children}
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} isLoading={isRetrying}>
          Try again
        </Button>
      )}
    </div>
  );
}
