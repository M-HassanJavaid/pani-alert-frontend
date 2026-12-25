import { Check } from 'lucide-react';
import { RadioGroup, Switch, ToggleGroup } from 'radix-ui';
import { useId } from 'react';
import { cx } from './cx.js';
import { FieldError } from './Field.jsx';
import { Icon } from './Icon.jsx';

const chip =
  'inline-flex min-h-11 items-center gap-1.5 rounded-pill border border-slate-300 bg-white px-4 font-medium text-navy-900 transition-colors hover:border-tide-600 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 data-[state=checked]:border-tide-600 data-[state=checked]:bg-tide-600 data-[state=checked]:text-white data-[state=on]:border-tide-600 data-[state=on]:bg-tide-600 data-[state=on]:text-white';

function Group({ label, hideLabel, error, helper, children }) {
  const id = useId();
  return (
    <div>
      <p id={id} className={hideLabel ? 'sr-only' : 'mb-2 text-small font-medium text-slate-700'}>
        {label}
      </p>
      {children({
        'aria-labelledby': id,
        'aria-describedby': error ? `${id}-error` : undefined,
        'aria-invalid': error ? true : undefined,
      })}
      {helper && <p className="mt-1 text-small text-slate-500">{helper}</p>}
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

/** Pick one pill. `options` are `{ value, label, disabled? }`; values may be numbers. */
export function ChipGroup({ label, hideLabel, options, value, onChange, error, helper }) {
  return (
    <Group {...{ label, hideLabel, error, helper }}>
      {(aria) => (
        <RadioGroup.Root
          className="flex flex-wrap gap-2"
          value={value == null ? '' : String(value)}
          onValueChange={(v) => onChange(options.find((o) => String(o.value) === v).value)}
          {...aria}
        >
          {options.map((o) => (
            <RadioGroup.Item
              key={o.value}
              value={String(o.value)}
              disabled={o.disabled}
              className={chip}
            >
              <RadioGroup.Indicator>
                <Icon as={Check} size={16} />
              </RadioGroup.Indicator>
              {o.label}
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
      )}
    </Group>
  );
}

/** Pick any number of pills. */
export function MultiChipGroup({ label, options, value, onChange, error, helper }) {
  return (
    <Group {...{ label, error, helper }}>
      {(aria) => (
        <ToggleGroup.Root
          type="multiple"
          className="flex flex-wrap gap-2"
          value={value}
          onValueChange={onChange}
          {...aria}
        >
          {options.map((o) => (
            <ToggleGroup.Item key={o.value} value={o.value} className={chip}>
              {value.includes(o.value) && <Icon as={Check} size={16} />}
              {o.label}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      )}
    </Group>
  );
}

/** Full-width radio rows, for choices that need a line of explanation. */
export function OptionRows({ label, hideLabel, options, value, onChange, error, columns }) {
  return (
    <Group {...{ label, hideLabel, error }}>
      {(aria) => (
        <RadioGroup.Root
          className={cx('grid gap-2', columns && 'md:grid-cols-2')}
          value={value ?? ''}
          onValueChange={onChange}
          {...aria}
        >
          {options.map((o) => (
            <RadioGroup.Item
              key={o.value}
              value={o.value}
              disabled={o.disabled}
              className="group flex min-h-11 w-full items-start gap-3 rounded-card border border-line bg-white p-3 text-left ring-tide-600 transition-colors hover:border-tide-600 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:hover:border-line data-[state=checked]:border-tide-600 data-[state=checked]:bg-tide-50 data-[state=checked]:ring-1"
            >
              <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-pill border-2 border-slate-500 bg-white group-data-[state=checked]:border-tide-600">
                <RadioGroup.Indicator className="size-2.5 rounded-pill bg-tide-600" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap justify-between gap-x-3 font-semibold">
                  {o.label}
                  {o.aside && <span>{o.aside}</span>}
                </span>
                {o.detail && <span className="block text-small text-slate-700">{o.detail}</span>}
              </span>
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
      )}
    </Group>
  );
}

export function Toggle({ label, detail, checked, onChange, disabled }) {
  const id = useId();
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <label htmlFor={id}>
        <span className="font-medium">{label}</span>
        {detail && <span className="block text-small text-slate-500">{detail}</span>}
      </label>
      <span className="flex items-center gap-2">
        <span aria-hidden className="text-small font-medium text-slate-700">
          {checked ? 'On' : 'Off'}
        </span>
        <Switch.Root
          id={id}
          checked={checked}
          onCheckedChange={onChange}
          disabled={disabled}
          className="relative h-7 w-12 rounded-pill bg-slate-500 transition-colors after:absolute after:-inset-y-2 after:inset-x-0 disabled:opacity-50 data-[state=checked]:bg-tide-600"
        >
          <Switch.Thumb className="block size-5 translate-x-1 rounded-pill bg-white transition-transform duration-200 data-[state=checked]:translate-x-6" />
        </Switch.Root>
      </span>
    </div>
  );
}
