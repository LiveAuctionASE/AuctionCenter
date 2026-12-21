import type { ReactNode } from 'react';

type Tab = { id: string; label: ReactNode };

export function TabList({
  id,
  label,
  tabs,
  value,
  onChange,
}: {
  id: string;
  label: string;
  tabs: Tab[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div
      className="tab-list"
      role="tablist"
      aria-label={label}
      onKeyDown={(event) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const current = tabs.findIndex((tab) => tab.id === value);
        const index = {
          ArrowRight: (current + 1) % tabs.length,
          ArrowLeft: (current + tabs.length - 1) % tabs.length,
          Home: 0,
          End: tabs.length - 1,
        }[event.key];
        if (index === undefined) return;
        event.preventDefault();
        if (tabs[index].id !== value) onChange(tabs[index].id);
        event.currentTarget
          .querySelectorAll<HTMLButtonElement>('[role="tab"]')
          [index]?.focus();
      }}
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          id={`${id}-${tab.id}-tab`}
          className="tab"
          type="button"
          role="tab"
          aria-selected={value === tab.id}
          aria-controls={`${id}-${tab.id}-panel`}
          tabIndex={value === tab.id ? 0 : -1}
          onClick={() => {
            if (tab.id !== value) onChange(tab.id);
          }}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function TabPanel({
  id,
  tab,
  active,
  children,
}: {
  id: string;
  tab: string;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <div
      id={`${id}-${tab}-panel`}
      className="tab-panel"
      role="tabpanel"
      aria-labelledby={`${id}-${tab}-tab`}
      hidden={!active}
      tabIndex={0}
    >
      {children}
    </div>
  );
}
