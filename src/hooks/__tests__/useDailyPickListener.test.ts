/**
 * useDailyPickListener — one subscriber on the shared partner channel while
 * the account is signed in and online. A `daily_pick` re-reads the named day
 * and the streak; a `daily_nudge` re-reads the named day alone;
 * a `partner_linked` re-reads today's, so the invitation to link gives way to
 * the day; every SUBSCRIBED re-reads today's, because a broadcast is never
 * replayed. Every one but `daily_nudge` also re-reads the couple's streak.
 * The `callbackOnly` form (Daily's mount, beside App's full one) holds a
 * `daily_pick` handler alone and re-reads nothing (DW-600) while a full mount
 * holds a joined subscription; while none does, it does the pick's re-reads
 * itself.
 */
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, type Mock, vi } from 'vitest';

vi.mock('../../api/moodSyncService', () => ({
  moodSyncService: { subscribePartnerEvents: vi.fn() },
}));

const state = {
  userId: 'USER-A' as string | null,
  authSessionVersion: 0,
  syncStatus: { isOnline: true },
  loadDailyDay: vi.fn(async () => {}),
  refreshDailyDay: vi.fn(async (_dayId: string) => {}),
  loadCoupleStreak: vi.fn(async () => {}),
};

vi.mock('../../stores/useAppStore', () => ({
  useAppStore: (selector: (s: typeof state) => unknown) => selector(state),
}));

import { moodSyncService } from '../../api/moodSyncService';
import { RETRY_CONFIG } from '../../api/realtimeRetry';
import { useDailyPickListener } from '../useDailyPickListener';

const subscribe = vi.mocked(moodSyncService.subscribePartnerEvents);
const DAY_ID = '00000000-0000-4000-8000-0000000000d1';

describe('useDailyPickListener', () => {
  let release: Mock<() => void>;

  beforeEach(() => {
    vi.clearAllMocks();
    release = vi.fn<() => void>();
    subscribe.mockResolvedValue(release);
    Object.assign(state, {
      userId: 'USER-A',
      authSessionVersion: 0,
      syncStatus: { isOnline: true },
    });
  });

  it('holds one subscriber, with a handler for daily_pick, daily_nudge, partner_linked and the status', async () => {
    renderHook(() => useDailyPickListener());
    await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));

    const handlers = subscribe.mock.calls[0][0];
    expect(handlers.daily_pick).toBeTypeOf('function');
    expect(handlers.daily_nudge).toBeTypeOf('function');
    expect(handlers.partner_linked).toBeTypeOf('function');
    expect(handlers.onStatus).toBeTypeOf('function');
    expect(handlers.new_mood).toBeUndefined();
    expect(handlers.dates_changed).toBeUndefined();
  });

  it('re-reads the named day when a daily_pick arrives', async () => {
    renderHook(() => useDailyPickListener());
    await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));

    act(() => subscribe.mock.calls[0][0].daily_pick!({ event: 'daily_pick', day_id: DAY_ID }));

    expect(state.refreshDailyDay).toHaveBeenCalledTimes(1);
    expect(state.refreshDailyDay).toHaveBeenCalledWith(DAY_ID);
    expect(state.loadCoupleStreak).toHaveBeenCalledTimes(1);
    expect(state.loadDailyDay).not.toHaveBeenCalled();
  });

  it('calls onPartnerPick with the day id on a daily_pick, and on no other event', async () => {
    const onPartnerPick = vi.fn();
    renderHook(() => useDailyPickListener(onPartnerPick));
    await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));
    const handlers = subscribe.mock.calls[0][0];

    act(() => handlers.daily_nudge!({ event: 'daily_nudge', day_id: DAY_ID }));
    act(() => handlers.partner_linked!({ event: 'partner_linked' }));
    act(() => handlers.onStatus!('SUBSCRIBED'));
    expect(onPartnerPick).not.toHaveBeenCalled();

    act(() => handlers.daily_pick!({ event: 'daily_pick', day_id: DAY_ID }));
    expect(onPartnerPick).toHaveBeenCalledTimes(1);
    expect(onPartnerPick).toHaveBeenCalledWith(DAY_ID);
  });

  it('a new onPartnerPick does not re-subscribe, and the latest one is called', async () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = renderHook(({ cb }) => useDailyPickListener(cb), {
      initialProps: { cb: first },
    });
    await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));

    rerender({ cb: second });
    await Promise.resolve();
    expect(subscribe).toHaveBeenCalledTimes(1);
    expect(release).not.toHaveBeenCalled();

    act(() => subscribe.mock.calls[0][0].daily_pick!({ event: 'daily_pick', day_id: DAY_ID }));
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith(DAY_ID);
  });

  it('a daily_pick without a callback still re-reads the day', async () => {
    renderHook(() => useDailyPickListener());
    await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));

    act(() => subscribe.mock.calls[0][0].daily_pick!({ event: 'daily_pick', day_id: DAY_ID }));

    expect(state.refreshDailyDay).toHaveBeenCalledWith(DAY_ID);
  });

  it('re-reads the named day alone when a daily_nudge arrives', async () => {
    renderHook(() => useDailyPickListener());
    await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));

    act(() => subscribe.mock.calls[0][0].daily_nudge!({ event: 'daily_nudge', day_id: DAY_ID }));

    expect(state.refreshDailyDay).toHaveBeenCalledTimes(1);
    expect(state.refreshDailyDay).toHaveBeenCalledWith(DAY_ID);
    expect(state.loadCoupleStreak).not.toHaveBeenCalled();
    expect(state.loadDailyDay).not.toHaveBeenCalled();
  });

  it('re-reads today when a partner_linked arrives (DW-490)', async () => {
    renderHook(() => useDailyPickListener());
    await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));

    act(() => subscribe.mock.calls[0][0].partner_linked!({ event: 'partner_linked' }));

    expect(state.loadDailyDay).toHaveBeenCalledTimes(1);
    expect(state.loadCoupleStreak).toHaveBeenCalledTimes(1);
    expect(state.refreshDailyDay).not.toHaveBeenCalled();
  });

  it('re-reads today on every SUBSCRIBED, and on no other status', async () => {
    renderHook(() => useDailyPickListener());
    await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));
    const onStatus = subscribe.mock.calls[0][0].onStatus!;

    act(() => onStatus('SUBSCRIBED'));
    act(() => onStatus('SUBSCRIBED'));
    expect(state.loadDailyDay).toHaveBeenCalledTimes(2);
    expect(state.loadCoupleStreak).toHaveBeenCalledTimes(2);

    for (const status of ['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED']) act(() => onStatus(status));
    expect(state.loadDailyDay).toHaveBeenCalledTimes(2);
    expect(state.loadCoupleStreak).toHaveBeenCalledTimes(2);
    expect(state.refreshDailyDay).not.toHaveBeenCalled();
  });

  it('releases the subscriber on unmount', async () => {
    const { unmount } = renderHook(() => useDailyPickListener());
    await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(release).not.toHaveBeenCalled());

    unmount();

    expect(release).toHaveBeenCalledTimes(1);
  });

  it('ignores events that arrive after unmount', async () => {
    const { unmount } = renderHook(() => useDailyPickListener());
    await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));
    const handlers = subscribe.mock.calls[0][0];

    unmount();
    act(() => handlers.daily_pick!({ event: 'daily_pick', day_id: DAY_ID }));
    act(() => handlers.daily_nudge!({ event: 'daily_nudge', day_id: DAY_ID }));
    act(() => handlers.partner_linked!({ event: 'partner_linked' }));
    act(() => handlers.onStatus!('SUBSCRIBED'));

    expect(state.refreshDailyDay).not.toHaveBeenCalled();
    expect(state.loadDailyDay).not.toHaveBeenCalled();
    expect(state.loadCoupleStreak).not.toHaveBeenCalled();
  });

  it('does not call onPartnerPick for a daily_pick that arrives after unmount', async () => {
    const onPartnerPick = vi.fn();
    const { unmount } = renderHook(() => useDailyPickListener(onPartnerPick));
    await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));
    const handlers = subscribe.mock.calls[0][0];

    unmount();
    act(() => handlers.daily_pick!({ event: 'daily_pick', day_id: DAY_ID }));

    expect(onPartnerPick).not.toHaveBeenCalled();
  });

  it('releases a subscription that resolves after unmount', async () => {
    let resolve: (fn: () => void) => void = () => {};
    subscribe.mockReturnValue(new Promise((r) => (resolve = r)));

    const { unmount } = renderHook(() => useDailyPickListener());
    unmount();
    await act(async () => resolve(release));

    expect(release).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['the device is offline', { syncStatus: { isOnline: false } }],
    ['nobody is signed in', { userId: null }],
  ])('opens nothing while %s', async (_label, overrides) => {
    Object.assign(state, overrides);

    renderHook(() => useDailyPickListener());
    await Promise.resolve();

    expect(subscribe).not.toHaveBeenCalled();
  });

  it('opens when the device comes back online, and releases when it goes offline', async () => {
    state.syncStatus = { isOnline: false };
    const { rerender } = renderHook(() => useDailyPickListener());
    await Promise.resolve();
    expect(subscribe).not.toHaveBeenCalled();

    state.syncStatus = { isOnline: true };
    rerender();
    await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));

    state.syncStatus = { isOnline: false };
    rerender();
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('re-subscribes for a new session: the topic belongs to the signed-in user', async () => {
    const { rerender } = renderHook(() => useDailyPickListener());
    await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));

    state.authSessionVersion = 1;
    rerender();

    await waitFor(() => expect(release).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(2));
  });

  it('logs a failed subscribe and holds nothing', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const failure = new Error('no channel');
    subscribe.mockRejectedValue(failure);

    renderHook(() => useDailyPickListener());

    await waitFor(() =>
      expect(consoleSpy).toHaveBeenCalledWith(
        '[useDailyPickListener] Could not listen for a partner pick:',
        failure
      )
    );
    consoleSpy.mockRestore();
  });

  describe('the callbackOnly form (DW-600)', () => {
    /**
     * App's full mount, holding a subscription on a joined channel: the
     * registry hands SUBSCRIBED to every subscriber it holds.
     */
    const mountFullAndJoin = async () => {
      const full = renderHook(() => useDailyPickListener());
      await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));
      act(() => subscribe.mock.calls[0][0].onStatus!('SUBSCRIBED'));
      // The join's own re-read of today and the streak is not what these tests count.
      expect(state.loadDailyDay).toHaveBeenCalledTimes(1);
      expect(state.loadCoupleStreak).toHaveBeenCalledTimes(1);
      state.loadDailyDay.mockClear();
      state.loadCoupleStreak.mockClear();
      return full;
    };

    it('holds one subscriber with a daily_pick handler alone', async () => {
      renderHook(() => useDailyPickListener(vi.fn(), { callbackOnly: true }));
      await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));

      const handlers = subscribe.mock.calls[0][0];
      expect(handlers.daily_pick).toBeTypeOf('function');
      expect(handlers.daily_nudge).toBeUndefined();
      expect(handlers.partner_linked).toBeUndefined();
      expect(handlers.onStatus).toBeUndefined();
    });

    it('beside a full mount that holds a subscription, its daily_pick handler calls onPartnerPick with the day id and re-reads nothing', async () => {
      const onPartnerPick = vi.fn();
      await mountFullAndJoin();
      renderHook(() => useDailyPickListener(onPartnerPick, { callbackOnly: true }));
      await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(2));

      act(() => subscribe.mock.calls[1][0].daily_pick!({ event: 'daily_pick', day_id: DAY_ID }));

      expect(onPartnerPick).toHaveBeenCalledTimes(1);
      expect(onPartnerPick).toHaveBeenCalledWith(DAY_ID);
      expect(state.refreshDailyDay).not.toHaveBeenCalled();
      expect(state.loadCoupleStreak).not.toHaveBeenCalled();
      expect(state.loadDailyDay).not.toHaveBeenCalled();
    });

    it("beside App's full mount, one daily_pick and one daily_nudge each re-read the day once, and the callback is called once", async () => {
      const onPartnerPick = vi.fn();
      // App's mount, then Daily's: both subscribe to the same partner channel.
      await mountFullAndJoin();
      renderHook(() => useDailyPickListener(onPartnerPick, { callbackOnly: true }));
      await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(2));
      // The channel hands one broadcast to every subscriber that has a handler for it.
      const everySubscriber = () => subscribe.mock.calls.map(([handlers]) => handlers);

      act(() => {
        for (const handlers of everySubscriber()) {
          handlers.daily_pick?.({ event: 'daily_pick', day_id: DAY_ID });
        }
      });

      expect(state.refreshDailyDay).toHaveBeenCalledTimes(1);
      expect(state.refreshDailyDay).toHaveBeenCalledWith(DAY_ID);
      expect(state.loadCoupleStreak).toHaveBeenCalledTimes(1);
      expect(onPartnerPick).toHaveBeenCalledTimes(1);
      expect(onPartnerPick).toHaveBeenCalledWith(DAY_ID);

      act(() => {
        for (const handlers of everySubscriber()) {
          handlers.daily_nudge?.({ event: 'daily_nudge', day_id: DAY_ID });
        }
      });

      expect(state.refreshDailyDay).toHaveBeenCalledTimes(2);
      expect(state.loadCoupleStreak).toHaveBeenCalledTimes(1);
      expect(onPartnerPick).toHaveBeenCalledTimes(1);
      expect(state.loadDailyDay).not.toHaveBeenCalled();
    });

    it("while App's full mount holds no subscription (its subscribe was refused), a daily_pick re-reads the day and the streak once", async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const failure = new Error('no channel');
      const onPartnerPick = vi.fn();
      // App's subscribe is refused; Daily, opened afterwards, gets through.
      subscribe.mockRejectedValueOnce(failure);
      renderHook(() => useDailyPickListener());
      await waitFor(() =>
        expect(consoleSpy).toHaveBeenCalledWith(
          '[useDailyPickListener] Could not listen for a partner pick:',
          failure
        )
      );
      renderHook(() => useDailyPickListener(onPartnerPick, { callbackOnly: true }));
      await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(2));

      act(() => subscribe.mock.calls[1][0].daily_pick!({ event: 'daily_pick', day_id: DAY_ID }));

      expect(state.refreshDailyDay).toHaveBeenCalledTimes(1);
      expect(state.refreshDailyDay).toHaveBeenCalledWith(DAY_ID);
      expect(state.loadCoupleStreak).toHaveBeenCalledTimes(1);
      expect(onPartnerPick).toHaveBeenCalledTimes(1);
      expect(onPartnerPick).toHaveBeenCalledWith(DAY_ID);
      expect(state.loadDailyDay).not.toHaveBeenCalled();
    });

    it('re-reads on a daily_pick again once the full mount has released the subscription it held, however often that one joined', async () => {
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const failure = new Error('no channel');
      const onPartnerPick = vi.fn();
      const full = await mountFullAndJoin();
      // A re-join of the same subscription: still one full mount.
      act(() => subscribe.mock.calls[0][0].onStatus!('SUBSCRIBED'));
      state.loadDailyDay.mockClear();
      state.loadCoupleStreak.mockClear();

      // A new session releases it, and the subscribe that follows is refused.
      subscribe.mockRejectedValueOnce(failure);
      state.authSessionVersion = 1;
      full.rerender();
      await waitFor(() => expect(release).toHaveBeenCalledTimes(1));
      await waitFor(() =>
        expect(consoleSpy).toHaveBeenCalledWith(
          '[useDailyPickListener] Could not listen for a partner pick:',
          failure
        )
      );
      renderHook(() => useDailyPickListener(onPartnerPick, { callbackOnly: true }));
      await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(3));

      act(() => subscribe.mock.calls[2][0].daily_pick!({ event: 'daily_pick', day_id: DAY_ID }));

      expect(onPartnerPick).toHaveBeenCalledTimes(1);
      expect(onPartnerPick).toHaveBeenCalledWith(DAY_ID);
      expect(state.refreshDailyDay).toHaveBeenCalledTimes(1);
      expect(state.refreshDailyDay).toHaveBeenCalledWith(DAY_ID);
      expect(state.loadCoupleStreak).toHaveBeenCalledTimes(1);
      expect(state.loadDailyDay).not.toHaveBeenCalled();
    });

    it('does not call onPartnerPick for a daily_pick that arrives after unmount, and releases', async () => {
      const onPartnerPick = vi.fn();
      const { unmount } = renderHook(() =>
        useDailyPickListener(onPartnerPick, { callbackOnly: true })
      );
      await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));
      const handlers = subscribe.mock.calls[0][0];
      // Subscribed and held: nothing is released before the unmount.
      await act(async () => {});
      expect(release).not.toHaveBeenCalled();

      unmount();
      act(() => handlers.daily_pick!({ event: 'daily_pick', day_id: DAY_ID }));

      expect(release).toHaveBeenCalledTimes(1);
      expect(onPartnerPick).not.toHaveBeenCalled();
    });
  });

  it('retries a subscribe that rejects once, then stays subscribed and re-reads on SUBSCRIBED', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const failure = new Error('no channel');
      subscribe.mockReset();
      subscribe.mockRejectedValueOnce(failure).mockResolvedValue(release);

      const hook = renderHook(() => useDailyPickListener());
      await act(async () => {});
      expect(subscribe).toHaveBeenCalledTimes(1);
      expect(consoleSpy).toHaveBeenCalledWith(
        '[useDailyPickListener] Could not listen for a partner pick:',
        failure
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(RETRY_CONFIG.baseDelay);
      });
      expect(subscribe).toHaveBeenCalledTimes(2);
      expect(release).not.toHaveBeenCalled();

      act(() => subscribe.mock.calls[1][0].onStatus!('SUBSCRIBED'));
      expect(state.loadDailyDay).toHaveBeenCalledTimes(1);
      expect(state.loadCoupleStreak).toHaveBeenCalledTimes(1);

      hook.unmount();
      expect(release).toHaveBeenCalledTimes(1);
      // Held, so nothing is attempted again.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(RETRY_CONFIG.maxDelay);
      });
      expect(subscribe).toHaveBeenCalledTimes(2);
    } finally {
      consoleSpy.mockRestore();
      vi.useRealTimers();
    }
  });
});
