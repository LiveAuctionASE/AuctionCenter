import { Alert } from './Alert';
// Shown above a form whose entries were kept when the session ended during a save.
export function KeptEntriesNotice() {
  return (
    <Alert tone="success" title="Your entries were kept">
      <p>
        Your session ended before they were saved. Check them and save again.
      </p>
    </Alert>
  );
}
