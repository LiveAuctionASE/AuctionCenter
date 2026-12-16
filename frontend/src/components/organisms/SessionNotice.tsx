import { useAuth } from '../../hooks/useAuth';
import { Alert } from '../molecules/Alert';
export function SessionNotice() {
  const { user, status, refresh } = useAuth();
  if (status !== 'error') return null;
  return (
    <Alert
      tone="error"
      title="Account service unavailable"
      onRetry={() => void refresh()}
    >
      {user
        ? 'We could not check your session. Your signed-in state and unsaved changes have been kept. Please try again.'
        : 'We could not check your session. Account features are temporarily unavailable.'}
    </Alert>
  );
}
