import { useId, type ReactNode } from 'react';

type SectionProps = {
  title: string;
  description?: string;
  variant?: 'default' | 'settings' | 'panel';
  id?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
};

export function Section({
  title,
  description,
  variant = 'default',
  id,
  action,
  className,
  children,
}: SectionProps) {
  const headingId = useId();

  return (
    <section
      id={id}
      tabIndex={id ? -1 : undefined}
      className={[
        variant === 'default' ? 'section' : `${variant}-section surface-panel`,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      aria-labelledby={headingId}
    >
      <header
        className={
          [
            variant !== 'default' && 'settings-section-heading',
            action && 'section-heading-actions',
          ]
            .filter(Boolean)
            .join(' ') || undefined
        }
      >
        <div>
          <h2 id={headingId}>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}
