/**
 * Epic 12, story 12.4: the bell says when the partner answered an earlier day's
 * question.
 *
 * `record_daily_pick` accepts only a pick on the day's date in the zone it is
 * sent, within five minutes of now, so a late answer cannot be made by moving a
 * clock back. Two zones 25 hours apart do it instead: the worker's page and
 * stored zone are `Pacific/Kiritimati` (UTC+14) and the partner's context is
 * `Pacific/Pago_Pago` (UTC-11). Neither has daylight saving, so the partner's
 * date is always before the worker's.
 *
 * A. The worker answered the partner's date D-1 and D and the partner answered
 *    D-1 second (that line is written at seed time); the worker also answered
 *    its own date, so no pinned line. The worker sits on Home with the partner
 *    channel joined. The partner answers D through Daily: the worker's New tab
 *    then holds "{partner} answered {Weekday of D}'s question", unread, with the
 *    bell dot, and two late-answer lines with distinct weekdays. A tap on D-1's
 *    line closes the list and opens /partner/history with D-1's row in the
 *    viewport and both picks shown; both late lines are in Old with no dot, the
 *    bell dot stays while the both-answered lines are unread and goes once Daily
 *    is opened from the dock.
 * B. Both contexts in one zone: the partner answers the worker's current
 *    question, "You both answered today's question" arrives and no late-answer
 *    line is in New or Old; a tap on it opens Daily.
 * C. Both answered D-1 (seeded, the worker first): the worker's line reads
 *    "You both answered {Weekday of D-1}'s question", and a tap opens
 *    /partner/history with D-1's row in the viewport, as the late-answer tap
 *    does; the line is then in Old.
 *
 * Listeners attach before sign-in or the navigation they observe. The tests use
 * this worker's own pair and clear its days and bell items before and after,
 * and restore both zones to the host zone; nothing links, unlinks or resets an
 * account.
 */
import type { Page } from '@playwright/test';
import { getStorageStatePath } from '@seontechnologies/playwright-utils/auth-session';
import { interceptNetworkCall as observeOn } from '@seontechnologies/playwright-utils/intercept-network-call';
import { log } from '@seontechnologies/playwright-utils';
import { test, expect } from '../../support/merged-fixtures';
import {
  clearPairDaysAndBellItems,
  pairDaySql,
  replaceZoneSql,
  type SeedPick,
} from '../../support/factories/daily-question';
import { resolveWorkerPairIds, type WorkerPairIds } from '../../support/factories/events';
import { closeContext } from '../../support/fixtures/cleanup';
import { displayNameOf } from '../../support/helpers/display-name';
import { waitClearOfDailyTurns } from '../../support/helpers/events';
import { runPsql } from '../../support/helpers/migration-replay';
import { DAILY_PICK_SEND, SECOND_CONTEXT_READ_TIMEOUT } from '../../support/helpers/reads';
import { MOOD_SUBSCRIBED_LOG } from '../../support/helpers/request-tracker';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

const OWN_ZONE = 'Pacific/Kiritimati';
const OWN_OFFSET = 840;
const PARTNER_ZONE = 'Pacific/Pago_Pago';
const PARTNER_OFFSET = -660;
const NOTIFICATION_LINES_READ = '**/rest/v1/rpc/get_notification_lines';
/**
 * The UTC hours the two zones' days change at: midnight in Pacific/Kiritimati (10:00 UTC)
 * and in Pacific/Pago_Pago (11:00 UTC), fixed all year, as neither zone has daylight saving.
 */
const ZONE_MIDNIGHT_UTC_HOURS = [10, 11];

test.use({ timezoneId: OWN_ZONE });

const bell = (page: Page) => page.getByTestId('nav-notifications');
const bellDot = (page: Page) => page.getByTestId('nav-notifications-dot');
const lateLines = (page: Page) =>
  page.locator('[data-testid="notification-line"][data-kind="daily_late_answer"]');
const bothAnsweredLines = (page: Page) =>
  page.locator('[data-testid="notification-line"][data-kind="daily_both_answered"]');

async function openBell(page: Page) {
  await bell(page).click();
  await expect(page.getByTestId('notifications-list')).toBeVisible();
}

async function closeBell(page: Page) {
  await page.getByTestId('notifications-catcher').click();
  await expect(page.getByTestId('notifications-list')).toBeHidden();
}

/** Today's date in `zone` shifted by `daysBack`, as `YYYY-MM-DD`. */
function zoneDay(zone: string, daysBack = 0): string {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date());
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - daysBack);
  return date.toISOString().slice(0, 10);
}

/** The English long weekday of a `YYYY-MM-DD` date. */
function weekdayOf(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
}

/**
 * The page's partner channel joined (the `SUBSCRIBED` log, printed once, mid-boot):
 * armed before the navigation, so a page whose channel has not joined never
 * misses the broadcast the spec sends next.
 */
function channelJoined(page: Page): Promise<unknown> {
  return page.waitForEvent('console', {
    predicate: (message) => MOOD_SUBSCRIBED_LOG.test(message.text()),
    timeout: 30_000,
  });
}

function pick(userId: string, zone: string, offsetMinutes: number, isSecond: boolean): SeedPick {
  return { userId, at: 'now()', zone, offsetMinutes, isSecond };
}

/** Runs the statements as `postgres` in one transaction (`daily_picks` grants no API role a write). */
async function runSeed(statements: string[]): Promise<void> {
  const result = await runPsql(['begin;', ...statements, 'commit;', ''].join('\n'));
  expect(result.code, result.stderr).toBe(0);
}

/** Both zones back to the host's, as `seedPairDays` stores them. */
async function restoreHostZones(pair: WorkerPairIds): Promise<void> {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const offset = -new Date().getTimezoneOffset();
  await runSeed([
    replaceZoneSql(pair.userId, zone, offset),
    replaceZoneSql(pair.partnerId, zone, offset),
  ]);
}

test.describe('Notification bell: the late-answer line', () => {
  test.describe.configure({ timeout: 150_000 });

  test('[P0] 12.4-E2E-001 the partner answers an earlier day: its line arrives live, a tap opens Past questions at that day and reads both late lines', async ({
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
    await waitClearOfDailyTurns(testInfo, 'UTC', ZONE_MIDNIGHT_UTC_HOURS);
    // Side effect: writes the partner identity's storage-state file.
    expect(partnerAuthToken).not.toBe('');

    const pair = await resolveWorkerPairIds(supabaseAdmin);
    const partnerName = (await displayNameOf(supabaseAdmin, pair.partnerId)) || 'Your partner';
    const partnerDay = zoneDay(PARTNER_ZONE);
    const earlierDay = zoneDay(PARTNER_ZONE, 1);
    const ownDay = zoneDay(OWN_ZONE);
    expect(ownDay > partnerDay, "the worker's date is past the partner's").toBe(true);
    const lineOf = (day: string) => `${partnerName} answered ${weekdayOf(day)}'s question`;

    await log.step("GIVEN: the worker answered D-1, D and its own day, and the partner answered D-1 second");
    await clearPairDaysAndBellItems(supabaseAdmin, pair);
    cleanup.defer("clear the pair's days and bell items, and restore both zones", async () => {
      await clearPairDaysAndBellItems(supabaseAdmin, pair);
      await restoreHostZones(pair);
    });
    // Closed before the clear runs: the page can still write its zone.
    cleanup.defer('close the worker page', () => page.context().close());
    await runSeed([
      replaceZoneSql(pair.userId, OWN_ZONE, OWN_OFFSET),
      replaceZoneSql(pair.partnerId, PARTNER_ZONE, PARTNER_OFFSET),
      ...pairDaySql(pair, earlierDay, [
        pick(pair.userId, OWN_ZONE, OWN_OFFSET, false),
        pick(pair.partnerId, PARTNER_ZONE, PARTNER_OFFSET, true),
      ]),
      ...pairDaySql(pair, partnerDay, [pick(pair.userId, OWN_ZONE, OWN_OFFSET, false)]),
      ...pairDaySql(pair, ownDay, [pick(pair.userId, OWN_ZONE, OWN_OFFSET, false)]),
    ]);

    const partnerContext = await browser.newContext({
      storageState: getStorageStatePath({ ...authOptions, userIdentifier: partnerUserIdentifier }),
      baseURL,
      timezoneId: PARTNER_ZONE,
    });
    // Closed before the clear above runs: the partner's page can still be sending.
    cleanup.defer('close the partner context', () => closeContext(partnerContext));
    const partnerPage = await partnerContext.newPage();
    await dismissWelcomeSplash(page);
    await dismissWelcomeSplash(partnerPage);

    await log.step('AND: the worker is on Home with its channel joined and D-1\'s line shown');
    const joined = channelJoined(page);
    await page.goto('/');
    await joined;
    await expect(bellDot(page)).toBeVisible();
    await openBell(page);
    await expect(lateLines(page)).toHaveText([lineOf(earlierDay)]);
    await closeBell(page);

    await partnerPage.goto('/daily');
    await expect(partnerPage.getByTestId('daily-partner-status')).toContainText('has picked');

    await log.step('WHEN: the partner answers D through Daily');
    const reRead = interceptNetworkCall({ method: 'POST', url: NOTIFICATION_LINES_READ });
    await partnerPage.getByTestId('daily-option-that').click();
    const partnerPick = observeOn({
      page: partnerPage,
      method: 'POST',
      url: DAILY_PICK_SEND,
      timeout: SECOND_CONTEXT_READ_TIMEOUT,
    });
    await partnerPage.getByTestId('daily-send-pick').click();
    expect((await partnerPick).status).toBe(200);
    expect((await reRead).status).toBe(200);

    await log.step("THEN: the worker's New tab holds D's line live, unread, with the bell dot, beside D-1's");
    await expect(bellDot(page)).toBeVisible();
    await openBell(page);
    await expect(lateLines(page)).toHaveText([lineOf(partnerDay), lineOf(earlierDay)], {
      timeout: 30_000,
    });
    for (const line of await lateLines(page).all()) {
      await expect(line).toHaveAttribute('data-unread', 'true');
      await expect(line.getByTestId('notification-line-dot')).toBeVisible();
    }
    expect(weekdayOf(partnerDay)).not.toBe(weekdayOf(earlierDay));
    await expect(bothAnsweredLines(page)).toHaveCount(2);

    await log.step("WHEN: the worker taps D-1's line");
    await lateLines(page).filter({ hasText: weekdayOf(earlierDay) }).click();

    await log.step("THEN: Past questions opens with D-1's row on screen showing both picks");
    await expect(page.getByTestId('notifications-list')).toBeHidden();
    await expect(page).toHaveURL(/\/partner\/history$/);
    const row = page.locator(`[data-testid="partner-history-row"][data-day="${earlierDay}"]`);
    await expect(row).toBeVisible();
    await expect(row).toBeInViewport();
    await expect(row.getByTestId('partner-history-mine')).toBeVisible();
    await expect(row.getByTestId('partner-history-theirs')).toContainText(partnerName);

    await log.step('AND: back on Home, both late lines are in Old with no dot, and the bell dot stays for the both-answered lines');
    // Past questions draws its own bar, so the header's bell is on Home.
    await page.getByTestId('partner-history-back').click();
    await expect(page).toHaveURL(/\/$/);
    await openBell(page);
    await expect(lateLines(page)).toHaveCount(0);
    await expect(bothAnsweredLines(page)).toHaveCount(2);
    await page.getByTestId('notifications-tab-old').click();
    await expect(lateLines(page)).toHaveCount(2);
    expect((await lateLines(page).allTextContents()).sort()).toEqual(
      [lineOf(partnerDay), lineOf(earlierDay)].sort()
    );
    for (const line of await lateLines(page).all()) {
      await expect(line).toHaveAttribute('data-unread', 'false');
      await expect(line.getByTestId('notification-line-dot')).toHaveCount(0);
    }
    await closeBell(page);
    await expect(bellDot(page)).toBeVisible();

    await log.step('AND: the dot goes once Daily is opened from the dock');
    await page.getByTestId('nav-daily').click();
    await expect(page).toHaveURL(/\/daily$/);
    await expect(bellDot(page)).toBeHidden();
  });

  test("[P1] 12.4-E2E-002 the partner answers the worker's current question: 'You both answered today's question' arrives and no late-answer line", async ({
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
    await waitClearOfDailyTurns(testInfo, 'UTC', ZONE_MIDNIGHT_UTC_HOURS);
    expect(partnerAuthToken).not.toBe('');

    const pair = await resolveWorkerPairIds(supabaseAdmin);
    const ownDay = zoneDay(OWN_ZONE);

    await log.step("GIVEN: the worker answered its own day first, and both are in one zone");
    await clearPairDaysAndBellItems(supabaseAdmin, pair);
    cleanup.defer("clear the pair's days and bell items, and restore both zones", async () => {
      await clearPairDaysAndBellItems(supabaseAdmin, pair);
      await restoreHostZones(pair);
    });
    // Closed before the clear runs: the page can still write its zone.
    cleanup.defer('close the worker page', () => page.context().close());
    await runSeed([
      replaceZoneSql(pair.userId, OWN_ZONE, OWN_OFFSET),
      replaceZoneSql(pair.partnerId, OWN_ZONE, OWN_OFFSET),
      ...pairDaySql(pair, ownDay, [pick(pair.userId, OWN_ZONE, OWN_OFFSET, false)]),
    ]);

    const partnerContext = await browser.newContext({
      storageState: getStorageStatePath({ ...authOptions, userIdentifier: partnerUserIdentifier }),
      baseURL,
      timezoneId: OWN_ZONE,
    });
    cleanup.defer('close the partner context', () => closeContext(partnerContext));
    const partnerPage = await partnerContext.newPage();
    await dismissWelcomeSplash(page);
    await dismissWelcomeSplash(partnerPage);

    const joined = channelJoined(page);
    await page.goto('/');
    await joined;
    await expect(bellDot(page)).toBeHidden();
    await partnerPage.goto('/daily');
    await expect(partnerPage.getByTestId('daily-partner-status')).toContainText('has picked');

    await log.step('WHEN: the partner answers the worker\'s current question');
    const reRead = interceptNetworkCall({ method: 'POST', url: NOTIFICATION_LINES_READ });
    await partnerPage.getByTestId('daily-option-that').click();
    const partnerPick = observeOn({
      page: partnerPage,
      method: 'POST',
      url: DAILY_PICK_SEND,
      timeout: SECOND_CONTEXT_READ_TIMEOUT,
    });
    await partnerPage.getByTestId('daily-send-pick').click();
    expect((await partnerPick).status).toBe(200);
    expect((await reRead).status).toBe(200);

    await log.step("THEN: the both-answered line arrives and no late-answer line is in New or Old");
    await expect(bellDot(page)).toBeVisible({ timeout: 30_000 });
    await openBell(page);
    await expect(bothAnsweredLines(page)).toHaveText("You both answered today's question", {
      timeout: 30_000,
    });
    await expect(lateLines(page)).toHaveCount(0);
    await page.getByTestId('notifications-tab-old').click();
    await expect(lateLines(page)).toHaveCount(0);
    await expect(page.getByTestId('notifications-empty')).toHaveText('No earlier notifications');

    await log.step("WHEN: the worker taps today's both-answered line");
    await page.getByTestId('notifications-tab-new').click();
    await bothAnsweredLines(page).click();

    await log.step('THEN: Daily opens');
    await expect(page.getByTestId('notifications-list')).toBeHidden();
    await expect(page).toHaveURL(/\/daily$/);
  });

  test("[P1] 12.4-E2E-003 a both-answered line for an earlier day names its weekday, and a tap opens Past questions at that day", async ({
    page,
    supabaseAdmin,
    cleanup,
  }, testInfo) => {
    await waitClearOfDailyTurns(testInfo, 'UTC', ZONE_MIDNIGHT_UTC_HOURS);
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    const earlierDay = zoneDay(PARTNER_ZONE, 1);
    const ownDay = zoneDay(OWN_ZONE);
    expect(ownDay > earlierDay, "D-1 is before the worker's date").toBe(true);
    const lineText = `You both answered ${weekdayOf(earlierDay)}'s question`;

    await log.step('GIVEN: both answered D-1, the worker first, and the worker answered its own day');
    await clearPairDaysAndBellItems(supabaseAdmin, pair);
    cleanup.defer("clear the pair's days and bell items, and restore both zones", async () => {
      await clearPairDaysAndBellItems(supabaseAdmin, pair);
      await restoreHostZones(pair);
    });
    // Closed before the clear runs: the page can still write its zone.
    cleanup.defer('close the worker page', () => page.context().close());
    await runSeed([
      replaceZoneSql(pair.userId, OWN_ZONE, OWN_OFFSET),
      replaceZoneSql(pair.partnerId, PARTNER_ZONE, PARTNER_OFFSET),
      ...pairDaySql(pair, earlierDay, [
        pick(pair.userId, OWN_ZONE, OWN_OFFSET, false),
        pick(pair.partnerId, PARTNER_ZONE, PARTNER_OFFSET, true),
      ]),
      ...pairDaySql(pair, ownDay, [pick(pair.userId, OWN_ZONE, OWN_OFFSET, false)]),
    ]);
    await dismissWelcomeSplash(page);

    await log.step("WHEN: the worker opens the bell on Home");
    await page.goto('/');
    await openBell(page);

    await log.step("THEN: D-1's both-answered line names its weekday, unread");
    await expect(bothAnsweredLines(page)).toHaveText([lineText]);
    await expect(bothAnsweredLines(page)).toHaveAttribute('data-unread', 'true');

    await log.step('WHEN: the worker taps it');
    await bothAnsweredLines(page).click();

    await log.step("THEN: Past questions opens with D-1's row on screen, not Daily");
    await expect(page.getByTestId('notifications-list')).toBeHidden();
    await expect(page).toHaveURL(/\/partner\/history$/);
    const row = page.locator(`[data-testid="partner-history-row"][data-day="${earlierDay}"]`);
    await expect(row).toBeVisible();
    await expect(row).toBeInViewport();
    await expect(row.getByTestId('partner-history-mine')).toBeVisible();

    await log.step('AND: back on Home, the line is in Old');
    await page.getByTestId('partner-history-back').click();
    await expect(page).toHaveURL(/\/$/);
    await openBell(page);
    await expect(bothAnsweredLines(page)).toHaveCount(0);
    await page.getByTestId('notifications-tab-old').click();
    await expect(bothAnsweredLines(page)).toHaveText([lineText]);
    await expect(bothAnsweredLines(page)).toHaveAttribute('data-unread', 'false');
  });
});
