import type { Role, User } from '../types/auth';

export type NavItem = {
  to: string;
  label: string;
  end?: boolean;
  audience: 'everyone' | 'guest' | 'member';
  roles?: Role[];
};

// Member paths and roles are placeholders until those pages exist.
export const navItems: NavItem[] = [
  { to: '/', label: 'Home', end: true, audience: 'everyone' },
  { to: '/auctions', label: 'Auctions', audience: 'everyone' },
  {
    to: '/sell',
    label: 'Sell an item',
    audience: 'member',
    roles: ['seller', 'admin'],
  },
  { to: '/admin', label: 'Admin', audience: 'member', roles: ['admin'] },
  { to: '/account', label: 'My account', audience: 'member' },
  { to: '/login', label: 'Login', audience: 'guest' },
  { to: '/register', label: 'Register', audience: 'guest' },
];

export function isNavItemVisible(item: NavItem, user: User | null) {
  if (item.audience === 'everyone') return true;
  if (item.audience === 'guest') return user === null;
  if (user === null) return false;
  return !item.roles || item.roles.some((role) => user.roles.includes(role));
}
