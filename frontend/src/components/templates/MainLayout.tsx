import { Outlet } from 'react-router';
import { Header } from '../organisms/Header';

export function MainLayout() {
  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <Header />
      <main id="main-content" className="main-content" tabIndex={-1}>
        <Outlet />
      </main>
    </>
  );
}
