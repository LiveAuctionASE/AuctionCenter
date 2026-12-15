import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiException } from '../../common/api.exception';
import { JwtTokenService } from '../../security/jwt-token.service';
import { SessionsService } from '../../sessions/sessions.service';
import { extractAccessToken } from '../access-token';
import { IS_PUBLIC, type RequestPrincipal } from '../decorators';

@Injectable()
export class AccessAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtTokenService,
    private readonly sessions: SessionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<{
      header(name: string): string | undefined;
      principal?: RequestPrincipal;
    }>();
    const token = extractAccessToken(request);
    if (!token) {
      throw new ApiException(
        401,
        'UNAUTHENTICATED',
        'Authentication is required',
      );
    }
    const claims = this.jwt.verify(token);
    const session = await this.sessions.validateSession(
      claims.sub,
      claims.sessionId,
    );
    request.principal = {
      user: session.user,
      sessionId: session.sessionId,
      csrfToken: session.csrfToken,
      tokenSource: 'bearer',
    };
    return true;
  }
}
