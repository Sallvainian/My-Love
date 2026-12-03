/**
 * E2E: the streak's +1 waits for the server's answer about the day it is for.
 *
 * A streak can say today is done before this device holds the day's reveal: the
 * "You both answered" push carries the streak into the iOS shell (story 16.5)
 * but not the day, and a streak read can answer while the day's read fails.
 * Daily then still shows the saved day, with only the own pick in, so the +1
 * for today's done date waits: no +1 screen, no milestone screen and nothing
 * written to the `daily-celebrated` copy until the day on screen is that date
 * with both answers. It then plays, once. While it waits the page shows nothing
 * that says the partner has not answered, because the streak says they have:
 * the "Your half is in. The streak lights up when ... answers too." sentence and
 * the "Waiting on ..." card with its Nudge button, both on screen before the
 * partner answered, are gone, and the day card keeps "Your pick".
 *
 * Tests 1 and 2 start the same way, on this worker's own pooled pair, unstubbed:
 * both answered yesterday and the worker answered today (seeded), Daily is
 * opened once so the device holds today's day as `me`, the streak at 1 and
 * `daily-celebrated` at 1, and the partner's pick of today is then written on
 * the server alone, so no broadcast tells the page. From then on the server's
 * own streak says today is done, held 2.
 *
 * 1. The pushed streak, offline: the page runs as the shell
 *    (`helpers/fake-shell.ts`), the server's own answer waits in the plugin's
 *    store as the push would leave it, and Daily is opened with no connection.
 *    The orange chip shows 2 beside the saved day's "Your pick", with no +1 and
 *    the copy still at 1. Back online the day's reveal loads and the +1 plays; a reload
 *    does not replay it.
 * 2. No push: a reload whose read of the day is aborted while the streak read
 *    answers. The same wait; Retry loads the reveal and the +1 plays, once.
 * 3. Past midnight, the app left open: yesterday's day, only the own pick in, is
 *    still on screen (the page's clock starts five minutes before the midnight
 *    that starts the live day and is moved past it; every read of the day is
 *    aborted), and the 00:00:05 re-read of the streak answers that yesterday is
 *    done and today open, held 2. That streak does not say today is done, yet
 *    its +1 is for the day on screen, so it waits the same way; Retry loads
 *    today's question and the +1 plays beside it, once.
 *
 * In each test the wait is checked only after Daily has been left and opened
 * again: the "waits" attribute is set in the render that decides, so by itself
 * it does not show that a claim made instead had time to store or play. In
 * tests 1 and 2 every frame of that second opening is recorded
 * (`helpers/first-frames.ts`): Daily shows the saved day's "Your pick" from its
 * first frame, and on no frame the sentence or the waiting card. Test 3 runs
 * under an installed page clock, which fakes `requestAnimationFrame` and
 * `performance.now` too, so a recording there would hold that clock's ticks and
 * not frames the browser drew: its second opening is checked on the settled
 * screen, once the reads the opening starts have ended.
 *
 * A picture of each waiting screen and of the +1 that follows is saved under the
 * test's output folder, for the review to open. Nothing here links, unlinks or
 * resets an account. Routes are in place before the navigation they serve. The
 * file keeps trace and video off for the offline step.
 */
import type { Page, TestInfo } from '@playwright/test';
import {
  type CoupleStreak,
  CoupleStreakAnswerSchema,
  DailyDaySnapshotSchema,
} from '../../../src/api/validation/dailyQuestionSchemas';
import { test, expect } from '../../support/merged-fixtures';
import type { TypedSupabaseClient } from '../../support/factories';
import {
  clearPairDays,
  pairDaySql,
  readPairDayIdsByDate,
  readPairDayWriter,
  seedPairDays,
} from '../../support/factories/daily-question';
import { resolveWorkerPairIds, type WorkerPairIds } from '../../support/factories/events';
import { abortReads, readsPast } from '../../support/helpers/abort-reads';
import {
  clockBeforeMidnight,
  CROSSING_LEAD_MINUTES,
  isoDateDaysFromNow,
  pageDate,
  waitClearOfDailyTurns,
} from '../../support/helpers/events';
import {
  expectFakeShell,
  installFakeShell,
  storePushedStreak,
  waitingPushedStreak,
} from '../../support/helpers/fake-shell';
import {
  installFirstFrames,
  startFrames,
  stopRecording,
} from '../../support/helpers/first-frames';
import { savedDailyDays, savedLocalCopy, writeSavedCopy } from '../../support/helpers/local-copy';
import { runPsql } from '../../support/helpers/migration-replay';
import { navigateTo } from '../../support/helpers/navigation';
import { goOffline } from '../../support/helpers/offline';
import {
  countAtNextDocument,
  observeReadAfterNavigation,
} from '../../support/helpers/read-after-navigation';
import { COUPLE_STREAK_READ, DAILY_DAY_READ } from '../../support/helpers/reads';
import { recurseUntil } from '../../support/helpers/recurse';
import {
  CELEBRATED_KIND,
  dismissStreakUp,
  expectClaimed,
  expectClaimWaits,
  expectStreakUp,
  PHONE_VIEWPORT,
} from '../../support/helpers/streak-up';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

// Tracing corrupts when the context goes offline (see network-status.spec.ts);
// `use` cannot sit in a describe group, so the whole file runs without it.
test.use({ trace: 'off', video: 'off', viewport: PHONE_VIEWPORT });

/** What the frame recorder follows on Daily: the view, the day card's pick, and the two that go. */
const DAILY_VIEW = 'daily-question-view';
const WAITING_ON_PARTNER = ['daily-streak-waiting', 'daily-waiting'];
const WATCHED = [DAILY_VIEW, 'daily-my-pick', ...WAITING_ON_PARTNER];

/** The `daily-celebrated` copy as stored. */
interface SavedCelebrated {
  held: number;
  milestones: number;
  partner_id?: string;
}

interface Fixtures {
  supabaseAdmin: TypedSupabaseClient;
  supabaseAsUser: TypedSupabaseClient;
  interceptNetworkCall: (options: { method: string; url: string }) => Promise<{ status: number }>;
  cleanup: { defer: (name: string, run: () => Promise<unknown>) => void };
}

interface HalfDone {
  pair: WorkerPairIds;
  partnerName: string;
  /** The server's own streak now that the partner has answered: today done, held 2. */
  serverStreak: CoupleStreak;
  /** The `daily-celebrated` copy this device holds: held 1. */
  celebrated: SavedCelebrated;
}

/**
 * The partner answers the question of `day` second, at `at` (a SQL `timestamptz`
 * expression), on the server only: no broadcast reaches a page.
 */
async function partnerAnswers(pair: WorkerPairIds, day: string, at: string): Promise<void> {
  const pick = {
    userId: pair.partnerId,
    at,
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    // East-positive, as the app sends it.
    offsetMinutes: -new Date().getTimezoneOffset(),
    isSecond: true,
  };
  const written = await runPsql(`${pairDaySql(pair, day, [pick]).join('\n')}\n`);
  expect(written.code, written.stderr).toBe(0);
}

/** The display name of this worker's pool partner. */
async function partnerNameOf(
  supabaseAdmin: TypedSupabaseClient,
  pair: WorkerPairIds
): Promise<string> {
  const { data: partner, error: nameError } = await supabaseAdmin
    .from('users')
    .select('display_name')
    .eq('id', pair.partnerId)
    .single();
  expect(nameError).toBeNull();
  const partnerName = partner?.display_name?.trim() ?? '';
  expect(partnerName, "premise: this worker's pool partner has a name").toBeTruthy();
  return partnerName;
}

/** The server's own streak for the worker, as `get_couple_streak` answers it now. */
async function serverStreakNow(supabaseAsUser: TypedSupabaseClient): Promise<CoupleStreak> {
  const { data, error } = await supabaseAsUser.rpc('get_couple_streak');
  expect(error).toBeNull();
  const answer = CoupleStreakAnswerSchema.parse(data);
  if (answer.status !== 'ok') throw new Error('premise: the pool pair is linked');
  return answer.streak;
}

/**
 * Daily is open on today's day with only the worker's answer in, the streak at 1
 * and `daily-celebrated` seeded at 1; then the partner answers on the server
 * alone. With `shell` the page runs as the iOS shell with the fake plugin.
 */
async function openHalfDone(
  page: Page,
  { supabaseAdmin, supabaseAsUser, interceptNetworkCall, cleanup }: Fixtures,
  testInfo: TestInfo,
  { shell }: { shell: boolean }
): Promise<HalfDone> {
  await waitClearOfDailyTurns(testInfo);
  const today = isoDateDaysFromNow(0, new Date());
  const pair = await resolveWorkerPairIds(supabaseAdmin);
  await clearPairDays(supabaseAdmin, pair);
  cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
  await seedPairDays(supabaseAdmin, pair, [
    { daysAgo: 1, picks: 'both' },
    { daysAgo: 0, picks: 'user' },
  ]);
  const partnerName = await partnerNameOf(supabaseAdmin, pair);

  await dismissWelcomeSplash(page);
  await installFirstFrames(page, { watch: WATCHED });
  if (shell) await installFakeShell(page, { plugin: true });
  const dayRead = interceptNetworkCall({ method: 'POST', url: DAILY_DAY_READ });
  const streakRead = interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ });
  await page.goto('/daily');
  expect((await dayRead).status).toBe(200);
  expect((await streakRead).status).toBe(200);
  if (shell) await expectFakeShell(page);
  // The day's writer is asked to write tomorrow's question; "No thanks" ends that for the day.
  if ((await readPairDayWriter(supabaseAdmin, pair, today)) === pair.userId) {
    await page.getByTestId('daily-write-decline').click();
    await expect(page.getByTestId('daily-write-sheet')).toHaveCount(0);
  }

  // Before the partner answers the page says it is waiting on them
  await expect(page.getByTestId('daily-streak-waiting')).toBeVisible();
  await expect(page.getByTestId('daily-waiting')).toBeVisible();
  await expect(page.getByTestId('daily-streak-chip')).toHaveAttribute('data-state', 'grey');
  await expect(page.getByTestId('daily-streak-held')).toHaveText('1');
  const celebrated = await recurseUntil(
    () => savedLocalCopy<SavedCelebrated>(page, CELEBRATED_KIND),
    (saved) => {
      expect(saved).toEqual({ held: 1, milestones: 0, partner_id: pair.partnerId });
    }
  );
  await recurseUntil(
    () => savedDailyDays(page),
    (days) => {
      expect(days.filter((entry) => entry.day === today).map((entry) => entry.state)).toEqual([
        'me',
      ]);
    }
  );

  await partnerAnswers(pair, today, 'now()');
  const serverStreak = await serverStreakNow(supabaseAsUser);
  expect(serverStreak, 'premise: the server says today is done, held 2').toMatchObject({
    held: 2,
    run: 2,
    milestones: 0,
    today_state: 'orange',
  });
  expect(serverStreak.week.at(-1)).toEqual({ day: today, state: 'done' });

  return { pair, partnerName, serverStreak, celebrated: celebrated! };
}

/**
 * Daily shows the streak of held 2 (its chip `chip`: orange when it says today
 * is done) beside the saved day, its card on "Your pick" and no reveal, and says
 * its claim of that streak waits. Nothing on it says the partner has not
 * answered: no "Your half is in" sentence and no waiting card. Those two are
 * checked last, once the streak that marks the day done is on screen and the
 * claim is decided.
 */
async function expectWaitingScreen(page: Page, chip: 'orange' | 'grey'): Promise<void> {
  await expect(page.getByTestId('daily-streak-chip')).toHaveAttribute('data-state', chip);
  await expect(page.getByTestId('daily-streak-held')).toHaveText('2');
  await expect(page.getByTestId('daily-my-pick')).toBeVisible();
  await expect(page.getByTestId('daily-reveal')).toHaveCount(0);
  await expectClaimWaits(page, 2);
  await expect(page.getByTestId('daily-streak-waiting')).toHaveCount(0);
  await expect(page.getByTestId('daily-waiting')).toHaveCount(0);
}

/**
 * The +1 waits: Daily shows the waiting screen, and after Daily is left for Home
 * and opened again it shows it again, with no +1, no milestone screen and
 * `daily-celebrated` as it was.
 *
 * The second visit is the positive signal. The first visit's "waits" attribute
 * is set in the render that decides, before a claim made instead could have
 * written or shown anything. By the time a second mount has finished its own
 * reads and decided, a claim the first one made has stored its total: a claim
 * writes whether or not its view is still there. Daily is left and reopened
 * through the store's own navigation, not the dock: a +1 on screen covers the
 * dock, and the checks below must be reached to name what went wrong.
 *
 * On the real clock every frame of the second opening is checked. Under an
 * installed page clock (test 3) pass `clockedDayReads`, the route that aborts
 * the page's reads of the day: the settled screen is checked instead, once the
 * reads the opening starts have ended.
 */
async function expectPlusOneWaits(
  page: Page,
  celebrated: SavedCelebrated,
  {
    chip = 'orange',
    clockedDayReads,
  }: { chip?: 'orange' | 'grey'; clockedDayReads?: { count: () => number } } = {}
): Promise<void> {
  await expectWaitingScreen(page, chip);
  await page.evaluate(() => window.__APP_STORE__?.getState().setView('home'));
  await expect(page.getByTestId('daily-question-view')).toHaveCount(0);
  if (clockedDayReads) {
    // No frame is counted here. Playwright's clock fakes `requestAnimationFrame` and
    // `performance.now` with the timers, so the recorder's samples would be that clock's
    // ticks, not frames the browser painted (measured on the past-midnight test of
    // streak-new-day.spec.ts: whole milliseconds about 16 apart, and one 310,000 ms step at
    // the jump). What can be checked is the settled screen, after the signal that the reads
    // this opening starts have ended: its read of the day was sent and aborted (every
    // `loadDailyDay` call gets a read started after it), and the "waits" attribute is set
    // only once this mount's own read of the day has ended with no streak read in flight.
    const abortedBeforeOpening = clockedDayReads.count();
    await page.evaluate(() => window.__APP_STORE__?.getState().setView('daily'));
    await readsPast(clockedDayReads, abortedBeforeOpening);
    await expectClaimWaits(page, 2);
    await expectWaitingScreen(page, chip);
  } else {
    await startFrames(page);
    await page.evaluate(() => window.__APP_STORE__?.getState().setView('daily'));
    await expectWaitingScreen(page, chip);
    // The second opening has the streak and the day in memory: from its first frame Daily
    // shows the saved day's pick, and on no frame anything that says the partner has not
    // answered.
    const daily = (await stopRecording(page)).frames.filter((frame) =>
      frame.present.includes(DAILY_VIEW)
    );
    expect(daily.length, 'premise: frames of Daily were recorded').toBeGreaterThan(0);
    expect(daily[0].present, "Daily's first frame shows the saved day's pick").toContain(
      'daily-my-pick'
    );
    expect(
      daily.flatMap((frame) => frame.present.filter((id) => WAITING_ON_PARTNER.includes(id))),
      'no frame of Daily says the partner has not answered'
    ).toEqual([]);
  }
  await expect(page.getByTestId('daily-streak-up')).toHaveCount(0);
  await expect(page.getByTestId('daily-milestone')).toHaveCount(0);
  expect(await savedLocalCopy<SavedCelebrated>(page, CELEBRATED_KIND)).toEqual(celebrated);
  await expect(page.getByTestId('daily-question-view')).not.toHaveAttribute(
    'data-streak-claimed'
  );
}

/**
 * The day's reveal has loaded: the +1 plays over it, held 2, its button on the
 * reveal; closing it shows the reveal and the copy holds 2; a reload plays nothing.
 */
async function expectPlusOneOnce(
  page: Page,
  { partnerName, celebrated }: HalfDone,
  testInfo: TestInfo,
  shotName: string
): Promise<void> {
  await expectStreakUp(page, {
    held: 2,
    otherName: partnerName,
    button: `See ${partnerName}'s pick`,
  });
  await expect(page.getByTestId('daily-streak-up-message')).toHaveCSS('opacity', '1');
  await page.screenshot({ path: testInfo.outputPath(shotName) });
  await dismissStreakUp(page);
  await expect(page.getByTestId('daily-reveal')).toBeVisible();
  await expect(page.getByTestId('daily-streak-waiting')).toHaveCount(0);
  await recurseUntil(
    () => savedLocalCopy<SavedCelebrated>(page, CELEBRATED_KIND),
    (saved) => {
      expect(saved).toEqual({ ...celebrated, held: 2 });
    }
  );

  // The page being left can still start a read of the day (Daily re-reads it when its
  // Realtime channel joins), which the reload cuts off with no response: only the reloaded
  // document's own read is observed.
  const reread = observeReadAfterNavigation(page, { method: 'POST', url: DAILY_DAY_READ });
  await page.reload();
  expect((await reread).status).toBe(200);
  await expect(page.getByTestId('daily-reveal')).toBeVisible();
  await expectClaimed(page, 2);
  await expect(page.getByTestId('daily-streak-up')).toHaveCount(0);
}

test.describe("Daily: the streak's +1 waits for the day it is for", () => {
  test.describe.configure({ timeout: 120_000 });

  test('[P0] a pushed streak opened offline plays no +1 beside the saved "Your pick", then once when the reveal loads', async ({
    page,
    supabaseAdmin,
    supabaseAsUser,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    const fixtures = { supabaseAdmin, supabaseAsUser, interceptNetworkCall, cleanup };
    const start = await openHalfDone(page, fixtures, testInfo, { shell: true });
    const { pair, serverStreak, celebrated } = start;

    // The phone has no connection, and the push's streak waits in the shell's store. The store
    // is filled after the connection goes, so nothing but the push can show today as done.
    await navigateTo(page, 'home');
    await expect(page.getByTestId('daily-question-view')).toHaveCount(0);
    await goOffline(page, true);
    expect(await page.evaluate(() => navigator.onLine), 'premise: the page is offline').toBe(false);
    await storePushedStreak(page, {
      user_id: pair.userId,
      partner_id: pair.partnerId,
      answer: { status: 'ok', streak: serverStreak },
    });

    // Daily, opened offline: the pushed streak beside the saved day, and the +1 waits
    await navigateTo(page, 'daily');
    await expectPlusOneWaits(page, celebrated);
    expect(await waitingPushedStreak(page), 'the web code took the pushed streak').toBeNull();
    await page.screenshot({ path: testInfo.outputPath('pushed-offline-plus-one-waits.png') });

    // Back online the day's own read answers with the reveal
    const dayRead = interceptNetworkCall({ method: 'POST', url: DAILY_DAY_READ });
    await goOffline(page, false);
    expect((await dayRead).status).toBe(200);
    await expectPlusOneOnce(page, start, testInfo, 'pushed-reveal-loaded-plus-one.png');
  });

  test('[P0] a done streak beside a day whose read failed plays no +1, then once when Retry loads the reveal', async ({
    page,
    supabaseAdmin,
    supabaseAsUser,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    const fixtures = { supabaseAdmin, supabaseAsUser, interceptNetworkCall, cleanup };
    const start = await openHalfDone(page, fixtures, testInfo, { shell: false });

    // A reload: the streak read answers, the read of the day fails. The page being left can
    // still start a streak read (Daily re-reads it when its Realtime channel joins), which the
    // reload cuts off with no response: only the reloaded document's own read is observed.
    const aborted = await abortReads(page, DAILY_DAY_READ);
    const streakRead = observeReadAfterNavigation(page, {
      method: 'POST',
      url: COUPLE_STREAK_READ,
    });
    await page.reload();
    expect((await streakRead).status).toBe(200);
    await readsPast(aborted, 0);
    await expect(page.getByTestId('daily-error')).toBeVisible();
    await expectPlusOneWaits(page, start.celebrated);
    await page.screenshot({ path: testInfo.outputPath('day-read-failed-plus-one-waits.png') });

    // Retry: the day's read answers with the reveal
    await page.unroute(DAILY_DAY_READ);
    const dayRead = interceptNetworkCall({ method: 'POST', url: DAILY_DAY_READ });
    await page.getByTestId('daily-retry').click();
    expect((await dayRead).status).toBe(200);
    await expectPlusOneOnce(page, start, testInfo, 'day-read-retried-plus-one.png');
  });

  test('[P0] past midnight, a streak that marks yesterday done plays no +1 beside yesterday\'s saved "Your pick", then once beside today\'s question', async ({
    page,
    supabaseAdmin,
    supabaseAsUser,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    await waitClearOfDailyTurns(testInfo);
    const now = new Date();
    const today = isoDateDaysFromNow(0, now);
    const yesterday = isoDateDaysFromNow(-1, now);
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
    // Both answered the day before yesterday; yesterday only the worker has.
    await seedPairDays(supabaseAdmin, pair, [
      { daysAgo: 2, picks: 'both' },
      { daysAgo: 1, picks: 'user' },
    ]);
    const partnerName = await partnerNameOf(supabaseAdmin, pair);

    // Yesterday's day as the server answers it to the worker: only its own answer in
    const yesterdayId = (await readPairDayIdsByDate(supabaseAdmin, pair))[yesterday];
    const { data: dayRow, error: dayError } = await supabaseAsUser.rpc('get_daily_day_by_id', {
      day_id: yesterdayId,
    });
    expect(dayError).toBeNull();
    const halfDone = DailyDaySnapshotSchema.parse(dayRow);
    expect(halfDone, "premise: yesterday holds the worker's answer alone").toMatchObject({
      day: yesterday,
      state: 'me',
    });

    // The evening before: the page's clock is five minutes before the midnight that
    // starts the live day, so its date is yesterday, behind real time and never ahead
    // of it (a clock ahead makes supabase-js refresh the token).
    await page.clock.install({ time: clockBeforeMidnight(now) });
    // Moving the page's clock ahead leaves it minutes ahead of the browser's own animation
    // timeline, and the +1's motion, timed on both, would not start: with Reduce Motion the
    // +1 screen is drawn in its end state at once.
    await page.emulateMedia({ reducedMotion: 'reduce' });

    // The server answers the day for the live date, so yesterday's day is written as the
    // saved copy and every read of the day is aborted from here on. The streak is read.
    await dismissWelcomeSplash(page);
    const aborted = await abortReads(page, DAILY_DAY_READ);
    const firstStreak = interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ });
    await page.goto('/daily');
    expect((await firstStreak).status).toBe(200);
    await readsPast(aborted, 0);
    await expect(page.getByTestId('daily-error')).toBeVisible();
    await writeSavedCopy(page, 'daily-days', {
      [halfDone.day_id]: { ...halfDone, partner_id: pair.partnerId },
    });
    // The page being left is still starting reads: Daily re-reads the day and the streak
    // when its Realtime channel joins, a moment after the first load. A streak read started
    // here is cut off by the reload with no response, and a read of the day started here is
    // aborted and counted like any other. So only the reloaded document's own streak read is
    // observed, and its reads of the day are counted from the count at its load.
    const eveningStreak = observeReadAfterNavigation(page, {
      method: 'POST',
      url: COUPLE_STREAK_READ,
    });
    const abortedAtReload = countAtNextDocument(page, aborted);
    await page.reload();
    expect((await eveningStreak).status).toBe(200);
    await readsPast(aborted, await abortedAtReload);

    // Yesterday evening on the device: its day with the own half in, the streak at 1
    expect(await pageDate(page), "premise: the page's date is yesterday").toBe(yesterday);
    await expect(page.getByTestId('daily-streak-waiting')).toBeVisible();
    await expect(page.getByTestId('daily-waiting')).toBeVisible();
    await expect(page.getByTestId('daily-streak-held')).toHaveText('1');
    const celebrated = await recurseUntil(
      () => savedLocalCopy<SavedCelebrated>(page, CELEBRATED_KIND),
      (saved) => {
        expect(saved).toEqual({ held: 1, milestones: 0, partner_id: pair.partnerId });
      }
    );

    // The partner answers yesterday's question on the server alone: the server's streak
    // now says yesterday is done and today, the live date, is not.
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const yesterdayNoon = `((date '${yesterday}' + time '12:00') at time zone '${zone}')`;
    await partnerAnswers(pair, yesterday, yesterdayNoon);
    const serverStreak = await serverStreakNow(supabaseAsUser);
    expect(serverStreak, 'premise: held 2, and today is not done').toMatchObject({
      held: 2,
      run: 2,
      milestones: 0,
      today_state: 'grey',
    });
    expect(serverStreak.week.slice(-2)).toEqual([
      { day: yesterday, state: 'done' },
      { day: today, state: 'open' },
    ]);

    // The clock passes midnight with the app left open: the 00:00:05 re-read of the
    // streak answers, the day's is aborted, so yesterday's day stays on screen.
    const abortedBefore = aborted.count();
    const newDayStreak = interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ });
    // `fastForward` fires each due timer at most once: the 00:00:05 re-read.
    await page.clock.fastForward(CROSSING_LEAD_MINUTES * 60_000 + 10_000);
    expect((await newDayStreak).status).toBe(200);
    await readsPast(aborted, abortedBefore);
    expect(await pageDate(page), 'the page is on the live day').toBe(today);

    await expectPlusOneWaits(page, celebrated!, { chip: 'grey', clockedDayReads: aborted });
    await page.screenshot({ path: testInfo.outputPath('past-midnight-plus-one-waits.png') });

    // Retry: the day's read answers with today's day, which nobody has answered
    await page.unroute(DAILY_DAY_READ);
    const dayRead = interceptNetworkCall({ method: 'POST', url: DAILY_DAY_READ });
    await page.getByTestId('daily-retry').click();
    expect((await dayRead).status).toBe(200);
    await expectStreakUp(page, { held: 2, otherName: partnerName, button: 'Continue' });
    await expect(page.getByTestId('daily-streak-up-message')).toHaveCSS('opacity', '1');
    await page.screenshot({ path: testInfo.outputPath('past-midnight-today-loaded-plus-one.png') });
    await dismissStreakUp(page);
    await expect(page.getByTestId('daily-option-this')).toBeVisible();
    await expect(page.getByTestId('daily-streak-waiting')).toHaveCount(0);
    await recurseUntil(
      () => savedLocalCopy<SavedCelebrated>(page, CELEBRATED_KIND),
      (saved) => {
        expect(saved).toEqual({ ...celebrated, held: 2 });
      }
    );
    await expectClaimed(page, 2);
  });
});
