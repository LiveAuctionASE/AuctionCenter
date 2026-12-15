import { isAxiosError } from 'axios';
export function apiErrorMessage(error: unknown) {
  if (!isAxiosError(error)) return 'Something went wrong. Please try again.';
  if (error.response?.data?.code === 'CURRENT_PASSWORD_INVALID')
    return 'Current password is incorrect.';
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
