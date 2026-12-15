import { Injectable } from '@nestjs/common';
import type { CookieOptions, Response } from 'express';
import { AuthConfig } from './auth.config';

export const ACCESS_COOKIE = 'lb_access';
export const REFRESH_COOKIE = 'lb_refresh';
export const GUEST_COOKIE = 'lb_guest';

export type AuthCookieTokens = {
  accessToken: string;
  refreshToken: string;
};

@Injectable()
export class CookiesService {
  constructor(private readonly config: AuthConfig) {}

  setAuth(response: Response, tokens: AuthCookieTokens): void {
    response.cookie(ACCESS_COOKIE, tokens.accessToken, {
      ...this.base(),
      path: '/',
      maxAge: this.config.jwtExpiresMs,
    });
    response.cookie(REFRESH_COOKIE, tokens.refreshToken, {
      ...this.base(),
      path: '/api',
      maxAge: this.config.sessionTtlMs,
    });
  }

  clearAuth(response: Response): void {
    response.clearCookie(ACCESS_COOKIE, { ...this.base(), path: '/' });
    response.clearCookie(REFRESH_COOKIE, { ...this.base(), path: '/api' });
  }

  setGuest(response: Response, guestId: string): void {
    response.cookie(GUEST_COOKIE, guestId, {
      ...this.base(),
      path: '/',
      maxAge: this.config.guestTtlMs,
    });
  }

  clearGuest(response: Response): void {
    response.clearCookie(GUEST_COOKIE, { ...this.base(), path: '/' });
  }

  private base(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.config.cookieSecure,
      sameSite: this.config.cookieSameSite,
    };
  }
}
