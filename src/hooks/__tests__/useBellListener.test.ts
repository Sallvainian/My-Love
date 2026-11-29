/**
 * useBellListener: while the account is signed in, online and linked, one
 * subscriber on the shared mood channel waits for the partner's
 * notifications-changed poke and re-reads the bell's lines. It holds nothing
 * signed out, offline or unlinked, re-reads on every join (the first and each
 * Realtime re-join), and lets go on unmount.
 */
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

vi.mock('../../api/moodSyncService', () => ({
  moodSyncService: { subscribePartnerEvents: vi.fn() },
}));

const state = {
  userId: 'USER-A' as string | null,
  authSessionVersion: 0,
  syncStatus: { isOnline: true },
  partner: { id: 'PARTNER-B' } as { id: string } | null,
  loadBellLines: vi.fn(async () => {}),
};

vi.mock('../../stores/useAppStore', () => {
  const useAppStore = (selector: (s: typeof state) => unknown) => selector(state);
  useAppStore.getState = () => state;
  return { useAppStore };
});

import { moodSyncService } from '../../api/moodSyncService';
import { RETRY_CONFIG } from '../../api/realtimeRetry';
import { FOREGROUND_REREAD_GAP_MS } from '../useDatesChangedListener';
import { useBellListener } from '../useBellListener';

const subscribe = vi.mocked(moodSyncService.subscribePartnerEvents);

describe('useBellListener', () => {
  let release: Mock<() => void>;

  beforeEach(() => {
    vi.clearAllMocks();
    release = vi.fn<() => void>();
    subscribe.mockResolvedValue(release);
    Object.assign(state, {
      userId: 'USER-A',
      authSessionVersion: 0,
      syncStatus: { isOnline: true },
      partner: { id: 'PARTNER-B' },
    });
  });

  it("re-reads the bell's lines when the partner's poke arrives", async () => {
    renderHook(() => useBellListener());
    await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));
    const onPoke = subscribe.mock.calls[0][0].notifications_changed;
    expect(onPoke).toBeTypeOf('function');

    act(() => onPoke!({ event: 'notifications_changed' }));

    expect(state.loadBellLines).toHaveBeenCalledTimes(1);
  });

  it('registers no handler for the other events', async () => {
    renderHook(() => useBellListener());
    await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));

    const handlers = subscribe.mock.calls[0][0];
    expect(handlers.dates_changed).toBeUndefined();
    expect(handlers.daily_nudge).toBeUndefined();
    expect(handlers.new_mood).toBeUndefined();
  });

  it.each([
    ['signed out', { userId: null }],
    ['offline', { syncStatus: { isOnline: false } }],
    ['unlinked', { partner: null }],
  ])('holds no subscriber %s', async (_name, overrides) => {
    Object.assign(state, overrides);
    renderHook(() => useBellListener());
    await act(async () => {});

    expect(subscribe).not.toHaveBeenCalled();
  });

  it('lets go of the channel on unmount and ignores a late poke', async () => {
    const hook = renderHook(() => useBellListener());
    await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));
    const onPoke = subscribe.mock.calls[0][0].notifications_changed;
    await act(async () => {});

    hook.unmount();
    act(() => onPoke!({ event: 'notifications_changed' }));

    expect(release).toHaveBeenCalledTimes(1);
    expect(state.loadBellLines).not.toHaveBeenCalled();
  });

  it('re-reads on the first join and on a Realtime re-join, never on an error', async () => {
    const hook = renderHook(() => useBellListener());
    await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(1));
    const onStatus = subscribe.mock.calls[0][0].onStatus!;

    // A note sent between the start's read and the join sent its poke too early.
    act(() => onStatus('SUBSCRIBED'));
    expect(state.loadBellLines).toHaveBeenCalledTimes(1);

    act(() => onStatus('CHANNEL_ERROR'));
    expect(state.loadBellLines).toHaveBeenCalledTimes(1);
    act(() => onStatus('SUBSCRIBED'));
    expect(state.loadBellLines).toHaveBeenCalledTimes(2);
    hook.unmount();
  });

  it('retries a subscribe that rejects once, then re-reads on its first SUBSCRIBED', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const failure = new Error('no channel');
      subscribe.mockReset();
      subscribe.mockRejectedValueOnce(failure).mockResolvedValue(release);

      const hook = renderHook(() => useBellListener());
      await act(async () => {});
      expect(consoleSpy).toHaveBeenCalledWith(
        '[useBellListener] Could not listen for new notifications:',
        failure
      );

      await act(async () => {
        await vi.advanceTimersByTimeAsync(RETRY_CONFIG.baseDelay);
      });
      expect(subscribe).toHaveBeenCalledTimes(2);

      // The start's own load did not cover the time spent failing.
      act(() => subscribe.mock.calls[1][0].onStatus!('SUBSCRIBED'));
      expect(state.loadBellLines).toHaveBeenCalledTimes(1);

      hook.unmount();
      expect(release).toHaveBeenCalledTimes(1);
    } finally {
      consoleSpy.mockRestore();
      vi.useRealTimers();
    }
  });
});

describe('useBellListener: what the poke cannot reach', () => {
  let visibility: DocumentVisibilityState = 'visible';

  beforeEach(() => {
    vi.clearAllMocks();
    subscribe.mockResolvedValue(vi.fn());
    Object.assign(state, {
      userId: 'USER-A',
      authSessionVersion: 0,
      syncStatus: { isOnline: true },
      partner: { id: 'PARTNER-B' },
    });
    visibility = 'visible';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
  });

  const comeBack = () => {
    visibility = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
    visibility = 'visible';
    document.dispatchEvent(new Event('visibilitychange'));
  };

  it('re-reads when the app comes back to the front, at most every 30 seconds', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(10_000_000);
    const hook = renderHook(() => useBellListener());
    await act(async () => {});

    act(() => comeBack());
    expect(state.loadBellLines).toHaveBeenCalledTimes(1);

    now.mockReturnValue(10_000_000 + 10_000);
    act(() => comeBack());
    expect(state.loadBellLines).toHaveBeenCalledTimes(1);

    now.mockReturnValue(10_000_000 + FOREGROUND_REREAD_GAP_MS + 1_000);
    act(() => comeBack());
    expect(state.loadBellLines).toHaveBeenCalledTimes(2);

    hook.unmount();
    now.mockRestore();
  });

  it('re-reads on a return to the front when not linked too, and not when signed out', async () => {
    Object.assign(state, { partner: null });
    const linkedOff = renderHook(() => useBellListener());
    await act(async () => {});
    act(() => comeBack());
    expect(state.loadBellLines).toHaveBeenCalledTimes(1);
    linkedOff.unmount();

    vi.clearAllMocks();
    Object.assign(state, { userId: null });
    const signedOut = renderHook(() => useBellListener());
    await act(async () => {});
    act(() => comeBack());
    expect(state.loadBellLines).not.toHaveBeenCalled();
    signedOut.unmount();
  });
});
