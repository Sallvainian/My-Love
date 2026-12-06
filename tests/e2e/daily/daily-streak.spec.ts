/**
 * E2E: Daily shows the couple's streak, the week and a missed day (epic
 * streak-and-partner-page, story 7.4).
 *
 * Every test runs on this worker's own pooled pair, unstubbed: the server
 * counts, the page shows. The pair's past days are seeded with `seedPairDays`
 * (dated from the host's local date, which is the browser's zone) after
 * `clearPairDays`, and cleared again at teardown. Nothing here links, unlinks
 * or resets an account.
 *
 * 1. Two done days, then today: the grey chip holds 2 with "2 in a row" and
 *    the week strip; the worker's own pick shows "Your half is in..."; the
 *    partner's pick, sent from a second browser, turns the worker's Daily
 *    orange with no reload, and the Partner card agrees.
 * 2. Done, done, missed: the blue chip, the cold banner for one missed day
 *    ("Yesterday was"), and a blue Partner card.
 * 3. Done, missed, missed: the banner says "The last 2 days were".
 * 4. One done day and the partner's pick today: the worker picks offline
 *    (queued), the connection returns, the drain sends it, and the chip turns
 *    orange at 2 without a reload.
 * 5. Done, done, missed again, and the server's own answer names the missed
 *    day ("Yesterday was"). The saved streak is then re-dated as the one the
 *    server answered a week ago and every streak read is aborted: Daily shows
 *    the saved streak on today's date, where the missed date is no longer one
 *    of the seven shown, and the banner says "A day was missed" and names no
 *    day. With the read let through again the banner names yesterday. A
 *    picture of the no-day banner at phone size is saved under the test's
 *    output folder.
 *
 * Listeners and read trackers are attached before the navigation they observe.
 * The file keeps trace and video off for the offline test.
 */
import { getStorageStatePath } from '@seontechnologies/playwright-utils/auth-session';
import { interceptNetworkCall as observeOn } from '@seontechnologies/playwright-utils/intercept-network-call';
import { log } from '@seontechnologies/playwright-utils';
import type { Page } from '@playwright/test';
import type { CoupleStreak } from '../../../src/api/validation/dailyQuestionSchemas';
import { test, expect } from '../../support/merged-fixtures';
import {
  clearPairDays,
  readPairDayWriter,
  seedPairDays,
} from '../../support/factories/daily-question';
import { resolveWorkerPairIds } from '../../support/factories/events';
import { closeContext } from '../../support/fixtures/cleanup';
import { abortReads, readsPast } from '../../support/helpers/abort-reads';
import { closeAfterPickSheet } from '../../support/helpers/after-pick-sheet';
import { displayNameOf } from '../../support/helpers/display-name';
import {
  isoDateDaysFromNow,
  localDateFromIso,
  waitClearOfDailyTurns,
} from '../../support/helpers/events';
import { savedLocalCopy, writeSavedCopy } from '../../support/helpers/local-copy';
import { goOffline } from '../../support/helpers/offline';
import { navigateTo } from '../../support/helpers/navigation';
import {
  countAtNextDocument,
  observeReadAfterNavigation,
} from '../../support/helpers/read-after-navigation';
import {
  COUPLE_STREAK_READ,
  DAILY_DAY_READ,
  DAILY_PICK_SEND,
  SECOND_CONTEXT_READ_TIMEOUT,
} from '../../support/helpers/reads';
import { recurseUntil } from '../../support/helpers/recurse';
import { dismissStreakUp } from '../../support/helpers/streak-up';
import { PHONE_VIEWPORT } from '../../support/helpers/viewports';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

// Tracing corrupts when the context goes offline (see network-status.spec.ts);
// `use` cannot sit in a describe group, so the whole file runs without it.
test.use({ trace: 'off', video: 'off' });

type DayState = 'done' | 'missed' | 'open';

/**
 * Daily's strip is the calendar week of the host's local date, Sunday to
 * Saturday. `states` are the last seven dates, oldest first, ending today (as
 * the seeds are dated by `daysAgo`); each lands on its weekday slot, the dates
 * after today are `upcoming`, and the labels are weekday letters with the ring
 * on today's slot alone and no "Today".
 */
async function expectWeek(page: Page, states: DayState[]): Promise<void> {
  const todayIndex = new Date().getDay();
  const days = page.getByTestId('daily-streak-day');
  await expect(days).toHaveCount(7);
  for (let slot = 0; slot < 7; slot += 1) {
    await expect(days.nth(slot)).toHaveAttribute(
      'data-state',
      slot > todayIndex ? 'upcoming' : states[6 - todayIndex + slot]
    );
    await expect(days.nth(slot)).toHaveText(['S', 'M', 'T', 'W', 'T', 'F', 'S'][slot]);
  }
  await expect(days.nth(todayIndex)).toHaveAttribute('data-today', 'true');
  await expect(page.locator('[data-testid="daily-streak-day"][data-today="true"]')).toHaveCount(1);
  await expect(page.getByTestId('daily-streak-week')).not.toContainText('Today');
}

/** `days` (a streak's `week` or `calendar_week`) with every date seven days earlier. */
function aWeekEarlier<Entry extends { day: string }>(days: Entry[]): Entry[] {
  return days.map((entry) => ({
    ...entry,
    day: isoDateDaysFromNow(-7, localDateFromIso(entry.day)),
  }));
}

test.describe('Daily streak', () => {
  test.describe.configure({ timeout: 120_000 });

  test.beforeEach(async ({ page }, testInfo) => {
    await waitClearOfDailyTurns(testInfo);
    await dismissWelcomeSplash(page);
  });

  test('[P0] seeded days show a grey chip, the own pick says it waits, and the partner pick turns it orange', async ({
    page,
    browser,
    baseURL,
    supabaseAdmin,
    authOptions,
    partnerUserIdentifier,
    partnerAuthToken,
    interceptNetworkCall,
    cleanup,
  }) => {
    // Side effect: writes the partner identity's storage-state file.
    expect(partnerAuthToken).not.toBe('');

    const pair = await resolveWorkerPairIds(supabaseAdmin);
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
    await seedPairDays(supabaseAdmin, pair, [
      { daysAgo: 2, picks: 'both' },
      { daysAgo: 1, picks: 'both' },
    ]);

    const partnerContext = await browser.newContext({
      storageState: getStorageStatePath({ ...authOptions, userIdentifier: partnerUserIdentifier }),
      baseURL,
    });
    cleanup.defer('close the partner context', () => closeContext(partnerContext));
    const partnerPage = await partnerContext.newPage();
    await dismissWelcomeSplash(partnerPage);

    await log.step('The worker opens Daily: a grey chip at 2, two in a row, the strip');
    const ownDay = interceptNetworkCall({ method: 'POST', url: DAILY_DAY_READ });
    const ownStreak = interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ });
    await page.goto('/daily');
    expect((await ownDay).status).toBe(200);
    expect((await ownStreak).status).toBe(200);

    await expect(page.getByTestId('daily-header')).toContainText("Today's question");
    const chip = page.getByTestId('daily-streak-chip');
    await expect(chip).toHaveAttribute('data-state', 'grey');
    await expect(page.getByTestId('daily-streak-held')).toHaveText('2');
    await expect(page.getByTestId('daily-streak-run')).toHaveText('2 in a row');
    await expectWeek(page, ['open', 'open', 'open', 'open', 'done', 'done', 'open']);
    await expect(page.getByTestId('daily-streak-cold')).toHaveCount(0);
    await expect(page.getByTestId('daily-streak-waiting')).toHaveCount(0);

    await log.step('The partner opens Partner first: the card is grey at 2, as the server says');
    const partnerStreak = observeOn({
      page: partnerPage,
      method: 'POST',
      url: COUPLE_STREAK_READ,
      timeout: SECOND_CONTEXT_READ_TIMEOUT,
    });
    await partnerPage.goto('/partner');
    expect((await partnerStreak).status).toBe(200);
    await expect(partnerPage.getByTestId('partner-streak-card')).toHaveAttribute(
      'data-state',
      'grey'
    );
    await expect(partnerPage.getByTestId('partner-streak-held')).toHaveText('2');

    await log.step('The partner opens Daily too');
    const partnerDay = observeOn({
      page: partnerPage,
      method: 'POST',
      url: DAILY_DAY_READ,
      timeout: SECOND_CONTEXT_READ_TIMEOUT,
    });
    // Through the dock, not a page load: App re-reads the day when its partner
    // channel joins, and a page load would cancel that read mid-flight, which
    // the tracker above then reports as a request with no response.
    await navigateTo(partnerPage, 'daily');
    expect((await partnerDay).status).toBe(200);

    // Today's day exists now, so its writer is known: the sheet that follows
    // their pick is the write sheet, anyone else's is the nudge sheet.
    const writer = await readPairDayWriter(
      supabaseAdmin,
      pair,
      isoDateDaysFromNow(0, new Date())
    );
    // The waiting sentence names the partner by their profile name.
    const partnerName = await displayNameOf(supabaseAdmin, pair.partnerId);
    expect(partnerName, "premise: this worker's pool partner has a name").toBeTruthy();

    await log.step('The worker picks: the waiting sentence shows, the chip stays grey');
    await page.getByTestId('daily-option-this').click();
    const ownPick = interceptNetworkCall({ method: 'POST', url: DAILY_PICK_SEND });
    await page.getByTestId('daily-send-pick').click();
    expect((await ownPick).status).toBe(200);
    await expect(page.getByTestId('daily-streak-waiting')).toBeVisible();
    await expect(page.getByTestId('daily-streak-waiting')).toHaveText(
      `Your half is in. The streak lights up when ${partnerName} answers too.`
    );
    await expect(page.getByTestId('daily-waiting')).toBeVisible();
    await expect(chip).toHaveAttribute('data-state', 'grey');
    await closeAfterPickSheet(page, writer === pair.userId, 'decline');

    await log.step("The partner picks in the second browser: the worker's Daily turns orange");
    await partnerPage.getByTestId('daily-option-that').click();
    const partnerPick = observeOn({
      page: partnerPage,
      method: 'POST',
      url: DAILY_PICK_SEND,
      timeout: SECOND_CONTEXT_READ_TIMEOUT,
    });
    await partnerPage.getByTestId('daily-send-pick').click();
    expect((await partnerPick).status).toBe(200);

    // No reload: the partner's `daily_pick` re-reads the day and the streak.
    await expect(chip).toHaveAttribute('data-state', 'orange');
    await expect(page.getByTestId('daily-streak-held')).toHaveText('3');
    await expect(page.getByTestId('daily-streak-run')).toHaveText('3 in a row');
    await expectWeek(page, ['open', 'open', 'open', 'open', 'done', 'done', 'done']);
    await expect(page.getByTestId('daily-reveal')).toBeVisible();
    await expect(page.getByTestId('daily-streak-waiting')).toHaveCount(0);

    await log.step('The Partner card shows the same orange');
    // The partner's pick finished the day while Daily was open: the +1 screen covers the dock.
    await dismissStreakUp(page);
    await navigateTo(page, 'partner');
    const card = page.getByTestId('partner-streak-card');
    await expect(card).toHaveAttribute('data-state', 'orange');
    await expect(page.getByTestId('partner-streak-held')).toHaveText('3');
  });

  test('[P0] a date missed yesterday shows the blue chip, the cold banner and a blue Partner card', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }) => {
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
    await seedPairDays(supabaseAdmin, pair, [
      { daysAgo: 3, picks: 'both' },
      { daysAgo: 2, picks: 'both' },
      { daysAgo: 1, picks: 'none' },
    ]);

    const ownStreak = interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ });
    await page.goto('/daily');
    expect((await ownStreak).status).toBe(200);

    const chip = page.getByTestId('daily-streak-chip');
    await expect(chip).toHaveAttribute('data-state', 'blue');
    await expect(page.getByTestId('daily-streak-held')).toHaveText('2');
    await expect(page.getByTestId('daily-streak-run')).toHaveText('0 in a row');
    const banner = page.getByTestId('daily-streak-cold');
    await expect(banner).toContainText('Your streak went cold');
    await expect(banner).toContainText(
      "Yesterday was missed, so it's frozen at 2. You keep the 2. Both answer today to light it back up."
    );
    await expectWeek(page, ['open', 'open', 'open', 'done', 'done', 'missed', 'open']);

    await navigateTo(page, 'partner');
    await expect(page.getByTestId('partner-streak-card')).toHaveAttribute('data-state', 'blue');
    await expect(page.getByTestId('partner-streak-held')).toHaveText('2');
  });

  test('[P1] several missed dates say how many days were missed', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }) => {
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
    await seedPairDays(supabaseAdmin, pair, [
      { daysAgo: 3, picks: 'both' },
      { daysAgo: 2, picks: 'user' },
      { daysAgo: 1, picks: 'partner' },
    ]);

    const ownStreak = interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ });
    await page.goto('/daily');
    expect((await ownStreak).status).toBe(200);

    await expect(page.getByTestId('daily-streak-chip')).toHaveAttribute('data-state', 'blue');
    await expect(page.getByTestId('daily-streak-held')).toHaveText('1');
    await expect(page.getByTestId('daily-streak-cold')).toContainText(
      "The last 2 days were missed, so it's frozen at 1. You keep the 1."
    );
    await expectWeek(page, ['open', 'open', 'open', 'done', 'missed', 'missed', 'open']);
  });

  test("[P1] a saved blue streak shown a week later names no day in the cold banner, and the server's own answer names it again", async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    await page.setViewportSize(PHONE_VIEWPORT);
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
    await seedPairDays(supabaseAdmin, pair, [
      { daysAgo: 3, picks: 'both' },
      { daysAgo: 2, picks: 'both' },
      { daysAgo: 1, picks: 'none' },
    ]);
    const banner = page.getByTestId('daily-streak-cold');
    const frozenAtTwo =
      "missed, so it's frozen at 2. You keep the 2. Both answer today to light it back up.";

    await log.step("The server's own answer names the missed day, and is saved");
    const ownStreak = interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ });
    await page.goto('/daily');
    expect((await ownStreak).status).toBe(200);
    await expect(banner).toContainText(`Yesterday was ${frozenAtTwo}`);
    const saved = await recurseUntil(
      () => savedLocalCopy<CoupleStreak>(page, 'daily-streak'),
      (copy) => {
        expect(copy).toMatchObject({ today_state: 'blue', held: 2, missed: 1 });
        expect(copy?.calendar_week).toHaveLength(7);
      }
    );

    await log.step('Streak reads fail from here on, and the saved streak is a week old');
    // After a reload under the route no streak read is left that could answer and save again.
    const aborted = await abortReads(page, COUPLE_STREAK_READ);
    const abortedAtReload = countAtNextDocument(page, aborted);
    await page.reload();
    await readsPast(aborted, await abortedAtReload);
    // The streak the server would have answered seven days ago, with the tag it was saved with.
    const weekOld = {
      ...saved!,
      week: aWeekEarlier(saved!.week),
      calendar_week: aWeekEarlier(saved!.calendar_week!),
    };
    await writeSavedCopy(page, 'daily-streak', weekOld);
    expect(await savedLocalCopy<CoupleStreak>(page, 'daily-streak')).toEqual(weekOld);

    await log.step('Daily opens on the saved streak: a day was missed, and none is named');
    const abortedAtOpening = countAtNextDocument(page, aborted);
    await page.reload();
    await readsPast(aborted, await abortedAtOpening);
    await expect(page.getByTestId('daily-streak-chip')).toHaveAttribute('data-state', 'blue');
    await expect(page.getByTestId('daily-streak-held')).toHaveText('2');
    // Premise: the missed date is no longer one of the seven dates shown.
    await expectWeek(page, ['open', 'open', 'open', 'open', 'open', 'open', 'open']);
    await expect(banner).toContainText('Your streak went cold');
    await expect(banner).toContainText(`A day was ${frozenAtTwo}`);
    await expect(banner).not.toContainText('Yesterday');
    await page.screenshot({ path: testInfo.outputPath('cold-banner-names-no-day.png') });

    await log.step('The streak read answers again: the banner names yesterday');
    await page.unroute(COUPLE_STREAK_READ);
    const reread = observeReadAfterNavigation(page, { method: 'POST', url: COUPLE_STREAK_READ });
    await page.reload();
    expect((await reread).status).toBe(200);
    await expect(banner).toContainText(`Yesterday was ${frozenAtTwo}`);
  });

  test.describe('after a pick queued offline', () => {
    test("[P1] the drain's send lights the chip up without a reload", async ({
      page,
      supabaseAdmin,
      interceptNetworkCall,
      cleanup,
    }) => {
      const pair = await resolveWorkerPairIds(supabaseAdmin);
      await clearPairDays(supabaseAdmin, pair);
      cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
      await seedPairDays(supabaseAdmin, pair, [
        { daysAgo: 1, picks: 'both' },
        { daysAgo: 0, picks: 'partner' },
      ]);

      await log.step('The worker opens Daily: the partner has picked, the chip is grey at 1');
      const ownDay = interceptNetworkCall({ method: 'POST', url: DAILY_DAY_READ });
      const ownStreak = interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ });
      await page.goto('/daily');
      expect((await ownDay).status).toBe(200);
      expect((await ownStreak).status).toBe(200);
      const chip = page.getByTestId('daily-streak-chip');
      await expect(chip).toHaveAttribute('data-state', 'grey');
      await expect(page.getByTestId('daily-streak-held')).toHaveText('1');
      await expect(page.getByTestId('daily-partner-status')).toContainText('has picked');

      await log.step('Offline, the worker picks: queued, the chip is unchanged');
      await goOffline(page, true);
      await page.getByTestId('daily-option-this').click();
      await page.getByTestId('daily-send-pick').click();
      await expect(page.getByTestId('daily-pick-queued')).toBeVisible();
      await expect(chip).toHaveAttribute('data-state', 'grey');
      await expect(page.getByTestId('daily-streak-held')).toHaveText('1');

      await log.step("Back online, the drain sends the pick and the chip shows the server's 2");
      const ownPick = interceptNetworkCall({ method: 'POST', url: DAILY_PICK_SEND });
      const rereadStreak = interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ });
      await goOffline(page, false);
      expect((await ownPick).status).toBe(200);
      expect((await rereadStreak).status).toBe(200);

      await expect(chip).toHaveAttribute('data-state', 'orange');
      await expect(page.getByTestId('daily-streak-held')).toHaveText('2');
      await expect(page.getByTestId('daily-streak-run')).toHaveText('2 in a row');
      await expect(page.getByTestId('daily-pick-queued')).toHaveCount(0);
    });
  });
});
