import type { ComponentPropsWithRef } from 'react';
export function TextArea(props: ComponentPropsWithRef<'textarea'>) {
  return <textarea className="input" {...props} />;
}
