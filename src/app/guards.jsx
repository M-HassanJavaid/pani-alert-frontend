import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ErrorBanner, SkeletonCards } from '@/components/ui/index.js';
import { homePathFor, useAuth } from '@/lib/auth.js';
import { useMe } from '@/lib/hooks.js';

const Waiting = () => (
  <div className="mx-auto w-full max-w-page p-4 md:p-6">
    <SkeletonCards />
  </div>
);

/**
 * Lets one role through. `need` adds a condition on the signed-in user and says where to send
 * people who do not meet it. The API checks everything again; this only avoids dead ends.
 */
export function Guard({ role, need, children }) {
  const status = useAuth((s) => s.status);
  const location = useLocation();
  const me = useMe();
  if (status === 'out') {
    const returnTo = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/c/login?returnTo=${returnTo}`} replace />;
  }
  if (me.isError && !me.data)
    return (
      <div className="mx-auto w-full max-w-page p-4 md:p-6">
        <ErrorBanner error={me.error} onRetry={() => me.refetch()} />
      </div>
    );
  if (!me.data) return <Waiting />;
  if (me.data.role !== role) return <Navigate to={homePathFor(me.data.role)} replace />;
  const elsewhere = need?.(me.data);
  if (elsewhere)
    return (
      <Navigate to={elsewhere} replace state={{ from: location.pathname + location.search }} />
    );
  return children ?? <Outlet />;
}

export function RoleRedirect() {
  const status = useAuth((s) => s.status);
  const me = useMe();
  if (status === 'out') return <Navigate to="/c/login" replace />;
  if (!me.data) return <Waiting />;
  return <Navigate to={homePathFor(me.data.role)} replace />;
}
