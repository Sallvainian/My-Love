/**
 * E2E: a streak dated before the device's date is shown as it stands on the
 * device's date (story 16.4, widened for DW-643, DW-644 and a grey or blue
 * streak).
 *
 * The device holds the streak as the server answered it on an earlier date.
 * Opened later, the app shows it with the device's date as today: an orange
 * today not yet done (a plain dock fire, a grey chip on Daily, a grey card on
 * the Partner page), the week row the device's week with today's slot the grey
 * outline, the saved done date a plain done flame under its own letter, until
 * the server answers, and for good offline.
 *
 * The new day is built without moving any clock (but for test 7): the worker
 * pair's earlier date is seeded as answered by both, the app loads once so the
 * copy holds the server's own counts, and the copy is then rewritten as that
 * date's answer (its week ending on it). The rewrite is made on a page whose
 * streak reads are already held or aborted, after a reload, so no read of the
 * first load can save over it.
 *
 * 1. Online, the answer delayed: every frame of the reload, of the tap on Daily
 *    and of the tap on Partner shows today as not yet done. Three pictures are
 *    saved under the test's output folder, for the review to open.
 * 2. The server wins: once the held read is let through, the dock, the Partner
 *    card and Daily show the server's answer.
 * 3. Offline: the same not-yet-done streak on every frame of the reload and of
 *    both taps, with no answer at all.
 * 4. A streak saved today with today orange is unchanged: orange on every frame.
 * 5. A streak saved in an earlier week (dated the last Saturday before today, so
 *    it runs on any weekday): every frame is not yet done, and both rows show
 *    this week with today marked and no done flame under any letter. Two
 *    pictures are saved, for the review to open.
 * 6. A grey streak saved yesterday (the day before it done, yesterday not yet):
 *    on every frame both rows mark the device's date as today, and yesterday's
 *    slot is a plain flame. Two pictures are saved.
 * 7. Left open past midnight: the page's clock starts five minutes before the
 *    midnight that starts the live day (the previous calendar day, behind real
 *    time and never ahead), with yesterday's orange streak on screen. Once the
 *    clock passes 00:00:05 and the streak's re-read fails, the dock fire, Daily
 *    and the Partner card leave orange with no reload. Three pictures are saved.
 *    This test checks the settled screen after each failed read, not every
 *    frame: an installed page clock replaces `requestAnimationFrame` and
 *    `performance.now`, so the frame recorder would sample the fake clock's
 *    ticks, not frames the browser painted.
 *
 * Every test runs on this worker's own pooled pair, unstubbed: the pair's days
 * are cleared and seeded with `seedPairDays` and cleared again at teardown.
 * Nothing here links, unlinks or resets an account. Holds, aborted routes and
 * the frame recorder are in place before the navigation they observe. The file
 * keeps trace and video off for the offline step.
 */
import type { Page, TestInfo } from '@playwright/test';
import type { CoupleStreak } from '../../../src/api/validation/dailyQuestionSchemas';
import { test, expect } from '../../support/merged-fixtures';
import {
  calendarWeekFrom,
  sevenDatesEnding,
  sundayOf,
} from '../../support/factories/calendar-week';
import { clearPairDays, seedPairDays } from '../../support/factories/daily-question';
import { resolveWorkerPairIds } from '../../support/factories/events';
import { abortReads, holdReads, readsPast } from '../../support/helpers/abort-reads';
import {
  clockBeforeMidnight,
  CROSSING_LEAD_MINUTES,
  isoDateDaysFromNow,
  pageDate,
  waitClearOfDailyTurns,
} from '../../support/helpers/events';
import {
  firstCountedFrame,
  installFirstFrames,
  letFramesPass,
  startFrames,
  startFramesOnNextLoad,
  stopRecording,
  type Recording,
} from '../../support/helpers/first-frames';
import { savedLocalCopy, writeSavedCopy } from '../../support/helpers/local-copy';
import { dockShown, navigateTo } from '../../support/helpers/navigation';
import { goOffline, startUpCodeLoaded } from '../../support/helpers/offline';
import { COUPLE_STREAK_READ } from '../../support/helpers/reads';
import { recurseUntil } from '../../support/helpers/recurse';
import { PHONE_VIEWPORT } from '../../support/helpers/streak-up';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

// Tracing corrupts when the context goes offline (see network-status.spec.ts);
// `use` cannot sit in a describe group, so the whole file runs without it.
test.use({ trace: 'off', video: 'off', viewport: PHONE_VIEWPORT });

/** The `daily-streak` copy: the server's streak and the partner it was read with. */
type SavedStreak = CoupleStreak & { partner_id?: string | null };

type Screen = 'daily' | 'partner';

/** The positive signal before an absence check: a streak is in the store. */
async function streakShown(page: Page): Promise<void> {
  await recurseUntil(
    async () =>
      page.evaluate(() => window.__APP_STORE__?.getState().coupleStreak?.status ?? null),
    (status) => {
      expect(status).toBe('ok');
    }
  );
}

/** The streak read in flight has ended: the positive signal that a held or aborted read settled. */
async function streakReadEnded(page: Page): Promise<void> {
  await recurseUntil(
    async () => page.evaluate(() => window.__APP_STORE__?.getState().coupleStreakLoading ?? null),
    (loading) => {
      expect(loading).toBe(false);
    }
  );
}

/** Every counted frame of `recording` that breaks `fault`'s rule, as "frame N (ms): what". */
function frameFaults(
  recording: Recording,
  reload: boolean,
  fault: (frame: Recording['frames'][number]) => string | null
): string[] {
  const first = firstCountedFrame(recording, reload);
  const faults: string[] = [];
  recording.frames.forEach((frame, index) => {
    if (index < first) return;
    const found = fault(frame);
    if (found) {
      faults.push(`frame ${index} (${Math.round(frame.t - recording.frames[0].t)} ms): ${found}`);
    }
  });
  return faults;
}

/**
 * From the first counted frame on, today is not yet done: the dock fire is
 * plain, Daily's chip and the Partner card are grey wherever they are drawn, and
 * no week row draws today's flame as done.
 */
function expectNotYetDone(recording: Recording, reload: boolean): void {
  const faults = frameFaults(recording, reload, (frame) => {
    if (frame.dockFlame !== null) return `the dock fire is ${frame.dockFlame}`;
    if (frame.streakChip !== null && frame.streakChip !== 'grey') {
      return `Daily's chip is ${frame.streakChip}`;
    }
    if (frame.streakCard !== null && frame.streakCard !== 'grey') {
      return `the Partner card is ${frame.streakCard}`;
    }
    if (frame.todayFlames.includes('done')) return "a week row draws today's flame as done";
    return null;
  });
  expect(faults, 'every frame shows today as not yet done').toEqual([]);
}

/**
 * From the first counted frame on, today is done: the dock fire is orange,
 * Daily's chip and the Partner card are orange wherever they are drawn, and
 * every week row draws today's flame as done.
 */
function expectDoneToday(recording: Recording, reload: boolean): void {
  const faults = frameFaults(recording, reload, (frame) => {
    if (frame.dockFlame !== 'orange') return `the dock fire is ${frame.dockFlame ?? 'plain'}`;
    if (frame.streakChip !== null && frame.streakChip !== 'orange') {
      return `Daily's chip is ${frame.streakChip}`;
    }
    if (frame.streakCard !== null && frame.streakCard !== 'orange') {
      return `the Partner card is ${frame.streakCard}`;
    }
    const notDone = frame.todayFlames.filter((state) => state !== 'done');
    if (notDone.length > 0) return `a week row draws today's flame as ${notDone.join(', ')}`;
    return null;
  });
  expect(faults, 'every frame shows today as done').toEqual([]);
}

/**
 * The row the device's week shows on `today` for a streak whose one done date is
 * `doneDay`, as the frame recorder writes a row (`Frame.weekRows`): Sunday
 * first, `done` on the done date when it is in this week, `open` on the other
 * dates up to today, `upcoming` after it, and `*` on today's slot.
 */
function deviceWeekRow(today: string, doneDay: string): string[] {
  return calendarWeekFrom(sundayOf(today), today, (day) =>
    day === doneDay ? ('done' as const) : undefined
  ).map(({ day, state }) => (day === today ? `${state}*` : state));
}

/**
 * From the first counted frame on, every streak week row drawn is `row`, and
 * at least one frame draws one.
 */
function expectDeviceWeekRows(recording: Recording, reload: boolean, row: string[]): void {
  const faults = frameFaults(recording, reload, (frame) => {
    const wrong = frame.weekRows.find((shown) => shown.join(' ') !== row.join(' '));
    return wrong ? `a week row shows ${wrong.join(' ')}` : null;
  });
  expect(faults, `every week row drawn shows ${row.join(' ')}`).toEqual([]);
  expect(
    recording.frames.some((frame) => frame.weekRows.length > 0),
    'a frame holds a week row'
  ).toBe(true);
}

test.describe('The saved streak on a new day', () => {
  test.describe.configure({ timeout: 120_000 });

  test.beforeEach(async ({ page }) => {
    await dismissWelcomeSplash(page);
    await installFirstFrames(page);
  });

  /** A streak the device saved on a date before its own, as the server answered it then. */
  interface SavedOn {
    /** The saved date, `YYYY-MM-DD` */
    day: string;
    /** How many days before the device's date it is */
    daysAgo: number;
    /** The pair's one done date: the saved date when its today was done, else the day before it */
    doneDay: string;
    /** How many days before the device's date the done date is */
    doneDaysAgo: number;
    /** The saved `today_state`: orange when the saved date is the done one, else grey */
    todayState: 'orange' | 'grey';
  }

  /**
   * The dates of one test, read once after `waitClearOfDailyTurns`: the device's
   * date; yesterday saved with both answered (orange); yesterday saved with only
   * the day before it answered (grey); and the last Saturday before today, saved
   * orange, which is in the week before today's on every weekday.
   */
  function datesNow(): {
    today: string;
    yesterday: SavedOn;
    yesterdayOpen: SavedOn;
    lastSaturday: SavedOn;
  } {
    const now = new Date();
    const sinceSaturday = now.getDay() + 1;
    const yesterday = isoDateDaysFromNow(-1, now);
    const saturday = isoDateDaysFromNow(-sinceSaturday, now);
    return {
      today: isoDateDaysFromNow(0, now),
      yesterday: {
        day: yesterday,
        daysAgo: 1,
        doneDay: yesterday,
        doneDaysAgo: 1,
        todayState: 'orange',
      },
      yesterdayOpen: {
        day: yesterday,
        daysAgo: 1,
        doneDay: isoDateDaysFromNow(-2, now),
        doneDaysAgo: 2,
        todayState: 'grey',
      },
      lastSaturday: {
        day: saturday,
        daysAgo: sinceSaturday,
        doneDay: saturday,
        doneDaysAgo: sinceSaturday,
        todayState: 'orange',
      },
    };
  }

  /**
   * The row of `screen` shows the device's week on `today`: seven slots, today's
   * the one marked as today and the grey outline, every other slot a plain
   * filled flame, orange on `doneDay` alone (when it is in this week) and pale
   * grey on the rest, open or upcoming.
   */
  async function expectRowOnNewDay(
    page: Page,
    screen: Screen,
    today: string,
    doneDay: string
  ): Promise<void> {
    const row = deviceWeekRow(today, doneDay);
    const slots = page.locator(`[data-testid="${screen}-streak-day"]`);
    await expect(slots).toHaveCount(7);

    const marked = page.locator(`[data-testid="${screen}-streak-day"][data-today="true"]`);
    await expect(marked).toHaveCount(1);
    await expect(slots.nth(row.indexOf('open*'))).toHaveAttribute('data-today', 'true');
    await expect(marked).toHaveAttribute('data-state', 'open');
    await expect(marked.locator('svg')).toHaveClass(/lucide-flame/);
    await expect(marked.locator('svg')).toHaveClass(/text-ash-ink/);
    await expect(marked.locator('svg')).not.toHaveClass(/text-ash-ink\/30/);
    await expect(marked.locator('svg')).not.toHaveClass(/fill-current/);

    const doneBefore = page.locator(
      `[data-testid="${screen}-streak-day"][data-state="done"]:not([data-today])`
    );
    await expect(doneBefore).toHaveCount(row.includes('done') ? 1 : 0);
    for (const [index, state] of row.entries()) {
      if (state === 'open*') continue;
      const slot = slots.nth(index);
      await expect(slot).toHaveAttribute('data-state', state);
      await expect(slot).not.toHaveAttribute('data-today');
      await expect(slot.locator('svg')).toHaveClass(/lucide-flame/);
      await expect(slot.locator('svg')).toHaveClass(/fill-current/);
      await expect(slot.locator('svg')).toHaveClass(
        state === 'done' ? /text-fire/ : /text-ash-ink\/30/
      );
    }
  }

  /**
   * Leave the device holding the streak as the server answered it on `saved`,
   * when both had answered its done date (the saved date, or the day before it
   * with the saved date not yet answered), and return that copy.
   *
   * Call it after the done date is seeded as answered by both, the pair's only
   * day, and with the route that holds or aborts the streak reads (`route`) not yet
   * installed by the caller: the app loads once so the copy holds the server's
   * own answer, `installRoute` then puts the route in, and one reload leaves a
   * page whose every streak read meets it, so nothing saves over the copy
   * written next.
   *
   * The server's answer today is not its answer on the saved date: every date
   * since the done one is now missed, which empties `run` and, past one day,
   * turns today blue. The copy takes from it only what the saved date had too:
   * the partner tag and the counts of done dates (`held`, `done`, `milestones`,
   * `same`), the one done date being `saved.doneDay`. On the saved date nothing
   * was missed yet (the pair's first day is the done date, and the saved date
   * had not closed), so `missed` is 0 and `run` is `held`.
   */
  async function saveEarlierStreak<Route extends { count: () => number }>(
    page: Page,
    streakAnswered: Promise<{ status: number }>,
    installRoute: () => Promise<Route>,
    today: string,
    saved: SavedOn,
    partnerId: string
  ): Promise<{ route: Route; stale: SavedStreak }> {
    await page.goto('/');
    expect((await streakAnswered).status).toBe(200);
    const real = await recurseUntil(
      async () => await savedLocalCopy<SavedStreak>(page, 'daily-streak'),
      (copy) => {
        expect(copy).not.toBeNull();
      }
    );
    // The copy written below takes only the partner tag and the done-date counts
    // from this answer, so how the server counts the dates since an older saved
    // date (blue, and how many missed) is not a premise here.
    if (saved.doneDaysAgo === 1) {
      expect(real?.today_state, 'premise: nobody has answered today').toBe('grey');
    }
    expect(real?.week.at(-1), 'premise: the server answered for the device date').toEqual({
      day: today,
      state: 'open',
    });
    // A week holds the six dates before the device's: a Saturday seven days back is outside it
    if (saved.doneDaysAgo <= 6) {
      expect(real?.week.at(-1 - saved.doneDaysAgo), 'premise: the done date is done').toEqual({
        day: saved.doneDay,
        state: 'done',
      });
    }
    expect(real?.held, 'premise: the pair has one done date').toBe(1);
    expect(real?.partner_id, 'premise: the copy is tagged with the partner').toBe(partnerId);

    const route = await installRoute();
    await page.reload();
    await dockShown(page);
    await readsPast(route, 0);

    const stale: SavedStreak = {
      ...real!,
      run: real!.held,
      missed: 0,
      today_state: saved.todayState,
      week: sevenDatesEnding(saved.day).map((day) => ({
        day,
        state: day === saved.doneDay ? ('done' as const) : ('open' as const),
      })),
      calendar_week: calendarWeekFrom(sundayOf(saved.day), saved.day, (day) =>
        day === saved.doneDay ? ('done' as const) : undefined
      ),
      partner_id: real!.partner_id,
    };
    await writeSavedCopy(page, 'daily-streak', stale);
    expect(await savedLocalCopy<SavedStreak>(page, 'daily-streak')).toEqual(stale);
    return { route, stale };
  }

  test('[P0] with the answer delayed, the dock, Daily and Partner show today as not yet done on every frame', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    await waitClearOfDailyTurns(testInfo);
    const dates = datesNow();
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
    await seedPairDays(supabaseAdmin, pair, [{ daysAgo: 1, picks: 'both' }]);

    const { route: hold, stale } = await saveEarlierStreak(
      page,
      interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ }),
      () => holdReads(page, COUPLE_STREAK_READ),
      dates.today,
      dates.yesterday,
      pair.partnerId
    );

    // A reload on the new day, the streak's answer held
    const heldBefore = hold.count();
    await startFramesOnNextLoad(page);
    await page.reload();
    await dockShown(page);
    await readsPast(hold, heldBefore);
    await streakShown(page);
    await letFramesPass(page, 60);
    await page.screenshot({ path: testInfo.outputPath('new-day-dock.png') });
    expectNotYetDone(await stopRecording(page), true);
    await expect(page.getByTestId('nav-daily')).not.toHaveAttribute('data-flame');

    // Daily, opened with a tap
    await startFrames(page);
    await navigateTo(page, 'daily');
    const chip = page.getByTestId('daily-streak-chip');
    await expect(chip).toBeVisible();
    await letFramesPass(page, 60);
    await page.screenshot({ path: testInfo.outputPath('new-day-daily.png') });
    const onDaily = await stopRecording(page);
    expectNotYetDone(onDaily, false);
    expectDeviceWeekRows(onDaily, false, deviceWeekRow(dates.today, dates.yesterday.doneDay));
    expect(
      onDaily.frames.some((frame) => frame.streakChip === 'grey'),
      "a frame holds Daily's chip, grey"
    ).toBe(true);
    await expect(chip).toHaveAttribute('data-state', 'grey');
    await expect(page.getByTestId('daily-streak-held')).toHaveText(String(stale.held));
    await expectRowOnNewDay(page, 'daily', dates.today, dates.yesterday.doneDay);

    // The Partner page, opened with a tap
    await startFrames(page);
    await navigateTo(page, 'partner');
    const card = page.getByTestId('partner-streak-card');
    await expect(card).toBeVisible();
    await letFramesPass(page, 60);
    await page.screenshot({ path: testInfo.outputPath('new-day-partner.png') });
    const onPartner = await stopRecording(page);
    expectNotYetDone(onPartner, false);
    expectDeviceWeekRows(onPartner, false, deviceWeekRow(dates.today, dates.yesterday.doneDay));
    expect(
      onPartner.frames.some((frame) => frame.streakCard === 'grey'),
      'a frame holds the Partner card, grey'
    ).toBe(true);
    await expect(card).toHaveAttribute('data-state', 'grey');
    await expect(page.getByTestId('partner-streak-held')).toHaveText(String(stale.held));
    await expectRowOnNewDay(page, 'partner', dates.today, dates.yesterday.doneDay);

    // The stored copy is still the one the server gave yesterday
    expect(await savedLocalCopy<SavedStreak>(page, 'daily-streak')).toEqual(stale);
    hold.release();
  });

  test("[P0] the server's answer replaces the not-yet-done streak on the dock, Partner and Daily", async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    await waitClearOfDailyTurns(testInfo);
    const dates = datesNow();
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
    await seedPairDays(supabaseAdmin, pair, [{ daysAgo: 1, picks: 'both' }]);

    const { route: hold, stale } = await saveEarlierStreak(
      page,
      interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ }),
      () => holdReads(page, COUPLE_STREAK_READ),
      dates.today,
      dates.yesterday,
      pair.partnerId
    );

    // Both answer today; the device has not heard yet
    await seedPairDays(supabaseAdmin, pair, [{ daysAgo: 0, picks: 'both' }]);
    const heldBefore = hold.count();
    await page.reload();
    await dockShown(page);
    await readsPast(hold, heldBefore);
    await streakShown(page);
    const daily = page.getByTestId('nav-daily');
    await expect(daily).not.toHaveAttribute('data-flame');

    // The answer arrives
    hold.release();
    await expect(daily).toHaveAttribute('data-flame', 'orange');
    await recurseUntil(
      async () => await savedLocalCopy<SavedStreak>(page, 'daily-streak'),
      (saved) => {
        expect(saved?.today_state).toBe('orange');
        expect(saved?.week.at(-1)).toEqual({ day: dates.today, state: 'done' });
        expect(saved?.held).toBe(stale.held + 1);
      }
    );

    // Partner first: with both answered Daily opens the write-a-question card
    // for the day's writer, which covers the dock.
    await navigateTo(page, 'partner');
    await expect(page.getByTestId('partner-streak-card')).toHaveAttribute('data-state', 'orange');
    await expect(
      page.locator('[data-testid="partner-streak-day"][data-today="true"]')
    ).toHaveAttribute('data-state', 'done');

    await navigateTo(page, 'daily');
    await expect(page.getByTestId('daily-streak-chip')).toHaveAttribute('data-state', 'orange');
    await expect(
      page.locator('[data-testid="daily-streak-day"][data-today="true"]')
    ).toHaveAttribute('data-state', 'done');
    await expect(daily).toHaveAttribute('data-flame', 'orange');
  });

  test('[P0] offline, the dock, Daily and Partner keep showing today as not yet done', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    await waitClearOfDailyTurns(testInfo);
    const dates = datesNow();
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
    await seedPairDays(supabaseAdmin, pair, [{ daysAgo: 1, picks: 'both' }]);

    const { route: aborted, stale } = await saveEarlierStreak(
      page,
      interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ }),
      () => abortReads(page, COUPLE_STREAK_READ),
      dates.today,
      dates.yesterday,
      pair.partnerId
    );

    // A reload on the new day gets no streak answer, then the device goes offline
    // Recorded from the new document's start until the device has been offline a while
    const abortedBefore = aborted.count();
    const codeLoaded = startUpCodeLoaded(page);
    await startFramesOnNextLoad(page);
    await page.reload();
    await dockShown(page);
    await readsPast(aborted, abortedBefore);
    await streakShown(page);
    const daily = page.getByTestId('nav-daily');
    await expect(daily).not.toHaveAttribute('data-flame');
    await codeLoaded;
    await goOffline(page, true);
    await expect(page.getByTestId('network-status-label')).toHaveText('Offline');
    await letFramesPass(page, 60);
    expectNotYetDone(await stopRecording(page), true);
    await expect(daily).not.toHaveAttribute('data-flame');

    // Daily, opened offline with a tap
    await startFrames(page);
    await navigateTo(page, 'daily');
    const chip = page.getByTestId('daily-streak-chip');
    await expect(chip).toBeVisible();
    await letFramesPass(page, 60);
    const onDaily = await stopRecording(page);
    expectNotYetDone(onDaily, false);
    expectDeviceWeekRows(onDaily, false, deviceWeekRow(dates.today, dates.yesterday.doneDay));
    expect(
      onDaily.frames.some((frame) => frame.streakChip === 'grey'),
      "a frame holds Daily's chip, grey"
    ).toBe(true);
    await expect(chip).toHaveAttribute('data-state', 'grey');
    await expect(page.getByTestId('daily-streak-held')).toHaveText(String(stale.held));
    await expectRowOnNewDay(page, 'daily', dates.today, dates.yesterday.doneDay);
    await expect(daily).not.toHaveAttribute('data-flame');

    // The Partner page, opened offline with a tap
    await startFrames(page);
    await navigateTo(page, 'partner');
    const card = page.getByTestId('partner-streak-card');
    await expect(card).toBeVisible();
    await letFramesPass(page, 60);
    const onPartner = await stopRecording(page);
    expectNotYetDone(onPartner, false);
    expectDeviceWeekRows(onPartner, false, deviceWeekRow(dates.today, dates.yesterday.doneDay));
    expect(
      onPartner.frames.some((frame) => frame.streakCard === 'grey'),
      'a frame holds the Partner card, grey'
    ).toBe(true);
    await expect(card).toHaveAttribute('data-state', 'grey');
    await expect(page.getByTestId('partner-streak-held')).toHaveText(String(stale.held));
    await expectRowOnNewDay(page, 'partner', dates.today, dates.yesterday.doneDay);
    await expect(daily).not.toHaveAttribute('data-flame');

    // The stored copy is still the one the server gave yesterday
    expect(await savedLocalCopy<SavedStreak>(page, 'daily-streak')).toEqual(stale);
  });

  test('[P0] a streak saved today with today done stays orange on every frame', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    await waitClearOfDailyTurns(testInfo);
    const dates = datesNow();
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
    await seedPairDays(supabaseAdmin, pair, [{ daysAgo: 0, picks: 'both' }]);

    // The copy as the server gave it today
    const streakAnswered = interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ });
    await page.goto('/');
    expect((await streakAnswered).status).toBe(200);
    const saved = await recurseUntil(
      async () => await savedLocalCopy<SavedStreak>(page, 'daily-streak'),
      (copy) => {
        expect(copy?.today_state).toBe('orange');
      }
    );
    expect(saved?.week.at(-1), 'premise: the copy is dated the device date').toEqual({
      day: dates.today,
      state: 'done',
    });

    // A reload the same day, the streak's answer held
    const hold = await holdReads(page, COUPLE_STREAK_READ);
    await startFramesOnNextLoad(page);
    await page.reload();
    await dockShown(page);
    await readsPast(hold, 0);
    await streakShown(page);
    await letFramesPass(page, 60);
    expectDoneToday(await stopRecording(page), true);

    // Partner first: with both answered Daily opens the write-a-question card
    // for the day's writer, which covers the dock.
    await startFrames(page);
    await navigateTo(page, 'partner');
    const card = page.getByTestId('partner-streak-card');
    await expect(card).toBeVisible();
    await letFramesPass(page, 60);
    const onPartner = await stopRecording(page);
    expectDoneToday(onPartner, false);
    expect(
      onPartner.frames.some((frame) => frame.streakCard === 'orange'),
      'a frame holds the Partner card, orange'
    ).toBe(true);
    await expect(
      page.locator('[data-testid="partner-streak-day"][data-today="true"]')
    ).toHaveAttribute('data-state', 'done');

    await startFrames(page);
    await navigateTo(page, 'daily');
    const chip = page.getByTestId('daily-streak-chip');
    await expect(chip).toBeVisible();
    await letFramesPass(page, 60);
    const onDaily = await stopRecording(page);
    expectDoneToday(onDaily, false);
    expect(
      onDaily.frames.some((frame) => frame.streakChip === 'orange'),
      "a frame holds Daily's chip, orange"
    ).toBe(true);
    await expect(
      page.locator('[data-testid="daily-streak-day"][data-today="true"]')
    ).toHaveAttribute('data-state', 'done');

    hold.release();
  });

  test('[P0] a streak saved in an earlier week shows this week with today marked, not yet done on every frame', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    await waitClearOfDailyTurns(testInfo);
    const dates = datesNow();
    const saturday = dates.lastSaturday;
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
    await seedPairDays(supabaseAdmin, pair, [{ daysAgo: saturday.daysAgo, picks: 'both' }]);

    const { route: hold, stale } = await saveEarlierStreak(
      page,
      interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ }),
      () => holdReads(page, COUPLE_STREAK_READ),
      dates.today,
      saturday,
      pair.partnerId
    );
    expect(
      stale.calendar_week?.some((entry) => entry.day === dates.today),
      'premise: the saved week does not hold the device date'
    ).toBe(false);
    expect(stale.calendar_week?.at(-1), 'premise: the saved week ends on its done date').toEqual({
      day: saturday.day,
      state: 'done',
    });
    // This week's row: today marked, the dates before it open, and no done flame at all
    const thisWeek = deviceWeekRow(dates.today, saturday.doneDay);
    expect(thisWeek, 'premise: the done date is not in this week').not.toContain('done');

    // A reload in the later week, the streak's answer held
    const heldBefore = hold.count();
    await startFramesOnNextLoad(page);
    await page.reload();
    await dockShown(page);
    await readsPast(hold, heldBefore);
    await streakShown(page);
    await letFramesPass(page, 60);
    expectNotYetDone(await stopRecording(page), true);
    await expect(page.getByTestId('nav-daily')).not.toHaveAttribute('data-flame');

    // Daily, opened with a tap
    await startFrames(page);
    await navigateTo(page, 'daily');
    const chip = page.getByTestId('daily-streak-chip');
    await expect(chip).toBeVisible();
    await letFramesPass(page, 60);
    await page.screenshot({ path: testInfo.outputPath('new-week-daily.png') });
    const onDaily = await stopRecording(page);
    expectNotYetDone(onDaily, false);
    expectDeviceWeekRows(onDaily, false, thisWeek);
    expect(
      onDaily.frames.some((frame) => frame.streakChip === 'grey'),
      "a frame holds Daily's chip, grey"
    ).toBe(true);
    await expect(chip).toHaveAttribute('data-state', 'grey');
    await expect(page.getByTestId('daily-streak-held')).toHaveText(String(stale.held));
    await expectRowOnNewDay(page, 'daily', dates.today, saturday.doneDay);

    // The Partner page, opened with a tap
    await startFrames(page);
    await navigateTo(page, 'partner');
    const card = page.getByTestId('partner-streak-card');
    await expect(card).toBeVisible();
    await letFramesPass(page, 60);
    await page.screenshot({ path: testInfo.outputPath('new-week-partner.png') });
    const onPartner = await stopRecording(page);
    expectNotYetDone(onPartner, false);
    expectDeviceWeekRows(onPartner, false, thisWeek);
    expect(
      onPartner.frames.some((frame) => frame.streakCard === 'grey'),
      'a frame holds the Partner card, grey'
    ).toBe(true);
    await expect(card).toHaveAttribute('data-state', 'grey');
    await expect(page.getByTestId('partner-streak-held')).toHaveText(String(stale.held));
    await expectRowOnNewDay(page, 'partner', dates.today, saturday.doneDay);
    await expect(page.getByTestId('nav-daily')).not.toHaveAttribute('data-flame');

    // The stored copy is still the one the server gave that Saturday
    expect(await savedLocalCopy<SavedStreak>(page, 'daily-streak')).toEqual(stale);
    hold.release();
  });
  type ShownOnNewDay = { today: string; doneDay: string; held: number };

  /**
   * `screen` on the new day, once settled: its chip (Daily) or card (Partner)
   * grey, the held total, and the device's week in its row.
   */
  async function expectNewDayScreen(
    page: Page,
    screen: Screen,
    shown: ShownOnNewDay
  ): Promise<void> {
    await expect(
      page.getByTestId(screen === 'daily' ? 'daily-streak-chip' : 'partner-streak-card')
    ).toHaveAttribute('data-state', 'grey');
    await expect(page.getByTestId(`${screen}-streak-held`)).toHaveText(String(shown.held));
    await expectRowOnNewDay(page, screen, shown.today, shown.doneDay);
  }

  /**
   * Open `screen` with a tap on the new day and check it: every frame not yet
   * done with the device's week in its row, a frame holding the chip (Daily) or
   * the card (Partner) grey, the held total, and the settled row. A picture is
   * saved as `shot` under the test's output folder.
   */
  async function tapShowsNewDay(
    page: Page,
    testInfo: TestInfo,
    screen: Screen,
    shown: ShownOnNewDay,
    shot: string
  ): Promise<void> {
    await startFrames(page);
    await navigateTo(page, screen);
    const badge = page.getByTestId(
      screen === 'daily' ? 'daily-streak-chip' : 'partner-streak-card'
    );
    await expect(badge).toBeVisible();
    await letFramesPass(page, 60);
    await page.screenshot({ path: testInfo.outputPath(shot) });
    const recording = await stopRecording(page);
    expectNotYetDone(recording, false);
    expectDeviceWeekRows(recording, false, deviceWeekRow(shown.today, shown.doneDay));
    expect(
      recording.frames.some(
        (frame) => (screen === 'daily' ? frame.streakChip : frame.streakCard) === 'grey'
      ),
      `a frame holds the ${screen === 'daily' ? 'chip on Daily' : 'Partner card'}, grey`
    ).toBe(true);
    await expectNewDayScreen(page, screen, shown);
  }

  test("[P0] a grey streak saved yesterday opens with the device's date as today on every frame", async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    await waitClearOfDailyTurns(testInfo);
    const dates = datesNow();
    const saved = dates.yesterdayOpen;
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
    await seedPairDays(supabaseAdmin, pair, [{ daysAgo: saved.doneDaysAgo, picks: 'both' }]);

    const { route: hold, stale } = await saveEarlierStreak(
      page,
      interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ }),
      () => holdReads(page, COUPLE_STREAK_READ),
      dates.today,
      saved,
      pair.partnerId
    );
    expect(stale.today_state, 'premise: the saved today is not done').toBe('grey');
    expect(stale.week.at(-1), 'premise: the copy is dated yesterday, not yet answered').toEqual({
      day: saved.day,
      state: 'open',
    });

    // A reload on the new day, the streak's answer held
    const heldBefore = hold.count();
    await startFramesOnNextLoad(page);
    await page.reload();
    await dockShown(page);
    await readsPast(hold, heldBefore);
    await streakShown(page);
    await letFramesPass(page, 60);
    expectNotYetDone(await stopRecording(page), true);

    const shown = { today: dates.today, doneDay: saved.doneDay, held: stale.held };
    await tapShowsNewDay(page, testInfo, 'daily', shown, 'grey-yesterday-daily.png');
    await tapShowsNewDay(page, testInfo, 'partner', shown, 'grey-yesterday-partner.png');

    // The stored copy is still the one the server gave yesterday
    expect(await savedLocalCopy<SavedStreak>(page, 'daily-streak')).toEqual(stale);
    hold.release();
  });

  test("[P0] left open past midnight with no answer, the dock, Daily and Partner leave yesterday's orange", async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    await waitClearOfDailyTurns(testInfo);
    const dates = datesNow();
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
    await seedPairDays(supabaseAdmin, pair, [{ daysAgo: 1, picks: 'both' }]);

    // Five minutes before the live day's local midnight: the page's date is
    // yesterday, behind real time and never ahead of it (a clock ahead makes
    // supabase-js refresh the token).
    await page.clock.install({ time: clockBeforeMidnight() });

    // The server still answers for the live day, so yesterday's answer is written
    // as the saved copy, and every streak read from here on is aborted.
    const { route: aborted, stale } = await saveEarlierStreak(
      page,
      interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ }),
      () => abortReads(page, COUPLE_STREAK_READ),
      dates.today,
      dates.yesterday,
      pair.partnerId
    );

    // Opened before midnight: the saved streak is dated the page's date, today done
    const abortedAtOpen = aborted.count();
    await page.reload();
    await dockShown(page);
    await readsPast(aborted, abortedAtOpen);
    await streakShown(page);
    expect(await pageDate(page), "premise: the page's date is yesterday").toBe(
      dates.yesterday.day
    );
    const daily = page.getByTestId('nav-daily');
    await expect(daily).toHaveAttribute('data-flame', 'orange');
    await streakReadEnded(page);

    // The clock passes midnight with the app left open; the 00:00:05 re-read fails.
    // From here the settled screen is checked, after the signal that a read was asked
    // for and ended, and not every frame: under the installed clock the recorder's
    // `requestAnimationFrame` and `performance.now` are the fake clock's (its frame
    // times came back as whole milliseconds about 16 apart, with one 310,000 ms step
    // at the jump), so its samples are that clock's ticks, not frames the browser
    // painted. Tests 1 to 6 keep the every-frame checks, on the real clock.
    const abortedBefore = aborted.count();
    // `fastForward` fires each due timer at most once: the 00:00:05 re-read.
    await page.clock.fastForward(CROSSING_LEAD_MINUTES * 60_000 + 10_000);
    await readsPast(aborted, abortedBefore);
    await streakReadEnded(page);
    expect(await pageDate(page), 'the page is on the live day').toBe(dates.today);
    await expect(daily).not.toHaveAttribute('data-flame');
    await page.screenshot({ path: testInfo.outputPath('past-midnight-dock.png') });

    // Daily, then the Partner page, each opened with a tap: the opening asks for the
    // streak again, and the screen is checked once that read has failed too
    const shown = { today: dates.today, doneDay: dates.yesterday.doneDay, held: stale.held };
    for (const screen of ['daily', 'partner'] as const) {
      const abortedBeforeTap = aborted.count();
      await navigateTo(page, screen);
      await readsPast(aborted, abortedBeforeTap);
      await streakReadEnded(page);
      await expectNewDayScreen(page, screen, shown);
      await page.screenshot({ path: testInfo.outputPath(`past-midnight-${screen}.png`) });
    }
    await expect(daily).not.toHaveAttribute('data-flame');

    // The stored copy is still the one the server gave yesterday
    expect(await savedLocalCopy<SavedStreak>(page, 'daily-streak')).toEqual(stale);
  });
});
