// src/hooks/__tests__/useRealtimeMessages.return.test.ts
/**
 * The re-read on a return to the front (DW-714).
 *
 * A phone suspends the Realtime socket in the background without a re-join, so
 * the SUBSCRIBED catch-up never runs and a note broadcast meanwhile is lost.
 * The hook re-reads the thread through the same `refreshLocalCopy` catch-up
 * when the page becomes visible again, and only while the feed is enabled and
 * signed in.
 */
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setVisibility } from '../../../tests/support/visibility';
import { useRealtimeMessages } from '../useRealtimeMessages';
import { PARTNER_ID, USER_ID } from './realtimeMessagesKit';

/**
 * Hoisted so the vi.mock factories below can reach them: a factory runs when
 * the hook first imports its module, which is before any `const` in this file
 * has been initialised.
 */
const mocks = vi.hoisted(() => ({
  getPartnerId: vi.fn(),
  setAuth: vi.fn(),
  /** The leave, which the hook records as `removeChannel(...).catch(...)`. */
  removeChannel: vi.fn(),
  /** The shared socket, as `waitForSocketReady` reads it on every open. */
  isDisconnecting: vi.fn(),
  /** The thread re-read: the catch-up a re-join runs, and the return's. */
  refreshLocalCopy: vi.fn(),
}));

vi.mock('../../services/localCopy', () => ({
  refreshLocalCopy: (...args: unknown[]) => mocks.refreshLocalCopy(...args),
}));

vi.mock('../../api/supabaseClient', () => ({
  supabase: {
    auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) },
    channel: vi.fn(() => ({
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn((callback) => {
        callback?.('SUBSCRIBED');
        return { unsubscribe: vi.fn() };
      }),
    })),
    // `async` so this always hands back a promise the hook can `.catch`.
    removeChannel: vi.fn(async (...args: unknown[]) => mocks.removeChannel(...args)),
    realtime: {
      setAuth: (...args: unknown[]) => mocks.setAuth(...args),
      isDisconnecting: (...args: unknown[]) => mocks.isDisconnecting(...args),
    },
  },
  getPartnerId: (...args: unknown[]) => mocks.getPartnerId(...args),
  resolvePartnerIdForDelivery: (...args: unknown[]) => mocks.getPartnerId(...args),
  resolvePartnerLookupForDelivery: async (...args: unknown[]) => {
    const partnerId = await mocks.getPartnerId(...args);
    return partnerId ? { status: 'linked', partnerId } : { status: 'unlinked' };
  },
}));

const mockStoreState: Record<string, unknown> = {
  addNote: vi.fn(),
  userId: USER_ID,
};

vi.mock('../../stores/useAppStore', () => ({
  useAppStore: vi.fn((selector: (state: Record<string, unknown>) => unknown) =>
    selector(mockStoreState)
  ),
}));

/** The page's own descriptor, put back after each test. */
const originalVisibility = Object.getOwnPropertyDescriptor(document, 'visibilityState');

describe('useRealtimeMessages: re-read on a return to the front', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockStoreState.userId = USER_ID;
    mocks.getPartnerId.mockResolvedValue(PARTNER_ID);
    mocks.removeChannel.mockResolvedValue('ok');
    mocks.isDisconnecting.mockReturnValue(false);
    mocks.setAuth.mockResolvedValue(undefined);
  });

  afterEach(() => {
    if (originalVisibility) {
      Object.defineProperty(document, 'visibilityState', originalVisibility);
    } else {
      delete (document as { visibilityState?: unknown }).visibilityState;
    }
  });

  /** Mounts the feed and waits for its first clean join. */
  async function mountJoined(enabled = true) {
    const hook = renderHook(({ on }) => useRealtimeMessages({ enabled: on }), {
      initialProps: { on: enabled },
    });
    await waitFor(() => expect(hook.result.current.status).toBe('connected'));
    return hook;
  }

  it('re-reads the thread once when the page becomes visible', async () => {
    const hook = await mountJoined();
    // A clean first join is not a catch-up: nothing was missed yet.
    expect(mocks.refreshLocalCopy).not.toHaveBeenCalled();

    setVisibility('visible');

    expect(mocks.refreshLocalCopy).toHaveBeenCalledTimes(1);
    expect(mocks.refreshLocalCopy).toHaveBeenCalledWith('love-notes');

    hook.unmount();
  });

  it('reads nothing when the page goes to the background', async () => {
    const hook = await mountJoined();

    setVisibility('hidden');
    expect(mocks.refreshLocalCopy).not.toHaveBeenCalled();

    // The listener is live: the return that follows does read.
    setVisibility('visible');
    expect(mocks.refreshLocalCopy).toHaveBeenCalledTimes(1);

    hook.unmount();
  });

  it('reads nothing on a return while the feed is disabled', async () => {
    const hook = renderHook(() => useRealtimeMessages({ enabled: false }));
    expect(hook.result.current.status).toBe('idle');

    setVisibility('visible');

    expect(mocks.refreshLocalCopy).not.toHaveBeenCalled();
    hook.unmount();
  });

  it('stops re-reading once the feed is disabled', async () => {
    const hook = await mountJoined();

    hook.rerender({ on: false });
    expect(hook.result.current.status).toBe('idle');
    setVisibility('visible');

    expect(mocks.refreshLocalCopy).not.toHaveBeenCalled();
    hook.unmount();
  });

  it('reads nothing on a return while signed out', async () => {
    mockStoreState.userId = null;
    const hook = renderHook(() => useRealtimeMessages());
    expect(hook.result.current.status).toBe('idle');

    setVisibility('visible');

    expect(mocks.refreshLocalCopy).not.toHaveBeenCalled();
    hook.unmount();
  });

  it('stops re-reading after sign-out', async () => {
    const hook = await mountJoined();

    mockStoreState.userId = null;
    hook.rerender({ on: true });
    expect(hook.result.current.status).toBe('idle');
    setVisibility('visible');

    expect(mocks.refreshLocalCopy).not.toHaveBeenCalled();
    hook.unmount();
  });

  it('reads nothing on a return after unmount', async () => {
    const hook = await mountJoined();

    hook.unmount();
    setVisibility('visible');

    expect(mocks.refreshLocalCopy).not.toHaveBeenCalled();
  });
});
