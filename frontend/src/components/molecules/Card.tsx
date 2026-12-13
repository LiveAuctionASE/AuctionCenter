import type { ReactNode } from 'react';

type CardProps = {
  title: string;
  headingLevel?: 2 | 3;
  children: ReactNode;
};

export function Card({ title, headingLevel = 2, children }: CardProps) {
  const Heading = headingLevel === 3 ? 'h3' : 'h2';

  return (
    <article className="card">
      <Heading>{title}</Heading>
      {children}
    </article>
  );
}
