import { useEffect, useState } from 'react';

type Result<T> = {
  requestId: string;
  data?: T;
  error?: unknown;
};

// Loads data for a key, such as an id, and loads again when the key changes.
// Pass a function defined outside the component, so it stays the same.
export function useAsyncData<T>(
  key: string,
  load: (key: string) => Promise<T>,
) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T>>();
  const requestId = `${key}:${attempt}`;

  useEffect(() => {
    let ignore = false;
    load(key).then(
      (data) => {
        if (!ignore) setResult({ requestId, data });
      },
      (error: unknown) => {
        if (!ignore) setResult({ requestId, error });
      },
    );
    return () => {
      ignore = true;
    };
  }, [key, load, requestId]);

  const isCurrent = result?.requestId === requestId;

  // Loads again while the current data stays on screen, so forms on the page
  // keep what was typed. Resolves to false, and keeps the data, if it fails.
  async function refresh() {
    try {
      const data = await load(key);
      setResult((current) =>
        current?.requestId === requestId ? { requestId, data } : current,
      );
      return true;
    } catch {
      return false;
    }
  }

  return {
    data: isCurrent ? result.data : undefined,
    error: isCurrent ? result.error : undefined,
    isLoading: !isCurrent,
    retry: () => setAttempt((count) => count + 1),
    refresh,
  };
}
