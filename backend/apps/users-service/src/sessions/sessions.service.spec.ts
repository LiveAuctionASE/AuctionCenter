import { randomUUID } from 'node:crypto';
import { ApiException } from '../common/api.exception';
import type { AuthUser } from '../domain/user';
import type { AuthConfig } from '../security/auth.config';
import { SessionsService } from './sessions.service';
import type { SessionRecord, SessionsRepository } from './sessions.repository';

const user: AuthUser = {
  id: randomUUID(),
  name: 'Ada',
  email: 'ada@example.com',
  roles: ['bidder'],
  status: 'active',
};

function session(overrides: Partial<SessionRecord> = {}): SessionRecord {
  return {
    id: randomUUID(),
    userId: user.id,
    isActive: true,
    revokedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
    isExpired: false,
    csrfToken: 'csrf',
    refreshTokenHash: 'hash',
    user,
    ...overrides,
  };
}

describe('SessionsService validation', () => {
  const repository = {
    findForUser: jest.fn(),
    touch: jest.fn(),
    revoke: jest.fn(),
    findById: jest.fn(),
    rotateRefresh: jest.fn(),
  };
  const service = new SessionsService(
    repository as unknown as SessionsRepository,
    { sessionTtlMs: 1000, guestTtlMs: 1000 } as AuthConfig,
  );

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('rejects a missing session, a revoked session, an expired session, and a disabled account', async () => {
    repository.findForUser.mockResolvedValueOnce(null);
    await expect(
      service.validateSession(user.id, randomUUID()),
    ).rejects.toMatchObject({
      response: { code: 'SESSION_NOT_FOUND' },
    });

    repository.findForUser.mockResolvedValueOnce(
      session({ isActive: false, revokedAt: new Date() }),
    );
    await expect(
      service.validateSession(user.id, randomUUID()),
    ).rejects.toMatchObject({
      response: { code: 'SESSION_REVOKED' },
    });

    repository.findForUser.mockResolvedValueOnce(session({ isExpired: true }));
    await expect(
      service.validateSession(user.id, randomUUID()),
    ).rejects.toMatchObject({
      response: { code: 'SESSION_EXPIRED' },
    });

    repository.findForUser.mockResolvedValueOnce(
      session({ user: { ...user, status: 'disabled' } }),
    );
    await expect(
      service.validateSession(user.id, randomUUID()),
    ).rejects.toMatchObject({
      response: { code: 'ACCOUNT_DISABLED' },
    });
  });

  it('accepts an active session owned by the user', async () => {
    const current = session();
    repository.findForUser.mockResolvedValue(current);
    await expect(
      service.validateSession(user.id, current.id),
    ).resolves.toMatchObject({
      sessionId: current.id,
      user: { roles: ['bidder'], status: 'active' },
    });
    expect(repository.touch).toHaveBeenCalledWith(current.id);
  });

  it('revokes the session when a refresh token is reused', async () => {
    const current = session();
    repository.rotateRefresh.mockResolvedValue(null);
    repository.findById.mockResolvedValue(current);
    const refreshToken = `${current.id}.${'a'.repeat(32)}`;
    await expect(service.rotateRefresh(refreshToken)).rejects.toBeInstanceOf(
      ApiException,
    );
    expect(repository.revoke).toHaveBeenCalledWith(current.id, current.userId);
  });
});
