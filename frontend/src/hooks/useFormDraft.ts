import { useState } from 'react';
import { isAxiosError } from 'axios';
import { useAuth } from './useAuth';
type Draft = { userId: string; values: Record<string, string> };
const storageKey = (key: string) => `livebid.draft:${key}`;
function readDraft(key: string, userId?: string) {
  try {
    const draft = JSON.parse(
      sessionStorage.getItem(storageKey(key)) ?? 'null',
    ) as Draft | null;
    return draft && draft.userId === userId ? draft.values : undefined;
  } catch {
    return undefined;
  }
}
// Keeps what was typed into a form when the login expires during a save, so
// the user can log in again and retry without retyping. The values stay in
// this browser tab only, are shown only to the same user, and are removed
// after a successful save.
export function useFormDraft(key: string) {
  const { user } = useAuth();
  const userId = user?.id;
  const [draft] = useState(() => readDraft(key, userId));
  return {
    draft,
    keepIfSessionEnded(error: unknown, data: FormData) {
      if (!userId || !isAxiosError(error) || error.response?.status !== 401)
        return;
      const values = Object.fromEntries(
        [...data].filter(
          (entry): entry is [string, string] => typeof entry[1] === 'string',
        ),
      );
      sessionStorage.setItem(
        storageKey(key),
        JSON.stringify({ userId, values } satisfies Draft),
      );
    },
    clear() {
      sessionStorage.removeItem(storageKey(key));
    },
  };
}
