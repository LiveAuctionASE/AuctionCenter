import { useAuth } from '../../hooks/useAuth';
import { Alert } from '../molecules/Alert';
export function SessionNotice() {
  const { status, refresh } = useAuth();
  if (status !== 'error') return null;
  return (
    <Alert
      tone="error"
      title="Account service unavailable"
      onRetry={() => void refresh()}
    >
      We could not check your session. Account features are temporarily
      unavailable.
    </Alert>
  );
}
