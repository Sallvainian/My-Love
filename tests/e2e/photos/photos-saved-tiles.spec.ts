/**
 * E2E: every saved photo shows on the tile's first frame (epic 15, story 15.4;
 * backlog bug 9).
 *
 * Each Photos tile used to start with no image: it waited for an
 * IntersectionObserver report, read the blob from IndexedDB, made a fresh blob
 * URL and faded the `<img>` in over 300 ms, so every visit showed grey pulsing
 * tiles and then a fade. The saved images of the gallery's first page (20
 * tiles) are now held loaded in memory before the list shows, and each next
 * page before the gallery reveals it (`src/services/heldImages.ts`).
 *
 * Measured frame by frame (`first-frames.ts`, `expectTilesShownAtOnce`): from
 * the first frame after the action, the grid is drawn with no skeleton or
 * spinner, and every tile in view shows its photo at opacity 1 (no grey or
 * pulsing box, no fade). Each way in saves a screenshot as Photos first shows.
 *
 * One fixture: 26 photos of the worker pair (the newest page is photos 0-19,
 * the next page 20-25), the first the partner's. Every test first primes the
 * device: Photos is opened online until all 26 images are in the image cache
 * and the `photos` copy holds all 26.
 *
 * 1. The dock, the first time since the page loaded and again later.
 * 2. A reload online; a reload with the photo read and Storage aborted, then
 *    offline; the dock offline.
 * 3. Scrolling down through the next revealed page.
 * 4. A photo whose image is not saved shows the loading placeholder until its
 *    download lands, and "Not saved on this device" offline.
 *
 * playwright-utils deviation: the held and aborted requests use `page.route`,
 * which `interceptNetworkCall` cannot hold in place before a reload.
 */
import type { Locator, Page, TestInfo } from '@playwright/test';
import { test as base, expect } from '../../support/merged-fixtures';
import {
  expectTilesShownAtOnce,
  installFirstFrames,
  letFramesPass,
  startFrames,
  startFramesOnNextLoad,
  stopRecording,
} from '../../support/helpers/first-frames';
import { imageCached } from '../../support/helpers/indexed-db';
import { homeShown, scrollUntil } from '../../support/helpers/love-notes-first-frame';
import { navigateTo } from '../../support/helpers/navigation';
import { goOffline } from '../../support/helpers/offline';
import {
  expectAlbumIsSeeded,
  reloadWithoutServerThenGoOffline,
  savedPhotoIds,
  seedPhotos,
  tile,
  type SeededPhoto,
} from '../../support/helpers/photos';
import { PHOTOS_LIST_READ } from '../../support/helpers/reads';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

// Tracing corrupts when the context goes offline (see network-status.spec.ts).
base.use({ trace: 'off', video: 'off' });

/** Photos in the fixture; the first page is the newest 20. */
const TOTAL = 26;

const test = base.extend<{ album: SeededPhoto[] }>({
  album: async ({ page, supabaseAdmin, cleanup }, use) => {
    await dismissWelcomeSplash(page);
    await installFirstFrames(page);
    const album = await seedPhotos(supabaseAdmin, cleanup, TOTAL, 'tiles');
    await expectAlbumIsSeeded(supabaseAdmin, album);
    await use(album);
  },
});

/** Whether any part of the element is on screen. */
async function inViewport(locator: Locator): Promise<boolean> {
  if ((await locator.count()) === 0) return false;
  return locator.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return rect.bottom > 0 && rect.top < window.innerHeight && rect.height > 0;
  });
}

/**
 * Open Photos from a fresh load and wait until the device holds everything the
 * ways below draw from: every image in the image cache and every photo in the
 * `photos` copy.
 */
async function prime(page: Page, album: SeededPhoto[]) {
  await page.goto('/photos');
  await expect(tile(page, album[0].caption)).toBeVisible();
  for (const photo of album) {
    await expect
      .poll(() => imageCached(page, photo.path), `premise: ${photo.path} is cached`)
      .toBe(true);
  }
  await expect
    .poll(async () => {
      const ids = (await savedPhotoIds(page)) ?? [];
      return album.every((photo) => ids.includes(photo.id));
    }, 'premise: the photos copy holds the whole album')
    .toBe(true);
}

/** Home, with the app started and the dock drawn. */
async function atHome(page: Page) {
  await page.goto('/');
  await homeShown(page);
}

/** The grid is drawn with the album's newest photo in it; a screenshot for the review. */
async function firstShot(page: Page, testInfo: TestInfo, way: string, album: SeededPhoto[]) {
  await expect(tile(page, album[0].caption)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath(`first-frame-${way}.png`) });
}

/** The opening has finished: late frames are in. */
async function openingSettled(page: Page) {
  await letFramesPass(page, 40);
}

test.describe('A saved photo shows on its tile at the first frame', () => {
  test.describe.configure({ timeout: 120_000 });

  test('[P0] the dock, the first time since the page loaded', async ({ page, album }, testInfo) => {
    await prime(page, album);
    await atHome(page);

    const listRead = page.waitForResponse(PHOTOS_LIST_READ);
    await startFrames(page);
    await navigateTo(page, 'photos');
    await firstShot(page, testInfo, 'dock-first', album);
    await listRead;
    await openingSettled(page);

    expectTilesShownAtOnce(await stopRecording(page), { captions: [album[0].caption] });
  });

  test('[P0] the dock, again later', async ({ page, album }, testInfo) => {
    await prime(page, album);
    await navigateTo(page, 'home');
    await homeShown(page);

    await startFrames(page);
    await navigateTo(page, 'photos');
    await firstShot(page, testInfo, 'dock-later', album);
    await openingSettled(page);

    expectTilesShownAtOnce(await stopRecording(page), { captions: [album[0].caption] });
  });

  test('[P0] a reload online', async ({ page, album }, testInfo) => {
    await prime(page, album);

    await startFramesOnNextLoad(page);
    await page.reload();
    await firstShot(page, testInfo, 'reload', album);
    await openingSettled(page);

    expectTilesShownAtOnce(await stopRecording(page), {
      reload: true,
      captions: [album[0].caption],
    });
  });

  test('[P0] a reload with the photo read and Storage aborted, then offline', async ({
    page,
    album,
  }, testInfo) => {
    await prime(page, album);

    await startFramesOnNextLoad(page);
    await reloadWithoutServerThenGoOffline(page);
    await firstShot(page, testInfo, 'reload-aborted-offline', album);
    await openingSettled(page);

    expectTilesShownAtOnce(await stopRecording(page), {
      reload: true,
      captions: [album[0].caption],
    });
  });

  test('[P0] the dock, offline', async ({ page, album }, testInfo) => {
    await prime(page, album);
    await atHome(page);
    await goOffline(page, true);
    await expect(page.getByTestId('network-status-label')).toHaveText('Offline');

    await startFrames(page);
    await navigateTo(page, 'photos');
    await firstShot(page, testInfo, 'dock-offline', album);
    await openingSettled(page);

    expectTilesShownAtOnce(await stopRecording(page), { captions: [album[0].caption] });
  });

  test('[P0] scrolling down through the next revealed page', async ({ page, album }, testInfo) => {
    await prime(page, album);
    await atHome(page);
    await navigateTo(page, 'photos');
    await expect(tile(page, album[0].caption)).toBeVisible();
    await openingSettled(page);
    await page.mouse.move(640, 360);

    await startFrames(page);
    await scrollUntil(page, 240, () =>
      inViewport(page.getByTestId('photo-gallery-end-message'))
    );
    await expect(page.getByTestId('photo-gallery-end-message')).toBeInViewport();
    await expect(tile(page, album[TOTAL - 1].caption)).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('first-frame-scroll-end.png') });
    await openingSettled(page);

    expectTilesShownAtOnce(await stopRecording(page), {
      captions: album.map((photo) => photo.caption),
    });
  });

  test.describe('a photo whose image is not saved on the device', () => {
    /** A photo newer than the rest, whose image the device has never cached. */
    async function addUnsavedPhoto(
      album: SeededPhoto[],
      supabaseAdmin: Parameters<typeof seedPhotos>[0],
      cleanup: Parameters<typeof seedPhotos>[1]
    ) {
      const [late] = await seedPhotos(supabaseAdmin, cleanup, 1, 'late');
      await expectAlbumIsSeeded(supabaseAdmin, [late, ...album]);
      const forThisPhoto = (url: URL) =>
        url.pathname.includes('/storage/v1/object/') && url.pathname.includes(late.path);
      return { late, forThisPhoto };
    }

    test('[P0] shows the loading placeholder until the download lands, then the photo', async ({
      page,
      album,
      supabaseAdmin,
      cleanup,
    }) => {
      await prime(page, album);
      const { late, forThisPhoto } = await addUnsavedPhoto(album, supabaseAdmin, cleanup);
      let release!: () => void;
      const released = new Promise<void>((resolve) => (release = resolve));
      let held = 0;
      await page.route(forThisPhoto, async (route) => {
        held += 1;
        await released;
        await route.continue();
      });
      try {
        await page.reload();
        const card = tile(page, late.caption);

        // The download is held: the placeholder shows, with no image drawn
        await expect(card.getByTestId('photo-grid-item-loading')).toBeVisible();
        await expect.poll(() => held, 'premise: the download was asked for').toBeGreaterThan(0);
        await expect(card.getByTestId('photo-grid-item-not-saved')).toHaveCount(0);
        expect(await imageCached(page, late.path)).toBe(false);

        release();
        await expect(card.getByTestId('photo-grid-item-image')).toHaveAttribute('src', /^blob:/);
        await expect(card.getByTestId('photo-grid-item-loading')).toHaveCount(0);
        await expect.poll(() => imageCached(page, late.path)).toBe(true);
      } finally {
        release();
        await page.unroute(forThisPhoto);
      }
    });

    test('[P0] shows "Not saved on this device" offline', async ({
      page,
      album,
      supabaseAdmin,
      cleanup,
    }) => {
      await prime(page, album);
      const { late, forThisPhoto } = await addUnsavedPhoto(album, supabaseAdmin, cleanup);
      let refused = 0;
      await page.route(forThisPhoto, (route) => {
        refused += 1;
        return route.abort();
      });
      try {
        await page.reload();
        const card = tile(page, late.caption);

        // Online, the download is refused: the photo is listed, its image is not saved
        await expect(card).toBeVisible();
        await expect
          .poll(() => refused, 'premise: Storage was asked and refused')
          .toBeGreaterThan(0);
        await expect
          .poll(async () => ((await savedPhotoIds(page)) ?? []).includes(late.id), 'premise: listed')
          .toBe(true);
        expect(await imageCached(page, late.path)).toBe(false);

        // Offline, a tile that mounts fresh has no saved image to draw
        await navigateTo(page, 'home');
        await homeShown(page);
        await goOffline(page, true);
        await expect(page.getByTestId('network-status-label')).toHaveText('Offline');
        await navigateTo(page, 'photos');
        await expect(card).toBeVisible();
        await expect(card.getByTestId('photo-grid-item-not-saved')).toBeVisible();
        await expect(card.getByTestId('photo-grid-item-not-saved')).toHaveText(
          'Not saved on this device'
        );
        expect(await imageCached(page, late.path)).toBe(false);
        // The saved photos beside it still show
        await expect(
          tile(page, album[0].caption).getByTestId('photo-grid-item-not-saved')
        ).toHaveCount(0);
      } finally {
        await page.unroute(forThisPhoto);
      }
    });
  });
});
