import {
  SetMetadata,
  createParamDecorator,
  type ExecutionContext,
} from '@nestjs/common';

export const PUBLIC_ROUTE = 'auction:public';
export const OPTIONAL_AUTH = 'auction:optional-auth';
export const REQUIRED_ROLES = 'auction:required-roles';
export const Public = () => SetMetadata(PUBLIC_ROUTE, true);
export const OptionalAuth = () => SetMetadata(OPTIONAL_AUTH, true);
export const RequireRoles = (...roles: Role[]) =>
  SetMetadata(REQUIRED_ROLES, roles);

export type Role = 'bidder' | 'cataloguer' | 'auction-manager' | 'admin';
export type AuthUser = {
  id: string;
  name: string;
  email: string;
  roles: Role[];
  status: 'active' | 'disabled';
};
export type RequestPrincipal = { user: AuthUser; sessionId: string };

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthUser | undefined => {
    const request = context
      .switchToHttp()
      .getRequest<{ principal?: RequestPrincipal }>();
    return request.principal?.user;
  },
);

export function hasAnyRole(
  user: AuthUser | undefined,
  ...roles: Role[]
): boolean {
  return Boolean(user && roles.some((role) => user.roles.includes(role)));
}
