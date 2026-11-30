/**
 * NotificationsBell's lines by kind. Story 12.2's kinds: each kind's sentence
 * (and its fallbacks), its tile, where a tap opens, and that a date line is
 * read on its own; the both-answered line, worded when shown from the
 * question's date; and story 12.4's late-answer line. The bell itself is in
 * `NotificationsBell.test.tsx` and the shared helpers in
 * `NotificationsBellKit.tsx`. The update status comes from a stub of
 * nativeUpdates' store; the lines come from the real store.
 */
import { cleanup, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import 'fake-indexeddb/auto';
import { createElement, forwardRef, type ComponentType, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { UpdateStatus } from '../../../services/nativeUpdates';
import type { BellLine } from '../../../services/notificationHistoryService';
import type { ViewType } from '../../../stores/slices/navigationSlice';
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

import {
  bell,
  list,
  renderBell,
  markBellKindRead,
  markBellLineRead,
  setView,
  openPartnerPage,
  loadDailyHistory,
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
    // The day kindLine's line arrived (bellLine's latestAt), so a both-answered
    // line is today's and opens Daily rather than Past questions.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-29T12:00:00.000Z'));
    try {
      await openWith([kindLine({ kind })]);

      await userEvent.click(screen.getByTestId('notification-line'));

      expect(list()).not.toBeInTheDocument();
      expect(markBellKindRead).toHaveBeenCalledWith(kind);
      expect(markBellLineRead).not.toHaveBeenCalled();
      expect(setView).toHaveBeenCalledWith(view);
    } finally {
      vi.useRealTimers();
    }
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
