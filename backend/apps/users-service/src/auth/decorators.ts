import {
  SetMetadata,
  createParamDecorator,
  type ExecutionContext,
} from '@nestjs/common';
import type { AuthUser } from '../domain/user';

export const IS_PUBLIC = 'auth:public';
export const SKIP_CSRF = 'auth:skip-csrf';
export const ROLES = 'auth:roles';

export const Public = () => SetMetadata(IS_PUBLIC, true);
export const SkipCsrf = () => SetMetadata(SKIP_CSRF, true);
export const Roles = (...roles: AuthUser['roles']) => SetMetadata(ROLES, roles);

export type RequestPrincipal = {
  user: AuthUser;
  sessionId: string;
  csrfToken: string;
  tokenSource: 'bearer';
};

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUser => {
    const request = context
      .switchToHttp()
      .getRequest<{ principal?: RequestPrincipal }>();
    return request.principal!.user;
  },
);

export const CurrentSessionId = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string => {
    const request = context
      .switchToHttp()
      .getRequest<{ principal?: RequestPrincipal }>();
    return request.principal!.sessionId;
  },
);
