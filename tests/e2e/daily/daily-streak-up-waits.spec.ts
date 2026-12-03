/**
 * E2E: the streak's +1 waits for the server's answer about the day it is for.
 *
 * A streak can say today is done before this device holds the day's reveal: the
 * "You both answered" push carries the streak into the iOS shell (story 16.5)
 * but not the day, and a streak read can answer while the day's read fails.
 * Daily then still shows the saved day, "Your half is in. The streak lights up
 * when ... answers too.", so the +1 for today's done date waits: no +1 screen,
 * no milestone screen and nothing written to the `daily-celebrated` copy until
 * the day on screen is that date with both answers. It then plays, once.
 *
 * Both tests start the same way, on this worker's own pooled pair, unstubbed:
 * both answered yesterday and the worker answered today (seeded), Daily is
 * opened once so the device holds today's day as `me`, the streak at 1 and
 * `daily-celebrated` at 1, and the partner's pick of today is then written on
 * the server alone, so no broadcast tells the page. From then on the server's
 * own streak says today is done, held 2.
 *
 * 1. The pushed streak, offline: the page runs as the shell
 *    (`helpers/fake-shell.ts`), the server's own answer waits in the plugin's
 *    store as the push would leave it, and Daily is opened with no connection.
 *    The orange chip shows 2 beside "Your half is in", with no +1 and the copy
 *    still at 1. Back online the day's reveal loads and the +1 plays; a reload
 *    does not replay it.
 * 2. No push: a reload whose read of the day is aborted while the streak read
 *    answers. The same wait; Retry loads the reveal and the +1 plays, once.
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
} from '../../../src/api/validation/dailyQuestionSchemas';
import { test, expect } from '../../support/merged-fixtures';
import type { TypedSupabaseClient } from '../../support/factories';
import {
  clearPairDays,
  pairDaySql,
  readPairDayWriter,
  seedPairDays,
} from '../../support/factories/daily-question';
import { resolveWorkerPairIds, type WorkerPairIds } from '../../support/factories/events';
import { abortReads, readsPast } from '../../support/helpers/abort-reads';
import { isoDateDaysFromNow, waitClearOfDailyTurns } from '../../support/helpers/events';
import {
  expectFakeShell,
  installFakeShell,
  storePushedStreak,
  waitingPushedStreak,
} from '../../support/helpers/fake-shell';
import { savedDailyDays, savedLocalCopy } from '../../support/helpers/local-copy';
import { runPsql } from '../../support/helpers/migration-replay';
import { navigateTo } from '../../support/helpers/navigation';
import { goOffline } from '../../support/helpers/offline';
import { COUPLE_STREAK_READ, DAILY_DAY_READ } from '../../support/helpers/reads';
import { recurseUntil } from '../../support/helpers/recurse';
import {
  dismissStreakUp,
  expectClaimDecided,
  expectClaimed,
  expectStreakUp,
  PHONE_VIEWPORT,
} from '../../support/helpers/streak-up';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

// Tracing corrupts when the context goes offline (see network-status.spec.ts);
// `use` cannot sit in a describe group, so the whole file runs without it.
test.use({ trace: 'off', video: 'off', viewport: PHONE_VIEWPORT });

const CELEBRATED_KIND = 'daily-celebrated';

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

/** The partner answers today's question second, on the server only: no broadcast reaches a page. */
async function partnerAnswersToday(pair: WorkerPairIds, today: string): Promise<void> {
  const pick = {
    userId: pair.partnerId,
    at: 'now()',
    zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    // East-positive, as the app sends it.
    offsetMinutes: -new Date().getTimezoneOffset(),
    isSecond: true,
  };
  const written = await runPsql(`${pairDaySql(pair, today, [pick]).join('\n')}\n`);
  expect(written.code, written.stderr).toBe(0);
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
  const { data: partner, error: nameError } = await supabaseAdmin
    .from('users')
    .select('display_name')
    .eq('id', pair.partnerId)
    .single();
  expect(nameError).toBeNull();
  const partnerName = partner?.display_name?.trim() ?? '';
  expect(partnerName, "premise: this worker's pool partner has a name").toBeTruthy();

  await dismissWelcomeSplash(page);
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

  await expect(page.getByTestId('daily-streak-waiting')).toBeVisible();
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

  await partnerAnswersToday(pair, today);
  const { data, error } = await supabaseAsUser.rpc('get_couple_streak');
  expect(error).toBeNull();
  const answer = CoupleStreakAnswerSchema.parse(data);
  if (answer.status !== 'ok') throw new Error('premise: the pool pair is linked');
  expect(answer.streak, 'premise: the server says today is done, held 2').toMatchObject({
    held: 2,
    run: 2,
    milestones: 0,
    today_state: 'orange',
  });
  expect(answer.streak.week.at(-1)).toEqual({ day: today, state: 'done' });

  return { pair, partnerName, serverStreak: answer.streak, celebrated: celebrated! };
}

/**
 * Daily shows the done streak (orange, held 2) beside the saved day's "Your half
 * is in", and once this mount has decided about that streak there is no +1, no
 * milestone screen, and `daily-celebrated` is as it was: the claim waits.
 */
async function expectPlusOneWaits(page: Page, celebrated: SavedCelebrated): Promise<void> {
  await expect(page.getByTestId('daily-streak-chip')).toHaveAttribute('data-state', 'orange');
  await expect(page.getByTestId('daily-streak-held')).toHaveText('2');
  await expect(page.getByTestId('daily-streak-waiting')).toBeVisible();
  await expectClaimDecided(page, 2);
  await expect(page.getByTestId('daily-streak-up')).toHaveCount(0);
  await expect(page.getByTestId('daily-milestone')).toHaveCount(0);
  expect(await savedLocalCopy<SavedCelebrated>(page, CELEBRATED_KIND)).toEqual(celebrated);
  await expect(page.getByTestId('daily-question-view')).toHaveAttribute(
    'data-streak-claim-waits',
    '2'
  );
}

/**
 * The day's reveal has loaded: the +1 plays over it, held 2, its button on the
 * reveal; closing it shows the reveal and the copy holds 2; a reload plays nothing.
 */
async function expectPlusOneOnce(
  page: Page,
  { partnerName, celebrated }: HalfDone,
  interceptNetworkCall: Fixtures['interceptNetworkCall'],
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

  const reread = interceptNetworkCall({ method: 'POST', url: DAILY_DAY_READ });
  await page.reload();
  expect((await reread).status).toBe(200);
  await expect(page.getByTestId('daily-reveal')).toBeVisible();
  await expectClaimed(page, 2);
  await expect(page.getByTestId('daily-streak-up')).toHaveCount(0);
}

test.describe("Daily: the streak's +1 waits for the day it is for", () => {
  test.describe.configure({ timeout: 120_000 });

  test('[P0] a pushed streak opened offline plays no +1 over "Your half is in", then once when the reveal loads', async ({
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
    await expectPlusOneOnce(
      page,
      start,
      interceptNetworkCall,
      testInfo,
      'pushed-reveal-loaded-plus-one.png'
    );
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

    // A reload: the streak read answers, the read of the day fails
    const aborted = await abortReads(page, DAILY_DAY_READ);
    const streakRead = interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ });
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
    await expectPlusOneOnce(
      page,
      start,
      interceptNetworkCall,
      testInfo,
      'day-read-retried-plus-one.png'
    );
  });
});
