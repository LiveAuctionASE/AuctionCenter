import { Injectable } from '@nestjs/common';
import { ApiException } from '../common/api.exception';
import { randomToken, sha256 } from '../common/crypto.util';
import { DatabaseService } from '../database/database.service';
import type { AuthUser } from '../domain/user';
import { normalizeEmail } from '../domain/user';
import { RecoveryRepository } from '../recovery/recovery.repository';
import { AuthConfig } from '../security/auth.config';
import { JwtTokenService } from '../security/jwt-token.service';
import { PasswordService } from '../security/password.service';
import { RateLimitService } from '../security/rate-limit.service';
import {
  SessionsService,
  type IssuedSession,
} from '../sessions/sessions.service';
import { UsersRepository } from '../users/users.repository';
import { UsersService } from '../users/users.service';
import { MailerService } from './mailer.service';
import type { RequestMeta } from './request-meta';

export type IssuedLogin = {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
};

export type SessionResult = {
  user: AuthUser | null;
  csrfToken: string;
  accessToken?: string;
  refreshToken?: string;
  guestId?: string;
  setGuestCookie: boolean;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly accounts: UsersRepository,
    private readonly sessions: SessionsService,
    private readonly jwt: JwtTokenService,
    private readonly passwords: PasswordService,
    private readonly recovery: RecoveryRepository,
    private readonly database: DatabaseService,
    private readonly mailer: MailerService,
    private readonly rateLimit: RateLimitService,
    private readonly config: AuthConfig,
  ) {}

  async getSession(input: {
    accessToken?: string;
    refreshToken?: string;
    guestId?: string;
  }): Promise<SessionResult> {
    if (input.accessToken) {
      try {
        const claims = this.jwt.verify(input.accessToken);
        const session = await this.sessions.validateSession(
          claims.sub,
          claims.sessionId,
        );
        return {
          user: session.user,
          csrfToken: session.csrfToken,
          setGuestCookie: false,
        };
      } catch (error) {
        if (!(error instanceof ApiException) || error.getStatus() !== 401)
          throw error;
      }
    }

    if (input.refreshToken) {
      try {
        const rotated = await this.sessions.rotateRefresh(input.refreshToken);
        return {
          user: rotated.user,
          csrfToken: rotated.csrfToken,
          accessToken: this.jwt.sign(rotated.user.id, rotated.sessionId),
          refreshToken: rotated.refreshToken,
          setGuestCookie: false,
        };
      } catch (error) {
        if (!(error instanceof ApiException) || error.getStatus() !== 401)
          throw error;
      }
    }

    const guest = await this.sessions.ensureGuest(input.guestId ?? null);
    return {
      user: null,
      csrfToken: guest.csrfToken,
      guestId: guest.id,
      setGuestCookie: guest.created,
    };
  }

  async register(
    name: string,
    email: string,
    password: string,
    meta: RequestMeta,
  ): Promise<IssuedLogin> {
    const user = await this.users.registerBidder(name, email, password);
    return this.issueLogin(user, meta);
  }

  async login(
    email: string,
    password: string,
    meta: RequestMeta,
    ip: string,
  ): Promise<IssuedLogin> {
    this.rateLimit.consume(
      `login:${ip}`,
      this.config.loginRateLimit,
      this.config.loginRateWindowMs,
    );
    const user = await this.users.authenticate(email, password);
    return this.issueLogin(user, meta);
  }

  async logout(accessToken?: string, refreshToken?: string): Promise<void> {
    const session = await this.identifySession(accessToken, refreshToken);
    if (!session) {
      throw new ApiException(
        401,
        'UNAUTHENTICATED',
        'Authentication is required',
      );
    }
    await this.sessions.revokeSession(session.sessionId, session.userId);
  }

  async logoutAll(userId: string): Promise<void> {
    await this.sessions.revokeAllUserSessions(userId);
  }

  async refresh(refreshToken: string): Promise<IssuedLogin> {
    const rotated = await this.sessions.rotateRefresh(refreshToken);
    return {
      user: rotated.user,
      accessToken: this.jwt.sign(rotated.user.id, rotated.sessionId),
      refreshToken: rotated.refreshToken,
      csrfToken: rotated.csrfToken,
    };
  }

  async forgotPassword(email: string, ip: string): Promise<void> {
    this.rateLimit.consume(
      `forgot:${ip}`,
      this.config.forgotRateLimit,
      this.config.forgotRateWindowMs,
    );
    const normalized = normalizeEmail(email);
    const record = await this.accounts.findByEmail(normalized);
    const rawToken = randomToken();
    const tokenHash = sha256(rawToken);
    if (!record || record.status !== 'active') {
      sha256(randomToken());
      return;
    }
    await this.recovery.replaceOutstanding(
      record.id,
      tokenHash,
      this.config.resetTtlMs,
    );
    await this.mailer.sendPasswordReset(record.email, rawToken);
  }

  async resetPassword(
    token: string,
    password: string,
    ip: string,
  ): Promise<void> {
    this.rateLimit.consume(
      `reset:${ip}`,
      this.config.resetRateLimit,
      this.config.resetRateWindowMs,
    );
    const passwordHash = await this.passwords.hash(password);
    const tokenHash = sha256(token);
    const consumed = await this.database.transaction(async (client) => {
      const userId = await this.recovery.consume(tokenHash, client);
      if (!userId) return false;
      await this.accounts.updatePassword(userId, passwordHash, client);
      await this.sessions.revokeAllUserSessions(userId, client);
      await this.recovery.invalidateAll(userId, client);
      return true;
    });
    if (!consumed) {
      throw new ApiException(
        400,
        'INVALID_RECOVERY_TOKEN',
        'Recovery token is invalid or has expired',
      );
    }
  }

  async validateAccessToken(
    accessToken: string,
  ): Promise<{ user: AuthUser; sessionId: string }> {
    const claims = this.jwt.verify(accessToken);
    const session = await this.sessions.validateSession(
      claims.sub,
      claims.sessionId,
    );
    return { user: session.user, sessionId: session.sessionId };
  }

  private async issueLogin(
    user: AuthUser,
    meta: RequestMeta,
  ): Promise<IssuedLogin> {
    const issued: IssuedSession = await this.sessions.createSession(user, {
      deviceName: meta.deviceName,
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
    });
    return {
      user,
      accessToken: this.jwt.sign(user.id, issued.sessionId),
      refreshToken: issued.refreshToken,
      csrfToken: issued.csrfToken,
    };
  }

  private async identifySession(
    accessToken?: string,
    refreshToken?: string,
  ): Promise<{ userId: string; sessionId: string } | null> {
    if (accessToken) {
      try {
        const claims = this.jwt.verify(accessToken);
        return { userId: claims.sub, sessionId: claims.sessionId };
      } catch (error) {
        if (!(error instanceof ApiException)) throw error;
      }
    }
    if (!refreshToken) return null;
    return this.sessions.findRefreshOwner(refreshToken);
  }
}
