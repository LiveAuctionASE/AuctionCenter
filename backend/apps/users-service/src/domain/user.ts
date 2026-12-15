export const ROLES = [
  'bidder',
  'cataloguer',
  'auction-manager',
  'admin',
] as const;

export type Role = (typeof ROLES)[number];

export type AccountStatus = 'active' | 'disabled';

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  roles: Role[];
  status: AccountStatus;
};

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

export function sortRoles(roles: readonly Role[]): Role[] {
  return [...roles].sort(
    (left, right) => ROLES.indexOf(left) - ROLES.indexOf(right),
  );
}

export function normalizeEmail(email: string): string {
  return email.trim().normalize('NFC').toLowerCase();
}

export function normalizeName(name: string): string {
  return name.trim();
}

export function passwordResetLink(origin: string, token: string): string {
  const base = origin.replace(/\/+$/, '');
  return `${base}/reset-password?token=${encodeURIComponent(token)}`;
}
