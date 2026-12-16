import { useId, type ComponentPropsWithRef } from 'react';
type Props = Omit<ComponentPropsWithRef<'input'>, 'type'> & {
  label: string;
  error?: string;
};
export function CheckboxField({ label, error, id, ...props }: Props) {
  const generated = useId();
  const inputId = id ?? generated;
  return (
    <div className="field">
      <label className="checkbox-label" htmlFor={inputId}>
        <input
          id={inputId}
          type="checkbox"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
          {...props}
        />
        {label}
      </label>
      {error && (
        <p id={`${inputId}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
