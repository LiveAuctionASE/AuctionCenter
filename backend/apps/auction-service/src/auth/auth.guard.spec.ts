import { Reflector } from '@nestjs/core';
import { ApiException } from '../common/api.exception';
import { AuthGuard } from './auth.guard';
import type { UsersRpcClient } from './users-rpc.client';

describe('AuthGuard', () => {
  const accessToken = 'access-token';
  const validated = {
    sessionId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    user: {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      name: 'Bidder',
      email: 'bidder@example.test',
      roles: ['bidder'],
      status: 'active',
    },
  };
  const reflector = { getAllAndOverride: () => false } as unknown as Reflector;
  const usersRpc = { validateAccessToken: jest.fn() };

  beforeEach(() => usersRpc.validateAccessToken.mockReset());

  function executionContext(authorization?: string) {
    const request = {
      header: (name: string) =>
        name === 'authorization' ? authorization : undefined,
    } as { header: (name: string) => string | undefined; principal?: unknown };
    return {
      request,
      context: {
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({ getRequest: () => request }),
      } as never,
    };
  }

  it('validates the token with Users Service and attaches current roles', async () => {
    usersRpc.validateAccessToken.mockResolvedValue(validated);
    const guard = new AuthGuard(
      reflector,
      usersRpc as unknown as UsersRpcClient,
    );
    const { context, request } = executionContext(`Bearer ${accessToken}`);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.principal).toEqual(validated);
    expect(usersRpc.validateAccessToken).toHaveBeenCalledWith(accessToken);
  });

  it('rejects requests without a bearer token', async () => {
    const guard = new AuthGuard(
      reflector,
      usersRpc as unknown as UsersRpcClient,
    );
    const { context } = executionContext();
    await expect(guard.canActivate(context)).rejects.toMatchObject({
      response: { code: 'UNAUTHENTICATED' },
    });
  });

  it('fails closed when Users Service cannot validate a session', async () => {
    usersRpc.validateAccessToken.mockRejectedValue(
      new ApiException(503, 'AUTH_SERVICE_UNAVAILABLE', 'offline'),
    );
    const guard = new AuthGuard(
      reflector,
      usersRpc as unknown as UsersRpcClient,
    );
    const { context } = executionContext(`Bearer ${accessToken}`);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ApiException,
    );
    await expect(guard.canActivate(context)).rejects.toMatchObject({
      response: { code: 'AUTH_SERVICE_UNAVAILABLE' },
    });
  });
});
