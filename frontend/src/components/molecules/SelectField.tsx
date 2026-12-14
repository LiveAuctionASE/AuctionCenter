import { useId, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Select } from '../atoms/Select';
export function SelectField({
  label,
  children,
  error,
  ...props
}: ComponentPropsWithRef<'select'> & {
  label: string;
  children: ReactNode;
  error?: string;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        {...props}
      >
        {children}
      </Select>
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
