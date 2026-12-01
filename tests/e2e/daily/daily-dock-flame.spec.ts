/**
 * E2E: the dock's Daily flame shows the streak's state (story 13.3).
 *
 * Every test runs on this worker's own pooled pair, unstubbed: the server
 * counts, the dock shows. The pair's days are seeded with `seedPairDays` after
 * `clearPairDays` and cleared again at teardown. Nothing here links, unlinks or
 * resets an account.
 *
 * A. The worker answered today and is on Home: no `data-flame`. The partner
 *    answers in a second browser and the worker's Daily button turns orange
 *    with no reload, and stays orange with Daily selected.
 * B. Done, done, missed: the button is blue on Home and on Daily; the chip, the
 *    Partner card and the strip's missed date hold a flame and no snowflake; a
 *    reload with no streak answer, then offline, still shows it blue from the
 *    saved copy.
 * C. No days: the plain flame, no `data-flame`.
 * D. Yesterday and today done: the strip's done dates are filled orange flames,
 *    today an orange outline, and the Partner card a filled orange flame.
 *
 * B and D save a picture of each new streak look (the strips and the Partner
 * card, owner 2026-11-30: flames with no circles) under the test's output
 * folder, for the review to open.
 *
 * Listeners, read trackers and aborted routes are attached before the
 * navigation they observe. The file keeps trace and video off for the offline
 * step.
 */
import { getStorageStatePath } from '@seontechnologies/playwright-utils/auth-session';
import { interceptNetworkCall as observeOn } from '@seontechnologies/playwright-utils/intercept-network-call';
import { log } from '@seontechnologies/playwright-utils';
import type { Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import {
  clearPairDays,
  readPairDayWriter,
  seedPairDays,
} from '../../support/factories/daily-question';
import { resolveWorkerPairIds } from '../../support/factories/events';
import { closeContext } from '../../support/fixtures/cleanup';
import { abortReads } from '../../support/helpers/abort-reads';
import { isoDateDaysFromNow, waitClearOfDailyTurns } from '../../support/helpers/events';
import { savedLocalCopy } from '../../support/helpers/local-copy';
import { navigateTo } from '../../support/helpers/navigation';
import { goOffline } from '../../support/helpers/offline';
import { recurseUntil } from '../../support/helpers/recurse';
import {
  COUPLE_STREAK_READ,
  DAILY_DAY_READ,
  DAILY_PICK_SEND,
  SECOND_CONTEXT_READ_TIMEOUT,
} from '../../support/helpers/reads';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

// Tracing corrupts when the context goes offline (see network-status.spec.ts);
// `use` cannot sit in a describe group, so the whole file runs without it.
test.use({ trace: 'off', video: 'off' });

/**
 * The positive signal before an absence check: the streak answer reached the
 * store and the copy.
 */
async function expectStreakSaved(page: Page): Promise<void> {
  await recurseUntil(
    async () => await savedLocalCopy(page, 'daily-streak'),
    (saved) => {
      expect(saved).not.toBeNull();
    }
  );
}

test.describe('Dock Daily flame', () => {
  test.describe.configure({ timeout: 120_000 });

  test.beforeEach(async ({ page }) => {
    await dismissWelcomeSplash(page);
  });

  test("[P0] the partner's answer turns the flame orange on Home with no reload", async ({
    page,
    browser,
    baseURL,
    supabaseAdmin,
    authOptions,
    partnerUserIdentifier,
    partnerAuthToken,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    // Side effect: writes the partner identity's storage-state file.
    expect(partnerAuthToken).not.toBe('');

    await waitClearOfDailyTurns(testInfo);
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
    await seedPairDays(supabaseAdmin, pair, [{ daysAgo: 0, picks: 'user' }]);

    const partnerContext = await browser.newContext({
      storageState: getStorageStatePath({ ...authOptions, userIdentifier: partnerUserIdentifier }),
      baseURL,
    });
    cleanup.defer('close the partner context', () => closeContext(partnerContext));
    const partnerPage = await partnerContext.newPage();
    await dismissWelcomeSplash(partnerPage);

    await log.step('The worker is on Home with only their own answer in: a plain flame');
    const ownStreak = interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ });
    await page.goto('/');
    expect((await ownStreak).status).toBe(200);
    await expectStreakSaved(page);
    const daily = page.getByTestId('nav-daily');
    await expect(daily).toBeVisible();
    await expect(daily).not.toHaveAttribute('data-flame');

    await log.step('The partner opens Daily and answers in the second browser');
    const partnerDay = observeOn({
      page: partnerPage,
      method: 'POST',
      url: DAILY_DAY_READ,
      timeout: SECOND_CONTEXT_READ_TIMEOUT,
    });
    await partnerPage.goto('/daily');
    expect((await partnerDay).status).toBe(200);
    await partnerPage.getByTestId('daily-option-that').click();
    const partnerPick = observeOn({
      page: partnerPage,
      method: 'POST',
      url: DAILY_PICK_SEND,
      timeout: SECOND_CONTEXT_READ_TIMEOUT,
    });
    await partnerPage.getByTestId('daily-send-pick').click();
    expect((await partnerPick).status).toBe(200);

    await log.step("The worker's Daily button turns orange without a reload");
    await expect(daily).toHaveAttribute('data-flame', 'orange');
    await expect(daily.locator('svg')).toHaveClass(/fill-current/);
    await expect(daily.locator('svg')).toHaveClass(/text-fire/);

    await log.step('It stays orange with Daily selected');
    await navigateTo(page, 'daily');
    await expect(daily).toHaveAttribute('aria-current', 'page');
    await expect(daily).toHaveAttribute('data-flame', 'orange');
  });

  test('[P0] a frozen streak shows a blue flame, never a snowflake, and keeps it offline', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    await waitClearOfDailyTurns(testInfo);
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
    await seedPairDays(supabaseAdmin, pair, [
      { daysAgo: 3, picks: 'both' },
      { daysAgo: 2, picks: 'both' },
      { daysAgo: 1, picks: 'none' },
    ]);

    // The strips show the calendar week, Sunday to Saturday: on a Sunday yesterday's
    // missed date is in last week's strip and none shows.
    const missedInWeek = new Date().getDay() === 0 ? 0 : 1;

    await log.step('Home: the Daily button is a blue flame');
    const ownStreak = interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ });
    await page.goto('/');
    expect((await ownStreak).status).toBe(200);
    const daily = page.getByTestId('nav-daily');
    await expect(daily).toHaveAttribute('data-flame', 'blue');
    await expect(daily.locator('svg')).toHaveClass(/fill-current/);
    await expect(daily.locator('svg')).toHaveClass(/text-cold/);

    await log.step('Daily: still blue, and the chip and the missed date hold a flame');
    await navigateTo(page, 'daily');
    await expect(daily).toHaveAttribute('aria-current', 'page');
    await expect(daily).toHaveAttribute('data-flame', 'blue');
    const chip = page.getByTestId('daily-streak-chip');
    await expect(chip).toHaveAttribute('data-state', 'blue');
    await expect(chip.locator('svg.lucide-flame')).toHaveCount(1);
    const missed = page.locator('[data-testid="daily-streak-day"][data-state="missed"]');
    await expect(missed).toHaveCount(missedInWeek);
    await expect(missed.locator('svg.lucide-flame')).toHaveCount(missedInWeek);
    await expect(page.locator('svg.lucide-snowflake')).toHaveCount(0);
    if (missedInWeek > 0) {
      await expect(missed.locator('svg')).toHaveClass(/fill-current/);
      await expect(missed.locator('svg')).toHaveClass(/text-cold/);
    }
    const dailyToday = page.locator('[data-testid="daily-streak-day"][data-today="true"] svg');
    await expect(dailyToday).toHaveClass(/lucide-flame/);
    await expect(dailyToday).toHaveClass(/text-ash-ink/);
    await expect(dailyToday).not.toHaveClass(/fill-current/);
    await page
      .getByTestId('daily-streak-week')
      .screenshot({ path: testInfo.outputPath('daily-week-strip-frozen.png') });

    await log.step('Partner: the card tile and its missed date hold a flame');
    await navigateTo(page, 'partner');
    const card = page.getByTestId('partner-streak-card');
    await expect(card).toHaveAttribute('data-state', 'blue');
    await expect(page.getByTestId('partner-streak-icon').locator('svg.lucide-flame')).toHaveCount(
      1
    );
    await expect(
      page.locator('[data-testid="partner-streak-day"][data-state="missed"] svg.lucide-flame')
    ).toHaveCount(missedInWeek);
    await expect(page.locator('svg.lucide-snowflake')).toHaveCount(0);
    const frozenIcon = page.getByTestId('partner-streak-icon').locator('svg');
    await expect(frozenIcon).toHaveClass(/fill-current/);
    await expect(frozenIcon).toHaveClass(/text-cold/);
    await card.screenshot({ path: testInfo.outputPath('partner-card-frozen.png') });

    await log.step('The streak is saved, then a reload gets no answer and the device goes offline');
    await navigateTo(page, 'home');
    await recurseUntil(
      async () => (await savedLocalCopy<{ held: number }>(page, 'daily-streak'))?.held ?? null,
      (saved) => {
        expect(saved).toBe(2);
      }
    );
    const aborted = await abortReads(page, COUPLE_STREAK_READ);
    // The last code start-up fetches: the closed photo-upload sheet, mounted once the
    // dock shows. Offline before it arrives, its failed import replaces the whole app.
    const photoUploadCode = page.waitForResponse((response) =>
      /\/PhotoUpload[^/]*\.(tsx|js)(\?|$)/.test(response.url())
    );
    await page.reload();
    await recurseUntil(
      async () => aborted.count(),
      (count) => {
        expect(count).toBeGreaterThan(0);
      }
    );
    await expect(page.getByTestId('nav-daily')).toHaveAttribute('data-flame', 'blue');
    expect((await photoUploadCode).status()).toBeLessThan(400);
    await goOffline(page, true);

    await log.step('The flame is still blue, from the saved copy');
    await expect(page.getByTestId('nav-daily')).toHaveAttribute('data-flame', 'blue');
  });

  test('[P1] with no days seeded the flame stays plain', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }) => {
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));

    const ownStreak = interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ });
    await page.goto('/');
    expect((await ownStreak).status).toBe(200);
    await expectStreakSaved(page);

    const daily = page.getByTestId('nav-daily');
    await expect(daily).toBeVisible();
    await expect(daily).not.toHaveAttribute('data-flame');
    await expect(daily.locator('svg')).not.toHaveClass(/fill-current/);
  });

  test('[P1] done dates are filled orange flames and today an orange outline once both answer', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    await waitClearOfDailyTurns(testInfo);
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
    await seedPairDays(supabaseAdmin, pair, [
      { daysAgo: 1, picks: 'both' },
      { daysAgo: 0, picks: 'both' },
    ]);
    const ownIsWriter =
      (await readPairDayWriter(supabaseAdmin, pair, isoDateDaysFromNow(0, new Date()))) ===
      pair.userId;

    // On a Sunday yesterday is in last week's strip.
    const doneBeforeToday = new Date().getDay() === 0 ? 0 : 1;

    const ownStreak = interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ });
    await page.goto('/');
    expect((await ownStreak).status).toBe(200);
    await expect(page.getByTestId('nav-daily')).toHaveAttribute('data-flame', 'orange');

    await log.step('Partner: the card is a filled orange flame with no circle');
    await navigateTo(page, 'partner');
    const card = page.getByTestId('partner-streak-card');
    await expect(card).toHaveAttribute('data-state', 'orange');
    const icon = page.getByTestId('partner-streak-icon').locator('svg');
    await expect(icon).toHaveClass(/lucide-flame/);
    await expect(icon).toHaveClass(/fill-current/);
    await expect(icon).toHaveClass(/text-fire/);
    await card.screenshot({ path: testInfo.outputPath('partner-card-done.png') });

    // Daily goes last: with both answered it opens the write-a-question card for
    // the day's writer, which covers the dock and the strip; "No thanks" closes it
    // for the picture.
    await log.step('Daily: yesterday is a filled orange flame, today an orange outline');
    await navigateTo(page, 'daily');
    await expect(page.getByTestId('daily-streak-chip')).toHaveAttribute('data-state', 'orange');
    const dailyToday = page.locator('[data-testid="daily-streak-day"][data-today="true"]');
    await expect(dailyToday).toHaveAttribute('data-state', 'done');
    await expect(dailyToday.locator('svg')).toHaveClass(/lucide-flame/);
    await expect(dailyToday.locator('svg')).toHaveClass(/text-fire/);
    await expect(dailyToday.locator('svg')).not.toHaveClass(/fill-current/);
    const doneBefore = page.locator(
      '[data-testid="daily-streak-day"][data-state="done"]:not([data-today]) svg'
    );
    await expect(doneBefore).toHaveCount(doneBeforeToday);
    if (doneBeforeToday > 0) {
      await expect(doneBefore).toHaveClass(/lucide-flame/);
      await expect(doneBefore).toHaveClass(/fill-current/);
      await expect(doneBefore).toHaveClass(/text-fire/);
    }
    await expect(page.getByTestId('daily-streak-week').locator('svg.lucide-check')).toHaveCount(0);
    if (ownIsWriter) {
      await page.getByTestId('daily-write-decline').click();
      await expect(page.getByTestId('daily-write-decline')).toBeHidden();
    }
    await page
      .getByTestId('daily-streak-week')
      .screenshot({ path: testInfo.outputPath('daily-week-strip-done.png') });
  });
});
