import type { ReactNode } from 'react';

type PageHeadingProps = {
  children: ReactNode;
};

export function PageHeading({ children }: PageHeadingProps) {
  return <h1>{children}</h1>;
}
