import type { ReactNode } from 'react';

type CardProps = {
  title: ReactNode;
  headingLevel?: 2 | 3;
  media?: ReactNode;
  children: ReactNode;
};

export function Card({ title, headingLevel = 2, media, children }: CardProps) {
  const Heading = headingLevel === 3 ? 'h3' : 'h2';

  return (
    <article className="card">
      {media}
      <Heading>{title}</Heading>
      {children}
    </article>
  );
}
