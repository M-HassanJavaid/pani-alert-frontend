import { CircleAlert, CircleCheck, Info, WifiOff } from 'lucide-react';
import { useEffect } from 'react';
import { useOnline } from '@/lib/hooks.js';
import { useToasts } from '@/lib/toast.js';
import { Button } from './Button.jsx';
import { cx } from './cx.js';
import { Icon } from './Icon.jsx';

const BANNERS = {
  info: ['border-tide-600 bg-tide-50', 'text-tide-600', Info],
  success: ['border-success-600 bg-success-50', 'text-success-600', CircleCheck],
  warning: ['border-warning-600 bg-warning-50', 'text-warning-600', CircleAlert],
  danger: ['border-danger-600 bg-danger-50', 'text-danger-600', CircleAlert],
};

export function Banner({ variant = 'info', title, action, children, role }) {
  const [box, tint, icon] = BANNERS[variant];
  return (
    <div
      role={role ?? (variant === 'danger' ? 'alert' : 'status')}
      className={cx('flex flex-wrap items-center gap-3 rounded-card border p-4', box)}
    >
      <Icon as={icon} className={tint} />
      <div className="min-w-0 flex-1 basis-48">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="text-slate-700">{children}</div>}
      </div>
      {action}
    </div>
  );
}

export const ErrorBanner = ({ error, onRetry }) => (
  <Banner
    variant="danger"
    action={
      onRetry && (
        <Button small variant="quiet" onClick={onRetry}>
          Retry
        </Button>
      )
    }
  >
    {error.message}
  </Banner>
);

export function OfflineBanner() {
  if (useOnline()) return null;
  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 bg-navy-900 px-4 py-2 text-white"
    >
      <Icon as={WifiOff} />
      You are offline
    </div>
  );
}

const TOAST_MS = 2600;
export function Toaster() {
  const { message, id } = useToasts();
  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => useToasts.setState({ message: null }), TOAST_MS);
    return () => clearTimeout(timer);
  }, [message, id]);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-24 z-[1200] flex justify-center md:bottom-6"
    >
      {message && (
        <p
          key={id}
          className="animate-enter rounded-card bg-navy-900 px-4 py-3 text-white shadow-float"
        >
          {message}
        </p>
      )}
    </div>
  );
}

export function EmptyState({ icon, action, children }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
      <span className="rounded-pill bg-aqua-100 p-4 text-navy-900">
        <Icon as={icon} size={32} />
      </span>
      <p className="max-w-sm text-slate-700">{children}</p>
      {action}
    </div>
  );
}

export const Skeleton = ({ className = 'h-6' }) => (
  <div aria-hidden className={cx('animate-pulse rounded-input bg-slate-200', className)} />
);

/** Placeholder cards for a page or section that is still loading. */
export const SkeletonCards = ({ count = 2, height = 'h-40' }) => (
  <div role="status" className="grid gap-4">
    <span className="sr-only">Loading</span>
    {Array.from({ length: count }, (_, i) => (
      <Skeleton key={i} className={cx('rounded-card', height)} />
    ))}
  </div>
);

/** Shows the loading and error states of a query, then its data. Old data stays during a refetch. */
export function Loaded({ query, skeleton = <SkeletonCards />, children }) {
  if (query.data !== undefined) return children(query.data);
  if (query.isError) return <ErrorBanner error={query.error} onRetry={() => query.refetch()} />;
  return skeleton;
}
