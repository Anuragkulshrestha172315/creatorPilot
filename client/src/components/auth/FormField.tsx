import { useState, type ComponentProps } from 'react';

interface FormFieldProps extends Omit<ComponentProps<'input'>, 'id'> {
  id: string;
  label: string;
  error?: string;
}

const inputClasses =
  'mt-2 block w-full border border-line bg-white/40 px-3.5 py-3 text-sm text-ink outline-none transition-colors placeholder:text-[#99978c] focus-visible:border-forest focus-visible:ring-2 focus-visible:ring-forest/20';

export function FormField({ id, label, error, className, ...inputProps }: FormFieldProps) {
  const describedBy = error ? `${id}-error` : inputProps['aria-describedby'];

  return (
    <div>
      {label && (
        <label className="block text-xs font-semibold text-ink" htmlFor={id}>
          {label}
        </label>
      )}
      <input
        {...inputProps}
        className={`${inputClasses} ${className ?? ''}`}
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
      />
      {error && (
        <p className="mt-1.5 text-xs text-clay-dark" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

interface PasswordFieldProps extends Omit<FormFieldProps, 'type'> {}

export function PasswordField({ id, label, error, className, ...inputProps }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const describedBy = error ? `${id}-error` : inputProps['aria-describedby'];

  return (
    <div>
      {label && (
        <label className="block text-xs font-semibold text-ink" htmlFor={id}>
          {label}
        </label>
      )}
      <div className={`relative ${label ? 'mt-2' : ''}`}>
        <input
          {...inputProps}
          className={`${inputClasses} mt-0 pr-16 ${className ?? ''}`}
          id={id}
          type={visible ? 'text' : 'password'}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
        />
        <button
          className="absolute inset-y-0 right-0 px-3 text-xs font-semibold text-forest underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-clay"
          type="button"
          aria-label={visible ? 'Hide password' : 'Show password'}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      </div>
      {error && (
        <p className="mt-1.5 text-xs text-clay-dark" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

