import { Link } from 'react-router';
import { Navigation } from '../molecules/Navigation';

export function Header() {
  return (
    <header className="site-header">
      <Link to="/" className="brand">
        LiveBid
      </Link>
      <Navigation />
    </header>
  );
}
