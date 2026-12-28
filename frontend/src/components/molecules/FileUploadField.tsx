import { useId, useRef } from 'react';
import { Icon } from '../atoms/Icon';

export function FileUploadField({
  label,
  hint,
  accept,
  error,
  onFiles,
}: {
  label: string;
  hint: string;
  accept: string;
  error?: string;
  onFiles: (files: File[], form: HTMLFormElement | null) => void;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="field">
      <label
        className="upload-area"
        htmlFor={id}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          const input = inputRef.current;
          if (input && !input.matches(':disabled'))
            onFiles(Array.from(event.dataTransfer.files), input.form);
        }}
      >
        <input
          ref={inputRef}
          id={id}
          name="photos"
          className="upload-input"
          type="file"
          accept={accept}
          multiple
          aria-label={label}
          aria-invalid={error ? true : undefined}
          aria-describedby={[`${id}-hint`, error && `${id}-error`]
            .filter(Boolean)
            .join(' ')}
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = '';
            onFiles(files, event.currentTarget.form);
          }}
        />
        <span className="upload-icon">
          <Icon name="upload" />
        </span>
        <span>
          <strong>Click to upload</strong> or drag and drop
        </span>
        <span id={`${id}-hint`} className="field-hint">
          {hint}
        </span>
        <span className="upload-browse">
          <Icon name="plus" />
          Browse files
        </span>
      </label>
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}
