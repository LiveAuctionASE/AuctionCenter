import { useRef, useState } from 'react';
import { apiErrorMessage } from '../../utils/apiError';
export function LogoutButton({ onLogout }: { onLogout?: () => Promise<void> }) {
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  async function logout() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await onLogout?.();
    } catch (failure) {
      setError(apiErrorMessage(failure));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <span>
      <button
        type="button"
        className="link-button"
        disabled={busy}
        aria-busy={busy || undefined}
        onClick={() => void logout()}
      >
        {busy ? 'Logging out…' : 'Log out'}
      </button>
      {error && (
        <span className="field-error" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
