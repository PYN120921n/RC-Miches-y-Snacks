import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export const controlClass =
  'block w-full min-h-11 rounded-xl border border-rc-200 bg-white px-3.5 py-2 text-base text-ink placeholder:text-ink-soft/60 transition-colors hover:border-rc-300 focus-visible:border-rc-600 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-rc-600 disabled:bg-rc-50 disabled:text-ink-soft aria-[invalid=true]:border-red-700';

interface FieldShellProps {
  label: ReactNode;
  htmlFor: string;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}

export function FieldShell({ label, htmlFor, hint, error, required, className, children }: FieldShellProps) {
  return (
    <div className={cn('grid gap-1.5', className)}>
      <label htmlFor={htmlFor} className="text-sm font-bold text-rc-900">
        {label}
        {required && (
          <span className="text-rc-600" aria-hidden>
            {' '}
            *
          </span>
        )}
      </label>
      {children}
      {hint && !error && <p className="text-sm text-ink-soft">{hint}</p>}
      {error && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

type Shared = { label: ReactNode; hint?: ReactNode; error?: string; wrapperClassName?: string };

export function TextField({
  label,
  hint,
  error,
  wrapperClassName,
  className,
  id,
  name,
  required,
  ...props
}: Shared & ComponentProps<'input'>) {
  const fid = id ?? name ?? '';
  return (
    <FieldShell label={label} htmlFor={fid} hint={hint} error={error} required={required} className={wrapperClassName}>
      <input id={fid} name={name} required={required} aria-invalid={error ? true : undefined} className={cn(controlClass, className)} {...props} />
    </FieldShell>
  );
}

export function TextAreaField({
  label,
  hint,
  error,
  wrapperClassName,
  className,
  id,
  name,
  required,
  ...props
}: Shared & ComponentProps<'textarea'>) {
  const fid = id ?? name ?? '';
  return (
    <FieldShell label={label} htmlFor={fid} hint={hint} error={error} required={required} className={wrapperClassName}>
      <textarea id={fid} name={name} required={required} aria-invalid={error ? true : undefined} className={cn(controlClass, 'min-h-24 resize-y', className)} {...props} />
    </FieldShell>
  );
}

export function SelectField({
  label,
  hint,
  error,
  wrapperClassName,
  className,
  id,
  name,
  required,
  children,
  ...props
}: Shared & ComponentProps<'select'>) {
  const fid = id ?? name ?? '';
  return (
    <FieldShell label={label} htmlFor={fid} hint={hint} error={error} required={required} className={wrapperClassName}>
      <select id={fid} name={name} required={required} aria-invalid={error ? true : undefined} className={cn(controlClass, 'pr-9', className)} {...props}>
        {children}
      </select>
    </FieldShell>
  );
}

/** Interruptor accesible (checkbox nativo con apariencia de switch). */
export function Toggle({
  label,
  description,
  className,
  ...props
}: Omit<ComponentProps<'input'>, 'type' | 'className'> & { label: ReactNode; description?: ReactNode; className?: string }) {
  return (
    <label className={cn('flex cursor-pointer items-start gap-3', className)}>
      <input type="checkbox" className="peer sr-only" {...props} />
      <span
        aria-hidden
        className="relative mt-0.5 inline-block h-6 w-11 shrink-0 rounded-full bg-rc-200 transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-rc-600 peer-checked:after:translate-x-5 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-rc-600 peer-disabled:opacity-50"
      />
      <span className="grid gap-0.5">
        <span className="font-bold text-rc-900">{label}</span>
        {description && <span className="text-sm text-ink-soft">{description}</span>}
      </span>
    </label>
  );
}

/** Casilla de verificación con texto. */
export function CheckField({ label, className, ...props }: Omit<ComponentProps<'input'>, 'type' | 'className'> & { label: ReactNode; className?: string }) {
  return (
    <label className={cn('flex cursor-pointer items-start gap-3 text-sm leading-snug', className)}>
      <input type="checkbox" className="mt-0.5 size-5 shrink-0 cursor-pointer rounded border-rc-300 accent-rc-600" {...props} />
      <span>{label}</span>
    </label>
  );
}
