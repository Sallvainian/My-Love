/**
 * NotificationsBell: story 12.3's pinned "You haven't answered today's
 * question" line: its place, its dot, its tap, its hiding rules and the
 * midnight turn-on with `useDailyDayRereads` mounted beside the bell, as `App`
 * does. The bell itself is in `NotificationsBell.test.tsx` and the shared
 * helpers in `NotificationsBellKit.tsx`. The update status comes from a stub
 * of nativeUpdates' store; the lines come from the real store.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import 'fake-indexeddb/auto';
import { createElement, forwardRef, type ComponentType, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDailyDayRereads } from '../../../hooks/useDailyDayRereads';
import { deleteAccountCopies } from '../../../services/localCopy';
import type { UpdateStatus } from '../../../services/nativeUpdates';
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
import {
  bell,
  list,
  renderBell,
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
