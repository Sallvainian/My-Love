/**
 * E2E: Home shows "No upcoming events yet" on its first frame when the saved
 * `events` copy holds no upcoming event (epic 15, ticket 7).
 *
 * The worker pair's events are cleared and Home is loaded online once, so the
 * `events` copy is saved as `[]`. Each way onto Home is then recorded frame by
 * frame (`tests/support/helpers/first-frames.ts`):
 *  - a reload on Home with the events read held (the server is slow);
 *  - a reload on Home "offline" (`navigator.onLine` is false; the events reads
 *    are aborted, and none going out proves none was needed);
 *  - a reload on /photos, then a dock tap to Home, the read held;
 *  - the same tap with the device offline.
 * From the action (for a reload, the first frame with the dock) every frame in
 * which Home is on screen shows the empty line, and never the error line. Each
 * way saves a screenshot of Home as it first shows.
 *
 * A copy holding only a past event counts as empty too (Home lists only upcoming
 * events), recorded the same way. With the copy saved empty and the events read
 * failing, the line stays on every frame and the error line never shows.
 *
 * Also: with an event added on the server after the copy was saved, the line
 * shows while the read is held and the event's card replaces it, no frame
 * showing neither; and with no saved copy the slot stays empty until the first
 * load answers, then shows the line, or the error line when the read fails.
 *
 * Accounts: this worker's pooled pair, whose events are cleared before and after.
 */
import type { Page, TestInfo } from '@playwright/test';
import { test as base, expect } from '../../support/merged-fixtures';
import { abortReads, holdReads, readsPast } from '../../support/helpers/abort-reads';
import {
  clearPairEvents,
  isoDateDaysFromNow,
  resolveOwnPair,
  seedEvent,
  waitClearOfDailyTurns,
} from '../../support/helpers/events';
import {
  firstCountedFrame,
  installFirstFrames,
  letFramesPass,
  startFrames,
  startFramesOnNextLoad,
  stopRecording,
  type Recording,
} from '../../support/helpers/first-frames';
import { savedLocalCopy, slowLocalCopyRead } from '../../support/helpers/local-copy';
import { homeShown } from '../../support/helpers/love-notes-first-frame';
import { navigateTo } from '../../support/helpers/navigation';
import { goOffline } from '../../support/helpers/offline';
import { UPCOMING_EVENTS_READ } from '../../support/helpers/reads';
import { recurseUntil } from '../../support/helpers/recurse';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

// Tracing corrupts when the context goes offline (see network-status.spec.ts).
base.use({ trace: 'off', video: 'off' });

const CARD = 'event-countdown-seeded-event-e2e';
/** How late the saved events copy answers where there is no server read to hold. */
const COPY_READ_DELAY_MS = 500;
const WATCHED = ['home-view', 'events-empty-placeholder', 'events-load-error', CARD] as const;

const test = base.extend<{ pair: { userId: string; partnerId: string } }>({
  pair: [
    async ({ page, supabaseAdmin, cleanup }, use, testInfo) => {
      // The seeded date and Home's windows turn at midnight
      await waitClearOfDailyTurns(testInfo);
      const pair = await resolveOwnPair(supabaseAdmin);
      await clearPairEvents(supabaseAdmin, pair.userId, pair.partnerId);
      cleanup.defer("clear the pair's events", () =>
        clearPairEvents(supabaseAdmin, pair.userId, pair.partnerId)
      );
      await dismissWelcomeSplash(page);
      await installFirstFrames(page, { watch: [...WATCHED] });
      await use(pair);
    },
    { auto: true },
  ],
});

/** Home loaded online once with no events, so the copy holds `[]`. */
async function saveEmptyCopy(page: Page) {
  await page.goto('/');
  await homeShown(page);
  await expect(page.getByTestId('events-empty-placeholder')).toBeVisible();
  await expect
    .poll(() => savedLocalCopy<unknown[]>(page, 'events'), 'premise: the copy is saved empty')
    .toEqual([]);
}

/**
 * Every later document answers a read of the saved `events` copy `delayMs` late.
 * Offline there is no server read to hold, so this is what keeps Home's slot
 * waiting on the device long enough for a frame to catch it (the read is a few
 * milliseconds otherwise). Start-up waits for the same read, so it only lengthens
 * the start-up screen.
 */
const slowEventsCopyRead = (page: Page, delayMs: number) =>
  slowLocalCopyRead(page, 'events', delayMs);

/**
 * Every frame from the action on that draws Home shows the empty line (or, with
 * `cardAllowed`, the line or the card), and none shows the error line.
 */
function expectLineAtOnce(recording: Recording, reload: boolean, cardAllowed = false) {
  const { frames } = recording;
  const first = firstCountedFrame(recording, reload);
  const faults: string[] = [];
  let homeFrames = 0;
  frames.forEach((frame, index) => {
    if (index < first) return;
    const has = (id: string) => frame.present.includes(id);
    const at = `frame ${index} (${Math.round(frame.t - frames[0].t)} ms)`;
    if (has('events-load-error')) faults.push(`${at}: the error line shows`);
    if (!has('home-view')) return;
    homeFrames += 1;
    if (!has('events-empty-placeholder') && !(cardAllowed && has(CARD))) {
      faults.push(`${at}: Home is drawn without the empty line${cardAllowed ? ' or the card' : ''}`);
    }
  });
  expect(homeFrames, 'premise: Home is drawn in a recorded frame').toBeGreaterThan(0);
  expect(faults, 'every frame of Home after the action shows the saved empty events').toEqual([]);
}

/**
 * Home's own `loadEvents()` has run and finished: seen loading, then not. The copy
 * read is slowed in the offline ways, so the loading state outlasts a poll.
 */
async function homeLoadFinished(page: Page) {
  const loading = () => page.evaluate(() => window.__APP_STORE__?.getState().eventsIsLoading);
  await recurseUntil(loading, (value) => {
    expect(value, "premise: Home's events load started").toBe(true);
  });
  await recurseUntil(loading, (value) => {
    expect(value, "Home's events load finished").toBe(false);
  });
}

/**
 * A screenshot of Home's events slot as it first shows, for the review. The slot
 * (the line, or `testId`) is scrolled to the middle first: at the top of the page
 * it can sit under the dock, which is fixed over the content.
 */
async function firstFrameShot(
  page: Page,
  testInfo: TestInfo,
  name: string,
  testId = 'events-empty-placeholder'
) {
  await expect(page.getByTestId('home-view')).toBeVisible();
  await page
    .getByTestId(testId)
    .evaluate((element) => element.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: testInfo.outputPath(`first-frame-${name}.png`) });
}

const WAYS = [
  'reload on Home, read held',
  'reload on Home, offline',
  'dock tap, read held',
  'dock tap, offline',
] as const;

test.describe('Home opens on the saved empty events', () => {
  test.describe.configure({ timeout: 120_000 });

  for (const way of WAYS) {
    test(`[P0] ${way}`, async ({ page }, testInfo) => {
      await saveEmptyCopy(page);
      const name = way.replaceAll(/[ ,]+/g, '-');
      const reload = way.startsWith('reload');
      let held: { count: () => number; release: () => void } | null = null;
      let aborted: { count: () => number } | null = null;
      let readsBeforeTap = 0;

      if (way === 'reload on Home, read held') {
        held = await holdReads(page, UPCOMING_EVENTS_READ);
        await startFramesOnNextLoad(page);
        await page.reload();
      } else if (way === 'reload on Home, offline') {
        aborted = await abortReads(page, UPCOMING_EVENTS_READ);
        await slowEventsCopyRead(page, COPY_READ_DELAY_MS);
        await page.addInitScript(() => {
          Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true });
        });
        await startFramesOnNextLoad(page);
        await page.reload();
      } else if (way === 'dock tap, read held') {
        held = await holdReads(page, UPCOMING_EVENTS_READ);
        await page.goto('/photos');
        await expect(page.getByTestId('nav-dock')).toBeVisible();
        await expect(page.getByTestId('app-data-loading-screen')).toHaveCount(0);
        await expect(page.getByTestId('home-view')).toHaveCount(0);
        await startFrames(page);
        await navigateTo(page, 'home');
      } else {
        // Held from the start, so this session never has a server answer and
        // Home's load always reads the (slowed) saved copy
        held = await holdReads(page, UPCOMING_EVENTS_READ);
        await slowEventsCopyRead(page, COPY_READ_DELAY_MS);
        await page.goto('/photos');
        await expect(page.getByTestId('nav-dock')).toBeVisible();
        await expect(page.getByTestId('app-data-loading-screen')).toHaveCount(0);
        await readsPast(held, 0);
        await goOffline(page, true);
        await expect(page.getByTestId('network-status-label')).toHaveText('Offline');
        readsBeforeTap = held.count();
        await startFrames(page);
        await navigateTo(page, 'home');
      }

      const offline = way === 'reload on Home, offline' || way === 'dock tap, offline';
      // Seen from the action, while the slowed copy read still holds the load
      if (offline) await homeLoadFinished(page);
      await expect(page.getByTestId('events-empty-placeholder')).toBeVisible();
      await firstFrameShot(page, testInfo, name);
      if (held) {
        // The read was really held, so the line came from the saved copy
        await readsPast(held, 0);
      }
      // Late frames, and Home's own refresh, are in the recording
      await letFramesPass(page, 60);
      expectLineAtOnce(await stopRecording(page), reload);
      if (offline) {
        if (aborted) expect(aborted.count(), 'no events read was needed').toBe(0);
        if (held) expect(held.count(), 'no events read was needed').toBe(readsBeforeTap);
      }

      held?.release();
      await expect(page.getByTestId('events-empty-placeholder')).toBeVisible();
      await expect(page.getByTestId('events-load-error')).toHaveCount(0);
    });
  }

  test('[P0] the server answering with an event replaces the line with its card', async ({
    page,
    supabaseAdmin,
    pair,
  }, testInfo) => {
    await saveEmptyCopy(page);
    await seedEvent(supabaseAdmin, {
      userId: pair.userId,
      label: 'Seeded Event E2E',
      eventDate: isoDateDaysFromNow(12, new Date()),
      description: 'Added after the copy was saved',
      icon: 'calendar',
    });
    const held = await holdReads(page, UPCOMING_EVENTS_READ);
    await startFramesOnNextLoad(page);
    await page.reload();

    await expect(page.getByTestId('events-empty-placeholder')).toBeVisible();
    await firstFrameShot(page, testInfo, 'server-has-an-event-line');
    await readsPast(held, 0);
    await expect(page.getByTestId(CARD)).toHaveCount(0);

    held.release();
    await expect(page.getByTestId(CARD)).toBeVisible();
    await expect(page.getByTestId('events-empty-placeholder')).toHaveCount(0);
    await firstFrameShot(page, testInfo, 'server-has-an-event-card', CARD);
    await letFramesPass(page, 60);
    expectLineAtOnce(await stopRecording(page), true, true);
  });

  test('[P0] a saved copy holding only a past event shows the line from the first frame', async ({
    page,
    supabaseAdmin,
    pair,
  }, testInfo) => {
    await seedEvent(supabaseAdmin, {
      userId: pair.userId,
      label: 'Past Event E2E',
      eventDate: isoDateDaysFromNow(-3, new Date()),
      icon: 'calendar',
    });
    await page.goto('/');
    await homeShown(page);
    await expect(page.getByTestId('events-empty-placeholder')).toBeVisible();
    await expect
      .poll(
        async () => (await savedLocalCopy<unknown[]>(page, 'events'))?.length,
        'premise: the copy holds the one past event'
      )
      .toBe(1);

    const held = await holdReads(page, UPCOMING_EVENTS_READ);
    await slowEventsCopyRead(page, COPY_READ_DELAY_MS);
    await startFramesOnNextLoad(page);
    await page.reload();

    await expect(page.getByTestId('events-empty-placeholder')).toBeVisible();
    await firstFrameShot(page, testInfo, 'past-only-copy');
    await readsPast(held, 0);
    await letFramesPass(page, 60);
    expectLineAtOnce(await stopRecording(page), true);

    held.release();
    await expect(page.getByTestId('events-empty-placeholder')).toBeVisible();
    await expect(page.getByTestId('events-load-error')).toHaveCount(0);
  });

  test('[P0] a saved empty copy keeps the line when the read fails, never the error line', async ({
    page,
  }, testInfo) => {
    await saveEmptyCopy(page);
    const read = await abortReads(page, UPCOMING_EVENTS_READ);
    await startFramesOnNextLoad(page);
    await page.reload();

    await expect(page.getByTestId('events-empty-placeholder')).toBeVisible();
    await firstFrameShot(page, testInfo, 'saved-empty-read-failed');
    // postgrest-js retries a failed read (1 s, 2 s, 4 s) before it gives up;
    // the store holds the error once Home's load has failed
    await recurseUntil(
      () => page.evaluate(() => window.__APP_STORE__?.getState().eventsError ?? null),
      (error) => {
        expect(error, "Home's events load failed").not.toBeNull();
      },
      { timeout: 30_000 }
    );
    expect(read.count(), 'premise: the read was aborted').toBeGreaterThan(0);
    // Frames after the failure reached the screen are in the recording
    await letFramesPass(page, 60);
    expectLineAtOnce(await stopRecording(page), true);

    await expect(page.getByTestId('events-empty-placeholder')).toBeVisible();
    await expect(page.getByTestId('events-load-error')).toHaveCount(0);
  });

  test('[P1] with no saved copy the slot stays empty until the first load answers', async ({
    page,
  }) => {
    const held = await holdReads(page, UPCOMING_EVENTS_READ);
    await page.goto('/');
    await homeShown(page);
    // Record the reload from its first frame, so a line that shows and goes
    // before any check is still caught
    await startFramesOnNextLoad(page);
    await page.reload();
    await homeShown(page);
    await expect(page.getByTestId('time-together')).toBeVisible();
    await readsPast(held, 0);
    expect(await savedLocalCopy(page, 'events'), 'premise: nothing is saved').toBeNull();
    await letFramesPass(page, 60);

    // Every frame so far is before the release
    const { frames } = await stopRecording(page);
    expect(
      frames.some((frame) => frame.present.includes('home-view')),
      'premise: Home is drawn in a recorded frame'
    ).toBe(true);
    expect(
      frames.filter(
        (frame) =>
          frame.present.includes('events-empty-placeholder') ||
          frame.present.includes('events-load-error')
      )
    ).toEqual([]);

    held.release();
    await expect(page.getByTestId('events-empty-placeholder')).toBeVisible();
    await expect(page.getByTestId('events-load-error')).toHaveCount(0);
  });

  test('[P1] with no saved copy and the read failing, the error line shows and the empty line never does', async ({
    page,
  }) => {
    const read = await abortReads(page, UPCOMING_EVENTS_READ);
    await page.goto('/');
    await homeShown(page);
    await startFramesOnNextLoad(page);
    await page.reload();
    // postgrest-js retries a failed read (1 s, 2 s, 4 s) before it gives up
    await expect(page.getByTestId('events-load-error')).toBeVisible({ timeout: 30_000 });
    expect(read.count(), 'premise: the read was aborted').toBeGreaterThan(0);
    await letFramesPass(page, 60);

    const { frames } = await stopRecording(page);
    expect(frames.some((frame) => frame.present.includes('events-load-error'))).toBe(true);
    expect(frames.filter((frame) => frame.present.includes('events-empty-placeholder'))).toEqual([]);
  });
});
