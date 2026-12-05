/**
 * NewerVersionToast (DW-610): once another window on a newer build has moved
 * the device's database past this one, the toast says so and offers Refresh;
 * nothing reloads until Refresh is tapped. The flag comes from a stub of
 * newerVersionOpen, driven per test.
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement, forwardRef, type ComponentType, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const flag = vi.hoisted(() => {
  let open = false;
  const listeners = new Set<() => void>();
  return {
    get: () => open,
    set(next: boolean) {
      open = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
});

vi.mock('../../../services/newerVersionOpen', () => ({
  getNewerVersionOpen: flag.get,
  subscribeNewerVersionOpen: flag.subscribe,
}));

const MOTION_PROPS = new Set(['initial', 'animate', 'exit', 'transition']);

// Every `m.<tag>` renders the plain tag without Motion's props, so the toast
// appears at once instead of waiting on an animation.
vi.mock('motion/react', () => {
  const byTag = new Map<string, ComponentType>();
  const motionFor = (tag: string) => {
    let component = byTag.get(tag);
    if (!component) {
      component = forwardRef<HTMLElement, Record<string, unknown>>(function Motion(
        { children, ...props },
        ref
      ) {
        const rest = Object.fromEntries(
          Object.entries(props).filter(([key]) => !MOTION_PROPS.has(key))
        );
        return createElement(tag, { ...rest, ref }, children as ReactNode);
      }) as unknown as ComponentType;
      byTag.set(tag, component);
    }
    return component;
  };
  return {
    m: new Proxy({}, { get: (_target, tag: string) => motionFor(tag) }),
    AnimatePresence: ({ children }: { children?: ReactNode }) => children,
    useReducedMotion: () => false,
  };
});

import { NewerVersionToast } from '../NewerVersionToast';

const MESSAGE = 'A newer version of the app is open in another window.';

describe('NewerVersionToast', () => {
  const reload = vi.fn();

  beforeEach(() => {
    flag.set(false);
    vi.stubGlobal('location', { reload });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    reload.mockReset();
  });

  it('shows nothing until a newer version is open, then the message with Refresh', () => {
    render(<NewerVersionToast />);
    expect(screen.queryByTestId('newer-version-toast')).toBeNull();

    act(() => flag.set(true));

    const toast = screen.getByTestId('newer-version-toast');
    expect(toast).toBeVisible();
    expect(toast).toHaveAttribute('role', 'status');
    expect(screen.getByText(MESSAGE)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeVisible();
    // It never reloads by itself.
    expect(reload).not.toHaveBeenCalled();
  });

  it('reloads the window once when Refresh is tapped', async () => {
    const user = userEvent.setup();
    flag.set(true);
    render(<NewerVersionToast />);

    await user.click(screen.getByRole('button', { name: 'Refresh' }));

    expect(reload).toHaveBeenCalledTimes(1);
  });
});
