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
    // extra holds state that is not a form field, such as uploaded photos.
    keepIfSessionEnded(
      error: unknown,
      data: FormData,
      extra: Record<string, string> = {},
    ) {
      if (!userId || !isAxiosError(error) || error.response?.status !== 401)
        return;
      const fields = [...data].filter(
        (entry): entry is [string, string] => typeof entry[1] === 'string',
      );
      const values = { ...Object.fromEntries(fields), ...extra };
      try {
        sessionStorage.setItem(
          storageKey(key),
          JSON.stringify({ userId, values } satisfies Draft),
        );
      } catch {
        // Storage is full or blocked: the save error is still shown.
      }
    },
    clear() {
      sessionStorage.removeItem(storageKey(key));
    },
  };
}
