import { lazy, Suspense } from 'react';
import { env } from '../../config/env';
import { SessionNotice } from '../organisms/SessionNotice';
import { Outlet } from 'react-router';
import { Header } from '../organisms/Header';

const DemoPanel =
  import.meta.env.DEV && env.useDemoApi
    ? lazy(() => import('../organisms/DemoPanel'))
    : null;

export function MainLayout() {
  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <Header />
      <main id="main-content" className="main-content" tabIndex={-1}>
        {DemoPanel && (
          <Suspense fallback={null}>
            <DemoPanel />
          </Suspense>
        )}
        <SessionNotice />
        <Outlet />
      </main>
    </>
  );
}
