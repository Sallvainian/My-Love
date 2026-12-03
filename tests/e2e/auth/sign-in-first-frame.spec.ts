/**
 * E2E: the first screen after a sign-in already shows the right dock fire and
 * names (story 16.3).
 *
 * A sign-in from the login screen with nothing saved on the device keeps the
 * login screen up, its button reading "Signing in...", until the streak,
 * own-profile and partner reads have answered or failed, or 1.5 s have passed;
 * then the app opens. Every test seeds today as answered by both partners on the
 * worker's own pair, holds the three reads before the tap and releases them a
 * few frames after the token response, so the first Home frame can only have the
 * orange fire and the names if the wait kept the login screen until they landed.
 *
 * 1. A new device (nothing saved): every frame from the tap is the login screen
 *    on "Signing in..." or Home with the orange fire, never a loading screen.
 * 2. The same after a log-out on the same page.
 * 3. Settings opened in the first frame Home is drawn: its first frame shows
 *    both names.
 * 4. Reads that never answer: the app opens about 1.5 s after the token
 *    response, and the fire and names fill in when the reads are released.
 *
 * Listeners and holds are attached before the sign-in tap. Pictures of Home
 * (tests 1 and 2) and Settings (test 3) are saved under the test's output
 * folder, for the review to open.
 */
import type { Page } from '@playwright/test';
import { getWorkerPairEmails } from '../../support/auth/worker-pool';
import { test, expect } from '../../support/merged-fixtures';
import { clearPairDays, seedPairDays } from '../../support/factories/daily-question';
import { resolveWorkerPairIds, type WorkerPairIds } from '../../support/factories/events';
import type { TypedSupabaseClient } from '../../support/factories';
import { holdReads } from '../../support/helpers/abort-reads';
import { waitClearOfDailyTurns } from '../../support/helpers/events';
import {
  firstCountedFrame,
  installFirstFrames,
  letFramesPass,
  startFrames,
  stopRecording,
  type Recording,
} from '../../support/helpers/first-frames';
import { navigateTo } from '../../support/helpers/navigation';
import {
  COUPLE_STREAK_READ,
  OWN_PROFILE_READ,
  PARTNER_RECORD_READ,
} from '../../support/helpers/reads';
import { signedInEmail, userSignedOutInStore } from '../../support/helpers/signed-in-store';
import { PHONE_VIEWPORT } from '../../support/helpers/streak-up';
import { TEST_USER_PASSWORD } from '../../support/test-credentials';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

const WATCH = ['login-screen', 'home-view', 'app-data-loading-screen'];
const SIGNING_IN = 'Signing in...';

/** The app's `SIGN_IN_WAIT_MS`, read in the page so the bounds below follow a change to it. */
async function signInWaitMs(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const path = '/src/stores/firstScreenReady.ts';
    return (await import(/* @vite-ignore */ path)).SIGN_IN_WAIT_MS as number;
  });
}

/** Both partners answered today, and nothing is left behind at teardown. */
async function seedTodayAnswered(
  supabaseAdmin: TypedSupabaseClient,
  cleanup: { defer: (name: string, fn: () => Promise<unknown>) => void },
  testInfo: Parameters<typeof waitClearOfDailyTurns>[0]
): Promise<WorkerPairIds> {
  await waitClearOfDailyTurns(testInfo);
  const pair = await resolveWorkerPairIds(supabaseAdmin);
  await clearPairDays(supabaseAdmin, pair);
  cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
  await seedPairDays(supabaseAdmin, pair, [{ daysAgo: 0, picks: 'both' }]);
  return pair;
}

/** A person's `display_name`, read with the service role. */
async function displayNameOf(supabaseAdmin: TypedSupabaseClient, id: string): Promise<string> {
  const { data, error } = await supabaseAdmin
    .from('users')
    .select('display_name')
    .eq('id', id)
    .single();
  expect(error).toBeNull();
  const name = data?.display_name?.trim();
  expect(name, 'premise: the pool account has a display name').toBeTruthy();
  return name!;
}

/** Hold the streak, own-profile and partner reads, so the tap starts with none answered. */
async function holdFirstScreenReads(page: Page) {
  const holds = await Promise.all(
    [COUPLE_STREAK_READ, OWN_PROFILE_READ, PARTNER_RECORD_READ].map((url) =>
      holdReads(page, url)
    )
  );
  return { release: () => holds.forEach((hold) => hold.release()) };
}

/**
 * Fill the login form, start the recording and tap sign-in, with the three reads
 * held. Resolves with `performance.now()` just after the token response, once
 * five frames have passed, so the reads are released only after a frame of the
 * login screen waiting for them.
 */
async function signInWithHeldReads(page: Page, email: string) {
  await expect(page.getByTestId('login-screen')).toBeVisible();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByTestId('password-input').fill(TEST_USER_PASSWORD);
  const reads = await holdFirstScreenReads(page);
  const tokenResponse = page.waitForResponse('**/auth/v1/token**');
  await startFrames(page);
  await page.getByTestId('submit-button').click();
  await tokenResponse;
  const tokenAt = await page.evaluate(() => performance.now());
  await letFramesPass(page, 5);
  return { reads, tokenAt };
}

/** Every frame from the tap is the login screen on "Signing in..." or Home with the orange fire. */
function expectNothingBetweenLoginAndHome(recording: Recording, tokenAt: number) {
  const from = firstCountedFrame(recording, false);
  const counted = recording.frames.slice(from);
  const faults = counted.flatMap((frame) => {
    const signingIn = frame.present.includes('login-screen') && frame.submitText === SIGNING_IN;
    const homeWithFire = frame.present.includes('home-view') && frame.dockFlame === 'orange';
    if (signingIn || homeWithFire) return [];
    return [
      `t=${Math.round(frame.t)}: present [${frame.present.join(', ')}], button "${frame.submitText}", ` +
        `flame ${frame.dockFlame}, loading screen ${frame.loadingScreen}`,
    ];
  });
  expect(faults, 'every frame from the tap').toEqual([]);
  expect(counted.some((frame) => frame.present.includes('app-data-loading-screen'))).toBe(false);
  expect(
    counted.some(
      (frame) => frame.t > tokenAt && frame.present.includes('login-screen') && frame.submitText === SIGNING_IN
    ),
    'a "Signing in..." frame comes after the token response'
  ).toBe(true);
  expect(
    counted.some((frame) => frame.present.includes('home-view')),
    'premise: Home was drawn'
  ).toBe(true);
}

test.describe('The first screen after a sign-in', () => {
  test.use({ viewport: PHONE_VIEWPORT });

  test.describe('on a new device', () => {
    test.use({ authSessionEnabled: false });

    test('[P1] is the login screen on "Signing in..." until Home opens with the orange dock fire', async ({
      page,
      supabaseAdmin,
      cleanup,
    }, testInfo) => {
      await seedTodayAnswered(supabaseAdmin, cleanup, testInfo);
      const pair = getWorkerPairEmails();
      if (!pair) throw new Error('This test requires its worker-owned account pair');
      await dismissWelcomeSplash(page);
      await installFirstFrames(page, { watch: WATCH });
      await page.goto('/');

      const { reads, tokenAt } = await signInWithHeldReads(page, pair.user1Email);
      reads.release();
      await expect(page.getByTestId('nav-daily')).toHaveAttribute('data-flame', 'orange');

      expectNothingBetweenLoginAndHome(await stopRecording(page), tokenAt);
      await page.screenshot({ path: testInfo.outputPath('home-after-sign-in.png') });
    });

    test("[P1] Settings' first frame shows the own name and the partner's name", async ({
      page,
      supabaseAdmin,
      cleanup,
    }, testInfo) => {
      const ids = await seedTodayAnswered(supabaseAdmin, cleanup, testInfo);
      const [ownName, partnerName] = await Promise.all([
        displayNameOf(supabaseAdmin, ids.userId),
        displayNameOf(supabaseAdmin, ids.partnerId),
      ]);
      const pair = getWorkerPairEmails();
      if (!pair) throw new Error('This test requires its worker-owned account pair');
      await dismissWelcomeSplash(page);
      await installFirstFrames(page, { watch: WATCH });
      // Taps the gear in the first animation frame in which Home is drawn.
      await page.addInitScript(() => {
        const tapGearOnHome = () => {
          const home = document.querySelector('[data-testid="home-view"]');
          const gear = document.querySelector<HTMLElement>('[data-testid="nav-settings"]');
          if (home && gear && home.getBoundingClientRect().height > 0) {
            gear.click();
            return;
          }
          requestAnimationFrame(tapGearOnHome);
        };
        requestAnimationFrame(tapGearOnHome);
      });
      await page.goto('/');

      const { reads } = await signInWithHeldReads(page, pair.user1Email);
      reads.release();
      await expect(page.getByTestId('settings-profile-row')).toBeVisible();

      const { frames } = await stopRecording(page);
      const first = frames.find((frame) => frame.profileRow !== null);
      expect(first, 'premise: a frame drew the Profile row').toBeDefined();
      expect(first?.profileRow).toBe(`Profile, ${ownName}`);
      expect(first?.partnerRow).toBe(`Partner, ${partnerName}`);
      await page.screenshot({ path: testInfo.outputPath('settings-after-sign-in.png') });
    });

    test('[P1] reads that never answer open the app about 1.5 s after the token response, and the fire and names fill in on release', async ({
      page,
      supabaseAdmin,
      cleanup,
    }, testInfo) => {
      const ids = await seedTodayAnswered(supabaseAdmin, cleanup, testInfo);
      const [ownName, partnerName] = await Promise.all([
        displayNameOf(supabaseAdmin, ids.userId),
        displayNameOf(supabaseAdmin, ids.partnerId),
      ]);
      const pair = getWorkerPairEmails();
      if (!pair) throw new Error('This test requires its worker-owned account pair');
      await dismissWelcomeSplash(page);
      await installFirstFrames(page, { watch: WATCH });
      await page.goto('/');

      const { reads, tokenAt } = await signInWithHeldReads(page, pair.user1Email);
      // Nothing is released: only the cap can open the app.
      await expect(page.getByTestId('home-view')).toBeVisible({ timeout: 5000 });
      const recording = await stopRecording(page);

      const counted = recording.frames.slice(firstCountedFrame(recording, false));
      const home = counted.find((frame) => frame.present.includes('home-view'));
      expect(home, 'premise: Home was drawn').toBeDefined();
      const capMs = await signInWaitMs(page);
      const wait = home!.t - tokenAt;
      expect(wait).toBeGreaterThanOrEqual(capMs - 500);
      expect(wait).toBeLessThanOrEqual(capMs + 1500);
      expect(counted.some((frame) => frame.loadingScreen !== null)).toBe(false);
      // Until then the button said "Signing in...".
      expect(
        counted
          .filter((frame) => frame.t < home!.t)
          .every((frame) => frame.submitText === SIGNING_IN)
      ).toBe(true);

      reads.release();
      await expect(page.getByTestId('nav-daily')).toHaveAttribute('data-flame', 'orange');
      await navigateTo(page, 'settings');
      await expect(page.getByTestId('settings-profile-row')).toHaveAttribute(
        'aria-label',
        `Profile, ${ownName}`
      );
      await expect(page.getByTestId('settings-partner-row')).toHaveAttribute(
        'aria-label',
        `Partner, ${partnerName}`
      );
    });
  });

  test('[P1] after a log-out on the same page, signing in again is the same: "Signing in..." then Home with the orange fire', async ({
    page,
    supabaseAdmin,
    cleanup,
    interceptNetworkCall,
  }, testInfo) => {
    await seedTodayAnswered(supabaseAdmin, cleanup, testInfo);
    const signOutCall = interceptNetworkCall({
      url: '**/auth/v1/logout**',
      method: 'POST',
      fulfillResponse: { status: 204, body: {} },
    });
    await dismissWelcomeSplash(page);
    await installFirstFrames(page, { watch: WATCH });
    await page.goto('/');
    await expect(page.getByTestId('nav-dock')).toBeVisible();
    const email = await signedInEmail(page);

    await navigateTo(page, 'settings');
    await page.getByTestId('settings-sign-out').click();
    await signOutCall;
    await userSignedOutInStore(page);

    const { reads, tokenAt } = await signInWithHeldReads(page, email);
    reads.release();
    await expect(page.getByTestId('nav-daily')).toHaveAttribute('data-flame', 'orange');

    expectNothingBetweenLoginAndHome(await stopRecording(page), tokenAt);
    await expect(page).toHaveURL(/\/$/);
    await page.screenshot({ path: testInfo.outputPath('home-after-sign-in-again.png') });
  });
});
