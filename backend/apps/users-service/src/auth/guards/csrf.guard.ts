import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { ApiException } from '../../common/api.exception';
import { safeEqual } from '../../common/crypto.util';
import { AuthConfig } from '../../security/auth.config';
import { GUEST_COOKIE, REFRESH_COOKIE } from '../../security/cookies.service';
import { SessionsService } from '../../sessions/sessions.service';
import { SKIP_CSRF, type RequestPrincipal } from '../decorators';
import { wantsBearer } from '../request-meta';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Swagger is served by the API itself, so its calls are not a cross-site browser. */
export function isLocalApiRequest(
  origin: string | undefined,
  fetchSite: string | undefined,
): boolean {
  if (fetchSite === 'same-origin') return true;
  if (!origin) return false;
  try {
    const url = new URL(origin);
    const localHost =
      url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    return localHost && url.port === '3000';
  } catch {
    return false;
  }
}

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly config: AuthConfig,
    private readonly sessions: SessionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<Request & { principal?: RequestPrincipal }>();
    if (SAFE_METHODS.has(request.method.toUpperCase())) return true;
    const skip = this.reflector.getAllAndOverride<boolean>(SKIP_CSRF, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (skip) return true;
    if (request.header('authorization')?.startsWith('Bearer ')) return true;
    if (wantsBearer(request)) return true;
    if (
      isLocalApiRequest(
        request.header('origin'),
        request.header('sec-fetch-site'),
      )
    )
      return true;

    this.assertOrigin(request);
    const presented = request.header('x-csrf-token')?.trim() ?? '';
    if (!presented) {
      throw new ApiException(
        403,
        'CSRF_INVALID',
        'CSRF token is missing or invalid',
      );
    }

    if (
      request.principal &&
      safeEqual(presented, request.principal.csrfToken)
    ) {
      return true;
    }
    if (request.principal) {
      throw new ApiException(
        403,
        'CSRF_INVALID',
        'CSRF token is missing or invalid',
      );
    }

    const refreshToken = request.cookies?.[REFRESH_COOKIE];
    if (
      refreshToken &&
      (await this.sessions.csrfMatchesRefresh(refreshToken, presented))
    ) {
      return true;
    }
    const guestId = request.cookies?.[GUEST_COOKIE];
    if (await this.sessions.csrfForGuest(guestId, presented)) return true;
    throw new ApiException(
      403,
      'CSRF_INVALID',
      'CSRF token is missing or invalid',
    );
  }

  private assertOrigin(request: Request): void {
    const origin = request.header('origin');
    const fetchSite = request.header('sec-fetch-site');
    if (fetchSite === 'cross-site') {
      if (!origin || !this.config.webOrigins.includes(origin)) {
        throw new ApiException(
          403,
          'ORIGIN_NOT_ALLOWED',
          'Origin is not allowed',
        );
      }
    }
    if (origin && !this.config.webOrigins.includes(origin)) {
      throw new ApiException(
        403,
        'ORIGIN_NOT_ALLOWED',
        'Origin is not allowed',
      );
    }
  }
}
