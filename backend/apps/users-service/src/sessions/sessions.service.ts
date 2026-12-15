import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ApiException } from '../common/api.exception';
import { isUuid, randomToken, safeEqual, sha256 } from '../common/crypto.util';
import type { Queryable } from '../database/database.service';
import type { AuthUser } from '../domain/user';
import { AuthConfig } from '../security/auth.config';
import {
  SessionsRepository,
  type SessionRecord,
  type SessionSummary,
} from './sessions.repository';

export type IssuedSession = {
  sessionId: string;
  refreshToken: string;
  csrfToken: string;
  user: AuthUser;
};

export type ValidatedSession = {
  sessionId: string;
  csrfToken: string;
  user: AuthUser;
};

@Injectable()
export class SessionsService {
  constructor(
    private readonly sessions: SessionsRepository,
    private readonly config: AuthConfig,
  ) {}

  async createSession(
    user: AuthUser,
    meta: {
      deviceName: string | null;
      userAgent: string | null;
      ipAddress: string | null;
    },
  ): Promise<IssuedSession> {
    const sessionId = randomUUID();
    const secret = randomToken();
    const csrfToken = randomToken();
    await this.sessions.insert({
      id: sessionId,
      userId: user.id,
      refreshTokenHash: sha256(secret),
      deviceName: meta.deviceName,
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
      csrfToken,
      ttlMs: this.config.sessionTtlMs,
    });
    return {
      sessionId,
      refreshToken: `${sessionId}.${secret}`,
      csrfToken,
      user,
    };
  }

  async validateSession(
    userId: string,
    sessionId: string,
  ): Promise<ValidatedSession> {
    if (!isUuid(userId) || !isUuid(sessionId)) {
      throw new ApiException(401, 'SESSION_NOT_FOUND', 'Session is not active');
    }
    const session = await this.sessions.findForUser(sessionId, userId);
    if (!session) {
      throw new ApiException(401, 'SESSION_NOT_FOUND', 'Session is not active');
    }
    this.assertUsable(session);
    await this.sessions.touch(session.id);
    return {
      sessionId: session.id,
      csrfToken: session.csrfToken,
      user: session.user,
    };
  }

  async revokeSession(
    sessionId: string,
    userId: string,
    client?: Queryable,
  ): Promise<void> {
    await this.sessions.revoke(sessionId, userId, client);
  }

  async revokeAllUserSessions(
    userId: string,
    client?: Queryable,
  ): Promise<void> {
    await this.sessions.revokeAll(userId, client);
  }

  async revokeOwnedSession(sessionId: string, actor: AuthUser): Promise<void> {
    if (!isUuid(sessionId)) {
      throw new ApiException(404, 'SESSION_NOT_FOUND', 'Session was not found');
    }
    const session = await this.sessions.findById(sessionId);
    if (!session) {
      throw new ApiException(404, 'SESSION_NOT_FOUND', 'Session was not found');
    }
    const isOwner = session.userId === actor.id;
    const isAdmin = actor.roles.includes('admin');
    if (!isOwner && !isAdmin) {
      throw new ApiException(404, 'SESSION_NOT_FOUND', 'Session was not found');
    }
    await this.sessions.revoke(sessionId, session.userId);
  }

  async listOwnSessions(
    userId: string,
    currentSessionId: string,
  ): Promise<SessionSummary[]> {
    return this.sessions.listActive(userId, currentSessionId);
  }

  async rotateRefresh(refreshToken: string): Promise<IssuedSession> {
    const parsed = parseRefreshToken(refreshToken);
    if (!parsed) {
      throw new ApiException(
        401,
        'INVALID_REFRESH_TOKEN',
        'Refresh token is invalid',
      );
    }

    const nextSecret = randomToken();
    const userId = await this.sessions.rotateRefresh(
      parsed.sessionId,
      sha256(parsed.secret),
      sha256(nextSecret),
    );

    if (!userId) {
      const existing = await this.sessions.findById(parsed.sessionId);
      if (
        existing &&
        existing.isActive &&
        !existing.revokedAt &&
        !existing.isExpired &&
        existing.refreshTokenHash
      ) {
        await this.sessions.revoke(existing.id, existing.userId);
        throw new ApiException(401, 'REFRESH_REUSED', 'Session is not active');
      }
      throw new ApiException(
        401,
        'INVALID_REFRESH_TOKEN',
        'Refresh token is invalid',
      );
    }

    const session = await this.sessions.findForUser(parsed.sessionId, userId);
    if (!session) {
      throw new ApiException(401, 'SESSION_NOT_FOUND', 'Session is not active');
    }
    if (session.user.status !== 'active') {
      await this.sessions.revokeAll(userId);
      throw new ApiException(401, 'ACCOUNT_DISABLED', 'Account is disabled');
    }
    return {
      sessionId: session.id,
      refreshToken: `${session.id}.${nextSecret}`,
      csrfToken: session.csrfToken,
      user: session.user,
    };
  }

  async ensureGuest(
    existingId: string | null,
  ): Promise<{ id: string; csrfToken: string; created: boolean }> {
    if (existingId && isUuid(existingId)) {
      const guest = await this.sessions.findActiveGuest(existingId);
      if (guest) return { ...guest, created: false };
    }
    const id = randomUUID();
    const csrfToken = randomToken();
    await this.sessions.insertGuest(id, csrfToken, this.config.guestTtlMs);
    return { id, csrfToken, created: true };
  }

  async findRefreshOwner(
    refreshToken: string,
  ): Promise<{ userId: string; sessionId: string } | null> {
    const parsed = parseRefreshToken(refreshToken);
    if (!parsed) return null;
    const session = await this.sessions.findById(parsed.sessionId);
    if (!session?.refreshTokenHash) return null;
    if (!safeEqual(session.refreshTokenHash, sha256(parsed.secret)))
      return null;
    return { userId: session.userId, sessionId: session.id };
  }

  async csrfMatchesRefresh(
    refreshToken: string,
    presented: string,
  ): Promise<boolean> {
    const parsed = parseRefreshToken(refreshToken);
    if (!parsed) return false;
    const session = await this.sessions.findById(parsed.sessionId);
    if (
      !session?.refreshTokenHash ||
      !session.isActive ||
      session.revokedAt ||
      session.isExpired
    ) {
      return false;
    }
    if (!safeEqual(session.refreshTokenHash, sha256(parsed.secret)))
      return false;
    return safeEqual(session.csrfToken, presented);
  }

  async csrfForGuest(
    guestId: string | undefined,
    presented: string,
  ): Promise<boolean> {
    if (!guestId || !isUuid(guestId)) return false;
    const guest = await this.sessions.findActiveGuest(guestId);
    if (!guest) return false;
    return safeEqual(guest.csrfToken, presented);
  }

  async deleteGuest(guestId: string | undefined): Promise<void> {
    if (guestId && isUuid(guestId)) {
      await this.sessions.deleteGuest(guestId);
    }
  }

  private assertUsable(session: SessionRecord): void {
    if (!session.isActive || session.revokedAt) {
      throw new ApiException(
        401,
        'SESSION_REVOKED',
        'Session has been revoked',
      );
    }
    if (session.isExpired) {
      throw new ApiException(401, 'SESSION_EXPIRED', 'Session has expired');
    }
    if (session.user.status !== 'active') {
      throw new ApiException(401, 'ACCOUNT_DISABLED', 'Account is disabled');
    }
  }
}

function parseRefreshToken(
  token: string,
): { sessionId: string; secret: string } | null {
  const separator = token.indexOf('.');
  if (separator <= 0) return null;
  const sessionId = token.slice(0, separator);
  const secret = token.slice(separator + 1);
  if (!isUuid(sessionId) || secret.length < 20) return null;
  return { sessionId, secret };
}
