import { NavLink } from 'react-router';
import { isNavItemVisible, navItems } from '../../config/navigation';
import type { User } from '../../types/auth';

type NavigationProps = {
  user: User | null;
  id?: string;
  label?: string;
  isOpen?: boolean;
  onNavigate?: () => void;
  onLogout?: () => void;
};

export function Navigation({
  user,
  id,
  label = 'Main navigation',
  isOpen = false,
  onNavigate,
  onLogout,
}: NavigationProps) {
  return (
    <nav id={id} aria-label={label} className={isOpen ? 'is-open' : undefined}>
      {navItems
        .filter((item) => isNavItemVisible(item, user))
        .map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onNavigate}
          >
            {item.label}
          </NavLink>
        ))}
      {user && (
        <>
          <span className="nav-user">Signed in as {user.name}</span>
          <button type="button" className="link-button" onClick={onLogout}>
            Log out
          </button>
        </>
      )}
    </nav>
  );
}
