import type { ComponentPropsWithRef } from 'react';
export function Select(props: ComponentPropsWithRef<'select'>) {
  return <select className="input" {...props} />;
}
