/**
 * E2E: a love note's saved picture shows at its final size on the note's first
 * frame, and the row never changes height (epic 15, story 15.2; closes DW-619).
 *
 * A picture note's row used to start with no image, show a 192 px loading box,
 * read the blob from the image cache and let the `<img>` load it later, every
 * time the row was drawn. The pictures of saved notes are now held loaded in
 * memory before their notes enter the thread (`src/services/heldImages.ts`).
 *
 * Measured frame by frame (`first-frames.ts`, `expectPicturesShownAtOnce`):
 * from the first frame, every picture note in view has its picture loaded (no
 * loading or error box, no `<img>` still loading) and keeps the height it had
 * when it first drew. Each way in saves a screenshot as the first picture shows.
 *
 * One fixture: today and three days ago picked by both, 60 notes (the newest
 * page is notes 10-59, notes 0-9 an older page) with replies at 56 (today) and
 * 57 (three days ago), and picture notes at 4 (the older page), 20 (scrolled
 * into view) and 55 (just above the reply at 56, on screen at open). The test
 * PNG is stored in `love-notes-images` under the sender's folder.
 *
 * Every test first primes the device: Love Notes is opened and scrolled up
 * until the older page has landed, and all three pictures are in the image
 * cache and the thread's copy holds the older page.
 *
 * 1. Scrolling up through 20 and 4 and back down.
 * 2. The dock, the first time since the page loaded (online and offline) and
 *    again later; on the dock a saved picture is decoded off the frame
 *    (`decoding="async"`), never synchronously, so the tap does not wait on its
 *    full-size decode.
 * 3. Back from Daily (online and offline) and from Past questions (the reply
 *    above which the picture sits stays unmoved: DW-619).
 * 4. A reload online; a reload online with the thread's reads failing, then
 *    scrolled up to the older page's picture (start-up puts only the newest
 *    page in the thread and the older saved page joins from the device:
 *    ticket 12); a reload with the thread's reads aborted, then offline, then
 *    scrolled offline.
 * 5. An older page from the server (the copy forgotten, a reload, a scroll to
 *    the top).
 * 6. A picture that is not saved shows the loading box until its download
 *    lands, and the error box when the download and the signed URL both fail.
 *
 * playwright-utils deviation: the held and aborted requests use `page.route`,
 * which `interceptNetworkCall` cannot hold in place before a reload.
 */
import type { Page, TestInfo } from '@playwright/test';
import { test as base, expect } from '../../support/merged-fixtures';
import type { TypedSupabaseClient } from '../../support/factories';
import type { Cleanup } from '../../support/fixtures/cleanup';
import { abortReads } from '../../support/helpers/abort-reads';
import { homeShown, reviewShot, type ShotWaits } from '../../support/helpers/first-frame-steps';
import {
  expectNotesShownAtOnce,
  expectPicturesShownAtOnce,
  letFramesPass,
  startFrames,
  startFramesOnNextLoad,
  stopRecording,
} from '../../support/helpers/first-frames';
import { imageCached } from '../../support/helpers/indexed-db';
import { savedLocalCopy } from '../../support/helpers/local-copy';
import { boxOn, noteBubble, tapBox, uploadPicture } from '../../support/helpers/love-notes';
import {
  noteText,
  openingSettled,
  partnerNameShown,
  scrollOffNewest,
  scrollUntil,
  seedFirstFrameThread,
  type Fixture,
} from '../../support/helpers/love-notes-first-frame';
import {
  forgetSavedThread,
  seedThread,
  threadScroller,
} from '../../support/helpers/love-notes-thread';
import { navigateTo } from '../../support/helpers/navigation';
import { goOffline } from '../../support/helpers/offline';
import { LOVE_NOTES_READ, STORAGE_OBJECT_PART } from '../../support/helpers/reads';

// Tracing corrupts when the context goes offline (see network-status.spec.ts).
base.use({ trace: 'off', video: 'off' });
// Tall enough that the picture above the reply at 56 (about 320 px) is wholly
// on screen when the thread opens at its newest note, and above a restored reply.
base.use({ viewport: { width: 1280, height: 1200 } });

const test = base.extend<{ fixture: Fixture }>({
  fixture: async ({ page, supabaseAdmin, cleanup }, use, testInfo) => {
    await use(
      await seedFirstFrameThread(page, supabaseAdmin, cleanup, testInfo, {
        stampPrefix: 'E2E-SAVED-PICS',
        pictures: { 4: 'pic-a', 20: 'pic-b', 55: 'pic-c' },
      })
    );
  },
});

/** The picture notes' texts, oldest first: the older page, scrolled into view, at open. */
const picturesOf = (fixture: Fixture) => ({
  a: fixture.pictures['pic-a'],
  b: fixture.pictures['pic-b'],
  c: fixture.pictures['pic-c'],
});

/** Saved notes as the `love-notes` copy holds them. */
type SavedNote = { content: string; reply_day?: unknown };

/** Whether the thread is at its very top: the oldest note (0) is drawn and nothing is above it. */
function atThreadTop(page: Page, fixture: Fixture) {
  return async () =>
    (await noteText(page, `${fixture.stamp} note 0`).isVisible()) &&
    (await threadScroller(page).evaluate((el) => el.scrollTop === 0));
}

/**
 * Open Love Notes from a fresh load, scroll up until the older page has
 * landed, and wait until the device holds everything the ways below draw from:
 * the three pictures in the image cache, and the thread's copy with the older
 * page and both replies' boxes. Leaves the thread at its top.
 */
async function prime(page: Page, fixture: Fixture) {
  const { a, b, c } = picturesOf(fixture);
  await page.goto('/notes');
  await expect(noteText(page, fixture.newest)).toBeVisible();
  await expect(boxOn(page, fixture.today)).toBeVisible();
  await expect(boxOn(page, fixture.earlier)).toBeVisible();
  await threadScroller(page).hover();
  // To the very top, past the older page: the list can draw a row for a
  // moment outside the view, so "drawn" is no sign the scroll got there
  await scrollUntil(page, -240, atThreadTop(page, fixture));
  await expect(noteText(page, a.content)).toBeVisible();
  await expect(noteText(page, a.content)).toBeInViewport();
  for (const picture of [a, b, c]) {
    await expect
      .poll(() => imageCached(page, picture.path), `premise: ${picture.path} is cached`)
      .toBe(true);
  }
  await expect
    .poll(async () => {
      const saved = (await savedLocalCopy<SavedNote[]>(page, 'love-notes')) ?? [];
      const has = (content: string, box = false) =>
        saved.some((note) => note.content === content && (!box || note.reply_day !== undefined));
      return has(a.content) && has(fixture.today, true) && has(fixture.earlier, true);
    })
    .toBe(true);
}

/**
 * Scroll the thread to its end, where a fresh open lands, so a later
 * `scrollOffNewest` starts from the same place every run.
 */
async function toNewest(page: Page, fixture: Fixture) {
  await threadScroller(page).hover();
  await scrollUntil(page, 240, () =>
    threadScroller(page).evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight <= 1)
  );
  await expect(noteText(page, fixture.newest)).toBeInViewport({ ratio: 1 });
  await letFramesPass(page, 10);
}

/** What a screenshot as a picture first shows waits for: the note carrying `content` shows it. */
function pictureShown(page: Page, content: string): ShotWaits {
  return { shows: [noteBubble(page, content).getByRole('img')] };
}

/**
 * Scroll up until the oldest picture shows (a screenshot as `b` first does),
 * then all the way down to the newest note, and stop the recording.
 */
async function scrollThroughPictures(
  page: Page,
  testInfo: TestInfo,
  fixture: Fixture,
  way: string
) {
  const { a, b } = picturesOf(fixture);
  await threadScroller(page).hover();
  let shot = false;
  await scrollUntil(page, -240, async () => {
    if (!shot && (await noteText(page, b.content).isVisible())) {
      shot = true;
      await reviewShot(page, testInfo, `first-picture-${way}`, pictureShown(page, b.content));
    }
    return atThreadTop(page, fixture)();
  });
  await expect(noteText(page, a.content)).toBeVisible();
  await expect(noteText(page, a.content)).toBeInViewport();
  await scrollUntil(page, 240, () => noteText(page, fixture.newest).isVisible());
  await expect(noteText(page, fixture.newest)).toBeVisible();
  await letFramesPass(page, 30);
  return stopRecording(page);
}

test.describe('A saved love-note picture shows at its final size on the first frame', () => {
  test.describe.configure({ timeout: 120_000 });

  test('[P0] scrolling up through the pictures and back down', async ({
    page,
    fixture,
  }, testInfo) => {
    const { a, b, c } = picturesOf(fixture);
    await prime(page, fixture);
    await toNewest(page, fixture);

    await startFrames(page);
    const recording = await scrollThroughPictures(page, testInfo, fixture, 'scroll');

    expectPicturesShownAtOnce(recording, { pictures: [a.content, b.content, c.content] });
  });

  test('[P0] the dock, the first time since the page loaded', async ({
    page,
    fixture,
  }, testInfo) => {
    const { c } = picturesOf(fixture);
    await prime(page, fixture);
    await page.goto('/');
    await homeShown(page);

    await startFrames(page);
    await navigateTo(page, 'notes');
    await reviewShot(page, testInfo, 'first-picture-dock-first', pictureShown(page, c.content));
    await openingSettled(page, fixture.newest);

    expectPicturesShownAtOnce(await stopRecording(page), { pictures: [c.content] });
  });

  test('[P0] the dock, again later', async ({ page, fixture }, testInfo) => {
    const { c } = picturesOf(fixture);
    await prime(page, fixture);
    await navigateTo(page, 'home');
    await homeShown(page);

    await startFrames(page);
    await navigateTo(page, 'notes');
    await reviewShot(page, testInfo, 'first-picture-dock-later', pictureShown(page, c.content));
    await openingSettled(page, fixture.newest);

    expectPicturesShownAtOnce(await stopRecording(page), { pictures: [c.content] });
  });

  test('[P0] the dock offline, the first time since the page loaded', async ({
    page,
    fixture,
  }, testInfo) => {
    const { c } = picturesOf(fixture);
    await prime(page, fixture);
    await page.goto('/');
    await homeShown(page);
    await goOffline(page, true);
    await expect(page.getByTestId('network-status-label')).toHaveText('Offline');

    await startFrames(page);
    await navigateTo(page, 'notes');
    await reviewShot(page, testInfo, 'first-picture-dock-offline', pictureShown(page, c.content));
    await openingSettled(page, fixture.newest, { offline: true });

    expectPicturesShownAtOnce(await stopRecording(page), { pictures: [c.content] });
  });

  test('[P0] the dock: a saved picture is decoded off the frame, never synchronously', async ({
    page,
    fixture,
  }) => {
    // A held picture is the full-size original, and WebKit (Safari, the iOS
    // shell) decodes a `decoding="sync"` picture on the main thread inside the
    // frame that draws it, so the dock tap waited for every full-size decode on
    // screen. Its box still has its final size on the first frame: the `<img>`
    // is complete with its natural size as it is inserted.
    const { c } = picturesOf(fixture);
    await prime(page, fixture);
    await navigateTo(page, 'home');
    await homeShown(page);

    await startFrames(page);
    await navigateTo(page, 'notes');
    await openingSettled(page, fixture.newest);
    expectPicturesShownAtOnce(await stopRecording(page), { pictures: [c.content] });

    const picture = noteBubble(page, c.content).getByRole('img');
    await expect(picture).toHaveAttribute('src', /^blob:/);
    await expect(picture).toHaveAttribute('decoding', 'async');
    await expect(picture).toHaveJSProperty('decoding', 'async');
    await expect(picture).not.toHaveAttribute('loading');
  });

  test("[P0] Back from Daily, after tapping today's reply", async ({ page, fixture }, testInfo) => {
    const { c } = picturesOf(fixture);
    await prime(page, fixture);
    await toNewest(page, fixture);
    await scrollOffNewest(page, fixture, fixture.today);
    await tapBox(page, fixture.today, 'daily');

    await startFrames(page);
    await page.goBack();
    await reviewShot(page, testInfo, 'first-picture-back-daily', pictureShown(page, c.content));
    await openingSettled(page, fixture.today);

    const recording = await stopRecording(page);
    expectPicturesShownAtOnce(recording, { pictures: [c.content] });
    // The reply the picture sits above does not move (DW-619)
    expectNotesShownAtOnce(recording, {
      shows: fixture.today,
      partnerName: await partnerNameShown(page),
    });
  });

  test("[P0] Back from Daily offline, after tapping today's reply", async ({
    page,
    fixture,
  }, testInfo) => {
    const { c } = picturesOf(fixture);
    await prime(page, fixture);
    await toNewest(page, fixture);
    await scrollOffNewest(page, fixture, fixture.today);
    await tapBox(page, fixture.today, 'daily');
    await goOffline(page, true);
    await expect(page.getByTestId('network-status-label')).toHaveText('Offline');

    await startFrames(page);
    await page.goBack();
    await reviewShot(
      page,
      testInfo,
      'first-picture-back-daily-offline',
      pictureShown(page, c.content)
    );
    await openingSettled(page, fixture.today, { offline: true });

    const recording = await stopRecording(page);
    expectPicturesShownAtOnce(recording, { pictures: [c.content] });
    // The reply the picture sits above does not move (DW-619)
    expectNotesShownAtOnce(recording, {
      shows: fixture.today,
      partnerName: await partnerNameShown(page),
    });
  });

  test('[P0] Back from Past questions, after tapping an earlier day\'s reply', async ({
    page,
    fixture,
  }, testInfo) => {
    const { c } = picturesOf(fixture);
    await prime(page, fixture);
    await toNewest(page, fixture);
    await scrollOffNewest(page, fixture, fixture.earlier);
    await tapBox(page, fixture.earlier, 'history');

    await startFrames(page);
    await page.goBack();
    await reviewShot(page, testInfo, 'first-picture-back-history', pictureShown(page, c.content));
    await openingSettled(page, fixture.earlier);

    const recording = await stopRecording(page);
    expectPicturesShownAtOnce(recording, { pictures: [c.content] });
    expectNotesShownAtOnce(recording, {
      shows: fixture.earlier,
      partnerName: await partnerNameShown(page),
    });
  });

  test('[P0] a reload online', async ({ page, fixture }, testInfo) => {
    const { c } = picturesOf(fixture);
    await prime(page, fixture);

    await startFramesOnNextLoad(page);
    await page.reload();
    await reviewShot(page, testInfo, 'first-picture-reload', pictureShown(page, c.content));
    await openingSettled(page, fixture.newest);

    expectPicturesShownAtOnce(await stopRecording(page), {
      reload: true,
      pictures: [c.content],
    });
  });

  test("[P0] a reload online with the reads failing, then scrolled up to the older page's picture", async ({
    page,
    fixture,
  }, testInfo) => {
    const { a, b, c } = picturesOf(fixture);
    await prime(page, fixture);
    // The thread's reads fail, so no server answer replaces the saved notes
    // waiting below the newest page: the scroll up gets them from the device
    const reads = await abortReads(page, LOVE_NOTES_READ);

    await page.reload();
    await expect(noteText(page, fixture.newest)).toBeVisible();
    await expect.poll(reads.count, 'premise: the thread read was aborted').toBeGreaterThan(0);
    await expect
      .poll(() => page.evaluate(() => window.__APP_STORE__?.getState().notesIsLoading))
      .toBe(false);
    // Online: the browser says so, and no network status (Offline) shows
    expect(await page.evaluate(() => navigator.onLine), 'premise: online').toBe(true);
    await expect(page.getByTestId('network-status-label'), 'premise: online').toHaveCount(0);
    expect(
      await page.evaluate(() => window.__APP_STORE__?.getState().notesOlderSaved),
      'premise: the older saved notes wait on the device'
    ).toBe(true);
    const hasOldest = () =>
      page.evaluate(
        (content) =>
          window.__APP_STORE__?.getState().notes.some((note) => note.content === content) ?? false,
        `${fixture.stamp} note 0`
      );
    expect(await hasOldest(), 'premise: the older page is not in the thread yet').toBe(false);

    // WHEN: the reader scrolls up to the older page's picture and back down
    await startFrames(page);
    const recording = await scrollThroughPictures(
      page,
      testInfo,
      fixture,
      'reload-reads-failing-scroll'
    );

    // THEN: every picture, the older page's included, shows at once
    expect(await hasOldest(), 'the older page joined').toBe(true);
    expectPicturesShownAtOnce(recording, { pictures: [a.content, b.content, c.content] });
  });

  test("[P0] a reload with the reads aborted, then offline, then scrolled offline", async ({
    page,
    fixture,
  }, testInfo) => {
    const { a, b, c } = picturesOf(fixture);
    await prime(page, fixture);
    const reads = await abortReads(page, LOVE_NOTES_READ);

    await startFramesOnNextLoad(page);
    await page.reload();
    await reviewShot(
      page,
      testInfo,
      'first-picture-reload-reads-aborted',
      pictureShown(page, c.content)
    );
    await expect(noteText(page, fixture.newest)).toBeVisible();
    await expect.poll(reads.count, 'premise: the thread read was aborted').toBeGreaterThan(0);
    await expect
      .poll(() => page.evaluate(() => window.__APP_STORE__?.getState().notesIsLoading))
      .toBe(false);
    await letFramesPass(page, 30);
    expectPicturesShownAtOnce(await stopRecording(page), {
      reload: true,
      pictures: [c.content],
    });

    // Offline, the saved notes scroll with their pictures showing at once
    await goOffline(page, true);
    await expect(page.getByTestId('network-status-label')).toHaveText('Offline');
    await startFrames(page);
    const recording = await scrollThroughPictures(page, testInfo, fixture, 'offline-scroll');
    expectPicturesShownAtOnce(recording, { pictures: [a.content, b.content, c.content] });
  });

  test('[P0] an older page from the server', async ({ page, fixture }, testInfo) => {
    const { a, b, c } = picturesOf(fixture);
    await prime(page, fixture);
    // The copy forgotten, a reload opens on the newest page the server gives
    await forgetSavedThread(page);
    await page.reload();
    await openingSettled(page, fixture.newest);
    const hasOldest = () =>
      page.evaluate(
        (content) =>
          window.__APP_STORE__?.getState().notes.some((note) => note.content === content) ?? false,
        a.content
      );
    expect(await hasOldest(), 'premise: the older page is not loaded yet').toBe(false);

    // WHEN: the reader scrolls up until the older page lands, and on to its picture
    await startFrames(page);
    const recording = await scrollThroughPictures(page, testInfo, fixture, 'older-page');

    // THEN: the older page's picture shows at once
    expect(await hasOldest(), 'the older page landed').toBe(true);
    expectPicturesShownAtOnce(recording, { pictures: [a.content, b.content, c.content] });
  });

  test.describe('a picture that is not saved on the device', () => {
    /** A picture note newer than the rest, whose image the image cache does not hold. */
    async function addUnsavedPicture(
      fixture: Fixture,
      supabaseAdmin: TypedSupabaseClient,
      cleanup: Cleanup
    ) {
      const name = `${fixture.stamp}-late.png`;
      const path = await uploadPicture(supabaseAdmin, cleanup, { folder: fixture.userId, name });
      const content = `${fixture.stamp} late-picture`;
      await seedThread(supabaseAdmin, cleanup, [{ content, mine: true, imagePath: path }]);
      const forThisPicture = (url: URL) =>
        url.pathname.includes(STORAGE_OBJECT_PART) && url.pathname.includes(name);
      return { content, path, forThisPicture };
    }

    test('[P0] shows the loading box until the download lands, then the picture', async ({
      page,
      fixture,
      supabaseAdmin,
      cleanup,
    }) => {
      await prime(page, fixture);
      const late = await addUnsavedPicture(fixture, supabaseAdmin, cleanup);
      let release!: () => void;
      const released = new Promise<void>((resolve) => (release = resolve));
      let held = 0;
      await page.route(late.forThisPicture, async (route) => {
        held += 1;
        await released;
        await route.continue();
      });
      try {
        await page.reload();
        const row = noteBubble(page, late.content);

        // The download is held: the loading box shows, with no picture
        await expect(row.getByTestId('love-note-image-loading')).toBeVisible();
        await expect.poll(() => held, 'premise: the download was asked for').toBeGreaterThan(0);
        await expect(row.getByRole('img')).toHaveCount(0);
        expect(await imageCached(page, late.path)).toBe(false);

        release();
        await expect(row.getByRole('img')).toBeVisible();
        await expect(row.getByTestId('love-note-image-loading')).toHaveCount(0);
        await expect.poll(() => imageCached(page, late.path)).toBe(true);
      } finally {
        release();
        await page.unroute(late.forThisPicture);
      }
    });

    test('[P0] ends on the error box when the download and the signed URL both fail', async ({
      page,
      fixture,
      supabaseAdmin,
      cleanup,
    }) => {
      await prime(page, fixture);
      const late = await addUnsavedPicture(fixture, supabaseAdmin, cleanup);
      let aborted = 0;
      await page.route(late.forThisPicture, (route) => {
        aborted += 1;
        return route.abort();
      });
      try {
        await page.reload();
        const row = noteBubble(page, late.content);

        await expect(row.getByTestId('love-note-image-error')).toBeVisible();
        expect(aborted, 'premise: Storage was asked and refused').toBeGreaterThan(1);
        await expect(row.getByTestId('love-note-image-loading')).toHaveCount(0);
        await expect(row.getByRole('img')).toHaveCount(0);
        expect(await imageCached(page, late.path)).toBe(false);
      } finally {
        await page.unroute(late.forThisPicture);
      }
    });
  });
});
