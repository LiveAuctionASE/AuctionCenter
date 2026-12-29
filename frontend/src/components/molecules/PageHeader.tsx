import type { ReactNode } from 'react';
import { PageHeading } from '../atoms/PageHeading';

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        <PageHeading>{title}</PageHeading>
        <p className="page-description">{description}</p>
      </div>
      {action}
    </header>
  );
}
