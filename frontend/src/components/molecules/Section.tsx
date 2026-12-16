import { useId, type ReactNode } from 'react';

type SectionProps = {
  title: string;
  description?: string;
  variant?: 'default' | 'settings';
  children: ReactNode;
};

export function Section({
  title,
  description,
  variant = 'default',
  children,
}: SectionProps) {
  const headingId = useId();

  return (
    <section
      className={variant === 'settings' ? 'settings-section' : 'section'}
      aria-labelledby={headingId}
    >
      <header
        className={
          variant === 'settings' ? 'settings-section-heading' : undefined
        }
      >
        <h2 id={headingId}>{title}</h2>
        {description && <p>{description}</p>}
      </header>
      {children}
    </section>
  );
}
