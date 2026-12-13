import type { ReactNode } from 'react';

type TableContainerProps = {
  label: string;
  children: ReactNode;
};

// Wide tables scroll inside this frame; it is focusable for keyboard scrolling.
export function TableContainer({ label, children }: TableContainerProps) {
  return (
    <div
      className="table-container"
      role="region"
      aria-label={label}
      tabIndex={0}
    >
      {children}
    </div>
  );
}
