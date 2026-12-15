import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Button } from '../atoms/Button';
import { Alert } from '../molecules/Alert';
import { apiErrorMessage } from '../../utils/apiError';
import { focusFirstInvalid } from '../../utils/validation';
export type FieldErrors = Record<string, string | undefined>;
type Props = {
  label: string;
  submitLabel: string;
  successMessage?: string;
  resetOnSuccess?: boolean;
  action: (data: FormData) => Promise<unknown>;
  validate?: (data: FormData) => FieldErrors;
  children?: ReactNode | ((errors: FieldErrors) => ReactNode);
};
export function ActionForm({
  label,
  submitLabel,
  successMessage = 'Changes saved.',
  resetOnSuccess = false,
  action,
  validate,
  children,
}: Props) {
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<string>();
  const [saved, setSaved] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const next = validate?.(data) ?? {};
    setErrors(next);
    setFailure(undefined);
    setSaved(false);
    if (focusFirstInvalid(form, next)) return;
    pending.current = true;
    setBusy(true);
    try {
      await action(data);
      setSaved(true);
      if (resetOnSuccess) form.reset();
    } catch (error) {
      setFailure(apiErrorMessage(error));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <form
      className="form"
      aria-label={label}
      noValidate
      onSubmit={submit}
      onChange={() => {
        setSaved(false);
        setErrors({});
      }}
    >
      {failure && (
        <Alert tone="error" title="Action failed">
          {failure}
        </Alert>
      )}
      {saved && <Alert tone="success" title={successMessage} />}
      <fieldset disabled={busy} className="form-fields">
        {typeof children === 'function' ? children(errors) : children}
        <Button type="submit" isLoading={busy}>
          {submitLabel}
        </Button>
      </fieldset>
    </form>
  );
}
