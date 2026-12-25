import { formatGallons, formatNumber } from '@/shared/index.js';
import { cx } from './cx.js';

const track = 'flex h-2.5 w-full overflow-hidden rounded-pill bg-slate-200';
const fill = 'h-full transition-[width] duration-200 ease-brand';

/** `value` from 0 to 1. */
export function Progress({ label, value, text }) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={text}
      className={track}
    >
      <div className={cx(fill, 'rounded-pill bg-tide-600')} style={{ width: `${percent}%` }} />
    </div>
  );
}

/** Tanker load by home: aqua for neighbours, tide for you. */
export function PoolBar({ members, capacity }) {
  const filled = members.reduce((sum, m) => sum + m.gallons, 0);
  return (
    <div>
      <div
        role="img"
        aria-label={`${formatNumber(filled)} of ${formatGallons(capacity)} filled`}
        className={cx(track, 'gap-0.5')}
      >
        {members.map((m, i) => (
          <div
            key={m.id ?? i}
            className={cx(fill, m.isYou ? 'bg-tide-600' : 'bg-aqua-400')}
            style={{ width: `${(m.gallons / capacity) * 100}%` }}
          />
        ))}
      </div>
      <p aria-hidden className="mt-1 text-small text-slate-700">
        {formatNumber(filled)} of {formatGallons(capacity)} filled
      </p>
    </div>
  );
}

/** Chance of ordering: bar plus number. */
export function ProbabilityBar({ percent }) {
  const [bar, text] =
    percent >= 70
      ? ['bg-aqua-400', 'font-bold text-navy-900']
      : percent >= 40
        ? ['bg-tide-600', 'text-navy-900']
        : ['bg-slate-500', 'text-slate-700'];
  return (
    <span className="inline-flex w-36 items-center gap-2">
      <span aria-hidden className={cx(track, 'min-w-0 flex-1')}>
        <span className={cx(fill, bar)} style={{ width: `${percent}%` }} />
      </span>
      <span className={cx('w-10 text-right', text)}>{percent}%</span>
    </span>
  );
}

/**
 * Segmented bar with a label over each step. `current` is an index: -1 before the first step,
 * steps.length when done.
 */
export function Stepper({ label, steps, current }) {
  return (
    <ol aria-label={label} className="flex gap-1.5">
      {steps.map((step, i) => {
        const state = i < current ? 'done' : i === current ? 'current' : 'to do';
        return (
          <li
            key={step}
            aria-current={i === current ? 'step' : undefined}
            className="min-w-0 flex-1"
          >
            <span
              className={cx(
                'block text-micro font-medium',
                i === current ? 'font-semibold text-navy-900' : 'text-slate-500',
              )}
            >
              {step}
              <span className="sr-only">, {state}</span>
            </span>
            <span
              className={cx(
                'mt-1 block h-2 rounded-pill transition-colors duration-200',
                i <= current ? 'bg-tide-600' : 'bg-slate-200',
              )}
            />
          </li>
        );
      })}
    </ol>
  );
}

/** Small bar chart with every value written out, so it needs no separate text alternative. */
export function BarChart({ label, bars, format = formatNumber }) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <ul aria-label={label} className="flex items-end gap-2">
      {bars.map((b) => (
        <li
          key={b.key ?? b.label}
          className="flex min-w-0 flex-1 flex-col items-center gap-1 text-micro"
        >
          <span className="text-slate-700">{format(b.value)}</span>
          <span
            aria-hidden
            className="w-full max-w-12 rounded-t-tail bg-tide-600"
            style={{ height: `${Math.max(2, (b.value / max) * 112)}px` }}
          />
          <span className="text-center text-slate-500">{b.label}</span>
        </li>
      ))}
    </ul>
  );
}
