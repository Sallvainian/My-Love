/**
 * A remembered message id that no longer belongs to the signed-in account must
 * not strand Home
 *
 * `messageHistory.shownMessages` is persisted (useAppStore `partialize`) and
 * `messages` is not, so the two can disagree across a reload. Account scoping
 * made that disagreement reachable: a custom row that used to be visible to
 * everyone is now visible only to its owner.
 *
 * The path that produces it is a no-session boot. `App.tsx` calls `clearAuth()`
 * the moment `getSession()` comes back empty, and `initializeApp` is gated on a
 * session, so the pool is still empty when the sign-out prune in `authSlice`
 * runs — its `strippedIds` set is built FROM that pool, so it strips nothing and
 * the previous account's id for today survives in the map. The next partner to
 * sign in on that device loads their own scoped pool, and the lookup misses.
 *
 * Asserting `currentMessage` is non-null is not enough on its own: it would also
 * pass if the rotation happened to return the stale id. Each test therefore
 * pins the resolved message to the pool actually in the store.
 *
 * The second describe is about the pool itself: a draft (a custom message with
 * `active: false`) is in the store's `messages` but is never the day's pick.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: { from: vi.fn(), auth: {}, channel: vi.fn(), removeChannel: vi.fn() },
  getPartnerId: vi.fn(),
}));

import { useAppStore } from '../../../src/stores/useAppStore';
import { getDailyMessage } from '../../../src/utils/messageRotation';

type Message = ReturnType<typeof useAppStore.getState>['messages'][number];

const message = (id: number, text: string, isCustom = false): Message =>
  ({
    id,
    text,
    category: 'sweet',
    isCustom,
    active: true,
    isFavorite: false,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
    tags: [],
  }) as unknown as Message;

// Pinned: `updateCurrentMessage` reads today's key from the clock at call
// time, so the key seeded below is today's whenever this runs. Only `Date` is
// faked.
const NOW = new Date(2026, 8, 22, 12);
const TODAY = '2026-09-22';

const seed = (messages: Message[], shownMessages: Map<string, number>) => {
  useAppStore.setState({
    messages,
    currentMessage: null,
    messageHistory: {
      ...useAppStore.getState().messageHistory,
      shownMessages,
      currentIndex: 0,
    },
  } as unknown as Parameters<typeof useAppStore.setState>[0]);
};

describe('updateCurrentMessage with a stale cached id', () => {
  beforeEach(() => {
    vi.setSystemTime(NOW);
    seed([], new Map());
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('recomputes when the cached id is absent from the signed-in pool', () => {
    // 9001 is the previous account's custom row: remembered for today, but not
    // in this account's pool.
    const pool = [message(1, 'INCOMING-ACCOUNT-A'), message(2, 'INCOMING-ACCOUNT-B')];
    seed(pool, new Map([[TODAY, 9001]]));

    useAppStore.getState().updateCurrentMessage();

    const { currentMessage, messageHistory } = useAppStore.getState();
    expect(currentMessage).toBeDefined();
    expect(pool.map((m) => m.id)).toContain(currentMessage?.id);
    // The corrected id is written back, so the next reload is a hit rather than
    // a second recompute.
    expect(messageHistory.shownMessages.get(TODAY)).toBe(currentMessage?.id);
    expect(messageHistory.shownMessages.get(TODAY)).not.toBe(9001);
  });

  it('still honours a cached id that IS in the pool', () => {
    // The cache has to keep working, or today's message changes on every reload.
    const pool = [message(1, 'ONE'), message(2, 'TWO'), message(3, 'THREE')];
    // Premise: the rotation alone would not pick 1 today (it picks 3 on the
    // pinned day), so only the cache can.
    expect(getDailyMessage(pool, NOW).id).not.toBe(1);
    seed(pool, new Map([[TODAY, 1]]));

    useAppStore.getState().updateCurrentMessage();

    const { currentMessage, messageHistory } = useAppStore.getState();
    expect(currentMessage?.id).toBe(1);
    expect(messageHistory.shownMessages.get(TODAY)).toBe(1);
  });
});

describe('updateCurrentMessage with a draft custom message', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('never picks the draft, on any of 30 days in a row', () => {
    // A draft is a custom message with `active: false`. It sits in the middle
    // of the pool, so leaving it out also moves the messages after it.
    const DRAFT_ID = 9002;
    const draft = { ...message(DRAFT_ID, 'DRAFT', true), active: false } as Message;
    const pool = [message(1, 'ONE'), message(2, 'TWO'), draft, message(3, 'THREE')];
    const withoutDraft = pool.filter((m) => m.id !== DRAFT_ID);
    const days = Array.from(
      { length: 30 },
      (_, i) => new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() + i, 12)
    );

    // Premise: the pick over the whole pool lands on the draft on some of
    // these days, so a pick that kept the draft in fails below.
    const draftDays = days.filter((day) => getDailyMessage(pool, day).id === DRAFT_ID);
    expect(draftDays.length).toBeGreaterThan(0);

    for (const day of days) {
      vi.setSystemTime(day);
      // Nothing remembered: each day's message comes from the pick alone.
      seed(pool, new Map());

      useAppStore.getState().updateCurrentMessage();

      const { currentMessage, messageHistory } = useAppStore.getState();
      const expected = getDailyMessage(withoutDraft, day);
      const on = `on ${day.toDateString()}`;
      expect(currentMessage?.id, on).not.toBe(DRAFT_ID);
      expect(currentMessage, on).toBe(expected);
      // The day's pick is the one id remembered, and it is not the draft's.
      const remembered = [...messageHistory.shownMessages.values()];
      expect(remembered, on).toEqual([expected.id]);
      expect(remembered, on).not.toContain(DRAFT_ID);
    }
  });
});
