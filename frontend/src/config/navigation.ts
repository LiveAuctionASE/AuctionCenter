import type { Role, User } from '../types/auth';
import { hasRole } from '../utils/access';
export type NavItem = {
  to: string;
  label: string;
  end?: boolean;
  audience: 'everyone' | 'guest' | 'member';
  roles?: Role[];
};
export const navItems: NavItem[] = [
  { to: '/', label: 'Home', end: true, audience: 'everyone' },
  { to: '/auctions', label: 'Auctions', audience: 'everyone' },
  { to: '/lots', label: 'Search lots', audience: 'everyone' },
  {
    to: '/catalogue',
    label: 'Prepare lots',
    audience: 'member',
    roles: ['cataloguer'],
  },
  {
    to: '/management',
    label: 'Manage auctions',
    audience: 'member',
    roles: ['auction-manager'],
  },
  { to: '/admin', label: 'Admin', audience: 'member', roles: ['admin'] },
  { to: '/account', label: 'My account', audience: 'member' },
  { to: '/login', label: 'Login', audience: 'guest' },
  { to: '/register', label: 'Register', audience: 'guest' },
];
export function isNavItemVisible(item: NavItem, user: User | null) {
  if (item.audience === 'everyone') return true;
  if (item.audience === 'guest') return user === null;
  if (!user || user.status !== 'active') return false;
  return !item.roles || hasRole(user, item.roles);
}
