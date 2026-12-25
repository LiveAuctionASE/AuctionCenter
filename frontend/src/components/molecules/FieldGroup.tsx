import { useId, type ReactNode } from 'react';
import { Icon, type IconName } from '../atoms/Icon';

export function FieldGroup({
  title,
  children,
  className,
  description,
  icon,
  step,
}: {
  title: string;
  children: ReactNode;
  className?: string;
  description?: string;
  icon?: IconName;
  step?: string;
}) {
  const titleId = useId();
  return (
    <fieldset
      className={['field-group', className].filter(Boolean).join(' ')}
      aria-labelledby={titleId}
    >
      <legend className="field-group-legend">
        <span className="field-group-heading">
          {icon && (
            <span className="icon-chip">
              <Icon name={icon} />
            </span>
          )}
          <span>
            <span id={titleId}>{title}</span>
            {description && (
              <span className="field-group-description">{description}</span>
            )}
          </span>
          {step && (
            <span className="field-group-step" aria-hidden="true">
              {step}
            </span>
          )}
        </span>
      </legend>
      <div className="stack">{children}</div>
    </fieldset>
  );
}
