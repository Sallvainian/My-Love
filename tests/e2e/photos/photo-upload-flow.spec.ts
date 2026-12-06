/**
 * E2E: uploads through the Upload Photo dialog that reach the server (trace
 * PHOTO-03 and PHOTO-04).
 *
 * `photo-upload.spec.ts` opens the dialog and chooses a picture; nothing there
 * presses Upload while online. Here three uploads go the whole way on the
 * local stack, with nothing stubbed but one dropped answer:
 *
 * - the shrinking: the dialog decodes the chosen picture and redraws it on a
 *   canvas, which only a browser can do, so every unit test mocks it. A 2100
 *   by 1400 PNG goes in and the test reads what Storage holds: a JPEG of 2048
 *   by 1365 (1400 * 2048 / 2100, rounded down) with fewer bytes. The PNG's
 *   pixels are stored uncompressed, about 8.8 MB, so it is larger than any
 *   JPEG of it and still under the bucket's 10 MB: were the dialog to send the
 *   chosen file, the upload would be accepted and the test would fail on what
 *   was stored, not on a refusal.
 * - a whole upload: into an album of two, Upload is pressed once, the new
 *   photo is first in the store and in the grid, and the dialog closes with no
 *   further tap. How long it waits (3 seconds) is
 *   `PhotoUpload.autoClose.test.tsx`'s subject.
 * - Retry: the first row write reaches the server and its answer is dropped
 *   (fetched, then aborted as a lost connection), which is the failure the
 *   dialog's reused upload key exists for. A write that never reached the
 *   server would end with one photo whatever key Retry used.
 *
 * Each test waits for the upload's own answers, then reads the store, then the
 * screen, then the server.
 *
 * Test data: what THIS worker's user (`resolveOwnPair`, keyed on
 * TEST_PARALLEL_INDEX) uploads, found by a caption no other photo has and
 * removed at teardown with its stored file and the partner's bell line
 * (`deferUploadedPhotoRemoval`, deferred before the upload), and the two photos
 * `seedPhotos` adds and removes. No partner is linked or unlinked, no password
 * reset, no shared row nulled.
 *
 * Run:
 *   supabase start
 *   npx playwright test tests/e2e/photos/photo-upload-flow.spec.ts --project=chromium
 */
import { randomUUID } from 'node:crypto';
import type { Page, Route } from '@playwright/test';
import type { InterceptNetworkCallFn } from '@seontechnologies/playwright-utils/intercept-network-call';
import { log } from '@seontechnologies/playwright-utils';
import { test, expect } from '../../support/merged-fixtures';
import { jpegSize } from '../../support/helpers/jpeg';
import { PNG_FILE, solidPngFile } from '../../support/helpers/love-notes';
import {
  deferUploadedPhotoRemoval,
  expectAlbumIsSeeded,
  openGallery,
  PHOTOS_BUCKET,
  seedPhotos,
  tile,
  uploadedPhotos,
} from '../../support/helpers/photos';
import { PHOTOS_PATH, PHOTOS_READS, STORAGE_OBJECT_READS } from '../../support/helpers/reads';
import { recurseUntil } from '../../support/helpers/recurse';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

/** The row write's path, as the page sends it. */
const ROW_WRITE = PHOTOS_PATH;

test.beforeEach(async ({ page }) => {
  await dismissWelcomeSplash(page);
});

/** Open the dialog from the gallery, choose `picture` and type `caption`. */
async function chooseWithCaption(page: Page, picture: typeof PNG_FILE, caption: string) {
  await page
    .getByTestId('photo-gallery-upload-fab')
    .or(page.getByTestId('photo-gallery-empty-upload-button'))
    .click();
  await expect(page.getByTestId('photo-upload-modal')).toBeVisible();
  await page.getByTestId('photo-upload-file-input').setInputFiles(picture);
  await expect(page.getByTestId('photo-upload-preview-image')).toBeVisible();
  await page.getByTestId('photo-upload-caption-input').fill(caption);
  await expect(page.getByTestId('photo-upload-caption-input')).toHaveValue(caption);
}

/**
 * Press Upload and wait for Storage's answer to the file write and the
 * server's answer to the row write.
 */
async function pressUpload(page: Page, interceptNetworkCall: InterceptNetworkCallFn) {
  const fileWrite = interceptNetworkCall({ method: 'POST', url: STORAGE_OBJECT_READS });
  const rowWrite = interceptNetworkCall({ method: 'POST', url: PHOTOS_READS });
  await page.getByTestId('photo-upload-submit-button').click();
  expect((await fileWrite).status, 'Storage took the file').toBe(200);
  expect((await rowWrite).status, 'the row write was answered').toBe(201);
}

/** The id and caption of every photo the store holds, in its order. */
function storePhotos(page: Page): Promise<{ id: string; caption: string | null }[]> {
  return page.evaluate(() =>
    (window.__APP_STORE__?.getState().photos ?? []).map((p) => ({ id: p.id, caption: p.caption }))
  );
}

/** The files the worker user's folder holds now and did not hold `before`. */
function added(files: string[], before: string[]): string[] {
  return files.filter((file) => !before.includes(file));
}

test.describe('An upload through the Upload Photo dialog', () => {
  test('[P1] a 2100 by 1400 PNG is stored as a smaller JPEG of 2048 by 1365', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }) => {
    const caption = `E2E upload shrink ${randomUUID()}`;
    const filesBefore = await deferUploadedPhotoRemoval(page, supabaseAdmin, cleanup, caption);

    // GIVEN: a PNG wider than 2048 px whose pixels are stored uncompressed.
    const picture = solidPngFile(2100, 1400, [200, 60, 90], 0);
    // Premise: what goes in is a PNG, so a JPEG coming out was made by the app,
    // and it is under the bucket's 10 MB, so the bucket would take it as it is.
    expect([...picture.buffer.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
    expect(picture.buffer.length).toBeGreaterThan(8 * 1024 * 1024);
    expect(picture.buffer.length).toBeLessThan(10 * 1024 * 1024);
    await openGallery(page, interceptNetworkCall);
    await chooseWithCaption(page, picture, caption);

    // WHEN: it is uploaded.
    await pressUpload(page, interceptNetworkCall);

    // THEN: the store holds it, the dialog says so, and the server has one row
    // and one file for it.
    await recurseUntil(
      () => storePhotos(page),
      (photos) => {
        expect(photos.map((photo) => photo.caption)).toContain(caption);
      }
    );
    await expect(
      page.getByTestId('photo-upload-modal').getByRole('heading', { name: 'Photo uploaded!' })
    ).toBeVisible();
    const { rows, files } = await uploadedPhotos(supabaseAdmin, caption);
    expect(rows).toHaveLength(1);
    const [row] = rows;
    expect(added(files, filesBefore)).toEqual([row.storage_path]);

    // AND: the stored file is a JPEG of 2048 by 1365, smaller in bytes than
    // the picture chosen, and the row gives that file's size.
    const stored = await supabaseAdmin.storage.from(PHOTOS_BUCKET).download(row.storage_path);
    expect(stored.error).toBeNull();
    const uploaded = Buffer.from(await stored.data!.arrayBuffer());
    expect([...uploaded.subarray(0, 3)], 'the stored file starts as a JPEG does').toEqual([
      0xff, 0xd8, 0xff,
    ]);
    expect(jpegSize(uploaded)).toEqual({ width: 2048, height: 1365 });
    expect(uploaded.length).toBeLessThan(picture.buffer.length);
    expect(row).toEqual(
      expect.objectContaining({
        mime_type: 'image/jpeg',
        file_size: uploaded.length,
        width: 2048,
        height: 1365,
      })
    );
  });

  test('[P1] Upload pressed once puts the photo first in the album, and the dialog closes itself', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }) => {
    // GIVEN: an album of two photos, the newer the partner's, the older the
    // worker user's own.
    const seeded = await seedPhotos(supabaseAdmin, cleanup, 2, 'upload-flow');
    await expectAlbumIsSeeded(supabaseAdmin, seeded);
    const caption = `E2E upload whole ${randomUUID()}`;
    const filesBefore = await deferUploadedPhotoRemoval(page, supabaseAdmin, cleanup, caption);
    await openGallery(page, interceptNetworkCall);
    const tiles = page.getByTestId('photo-gallery-grid').getByTestId('photo-grid-item');
    await expect(tiles).toHaveCount(2);
    await expect(tiles.nth(0)).toHaveAccessibleName(seeded[0].caption);
    await expect(tiles.nth(1)).toHaveAccessibleName(seeded[1].caption);

    // WHEN: a small picture is uploaded, with Upload pressed once.
    await chooseWithCaption(page, solidPngFile(40, 30, [90, 140, 200]), caption);
    await pressUpload(page, interceptNetworkCall);

    // THEN: the store's first photo is the new one, ahead of the two seeded.
    await recurseUntil(
      () => storePhotos(page),
      (photos) => {
        expect(photos.map((photo) => photo.caption)).toEqual([
          caption,
          seeded[0].caption,
          seeded[1].caption,
        ]);
      }
    );

    // AND: the dialog says so, then closes with no further tap.
    const dialog = page.getByTestId('photo-upload-modal');
    await expect(dialog.getByRole('heading', { name: 'Photo uploaded!' })).toBeVisible();
    await expect(dialog).toBeHidden();

    // AND: the grid's first tile is the new one, ahead of the two seeded.
    await expect(tiles).toHaveCount(3);
    await expect(tiles.nth(0)).toHaveAccessibleName(caption);
    await expect(tiles.nth(1)).toHaveAccessibleName(seeded[0].caption);
    await expect(tiles.nth(2)).toHaveAccessibleName(seeded[1].caption);

    // AND: the server has one row and one file for it, and the store's photo
    // is that row.
    const { rows, files } = await uploadedPhotos(supabaseAdmin, caption);
    expect(rows).toHaveLength(1);
    expect(added(files, filesBefore)).toEqual([rows[0].storage_path]);
    expect((await storePhotos(page))[0]).toEqual({ id: rows[0].id, caption });
  });

  test('[P1] Retry after a row write whose answer was lost adds no second photo', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }) => {
    const caption = `E2E upload retry ${randomUUID()}`;
    const filesBefore = await deferUploadedPhotoRemoval(page, supabaseAdmin, cleanup, caption);

    // Both attached before the app loads and signs in, so no row write goes unseen.
    let rowWrites = 0;
    // playwright-utils deviation: counts every row write the page sends, the aborted one too, so the test can assert the client did not send the failed write again; interceptNetworkCall's observe mode waits for one match and throws on a request that gets no response.
    page.on('request', (request) => {
      if (request.method() === 'POST' && new URL(request.url()).pathname === ROW_WRITE) {
        rowWrites += 1;
      }
    });
    let answerDropped = false;
    let markStored: (status: number) => void = () => {};
    const storedThenDropped = new Promise<number>((resolve) => (markStored = resolve));
    const dropFirstAnswer = async (route: Route) => {
      if (route.request().method() !== 'POST' || answerDropped) return route.fallback();
      answerDropped = true;
      // The server stores the row; the page never hears of it.
      const answer = await route.fetch();
      await route.abort('failed');
      markStored(answer.status());
    };
    // playwright-utils deviation: the route lets the first row write reach the server and then aborts it, so the write is stored and its answer is lost, and is taken off for the second try; interceptNetworkCall can neither abort a request nor be removed.
    await page.route(PHOTOS_READS, dropFirstAnswer);

    await openGallery(page, interceptNetworkCall);
    await chooseWithCaption(page, PNG_FILE, caption);

    await log.step('Upload: the row is stored and its answer is lost');
    const fileWrite = interceptNetworkCall({ method: 'POST', url: STORAGE_OBJECT_READS });
    await page.getByTestId('photo-upload-submit-button').click();
    expect((await fileWrite).status, 'Storage took the file').toBe(200);
    expect(await storedThenDropped, 'the server stored the row before the answer was lost').toBe(
      201
    );

    // The dialog shows the failure, with Retry.
    const dialog = page.getByTestId('photo-upload-modal');
    const failure = dialog.getByTestId('photo-upload-error');
    await expect(failure).toBeVisible();
    await expect(failure).toHaveText('Upload failed - no photo returned');
    const retry = dialog.getByTestId('photo-upload-retry');
    await expect(retry).toBeVisible();

    // Premise: the failed write was sent once and is on the server with its
    // file, and the store, which was told the upload failed, holds no such photo.
    expect(rowWrites).toBe(1);
    const first = await uploadedPhotos(supabaseAdmin, caption);
    expect(first.rows).toHaveLength(1);
    expect(added(first.files, filesBefore)).toEqual([first.rows[0].storage_path]);
    expect((await storePhotos(page)).filter((photo) => photo.caption === caption)).toEqual([]);

    await log.step('Retry, then Upload again');
    await page.unroute(PHOTOS_READS, dropFirstAnswer);
    await retry.click();
    await expect(dialog.getByTestId('photo-upload-caption-input')).toHaveValue(caption);
    await pressUpload(page, interceptNetworkCall);

    // THEN: the store holds one photo with the caption, the row the first try stored.
    await recurseUntil(
      () => storePhotos(page),
      (photos) => {
        expect(photos.filter((photo) => photo.caption === caption)).toEqual([
          { id: first.rows[0].id, caption },
        ]);
      }
    );

    // AND: the dialog says so, and the grid has exactly one tile with the caption.
    await expect(dialog.getByRole('heading', { name: 'Photo uploaded!' })).toBeVisible();
    await expect(tile(page, caption)).toHaveCount(1);

    // AND: the second try sent one more row write, and the server still has
    // the one row and the one file the first try stored.
    expect(rowWrites).toBe(2);
    const second = await uploadedPhotos(supabaseAdmin, caption);
    expect(second.rows).toEqual(first.rows);
    expect(added(second.files, filesBefore)).toEqual([first.rows[0].storage_path]);
  });
});
