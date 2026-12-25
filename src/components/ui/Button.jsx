import { Link } from 'react-router-dom';
import { useOnline } from '@/lib/hooks.js';
import { cx } from './cx.js';
import { Icon } from './Icon.jsx';

const VARIANTS = {
  primary: 'bg-tide-600 text-white hover:bg-tide-700 active:bg-tide-700',
  secondary: 'border-[1.5px] border-tide-600 bg-white text-tide-600 hover:bg-tide-50',
  quiet: 'border-[1.5px] border-slate-300 bg-white text-navy-900 hover:bg-sand-50',
  destructive: 'border-[1.5px] border-danger-600 bg-white text-danger-600 hover:bg-danger-50',
};

function classes({ variant = 'primary', small, block, className }) {
  return cx(
    'relative inline-flex items-center justify-center gap-2 rounded-button font-semibold transition-colors',
    // Small buttons look 34 px tall but keep a 44 px touch area.
    small
      ? 'min-h-[34px] px-3 text-small after:absolute after:inset-x-0 after:-inset-y-[5px]'
      : 'min-h-11 px-[18px] py-2 text-body',
    block && 'w-full',
    VARIANTS[variant],
    'disabled:border-transparent disabled:bg-slate-200 disabled:text-slate-700',
    className,
  );
}

/**
 * `busy` blocks repeat presses while a request runs. `online` disables the button when offline,
 * for anything that submits.
 */
export function Button({
  variant,
  small,
  block,
  className,
  icon,
  busy,
  online,
  disabled,
  children,
  ...rest
}) {
  const connected = useOnline();
  return (
    <button
      type="button"
      className={classes({ variant, small, block, className })}
      disabled={disabled || busy || (online && !connected)}
      aria-busy={busy || undefined}
      {...rest}
    >
      {icon && <Icon as={icon} size={small ? 16 : 20} />}
      {children}
    </button>
  );
}

export function ButtonLink({ variant, small, block, className, icon, children, ...rest }) {
  return (
    <Link className={classes({ variant, small, block, className })} {...rest}>
      {icon && <Icon as={icon} size={small ? 16 : 20} />}
      {children}
    </Link>
  );
}
