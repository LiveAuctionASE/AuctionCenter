import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../src/services/apiClient';
import {
  login,
  register,
  requestPasswordReset,
  resetPassword,
} from '../../src/services/authService';

vi.mock('../../src/services/apiClient', () => ({
  apiClient: { post: vi.fn() },
}));
const post = vi.mocked(apiClient.post);

beforeEach(() => {
  post.mockReset();
});

describe('authentication API contract', () => {
  it('returns the signed-in user and sends credentials to login', async () => {
    const user = { id: 'u1', name: 'Alex', roles: ['bidder'] };
    const details = { email: 'alex@example.com', password: 'password123' };
    post.mockResolvedValue({ data: user });
    await expect(login(details)).resolves.toEqual(user);
    expect(post).toHaveBeenCalledWith('/auth/login', details);
  });

  it('returns the newly registered user', async () => {
    const details = {
      name: 'Alex',
      email: 'alex@example.com',
      password: 'password123',
    };
    const user = { id: 'u1', name: 'Alex', roles: ['bidder'] };
    post.mockResolvedValue({ data: user });
    await expect(register(details)).resolves.toEqual(user);
    expect(post).toHaveBeenCalledWith('/auth/register', details);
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
  });
});
