import { useId, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Select } from '../atoms/Select';
export function SelectField({
  label,
  children,
  error,
  hint,
  ...props
}: ComponentPropsWithRef<'select'> & {
  label: string;
  children: ReactNode;
  error?: string;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          [hint && `${id}-hint`, error && `${id}-error`]
            .filter(Boolean)
            .join(' ') || undefined
        }
        {...props}
      >
        {children}
      </Select>
      {hint && (
        <p id={`${id}-hint`} className="field-hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
