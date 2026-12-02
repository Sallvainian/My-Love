/**
 * E2E: on a new day the saved streak shows today as not yet done (story 16.4).
 *
 * The device holds the streak as the server answered it yesterday, when both had
 * answered: today orange, dated yesterday. Opened the next day, the app shows it
 * with today not yet done (a plain dock fire, a grey chip on Daily, a grey card
 * on the Partner page, yesterday's flame a plain done one and today's the grey
 * outline) until the server answers, and for good offline.
 *
 * The new day is built without moving any clock: the worker pair's yesterday is
 * seeded as answered by both, the app loads once so the copy holds the server's
 * own counts, and the copy is then rewritten as yesterday's answer (today orange,
 * its week ending yesterday). The rewrite is made on a page whose streak reads
 * are already held or aborted, after a reload, so no read of the first load can
 * save over it.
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
 *    it runs on any weekday): every frame is not yet done, and both rows show the
 *    saved week with that Saturday done and no slot marked as today. Two pictures
 *    are saved, for the review to open.
 *
 * Every test runs on this worker's own pooled pair, unstubbed: the pair's days
 * are cleared and seeded with `seedPairDays` and cleared again at teardown.
 * Nothing here links, unlinks or resets an account. Holds, aborted routes and
 * the frame recorder are in place before the navigation they observe. The file
 * keeps trace and video off for the offline step.
 */
import type { Page } from '@playwright/test';
import type { CoupleStreak } from '../../../src/api/validation/dailyQuestionSchemas';
import { test, expect } from '../../support/merged-fixtures';
import { calendarWeekFrom, sevenDatesEnding } from '../../support/factories/calendar-week';
import { clearPairDays, seedPairDays } from '../../support/factories/daily-question';
import { resolveWorkerPairIds } from '../../support/factories/events';
import { abortReads, holdReads, readsPast } from '../../support/helpers/abort-reads';
import { isoDateDaysFromNow, waitClearOfDailyTurns } from '../../support/helpers/events';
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
import { navigateTo } from '../../support/helpers/navigation';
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

/** The Sunday of the calendar week holding `day` (`YYYY-MM-DD`), stepped on the UTC calendar. */
function sundayOf(day: string): string {
  const [year, month, date] = day.split('-').map(Number);
  const at = new Date(Date.UTC(year, month - 1, date));
  at.setUTCDate(at.getUTCDate() - at.getUTCDay());
  return at.toISOString().slice(0, 10);
}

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

/** The app is past its start-up screen, with the dock on the page. */
async function dockShown(page: Page): Promise<void> {
  await expect(page.getByTestId('nav-dock')).toBeVisible();
  await expect(page.getByTestId('app-data-loading-screen')).toHaveCount(0);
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

test.describe('The saved streak on a new day', () => {
  test.describe.configure({ timeout: 120_000 });

  test.beforeEach(async ({ page }) => {
    await dismissWelcomeSplash(page);
    await installFirstFrames(page);
  });

  /** A date before the device's that a saved streak is dated, and its saved calendar week. */
  interface SavedOn {
    /** The saved date, `YYYY-MM-DD` */
    day: string;
    /** How many days before the device's date it is */
    daysAgo: number;
    /** Its slot in the saved week's row: 0 Sunday .. 6 Saturday */
    slot: number;
    /** Today's slot in the saved week's row, or null when today is in a later week */
    todaySlot: number | null;
  }

  /**
   * The dates of one test, read once after `waitClearOfDailyTurns`: the device's
   * date, the day before (on a Sunday today is outside its week) and the last
   * Saturday before today, which is in the week before today's on every weekday.
   */
  function datesNow(): { today: string; yesterday: SavedOn; lastSaturday: SavedOn } {
    const now = new Date();
    const sinceSaturday = now.getDay() + 1;
    return {
      today: isoDateDaysFromNow(0, now),
      yesterday: {
        day: isoDateDaysFromNow(-1, now),
        daysAgo: 1,
        slot: (now.getDay() + 6) % 7,
        todaySlot: now.getDay() === 0 ? null : now.getDay(),
      },
      lastSaturday: {
        day: isoDateDaysFromNow(-sinceSaturday, now),
        daysAgo: sinceSaturday,
        slot: 6,
        todaySlot: null,
      },
    };
  }

  /**
   * The row of `screen` shows the saved week on a later date: the saved date's
   * slot a plain done flame (filled orange, not marked as today) and the only
   * done date, today's slot the grey outline (none when today is in a later
   * week).
   */
  async function expectRowOnNewDay(page: Page, screen: Screen, saved: SavedOn): Promise<void> {
    const slots = page.locator(`[data-testid="${screen}-streak-day"]`);
    await expect(slots).toHaveCount(7);
    const doneBefore = page.locator(
      `[data-testid="${screen}-streak-day"][data-state="done"]:not([data-today])`
    );
    await expect(doneBefore).toHaveCount(1);
    const savedDate = slots.nth(saved.slot);
    await expect(savedDate).toHaveAttribute('data-state', 'done');
    await expect(savedDate).not.toHaveAttribute('data-today');
    await expect(savedDate.locator('svg')).toHaveClass(/lucide-flame/);
    await expect(savedDate.locator('svg')).toHaveClass(/fill-current/);
    await expect(savedDate.locator('svg')).toHaveClass(/text-fire/);

    const today = page.locator(`[data-testid="${screen}-streak-day"][data-today="true"]`);
    await expect(today).toHaveCount(saved.todaySlot === null ? 0 : 1);
    if (saved.todaySlot !== null) {
      await expect(slots.nth(saved.todaySlot)).toHaveAttribute('data-today', 'true');
      await expect(today).toHaveAttribute('data-state', 'open');
      await expect(today.locator('svg')).toHaveClass(/lucide-flame/);
      await expect(today.locator('svg')).toHaveClass(/text-ash-ink/);
      await expect(today.locator('svg')).not.toHaveClass(/fill-current/);
    }
  }

  /**
   * Leave the device holding the streak as the server answered it on `saved`,
   * when both had answered that date, and return that copy.
   *
   * Call it after that date is seeded as answered by both, the pair's only day,
   * and with the route that holds or aborts the streak reads (`route`) not yet
   * installed by the caller: the app loads once so the copy holds the server's
   * own answer, `installRoute` then puts the route in, and one reload leaves a
   * page whose every streak read meets it, so nothing saves over the copy
   * written next.
   *
   * The server's answer today is not its answer on the saved date: every date
   * since then is now missed, which empties `run` and, past one day, turns
   * today blue. The copy takes from it only what the saved date had too: the
   * partner tag and the counts of done dates (`held`, `done`, `milestones`,
   * `same`), the one done date being the saved one. On that date nothing was
   * missed yet (the pair's first day is that date), so `missed` is 0 and `run`
   * is `held`.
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
    if (saved.daysAgo === 1) {
      expect(real?.today_state, 'premise: nobody has answered today').toBe('grey');
    }
    expect(real?.week.at(-1), 'premise: the server answered for the device date').toEqual({
      day: today,
      state: 'open',
    });
    // A week holds the six dates before the device's: a Saturday seven days back is outside it
    if (saved.daysAgo <= 6) {
      expect(real?.week.at(-1 - saved.daysAgo), 'premise: the saved date is done').toEqual({
        day: saved.day,
        state: 'done',
      });
    }
    expect(real?.held, 'premise: the saved date is the one done date').toBe(1);
    expect(real?.partner_id, 'premise: the copy is tagged with the partner').toBe(partnerId);

    const route = await installRoute();
    await page.reload();
    await dockShown(page);
    await readsPast(route, 0);

    const stale: SavedStreak = {
      ...real!,
      run: real!.held,
      missed: 0,
      today_state: 'orange',
      week: sevenDatesEnding(saved.day).map((day) => ({
        day,
        state: day === saved.day ? ('done' as const) : ('open' as const),
      })),
      calendar_week: calendarWeekFrom(sundayOf(saved.day), saved.day, (day) =>
        day === saved.day ? ('done' as const) : undefined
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
    expect(
      onDaily.frames.some((frame) => frame.streakChip === 'grey'),
      "a frame holds Daily's chip, grey"
    ).toBe(true);
    await expect(chip).toHaveAttribute('data-state', 'grey');
    await expect(page.getByTestId('daily-streak-held')).toHaveText(String(stale.held));
    await expectRowOnNewDay(page, 'daily', dates.yesterday);

    // The Partner page, opened with a tap
    await startFrames(page);
    await navigateTo(page, 'partner');
    const card = page.getByTestId('partner-streak-card');
    await expect(card).toBeVisible();
    await letFramesPass(page, 60);
    await page.screenshot({ path: testInfo.outputPath('new-day-partner.png') });
    const onPartner = await stopRecording(page);
    expectNotYetDone(onPartner, false);
    expect(
      onPartner.frames.some((frame) => frame.streakCard === 'grey'),
      'a frame holds the Partner card, grey'
    ).toBe(true);
    await expect(card).toHaveAttribute('data-state', 'grey');
    await expect(page.getByTestId('partner-streak-held')).toHaveText(String(stale.held));
    await expectRowOnNewDay(page, 'partner', dates.yesterday);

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
    expect(
      onDaily.frames.some((frame) => frame.streakChip === 'grey'),
      "a frame holds Daily's chip, grey"
    ).toBe(true);
    await expect(chip).toHaveAttribute('data-state', 'grey');
    await expect(page.getByTestId('daily-streak-held')).toHaveText(String(stale.held));
    await expectRowOnNewDay(page, 'daily', dates.yesterday);
    await expect(daily).not.toHaveAttribute('data-flame');

    // The Partner page, opened offline with a tap
    await startFrames(page);
    await navigateTo(page, 'partner');
    const card = page.getByTestId('partner-streak-card');
    await expect(card).toBeVisible();
    await letFramesPass(page, 60);
    const onPartner = await stopRecording(page);
    expectNotYetDone(onPartner, false);
    expect(
      onPartner.frames.some((frame) => frame.streakCard === 'grey'),
      'a frame holds the Partner card, grey'
    ).toBe(true);
    await expect(card).toHaveAttribute('data-state', 'grey');
    await expect(page.getByTestId('partner-streak-held')).toHaveText(String(stale.held));
    await expectRowOnNewDay(page, 'partner', dates.yesterday);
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

  test('[P0] a streak saved in an earlier week shows that week with no today, not yet done on every frame', async ({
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
    expect(
      onDaily.frames.some((frame) => frame.streakChip === 'grey'),
      "a frame holds Daily's chip, grey"
    ).toBe(true);
    await expect(chip).toHaveAttribute('data-state', 'grey');
    await expect(page.getByTestId('daily-streak-held')).toHaveText(String(stale.held));
    await expectRowOnNewDay(page, 'daily', saturday);

    // The Partner page, opened with a tap
    await startFrames(page);
    await navigateTo(page, 'partner');
    const card = page.getByTestId('partner-streak-card');
    await expect(card).toBeVisible();
    await letFramesPass(page, 60);
    await page.screenshot({ path: testInfo.outputPath('new-week-partner.png') });
    const onPartner = await stopRecording(page);
    expectNotYetDone(onPartner, false);
    expect(
      onPartner.frames.some((frame) => frame.streakCard === 'grey'),
      'a frame holds the Partner card, grey'
    ).toBe(true);
    await expect(card).toHaveAttribute('data-state', 'grey');
    await expect(page.getByTestId('partner-streak-held')).toHaveText(String(stale.held));
    await expectRowOnNewDay(page, 'partner', saturday);
    await expect(page.getByTestId('nav-daily')).not.toHaveAttribute('data-flame');

    // The stored copy is still the one the server gave that Saturday
    expect(await savedLocalCopy<SavedStreak>(page, 'daily-streak')).toEqual(stale);
    hold.release();
  });
});
