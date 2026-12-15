import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiException } from '../../common/api.exception';
import type { Role } from '../../domain/user';
import { ROLES, type RequestPrincipal } from '../decorators';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[]>(ROLES, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) return true;

    const request = context
      .switchToHttp()
      .getRequest<{ principal?: RequestPrincipal }>();
    const user = request.principal?.user;
    if (!user) {
      throw new ApiException(
        401,
        'UNAUTHENTICATED',
        'Authentication is required',
      );
    }
    const allowed = required.some((role) => user.roles.includes(role));
    if (!allowed) {
      throw new ApiException(
        403,
        'FORBIDDEN',
        'You do not have permission to perform this action',
      );
    }
    return true;
  }
}
