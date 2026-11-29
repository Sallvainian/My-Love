/**
 * NotificationsBell: the header bell on every surface, its dot while an update
 * is ready (native shell) or any line is unread, and the Notifications
 * drop-down: New and Old tabs, "Update now" (native shell only) and the lines.
 * Story 12.2's kinds: each kind's sentence (and its fallbacks), its tile, where
 * a tap opens, and that a date line is read on its own. The update status comes
 * from a stub of nativeUpdates' store, driven per test; the lines come from the
 * real store.
 */
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement, forwardRef, type ComponentType, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { UpdateStatus } from '../../../services/nativeUpdates';
import type { BellLine } from '../../../services/notificationHistoryService';
import type { ViewType } from '../../../stores/slices/navigationSlice';
import { useAppStore } from '../../../stores/useAppStore';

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

const bell = () => screen.getByRole('button', { name: 'Notifications' });
const list = () => screen.queryByTestId('notifications-list');

function renderBell(currentView: ViewType = 'home') {
  return render(<NotificationsBell currentView={currentView} />);
}

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
  document.dispatchEvent(new Event('visibilitychange'));
}

const markBellKindRead = vi.fn(() => Promise.resolve());
const markBellLineRead = vi.fn(() => Promise.resolve());
const setView = vi.fn();

const PARTNER = 'partner-1';

function bellLine(overrides: Partial<BellLine> = {}): BellLine {
  return {
    key: 'love_note:partner-1',
    kind: 'love_note',
    partnerId: PARTNER,
    partnerName: 'Jessie',
    count: 1,
    latestAt: '2026-11-29T10:00:00.000Z',
    isRead: false,
    readAt: null,
    detail: null,
    ...overrides,
  };
}

function showLines(lines: BellLine[]) {
  act(() => useAppStore.setState({ bellLines: lines }));
}

beforeEach(() => {
  store.set({ state: 'idle' });
  store.openUpdateConfirm.mockClear();
  isNativePlatform.mockReturnValue(true);
  markBellKindRead.mockClear();
  markBellLineRead.mockClear();
  setView.mockClear();
  useAppStore.setState({
    bellLines: [],
    partner: null,
    partnerKnown: false,
    markBellKindRead,
    markBellLineRead,
    setView,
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

describe('NotificationsBell: every kind of line (story 12.2)', () => {
  const kindLine = (overrides: Partial<BellLine>) =>
    bellLine({ key: `item-${overrides.kind}`, count: 1, ...overrides });

  async function openWith(lines: BellLine[]) {
    showLines(lines);
    renderBell();
    await userEvent.click(bell());
  }

  const lineTexts = () => screen.getAllByTestId('notification-line').map((el) => el.textContent);

  it.each([
    [{ kind: 'photo', count: 1 }, 'Jessie added a photo'],
    [{ kind: 'photo', count: 4 }, 'Jessie added 4 photos'],
    [{ kind: 'partner_request', partnerName: 'Casey' }, 'Casey sent you a partner request'],
    [{ kind: 'partner_request', partnerName: null }, 'Someone sent you a partner request'],
    [{ kind: 'partner_accept' }, 'Jessie accepted your partner request'],
    [{ kind: 'partner_accept', partnerName: null }, 'Your partner accepted your partner request'],
    [{ kind: 'event', detail: 'Paris trip' }, 'Jessie added an event: Paris trip'],
    [{ kind: 'anniversary', detail: 'First kiss' }, 'Jessie added an anniversary: First kiss'],
    [{ kind: 'date_reminder', detail: 'Tomorrow: Paris trip' }, 'Tomorrow: Paris trip'],
    [{ kind: 'daily_nudge' }, 'Jessie nudged you'],
    [{ kind: 'daily_both_answered' }, "You both answered today's question"],
    [{ kind: 'daily_both_answered', detail: 'Monday' }, "You both answered Monday's question"],
  ] as const)('words %j as "%s"', async (overrides, text) => {
    await openWith([kindLine(overrides as Partial<BellLine>)]);

    expect(lineTexts()).toEqual([text]);
    expect(text).not.toContain('!');
  });

  it('gives each kind its own tile icon and a 44px line', async () => {
    const kinds = [
      'love_note',
      'photo',
      'partner_request',
      'partner_accept',
      'event',
      'anniversary',
      'date_reminder',
      'daily_nudge',
      'daily_both_answered',
    ] as const;
    await openWith(kinds.map((kind) => kindLine({ kind, detail: 'x' })));

    const rows = screen.getAllByTestId('notification-line');
    expect(rows).toHaveLength(9);
    const icons = rows.map((row) => row.querySelector('svg')?.getAttribute('class'));
    expect(new Set(icons.map((c) => c?.match(/lucide-[a-z-]+/)?.[0])).size).toBe(9);
    rows.forEach((row) => expect(row).toHaveClass('min-h-11'));
  });

  it('lets a long title wrap and show whole', async () => {
    const title = 'A trip to see the lighthouse at the very end of the longest peninsula'.repeat(2);
    await openWith([kindLine({ kind: 'event', detail: title })]);

    const text = screen.getByText(`Jessie added an event: ${title}`);
    expect(text).toHaveClass('min-w-0', 'flex-1', 'wrap-break-word');
    expect(text.className).not.toMatch(/truncate|whitespace-nowrap|overflow-hidden/);
  });

  it.each([
    ['photo', 'photos'],
    ['partner_request', 'partner'],
    ['partner_accept', 'partner'],
    ['daily_nudge', 'daily'],
    ['daily_both_answered', 'daily'],
  ] as const)('a tap on a %s line reads its kind and opens %s', async (kind, view) => {
    await openWith([kindLine({ kind })]);

    await userEvent.click(screen.getByTestId('notification-line'));

    expect(list()).not.toBeInTheDocument();
    expect(markBellKindRead).toHaveBeenCalledWith(kind);
    expect(markBellLineRead).not.toHaveBeenCalled();
    expect(setView).toHaveBeenCalledWith(view);
  });

  it.each(['event', 'anniversary', 'date_reminder'] as const)(
    'a tap on a %s line reads that one line and opens Home',
    async (kind) => {
      const tapped = kindLine({ kind, detail: 'Paris trip' });
      await openWith([tapped, kindLine({ kind: 'event', key: 'other', detail: 'Other' })]);

      await userEvent.click(screen.getAllByTestId('notification-line')[0]);

      expect(markBellLineRead).toHaveBeenCalledTimes(1);
      expect(markBellLineRead).toHaveBeenCalledWith(tapped);
      expect(markBellKindRead).not.toHaveBeenCalled();
      expect(setView).toHaveBeenCalledWith('home');
    }
  );

  it('shows a partner request while unlinked, and hides the other kinds then', async () => {
    useAppStore.setState({ partnerKnown: true, partner: null });
    await openWith([
      kindLine({ kind: 'partner_request', partnerId: 'STRANGER', partnerName: 'Casey' }),
      kindLine({ kind: 'photo' }),
    ]);

    expect(lineTexts()).toEqual(['Casey sent you a partner request']);
    expect(screen.getByTestId('nav-notifications-dot')).toBeInTheDocument();
  });

  it('lists every unread line of a single-item kind apart, and each read one in Old', async () => {
    await openWith([
      kindLine({ kind: 'daily_nudge', key: 'n1', latestAt: '2026-11-29T10:00:00.000Z' }),
      kindLine({ kind: 'daily_nudge', key: 'n2', latestAt: '2026-11-29T11:00:00.000Z' }),
      kindLine({
        kind: 'event',
        key: 'e1',
        detail: 'Paris trip',
        isRead: true,
        readAt: '2026-11-29T12:00:00.000Z',
      }),
    ]);

    expect(lineTexts()).toEqual(['Jessie nudged you', 'Jessie nudged you']);
    await userEvent.click(screen.getByTestId('notifications-tab-old'));
    expect(lineTexts()).toEqual(['Jessie added an event: Paris trip']);
  });
});
