import { Star } from 'lucide-react';
import { RadioGroup } from 'radix-ui';
import { useId } from 'react';
import { FieldError, cx } from '@/components/ui/index.js';

/** One to five stars. Arrow keys move between them. */
export function StarRating({ label, value, onChange, error }) {
  const id = useId();
  return (
    <div>
      <p id={id} className="mb-1 text-small font-medium text-slate-700">
        {label}
      </p>
      <RadioGroup.Root
        aria-labelledby={id}
        aria-describedby={error ? `${id}-error` : undefined}
        value={value ? String(value) : ''}
        onValueChange={(v) => onChange(Number(v))}
        className="flex"
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <RadioGroup.Item
            key={n}
            value={String(n)}
            aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`}
            className="flex size-11 items-center justify-center rounded-button"
          >
            <Star
              aria-hidden
              size={28}
              strokeWidth={1.75}
              className={cx(n <= (value ?? 0) ? 'fill-tide-600 text-tide-600' : 'text-slate-500')}
            />
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}
