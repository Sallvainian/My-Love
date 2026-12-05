// src/hooks/__tests__/useRealtimeMessages.retry.test.ts
import type { RealtimeChannel } from '@supabase/supabase-js';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useRealtimeMessages } from '../useRealtimeMessages';
import { PARTNER_ID, USER_ID, emitStatus, validNote } from './realtimeMessagesKit';

/**
 * Hoisted so the vi.mock factory below can reach them: the factory runs when
 * the hook first imports supabaseClient, which is before any `const` in this
 * file has been initialised.
 */
const mocks = vi.hoisted(() => ({
  getPartnerId: vi.fn(),
  setAuth: vi.fn(),
  /**
   * The leave. The hook records every teardown as
   * `removeChannel(...).catch(...)` in a per-topic registry and the next open
   * for that topic awaits it, so this has to be a promise a test can hold open
   * or reject on purpose.
   */
  removeChannel: vi.fn(),
  /**
   * The shared socket, as `waitForSocketReady` reads it. Removing the last
   * channel used to park the socket in `disconnecting` for ~100ms, and every
   * open inside that window silently never joins. On realtime-js 2.116.0 the
   * disconnect is deferred and reopening cancels it, so the window is no longer
   * reachable that way — see src/api/realtimeSocket.ts, which measures it. The
   * stub stays because `waitForSocketReady` still consults this on every open.
   */
  isDisconnecting: vi.fn(),
  /** Ordered record of the calls whose ORDER is load-bearing */
  order: [] as string[],
  /** The hook's auth-state listener, so a test can emit TOKEN_REFRESHED. */
  authListener: null as null | ((event: string, session: unknown) => void),
  /** The catch-up read a re-armed feed runs on its SUBSCRIBED. */
  refreshLocalCopy: vi.fn(),
  /** The auth listener's removal, which the effect cleanup must call. */
  authUnsubscribe: vi.fn(),
}));

vi.mock('../../services/localCopy', () => ({
  refreshLocalCopy: (...args: unknown[]) => mocks.refreshLocalCopy(...args),
}));

// Mock Supabase
vi.mock('../../api/supabaseClient', () => ({
  supabase: {
    auth: {
      onAuthStateChange: (listener: (event: string, session: unknown) => void) => {
        mocks.authListener = listener;
        return { data: { subscription: { unsubscribe: () => mocks.authUnsubscribe() } } };
      },
    },
    channel: vi.fn(() => ({
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn((callback) => {
        mocks.order.push('subscribe');
        callback?.('SUBSCRIBED');
        return { unsubscribe: vi.fn() };
      }),
    })),
    // `async` so this always hands back a promise: the hook does
    // `removeChannel(...).catch(...)` and stores the result, and a bare
    // `undefined` would throw before the registry entry was ever written.
    removeChannel: vi.fn(async (...args: unknown[]) => mocks.removeChannel(...args)),
    realtime: {
      setAuth: (...args: unknown[]) => mocks.setAuth(...args),
      // Consulted by `waitForSocketReady`, which every open goes through.
      isDisconnecting: (...args: unknown[]) => mocks.isDisconnecting(...args),
    },
  },
  getPartnerId: (...args: unknown[]) => mocks.getPartnerId(...args),
  // The hook reads the snapshot through the retrying delivery lookup, which
  // wraps the same round-trip. Routing both names at one mock keeps every
  // existing `getPartnerId.mockResolvedValue(...)` and call-count assertion in
  // this file driving the behaviour it always drove; the retry itself is
  // covered in supabaseClient's own tests, against lookupPartnerId.
  resolvePartnerIdForDelivery: (...args: unknown[]) => mocks.getPartnerId(...args),
  // Derived from the same stub, so an id is `linked`, null is `unlinked`, and a
  // rejection is the inconclusive `error` the refresh must not write back.
  resolvePartnerLookupForDelivery: async (...args: unknown[]) => {
    try {
      const partnerId = await mocks.getPartnerId(...args);
      return partnerId ? { status: 'linked', partnerId } : { status: 'unlinked' };
    } catch (error) {
      return { status: 'error', reason: error instanceof Error ? error.message : String(error) };
    }
  },
}));

// Mock app store
const mockStoreState: Record<string, unknown> = {
  addNote: vi.fn(),
  userId: USER_ID,
};

vi.mock('../../stores/useAppStore', () => ({
  useAppStore: vi.fn((selector: (state: Record<string, unknown>) => unknown) => {
    return selector(mockStoreState);
  }),
}));

describe('useRealtimeMessages', () => {
  beforeEach(() => {
    // resetAllMocks, not clearAllMocks: it also restores each vi.fn(impl)
    // factory default — `supabase.channel` and the `useAppStore` selector — and
    // drops unconsumed *Once queues, so a test's override cannot reach the next.
    vi.resetAllMocks();
    mockStoreState.userId = USER_ID;
    mocks.order.length = 0;
    mocks.getPartnerId.mockResolvedValue(PARTNER_ID);
    mocks.removeChannel.mockResolvedValue('ok');
    mocks.isDisconnecting.mockReturnValue(false);
    mocks.setAuth.mockImplementation(async () => {
      mocks.order.push('setAuth');
    });
  });

  describe('Error Handling and Retry Logic', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should retry on CHANNEL_ERROR with exponential backoff', async () => {
      const { supabase } = await import('../../api/supabaseClient');

      let subscribeCallback: ((status: string, err?: Error) => void) | null = null;
      const mockSubscribe = vi.fn((callback?) => {
        // Only update callback if one is provided (retry calls subscribe without callback)
        if (callback) subscribeCallback = callback;
        return mockChannel; // Return the channel for chaining
      });

      const mockChannel = {
        on: vi.fn().mockReturnThis(),
        subscribe: mockSubscribe,
      };

      vi.mocked(supabase.channel).mockReturnValue(mockChannel as unknown as RealtimeChannel);

      await act(async () => {
        renderHook(() => useRealtimeMessages());
        await vi.runOnlyPendingTimersAsync();
      });

      expect(mockSubscribe).toHaveBeenCalledTimes(1);

      // Simulate CHANNEL_ERROR
      await act(async () => {
        emitStatus(subscribeCallback, 'CHANNEL_ERROR', new Error('Connection failed'));
      });

      // Should schedule retry after 1000ms (base delay)
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });

      expect(mockSubscribe).toHaveBeenCalledTimes(2);
    });

    it('should retry on TIMED_OUT', async () => {
      const { supabase } = await import('../../api/supabaseClient');

      let subscribeCallback: ((status: string, err?: Error) => void) | null = null;
      const mockSubscribe = vi.fn((callback?) => {
        if (callback) subscribeCallback = callback;
        return mockChannel;
      });

      const mockChannel = {
        on: vi.fn().mockReturnThis(),
        subscribe: mockSubscribe,
      };

      vi.mocked(supabase.channel).mockReturnValue(mockChannel as unknown as RealtimeChannel);

      await act(async () => {
        renderHook(() => useRealtimeMessages());
        await vi.runOnlyPendingTimersAsync();
      });

      // Simulate TIMED_OUT
      await act(async () => {
        emitStatus(subscribeCallback, 'TIMED_OUT');
      });

      // Should schedule retry
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });

      expect(mockSubscribe).toHaveBeenCalledTimes(2);
    });

    it('should stop retrying after max retries (5)', async () => {
      const { supabase } = await import('../../api/supabaseClient');

      let subscribeCallback: ((status: string, err?: Error) => void) | null = null;
      const mockSubscribe = vi.fn((callback?) => {
        if (callback) subscribeCallback = callback;
        return mockChannel;
      });

      const mockChannel = {
        on: vi.fn().mockReturnThis(),
        subscribe: mockSubscribe,
      };

      vi.mocked(supabase.channel).mockReturnValue(mockChannel as unknown as RealtimeChannel);

      await act(async () => {
        renderHook(() => useRealtimeMessages());
        await vi.runOnlyPendingTimersAsync();
      });

      // Simulate 6 consecutive failures (initial + 5 retries)
      for (let i = 0; i < 6; i++) {
        await act(async () => {
          emitStatus(subscribeCallback, 'CHANNEL_ERROR', new Error('Connection failed'));
        });

        // Advance time for exponential backoff: 1s, 2s, 4s, 8s, 16s, 30s (capped)
        const delay = Math.min(1000 * 2 ** i, 30000);
        await act(async () => {
          await vi.advanceTimersByTimeAsync(delay + 100);
        });
      }

      // Should have made 6 attempts total (1 initial + 5 retries)
      // After max retries, no more attempts should be made
      expect(mockSubscribe).toHaveBeenCalledTimes(6);

      // The other two halves of giving up, now that a retry REPLACES the
      // channel rather than re-subscribing it. Each of the five retries
      // released exactly the channel it was replacing and created exactly one
      // replacement — 1 initial + 5 replacements = 6 channels, 5 leaves — and
      // the sixth failure created nothing.
      expect(supabase.channel).toHaveBeenCalledTimes(6);

      // SIX leaves, not five (DW-113). The sixth is the give-up itself handing
      // back the channel it is abandoning. Without it that channel stays in
      // `channelRef` and in the client's registry for the rest of the mount,
      // and because `RealtimeChannel.subscribe()` gates its whole join body on
      // the channel being closed, the topic is then unjoinable by ANY later
      // consumer — not just by this hook. Six is therefore the assertion that
      // giving up releases rather than leaks; five was the leak.
      expect(supabase.removeChannel).toHaveBeenCalledTimes(6);

      // And it STAYS given up: another CHANNEL_ERROR, and the longest backoff
      // the config allows, move none of the three counters. A give-up path that
      // still released or re-created a channel fails right here.
      await act(async () => {
        emitStatus(subscribeCallback, 'CHANNEL_ERROR', new Error('Connection failed'));
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(30000);
      });

      expect(mockSubscribe).toHaveBeenCalledTimes(6);
      expect(supabase.channel).toHaveBeenCalledTimes(6);
      expect(supabase.removeChannel).toHaveBeenCalledTimes(6);
    });

    /**
     * Mount the hook and fail every join until it gives up, as the test above
     * does: 6 channels, the last one released, status `disconnected`.
     */
    async function driveToGiveUp() {
      const { supabase } = await import('../../api/supabaseClient');
      const callbacks: Array<(status: string, err?: Error) => void> = [];
      vi.mocked(supabase.channel).mockImplementation(() => {
        const channel = {
          on: vi.fn().mockReturnThis(),
          subscribe: vi.fn((callback?: (status: string, err?: Error) => void) => {
            if (callback) callbacks.push(callback);
            return channel;
          }),
        };
        return channel as unknown as RealtimeChannel;
      });

      let hook!: ReturnType<typeof renderHook<ReturnType<typeof useRealtimeMessages>, unknown>>;
      await act(async () => {
        hook = renderHook(() => useRealtimeMessages());
        await vi.runOnlyPendingTimersAsync();
      });

      for (let i = 0; i < 6; i++) {
        await act(async () => {
          emitStatus(callbacks.at(-1) ?? null, 'CHANNEL_ERROR', new Error('Connection failed'));
        });
        await act(async () => {
          await vi.advanceTimersByTimeAsync(Math.min(1000 * 2 ** i, 30000) + 100);
        });
      }

      expect(supabase.channel).toHaveBeenCalledTimes(6);
      expect(hook.result.current.status).toBe('disconnected');
      return { supabase, hook, callbacks };
    }

    it('re-arms a feed that gave up when the network comes back, and catches up on join', async () => {
      const { supabase, hook, callbacks } = await driveToGiveUp();

      await act(async () => {
        window.dispatchEvent(new Event('online'));
        await vi.runOnlyPendingTimersAsync();
      });

      expect(supabase.channel).toHaveBeenCalledTimes(7);
      expect(hook.result.current.status).toBe('reconnecting');
      expect(mocks.refreshLocalCopy).not.toHaveBeenCalled();

      await act(async () => {
        emitStatus(callbacks.at(-1) ?? null, 'SUBSCRIBED');
      });

      expect(hook.result.current.status).toBe('connected');
      expect(mocks.refreshLocalCopy).toHaveBeenCalledTimes(1);
      expect(mocks.refreshLocalCopy).toHaveBeenCalledWith('love-notes');

      hook.unmount();
    });

    it("re-arms a feed that gave up when this account's sign-in renews, not another's", async () => {
      const { supabase, hook } = await driveToGiveUp();

      await act(async () => {
        mocks.authListener?.('TOKEN_REFRESHED', { user: { id: 'someone-else' } });
        await vi.runOnlyPendingTimersAsync();
      });
      expect(supabase.channel).toHaveBeenCalledTimes(6);

      await act(async () => {
        mocks.authListener?.('TOKEN_REFRESHED', { user: { id: USER_ID } });
        await vi.runOnlyPendingTimersAsync();
      });

      expect(supabase.channel).toHaveBeenCalledTimes(7);
      expect(hook.result.current.status).toBe('reconnecting');

      hook.unmount();
    });

    it('reports disconnected, not a stuck reconnecting, when a re-arm open rejects, and re-arms on the next signal', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const { supabase, hook } = await driveToGiveUp();

      // The re-arm clears the give-up and reports reconnecting, then the open
      // rejects on the token install before it builds any channel.
      mocks.setAuth.mockRejectedValueOnce(new Error('token install failed'));
      await act(async () => {
        window.dispatchEvent(new Event('online'));
        await vi.runOnlyPendingTimersAsync();
      });

      expect(errorSpy).toHaveBeenCalledWith(
        '[useRealtimeMessages] Re-arm failed:',
        expect.any(Error)
      );
      expect(supabase.channel).toHaveBeenCalledTimes(6);
      expect(hook.result.current.status).toBe('disconnected');

      // Given up again, so the next signal opens exactly one channel.
      await act(async () => {
        window.dispatchEvent(new Event('online'));
        await vi.runOnlyPendingTimersAsync();
      });

      expect(supabase.channel).toHaveBeenCalledTimes(7);
      expect(hook.result.current.status).toBe('reconnecting');

      hook.unmount();
      errorSpy.mockRestore();
    });

    it('re-arms on this account\'s token renewal after a re-arm open rejected', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const { supabase, hook } = await driveToGiveUp();

      mocks.setAuth.mockRejectedValueOnce(new Error('token install failed'));
      await act(async () => {
        window.dispatchEvent(new Event('online'));
        await vi.runOnlyPendingTimersAsync();
      });
      expect(hook.result.current.status).toBe('disconnected');
      expect(supabase.channel).toHaveBeenCalledTimes(6);

      await act(async () => {
        mocks.authListener?.('TOKEN_REFRESHED', { user: { id: USER_ID } });
        await vi.runOnlyPendingTimersAsync();
      });

      expect(supabase.channel).toHaveBeenCalledTimes(7);
      expect(hook.result.current.status).toBe('reconnecting');

      hook.unmount();
      errorSpy.mockRestore();
    });

    it('opens no second channel when re-arm signals repeat, or when the feed never gave up', async () => {
      const { supabase, hook, callbacks } = await driveToGiveUp();

      await act(async () => {
        window.dispatchEvent(new Event('online'));
        mocks.authListener?.('TOKEN_REFRESHED', { user: { id: USER_ID } });
        window.dispatchEvent(new Event('online'));
        await vi.runOnlyPendingTimersAsync();
      });
      expect(supabase.channel).toHaveBeenCalledTimes(7);

      // Live again: a further signal is not a re-arm.
      await act(async () => {
        emitStatus(callbacks.at(-1) ?? null, 'SUBSCRIBED');
      });
      await act(async () => {
        window.dispatchEvent(new Event('online'));
        mocks.authListener?.('SIGNED_IN', { user: { id: USER_ID } });
        await vi.runOnlyPendingTimersAsync();
      });

      expect(supabase.channel).toHaveBeenCalledTimes(7);
      expect(supabase.removeChannel).toHaveBeenCalledTimes(6);

      hook.unmount();
    });

    it('drops a retry still pending at the give-up, so a re-arm opens exactly one channel', async () => {
      const { supabase } = await import('../../api/supabaseClient');
      const callbacks: Array<(status: string, err?: Error) => void> = [];
      vi.mocked(supabase.channel).mockImplementation(() => {
        const channel = {
          on: vi.fn().mockReturnThis(),
          subscribe: vi.fn((callback?: (status: string, err?: Error) => void) => {
            if (callback) callbacks.push(callback);
            return channel;
          }),
        };
        return channel as unknown as RealtimeChannel;
      });

      let hook!: ReturnType<typeof renderHook<ReturnType<typeof useRealtimeMessages>, unknown>>;
      await act(async () => {
        hook = renderHook(() => useRealtimeMessages());
        await vi.runOnlyPendingTimersAsync();
      });

      // Four failures, each retried: 5 channels, retry count 4.
      for (let i = 0; i < 4; i++) {
        await act(async () => {
          emitStatus(callbacks.at(-1) ?? null, 'CHANNEL_ERROR', new Error('Connection failed'));
        });
        await act(async () => {
          await vi.advanceTimersByTimeAsync(1000 * 2 ** i + 100);
        });
      }
      expect(supabase.channel).toHaveBeenCalledTimes(5);

      // The fifth failure schedules the last retry 16 s out; before it fires,
      // the same channel's own rejoin fails again and the hook gives up.
      await act(async () => {
        emitStatus(callbacks.at(-1) ?? null, 'CHANNEL_ERROR', new Error('Connection failed'));
      });
      await act(async () => {
        emitStatus(callbacks.at(-1) ?? null, 'CHANNEL_ERROR', new Error('Connection failed'));
      });
      expect(hook.result.current.status).toBe('disconnected');

      await act(async () => {
        window.dispatchEvent(new Event('online'));
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(supabase.channel).toHaveBeenCalledTimes(6);

      // Past the old retry's 16 s: it must not replace the re-armed channel.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(17000);
      });
      expect(supabase.channel).toHaveBeenCalledTimes(6);

      hook.unmount();
    });

    it('an open parked across the give-up and a re-arm does not add a second channel', async () => {
      const { supabase } = await import('../../api/supabaseClient');
      const callbacks: Array<(status: string, err?: Error) => void> = [];
      vi.mocked(supabase.channel).mockImplementation(() => {
        const channel = {
          on: vi.fn().mockReturnThis(),
          subscribe: vi.fn((callback?: (status: string, err?: Error) => void) => {
            if (callback) callbacks.push(callback);
            return channel;
          }),
        };
        return channel as unknown as RealtimeChannel;
      });

      let hook!: ReturnType<typeof renderHook<ReturnType<typeof useRealtimeMessages>, unknown>>;
      await act(async () => {
        hook = renderHook(() => useRealtimeMessages());
        await vi.runOnlyPendingTimersAsync();
      });

      // Four failures, each retried: 5 channels, retry count 4.
      for (let i = 0; i < 4; i++) {
        await act(async () => {
          emitStatus(callbacks.at(-1) ?? null, 'CHANNEL_ERROR', new Error('Connection failed'));
        });
        await act(async () => {
          await vi.advanceTimersByTimeAsync(1000 * 2 ** i + 100);
        });
      }
      expect(supabase.channel).toHaveBeenCalledTimes(5);

      // The fifth failure's retry fires and parks on its token install.
      let releaseAuth!: () => void;
      mocks.setAuth.mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            releaseAuth = resolve;
          })
      );
      await act(async () => {
        emitStatus(callbacks.at(-1) ?? null, 'CHANNEL_ERROR', new Error('Connection failed'));
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(16000 + 100);
      });
      expect(supabase.channel).toHaveBeenCalledTimes(5);

      // Meanwhile the old channel fails once more: the hook gives up, then the
      // network comes back and the feed re-arms with channel 6.
      await act(async () => {
        emitStatus(callbacks.at(-1) ?? null, 'CHANNEL_ERROR', new Error('Connection failed'));
      });
      expect(hook.result.current.status).toBe('disconnected');
      await act(async () => {
        window.dispatchEvent(new Event('online'));
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(supabase.channel).toHaveBeenCalledTimes(6);
      const leavesBefore = vi.mocked(supabase.removeChannel).mock.calls.length;

      // The parked open resumes: it belongs to before the give-up, so it must
      // neither release the re-armed channel nor build another.
      await act(async () => {
        releaseAuth();
        await vi.advanceTimersByTimeAsync(0);
      });

      expect(supabase.channel).toHaveBeenCalledTimes(6);
      expect(supabase.removeChannel).toHaveBeenCalledTimes(leavesBefore);

      hook.unmount();
    });

    it('re-arms at the give-up when a signal arrived while it was still retrying', async () => {
      const { supabase } = await import('../../api/supabaseClient');
      const callbacks: Array<(status: string, err?: Error) => void> = [];
      vi.mocked(supabase.channel).mockImplementation(() => {
        const channel = {
          on: vi.fn().mockReturnThis(),
          subscribe: vi.fn((callback?: (status: string, err?: Error) => void) => {
            if (callback) callbacks.push(callback);
            return channel;
          }),
        };
        return channel as unknown as RealtimeChannel;
      });

      let hook!: ReturnType<typeof renderHook<ReturnType<typeof useRealtimeMessages>, unknown>>;
      await act(async () => {
        hook = renderHook(() => useRealtimeMessages());
        await vi.runOnlyPendingTimersAsync();
      });

      for (let i = 0; i < 6; i++) {
        await act(async () => {
          emitStatus(callbacks.at(-1) ?? null, 'CHANNEL_ERROR', new Error('Connection failed'));
        });
        // The sign-in renews during the retries, and the retries still run out.
        if (i === 2) {
          await act(async () => {
            mocks.authListener?.('TOKEN_REFRESHED', { user: { id: USER_ID } });
            await vi.advanceTimersByTimeAsync(0);
          });
          expect(supabase.channel).toHaveBeenCalledTimes(3);
        }
        await act(async () => {
          await vi.advanceTimersByTimeAsync(Math.min(1000 * 2 ** i, 30000) + 100);
        });
      }

      // 6 channels from the retries, then one from the re-arm at the give-up.
      expect(supabase.channel).toHaveBeenCalledTimes(7);
      expect(hook.result.current.status).toBe('reconnecting');

      hook.unmount();
    });

    it.each([
      ['catches up on the retried join when a sign-in renewal landed during the retries', true],
      ['catches up on a retried join with no signal during the retries (DW-607)', false],
    ])('%s', async (_label, renewed) => {
      const { supabase } = await import('../../api/supabaseClient');
      const callbacks: Array<(status: string, err?: Error) => void> = [];
      vi.mocked(supabase.channel).mockImplementation(() => {
        const channel = {
          on: vi.fn().mockReturnThis(),
          subscribe: vi.fn((callback?: (status: string, err?: Error) => void) => {
            if (callback) callbacks.push(callback);
            return channel;
          }),
        };
        return channel as unknown as RealtimeChannel;
      });

      let hook!: ReturnType<typeof renderHook<ReturnType<typeof useRealtimeMessages>, unknown>>;
      await act(async () => {
        hook = renderHook(() => useRealtimeMessages());
        await vi.runOnlyPendingTimersAsync();
      });
      expect(supabase.channel).toHaveBeenCalledTimes(1);

      await act(async () => {
        emitStatus(callbacks.at(-1), 'CHANNEL_ERROR', new Error('Connection failed'));
      });
      expect(hook.result.current.status).toBe('reconnecting');
      if (renewed) {
        await act(async () => {
          mocks.authListener?.('TOKEN_REFRESHED', { user: { id: USER_ID } });
          await vi.advanceTimersByTimeAsync(0);
        });
        // Still retrying: the renewal opens nothing of its own.
        expect(supabase.channel).toHaveBeenCalledTimes(1);
      }
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1100);
      });
      expect(supabase.channel).toHaveBeenCalledTimes(2);
      // The read waits for the join: the feed is still down.
      expect(mocks.refreshLocalCopy).not.toHaveBeenCalled();

      await act(async () => {
        emitStatus(callbacks.at(-1), 'SUBSCRIBED');
      });
      expect(hook.result.current.status).toBe('connected');
      // A broadcast missed while the feed was down is never re-sent, so the
      // join reads the thread again, with a renewal or without one.
      expect(mocks.refreshLocalCopy).toHaveBeenCalledTimes(1);
      expect(mocks.refreshLocalCopy).toHaveBeenCalledWith('love-notes');

      hook.unmount();
    });

    /** Mount the hook on channels a test reports for, and report the first join. */
    async function mountJoined() {
      const { supabase } = await import('../../api/supabaseClient');
      const callbacks: Array<(status: string, err?: Error) => void> = [];
      vi.mocked(supabase.channel).mockImplementation(() => {
        const channel = {
          on: vi.fn().mockReturnThis(),
          subscribe: vi.fn((callback?: (status: string, err?: Error) => void) => {
            if (callback) callbacks.push(callback);
            return channel;
          }),
        };
        return channel as unknown as RealtimeChannel;
      });

      let hook!: ReturnType<typeof renderHook<ReturnType<typeof useRealtimeMessages>, unknown>>;
      await act(async () => {
        hook = renderHook(() => useRealtimeMessages());
        await vi.runOnlyPendingTimersAsync();
      });
      await act(async () => {
        emitStatus(callbacks.at(-1), 'SUBSCRIBED');
      });
      expect(hook.result.current.status).toBe('connected');
      // The first clean join reads nothing: the page has just read the thread.
      expect(mocks.refreshLocalCopy).not.toHaveBeenCalled();
      return { supabase, hook, callbacks };
    }

    it.each(['CLOSED', 'CHANNEL_ERROR', 'TIMED_OUT'])(
      'reads the thread once when a joined channel reports %s and its replacement joins (DW-607)',
      async (drop) => {
        const { supabase, hook, callbacks } = await mountJoined();

        await act(async () => {
          emitStatus(callbacks.at(-1), drop, new Error('Connection failed'));
        });
        expect(hook.result.current.status).toBe('reconnecting');
        await act(async () => {
          await vi.advanceTimersByTimeAsync(1100);
        });
        expect(supabase.channel).toHaveBeenCalledTimes(2);
        expect(mocks.refreshLocalCopy).not.toHaveBeenCalled();

        await act(async () => {
          emitStatus(callbacks.at(-1), 'SUBSCRIBED');
        });
        expect(hook.result.current.status).toBe('connected');
        expect(mocks.refreshLocalCopy).toHaveBeenCalledTimes(1);
        expect(mocks.refreshLocalCopy).toHaveBeenCalledWith('love-notes');

        hook.unmount();
      }
    );

    it("reads the thread once when the SDK's own rejoin brings the dropped channel back (DW-607)", async () => {
      const { supabase, hook, callbacks } = await mountJoined();

      await act(async () => {
        emitStatus(callbacks.at(-1), 'CHANNEL_ERROR', new Error('Connection failed'));
      });
      expect(hook.result.current.status).toBe('reconnecting');
      // The same channel reports its join again inside the 1 s backoff.
      await act(async () => {
        emitStatus(callbacks.at(-1), 'SUBSCRIBED');
      });
      expect(hook.result.current.status).toBe('connected');
      expect(mocks.refreshLocalCopy).toHaveBeenCalledTimes(1);
      expect(mocks.refreshLocalCopy).toHaveBeenCalledWith('love-notes');

      // The retry it cancelled opens nothing, so nothing joins and reads again.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1100);
      });
      expect(supabase.channel).toHaveBeenCalledTimes(1);
      expect(mocks.refreshLocalCopy).toHaveBeenCalledTimes(1);

      hook.unmount();
    });

    it('removes both re-arm listeners when the feed unmounts', async () => {
      const added = vi.spyOn(window, 'addEventListener');
      const removed = vi.spyOn(window, 'removeEventListener');
      const { supabase, hook } = await driveToGiveUp();

      const onlineListener = added.mock.calls.find(([type]) => type === 'online')?.[1];
      expect(onlineListener).toBeDefined();
      expect(mocks.authUnsubscribe).not.toHaveBeenCalled();

      hook.unmount();

      expect(removed).toHaveBeenCalledWith('online', onlineListener);
      expect(mocks.authUnsubscribe).toHaveBeenCalledTimes(1);

      await act(async () => {
        window.dispatchEvent(new Event('online'));
        await vi.runOnlyPendingTimersAsync();
      });
      expect(supabase.channel).toHaveBeenCalledTimes(6);

      added.mockRestore();
      removed.mockRestore();
    });

    it('restarts the backoff at 1s after a successful rejoin', async () => {
      const { supabase } = await import('../../api/supabaseClient');

      let subscribeCallback: ((status: string, err?: Error) => void) | null = null;
      const mockSubscribe = vi.fn((callback?) => {
        if (callback) subscribeCallback = callback;
        return mockChannel;
      });

      const mockChannel = {
        on: vi.fn().mockReturnThis(),
        subscribe: mockSubscribe,
      };

      vi.mocked(supabase.channel).mockReturnValue(mockChannel as unknown as RealtimeChannel);

      await act(async () => {
        renderHook(() => useRealtimeMessages());
        await vi.runOnlyPendingTimersAsync();
      });

      // Simulate error then success
      await act(async () => {
        emitStatus(subscribeCallback, 'CHANNEL_ERROR');
      });

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });

      // Now simulate successful subscription (2 subscribe calls now)
      await act(async () => {
        emitStatus(subscribeCallback, 'SUBSCRIBED');
      });

      // Simulate another error - retry count should be reset
      await act(async () => {
        emitStatus(subscribeCallback, 'CHANNEL_ERROR');
      });

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000); // Should be 1s since retry count reset
      });

      // Should retry with base delay again (1s not 2s, proving counter was reset)
      // Count: initial(1) + retry after first error(2) + retry after second error(3)
      expect(mockSubscribe).toHaveBeenCalledTimes(3);
    });

    it('re-takes the partner snapshot on every SUBSCRIBED', async () => {
      const { supabase } = await import('../../api/supabaseClient');

      let subscribeCallback: ((status: string, err?: Error) => void) | null = null;
      const mockChannel = {
        on: vi.fn().mockReturnThis(),
        subscribe: vi.fn((callback?) => {
          if (callback) subscribeCallback = callback;
          return mockChannel;
        }),
      };

      vi.mocked(supabase.channel).mockReturnValue(mockChannel as unknown as RealtimeChannel);

      await act(async () => {
        renderHook(() => useRealtimeMessages());
        await vi.runOnlyPendingTimersAsync();
      });

      // One lookup before the join.
      expect(mocks.getPartnerId).toHaveBeenCalledTimes(1);

      // The join itself. Its snapshot is the one resolved just above, so this
      // must NOT re-fetch: clearing it here would drop every note arriving
      // during the replacement round-trip, and a note missed live is never
      // re-fetched -- nothing reloads on a realtime miss.
      await act(async () => {
        emitStatus(subscribeCallback, 'SUBSCRIBED');
        await vi.runOnlyPendingTimersAsync();
      });

      expect(mocks.getPartnerId).toHaveBeenCalledTimes(1);

      // A reconnect re-joins, and RLS is re-evaluated there; the relationship
      // may have changed while the channel was down.
      await act(async () => {
        emitStatus(subscribeCallback, 'SUBSCRIBED');
        await vi.runOnlyPendingTimersAsync();
      });

      expect(mocks.getPartnerId).toHaveBeenCalledTimes(2);
    });

    it('re-takes the snapshot on the first SUBSCRIBED when the pre-join lookup failed', async () => {
      // `resolvePartnerIdForDelivery` answers null for an exhausted retry as
      // readily as for a genuine unlink. Treating that null as a fresh snapshot
      // skipped the one refresh left -- a healthy socket emits no further
      // SUBSCRIBED and the CHANNEL_ERROR retry never fires on a working channel
      // -- so every note was dropped for the life of the mount.
      const { supabase } = await import('../../api/supabaseClient');

      let subscribeCallback: ((status: string, err?: Error) => void) | null = null;
      const mockChannel = {
        on: vi.fn().mockReturnThis(),
        subscribe: vi.fn((callback?) => {
          if (callback) subscribeCallback = callback;
          return mockChannel;
        }),
      };
      vi.mocked(supabase.channel).mockReturnValue(mockChannel as unknown as RealtimeChannel);

      // The pre-join lookup fails; the retry inside it is already exhausted.
      mocks.getPartnerId.mockResolvedValueOnce(null);

      await act(async () => {
        renderHook(() => useRealtimeMessages());
        await vi.runOnlyPendingTimersAsync();
      });

      expect(mocks.getPartnerId).toHaveBeenCalledTimes(1);

      await act(async () => {
        emitStatus(subscribeCallback, 'SUBSCRIBED');
        await vi.runOnlyPendingTimersAsync();
      });

      // It must try again rather than accept the failed null as a snapshot.
      expect(mocks.getPartnerId).toHaveBeenCalledTimes(2);
    });

    it('keeps the previous partner when a re-join refresh is inconclusive', async () => {
      // The refresh clears the ref BEFORE its round-trip, deliberately. So an
      // exhausted lookup that writes its null back leaves the ref null with
      // nothing to re-arm it, and every later note is dropped for the life of
      // the mount while the channel still reports healthy.
      const { supabase } = await import('../../api/supabaseClient');

      let subscribeCallback: ((status: string, err?: Error) => void) | null = null;
      let broadcastCallback: ((payload: unknown) => void) | null = null;
      const mockChannel = {
        on: vi.fn((type: string, options: { event?: string }, callback: (p: unknown) => void) => {
          if (type === 'broadcast' && options?.event === 'new_message') {
            broadcastCallback = callback;
          }
          return mockChannel;
        }),
        subscribe: vi.fn((callback?: (status: string, err?: Error) => void) => {
          if (callback) subscribeCallback = callback;
          return mockChannel;
        }),
      };
      vi.mocked(supabase.channel).mockReturnValue(mockChannel as unknown as RealtimeChannel);

      const onNewMessage = vi.fn();
      await act(async () => {
        renderHook(() => useRealtimeMessages({ onNewMessage }));
        await vi.runOnlyPendingTimersAsync();
      });

      // First SUBSCRIBED consumes the fresh pre-join snapshot without refetching.
      await act(async () => {
        emitStatus(subscribeCallback, 'SUBSCRIBED');
        await vi.runOnlyPendingTimersAsync();
      });

      // The socket drops and rejoins; every attempt of the refresh fails.
      mocks.getPartnerId.mockRejectedValueOnce(new Error('network down'));
      await act(async () => {
        emitStatus(subscribeCallback, 'SUBSCRIBED');
        await vi.runOnlyPendingTimersAsync();
      });

      // The partner the previous lookup resolved must still be in force.
      await act(async () => {
        broadcastCallback?.({ payload: { message: validNote() } });
      });
      expect(onNewMessage).toHaveBeenCalledTimes(1);
    });

    it('delivers a note that arrives immediately after the first SUBSCRIBED', async () => {
      // The user-visible half of the case above: a note the partner sends as
      // the Love Notes view opens. Re-taking the snapshot on the first join
      // nulls it for one PostgREST round-trip, and `parseLoveNoteBroadcast`
      // drops everything without a partner id -- so the note never reaches
      // `addNote` and never appears until the view is left and re-entered.
      const { supabase } = await import('../../api/supabaseClient');

      let subscribeCallback: ((status: string, err?: Error) => void) | null = null;
      let broadcastHandler: ((payload: unknown) => void) | null = null;
      const mockChannel = {
        on: vi.fn(
          (_event: string, filter: { event?: string }, handler: (payload: unknown) => void) => {
            // The new-note handler: the channel also binds the edit event
            if (filter?.event === 'new_message') broadcastHandler = handler;
            return mockChannel;
          }
        ),
        subscribe: vi.fn((callback?) => {
          if (callback) subscribeCallback = callback;
          return mockChannel;
        }),
      };

      vi.mocked(supabase.channel).mockReturnValue(mockChannel as unknown as RealtimeChannel);

      await act(async () => {
        renderHook(() => useRealtimeMessages());
        await vi.runOnlyPendingTimersAsync();
      });

      const addNote = mockStoreState.addNote as ReturnType<typeof vi.fn>;
      addNote.mockClear();

      const note = validNote();
      await act(async () => {
        emitStatus(subscribeCallback, 'SUBSCRIBED');
        // No timer flush between the join and the note: it lands in the very
        // window a first-join refresh would have opened.
        broadcastHandler?.({ payload: { message: note } });
      });

      expect(addNote).toHaveBeenCalledWith(note);
    });
  });
});
