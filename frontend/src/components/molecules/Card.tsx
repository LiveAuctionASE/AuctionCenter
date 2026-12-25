import type { ReactNode } from 'react';

type CardProps = {
  title: ReactNode;
  headingLevel?: 2 | 3;
  media?: ReactNode;
  variant?: 'default' | 'panel';
  className?: string;
  children: ReactNode;
};

export function Card({
  title,
  headingLevel = 2,
  media,
  variant = 'default',
  className,
  children,
}: CardProps) {
  const Heading = headingLevel === 3 ? 'h3' : 'h2';

  return (
    <article
      className={['card', variant === 'panel' && 'surface-panel', className]
        .filter(Boolean)
        .join(' ')}
    >
      {media}
      <Heading>{title}</Heading>
      {children}
    </article>
  );
}
