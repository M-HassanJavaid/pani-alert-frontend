import { useId } from 'react';
import { cx } from './cx.js';

/** White card. `highlight` marks the one card that needs attention; `warning` flags a problem. */
export function Card({
  title,
  action,
  highlight,
  warning,
  className,
  children,
  as: Tag = 'section',
}) {
  const id = useId();
  return (
    <Tag
      aria-labelledby={title ? id : undefined}
      className={cx(
        'rounded-card p-5',
        highlight
          ? 'border-2 border-tide-600 bg-tide-50'
          : warning
            ? 'border border-warning-600 bg-warning-50'
            : 'border border-line bg-white',
        className,
      )}
    >
      {(title || action) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 id={id}>{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </Tag>
  );
}

export function Tile({ label, value, detail }) {
  return (
    <div className="rounded-card border border-line bg-white p-5">
      <p className="text-small text-slate-500">{label}</p>
      <p className="font-display text-h1 font-bold">{value}</p>
      {detail && <p className="text-small text-slate-500">{detail}</p>}
    </div>
  );
}
