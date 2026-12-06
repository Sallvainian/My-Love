/**
 * `showSavedDailyDay` and `showSavedStreak` on the composed `useAppStore`: the
 * saved day and streak laid on the store at start-up, with no server read, so a
 * reload onto Daily or Partner has no loading frame. Real fake-indexeddb; only
 * the Supabase client and the API module are mocked. The last block is the
 * iOS shell's pushed streak (story 16.5): there the shell is faked at
 * `@capacitor/core`, which every other test leaves reporting the website.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';

const fetchDailyDay = vi.fn();
const fetchCoupleStreak = vi.fn();

/** The shell, off unless a test turns it on: the website has no native platform. */
const shell = vi.hoisted(() => ({
  native: false,
  take: vi.fn((_options: { userId: string }): Promise<{ pushed?: unknown }> => Promise.resolve({})),
  clear: vi.fn(() => Promise.resolve()),
}));

// Only `PushedStreak` is faked: every other plugin stays unavailable, so no other native
// branch runs.
vi.mock('@capacitor/core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@capacitor/core')>();
  return {
    ...actual,
    Capacitor: {
      ...actual.Capacitor,
      isNativePlatform: () => shell.native,
      isPluginAvailable: (name: string) => shell.native && name === 'PushedStreak',
    },
    registerPlugin: (name: string) =>
      name === 'PushedStreak' ? shell : actual.registerPlugin(name),
  };
});

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: { from: vi.fn(), auth: {}, channel: vi.fn(), removeChannel: vi.fn() },
  getPartnerId: vi.fn(),
  lookupPartnerId: vi.fn(),
  isSeedFallbackName: () => false,
}));

vi.mock('../../../src/api/dailyQuestionApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/api/dailyQuestionApi')>()),
  fetchDailyDay: (...args: unknown[]) => fetchDailyDay(...args),
  fetchCoupleStreak: (...args: unknown[]) => fetchCoupleStreak(...args),
}));

// Call-through spies on the sign-out deletes and cancel, so afterEach can wait for them.
vi.mock('../../../src/services/localCopy', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/services/localCopy')>();
  return { ...actual, deleteAccountCopies: vi.fn(actual.deleteAccountCopies) };
});
vi.mock('../../../src/services/imageCache', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/services/imageCache')>();
  return { ...actual, deleteAccountImages: vi.fn(actual.deleteAccountImages) };
});
// A call-through spy on the saved-streak read, so a test can hold one open.
vi.mock('../../../src/services/dailyStreakCopy', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/services/dailyStreakCopy')>();
  return { ...actual, readSavedStreak: vi.fn(actual.readSavedStreak) };
});
vi.mock('../../../src/services/dateReminders', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/services/dateReminders')>();
  return { ...actual, cancelDateReminders: vi.fn(actual.cancelDateReminders) };
});

import { cancelDateReminders } from '../../../src/services/dateReminders';
import { DAILY_DAYS_COPY_KIND } from '../../../src/services/dailyDaysCopy';
import { DAILY_STREAK_COPY_KIND, readSavedStreak } from '../../../src/services/dailyStreakCopy';
import { DAILY_WRITE_DECLINED_KIND } from '../../../src/services/dailyWriteDeclined';
import { openMyLoveDB } from '../../../src/services/dbSchema';
import { deleteAccountImages } from '../../../src/services/imageCache';
import {
  deleteAccountCopies,
  readLocalCopy,
  writeLocalCopy,
} from '../../../src/services/localCopy';
import { moodService } from '../../../src/services/moodService';
import { enqueuePick, removeQueuedPick } from '../../../src/services/pickQueue';
import { isTodayUnanswered } from '../../../src/stores/dailyUnanswered';
import { dockDailyFlame } from '../../../src/stores/dockDailyFlame';
import { useAppStore } from '../../../src/stores/useAppStore';
import { accountDeletesSettled, deferred, setOnline } from './accountDataFixtures';
import {
  coupleStreak,
  dailySnapshot,
  FIXTURE_DAY,
  knownPartnerState,
  streakWeek,
  waitingSnapshot,
} from './dailyQuestionFixture';

const A = 'USER-A-ID';
const PARTNER_B = 'PARTNER-B';
const PARTNER_C = 'PARTNER-C';
const SAME_DAY = new Date(2026, 10, 5, 12);

function state() {
  return useAppStore.getState();
}

async function clearCopies(): Promise<void> {
  const db = await openMyLoveDB();
  try {
    await db.clear('local-copies');
  } finally {
    db.close();
  }
}

beforeEach(async () => {
  vi.clearAllMocks();
  fetchDailyDay.mockReset();
  fetchCoupleStreak.mockReset();
  shell.native = false;
  shell.take.mockReset().mockResolvedValue({});
  shell.clear.mockReset().mockResolvedValue(undefined);
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(moodService, 'deleteSyncedForUser');
  setOnline(true);
  // Only Date: Testing Library recognises Jest fake timers alone (AGENTS user-event note).
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(SAME_DAY);
  useAppStore.setState({ partner: null, partnerKnown: false });
  state().clearAuth();
  state().setAuthUser(A);
  // After the identity setup: clearAuth's copy deletion is fire-and-forget.
  await clearCopies();
});

afterEach(async () => {
  await accountDeletesSettled(
    vi.mocked(deleteAccountCopies),
    vi.mocked(deleteAccountImages),
    vi.mocked(moodService.deleteSyncedForUser),
    vi.mocked(cancelDateReminders)
  );
  useAppStore.setState({ partner: null, partnerKnown: false });
  shell.native = false;
  vi.unstubAllEnvs();
  vi.useRealTimers();
  vi.restoreAllMocks();
  await clearCopies();
});

describe('showSavedDailyDay', () => {
  const savedDay = (partner: string | null = null) => ({
    [dailySnapshot().day_id]: { ...waitingSnapshot('this'), partner_id: partner },
  });

  it('shows the saved day with no server read and leaves the loading flag alone', async () => {
    await writeLocalCopy(A, DAILY_DAYS_COPY_KIND, savedDay());

    await state().showSavedDailyDay();

    expect(state().dailyDay).toEqual({ status: 'ok', snapshot: waitingSnapshot('this') });
    expect(state().dailyDayLoading).toBe(false);
    expect(fetchDailyDay).not.toHaveBeenCalled();
  });

  it('shows the declined write days with the day', async () => {
    await writeLocalCopy(A, DAILY_DAYS_COPY_KIND, savedDay());
    await writeLocalCopy(A, DAILY_WRITE_DECLINED_KIND, ['2026-11-05']);

    await state().showSavedDailyDay();

    expect(state().dailyWriteDeclined).toEqual(['2026-11-05']);
  });

  it('shows nothing when no day is saved', async () => {
    await state().showSavedDailyDay();

    expect(state().dailyDay).toBeNull();
  });

  it("shows only the current partner's day", async () => {
    useAppStore.setState(knownPartnerState(PARTNER_B));
    await writeLocalCopy(A, DAILY_DAYS_COPY_KIND, savedDay('PARTNER-OLD'));

    await state().showSavedDailyDay();

    expect(state().dailyDay).toBeNull();
  });

  it('never lays the saved copy over a higher state of the same day', async () => {
    const answered = { status: 'ok' as const, snapshot: dailySnapshot({ state: 'both' }) };
    useAppStore.setState({ dailyDay: answered });
    await writeLocalCopy(A, DAILY_DAYS_COPY_KIND, savedDay());

    await state().showSavedDailyDay();

    expect(state().dailyDay).toEqual(answered);
  });

  it('writes nothing when the session ends mid-read', async () => {
    await writeLocalCopy(A, DAILY_DAYS_COPY_KIND, savedDay());

    const inFlight = state().showSavedDailyDay();
    // A same-account re-login: the version moves, the saved copy stays
    useAppStore.setState({ authSessionVersion: state().authSessionVersion + 1 });
    await inFlight;

    expect(state().dailyDay).toBeNull();
  });

  it('never lays the saved day over a shown day for another date', async () => {
    // A server answer ahead of the device's date, shown before the device reads end
    const ahead = {
      status: 'ok' as const,
      snapshot: dailySnapshot({
        day: '2026-11-06',
        day_id: '00000000-0000-4000-8000-0000000000d2',
      }),
    };
    useAppStore.setState({ dailyDay: ahead });
    await writeLocalCopy(A, DAILY_DAYS_COPY_KIND, savedDay());

    await state().showSavedDailyDay();

    expect(state().dailyDay).toEqual(ahead);
  });

  it('writes nothing when the partner changes mid-read', async () => {
    useAppStore.setState(knownPartnerState(PARTNER_B));
    await writeLocalCopy(A, DAILY_DAYS_COPY_KIND, savedDay(PARTNER_B));

    const inFlight = state().showSavedDailyDay();
    // A different partner after a known one: the old pair's day is not shown
    useAppStore.setState(knownPartnerState(PARTNER_C));
    await inFlight;

    expect(state().dailyDay).toBeNull();
  });

  it('does nothing when signed out', async () => {
    state().clearAuth();

    await state().showSavedDailyDay();

    expect(state().dailyDay).toBeNull();
  });

  it("lays a pick queued offline beside the saved day, so today's question is not waiting", async () => {
    useAppStore.setState(knownPartnerState(PARTNER_B));
    const notPicked = dailySnapshot();
    await writeLocalCopy(A, DAILY_DAYS_COPY_KIND, {
      [notPicked.day_id]: { ...notPicked, partner_id: PARTNER_B },
    });
    const pickedAt = new Date(2026, 10, 5, 9).toISOString();
    await enqueuePick({
      user_id: A,
      day_id: notPicked.day_id,
      choice: 'that',
      picked_at: pickedAt,
      time_zone: 'America/New_York',
      utc_offset_minutes: -300,
      failed: false,
      failure: null,
    });

    try {
      await state().showSavedDailyDay();

      expect(state().dailyDay).toEqual({ status: 'ok', snapshot: notPicked });
      expect(state().dailyQueuedPicks).toEqual([
        {
          day_id: notPicked.day_id,
          choice: 'that',
          picked_at: pickedAt,
          failed: false,
          failure: null,
        },
      ]);
      // Premise: without the queued pick, the saved day alone reads as waiting
      expect(isTodayUnanswered({ ...state(), dailyQueuedPicks: [] }, FIXTURE_DAY)).toBe(true);
      expect(isTodayUnanswered(state(), FIXTURE_DAY)).toBe(false);
      expect(fetchDailyDay).not.toHaveBeenCalled();
    } finally {
      // The pick queue is its own store, which clearCopies leaves alone
      await removeQueuedPick(A, notPicked.day_id);
    }
  });
});

describe('showSavedStreak', () => {
  const savedStreak = (partner: string | null = null) => ({
    ...coupleStreak({ held: 9 }),
    partner_id: partner,
  });

  it('shows the saved streak with no server read', async () => {
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, savedStreak());

    await state().showSavedStreak();

    expect(state().coupleStreak).toEqual({ status: 'ok', streak: coupleStreak({ held: 9 }) });
    expect(state().coupleStreakLoading).toBe(false);
    expect(fetchCoupleStreak).not.toHaveBeenCalled();
  });

  it('shows nothing when no streak is saved', async () => {
    await state().showSavedStreak();

    expect(state().coupleStreak).toBeNull();
  });

  it("shows only the current partner's streak", async () => {
    useAppStore.setState(knownPartnerState(PARTNER_B));
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, savedStreak('PARTNER-OLD'));

    await state().showSavedStreak();

    expect(state().coupleStreak).toBeNull();
  });

  it('never lays the saved copy over an answer already shown', async () => {
    const shown = { status: 'ok' as const, streak: coupleStreak({ held: 20 }) };
    useAppStore.setState({ coupleStreak: shown });
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, savedStreak());

    await state().showSavedStreak();

    expect(state().coupleStreak).toEqual(shown);
  });

  it('writes nothing when the session ends mid-read', async () => {
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, savedStreak());

    const inFlight = state().showSavedStreak();
    // A same-account re-login: the version moves, the saved copy stays
    useAppStore.setState({ authSessionVersion: state().authSessionVersion + 1 });
    await inFlight;

    expect(state().coupleStreak).toBeNull();
  });

  it('writes nothing when the partner changes mid-read', async () => {
    useAppStore.setState(knownPartnerState(PARTNER_B));
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, savedStreak(PARTNER_B));

    const inFlight = state().showSavedStreak();
    // A different partner after a known one: the old pair's streak is not shown
    useAppStore.setState(knownPartnerState(PARTNER_C));
    await inFlight;

    expect(state().coupleStreak).toBeNull();
  });

  it('does nothing when signed out', async () => {
    state().clearAuth();

    await state().showSavedStreak();

    expect(state().coupleStreak).toBeNull();
  });

  it("shows a saved orange today as done on the date it was saved on, with the dock's flame orange", async () => {
    // The fixture's streak is dated 2030-03-07
    vi.setSystemTime(new Date(2030, 2, 7, 12));
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, savedStreak());

    await state().showSavedStreak();

    expect(state().coupleStreak).toEqual({ status: 'ok', streak: coupleStreak({ held: 9 }) });
    expect(dockDailyFlame(state())).toBe('orange');
  });

  it("shows a saved orange today as not yet done the day after, with the dock's flame plain", async () => {
    vi.setSystemTime(new Date(2030, 2, 8, 12));
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, savedStreak());

    await state().showSavedStreak();

    const shown = state().coupleStreak;
    expect(shown).toMatchObject({ status: 'ok', streak: { today_state: 'grey', held: 9 } });
    expect(shown?.status === 'ok' && shown.streak.week.at(-1)).toEqual({
      day: '2030-03-08',
      state: 'open',
    });
    expect(dockDailyFlame(state())).toBeNull();
    expect(fetchCoupleStreak).not.toHaveBeenCalled();
  });

  it('shows a saved orange today as done at 21:00 on its date, when the UTC date is the day after', async () => {
    // The suite's zone is west of UTC (America/New_York, vitest.config.ts)
    const evening = new Date(2030, 2, 7, 21);
    expect(evening.toISOString().slice(0, 10), 'premise: the UTC date is the day after').toBe(
      '2030-03-08'
    );
    vi.setSystemTime(evening);
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, savedStreak());

    await state().showSavedStreak();

    expect(state().coupleStreak).toEqual({ status: 'ok', streak: coupleStreak({ held: 9 }) });
    expect(dockDailyFlame(state())).toBe('orange');
  });

  it('shows a saved orange today as not yet done at 00:30 the day after, when the UTC date is still its date', async () => {
    // East of UTC the device's date turns first. Node re-reads TZ when it is set; afterEach
    // puts the suite's zone back.
    vi.stubEnv('TZ', 'Asia/Tokyo');
    const afterMidnight = new Date(2030, 2, 8, 0, 30);
    expect(
      afterMidnight.toISOString().slice(0, 10),
      'premise: the UTC date is the day before'
    ).toBe('2030-03-07');
    vi.setSystemTime(afterMidnight);
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, savedStreak());

    await state().showSavedStreak();

    const shown = state().coupleStreak;
    expect(shown).toMatchObject({ status: 'ok', streak: { today_state: 'grey', held: 9 } });
    expect(shown?.status === 'ok' && shown.streak.week.at(-1)).toEqual({
      day: '2030-03-08',
      state: 'open',
    });
    expect(dockDailyFlame(state())).toBeNull();
    expect(fetchCoupleStreak).not.toHaveBeenCalled();
  });
});

describe('a streak pushed into the iOS shell', () => {
  /** The server's streak before the partner answered: today (2030-03-07) not done. */
  const notDone = coupleStreak({
    held: 4,
    done: 4,
    run: 0,
    today_state: 'grey',
    week: streakWeek(),
  });
  /** The streak the push carries: the same streak with today done. */
  const done = coupleStreak({ held: 5, done: 5, run: 1 });
  const pushedFor = (userId: string) => ({
    user_id: userId,
    partner_id: PARTNER_B,
    answer: { status: 'ok', streak: done },
  });
  const savedCopy = () => readLocalCopy<unknown>(A, DAILY_STREAK_COPY_KIND);

  beforeEach(() => {
    shell.native = true;
    // The date the fixtures' streaks are dated, so a saved orange is today's.
    vi.setSystemTime(new Date(2030, 2, 7, 12));
    useAppStore.setState({ ...knownPartnerState(PARTNER_B), coupleStreak: null });
  });

  it('shows a pushed orange streak over an empty store, with no server read', async () => {
    shell.take.mockResolvedValue({ pushed: pushedFor(A) });

    await state().showSavedStreak();

    expect(shell.take).toHaveBeenCalledTimes(1);
    expect(shell.take).toHaveBeenCalledWith({ userId: A });
    expect(state().coupleStreak).toEqual({ status: 'ok', streak: done });
    expect(dockDailyFlame(state())).toBe('orange');
    expect(await savedCopy()).toEqual({ ...done, partner_id: PARTNER_B });
    expect(fetchCoupleStreak).not.toHaveBeenCalled();
  });

  it('shows a pushed orange streak over a grey one already shown', async () => {
    useAppStore.setState({ coupleStreak: { status: 'ok', streak: notDone } });
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, { ...notDone, partner_id: PARTNER_B });
    expect(dockDailyFlame(state())).toBeNull();
    shell.take.mockResolvedValue({ pushed: pushedFor(A) });

    await state().showSavedStreak();

    expect(shell.take).toHaveBeenCalledWith({ userId: A });
    expect(state().coupleStreak).toEqual({ status: 'ok', streak: done });
    expect(dockDailyFlame(state())).toBe('orange');
  });

  it('shows a streak pushed the day before as not yet done, and saves it as pushed', async () => {
    // The push is dated 2030-03-07; the app is opened the next day.
    vi.setSystemTime(new Date(2030, 2, 8, 12));
    useAppStore.setState({ coupleStreak: { status: 'ok', streak: notDone } });
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, { ...notDone, partner_id: PARTNER_B });
    shell.take.mockResolvedValue({ pushed: pushedFor(A) });

    await state().showSavedStreak();

    expect(shell.take).toHaveBeenCalledWith({ userId: A });
    const shown = state().coupleStreak;
    // The pushed streak reached the store (its count), through the new-day rule
    expect(shown).toMatchObject({ status: 'ok', streak: { today_state: 'grey', held: 5 } });
    const week = shown?.status === 'ok' ? shown.streak.week : [];
    expect(week.at(-1)).toEqual({ day: '2030-03-08', state: 'open' });
    expect(week.find((entry) => entry.day === '2030-03-07')).toEqual({
      day: '2030-03-07',
      state: 'done',
    });
    expect(dockDailyFlame(state())).toBeNull();
    expect(await savedCopy()).toEqual({ ...done, partner_id: PARTNER_B });
  });

  it("leaves an empty store and the saved copy as they were for another account's push", async () => {
    shell.take.mockResolvedValue({ pushed: pushedFor('USER-OTHER') });

    await state().showSavedStreak();

    expect(shell.take).toHaveBeenCalledWith({ userId: A });
    expect(state().coupleStreak).toBeNull();
    expect(await savedCopy()).toBeNull();
  });

  it("leaves a grey streak already shown and its copy as they were for another account's push", async () => {
    const shown = { status: 'ok' as const, streak: notDone };
    useAppStore.setState({ coupleStreak: shown });
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, { ...notDone, partner_id: PARTNER_B });
    shell.take.mockResolvedValue({ pushed: pushedFor('USER-OTHER') });

    await state().showSavedStreak();

    expect(shell.take).toHaveBeenCalledWith({ userId: A });
    expect(state().coupleStreak).toEqual(shown);
    expect(dockDailyFlame(state())).toBeNull();
    expect(await savedCopy()).toEqual({ ...notDone, partner_id: PARTNER_B });
  });

  it("is replaced by the server's answer when that arrives", async () => {
    shell.take.mockResolvedValueOnce({ pushed: pushedFor(A) });
    const server = deferred<{ status: 'ok'; streak: typeof notDone }>();
    fetchCoupleStreak.mockReturnValue(server.promise);

    const read = state().loadCoupleStreak();
    // The pushed streak shows while the server's read has started and not answered.
    await vi.waitFor(() => expect(fetchCoupleStreak).toHaveBeenCalledTimes(1));
    expect(state().coupleStreak).toEqual({ status: 'ok', streak: done });
    expect(dockDailyFlame(state())).toBe('orange');

    server.settle({ status: 'ok', streak: notDone });
    await read;

    expect(state().coupleStreak).toEqual({ status: 'ok', streak: notDone });
    expect(dockDailyFlame(state())).toBeNull();
    expect(await savedCopy()).toEqual({ ...notDone, partner_id: PARTNER_B });
    expect(shell.take).toHaveBeenCalledTimes(1);
  });

  it('is taken once when start-up shows the saved streak and reads the server at the same time', async () => {
    const take = deferred<{ pushed?: unknown }>();
    shell.take.mockReturnValue(take.promise);
    const server = deferred<{ status: 'ok'; streak: typeof notDone }>();
    fetchCoupleStreak.mockReturnValue(server.promise);

    const shown = state().showSavedStreak();
    const read = state().loadCoupleStreak();
    await vi.waitFor(() => expect(shell.take).toHaveBeenCalledWith({ userId: A }));
    take.settle({ pushed: pushedFor(A) });
    await shown;
    await vi.waitFor(() => expect(fetchCoupleStreak).toHaveBeenCalledTimes(1));

    expect(shell.take).toHaveBeenCalledTimes(1);
    expect(state().coupleStreak).toEqual({ status: 'ok', streak: done });

    server.settle({ status: 'ok', streak: notDone });
    await read;
    expect(state().coupleStreak).toEqual({ status: 'ok', streak: notDone });
  });

  it.each([
    ['nothing', null],
    ['a grey streak', { status: 'ok' as const, streak: notDone }],
  ])(
    "leaves the server's answer shown when it lands while start-up's saved-streak read is open, over %s",
    async (_name, shownAtStart) => {
      useAppStore.setState({ coupleStreak: shownAtStart });
      // The server's answer, read after the push was sent: one more day done than it says.
      const newer = coupleStreak({ held: 6, done: 6, run: 2 });
      shell.take.mockResolvedValueOnce({ pushed: pushedFor(A) });
      fetchCoupleStreak.mockResolvedValue({ status: 'ok', streak: newer });
      // Start-up's read of the saved streak gets the pushed streak from storage and is then
      // held open, as a slow storage read would be.
      const actual = await vi.importActual<typeof import('../../../src/services/dailyStreakCopy')>(
        '../../../src/services/dailyStreakCopy'
      );
      const gotSaved = deferred<void>();
      const held = deferred<void>();
      vi.mocked(readSavedStreak).mockImplementationOnce(async (...args) => {
        const saved = await actual.readSavedStreak(...args);
        gotSaved.settle();
        await held.promise;
        return saved;
      });

      const startUp = state().showSavedStreak();
      await gotSaved.promise;
      expect(shell.take).toHaveBeenCalledTimes(1);
      expect(await savedCopy()).toEqual({ ...done, partner_id: PARTNER_B });
      expect(state().coupleStreak).toEqual(shownAtStart);

      // The refresher's read runs whole meanwhile: the server's answer is shown and saved.
      await state().loadCoupleStreak();
      expect(fetchCoupleStreak).toHaveBeenCalledTimes(1);
      expect(state().coupleStreak).toEqual({ status: 'ok', streak: newer });

      held.settle();
      await startUp;

      // Start-up's step finished with the pushed streak in hand and left the answer alone.
      expect(await vi.mocked(readSavedStreak).mock.results[0].value).toEqual(done);
      expect(state().coupleStreak).toEqual({ status: 'ok', streak: newer });
      expect(await savedCopy()).toEqual({ ...newer, partner_id: PARTNER_B });
    }
  );

  it("shows a streak pushed between start-up's take and the refresher's, over the older saved streak start-up laid meanwhile", async () => {
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, { ...notDone, partner_id: PARTNER_B });
    // Start-up's take finds nothing: the push is stored after it, before the refresher's take.
    shell.take.mockResolvedValueOnce({}).mockResolvedValueOnce({ pushed: pushedFor(A) });
    const server = deferred<{ status: 'ok'; streak: typeof done }>();
    fetchCoupleStreak.mockReturnValue(server.promise);
    const actual = await vi.importActual<typeof import('../../../src/services/dailyStreakCopy')>(
      '../../../src/services/dailyStreakCopy'
    );
    // Start-up's read of the saved streak gets the older copy and is then held open; the
    // refresher's is held before it reads, until start-up's step has ended.
    const startUpGotSaved = deferred<void>();
    const startUpHeld = deferred<void>();
    const refresherAtRead = deferred<void>();
    const refresherHeld = deferred<void>();
    vi.mocked(readSavedStreak)
      .mockImplementationOnce(async (...args) => {
        const saved = await actual.readSavedStreak(...args);
        startUpGotSaved.settle();
        await startUpHeld.promise;
        return saved;
      })
      .mockImplementationOnce(async (...args) => {
        refresherAtRead.settle();
        await refresherHeld.promise;
        return actual.readSavedStreak(...args);
      });

    const startUp = state().showSavedStreak();
    await startUpGotSaved.promise;
    expect(shell.take).toHaveBeenCalledTimes(1);
    expect(await savedCopy()).toEqual({ ...notDone, partner_id: PARTNER_B });

    // The refresher's step begins over nothing, takes the push and saves it.
    const read = state().loadCoupleStreak();
    await refresherAtRead.promise;
    expect(shell.take).toHaveBeenCalledTimes(2);
    expect(await savedCopy()).toEqual({ ...done, partner_id: PARTNER_B });
    expect(state().coupleStreak).toBeNull();

    // Start-up's step ends first and lays the copy it read before the push was saved.
    startUpHeld.settle();
    await startUp;
    expect(state().coupleStreak).toEqual({ status: 'ok', streak: notDone });
    expect(dockDailyFlame(state())).toBeNull();

    // The refresher's step ends with the pushed streak in hand. No server answer was shown
    // meanwhile, so it goes over the older saved one while the server's read is still open.
    refresherHeld.settle();
    await vi.waitFor(() => expect(fetchCoupleStreak).toHaveBeenCalledTimes(1));
    expect(await vi.mocked(readSavedStreak).mock.results[1].value).toEqual(done);
    expect(state().coupleStreak).toEqual({ status: 'ok', streak: done });
    expect(dockDailyFlame(state())).toBe('orange');

    server.settle({ status: 'ok', streak: done });
    await read;
    expect(state().coupleStreak).toEqual({ status: 'ok', streak: done });
    expect(await savedCopy()).toEqual({ ...done, partner_id: PARTNER_B });
  });

  it('calls nothing on the website', async () => {
    shell.native = false;
    shell.take.mockResolvedValue({ pushed: pushedFor(A) });
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, { ...notDone, partner_id: PARTNER_B });

    await state().showSavedStreak();

    expect(state().coupleStreak).toEqual({ status: 'ok', streak: notDone });
    expect(shell.take).not.toHaveBeenCalled();
  });
});
