import type { ReactNode } from 'react';

export function AccountSummary({
  name,
  email,
  children,
}: {
  name: string;
  email: string;
  children?: ReactNode;
}) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase();

  return (
    <header className="account-summary">
      <div className="account-avatar" aria-hidden="true">
        {initials}
      </div>
      <div className="account-identity">
        <h2>{name}</h2>
        <p className="account-email">{email}</p>
        {children}
      </div>
    </header>
  );
}
