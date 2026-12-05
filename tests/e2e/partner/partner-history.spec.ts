/**
 * E2E: See all opens every past question with the running count (epic
 * streak-and-partner-page, story 7.8).
 *
 * Runs on this worker's own pooled pair, unstubbed. 35 finished days are seeded
 * (`seedPairDays`, daysAgo 1 to 35, both picks, always `this`, so every day is
 * Same and the streak counts `same` 35 of `done` 35). The history page at
 * `/partner/history` is a page of the Partner view: the URL changes, the dock
 * keeps Partner lit, and the app header gives way to the page's own bar.
 *
 * The last test starts the app again with all 35 days saved on the device and
 * opens the page at day 33, as a reply's question box does: the server's first
 * page (the newest 30) must not take that row away (DW-638).
 *
 * The pair's days are cleared before each test and again at teardown; nothing
 * here links, unlinks or resets an account.
 */
import type { Page } from '@playwright/test';
import { log } from '@seontechnologies/playwright-utils';
import { test, expect } from '../../support/merged-fixtures';
import {
  clearPairDays,
  readPairDayIdsByDate,
  readPairQuestionsByDay,
  seedPairDays,
} from '../../support/factories/daily-question';
import { resolveWorkerPairIds } from '../../support/factories/events';
import { holdReads, readsPast } from '../../support/helpers/abort-reads';
import { waitClearOfDailyTurns } from '../../support/helpers/events';
import { savedDoneDayCount } from '../../support/helpers/local-copy';
import { homeShown } from '../../support/helpers/love-notes-first-frame';
import { emulateSideColumn } from '../../support/helpers/love-notes-thread';
import { COUPLE_STREAK_READ, DAILY_HISTORY_READ } from '../../support/helpers/reads';
import { recurseUntil } from '../../support/helpers/recurse';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

const DAYS = 35;
const FIRST_PAGE = 30;
/** A seeded day older than the newest 30: the server's first page does not hold it. */
const OLDER_DAYS_AGO = 33;

type Fixtures = Parameters<Parameters<typeof test>[2]>[0];

/** Clears and seeds the worker pair's 35 finished days; clears again at teardown. */
async function seedHistory({ supabaseAdmin, cleanup }: Pick<Fixtures, 'supabaseAdmin' | 'cleanup'>) {
  const pair = await resolveWorkerPairIds(supabaseAdmin);
  await clearPairDays(supabaseAdmin, pair);
  cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
  await seedPairDays(
    supabaseAdmin,
    pair,
    Array.from({ length: DAYS }, (_, index) => ({ daysAgo: index + 1, picks: 'both' as const }))
  );
  return readPairQuestionsByDay(supabaseAdmin, pair);
}

async function historyLength(page: Page): Promise<number> {
  return page.evaluate(() => window.history.length);
}

test.describe('Partner history page', () => {
  test.beforeEach(async ({ page }) => {
    await dismissWelcomeSplash(page);
  });

  test('[P0] See all opens every past question, newest first, 30 at a time', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    test.setTimeout(120_000);
    await waitClearOfDailyTurns(testInfo);
    const questions = await seedHistory({ supabaseAdmin, cleanup });
    expect(questions).toHaveLength(DAYS);

    await log.step('The worker opens Partner and taps See all');
    const ownStreak = interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ });
    const ownHistory = interceptNetworkCall({ method: 'POST', url: DAILY_HISTORY_READ });
    await page.goto('/partner');
    expect((await ownStreak).status).toBe(200);
    expect((await ownHistory).status).toBe(200);

    const before = await historyLength(page);
    await page.getByTestId('partner-past-questions-see-all').click();

    await expect(page).toHaveURL(/\/partner\/history$/);
    expect(await historyLength(page)).toBe(before + 1);
    await expect(page.getByTestId('partner-history-title')).toHaveText('Past questions');
    await expect(page.getByTestId('app-header')).toHaveCount(0);
    await expect(page.getByTestId('nav-partner')).toHaveAttribute('aria-current', 'page');
    await expect(page.getByTestId('partner-history-summary')).toHaveText(
      `Same pick on ${DAYS} of your ${DAYS} days`
    );

    await log.step('30 rows show newest first; scrolling to the end shows all 35');
    const rows = page.getByTestId('partner-history-row');
    await expect(rows).toHaveCount(FIRST_PAGE);
    for (const index of [0, 1, FIRST_PAGE - 1]) {
      const q = questions[index];
      await expect(rows.nth(index).getByTestId('partner-history-question')).toHaveText(
        `${q.this} or ${q.that}?`
      );
      await expect(rows.nth(index)).toHaveAttribute('data-same', 'true');
      await expect(rows.nth(index).getByTestId('partner-history-mine')).toHaveText(
        `You: ${q.this}`
      );
      await expect(rows.nth(index).getByTestId('partner-history-mark')).toHaveText('Same');
    }

    await page.getByTestId('partner-history-sentinel').scrollIntoViewIfNeeded();
    await expect(rows).toHaveCount(DAYS);
    const last = questions[DAYS - 1];
    await expect(rows.last().getByTestId('partner-history-question')).toHaveText(
      `${last.this} or ${last.that}?`
    );
  });

  test('[P0] the back arrow and the browser back both return to the Partner page', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    test.setTimeout(120_000);
    await waitClearOfDailyTurns(testInfo);
    await seedHistory({ supabaseAdmin, cleanup });

    const ownStreak = interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ });
    await page.goto('/partner');
    expect((await ownStreak).status).toBe(200);
    await expect(page.getByTestId('partner-streak-card')).toBeVisible();

    await log.step('See all, then the arrow');
    await page.getByTestId('partner-past-questions-see-all').click();
    await expect(page.getByTestId('partner-history-title')).toBeVisible();
    await page.getByTestId('partner-history-back').click();
    await expect(page).toHaveURL(/\/partner$/);
    await expect(page.getByTestId('partner-streak-card')).toBeVisible();
    await expect(page.getByTestId('partner-history')).toHaveCount(0);
    await expect(page.getByTestId('app-header')).toBeVisible();

    await log.step('See all, then the browser back');
    await page.getByTestId('partner-past-questions-see-all').click();
    await expect(page.getByTestId('partner-history-title')).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/partner$/);
    await expect(page.getByTestId('partner-streak-card')).toBeVisible();
    await expect(page.getByTestId('partner-history')).toHaveCount(0);
  });

  test('[P1] a reload on the history page keeps it, and its arrow lands on /partner without leaving the app', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    test.setTimeout(120_000);
    await waitClearOfDailyTurns(testInfo);
    await seedHistory({ supabaseAdmin, cleanup });

    const ownStreak = interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ });
    await page.goto('/partner/history');
    expect((await ownStreak).status).toBe(200);

    await expect(page.getByTestId('partner-history-title')).toBeVisible();
    await expect(page.getByTestId('partner-history-row')).toHaveCount(FIRST_PAGE);
    await expect(page.getByTestId('nav-partner')).toHaveAttribute('aria-current', 'page');
    await expect(page.getByTestId('partner-history-summary')).toHaveText(
      `Same pick on ${DAYS} of your ${DAYS} days`
    );

    await log.step('The arrow replaces the entry: same history length, still in the app');
    const length = await historyLength(page);
    await page.getByTestId('partner-history-back').click();
    await expect(page).toHaveURL(/\/partner$/);
    await expect(page.getByTestId('partner-streak-card')).toBeVisible();
    expect(await historyLength(page)).toBe(length);
  });

  test('[P1] after a start with every day saved, a jump to a question older than the newest 30 keeps its row when the first page answers', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    test.setTimeout(120_000);
    await waitClearOfDailyTurns(testInfo);
    const questions = await seedHistory({ supabaseAdmin, cleanup });
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    const older = questions[OLDER_DAYS_AGO - 1];
    const olderId = (await readPairDayIdsByDate(supabaseAdmin, pair))[older.day];
    expect(olderId, `premise: day ${OLDER_DAYS_AGO} is seeded`).toBeTruthy();

    await log.step('Partner opened online once saves all 35 days: the first page, then the fill');
    const ownStreak = interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ });
    await page.goto('/partner');
    expect((await ownStreak).status).toBe(200);
    await recurseUntil(
      () => savedDoneDayCount(page, pair.partnerId),
      (count) => {
        expect(count).toBe(DAYS);
      }
    );

    await log.step(
      'A new start on Home lays the 35 saved days on the list; the history read is held'
    );
    const firstPage = await holdReads(page, DAILY_HISTORY_READ);
    await page.goto('/');
    await homeShown(page);
    expect(
      await page.evaluate(() => window.__APP_STORE__?.getState().dailyHistory?.length ?? null),
      'premise: start-up laid every saved day on the list'
    ).toBe(DAYS);

    await log.step(
      `Past questions is opened at day ${OLDER_DAYS_AGO}, as a reply's question box opens it`
    );
    await page.evaluate(
      (scrollToDay) =>
        window.__APP_STORE__?.getState().openPartnerPage('history', { scrollToDay }),
      { dayId: olderId, day: older.day }
    );
    await expect(page).toHaveURL(/\/partner\/history$/);
    const row = page.locator(`[data-day-id="${olderId}"]`);
    await expect(row).toBeInViewport();
    // The jump is done, from the saved list: the first page is asked for and has not answered.
    await recurseUntil(
      () => page.evaluate(() => window.__APP_STORE__?.getState().partnerHistoryTarget ?? null),
      (target) => {
        expect(target).toBeNull();
      }
    );
    await readsPast(firstPage, 0);
    expect(
      await page.evaluate(() => window.__APP_STORE__?.getState().dailyHistoryLoading ?? null),
      'premise: the first page has not answered yet'
    ).toBe(true);
    // From here every read of an older page (its body names `before`) is held for good:
    // a list cut to the newest 30 would page the older rows back in under the reader and
    // hide that it had lost them. A first-page read goes on to the hold above, so it is
    // answered once that is released: the Partner view asks for the first page a second
    // time when its Realtime channel joins, at no fixed moment, and a newer first-page
    // read left unanswered would keep the list loading for good.
    // playwright-utils deviation: a request held open by its body has no interceptNetworkCall form, and holdReads holds every request to the URL.
    await page.route(DAILY_HISTORY_READ, (route) => {
      if (!(route.request().postData() ?? '').includes('"before"')) return route.fallback();
    });

    await log.step(
      "The server's first page answers: all 35 rows stay and the row is still in view"
    );
    firstPage.release();
    await recurseUntil(
      () => page.evaluate(() => window.__APP_STORE__?.getState().dailyHistoryLoading ?? null),
      (loading) => {
        expect(loading).toBe(false);
      }
    );
    const rows = page.getByTestId('partner-history-row');
    await expect(rows).toHaveCount(DAYS);
    await expect(row).toBeInViewport();
    await expect(row.getByTestId('partner-history-question')).toHaveText(
      `${older.this} or ${older.that}?`
    );
    await expect(rows.first().getByTestId('partner-history-question')).toHaveText(
      `${questions[0].this} or ${questions[0].that}?`
    );
    await expect(page.getByTestId('partner-history-error')).toHaveCount(0);
  });

  for (const form of ['column', 'bottom'] as const) {
    test(`[P1] in the ${form} form the dock lights Partner on the history page`, async ({
      page,
      supabaseAdmin,
      interceptNetworkCall,
      cleanup,
    }, testInfo) => {
      test.setTimeout(120_000);
      await waitClearOfDailyTurns(testInfo);
      await seedHistory({ supabaseAdmin, cleanup });

      if (form === 'column') {
        // The iPhone Duo's 84pt side column, as `env(safe-area-inset-left)`.
        await emulateSideColumn(page, 'left');
      }

      const ownStreak = interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ });
      await page.goto('/partner');
      expect((await ownStreak).status).toBe(200);
      await page.getByTestId('partner-past-questions-see-all').click();

      await expect(page.getByTestId('partner-history-title')).toBeVisible();
      await expect(page.getByTestId('nav-dock')).toHaveAttribute('data-form', form);
      await expect(page.getByTestId('nav-partner')).toHaveAttribute('aria-current', 'page');
      await expect(page.getByTestId('partner-history-back')).toBeVisible();
    });
  }
});
