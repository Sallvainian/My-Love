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
 * `active: false`) is in the store's `messages` but is never the day's pick,
 * remembered or not.
 *
 * The third is the message Home shows today being made a draft while the app is
 * open (DW-677): the edit form's switch, or a refresh that brings the switch-off
 * from another device. The server is faked; the bundled rows and the account's
 * message-data copy are real (fake-indexeddb). Its last test leaves the app open
 * past midnight first, so nothing is remembered for the day the switch is made on.
 * Two of its tests move the card back a day and switch off or delete the message
 * shown there (DW-765): the card stays on that day either way.
 * Its nested describe deletes the custom message remembered for yesterday, then
 * swipes the card back or forward to that day (DW-700), and checks that one made
 * a draft instead still shows there.
 */
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: { from: vi.fn(), auth: {}, channel: vi.fn(), removeChannel: vi.fn() },
  getPartnerId: vi.fn(),
}));

vi.mock('../../../src/services/customMessagesApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/services/customMessagesApi')>()),
  customMessagesApi: (await import('../helpers/fakeAccountDataApis')).fakeCustomMessagesApi,
}));

vi.mock('../../../src/services/messageFavoritesApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/services/messageFavoritesApi')>()),
  messageFavoritesApi: (await import('../helpers/fakeAccountDataApis')).fakeMessageFavoritesApi,
}));

import { writeMessageData } from '../../../src/services/customMessageService';
import { storageService } from '../../../src/services/storage';
import { useAppStore } from '../../../src/stores/useAppStore';
import { getDailyMessage } from '../../../src/utils/messageRotation';
import { fakeCustomMessagesApi } from '../helpers/fakeAccountDataApis';
import { aCustomMessage } from './loaderIdentityGuardsFixture';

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

  it('replaces a draft remembered for today with another message', () => {
    // The draft was today's pick while it was still active; switching it off
    // leaves it in `messages` and its id remembered for today.
    const DRAFT_ID = 9002;
    const draft = { ...message(DRAFT_ID, 'DRAFT', true), active: false } as Message;
    const pool = [message(1, 'ONE'), message(2, 'TWO'), draft, message(3, 'THREE')];
    const expected = getDailyMessage(
      pool.filter((m) => m.id !== DRAFT_ID),
      NOW
    );
    vi.setSystemTime(NOW);
    seed(pool, new Map([[TODAY, DRAFT_ID]]));

    useAppStore.getState().updateCurrentMessage();

    const { currentMessage, messageHistory } = useAppStore.getState();
    expect(currentMessage?.id).not.toBe(DRAFT_ID);
    expect(currentMessage).toBe(expected);
    // The new pick replaces the draft's id, so a reload shows the same message.
    expect(messageHistory.shownMessages.get(TODAY)).toBe(expected.id);
  });
});

describe("today's custom message made a draft while the app is open", () => {
  // Above every bundled id this file's database hands out.
  const MINE = 100_000;
  const SERVER_ID = 'srv-mine';
  const at = new Date('2026-01-01T00:00:00.000Z');
  let signIns = 0;
  let user = '';

  /** What Home must show once MINE is a draft: the pick over everything else. */
  const pickWithoutMine = () =>
    getDailyMessage(
      useAppStore.getState().messages.filter((m) => m.id !== MINE),
      NOW
    );

  beforeEach(async () => {
    vi.setSystemTime(NOW);
    // A fresh account each time: the copies share one database for the file.
    user = `user-${++signIns}`;
    useAppStore.setState({ userId: user });
    for (const text of [`BUNDLED-ONE-${user}`, `BUNDLED-TWO-${user}`]) {
      await storageService.addMessage({ text, category: 'reason', isCustom: false, createdAt: at });
    }
    await writeMessageData(user, {
      custom: [{ ...aCustomMessage(), id: MINE, text: 'MINE', userId: user, serverId: SERVER_ID }],
      bundledFavoriteIds: [],
      nextCustomId: MINE + 1,
    });
    // MINE is remembered as today's message, and it is active, so Home shows it.
    seed([], new Map([[TODAY, MINE]]));
    await useAppStore.getState().loadMessages();
    expect(useAppStore.getState().currentMessage?.id).toBe(MINE);
  });

  afterEach(() => {
    vi.useRealTimers();
    useAppStore.setState({ userId: null });
    seed([], new Map());
  });

  it('picks another message as soon as the edit form switches it off', async () => {
    await useAppStore.getState().updateCustomMessage({ id: MINE, active: false });

    const { messages, currentMessage, messageHistory } = useAppStore.getState();
    // The switch-off landed: MINE is still loaded, now as a draft.
    expect(messages.find((m) => m.id === MINE)).toMatchObject({ isCustom: true, active: false });
    const expected = pickWithoutMine();
    expect(currentMessage?.id).not.toBe(MINE);
    expect(currentMessage).toBe(expected);
    expect(messageHistory.shownMessages.get(TODAY)).toBe(expected.id);
  });

  it('picks another message when a refresh brings the switch-off from another device', async () => {
    fakeCustomMessagesApi.fetchCustomMessages.mockResolvedValueOnce([
      {
        serverId: SERVER_ID,
        text: 'MINE',
        category: 'custom',
        active: false,
        tags: [],
        isFavorite: false,
        createdAt: at,
        updatedAt: at,
      },
    ]);

    await useAppStore.getState().loadMessageDataFromServer();

    const { messages, currentMessage, messageHistory } = useAppStore.getState();
    // The server's row landed: MINE is still loaded, now as a draft.
    expect(messages.find((m) => m.id === MINE)).toMatchObject({ isCustom: true, active: false });
    const expected = pickWithoutMine();
    expect(currentMessage?.id).not.toBe(MINE);
    expect(currentMessage).toBe(expected);
    expect(messageHistory.shownMessages.get(TODAY)).toBe(expected.id);
  });

  it('picks another message when it is switched off after midnight with the app left open', async () => {
    // Nothing re-picks at midnight: Home still holds yesterday's MINE, at
    // today's position, and no id is remembered for the new date.
    const NEXT_DAY = new Date(2026, 8, 23, 12);
    const NEXT_DAY_KEY = '2026-09-23';
    vi.setSystemTime(NEXT_DAY);
    const before = useAppStore.getState();
    expect(before.currentMessage?.id).toBe(MINE);
    expect(before.messageHistory.currentIndex).toBe(0);
    expect(before.messageHistory.shownMessages.has(NEXT_DAY_KEY)).toBe(false);

    await useAppStore.getState().updateCustomMessage({ id: MINE, active: false });

    const { messages, currentMessage, messageHistory } = useAppStore.getState();
    // The switch-off landed: MINE is still loaded, now as a draft.
    expect(messages.find((m) => m.id === MINE)).toMatchObject({ isCustom: true, active: false });
    const expected = getDailyMessage(
      messages.filter((m) => m.id !== MINE),
      NEXT_DAY
    );
    expect(currentMessage?.id).not.toBe(MINE);
    expect(currentMessage).toBe(expected);
    // The pick is remembered for the new date, so a reload shows the same message.
    expect(messageHistory.shownMessages.get(NEXT_DAY_KEY)).toBe(expected.id);
  });

  it("keeps Home's card on an earlier day when the message shown for it is switched off", async () => {
    // Today has another, active message and MINE was yesterday's; the card is
    // moved back one day, so MINE is on screen away from today's position.
    const YESTERDAY = '2026-09-21';
    const loaded = useAppStore.getState().messages;
    const todays = loaded.find((m) => !m.isCustom)!;
    seed(
      loaded,
      new Map([
        [TODAY, todays.id],
        [YESTERDAY, MINE],
      ])
    );
    useAppStore.getState().updateCurrentMessage();
    expect(useAppStore.getState().currentMessage?.id).toBe(todays.id);
    useAppStore.getState().navigateToPreviousMessage();
    const before = useAppStore.getState();
    expect(before.messageHistory.currentIndex).toBe(1);
    expect(before.currentMessage?.id).toBe(MINE);

    await useAppStore.getState().updateCustomMessage({ id: MINE, active: false });

    const { messages, messageHistory } = useAppStore.getState();
    // The switch-off landed: MINE is still loaded, now as a draft.
    expect(messages.find((m) => m.id === MINE)).toMatchObject({ isCustom: true, active: false });
    // The card is not thrown back to today, and today's message is the same one.
    expect(messageHistory.currentIndex).toBe(1);
    expect(messageHistory.shownMessages.get(TODAY)).toBe(todays.id);
  });

  it("keeps Home's card on an earlier day when the message shown for it is deleted (DW-765)", async () => {
    // As above, but MINE is deleted rather than switched off: the card stays on
    // yesterday and shows the pick for that day over what is left.
    const YESTERDAY = '2026-09-21';
    const YESTERDAY_DATE = new Date(2026, 8, 21, 12);
    const loaded = useAppStore.getState().messages;
    const pool = loaded.filter((m) => m.id !== MINE);
    const expected = getDailyMessage(pool, YESTERDAY_DATE);
    // Today's message is not yesterday's pick, so the card showing it would fail.
    const todays = pool.find((m) => m.id !== expected.id)!;
    seed(
      loaded,
      new Map([
        [TODAY, todays.id],
        [YESTERDAY, MINE],
      ])
    );
    useAppStore.getState().updateCurrentMessage();
    expect(useAppStore.getState().currentMessage?.id).toBe(todays.id);
    useAppStore.getState().navigateToPreviousMessage();
    const before = useAppStore.getState();
    expect(before.messageHistory.currentIndex).toBe(1);
    expect(before.currentMessage?.id).toBe(MINE);

    await useAppStore.getState().deleteCustomMessage(MINE);

    const { messages, currentMessage, messageHistory } = useAppStore.getState();
    // The delete landed.
    expect(messages.some((m) => m.id === MINE)).toBe(false);
    // The card is not thrown back to today, and today's message is the same one.
    expect(messageHistory.currentIndex).toBe(1);
    expect(messageHistory.shownMessages.get(TODAY)).toBe(todays.id);
    // Yesterday shows its pick, remembered so a swipe back to it shows it again.
    expect(currentMessage?.id).toBe(expected.id);
    expect(messageHistory.shownMessages.get(YESTERDAY)).toBe(expected.id);
  });

  describe('swiping to a day whose remembered message was deleted (DW-700)', () => {
    // deleteCustomMessage leaves the deleted id remembered in shownMessages.
    const YESTERDAY = '2026-09-21';
    const DAY_BEFORE = '2026-09-20';
    // The date navigateToPreviousMessage and navigateToNextMessage pick for yesterday.
    const YESTERDAY_DATE = new Date(2026, 8, 21, 12);

    /** Yesterday's pick once MINE is gone, and a bundled message that is not it. */
    const picks = () => {
      const pool = useAppStore.getState().messages.filter((m) => m.id !== MINE);
      const expected = getDailyMessage(pool, YESTERDAY_DATE);
      const other = pool.find((m) => m.id !== expected.id)!;
      return { expected, other };
    };

    it('shows the day\'s pick when the card is swiped back to it', async () => {
      const { expected, other } = picks();
      seed(
        useAppStore.getState().messages,
        new Map([
          [TODAY, other.id],
          [YESTERDAY, MINE],
        ])
      );
      useAppStore.getState().updateCurrentMessage();
      expect(useAppStore.getState().currentMessage?.id).toBe(other.id);

      await useAppStore.getState().deleteCustomMessage(MINE);
      const before = useAppStore.getState();
      // The delete landed, Home still shows today's message, and MINE is still
      // remembered for yesterday.
      expect(before.messages.some((m) => m.id === MINE)).toBe(false);
      expect(before.messageHistory.currentIndex).toBe(0);
      expect(before.currentMessage?.id).toBe(other.id);
      expect(before.messageHistory.shownMessages.get(YESTERDAY)).toBe(MINE);

      useAppStore.getState().navigateToPreviousMessage();

      const { currentMessage, messageHistory } = useAppStore.getState();
      expect(messageHistory.currentIndex).toBe(1);
      // Not the message that was on screen before the swipe.
      expect(currentMessage?.id).not.toBe(other.id);
      expect(currentMessage?.id).toBe(expected.id);
      // The pick replaces MINE for yesterday, so going back there shows it again.
      expect(messageHistory.shownMessages.get(YESTERDAY)).toBe(expected.id);
    });

    it('shows the day\'s pick when the card is swiped forward to it', async () => {
      const { expected, other } = picks();
      seed(
        useAppStore.getState().messages,
        new Map([
          [TODAY, other.id],
          [YESTERDAY, MINE],
          [DAY_BEFORE, other.id],
        ])
      );
      useAppStore.getState().updateCurrentMessage();
      useAppStore.getState().navigateToPreviousMessage();
      expect(useAppStore.getState().currentMessage?.id).toBe(MINE);
      useAppStore.getState().navigateToPreviousMessage();
      expect(useAppStore.getState().messageHistory.currentIndex).toBe(2);
      expect(useAppStore.getState().currentMessage?.id).toBe(other.id);

      await useAppStore.getState().deleteCustomMessage(MINE);
      const before = useAppStore.getState();
      // The delete landed, the card is still two days back on the same message,
      // and MINE is still remembered for yesterday.
      expect(before.messages.some((m) => m.id === MINE)).toBe(false);
      expect(before.messageHistory.currentIndex).toBe(2);
      expect(before.currentMessage?.id).toBe(other.id);
      expect(before.messageHistory.shownMessages.get(YESTERDAY)).toBe(MINE);

      useAppStore.getState().navigateToNextMessage();

      const { currentMessage, messageHistory } = useAppStore.getState();
      expect(messageHistory.currentIndex).toBe(1);
      // Not the message that was on screen before the swipe.
      expect(currentMessage?.id).not.toBe(other.id);
      expect(currentMessage?.id).toBe(expected.id);
      expect(messageHistory.shownMessages.get(YESTERDAY)).toBe(expected.id);
    });

    it('keeps showing a message remembered for the day that is now a draft', async () => {
      // Only a deleted message is re-picked: one still loaded, even as a draft,
      // stays the message of the past day it was shown on.
      const { other } = picks();
      seed(
        useAppStore.getState().messages,
        new Map([
          [TODAY, other.id],
          [YESTERDAY, MINE],
          [DAY_BEFORE, other.id],
        ])
      );
      useAppStore.getState().updateCurrentMessage();

      await useAppStore.getState().updateCustomMessage({ id: MINE, active: false });
      const before = useAppStore.getState();
      // The switch-off landed while Home was on today's message.
      expect(before.messages.find((m) => m.id === MINE)).toMatchObject({ active: false });
      expect(before.messageHistory.currentIndex).toBe(0);
      expect(before.currentMessage?.id).toBe(other.id);

      useAppStore.getState().navigateToPreviousMessage();
      expect(useAppStore.getState().messageHistory.currentIndex).toBe(1);
      expect(useAppStore.getState().currentMessage?.id).toBe(MINE);

      useAppStore.getState().navigateToPreviousMessage();
      expect(useAppStore.getState().currentMessage?.id).toBe(other.id);

      useAppStore.getState().navigateToNextMessage();
      const { currentMessage, messageHistory } = useAppStore.getState();
      expect(messageHistory.currentIndex).toBe(1);
      expect(currentMessage?.id).toBe(MINE);
      expect(messageHistory.shownMessages.get(YESTERDAY)).toBe(MINE);
    });
  });
});
