/**
 * E2E: Settings > Profile draws the account's email with its header, on the
 * first frame (epic 15, ticket 8).
 *
 * The email is the store's `userEmail`, which `App.tsx` sets from the stored
 * session before any view renders. Each way onto Profile is recorded frame by
 * frame (`tests/support/helpers/first-frames.ts`):
 *  - a tap on the top page's Profile row, online, with the session read slow
 *    (the stored access token is expired and its refresh is held, so
 *    `getSession` waits `STORED_SESSION_WAIT_MS`);
 *  - the same tap, offline;
 *  - Back from the Name page onto Profile, online, with the same slow session
 *    read (Profile remounts under `SettingsStack`'s `key={path}`);
 *  - a reload on /settings/profile, online, with the same slow session read
 *    (start-up waits `STORED_SESSION_WAIT_MS` before it opens on the stored
 *    session; that wait is not under test);
 *  - the reload on /settings/profile, offline (`navigator.onLine` is false;
 *    `getSession` answers from the stored session with no wait, so there is
 *    nothing to hold).
 * From the action (for a reload, the first frame with the dock) every frame
 * that draws Profile's header also draws the email, and the email is the
 * account's. Each way saves a screenshot of Profile as it first shows.
 *
 * The held refresh is aborted at the end, never let through: it would rotate
 * the worker's shared refresh token.
 *
 * Account: this worker's own user (the pooled pair's first).
 */
import type { Page } from '@playwright/test';
import { test as base, expect } from '../../support/merged-fixtures';
import { getWorkerPairEmails } from '../../support/auth/worker-pool';
import {
  firstCountedFrame,
  installFirstFrames,
  letFramesPass,
  startFrames,
  startFramesOnNextLoad,
  stopRecording,
  type Recording,
} from '../../support/helpers/first-frames';
import { homeShown } from '../../support/helpers/love-notes-first-frame';
import { navigateTo } from '../../support/helpers/navigation';
import { goOffline } from '../../support/helpers/offline';
import { REFRESH_ROUTE, pastExpiry } from '../../support/helpers/stored-session';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

// Tracing corrupts when the context goes offline (see network-status.spec.ts).
base.use({ trace: 'off', video: 'off' });

const HEADER = 'settings-profile-header';
const EMAIL = 'settings-email';

const test = base.extend<{ email: string }>({
  email: [
    async ({ page }, use) => {
      const pair = getWorkerPairEmails();
      if (!pair) throw new Error('no worker identity (TEST_PARALLEL_INDEX unset)');
      await dismissWelcomeSplash(page);
      await installFirstFrames(page, { watch: [HEADER, EMAIL] });
      await use(pair.user1Email);
    },
    { auto: true },
  ],
});

/** Profile opened online once, so the page's data is on the device. */
async function visitProfile(page: Page, email: string) {
  await page.goto('/settings/profile');
  await expect(page.getByTestId(HEADER)).toBeVisible();
  await expect(page.getByTestId(EMAIL)).toHaveText(email);
}

/** Settings' top page, reached from Home by the dock. */
async function openSettingsTop(page: Page) {
  await page.goto('/');
  await homeShown(page);
  await navigateTo(page, 'settings');
  await expect(page.getByTestId('settings-profile-row')).toBeVisible();
}

/**
 * Every frame from the action on that draws Profile's header also draws the
 * email. For a reload the action is the first frame with the dock.
 */
function expectEmailAtOnce(recording: Recording, reload: boolean) {
  const { frames } = recording;
  const first = firstCountedFrame(recording, reload);
  const faults: string[] = [];
  let headerFrames = 0;
  frames.forEach((frame, index) => {
    if (index < first) return;
    if (!frame.present.includes(HEADER)) return;
    headerFrames += 1;
    if (!frame.present.includes(EMAIL)) {
      faults.push(
        `frame ${index} (${Math.round(frame.t - frames[0].t)} ms): the header is drawn without the email`
      );
    }
  });
  expect(headerFrames, "premise: Profile's header is drawn in a recorded frame").toBeGreaterThan(0);
  expect(faults, 'every frame of the header after the action shows the email').toEqual([]);
}

/**
 * The slow session read: the stored access token is expired and its refresh is
 * held, so `getSession` waits `STORED_SESSION_WAIT_MS` and then answers with the
 * stored session. Returns the function that aborts what was held; the caller
 * calls it at the end, since a refresh let through would rotate the shared token.
 */
async function holdSessionRead(page: Page): Promise<() => void> {
  const held: Array<() => Promise<void>> = [];
  await page.route(REFRESH_ROUTE, (route) => {
    held.push(() => route.abort().catch(() => {}));
  });
  await page.evaluate((expiresAt) => {
    const key = Object.keys(localStorage).find((k) => /^sb-.*-auth-token$/.test(k));
    if (!key) throw new Error('no stored session');
    const stored = JSON.parse(localStorage.getItem(key)!);
    stored.expires_at = expiresAt;
    localStorage.setItem(key, JSON.stringify(stored));
  }, pastExpiry());
  return () => {
    for (const abort of held) void abort();
  };
}

const WAYS = [
  'tap, online, slow session read',
  'tap, offline',
  'back from Name, online, slow session read',
  'reload, online, slow session read',
  'reload, offline',
] as const;

test.describe('Settings > Profile shows the email on its first frame', () => {
  test.describe.configure({ timeout: 120_000 });

  for (const way of WAYS) {
    test(`[P0] ${way}`, async ({ page, email }, testInfo) => {
      const name = way.replaceAll(/[ ,]+/g, '-');
      const reload = way.startsWith('reload');
      const back = way.startsWith('back');
      let abortHeld: () => void = () => {};

      if (reload) {
        await visitProfile(page, email);
        if (way === 'reload, online, slow session read') {
          abortHeld = await holdSessionRead(page);
        }
        if (way === 'reload, offline') {
          await page.addInitScript(() => {
            Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true });
          });
        }
        await startFramesOnNextLoad(page);
        await page.reload();
      } else if (back) {
        await openSettingsTop(page);
        await page.getByTestId('settings-profile-row').click();
        await expect(page.getByTestId(HEADER)).toBeVisible();
        await page.getByTestId('settings-profile-name').click();
        await expect(page.getByTestId('settings-name-page')).toBeVisible();
        abortHeld = await holdSessionRead(page);
        await startFrames(page);
        await page.getByRole('button', { name: 'Back' }).click();
      } else {
        await openSettingsTop(page);
        if (way === 'tap, offline') {
          await goOffline(page, true);
          await expect(page.getByTestId('network-status-label')).toHaveText('Offline');
        } else {
          abortHeld = await holdSessionRead(page);
        }
        await startFrames(page);
        await page.getByTestId('settings-profile-row').click();
      }

      try {
        await expect(page.getByTestId(HEADER)).toBeVisible();
        await expect(page.getByTestId(EMAIL)).toHaveText(email);
        // Past the slide in: the shot shows the header wholly on screen
        await expect(page.getByTestId(HEADER)).toBeInViewport({ ratio: 1 });
        await page.screenshot({ path: testInfo.outputPath(`first-frame-${name}.png`) });
        // Late frames are in the recording
        await letFramesPass(page, 60);
        expectEmailAtOnce(await stopRecording(page), reload);
      } finally {
        // Never let a held refresh through: it would rotate the shared token
        abortHeld();
      }
    });
  }
});
