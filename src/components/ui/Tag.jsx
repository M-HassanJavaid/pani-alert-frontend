import { BadgeCheck, Ban, Check, CircleAlert, Clock, Info, Truck } from 'lucide-react';
import { ORDER_STATUS_LABELS } from '@/shared/index.js';
import { cx } from './cx.js';
import { Icon } from './Icon.jsx';

const VARIANTS = {
  neutral: 'bg-slate-100 text-slate-700',
  success: 'bg-success-50 text-success-600',
  warning: 'bg-warning-50 text-warning-600',
  danger: 'bg-danger-50 text-danger-600',
  info: 'bg-tide-50 text-tide-700',
};

export function Tag({ variant = 'neutral', icon, children }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-pill px-2.5 py-1 text-micro font-medium whitespace-nowrap',
        VARIANTS[variant],
      )}
    >
      {icon && <Icon as={icon} size={14} />}
      {children}
    </span>
  );
}

const STATUS = {
  requested: ['info', Clock],
  accepted: ['info', Check],
  en_route: ['info', Truck],
  delivered: ['success', Check],
  confirmed: ['success', Check],
  auto_closed: ['neutral', Check],
  declined: ['danger', Ban],
  cancelled: ['neutral', Ban],
  expired: ['warning', CircleAlert],
};

export function StatusTag({ status, flagged }) {
  if (flagged)
    return (
      <Tag variant="warning" icon={CircleAlert}>
        Short delivery
      </Tag>
    );
  const [variant, icon] = STATUS[status] ?? ['neutral', Info];
  return (
    <Tag variant={variant} icon={icon}>
      {ORDER_STATUS_LABELS[status] ?? status}
    </Tag>
  );
}

/** Gold is reserved for this badge. */
export const VerifiedBadge = () => (
  <span className="inline-flex items-center gap-1 text-micro font-medium text-navy-900">
    <Icon as={BadgeCheck} size={16} className="text-gold-500" />
    Verified owner
  </span>
);
