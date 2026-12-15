import { useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useAuth } from '../../hooks/useAuth';
import { Navigation } from '../molecules/Navigation';

export function Header() {
  const { user, logout } = useAuth();
  const location = useLocation();
  // Remembering the page where the menu opened closes it after any navigation.
  const [menuOpenedAt, setMenuOpenedAt] = useState<string | null>(null);
  const isMenuOpen = menuOpenedAt === location.key;
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  function closeMenu() {
    setMenuOpenedAt(null);
  }

  return (
    <header
      className="site-header"
      onKeyDown={(event) => {
        if (event.key === 'Escape' && isMenuOpen) {
          closeMenu();
          menuButtonRef.current?.focus();
        }
      }}
    >
      <Link to="/" className="brand" onClick={closeMenu}>
        LiveBid
      </Link>
      <button
        ref={menuButtonRef}
        type="button"
        className="menu-button"
        aria-expanded={isMenuOpen}
        aria-controls="main-navigation"
        onClick={() => setMenuOpenedAt(isMenuOpen ? null : location.key)}
      >
        Menu
      </button>
      <Navigation
        id="main-navigation"
        user={user}
        isOpen={isMenuOpen}
        onNavigate={closeMenu}
        onLogout={() => {
          closeMenu();
          return logout();
        }}
      />
    </header>
  );
}
