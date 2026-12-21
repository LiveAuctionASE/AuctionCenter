import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { Button } from '../atoms/Button';
import { Alert } from '../molecules/Alert';
import { apiErrorMessage, apiFieldErrors } from '../../utils/apiError';
import { focusFirstInvalid } from '../../utils/validation';
export type FieldErrors = Record<string, string | undefined>;
type Props = {
  label: string;
  className?: string;
  submitLabel: ReactNode;
  successMessage?: string;
  resetOnSuccess?: boolean;
  action: (data: FormData) => Promise<unknown>;
  validate?: (data: FormData) => FieldErrors;
  children?: ReactNode | ((errors: FieldErrors) => ReactNode);
  secondaryAction?: ReactNode;
  stickyActions?: boolean;
  actionHint?: ReactNode;
};
export function ActionForm({
  label,
  className,
  submitLabel,
  successMessage = 'Changes saved.',
  resetOnSuccess = false,
  action,
  validate,
  children,
  secondaryAction,
  stickyActions = false,
  actionHint,
}: Props) {
  const pending = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<string>();
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    // Server errors arrive while the fieldset is disabled. Focus after it is enabled.
    if (!busy && formRef.current) focusFirstInvalid(formRef.current, errors);
  }, [busy, errors]);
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
      const fields = apiFieldErrors(
        error,
        Array.from(form.elements, (field) => field.getAttribute('name') ?? ''),
      );
      setErrors(fields);
      setFailure(apiErrorMessage(error));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <form
      ref={formRef}
      className={['form', className].filter(Boolean).join(' ')}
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
        {secondaryAction || stickyActions ? (
          <div
            className={['form-actions', stickyActions && 'form-actions-sticky']
              .filter(Boolean)
              .join(' ')}
          >
            {actionHint && (
              <span className="form-action-hint">{actionHint}</span>
            )}
            {secondaryAction}
            <Button type="submit" isLoading={busy}>
              {submitLabel}
            </Button>
          </div>
        ) : (
          <Button type="submit" isLoading={busy}>
            {submitLabel}
          </Button>
        )}
      </fieldset>
    </form>
  );
}
