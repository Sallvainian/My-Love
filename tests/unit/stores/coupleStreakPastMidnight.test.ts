/**
 * A streak kept in memory past midnight (DW-643): `loadCoupleStreak` on the
 * composed `useAppStore` moves an `ok` streak already in the store to the
 * device's date the moment a read is asked for (`streakOnDay`), before any
 * await, so the dock fire, Daily and the Partner card leave yesterday's orange
 * whether or not the server then answers. The server's own answer is shown the
 * same way when it lands dated before the device's date, and saved as given.
 * Only the Supabase client and the API module are mocked; the `daily-streak`
 * copy is real fake-indexeddb.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';

const fetchCoupleStreak = vi.fn();

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: { from: vi.fn(), auth: {}, channel: vi.fn(), removeChannel: vi.fn() },
  getPartnerId: vi.fn(),
  lookupPartnerId: vi.fn(),
  isSeedFallbackName: () => false,
}));

vi.mock('../../../src/api/dailyQuestionApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/api/dailyQuestionApi')>()),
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
vi.mock('../../../src/services/dateReminders', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/services/dateReminders')>();
  return { ...actual, cancelDateReminders: vi.fn(actual.cancelDateReminders) };
});

import { AccountDataError } from '../../../src/services/accountDataError';
import { cancelDateReminders } from '../../../src/services/dateReminders';
import { DAILY_STREAK_COPY_KIND } from '../../../src/services/dailyStreakCopy';
import { deleteAccountImages } from '../../../src/services/imageCache';
import {
  deleteAccountCopies,
  readLocalCopy,
  writeLocalCopy,
} from '../../../src/services/localCopy';
import { moodService } from '../../../src/services/moodService';
import { dockDailyFlame } from '../../../src/stores/dockDailyFlame';
import { useAppStore } from '../../../src/stores/useAppStore';
import { accountDeletesSettled, deferred, setOnline } from './accountDataFixtures';
import { okStreak, streakOfDays } from './dailyQuestionFixture';
import { A, clearCopies, state } from './notificationsBellFixture';

/** The date the fixture's streaks are dated (Thursday), and the day after. */
const STREAK_DAY = '2030-03-07';
const NEXT_DAY = '2030-03-08';
/** Noon on each. */
const STREAK_NOON = new Date(2030, 2, 7, 12);
const NEXT_NOON = new Date(2030, 2, 8, 12);
const OFFLINE = 'You are offline. The streak needs a connection to load.';

type OkStreak = ReturnType<typeof okStreak>;

/**
 * The server's answer on `STREAK_DAY` once both answered it, the pair's fourth done date
 * in a row: orange, held 4.
 */
const doneOnStreakDay = (): OkStreak => okStreak(streakOfDays(['done', 'done', 'done', 'done']));

/** The server's answer on `STREAK_DAY` before both answered it: three done dates, grey. */
const openOnStreakDay = (): OkStreak => okStreak(streakOfDays(['done', 'done', 'done', 'open']));

/** The streak the store shows: fails the test when it holds no `ok` answer. */
function shownStreak() {
  const shown = state().coupleStreak;
  if (shown?.status !== 'ok') throw new Error('The store holds no ok streak');
  return shown.streak;
}

const offlineRefusal = () => new AccountDataError('offline', OFFLINE);

beforeEach(async () => {
  vi.clearAllMocks();
  fetchCoupleStreak.mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(moodService, 'deleteSyncedForUser');
  setOnline(true);
  // Only Date is faked: the store's reads stay on the real timers.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(STREAK_NOON);
  state().clearAuth();
  state().setAuthUser(A);
  // After the identity setup: clearAuth's copy deletion is fire-and-forget.
  await clearCopies();
});

afterEach(async () => {
  // Lets the sign-out deletes a test started finish before the file can end.
  await accountDeletesSettled(
    vi.mocked(deleteAccountCopies),
    vi.mocked(deleteAccountImages),
    vi.mocked(moodService.deleteSyncedForUser),
    vi.mocked(cancelDateReminders)
  );
  vi.unstubAllEnvs();
  vi.useRealTimers();
  vi.restoreAllMocks();
  await clearCopies();
});

describe('loadCoupleStreak with a streak in memory dated before the device date', () => {
  it("turns yesterday's orange streak grey as soon as a read is asked for, and the server's answer replaces it", async () => {
    useAppStore.setState({ coupleStreak: doneOnStreakDay() });
    expect(dockDailyFlame(state()), 'premise: the dock fire is orange').toBe('orange');
    vi.setSystemTime(NEXT_NOON);
    const server = deferred<OkStreak>();
    fetchCoupleStreak.mockReturnValue(server.promise);

    const read = state().loadCoupleStreak();

    // At once: nothing has been awaited
    expect(shownStreak()).toMatchObject({ today_state: 'grey', held: 4 });
    expect(shownStreak().week.at(-1)).toEqual({ day: NEXT_DAY, state: 'open' });
    expect(shownStreak().week.at(-2)).toEqual({ day: STREAK_DAY, state: 'done' });
    expect(shownStreak().calendar_week?.find((entry) => entry.day === NEXT_DAY)).toEqual({
      day: NEXT_DAY,
      state: 'open',
    });
    expect(dockDailyFlame(state())).toBeNull();

    // Both answered on the new date too
    const answer = okStreak(
      streakOfDays(['done', 'done', 'done', 'done', 'done'], { today: NEXT_DAY })
    );
    server.settle(answer);
    await read;

    expect(state().coupleStreak).toEqual(answer);
    expect(dockDailyFlame(state())).toBe('orange');
  });

  it('keeps it grey when the read fails, and leaves the saved copy as the server gave it', async () => {
    const stored = { ...doneOnStreakDay().streak, partner_id: null };
    await writeLocalCopy(A, DAILY_STREAK_COPY_KIND, stored);
    useAppStore.setState({ coupleStreak: doneOnStreakDay() });
    vi.setSystemTime(NEXT_NOON);
    fetchCoupleStreak.mockRejectedValue(offlineRefusal());

    await state().loadCoupleStreak();

    // The read ran and failed
    expect(fetchCoupleStreak).toHaveBeenCalledTimes(1);
    expect(state().coupleStreakError).toBe(OFFLINE);
    expect(state().coupleStreakLoading).toBe(false);
    expect(shownStreak()).toMatchObject({ today_state: 'grey', held: 4 });
    expect(shownStreak().week.at(-1)).toEqual({ day: NEXT_DAY, state: 'open' });
    expect(dockDailyFlame(state())).toBeNull();
    expect(await readLocalCopy(A, DAILY_STREAK_COPY_KIND)).toEqual(stored);
  });

  it("moves yesterday's grey streak to the device's date too, still grey", async () => {
    useAppStore.setState({ coupleStreak: openOnStreakDay() });
    vi.setSystemTime(NEXT_NOON);
    fetchCoupleStreak.mockRejectedValue(offlineRefusal());

    await state().loadCoupleStreak();

    expect(fetchCoupleStreak).toHaveBeenCalledTimes(1);
    expect(shownStreak()).toMatchObject({ today_state: 'grey', held: 3 });
    expect(shownStreak().week.slice(-3)).toEqual([
      { day: '2030-03-06', state: 'done' },
      { day: STREAK_DAY, state: 'open' },
      { day: NEXT_DAY, state: 'open' },
    ]);
  });

  it('moves it at once for a call that arrives while an earlier read is still running', async () => {
    useAppStore.setState({ coupleStreak: doneOnStreakDay() });
    // A read asked for just before midnight, not yet answered
    const running = deferred<OkStreak>();
    fetchCoupleStreak.mockReturnValueOnce(running.promise);
    const first = state().loadCoupleStreak();
    await vi.waitFor(() => expect(fetchCoupleStreak).toHaveBeenCalledTimes(1));
    expect(dockDailyFlame(state()), 'premise: still orange on its own date').toBe('orange');

    // Past midnight the page comes back to the front: its read waits behind the running one
    vi.setSystemTime(NEXT_NOON);
    fetchCoupleStreak.mockRejectedValue(offlineRefusal());
    const second = state().loadCoupleStreak();

    expect(fetchCoupleStreak).toHaveBeenCalledTimes(1);
    expect(shownStreak()).toMatchObject({ today_state: 'grey', held: 4 });
    expect(dockDailyFlame(state())).toBeNull();

    running.fail(offlineRefusal());
    await Promise.all([first, second]);
    expect(fetchCoupleStreak).toHaveBeenCalledTimes(2);
    expect(shownStreak()).toMatchObject({ today_state: 'grey', held: 4 });
  });

  it("leaves a streak dated the device's date alone: the same object, through a failed read", async () => {
    const todays = doneOnStreakDay();
    useAppStore.setState({ coupleStreak: todays });
    fetchCoupleStreak.mockRejectedValue(offlineRefusal());

    const read = state().loadCoupleStreak();

    // The read has started
    expect(state().coupleStreakLoading).toBe(true);
    expect(state().coupleStreak).toBe(todays);

    await read;
    expect(fetchCoupleStreak).toHaveBeenCalledTimes(1);
    expect(state().coupleStreakError).toBe(OFFLINE);
    expect(state().coupleStreak).toBe(todays);
    expect(dockDailyFlame(state())).toBe('orange');
  });

  it('leaves an orange streak alone at 21:00 on its date, when the UTC date is the day after', async () => {
    // The suite's zone is west of UTC (America/New_York, vitest.config.ts)
    const evening = new Date(2030, 2, 7, 21);
    expect(evening.toISOString().slice(0, 10), 'premise: the UTC date is the day after').toBe(
      NEXT_DAY
    );
    vi.setSystemTime(evening);
    const todays = doneOnStreakDay();
    useAppStore.setState({ coupleStreak: todays });
    fetchCoupleStreak.mockRejectedValue(offlineRefusal());

    await state().loadCoupleStreak();

    expect(fetchCoupleStreak).toHaveBeenCalledTimes(1);
    expect(state().coupleStreak).toBe(todays);
    expect(dockDailyFlame(state())).toBe('orange');
  });

  it('turns an orange streak grey at 00:30 the day after, when the UTC date is still its date', async () => {
    // East of UTC the device's date turns first. Node re-reads TZ when it is set; afterEach
    // puts the suite's zone back.
    vi.stubEnv('TZ', 'Asia/Tokyo');
    const afterMidnight = new Date(2030, 2, 8, 0, 30);
    expect(
      afterMidnight.toISOString().slice(0, 10),
      'premise: the UTC date is the day before'
    ).toBe(STREAK_DAY);
    vi.setSystemTime(afterMidnight);
    useAppStore.setState({ coupleStreak: doneOnStreakDay() });
    fetchCoupleStreak.mockRejectedValue(offlineRefusal());

    await state().loadCoupleStreak();

    expect(fetchCoupleStreak).toHaveBeenCalledTimes(1);
    expect(shownStreak()).toMatchObject({ today_state: 'grey', held: 4 });
    expect(shownStreak().week.at(-1)).toEqual({ day: NEXT_DAY, state: 'open' });
    expect(dockDailyFlame(state())).toBeNull();
  });
});

describe("loadCoupleStreak with the server's answer dated before the device date", () => {
  it("shows an answer worked out for yesterday on the device's date, and saves it as given", async () => {
    // Before midnight only one of them has answered; a read is asked for and not yet answered
    useAppStore.setState({ coupleStreak: openOnStreakDay() });
    const running = deferred<OkStreak>();
    fetchCoupleStreak.mockReturnValueOnce(running.promise);
    const first = state().loadCoupleStreak();
    await vi.waitFor(() => expect(fetchCoupleStreak).toHaveBeenCalledTimes(1));

    // Past midnight the page comes back to the front: its read waits behind the running one
    vi.setSystemTime(NEXT_NOON);
    fetchCoupleStreak.mockRejectedValue(offlineRefusal());
    const second = state().loadCoupleStreak();
    expect(shownStreak().week.at(-1), "premise: what is shown is on the device's date").toEqual({
      day: NEXT_DAY,
      state: 'open',
    });

    // The running read lands with what the server worked out before midnight: both had answered
    const answer = doneOnStreakDay();
    running.settle(answer);
    await Promise.all([first, second]);

    // The follow-up read ran and failed, so the first read's answer is what stays on screen
    expect(fetchCoupleStreak).toHaveBeenCalledTimes(2);
    expect(state().coupleStreakError).toBe(OFFLINE);
    expect(state().coupleStreakLoading).toBe(false);
    expect(shownStreak()).toMatchObject({
      today_state: 'grey',
      held: 4,
      run: 4,
      milestones: 0,
      same: 4,
      done: 4,
      missed: 0,
    });
    expect(shownStreak().week.slice(-2)).toEqual([
      { day: STREAK_DAY, state: 'done' },
      { day: NEXT_DAY, state: 'open' },
    ]);
    expect(dockDailyFlame(state())).toBeNull();
    // The copy holds the answer as the server gave it: dated yesterday, today done
    expect(await readLocalCopy(A, DAILY_STREAK_COPY_KIND)).toEqual({
      ...answer.streak,
      partner_id: null,
    });
  });

  it("stores an answer dated the device's date as the very object the API returned", async () => {
    const answer = doneOnStreakDay();
    fetchCoupleStreak.mockResolvedValue(answer);

    await state().loadCoupleStreak();

    expect(fetchCoupleStreak).toHaveBeenCalledTimes(1);
    expect(state().coupleStreakError).toBeNull();
    expect(state().coupleStreak).toBe(answer);
    expect(shownStreak()).toBe(answer.streak);
    expect(dockDailyFlame(state())).toBe('orange');
  });
});
