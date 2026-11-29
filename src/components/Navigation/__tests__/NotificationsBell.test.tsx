/**
 * NotificationsBell: the header bell on every surface, its dot while an update
 * is ready (native shell) or any line is unread, and the Notifications
 * drop-down: New and Old tabs, "Update now" (native shell only) and the lines.
 * Story 12.2's kinds: each kind's sentence (and its fallbacks), its tile, where
 * a tap opens, and that a date line is read on its own. The update status comes
 * from a stub of nativeUpdates' store, driven per test; the lines come from the
 * real store. Story 12.3's pinned "You haven't answered today's question" line:
 * its place, its dot, its tap, its hiding rules and the midnight turn-on with
 * `useDailyDayRereads` mounted beside the bell, as `App` does.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import 'fake-indexeddb/auto';
import { createElement, forwardRef, type ComponentType, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDailyDayRereads } from '../../../hooks/useDailyDayRereads';
import { deleteAccountCopies } from '../../../services/localCopy';
import type { UpdateStatus } from '../../../services/nativeUpdates';
import type { BellLine } from '../../../services/notificationHistoryService';
import type { ViewType } from '../../../stores/slices/navigationSlice';
import { useAppStore } from '../../../stores/useAppStore';
import { dailySnapshot, waitingSnapshot } from '../../../../tests/unit/stores/dailyQuestionFixture';
import { setOnline } from '../../../../tests/unit/stores/navigatorFixtures';

const fetchDailyDay = vi.fn();
const fetchCoupleStreak = vi.fn();

// Only the midnight tests read the day; every other test never calls these.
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
const openPartnerPage = vi.fn();
const loadDailyHistory = vi.fn(() => Promise.resolve());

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
    // The both-answered line is worded against the device's date: its own describe below.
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
      'daily_late_answer',
    ] as const;
    await openWith(kinds.map((kind) => kindLine({ kind, detail: 'x' })));

    const rows = screen.getAllByTestId('notification-line');
    expect(rows).toHaveLength(10);
    const icons = rows.map((row) => row.querySelector('svg')?.getAttribute('class'));
    expect(new Set(icons.map((c) => c?.match(/lucide-[a-z-]+/)?.[0])).size).toBe(10);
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

describe("NotificationsBell: the both-answered line is worded when shown, from the question's date", () => {
  // Wednesday 25 November 2026, noon on the device's clock.
  const TODAY = new Date(2026, 10, 25, 12, 0, 0);
  const bothLine = (overrides: Partial<BellLine> = {}) =>
    bellLine({
      key: 'both-1',
      kind: 'daily_both_answered',
      detail: '2026-11-25',
      latestAt: new Date(2026, 10, 25, 9, 0, 0).toISOString(),
      ...overrides,
    });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function openWith(lines: BellLine[], view: ViewType = 'home') {
    showLines(lines);
    renderBell(view);
    await userEvent.click(bell());
  }

  const lineTexts = () => screen.getAllByTestId('notification-line').map((el) => el.textContent);

  it.each([
    [{ detail: '2026-11-25' }, "You both answered today's question"],
    [{ detail: '2026-11-23' }, "You both answered Monday's question"],
    [{ detail: '2026-11-24' }, "You both answered Tuesday's question"],
    // A date after the device's: its zone is behind the recipient's stored one (travelling).
    [{ detail: '2026-11-26' }, "You both answered today's question"],
    // Written before 20261129050000: null was the recipient's date on arrival.
    [{ detail: null }, "You both answered today's question"],
    [
      { detail: null, latestAt: new Date(2026, 10, 23, 21, 0, 0).toISOString() },
      "You both answered Monday's question",
    ],
    // Written before 20261129050000: an earlier question's weekday, as stored.
    [{ detail: 'Monday' }, "You both answered Monday's question"],
    [{ detail: '2026-02-30' }, 'You both answered a question'],
  ] as const)('words %j as "%s"', async (overrides, text) => {
    await openWith([bothLine(overrides as Partial<BellLine>)]);

    expect(lineTexts()).toEqual([text]);
    expect(text).not.toContain('!');
  });

  it.each([
    ['carries the date', { detail: '2026-11-25' }],
    ['was saved with no detail, before 20261129050000', { detail: null }],
  ] as const)(
    "stops saying today's once that day has passed, in Old too, when the line %s",
    async (_case, overrides) => {
      const line = bothLine({ ...overrides, isRead: true, readAt: TODAY.toISOString() });
      await openWith([line]);
      await userEvent.click(screen.getByTestId('notifications-tab-old'));
      expect(lineTexts()).toEqual(["You both answered today's question"]);

      // The next morning the same saved line, opened again, names its weekday.
      await userEvent.click(bell());
      vi.setSystemTime(new Date(2026, 10, 26, 8, 0, 0));
      await userEvent.click(bell());
      await userEvent.click(screen.getByTestId('notifications-tab-old'));

      expect(lineTexts()).toEqual(["You both answered Wednesday's question"]);
    }
  );

  it.each([
    [{ detail: '2026-11-25' }],
    // A date after the device's reads "today's", so it opens Daily too.
    [{ detail: '2026-11-26' }],
    // Written before 20261129050000: no date and arrived today, or a stored weekday.
    [{ detail: null }],
    [{ detail: 'Monday' }],
    [{ detail: '2026-02-30' }],
  ] as const)('a tap on the line %j reads its kind and opens Daily', async (overrides) => {
    await openWith([bothLine(overrides as Partial<BellLine>)]);

    await userEvent.click(screen.getByTestId('notification-line'));

    expect(list()).not.toBeInTheDocument();
    expect(markBellKindRead).toHaveBeenCalledWith('daily_both_answered');
    expect(markBellLineRead).not.toHaveBeenCalled();
    expect(setView).toHaveBeenCalledWith('daily');
    expect(openPartnerPage).not.toHaveBeenCalled();
  });

  it("a tap on an earlier day's line reads its kind and opens Past questions at that day", async () => {
    await openWith([bothLine({ detail: '2026-11-23' })]);
    expect(lineTexts()).toEqual(["You both answered Monday's question"]);

    await userEvent.click(screen.getByTestId('notification-line'));

    expect(list()).not.toBeInTheDocument();
    expect(markBellKindRead).toHaveBeenCalledWith('daily_both_answered');
    expect(markBellLineRead).not.toHaveBeenCalled();
    expect(openPartnerPage).toHaveBeenCalledWith('history', {
      scrollToDay: { dayId: null, day: '2026-11-23' },
    });
    expect(setView).not.toHaveBeenCalled();
    expect(loadDailyHistory).not.toHaveBeenCalled();
  });

  it('a tap on a line saved with no date that arrived on an earlier day opens Past questions at that day', async () => {
    // Written before 20261129050000: worded from the day it arrived, Monday.
    await openWith([
      bothLine({ detail: null, latestAt: new Date(2026, 10, 23, 21, 0, 0).toISOString() }),
    ]);
    expect(lineTexts()).toEqual(["You both answered Monday's question"]);

    await userEvent.click(screen.getByTestId('notification-line'));

    expect(markBellKindRead).toHaveBeenCalledWith('daily_both_answered');
    expect(openPartnerPage).toHaveBeenCalledWith('history', {
      scrollToDay: { dayId: null, day: '2026-11-23' },
    });
    expect(setView).not.toHaveBeenCalled();
  });

  it("re-reads the history when an earlier day's line is tapped on the Partner view itself", async () => {
    await openWith([bothLine({ detail: '2026-11-23' })], 'partner');

    await userEvent.click(screen.getByTestId('notification-line'));

    expect(openPartnerPage).toHaveBeenCalledTimes(1);
    expect(loadDailyHistory).toHaveBeenCalledTimes(1);
  });

  it("opens where it is worded: Daily while it reads today's, that day once it names the weekday", async () => {
    const line = bothLine({ isRead: true, readAt: TODAY.toISOString() });
    await openWith([line]);
    await userEvent.click(screen.getByTestId('notifications-tab-old'));
    expect(lineTexts()).toEqual(["You both answered today's question"]);
    await userEvent.click(screen.getByTestId('notification-line'));
    expect(setView).toHaveBeenCalledWith('daily');
    expect(openPartnerPage).not.toHaveBeenCalled();

    // The next morning the same saved line names its weekday and opens that day.
    vi.setSystemTime(new Date(2026, 10, 26, 8, 0, 0));
    await userEvent.click(bell());
    await userEvent.click(screen.getByTestId('notifications-tab-old'));
    expect(lineTexts()).toEqual(["You both answered Wednesday's question"]);
    await userEvent.click(screen.getByTestId('notification-line'));

    expect(openPartnerPage).toHaveBeenCalledWith('history', {
      scrollToDay: { dayId: null, day: '2026-11-25' },
    });
    expect(setView).toHaveBeenCalledTimes(1);
  });
});

describe('NotificationsBell: the late-answer line (story 12.4)', () => {
  const lateLine = (overrides: Partial<BellLine> = {}) =>
    bellLine({
      key: 'late-1',
      kind: 'daily_late_answer',
      detail: '2026-11-23',
      ...overrides,
    });

  async function openWith(lines: BellLine[], view: ViewType = 'home') {
    showLines(lines);
    renderBell(view);
    await userEvent.click(bell());
  }

  const lineTexts = () => screen.getAllByTestId('notification-line').map((el) => el.textContent);

  it.each([
    [{ detail: '2026-11-23' }, "Jessie answered Monday's question"],
    [{ detail: '2026-11-27' }, "Jessie answered Friday's question"],
    [{ detail: '2026-11-23', partnerName: null }, "Your partner answered Monday's question"],
    [{ detail: null }, 'Jessie answered an earlier question'],
    [{ detail: 'Monday' }, 'Jessie answered an earlier question'],
    [{ detail: '2026-02-30' }, 'Jessie answered an earlier question'],
  ] as const)('words %j as "%s"', async (overrides, text) => {
    await openWith([lateLine(overrides as Partial<BellLine>)]);

    expect(lineTexts()).toEqual([text]);
    expect(text).not.toContain('!');
  });

  it('lists two late answers as two lines, one per weekday', async () => {
    await openWith([
      lateLine({ key: 'late-1', detail: '2026-11-23', latestAt: '2026-11-29T10:00:00.000Z' }),
      lateLine({ key: 'late-2', detail: '2026-11-24', latestAt: '2026-11-29T11:00:00.000Z' }),
    ]);

    expect(lineTexts()).toEqual([
      "Jessie answered Tuesday's question",
      "Jessie answered Monday's question",
    ]);
  });

  it('closes, reads the kind and opens Past questions scrolled to that date', async () => {
    await openWith([lateLine()]);

    await userEvent.click(screen.getByTestId('notification-line'));

    expect(list()).not.toBeInTheDocument();
    expect(markBellKindRead).toHaveBeenCalledWith('daily_late_answer');
    expect(markBellLineRead).not.toHaveBeenCalled();
    expect(openPartnerPage).toHaveBeenCalledWith('history', {
      scrollToDay: { dayId: null, day: '2026-11-23' },
    });
    expect(setView).not.toHaveBeenCalled();
    expect(loadDailyHistory).not.toHaveBeenCalled();
  });

  it.each([null, 'Monday', '2026-02-30'])(
    'opens the page at its top, with no target, when the date is %j',
    async (detail) => {
      await openWith([lateLine({ detail })]);

      await userEvent.click(screen.getByTestId('notification-line'));

      expect(openPartnerPage).toHaveBeenCalledWith('history', undefined);
      expect(markBellKindRead).toHaveBeenCalledWith('daily_late_answer');
    }
  );

  it('re-reads the history when the tap happens on the Partner view itself', async () => {
    await openWith([lateLine()], 'partner');

    await userEvent.click(screen.getByTestId('notification-line'));

    expect(openPartnerPage).toHaveBeenCalledTimes(1);
    expect(loadDailyHistory).toHaveBeenCalledTimes(1);
  });

  it('turns the bell dot on for a lone unread late-answer line, and not for a read one', () => {
    showLines([lateLine()]);
    renderBell();
    expect(screen.getByTestId('nav-notifications-dot')).toBeInTheDocument();

    showLines([lateLine({ isRead: true, readAt: '2026-11-29T12:00:00.000Z' })]);
    expect(screen.queryByTestId('nav-notifications-dot')).not.toBeInTheDocument();
  });

  it('shows a read late-answer line in Old with no dot', async () => {
    await openWith([lateLine({ isRead: true, readAt: '2026-11-29T12:00:00.000Z' })]);

    await userEvent.click(screen.getByTestId('notifications-tab-old'));

    expect(lineTexts()).toEqual(["Jessie answered Monday's question"]);
    expect(screen.queryByTestId('notification-line-dot')).not.toBeInTheDocument();
  });
});

describe('the pinned Daily line (story 12.3)', () => {
  const PINNED = "You haven't answered today's question";
  const TODAY = new Date(2026, 10, 5, 12);
  const todayDate = '2026-11-05';
  const pinned = () => screen.queryByTestId('notification-pinned-line');

  const answerOf = (snapshot: ReturnType<typeof dailySnapshot>) => ({
    status: 'ok' as const,
    snapshot,
  });
  const show = (dailyDay: ReturnType<typeof answerOf> | { status: 'unlinked' } | null) =>
    act(() => useAppStore.setState({ dailyDay }));

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(TODAY);
    useAppStore.setState({
      partner: { id: PARTNER, displayName: 'Jessie', email: 'b@example.com', linkedSince: null, birthday: null },
      partnerKnown: true,
      dailyDay: answerOf(dailySnapshot({ day: todayDate })),
      dailyQueuedPicks: [],
    } as unknown as Parameters<typeof useAppStore.setState>[0]);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    setOnline(true);
    useAppStore.setState({ dailyDay: null, dailyQueuedPicks: [] });
  });

  async function openList() {
    fireEvent.click(bell());
  }

  it('shows first in New, above Update now and a love-note line, with its dot and the bell dot', async () => {
    store.set({ state: 'ready' });
    showLines([bellLine()]);
    renderBell();
    await openList();

    expect(screen.getByTestId('nav-notifications-dot')).toBeInTheDocument();
    const row = pinned()!;
    expect(row).toHaveTextContent(PINNED);
    expect(row).toHaveClass('min-h-11');
    expect(within(row).getByTestId('notification-pinned-dot')).toHaveClass('bg-danger', 'h-2.5', 'w-2.5');
    expect(row.querySelector('svg')?.getAttribute('class')).toMatch(/lucide-flame/);
    expect(row.querySelector('.font-semibold')).not.toBeNull();

    const panel = screen.getByRole('tabpanel');
    const order = Array.from(panel.children).map((child) => child.getAttribute('data-testid'));
    expect(order).toEqual([
      'notification-pinned-line',
      'notifications-update-entry',
      'notification-line',
    ]);
    // Never counted as a bell line.
    expect(screen.getAllByTestId('notification-line')).toHaveLength(1);
    expect(screen.getAllByTestId('notification-line-dot')).toHaveLength(1);
    expect(screen.queryByTestId('notifications-empty')).not.toBeInTheDocument();
  });

  it('keeps the bell dot on with only the pinned line', () => {
    renderBell();

    expect(screen.getByTestId('nav-notifications-dot')).toBeInTheDocument();
  });

  it('opens Daily on a tap, marks nothing and stays', async () => {
    renderBell();
    await openList();

    fireEvent.click(pinned()!);

    expect(list()).not.toBeInTheDocument();
    expect(setView).toHaveBeenCalledWith('daily');
    expect(markBellKindRead).not.toHaveBeenCalled();
    expect(markBellLineRead).not.toHaveBeenCalled();
    expect(screen.getByTestId('nav-notifications-dot')).toBeInTheDocument();
    await openList();
    expect(pinned()).toBeInTheDocument();
  });

  it('stays through opening, switching tabs and closing, and is never in Old', async () => {
    renderBell();
    await openList();
    fireEvent.click(screen.getByTestId('notifications-tab-old'));

    expect(pinned()).not.toBeInTheDocument();
    expect(screen.getByTestId('notifications-empty')).toHaveTextContent('No earlier notifications');

    fireEvent.click(screen.getByTestId('notifications-tab-new'));
    expect(pinned()).toBeInTheDocument();
    fireEvent.click(bell());
    expect(screen.getByTestId('nav-notifications-dot')).toBeInTheDocument();
  });

  it('is hidden for an unlinked answer, a null day and a known null partner', async () => {
    renderBell();

    show({ status: 'unlinked' });
    expect(screen.queryByTestId('nav-notifications-dot')).not.toBeInTheDocument();
    show(null);
    expect(screen.queryByTestId('nav-notifications-dot')).not.toBeInTheDocument();
    show(answerOf(dailySnapshot({ day: todayDate })));
    expect(screen.getByTestId('nav-notifications-dot')).toBeInTheDocument();
    act(() => useAppStore.setState({ partner: null, partnerKnown: true }));
    expect(screen.queryByTestId('nav-notifications-dot')).not.toBeInTheDocument();
    await openList();
    expect(pinned()).not.toBeInTheDocument();
    expect(screen.getByTestId('notifications-empty')).toHaveTextContent('No new notifications');
  });

  it('goes at once when the day turns answered, and the bell dot with it', async () => {
    renderBell();
    await openList();
    expect(pinned()).toBeInTheDocument();

    show(answerOf({ ...waitingSnapshot('this'), day: todayDate }));

    expect(pinned()).not.toBeInTheDocument();
    expect(screen.queryByTestId('nav-notifications-dot')).not.toBeInTheDocument();
    expect(screen.getByTestId('notifications-empty')).toBeInTheDocument();
  });

  it('goes at once when a pending pick is queued, and returns when it is refused', async () => {
    renderBell();
    await openList();
    const pick = {
      day_id: dailySnapshot().day_id,
      choice: 'this' as const,
      picked_at: '2026-11-05T12:00:00.000Z',
      failed: false,
      failure: null,
    };

    act(() => useAppStore.setState({ dailyQueuedPicks: [pick] }));
    expect(pinned()).not.toBeInTheDocument();
    expect(screen.queryByTestId('nav-notifications-dot')).not.toBeInTheDocument();

    act(() =>
      useAppStore.setState({
        dailyQueuedPicks: [{ ...pick, failed: true, failure: 'refused' }],
      })
    );
    expect(pinned()).toBeInTheDocument();
    expect(screen.getByTestId('nav-notifications-dot')).toBeInTheDocument();
  });

  it('shows no line for a shown day ahead of the device date', () => {
    show(answerOf(dailySnapshot({ day: '2026-11-06' })));
    renderBell();

    expect(screen.queryByTestId('nav-notifications-dot')).not.toBeInTheDocument();
  });

  describe('at the device midnight, with the re-read mounted beside the bell', () => {
    function Host() {
      useDailyDayRereads();
      return <NotificationsBell currentView="home" />;
    }

    beforeEach(async () => {
      // clearAuth reaches the native reminders only in the shell.
      isNativePlatform.mockReturnValue(false);
      fetchDailyDay.mockReset();
      fetchCoupleStreak.mockReset();
      fetchCoupleStreak.mockResolvedValue({ status: 'unlinked' });
      vi.useRealTimers();
      // The clock and the timer only: nothing here drives user-event.
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
      vi.setSystemTime(new Date(2026, 10, 5, 23, 59, 0));
      useAppStore.getState().clearAuth();
      useAppStore.getState().setAuthUser('USER-A-ID');
      await deleteAccountCopies('USER-A-ID');
      useAppStore.setState({
        partner: { id: PARTNER, displayName: 'Jessie', email: 'b@example.com', linkedSince: null, birthday: null },
        partnerKnown: true,
        // Answered on day D.
        dailyDay: answerOf({ ...waitingSnapshot('this'), day: todayDate }),
        dailyQueuedPicks: [],
      } as unknown as Parameters<typeof useAppStore.setState>[0]);
    });

    afterEach(() => {
      cleanup();
      useAppStore.getState().clearAuth();
    });

    it('shows the line at 00:00:05, and once the read answers the new day unanswered, exactly one', async () => {
      // The next day is another row (its own `day_id`), so the answered day never outranks it.
      fetchDailyDay.mockResolvedValue(
        answerOf(dailySnapshot({ day: '2026-11-06', day_id: '00000000-0000-4000-8000-0000000000d2' }))
      );
      render(<Host />);
      expect(screen.queryByTestId('nav-notifications-dot')).not.toBeInTheDocument();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(65_000);
      });

      // The read is still in flight (the saved copy is IndexedDB): the old day is
      // on screen and the device date has passed it, so the line is already up.
      expect(screen.getByTestId('nav-notifications-dot')).toBeInTheDocument();
      fireEvent.click(bell());
      expect(screen.getAllByTestId('notification-pinned-line')).toHaveLength(1);

      await act(async () => {
        await vi.waitFor(() =>
          expect(useAppStore.getState().dailyDay).toMatchObject({
            status: 'ok',
            snapshot: { day: '2026-11-06', state: 'none' },
          })
        );
      });

      expect(fetchDailyDay).toHaveBeenCalled();
      expect(screen.getAllByTestId('notification-pinned-line')).toHaveLength(1);
      expect(screen.getByTestId('nav-notifications-dot')).toBeInTheDocument();
    });

    it('shows the line at midnight with no connection: the read fails and the old day stays', async () => {
      setOnline(false);
      fetchDailyDay.mockRejectedValue(new TypeError('Failed to fetch'));
      vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(<Host />);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(65_000);
      });

      expect(screen.getByTestId('nav-notifications-dot')).toBeInTheDocument();
      fireEvent.click(bell());
      expect(screen.getAllByTestId('notification-pinned-line')).toHaveLength(1);
      expect(useAppStore.getState().dailyDay).toMatchObject({ snapshot: { day: todayDate } });
    });
  });
});
