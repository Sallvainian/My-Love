/**
 * NotificationsBell: the header bell on every surface, its dot while an update
 * is ready (native shell) or any line is unread, and the Notifications
 * drop-down: New and Old tabs, "Update now" (native shell only) and the lines.
 * Each kind's line is in `NotificationsBell.kinds.test.tsx`, the pinned Daily
 * line in `NotificationsBell.pinned.test.tsx`, and the shared helpers in
 * `NotificationsBellKit.tsx`. The update status comes from a stub of
 * nativeUpdates' store, driven per test; the lines come from the real store.
 */
import { act, cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import 'fake-indexeddb/auto';
import { createElement, forwardRef, type ComponentType, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { UpdateStatus } from '../../../services/nativeUpdates';
import { useAppStore } from '../../../stores/useAppStore';

const fetchDailyDay = vi.fn();
const fetchCoupleStreak = vi.fn();

// Only NotificationsBell.pinned.test.tsx's midnight tests read the day; none here call these.
vi.mock('../../../api/dailyQuestionApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../api/dailyQuestionApi')>()),
  fetchDailyDay: (...args: unknown[]) => fetchDailyDay(...args),
  fetchCoupleStreak: (...args: unknown[]) => fetchCoupleStreak(...args),
}));

const isNativePlatform = vi.hoisted(() => vi.fn(() => true));
vi.mock('@capacitor/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@capacitor/core')>()),
  Capacitor: { isNativePlatform },
}));

const store = vi.hoisted(() => {
  let status: UpdateStatus = { state: 'idle' };
  const listeners = new Set<() => void>();
  return {
    get: () => status,
    set(next: UpdateStatus) {
      status = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    openUpdateConfirm: vi.fn(),
  };
});

vi.mock('../../../services/nativeUpdates', () => ({
  getUpdateStatus: store.get,
  subscribeUpdateStatus: store.subscribe,
  openUpdateConfirm: store.openUpdateConfirm,
}));

const MOTION_PROPS = new Set(['initial', 'animate', 'exit', 'transition']);

// Every `m.<tag>` renders the plain tag without Motion's props, so the list
// opens and closes at once instead of waiting on an animation.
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
    AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
    useReducedMotion: () => false,
  };
});

import { NotificationsBell } from '../NotificationsBell';
import {
  bell,
  list,
  renderBell,
  setVisibility,
  markBellKindRead,
  markBellLineRead,
  setView,
  openPartnerPage,
  loadDailyHistory,
  PARTNER,
  bellLine,
  showLines,
} from './NotificationsBellKit';

beforeEach(() => {
  store.set({ state: 'idle' });
  store.openUpdateConfirm.mockClear();
  isNativePlatform.mockReturnValue(true);
  markBellKindRead.mockClear();
  markBellLineRead.mockClear();
  setView.mockClear();
  openPartnerPage.mockClear();
  loadDailyHistory.mockClear();
  useAppStore.setState({
    bellLines: [],
    partner: null,
    partnerKnown: false,
    markBellKindRead,
    markBellLineRead,
    setView,
    openPartnerPage,
    loadDailyHistory,
  });
});

afterEach(() => {
  cleanup();
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
});

describe('NotificationsBell', () => {
  it('is a 44px round button like the gear, closed and muted at first', () => {
    renderBell();

    expect(bell()).toHaveAttribute('type', 'button');
    expect(bell()).toHaveAttribute('aria-expanded', 'false');
    expect(bell()).toHaveClass('min-h-11', 'min-w-11', 'rounded-full', 'text-muted');
    expect(list()).not.toBeInTheDocument();
  });

  it('shows the dot only while an update is ready or a line is unread', () => {
    renderBell();
    expect(screen.queryByTestId('nav-notifications-dot')).not.toBeInTheDocument();

    act(() => store.set({ state: 'downloading', percent: 50 }));
    expect(screen.queryByTestId('nav-notifications-dot')).not.toBeInTheDocument();

    act(() => store.set({ state: 'ready' }));
    const dot = screen.getByTestId('nav-notifications-dot');
    expect(bell()).toContainElement(dot);
    // Danger red, not the fill pink; size, place and ring stay as they were.
    expect(dot).toHaveClass(
      'bg-danger',
      'ring-2',
      'ring-glass',
      'h-2.5',
      'w-2.5',
      'top-2.5',
      'right-2.75'
    );
    expect(dot).not.toHaveClass('bg-fill');

    act(() => store.set({ state: 'idle' }));
    expect(screen.queryByTestId('nav-notifications-dot')).not.toBeInTheDocument();

    showLines([bellLine()]);
    expect(screen.getByTestId('nav-notifications-dot')).toBeInTheDocument();

    showLines([bellLine({ isRead: true, readAt: '2026-11-29T10:05:00.000Z' })]);
    expect(screen.queryByTestId('nav-notifications-dot')).not.toBeInTheDocument();
  });

  it('opens on New with "No new notifications" when nothing is waiting', async () => {
    renderBell();

    await userEvent.click(bell());

    const dropDown = screen.getByRole('group', { name: 'Notifications' });
    expect(dropDown).toBeVisible();
    expect(screen.getByTestId('notifications-tab-new')).toHaveAttribute('aria-selected', 'true');
    expect(within(dropDown).getByText('No new notifications')).toBeVisible();
    expect(within(dropDown).queryByTestId('notification-line')).not.toBeInTheDocument();
    expect(bell()).toHaveAttribute('aria-expanded', 'true');
    expect(bell()).toHaveClass('text-ink');
  });

  it('lists the "Update now" entry while an update is ready, and keeps the dot', async () => {
    store.set({ state: 'ready' });
    renderBell();

    await userEvent.click(bell());

    const dropDown = screen.getByRole('group', { name: 'Notifications' });
    const entry = within(dropDown).getByRole('button', { name: /Update now/ });
    expect(entry).toHaveTextContent('Update nowA new version of My Love is ready.');
    expect(entry).toHaveClass('min-h-11');
    expect(within(dropDown).queryByText('No new notifications')).not.toBeInTheDocument();
    expect(screen.getByTestId('nav-notifications-dot')).toBeInTheDocument();
  });

  it('never shows "Update now" on the website, whatever the update status says', async () => {
    isNativePlatform.mockReturnValue(false);
    store.set({ state: 'ready' });
    renderBell();

    expect(screen.queryByTestId('nav-notifications-dot')).not.toBeInTheDocument();
    await userEvent.click(bell());

    expect(screen.queryByTestId('notifications-update-entry')).not.toBeInTheDocument();
    expect(screen.getByText('No new notifications')).toBeVisible();
  });

  it('keeps "Update now" out of Old, and lists it before the unread lines in New', async () => {
    store.set({ state: 'ready' });
    showLines([bellLine()]);
    renderBell();
    await userEvent.click(bell());

    const rows = within(screen.getByRole('tabpanel')).getAllByRole('button');
    expect(rows.map((row) => row.dataset.testid)).toEqual([
      'notifications-update-entry',
      'notification-line',
    ]);

    await userEvent.click(screen.getByTestId('notifications-tab-old'));
    expect(screen.queryByTestId('notifications-update-entry')).not.toBeInTheDocument();
    expect(screen.getByText('No earlier notifications')).toBeVisible();
  });

  describe('tabs and lines', () => {
    const UNREAD = bellLine();
    const READ_BATCH = bellLine({
      key: 'batch-1',
      count: 3,
      isRead: true,
      readAt: '2026-11-29T09:00:00.000Z',
    });

    it('centres two close, 44px tabs at the top, and opens on New', async () => {
      showLines([UNREAD, READ_BATCH]);
      renderBell();
      await userEvent.click(bell());

      const tabs = screen.getByRole('tablist');
      expect(tabs).toHaveClass('justify-center');
      expect(within(tabs).getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['New', 'Old']);
      for (const tab of within(tabs).getAllByRole('tab')) expect(tab).toHaveClass('min-h-11');
      expect(screen.getByTestId('notifications-tab-new')).toHaveAttribute('aria-selected', 'true');
      expect(tabs.nextElementSibling).toBe(screen.getByRole('tabpanel'));
    });

    it('names the partner, counts the notes and has no exclamation mark', async () => {
      showLines([UNREAD]);
      renderBell();
      await userEvent.click(bell());
      expect(screen.getByTestId('notification-line')).toHaveTextContent('Jessie sent you a love note');

      showLines([bellLine({ count: 3 })]);
      expect(screen.getByTestId('notification-line')).toHaveTextContent(
        'Jessie sent you 3 love notes'
      );
      expect(screen.getByTestId('notification-line').textContent).not.toContain('!');
    });

    it('marks an unread line with a red dot, a 44px row and a heart tile, and a read one with none', async () => {
      showLines([UNREAD, READ_BATCH]);
      renderBell();
      await userEvent.click(bell());

      const line = screen.getByTestId('notification-line');
      expect(line).toHaveClass('min-h-11');
      expect(line).toHaveAttribute('data-unread', 'true');
      expect(within(line).getByTestId('notification-line-dot')).toHaveClass('bg-danger');
      expect(line.querySelector('svg.lucide-heart')).not.toBeNull();

      await userEvent.click(screen.getByTestId('notifications-tab-old'));
      const old = screen.getByTestId('notification-line');
      expect(old).toHaveTextContent('Jessie sent you 3 love notes');
      expect(old).toHaveAttribute('data-unread', 'false');
      expect(within(old).queryByTestId('notification-line-dot')).not.toBeInTheDocument();
    });

    it("draws an unread line's text bold and a read line's text plain", async () => {
      showLines([UNREAD, READ_BATCH]);
      renderBell();
      await userEvent.click(bell());

      const unread = screen.getByTestId('notification-line');
      expect(unread).toHaveAttribute('data-unread', 'true');
      const unreadText = within(unread).getByText('Jessie sent you a love note');
      expect(unreadText).toHaveClass('font-semibold');
      expect(unreadText).not.toHaveClass('font-normal');

      await userEvent.click(screen.getByTestId('notifications-tab-old'));
      const read = screen.getByTestId('notification-line');
      expect(read).toHaveAttribute('data-unread', 'false');
      const readText = within(read).getByText('Jessie sent you 3 love notes');
      expect(readText).toHaveClass('font-normal');
      expect(readText).not.toHaveClass('font-semibold');
    });

    it('reads nothing when the list is opened, tabs are switched and it is closed', async () => {
      showLines([UNREAD]);
      renderBell();

      await userEvent.click(bell());
      await userEvent.click(screen.getByTestId('notifications-tab-old'));
      await userEvent.click(screen.getByTestId('notifications-tab-new'));
      await userEvent.click(bell());

      expect(markBellKindRead).not.toHaveBeenCalled();
      expect(setView).not.toHaveBeenCalled();
      expect(screen.getByTestId('nav-notifications-dot')).toBeInTheDocument();
      await userEvent.click(bell());
      expect(screen.getByTestId('notification-line-dot')).toBeInTheDocument();
    });

    it('opens on New again after the list was closed on Old', async () => {
      renderBell();
      await userEvent.click(bell());
      await userEvent.click(screen.getByTestId('notifications-tab-old'));
      await userEvent.click(bell());
      await userEvent.click(bell());

      expect(screen.getByTestId('notifications-tab-new')).toHaveAttribute('aria-selected', 'true');
    });

    it('closes, reads the kind and opens Love Notes when a line is tapped', async () => {
      showLines([UNREAD]);
      renderBell();
      await userEvent.click(bell());

      await userEvent.click(screen.getByTestId('notification-line'));

      expect(list()).not.toBeInTheDocument();
      expect(markBellKindRead).toHaveBeenCalledWith('love_note');
      expect(setView).toHaveBeenCalledWith('notes');
    });

    it("shows only the current partner's lines once the partner is known", async () => {
      showLines([UNREAD, bellLine({ key: 'love_note:other', partnerId: 'earlier-partner' })]);
      renderBell();
      await userEvent.click(bell());
      // Nothing has answered yet: the account's own saved lines show.
      expect(screen.getAllByTestId('notification-line')).toHaveLength(2);

      act(() =>
        useAppStore.setState({
          partnerKnown: true,
          partner: { id: PARTNER, displayName: 'Jessie' } as never,
        })
      );
      expect(screen.getAllByTestId('notification-line')).toHaveLength(1);

      act(() => useAppStore.setState({ partner: null }));
      expect(screen.queryByTestId('notification-line')).not.toBeInTheDocument();
      expect(screen.queryByTestId('nav-notifications-dot')).not.toBeInTheDocument();
    });

    it('lists Old newest read first', async () => {
      showLines([
        bellLine({ key: 'older', count: 2, isRead: true, readAt: '2026-11-29T08:00:00.000Z' }),
        bellLine({ key: 'newer', count: 3, isRead: true, readAt: '2026-11-29T09:00:00.000Z' }),
      ]);
      renderBell();
      await userEvent.click(bell());
      await userEvent.click(screen.getByTestId('notifications-tab-old'));

      expect(screen.getAllByTestId('notification-line').map((l) => l.textContent)).toEqual([
        'Jessie sent you 3 love notes',
        'Jessie sent you 2 love notes',
      ]);
    });

    it('is as wide as its longest line, within the room: 320px at least, never past the screen', async () => {
      renderBell();
      await userEvent.click(bell());

      const dropDown = list() as HTMLElement;
      expect(dropDown).toHaveClass('w-max');
      expect(dropDown.style.minWidth).toBe(
        'min(320px, calc(100vw - var(--dock-left) - var(--dock-right) - 32px))'
      );
      expect(dropDown.style.maxWidth).toBe(
        'calc(100vw - var(--dock-left) - var(--dock-right) - 32px)'
      );
    });
  });

  it('closes and opens the confirm dialog when the entry is tapped, and keeps the dot', async () => {
    store.set({ state: 'ready' });
    renderBell();
    await userEvent.click(bell());

    await userEvent.click(screen.getByRole('button', { name: /Update now/ }));

    expect(list()).not.toBeInTheDocument();
    expect(store.openUpdateConfirm).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('nav-notifications-dot')).toBeInTheDocument();
  });

  it('closes on a second tap of the bell', async () => {
    renderBell();

    await userEvent.click(bell());
    await userEvent.click(bell());

    expect(list()).not.toBeInTheDocument();
    expect(bell()).toHaveAttribute('aria-expanded', 'false');
  });

  it('covers the screen above the header and below the list with a catcher whose tap closes the list', async () => {
    renderBell();
    await userEvent.click(bell());

    // Above the header's z-40 and below the list's z-110, over the whole screen.
    const catcher = screen.getByTestId('notifications-catcher');
    expect(catcher).toHaveClass('fixed', 'inset-0', 'z-105');
    expect(catcher.parentElement).toBe(document.body);
    expect(list()).toHaveClass('z-110');
    await userEvent.click(catcher);

    expect(list()).not.toBeInTheDocument();
    expect(screen.queryByTestId('notifications-catcher')).not.toBeInTheDocument();
  });

  it('hangs from <body> above the catcher, outside the header', async () => {
    renderBell();
    await userEvent.click(bell());

    expect(list()?.parentElement).toBe(document.body);
    expect(list()).toHaveClass('fixed', 'left-3', 'z-110', 'overflow-y-auto');
  });

  it('closes when the view changes', async () => {
    const { rerender } = renderBell('home');
    await userEvent.click(bell());

    rerender(<NotificationsBell currentView="mood" />);

    expect(list()).not.toBeInTheDocument();
  });

  it('closes when the app goes to the background, not when it comes back', async () => {
    renderBell();
    await userEvent.click(bell());

    act(() => setVisibility('visible'));
    expect(list()).toBeInTheDocument();

    act(() => setVisibility('hidden'));
    expect(list()).not.toBeInTheDocument();
  });

  it('opens and closes without touching the address or the history', async () => {
    const pushState = vi.spyOn(window.history, 'pushState');
    const replaceState = vi.spyOn(window.history, 'replaceState');
    const href = window.location.href;
    const length = window.history.length;
    store.set({ state: 'ready' });
    renderBell();

    await userEvent.click(bell());
    await userEvent.click(bell());
    await userEvent.click(bell());
    await userEvent.click(screen.getByTestId('notifications-catcher'));

    expect(pushState).not.toHaveBeenCalled();
    expect(replaceState).not.toHaveBeenCalled();
    expect(window.location.href).toBe(href);
    expect(window.history.length).toBe(length);
    pushState.mockRestore();
    replaceState.mockRestore();
  });
});
