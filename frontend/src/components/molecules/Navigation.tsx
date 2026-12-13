import { NavLink } from 'react-router';

export function Navigation() {
  return (
    <nav aria-label="Main navigation">
      <NavLink to="/" end>
        Home
      </NavLink>
      <NavLink to="/auctions">Auctions</NavLink>
      <NavLink to="/login">Login</NavLink>
    </nav>
  );
}
