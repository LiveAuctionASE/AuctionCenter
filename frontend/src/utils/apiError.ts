import { isAxiosError } from 'axios';
export function apiErrorMessage(error: unknown) {
  if (!isAxiosError(error)) return 'Something went wrong. Please try again.';
  if (error.response?.data?.code === 'CURRENT_PASSWORD_INVALID')
    return 'Current password is incorrect.';
  const codes: Record<string, string> = {
    EMAIL_TAKEN: 'An account with this email already exists.',
    LAST_ADMIN: 'Keep at least one active administrator.',
    ACCOUNT_DISABLED: 'Your account is disabled. Contact an administrator.',
    ALREADY_PUBLISHED:
      'This auction has already been published, so it can no longer be changed.',
  };
  const known = codes[error.response?.data?.code];
  if (known) return known;
  const messages: Record<number, string> = {
    400: 'Check the values and try again.',
    401: 'Your session has ended. Please log in again.',
    403: 'You do not have permission for this action.',
    404: 'This item is no longer available.',
    409: 'The information has changed or conflicts with an existing record. Refresh and try again.',
    422: 'Check the values and try again.',
    429: 'Too many requests. Please wait before trying again.',
  };
  return (
    messages[error.response?.status ?? 0] ??
    'Something went wrong. Please try again.'
  );
}

// Only render server validation messages for fields actually present in this form.
export function apiFieldErrors(error: unknown, fields: string[]) {
  const result: Record<string, string> = {};
  if (!isAxiosError(error) || error.response?.status !== 422) return result;
  const errors: unknown = error.response.data?.errors;
  if (!Array.isArray(errors)) return result;
  for (const entry of errors) {
    if (
      entry &&
      typeof entry.field === 'string' &&
      fields.includes(entry.field) &&
      typeof entry.message === 'string'
    ) {
      result[entry.field] = entry.message;
    }
  }
  return result;
}
