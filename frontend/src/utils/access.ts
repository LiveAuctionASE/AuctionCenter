import type { Role, User } from '../types/auth';
export function hasRole(user: User | null, allowed: readonly Role[]) {
  return (
    user?.status === 'active' &&
    allowed.some((role) => user.roles.includes(role))
  );
}
export function safeReturnTo(value: string | null) {
  if (
    !value ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    /[\s\\]/.test(value)
  )
    return '/';
  const path = value.split(/[?#]/)[0];
  return [
    '/login',
    '/register',
    '/forgot-password',
    '/reset-password',
  ].includes(path)
    ? '/'
    : value;
}
