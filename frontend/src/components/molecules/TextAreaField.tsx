import { useId, type ComponentPropsWithRef } from 'react';
import { TextArea } from '../atoms/TextArea';
export function TextAreaField({
  label,
  error,
  ...props
}: ComponentPropsWithRef<'textarea'> & { label: string; error?: string }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <TextArea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        {...props}
      />
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
