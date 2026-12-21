import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TabList } from '../../src/components/molecules/TabList';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function pressKey(key: string) {
  act(() => {
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    );
  });
}

it.each([
  {
    value: 'form',
    keys: ['End', 'ArrowRight'],
    expected: ['lots', 'form'],
  },
  {
    value: 'lots',
    keys: ['Home', 'ArrowLeft'],
    expected: ['form', 'lots'],
  },
])(
  'follows focus through $keys while selection updates are deferred',
  ({ value, keys, expected }) => {
    const onChange = vi.fn();
    // Keep the controlled value unchanged to model a pending router transition.
    act(() =>
      root.render(
        createElement(TabList, {
          id: 'catalogue',
          label: 'Lot preparation',
          tabs: [
            { id: 'form', label: 'Create lot' },
            { id: 'lots', label: 'Lots' },
          ],
          value,
          onChange,
        }),
      ),
    );
    container
      .querySelector<HTMLButtonElement>(`#catalogue-${value}-tab`)!
      .focus();

    // Staying on the selected tab must not add another browser history entry.
    pressKey(value === 'form' ? 'Home' : 'End');
    expect(onChange).not.toHaveBeenCalled();

    for (const [index, key] of keys.entries()) {
      pressKey(key);
      expect(document.activeElement?.id).toBe(
        `catalogue-${expected[index]}-tab`,
      );
      expect(onChange).toHaveBeenNthCalledWith(index + 1, expected[index]);
    }
  },
);
