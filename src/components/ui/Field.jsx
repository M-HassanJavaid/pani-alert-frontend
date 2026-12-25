import { CircleAlert } from 'lucide-react';
import { forwardRef, useId } from 'react';
import { cx } from './cx.js';
import { Icon } from './Icon.jsx';

const control =
  'min-h-11 w-full rounded-input border border-slate-300 bg-white px-3 text-body text-navy-900 placeholder:text-slate-500 aria-invalid:border-danger-600 disabled:bg-slate-100';

export function FieldError({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} className="mt-1 flex items-start gap-1 text-small text-danger-600">
      <Icon as={CircleAlert} size={16} className="mt-0.5" />
      <span>{children}</span>
    </p>
  );
}

/** Label above, helper and error below, all tied to the control. */
function Field({ label, helper, error, optional, className, children }) {
  const id = useId();
  const describedBy = cx(helper && `${id}-help`, error && `${id}-error`) || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-small font-medium text-slate-700">
        {label}
        {optional && <span className="font-normal text-slate-500"> (optional)</span>}
      </label>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
      {helper && (
        <p id={`${id}-help`} className="mt-1 text-small text-slate-500">
          {helper}
        </p>
      )}
      <FieldError id={`${id}-error`}>{error}</FieldError>
    </div>
  );
}

const split = ({ label, helper, error, optional, className, ...rest }) => [
  { label, helper, error, optional, className },
  rest,
];

export const Input = forwardRef(function Input({ inputClassName, ...props }, ref) {
  const [field, rest] = split(props);
  return (
    <Field {...field}>
      {(aria) => <input ref={ref} className={cx(control, inputClassName)} {...aria} {...rest} />}
    </Field>
  );
});

export const Textarea = forwardRef(function Textarea(props, ref) {
  const [field, rest] = split(props);
  return (
    <Field {...field}>
      {(aria) => (
        <textarea ref={ref} rows={3} className={cx(control, 'py-2')} {...aria} {...rest} />
      )}
    </Field>
  );
});

export const Select = forwardRef(function Select({ children, ...props }, ref) {
  const [field, rest] = split(props);
  return (
    <Field {...field}>
      {(aria) => (
        <select ref={ref} className={control} {...aria} {...rest}>
          {children}
        </select>
      )}
    </Field>
  );
});

export const Checkbox = forwardRef(function Checkbox({ children, ...rest }, ref) {
  return (
    <label className="flex min-h-11 items-start gap-3 py-2">
      <input
        ref={ref}
        type="checkbox"
        className="mt-0.5 size-5 shrink-0 accent-tide-600"
        {...rest}
      />
      <span>{children}</span>
    </label>
  );
});
