import { describe, expect, it } from 'vitest';
import { apiErrorMessage, apiFieldErrors } from '../../src/utils/apiError';
const error = (status: number, data: unknown) => ({
  isAxiosError: true,
  response: { status, data },
});
describe('backend error details', () => {
  it('only accepts 422 messages belonging to the current form', () => {
    expect(
      apiFieldErrors(
        error(422, {
          errors: [
            { field: 'email', message: 'Address rejected by server.' },
            { field: 'roles', message: 'Wrong form' },
            null,
            { field: 'password', message: 123 },
          ],
        }),
        ['email', 'password'],
      ),
    ).toEqual({ email: 'Address rejected by server.' });
    expect(
      apiFieldErrors(error(422, { errors: 'invalid' }), ['email']),
    ).toEqual({});
    expect(apiFieldErrors(error(403, {}), ['email'])).toEqual({});
  });
  it('explains backend conflict codes and throttling', () => {
    expect(apiErrorMessage(error(409, { code: 'LAST_ADMIN' }))).toContain(
      'one active administrator',
    );
    expect(apiErrorMessage(error(409, { code: 'EMAIL_TAKEN' }))).toContain(
      'email already exists',
    );
    expect(apiErrorMessage(error(429, {}))).toContain('Too many requests');
    expect(apiErrorMessage(new Error('offline'))).toContain('Please try again');
  });
});
