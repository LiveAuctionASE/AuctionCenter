import type { ComponentPropsWithRef } from 'react';
import { Link, type LinkProps } from 'react-router';
import { Spinner } from './Spinner';

type ButtonVariant = 'primary' | 'secondary';

function buttonClassName(variant: ButtonVariant, className?: string) {
  return ['button', `button-${variant}`, className].filter(Boolean).join(' ');
}

type ButtonProps = ComponentPropsWithRef<'button'> & {
  variant?: ButtonVariant;
  isLoading?: boolean;
};

export function Button({
  variant = 'primary',
  isLoading = false,
  disabled,
  type = 'button',
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClassName(variant, className)}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      {...props}
    >
      {isLoading && <Spinner />}
      {children}
    </button>
  );
}

type ButtonLinkProps = LinkProps & {
  variant?: ButtonVariant;
};

export function ButtonLink({
  variant = 'primary',
  className,
  ...props
}: ButtonLinkProps) {
  return <Link className={buttonClassName(variant, className)} {...props} />;
}
