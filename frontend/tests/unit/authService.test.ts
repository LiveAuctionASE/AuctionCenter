import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  apiClient,
  clearAccessToken,
  setAccessToken,
} from '../../src/services/apiClient';
import {
  login,
  logout,
  changePassword,
  updateAccount,
  register,
  requestPasswordReset,
  resetPassword,
} from '../../src/services/authService';

vi.mock('../../src/services/apiClient', () => ({
  apiClient: { post: vi.fn(), patch: vi.fn() },
  clearAccessToken: vi.fn(),
  setAccessToken: vi.fn(),
}));
const post = vi.mocked(apiClient.post);

beforeEach(() => {
  post.mockReset();
  vi.mocked(setAccessToken).mockClear();
  vi.mocked(apiClient.patch).mockReset();
  vi.mocked(clearAccessToken).mockClear();
});

describe('authentication API contract', () => {
  it('returns the signed-in user and sends credentials to login', async () => {
    const user = { id: 'u1', name: 'Alex', roles: ['bidder'] };
    const details = { email: 'alex@example.com', password: 'password123' };
    post.mockResolvedValue({ data: { accessToken: 'jwt', user } });
    await expect(login(details)).resolves.toEqual(user);
    expect(post).toHaveBeenCalledWith('/auth/login', details);
    expect(setAccessToken).toHaveBeenCalledWith('jwt');
  });

  it('returns the newly registered user', async () => {
    const details = {
      name: 'Alex',
      email: 'alex@example.com',
      password: 'password123',
    };
    const user = { id: 'u1', name: 'Alex', roles: ['bidder'] };
    post.mockResolvedValue({ data: { accessToken: 'jwt', user } });
    await expect(register(details)).resolves.toEqual(user);
    expect(post).toHaveBeenCalledWith('/auth/register', details);
    expect(setAccessToken).toHaveBeenCalledWith('jwt');
  });

  it.each([
    {
      status: 401,
      code: 'invalid-credentials',
      call: () => login({ email: 'a@example.com', password: 'wrong' }),
    },
    {
      status: 409,
      code: 'email-taken',
      call: () =>
        register({
          name: 'A',
          email: 'a@example.com',
          password: 'password123',
        }),
    },
    {
      status: 400,
      code: 'invalid-token',
      call: () => resetPassword({ token: 'expired', password: 'password123' }),
    },
  ])('maps HTTP $status to $code', async ({ status, code, call }) => {
    post.mockRejectedValue({ isAxiosError: true, response: { status } });
    await expect(call()).rejects.toMatchObject({ name: 'AuthError', code });
  });

  it.each([
    new Error('Network unavailable'),
    { isAxiosError: true, response: { status: 500 } },
    { isAxiosError: true },
  ])(
    'preserves unexpected errors for the generic UI message',
    async (error) => {
      post.mockRejectedValue(error);
      await expect(
        login({ email: 'a@example.com', password: 'password123' }),
      ).rejects.toBe(error);
    },
  );

  it('requests account recovery without requiring account information in the response', async () => {
    post.mockResolvedValue({ status: 204 });
    await expect(
      requestPasswordReset('unknown@example.com'),
    ).resolves.toBeUndefined();
    expect(post).toHaveBeenCalledWith('/auth/forgot-password', {
      email: 'unknown@example.com',
    });
  });

  it('submits the emailed recovery token with the new password', async () => {
    const details = { token: 'single-use-token', password: 'newpassword123' };
    post.mockResolvedValue({ status: 204 });
    await expect(resetPassword(details)).resolves.toBeUndefined();
    expect(post).toHaveBeenCalledWith('/auth/reset-password', details);
    expect(clearAccessToken).toHaveBeenCalledTimes(1);
  });
});

describe('server logout and account access', () => {
  it('clears the access token after successful logout or an already-ended session', async () => {
    post.mockResolvedValueOnce({ status: 204 });
    await logout();
    expect(clearAccessToken).toHaveBeenCalledTimes(1);
    post.mockRejectedValueOnce({
      isAxiosError: true,
      response: { status: 401 },
    });
    await expect(logout()).resolves.toBeUndefined();
    expect(clearAccessToken).toHaveBeenCalledTimes(2);
  });
  it('preserves local session state when server logout fails', async () => {
    const error = new Error('Offline');
    post.mockRejectedValue(error);
    await expect(logout()).rejects.toBe(error);
    expect(clearAccessToken).not.toHaveBeenCalled();
  });
  it('returns server-confirmed profile data and submits current-password proof', async () => {
    const user = {
      id: 'u1',
      name: 'Updated',
      email: 'new@example.com',
      status: 'active',
      roles: ['bidder'],
    };
    const details = {
      name: user.name,
      email: user.email,
      currentPassword: 'old-password',
    };
    vi.mocked(apiClient.patch).mockResolvedValue({ data: user });
    await expect(updateAccount(details)).resolves.toEqual(user);
    expect(apiClient.patch).toHaveBeenCalledWith('/account', details);
    post.mockRejectedValue({ isAxiosError: true, response: { status: 403 } });
    await expect(
      changePassword({ currentPassword: 'wrong', password: 'new-password' }),
    ).rejects.toMatchObject({ response: { status: 403 } });
  });
});

it('distinguishes disabled accounts from invalid credentials', async () => {
  post.mockRejectedValue({
    isAxiosError: true,
    response: { status: 401, data: { code: 'ACCOUNT_DISABLED' } },
  });
  await expect(
    login({ email: 'disabled@example.com', password: 'valid' }),
  ).rejects.toMatchObject({ code: 'account-disabled' });
});
it('clears the token only after a confirmed password change', async () => {
  post.mockResolvedValue({ status: 204 });
  await changePassword({ currentPassword: 'old', password: 'NewPassword1!' });
  expect(clearAccessToken).toHaveBeenCalledTimes(1);
});
