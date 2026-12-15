import type { ReactNode } from 'react';
import { Alert } from './Alert';
import { LoadingState } from './LoadingState';
import { apiErrorMessage } from '../../utils/apiError';
export function DataState({
  loading,
  error,
  retry,
  children,
}: {
  loading: boolean;
  error?: unknown;
  retry: () => void;
  children: ReactNode;
}) {
  if (loading) return <LoadingState />;
  if (error !== undefined)
    return (
      <Alert
        tone="error"
        title="Could not load this information"
        onRetry={retry}
      >
        {apiErrorMessage(error)}
      </Alert>
    );
  return <>{children}</>;
}
