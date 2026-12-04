/**
 * Epic 12, story 12.3: the bell's pinned line, "You haven't answered today's
 * question".
 *
 * The line is derived on the device from the shown day and the pick queue, not
 * stored: no server row, no push, never a bell line, never in Old.
 *
 * A. Real clock, this worker's pair with no days: on Home the line is first in
 *    New with its dot, and the bell has its dot. Opening and closing the list
 *    keeps both, a tap opens /daily and both stay, and a reload keeps them. A
 *    second context of the same user shows the line. Answering on Daily removes
 *    the line and the bell dot at once and Old never holds it; the second context
 *    still shows it until a reload, then not.
 * B. Offline on Daily a pick is queued (no `submit_daily_pick` request): the line
 *    and the dot go at once and stay gone after the queue is sent online.
 * C. A page clock five minutes before the live day's local midnight (behind real
 *    time, never ahead): the server's day is then the device's tomorrow, so no
 *    line; once the clock crosses 00:00:05 the line and the bell dot appear with
 *    no reload, and no request went to an Edge Function (no push).
 * D. A throwaway account with no partner has no line.
 *
 * The pool tests use this worker's own pair and clear its days and bell items
 * before and after; nothing here links, unlinks or resets an account.
 */
import type { Page } from '@playwright/test';
import { getStorageStatePath } from '@seontechnologies/playwright-utils/auth-session';
import { interceptNetworkCall as observeOn } from '@seontechnologies/playwright-utils/intercept-network-call';
import { log } from '@seontechnologies/playwright-utils';
import { test, expect } from '../../support/merged-fixtures';
import { clearPairDaysAndBellItems, readPairDayWriter } from '../../support/factories/daily-question';
import { resolveWorkerPairIds } from '../../support/factories/events';
import { closeContext } from '../../support/fixtures/cleanup';
import { closeAfterPickSheet } from '../../support/helpers/after-pick-sheet';
import { clockBeforeMidnight, CROSSING_LEAD_MINUTES } from '../../support/helpers/events';
import { goOffline } from '../../support/helpers/offline';
import { observeReadAfterNavigation } from '../../support/helpers/read-after-navigation';
import {
  DAILY_DAY_READ,
  DAILY_PICK_SEND,
  SECOND_CONTEXT_READ_TIMEOUT,
} from '../../support/helpers/reads';
import { trackReads } from '../../support/helpers/request-tracker';
import { createThrowaway, signIn } from '../../support/helpers/throwaway-account';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

// Tracing corrupts when the context goes offline (see network-status.spec.ts).
test.use({ trace: 'off', video: 'off' });

const GET_DAILY_DAY_PATH = '/rest/v1/rpc/get_daily_day';
const SUBMIT_DAILY_PICK_PATH = '/rest/v1/rpc/submit_daily_pick';
const PINNED_TEXT = "You haven't answered today's question";

const bell = (page: Page) => page.getByTestId('nav-notifications');
const bellDot = (page: Page) => page.getByTestId('nav-notifications-dot');
const pinnedLine = (page: Page) => page.getByTestId('notification-pinned-line');
const pinnedDot = (page: Page) => page.getByTestId('notification-pinned-dot');

async function openBell(page: Page) {
  await bell(page).click();
  await expect(page.getByTestId('notifications-list')).toBeVisible();
}

async function closeBell(page: Page) {
  await page.getByTestId('notifications-catcher').click();
  await expect(page.getByTestId('notifications-list')).toBeHidden();
}

/** The store holds an answer for the day (a read has settled), whatever its state. */
async function dayIsShown(page: Page) {
  await expect
    .poll(() => page.evaluate(() => window.__APP_STORE__?.getState().dailyDay?.status ?? null))
    .not.toBeNull();
}

test.describe('Notification bell: the pinned Daily line', () => {
  test.describe.configure({ timeout: 120_000 });

  test('[P0] 12.3-E2E-001 the line is first in New with its dot, survives opening, a tap on it and a reload, goes when the question is answered, and another session drops it after a reload', async ({
    page,
    browser,
    baseURL,
    authOptions,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }) => {
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    await clearPairDaysAndBellItems(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days and bell items", () => clearPairDaysAndBellItems(supabaseAdmin, pair));
    await dismissWelcomeSplash(page);

    await log.step('GIVEN: today is unanswered, the user is on Home');
    await page.goto('/');
    await expect(bellDot(page)).toBeVisible();

    await log.step('THEN: the line is first in New with its own dot');
    await openBell(page);
    await expect(page.getByTestId('notifications-tab-new')).toHaveAttribute('aria-selected', 'true');
    await expect(pinnedLine(page)).toHaveText(PINNED_TEXT);
    await expect(pinnedDot(page)).toBeVisible();
    await expect(page.getByRole('tabpanel').locator(':scope > *').first()).toHaveAttribute(
      'data-testid',
      'notification-pinned-line'
    );
    await expect(page.getByTestId('notification-line')).toHaveCount(0);

    await log.step('AND: opening, switching tabs and closing clear nothing, and Old never holds it');
    await page.getByTestId('notifications-tab-old').click();
    await expect(page.getByText('No earlier notifications')).toBeVisible();
    await expect(pinnedLine(page)).toHaveCount(0);
    await page.getByTestId('notifications-tab-new').click();
    await closeBell(page);
    await expect(bellDot(page)).toBeVisible();
    await openBell(page);
    await expect(pinnedLine(page)).toBeVisible();

    await log.step('WHEN: the user taps the line: Daily opens, the line and both dots stay');
    await pinnedLine(page).click();
    await expect(page).toHaveURL(/\/daily$/);
    await expect(page.getByTestId('notifications-list')).toBeHidden();
    await expect(page.getByTestId('daily-question')).toBeVisible();
    await expect(bellDot(page)).toBeVisible();
    await openBell(page);
    await expect(pinnedLine(page)).toBeVisible();
    await expect(pinnedDot(page)).toBeVisible();
    await closeBell(page);

    await log.step('AND: a reload keeps them');
    // Armed before the reload: the saved day draws the dot and the line at once,
    // so they are checked only once the store holds the reloaded page's own answer.
    // Daily re-reads the day on every channel join, so the read is the loaded
    // document's own, never one the page being left started.
    const reloadRead = observeReadAfterNavigation(page, { method: 'POST', url: DAILY_DAY_READ });
    await page.reload();
    expect((await reloadRead).status).toBe(200);
    await expect
      .poll(() => page.evaluate(() => window.__APP_STORE__?.getState().dailyDayAnswers ?? 0))
      .toBeGreaterThan(0);
    await expect(bellDot(page)).toBeVisible();
    await openBell(page);
    await expect(pinnedLine(page)).toBeVisible();
    await closeBell(page);

    await log.step('AND: a second session of the same user shows the line');
    const secondContext = await browser.newContext({
      storageState: getStorageStatePath(authOptions),
      baseURL,
    });
    cleanup.defer('close the second session', () => closeContext(secondContext));
    const second = await secondContext.newPage();
    await dismissWelcomeSplash(second);
    await second.goto('/');
    await expect(bellDot(second)).toBeVisible();
    await openBell(second);
    await expect(pinnedLine(second)).toBeVisible();
    await closeBell(second);

    await log.step('WHEN: the user answers on Daily');
    const pick = interceptNetworkCall({ method: 'POST', url: DAILY_PICK_SEND });
    await page.getByTestId('daily-option-this').click();
    await page.getByTestId('daily-send-pick').click();
    expect((await pick).status).toBe(200);

    await log.step('THEN: the line and the bell dot go at once, and Old never holds it');
    await expect(bellDot(page)).toBeHidden();
    await closeAfterPickSheet(page, (await readPairDayWriter(supabaseAdmin, pair)) === pair.userId);
    await openBell(page);
    await expect(pinnedLine(page)).toHaveCount(0);
    await expect(page.getByTestId('notifications-empty')).toHaveText('No new notifications');
    await page.getByTestId('notifications-tab-old').click();
    await expect(pinnedLine(page)).toHaveCount(0);
    await expect(page.getByTestId('notifications-empty')).toHaveText('No earlier notifications');
    await closeBell(page);

    await log.step('AND: the second session shows it until its page is reloaded, then not');
    await expect(bellDot(second)).toBeVisible();
    // Armed before the reload: the page's own read answers with the answered day.
    const secondRead = observeOn({
      page: second,
      method: 'POST',
      url: DAILY_DAY_READ,
      timeout: SECOND_CONTEXT_READ_TIMEOUT,
    });
    await second.reload();
    expect((await secondRead).status).toBe(200);
    await expect(second.getByTestId('app-container')).toBeVisible();
    await expect
      .poll(() =>
        second.evaluate(() => {
          const day = window.__APP_STORE__?.getState().dailyDay;
          return day?.status === 'ok' ? day.snapshot.state : null;
        })
      )
      .toMatch(/^(me|both)$/);
    await expect(bellDot(second)).toBeHidden();
    await openBell(second);
    await expect(pinnedLine(second)).toHaveCount(0);
  });

  test.describe('offline', () => {
    test('[P0] 12.3-E2E-002 a pick queued offline takes the line and the dot away at once, and they stay gone once it is sent', async ({
      page,
      supabaseAdmin,
      interceptNetworkCall,
      cleanup,
    }) => {
      const pair = await resolveWorkerPairIds(supabaseAdmin);
      await clearPairDaysAndBellItems(supabaseAdmin, pair);
      cleanup.defer("clear the pair's daily days and bell items", () => clearPairDaysAndBellItems(supabaseAdmin, pair));
      await dismissWelcomeSplash(page);

      // Attached before the page loads, so a send it never saw start cannot slip by.
      const sends = trackReads(page, SUBMIT_DAILY_PICK_PATH, 'POST');
      const dayRead = interceptNetworkCall({ method: 'POST', url: DAILY_DAY_READ });
      await page.goto('/daily');
      expect((await dayRead).status).toBe(200);
      await expect(page.getByTestId('daily-question')).toBeVisible();
      await expect(bellDot(page)).toBeVisible();

      await log.step('WHEN: the user goes offline and sends a pick');
      await goOffline(page, true);
      await page.getByTestId('daily-option-this').click();
      await page.getByTestId('daily-send-pick').click();
      await expect(page.getByTestId('daily-pick-queued')).toHaveText(
        'Waiting for a connection to send your pick.'
      );

      await log.step('THEN: nothing was sent, and the line and the dot are gone');
      expect(sends.started(), 'no submit_daily_pick request was made offline').toBe(0);
      await expect(bellDot(page)).toBeHidden();
      await openBell(page);
      await expect(pinnedLine(page)).toHaveCount(0);
      await closeBell(page);

      await log.step('AND: they stay gone after the queued pick is sent');
      const sent = interceptNetworkCall({ method: 'POST', url: DAILY_PICK_SEND });
      await goOffline(page, false);
      expect((await sent).status).toBe(200);
      await expect(page.getByTestId('daily-pick-queued')).toHaveCount(0);
      await expect(bellDot(page)).toBeHidden();
      // The send ends in the sheets a first pick meets, which cover the header.
      await closeAfterPickSheet(
        page,
        (await readPairDayWriter(supabaseAdmin, pair)) === pair.userId
      );
      await expect(bellDot(page)).toBeHidden();
      await openBell(page);
      await expect(pinnedLine(page)).toHaveCount(0);
    });
  });

  test('[P1] 12.3-E2E-003 the line appears at the device midnight with no reload and no push', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }) => {
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    await clearPairDaysAndBellItems(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days and bell items", () => clearPairDaysAndBellItems(supabaseAdmin, pair));

    // Five minutes before the live day's local midnight: the clock sits in the
    // PREVIOUS calendar day, behind real time, never ahead of it (a clock ahead
    // makes supabase-js refresh the token).
    const beforeMidnight = clockBeforeMidnight();

    const functionCalls: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname.includes('/functions/v1/')) {
        functionCalls.push(request.url());
      }
    });

    // Attached before the page loads: it counts every day read the page starts.
    const dayReads = trackReads(page, GET_DAILY_DAY_PATH, 'POST');
    await page.clock.install({ time: beforeMidnight });
    await dismissWelcomeSplash(page);
    const dayRead = observeOn({
      page,
      method: 'POST',
      url: DAILY_DAY_READ,
      timeout: SECOND_CONTEXT_READ_TIMEOUT,
    });
    await page.goto('/');
    expect((await dayRead).status).toBe(200);

    await log.step("GIVEN: the server's day is the device's tomorrow, so there is no line yet");
    await dayIsShown(page);
    await expect(bell(page)).toBeVisible();
    await expect(bellDot(page)).toBeHidden();
    await expect.poll(() => dayReads.inFlight()).toBe(0);
    const readsBefore = dayReads.started();

    await log.step('WHEN: the device clock passes midnight');
    // `fastForward` fires each due timer at most once: the 00:00:05 re-read.
    await page.clock.fastForward(CROSSING_LEAD_MINUTES * 60_000 + 10_000);

    await log.step('THEN: the re-read ran on Home, and the line and the bell dot appear with no reload');
    // The 00:00:05 re-read is mounted in App, so it runs on every view.
    await expect.poll(() => dayReads.started()).toBeGreaterThan(readsBefore);
    await expect(bellDot(page)).toBeVisible();
    await openBell(page);
    await expect(pinnedLine(page)).toHaveText(PINNED_TEXT);
    await expect(pinnedDot(page)).toBeVisible();
    await expect(page.getByTestId('notification-line')).toHaveCount(0);
    expect(functionCalls, 'no Edge Function (push) request was made').toEqual([]);
  });

  test('[P1] 12.3-E2E-004 an account with no partner has no line', async ({
    browser,
    baseURL,
    supabaseAdmin,
    cleanup,
  }) => {
    const account = await createThrowaway(supabaseAdmin, cleanup, 'pinned');
    const context = await browser.newContext({ baseURL });
    cleanup.defer('close the throwaway context', () => closeContext(context));
    const page = await context.newPage();
    await dismissWelcomeSplash(page);
    await signIn(page, account);

    // The loaded document's own read: sign-in's day reads are still starting, and
    // one the reload cut off would fail a plain observer with no response.
    const dayRead = observeReadAfterNavigation(page, { method: 'POST', url: DAILY_DAY_READ });
    await page.reload();
    const answer = await dayRead;
    expect(answer.responseJson).toEqual({ status: 'unlinked' });

    await expect(bell(page)).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => window.__APP_STORE__?.getState().dailyDay))
      .toEqual({ status: 'unlinked' });
    await expect(bellDot(page)).toBeHidden();
    await openBell(page);
    await expect(pinnedLine(page)).toHaveCount(0);
    await expect(page.getByTestId('notifications-empty')).toHaveText('No new notifications');
  });
});
