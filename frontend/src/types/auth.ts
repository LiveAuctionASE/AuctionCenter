export const roles = [
  'bidder',
  'cataloguer',
  'auction-manager',
  'admin',
] as const;
export type Role = (typeof roles)[number];
export const roleLabels: Record<Role, string> = {
  bidder: 'Bidder',
  cataloguer: 'Cataloguer',
  'auction-manager': 'Auction manager',
  admin: 'Administrator',
};
export type AccountStatus = 'active' | 'disabled';
export type User = {
  id: string;
  name: string;
  email: string;
  roles: Role[];
  status: AccountStatus;
};
export type Session = { user: User | null };
export type AuthResponse = { accessToken: string; user: User };
export type LoginDetails = { email: string; password: string };
export type RegisterDetails = LoginDetails & { name: string };
export type ResetPasswordDetails = { token: string; password: string };
