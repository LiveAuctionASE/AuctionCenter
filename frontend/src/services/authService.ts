import { isAxiosError } from 'axios';
import type {
  LoginDetails,
  RegisterDetails,
  ResetPasswordDetails,
  User,
} from '../types/auth';
import { apiClient } from './apiClient';

export type AuthErrorCode =
  'invalid-credentials' | 'email-taken' | 'invalid-token';

// The pages show a specific message for these errors and a general one for
// anything else, such as the backend being unreachable.
export class AuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode) {
    super(code);
    this.name = 'AuthError';
    this.code = code;
  }
}

// Turns the response status the backend uses for a known problem into an
// AuthError. The statuses are proposals; agree on them with the backend team.
function toAuthError(error: unknown, status: number, code: AuthErrorCode) {
  if (isAxiosError(error) && error.response?.status === status) {
    return new AuthError(code);
  }
  return error;
}

export async function login(details: LoginDetails): Promise<User> {
  try {
    return (await apiClient.post<User>('/auth/login', details)).data;
  } catch (error) {
    throw toAuthError(error, 401, 'invalid-credentials');
  }
}

export async function register(details: RegisterDetails): Promise<User> {
  try {
    return (await apiClient.post<User>('/auth/register', details)).data;
  } catch (error) {
    throw toAuthError(error, 409, 'email-taken');
  }
}

// The backend should answer the same way whether or not the account exists,
// so the page does not reveal which email addresses are registered.
export async function requestPasswordReset(email: string): Promise<void> {
  await apiClient.post('/auth/forgot-password', { email });
}

export async function resetPassword(
  details: ResetPasswordDetails,
): Promise<void> {
  try {
    await apiClient.post('/auth/reset-password', details);
  } catch (error) {
    throw toAuthError(error, 400, 'invalid-token');
  }
}
