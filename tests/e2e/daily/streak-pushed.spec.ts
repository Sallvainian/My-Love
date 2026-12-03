/**
 * E2E: the streak a "You both answered" push left reaches the dock fire before
 * the server answers (story 16.5), in the iOS shell's web code.
 *
 * In the shell a notification extension keeps the streak the push carries, and
 * the web code takes it through the `PushedStreak` plugin at every saved-streak
 * read. Playwright cannot run the extension, so the page is told it is the
 * shell and given a fake of that plugin (`helpers/fake-shell.ts`), whose store a
 * test fills the way the extension would. The real chain (Apple, the extension,
 * the shared folder, the plugin) is proven on the simulator by
 * `scripts/sim-driver/check-pushed-streak.zsh`.
 *
 * In tests 1 to 4 the server says today is not done (the pair answered
 * yesterday only) and the pushed streak says it is: the server's own answer
 * with today marked done, dated the device's date. An orange dock fire can then
 * only come from the push.
 *
 * 1. Closed: a reload with the streak's answer held shows the orange fire on
 *    every frame from the first with the dock; the copy is the pushed streak;
 *    once the answer is let through the dock shows the server's.
 * 2. In the background: the app, settled on the server's answer, comes back to
 *    the front (`visibilitychange`) with the answer held: the fire turns orange
 *    while the read waits and stays orange until it is let through.
 * 3. Another account's push: nothing is shown and the copy is unchanged.
 * 4. Log-out empties the plugin's store.
 * 5. A shell with no plugin starts with no plugin call and no console error, on
 *    the server's streak.
 *
 * Every test runs on this worker's own pooled pair: the pair's days are cleared
 * and seeded with `seedPairDays` and cleared again at teardown. Nothing here
 * links, unlinks or resets an account; the log-out's server call is answered by
 * the test, so the pooled session stays valid. Holds, the frame recorder and
 * the fake shell are in place before the navigation they serve.
 */
import type { Page } from '@playwright/test';
import type { CoupleStreak } from '../../../src/api/validation/dailyQuestionSchemas';
import { test, expect } from '../../support/merged-fixtures';
import { clearPairDays, seedPairDays } from '../../support/factories/daily-question';
import { resolveWorkerPairIds } from '../../support/factories/events';
import { holdReads, readsPast } from '../../support/helpers/abort-reads';
import { isoDateDaysFromNow, waitClearOfDailyTurns } from '../../support/helpers/events';
import {
  expectFakeShell,
  fakeShellCalls,
  installFakeShell,
  storePushedStreak,
  waitingPushedStreak,
} from '../../support/helpers/fake-shell';
import {
  firstCountedFrame,
  installFirstFrames,
  letFramesPass,
  startFrames,
  startFramesOnNextLoad,
  stopRecording,
} from '../../support/helpers/first-frames';
import { savedLocalCopy } from '../../support/helpers/local-copy';
import { dockShown, navigateTo } from '../../support/helpers/navigation';
import { COUPLE_STREAK_READ } from '../../support/helpers/reads';
import { recurseUntil } from '../../support/helpers/recurse';
import { userSignedOutInStore } from '../../support/helpers/signed-in-store';
import { PHONE_VIEWPORT } from '../../support/helpers/streak-up';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

test.use({ trace: 'off', video: 'off', viewport: PHONE_VIEWPORT });

/** The `daily-streak` copy: the server's streak and the partner it was read with. */
type SavedStreak = CoupleStreak & { partner_id?: string | null };

/** How many `take` calls the fake plugin has had. */
async function takeCount(page: Page): Promise<number> {
  return (await fakeShellCalls(page)).filter((call) => call.method === 'take').length;
}

/** The fake plugin has had more `take` calls than `before`: the web code asked the shell. */
async function takenPast(page: Page, before: number): Promise<void> {
  await recurseUntil(
    () => takeCount(page),
    (count) => {
      expect(count).toBeGreaterThan(before);
    }
  );
}

/** The streak in the store: `today_state` of an `ok` answer, else null. */
async function shownTodayState(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const streak = window.__APP_STORE__?.getState().coupleStreak;
    return streak?.status === 'ok' ? streak.streak.today_state : null;
  });
}

/** The server's streak with today marked done: what the push carries once the partner answered. */
function doneToday(server: CoupleStreak, today: string): CoupleStreak {
  return {
    ...server,
    today_state: 'orange',
    week: server.week.map((entry) => (entry.day === today ? { ...entry, state: 'done' } : entry)),
    calendar_week: server.calendar_week?.map((entry) =>
      entry.day === today ? { ...entry, state: 'done' as const } : entry
    ),
  };
}

test.describe('A streak pushed into the iOS shell', () => {
  test.describe.configure({ timeout: 120_000 });

  /**
   * The pair answered yesterday only, the page runs as the shell and has loaded
   * once, so the copy holds the server's own answer: today not done. Returns
   * that copy, the pair, the device's date and the streak a push would carry.
   */
  async function openOnServerStreak(
    page: Page,
    fixtures: {
      supabaseAdmin: Parameters<typeof resolveWorkerPairIds>[0];
      interceptNetworkCall: (options: {
        method: string;
        url: string;
      }) => Promise<{ status: number }>;
      cleanup: { defer: (name: string, run: () => Promise<unknown>) => void };
    },
    testInfo: Parameters<typeof waitClearOfDailyTurns>[0]
  ) {
    await waitClearOfDailyTurns(testInfo);
    const today = isoDateDaysFromNow(0, new Date());
    const pair = await resolveWorkerPairIds(fixtures.supabaseAdmin);
    await clearPairDays(fixtures.supabaseAdmin, pair);
    fixtures.cleanup.defer("clear the pair's daily days", () =>
      clearPairDays(fixtures.supabaseAdmin, pair)
    );
    await seedPairDays(fixtures.supabaseAdmin, pair, [{ daysAgo: 1, picks: 'both' }]);

    await dismissWelcomeSplash(page);
    await installFakeShell(page, { plugin: true });
    await installFirstFrames(page);
    const streakAnswered = fixtures.interceptNetworkCall({
      method: 'POST',
      url: COUPLE_STREAK_READ,
    });
    await page.goto('/');
    expect((await streakAnswered).status).toBe(200);
    await dockShown(page);
    await expectFakeShell(page);
    const server = await recurseUntil(
      async () => await savedLocalCopy<SavedStreak>(page, 'daily-streak'),
      (copy) => {
        expect(copy).not.toBeNull();
      }
    );
    expect(server?.today_state, 'premise: the server says today is not done').toBe('grey');
    expect(server?.week.at(-1), 'premise: the server answered for the device date').toEqual({
      day: today,
      state: 'open',
    });
    expect(server?.partner_id, 'premise: the copy is tagged with the partner').toBe(pair.partnerId);
    await expect(page.getByTestId('nav-daily')).not.toHaveAttribute('data-flame');
    // The web code registered the account with the shell at its first streak read
    expect((await fakeShellCalls(page))[0]).toEqual({
      method: 'take',
      options: { userId: pair.userId },
    });

    const { partner_id: _tag, ...serverStreak } = server!;
    const pushedStreak = doneToday(serverStreak, today);
    expect(pushedStreak.week.at(-1), 'premise: the pushed streak says today is done').toEqual({
      day: today,
      state: 'done',
    });
    return { pair, today, server: server!, pushedStreak };
  }

  test('[P0] closed: the app opens with the orange fire on every frame, then shows the server\'s answer', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    const { pair, server, pushedStreak } = await openOnServerStreak(
      page,
      { supabaseAdmin, interceptNetworkCall, cleanup },
      testInfo
    );

    // The push arrived while the app was closed; the app is opened, the streak's answer held
    const hold = await holdReads(page, COUPLE_STREAK_READ);
    const takesBefore = await takeCount(page);
    await storePushedStreak(page, {
      user_id: pair.userId,
      partner_id: pair.partnerId,
      answer: { status: 'ok', streak: pushedStreak },
    });
    await startFramesOnNextLoad(page);
    await page.reload();
    await dockShown(page);
    await readsPast(hold, 0);
    await takenPast(page, takesBefore);
    await expect(page.getByTestId('nav-daily')).toHaveAttribute('data-flame', 'orange');
    await letFramesPass(page, 60);
    await page.screenshot({ path: testInfo.outputPath('pushed-first-frame.png') });
    const recording = await stopRecording(page);
    const first = firstCountedFrame(recording, true);
    const notOrange = recording.frames
      .slice(first)
      .map((frame, index) => ({ index: first + index, flame: frame.dockFlame }))
      .filter((frame) => frame.flame !== 'orange');
    expect(notOrange, 'every frame from the first with the dock has the orange fire').toEqual([]);
    expect(recording.frames.length - first, 'frames with the dock were recorded').toBeGreaterThan(
      30
    );

    // The copy is the pushed streak as given, tagged with the push's partner, and it was taken once
    expect(await savedLocalCopy<SavedStreak>(page, 'daily-streak')).toEqual({
      ...pushedStreak,
      partner_id: pair.partnerId,
    });
    expect(await waitingPushedStreak(page)).toBeNull();
    expect((await fakeShellCalls(page)).at(-1)).toEqual({
      method: 'take',
      options: { userId: pair.userId },
    });

    // The server answers: today is not done there
    hold.release();
    await recurseUntil(
      async () => await savedLocalCopy<SavedStreak>(page, 'daily-streak'),
      (copy) => {
        expect(copy).toEqual(server);
      }
    );
    await expect(page.getByTestId('nav-daily')).not.toHaveAttribute('data-flame');
    expect(await shownTodayState(page)).toBe('grey');
  });

  test('[P0] in the background: coming back to the front turns the fire orange while the answer waits, and it stays', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    const { pair, server, pushedStreak } = await openOnServerStreak(
      page,
      { supabaseAdmin, interceptNetworkCall, cleanup },
      testInfo
    );

    // The push arrived while the app was behind; it comes back, the streak's answer held
    const hold = await holdReads(page, COUPLE_STREAK_READ);
    const takesBefore = await takeCount(page);
    await storePushedStreak(page, {
      user_id: pair.userId,
      partner_id: pair.partnerId,
      answer: { status: 'ok', streak: pushedStreak },
    });
    await startFrames(page);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await takenPast(page, takesBefore);
    await expect(page.getByTestId('nav-daily')).toHaveAttribute('data-flame', 'orange');
    // Orange while the server's read is still waiting at the hold
    await readsPast(hold, 0);
    await letFramesPass(page, 60);
    const recording = await stopRecording(page);

    const turned = recording.frames.findIndex((frame) => frame.dockFlame === 'orange');
    expect(turned, 'a frame has the orange fire').toBeGreaterThanOrEqual(0);
    const lost = recording.frames
      .slice(turned)
      .map((frame, index) => ({ index: turned + index, flame: frame.dockFlame }))
      .filter((frame) => frame.flame !== 'orange');
    expect(lost, 'no frame after the fire turned orange loses it').toEqual([]);
    expect(recording.frames.length - turned, 'orange frames were recorded').toBeGreaterThan(30);
    expect(await savedLocalCopy<SavedStreak>(page, 'daily-streak')).toEqual({
      ...pushedStreak,
      partner_id: pair.partnerId,
    });
    expect(await waitingPushedStreak(page)).toBeNull();

    // The server answers: today is not done there
    hold.release();
    await recurseUntil(
      async () => await savedLocalCopy<SavedStreak>(page, 'daily-streak'),
      (copy) => {
        expect(copy).toEqual(server);
      }
    );
    await expect(page.getByTestId('nav-daily')).not.toHaveAttribute('data-flame');
    expect(await shownTodayState(page)).toBe('grey');
  });

  test("[P0] another account's push shows nothing and leaves the saved copy as it was", async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    const { pair, server, pushedStreak } = await openOnServerStreak(
      page,
      { supabaseAdmin, interceptNetworkCall, cleanup },
      testInfo
    );

    // A push for the partner's account waits in the store; the app is opened, the answer held
    const hold = await holdReads(page, COUPLE_STREAK_READ);
    const takesBefore = await takeCount(page);
    await storePushedStreak(page, {
      user_id: pair.partnerId,
      partner_id: pair.userId,
      answer: { status: 'ok', streak: pushedStreak },
    });
    await startFramesOnNextLoad(page);
    await page.reload();
    await dockShown(page);
    // The web code took it (positive signal), and the server's read has started after that step
    await takenPast(page, takesBefore);
    await readsPast(hold, 0);
    expect(await waitingPushedStreak(page), 'the take handed the streak over').toBeNull();
    expect(await shownTodayState(page), 'the saved streak is what shows').toBe('grey');
    await letFramesPass(page, 60);
    const recording = await stopRecording(page);
    const first = firstCountedFrame(recording, true);
    const orange = recording.frames
      .slice(first)
      .map((frame, index) => ({ index: first + index, flame: frame.dockFlame }))
      .filter((frame) => frame.flame !== null);
    expect(orange, 'no frame has a coloured fire').toEqual([]);
    expect(recording.frames.length - first, 'frames with the dock were recorded').toBeGreaterThan(
      30
    );
    expect(await savedLocalCopy<SavedStreak>(page, 'daily-streak')).toEqual(server);

    hold.release();
  });

  test('[P0] logging out empties the store the push left its streak in', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    const { pair, pushedStreak } = await openOnServerStreak(
      page,
      { supabaseAdmin, interceptNetworkCall, cleanup },
      testInfo
    );
    const signOutCall = interceptNetworkCall({
      url: '**/auth/v1/logout**',
      method: 'POST',
      fulfillResponse: { status: 204, body: {} },
    });
    await navigateTo(page, 'settings');
    await expect(page.getByTestId('settings-view')).toBeVisible();

    // A push arrives just before the log-out
    const waiting = {
      user_id: pair.userId,
      partner_id: pair.partnerId,
      answer: { status: 'ok', streak: pushedStreak },
    };
    await storePushedStreak(page, waiting);
    expect(await waitingPushedStreak(page)).toEqual(waiting);
    const callsBefore = (await fakeShellCalls(page)).length;

    await page.getByTestId('settings-sign-out').click();
    await signOutCall;
    await userSignedOutInStore(page);

    const calls = await recurseUntil(
      async () => (await fakeShellCalls(page)).slice(callsBefore),
      (since) => {
        expect(since.map((call) => call.method)).toContain('clear');
      }
    );
    // Sign-out's clear emptied it: nothing took it first
    expect(calls.map((call) => call.method)).toEqual(['clear']);
    expect(await waitingPushedStreak(page)).toBeNull();
    await expect(page.getByTestId('login-screen')).toBeVisible();
  });
});

test.describe('A shell with no PushedStreak plugin', () => {
  test("[P0] starts with no plugin call and no console error, on the server's streak", async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    await waitClearOfDailyTurns(testInfo);
    const today = isoDateDaysFromNow(0, new Date());
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
    // Both answered today, so the server's streak is one the dock shows: an orange fire
    await seedPairDays(supabaseAdmin, pair, [{ daysAgo: 0, picks: 'both' }]);

    const consoleErrors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    page.on('pageerror', (error) => consoleErrors.push(`uncaught: ${error.message}`));
    await dismissWelcomeSplash(page);
    await installFakeShell(page, { plugin: false });
    const streakAnswered = interceptNetworkCall({ method: 'POST', url: COUPLE_STREAK_READ });
    await page.goto('/');
    expect((await streakAnswered).status).toBe(200);
    await dockShown(page);
    await expectFakeShell(page);

    // The server's streak shows and is saved (the positive signal before the absence checks)
    await expect(page.getByTestId('nav-daily')).toHaveAttribute('data-flame', 'orange');
    const copy = await recurseUntil(
      async () => await savedLocalCopy<SavedStreak>(page, 'daily-streak'),
      (saved) => {
        expect(saved?.today_state).toBe('orange');
      }
    );
    expect(copy?.week.at(-1)).toEqual({ day: today, state: 'done' });

    // A call to a plugin the shell lacks never reaches the fake: Capacitor throws "not
    // implemented", which the web code would log. So an empty error list is the proof that no
    // call was made.
    expect(consoleErrors, 'nothing was logged as an error, so no plugin call was made').toEqual(
      []
    );
  });
});
