import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiException } from '../common/api.exception';
import {
  REQUIRED_ROLES,
  type AuthUser,
  type RequestPrincipal,
  type Role,
} from './auth-context';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[]>(REQUIRED_ROLES, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles?.length) return true;

    const request = context
      .switchToHttp()
      .getRequest<{ principal?: RequestPrincipal }>();
    const user: AuthUser | undefined = request.principal?.user;
    if (!user)
      throw new ApiException(
        401,
        'UNAUTHENTICATED',
        'Authentication is required',
      );
    if (!roles.some((role) => user.roles.includes(role)))
      throw new ApiException(
        403,
        'FORBIDDEN',
        'You do not have permission to perform this action',
      );
    return true;
  }
}
