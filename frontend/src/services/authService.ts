import { isAxiosError } from 'axios';
import type {
  AuthResponse,
  LoginDetails,
  RegisterDetails,
  ResetPasswordDetails,
  User,
} from '../types/auth';
import { apiClient, clearAccessToken, setAccessToken } from './apiClient';

export type AuthErrorCode =
  'invalid-credentials' | 'account-disabled' | 'email-taken' | 'invalid-token';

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
// AuthError. The statuses follow the backend README (backend/README.md).
function toAuthError(error: unknown, status: number, code: AuthErrorCode) {
  if (isAxiosError(error) && error.response?.status === status) {
    return new AuthError(code);
  }
  return error;
}

export async function login(details: LoginDetails): Promise<User> {
  try {
    const { data } = await apiClient.post<AuthResponse>('/auth/login', details);
    setAccessToken(data.accessToken);
    return data.user;
  } catch (error) {
    if (
      isAxiosError(error) &&
      error.response?.data?.code === 'ACCOUNT_DISABLED'
    )
      throw new AuthError('account-disabled');
    throw toAuthError(error, 401, 'invalid-credentials');
  }
}

export async function register(details: RegisterDetails): Promise<User> {
  try {
    const { data } = await apiClient.post<AuthResponse>(
      '/auth/register',
      details,
    );
    setAccessToken(data.accessToken);
    return data.user;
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
    clearAccessToken();
  } catch (error) {
    throw toAuthError(error, 400, 'invalid-token');
  }
}

export async function logout(): Promise<void> {
  try {
    await apiClient.post('/auth/logout');
  } catch (error) {
    if (!isAxiosError(error) || error.response?.status !== 401) throw error;
  }
  clearAccessToken();
}
export async function updateAccount(details: {
  name: string;
  email: string;
  currentPassword: string;
}): Promise<User> {
  return (await apiClient.patch<User>('/account', details)).data;
}
export async function changePassword(details: {
  currentPassword: string;
  password: string;
}): Promise<void> {
  await apiClient.post('/account/change-password', details);
  clearAccessToken();
}
