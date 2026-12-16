import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../hooks/useAuth';
import { hasRole } from '../utils/access';
import type { Role } from '../types/auth';
import { LoadingState } from '../components/molecules/LoadingState';
import { PageHeading } from '../components/atoms/PageHeading';
export function RequireAccess({ roles }: { roles?: Role[] }) {
  const { user, status } = useAuth();
  const location = useLocation();
  if (!user && status === 'loading')
    return <LoadingState label="Checking your session…" />;
  if (!user && status === 'error')
    return (
      <>
        <PageHeading>Account access unavailable</PageHeading>
        <p>Retry the session check above to access your account.</p>
      </>
    );
  if (!user)
    return (
      <Navigate
        to={`/login?returnTo=${encodeURIComponent(location.pathname + location.search + location.hash)}`}
        replace
      />
    );
  if (roles && !hasRole(user, roles))
    return (
      <>
        <PageHeading>Access denied</PageHeading>
        <p>Your account does not have permission to open this page.</p>
      </>
    );
  return <Outlet />;
}
