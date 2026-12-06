/**
 * E2E: a photo stays in the album when its stored file could not be deleted
 * (epic 17, story 17.8; E17-REQ-36).
 *
 * `photoService.deletePhoto` deletes the stored file first, then the album
 * row. It used to log a failed file delete and delete the row anyway, so the
 * photo left the album while its file stayed in Storage, where nobody could
 * see or remove it. A failed file delete now stops there: the confirmation
 * stays open with "Failed to delete photo. Please try again.", the row and the
 * file stay on the server, and confirming again once Storage answers removes
 * both.
 *
 * The failure is a file delete that gets no answer, as on a dropped
 * connection: the `DELETE` to Storage is aborted in flight, and every other
 * Storage request (the image downloads) goes through.
 *
 * One fixture: two photos of the worker pair, the newer the partner's and the
 * older the worker's own, which is the one deleted.
 *
 * Run:
 *   supabase start
 *   npx playwright test tests/e2e/photos/photo-delete-file-failure.spec.ts --project=chromium
 */
import type { Page, Route } from '@playwright/test';
import { log } from '@seontechnologies/playwright-utils';
import { test as base, expect } from '../../support/merged-fixtures';
import type { TypedSupabaseClient } from '../../support/factories';
import {
  expectAlbumIsSeeded,
  seedPhotos,
  tile,
  type SeededPhoto,
} from '../../support/helpers/photos';
import { observeReadAfterNavigation } from '../../support/helpers/read-after-navigation';
import {
  PHOTO_FILES_PATH,
  PHOTOS_LIST_READ,
  PHOTOS_PATH,
  PHOTOS_READS,
  STORAGE_OBJECT_READS,
} from '../../support/helpers/reads';
import { recurseUntil } from '../../support/helpers/recurse';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

/** The paths of the two requests one photo delete sends, in the order it sends them. */
const FILE_DELETE = PHOTO_FILES_PATH;
const ROW_DELETE = PHOTOS_PATH;

const test = base.extend<{ album: SeededPhoto[] }>({
  album: async ({ page, supabaseAdmin, cleanup }, use) => {
    await dismissWelcomeSplash(page);
    const album = await seedPhotos(supabaseAdmin, cleanup, 2, 'delete');
    await expectAlbumIsSeeded(supabaseAdmin, album);
    await use(album);
  },
});

/** The path of every `DELETE` the page sends from now on, aborted ones too. */
function recordDeletes(page: Page): string[] {
  const paths: string[] = [];
  // playwright-utils deviation: records every DELETE the page sends, aborted ones too, so the test can assert that no row delete was among them; interceptNetworkCall's observe mode waits for one match, throws on a request that gets no response, and cannot prove an absence.
  page.on('request', (request) => {
    if (request.method() === 'DELETE') paths.push(new URL(request.url()).pathname);
  });
  return paths;
}

/** Whether the photo's row and its stored file are on the server. */
async function onServer(
  supabaseAdmin: TypedSupabaseClient,
  photo: SeededPhoto
): Promise<{ row: boolean; file: boolean }> {
  const rows = await supabaseAdmin.from('photos').select('id').eq('id', photo.id);
  expect(rows.error).toBeNull();
  const [folder, name] = photo.path.split('/');
  const files = await supabaseAdmin.storage.from('photos').list(folder, { search: name });
  expect(files.error).toBeNull();
  return {
    row: (rows.data ?? []).length === 1,
    file: (files.data ?? []).some((file) => file.name === name),
  };
}

/** Open the photo in the viewer, then its delete confirmation. */
async function openDeleteConfirmation(page: Page, photo: SeededPhoto) {
  await tile(page, photo.caption).click();
  const viewer = page.getByTestId('photo-viewer-overlay');
  await expect(viewer).toBeVisible();
  await viewer.getByRole('button', { name: 'Delete photo', exact: true }).click();
  const confirmation = page.getByRole('dialog', { name: 'Delete Photo?' });
  await expect(confirmation).toBeVisible();
  return confirmation;
}

test.describe('A photo whose stored file could not be deleted', () => {
  test('[P1] stays in the album with the failure shown, and is deleted on the next try', async ({
    page,
    album,
    supabaseAdmin,
    interceptNetworkCall,
  }) => {
    const [theirs, own] = album;

    // Both attached before the app loads and signs in, so no delete goes unseen.
    const deletes = recordDeletes(page);
    let markAborted: () => void = () => {};
    const fileDeleteAborted = new Promise<void>((resolve) => (markAborted = resolve));
    const dropFileDeletes = async (route: Route) => {
      if (route.request().method() !== 'DELETE') return route.fallback();
      await route.abort('failed');
      markAborted();
    };
    // playwright-utils deviation: the route aborts only Storage's DELETE, lets every other Storage request fall back, and is taken off mid-test for the second try; interceptNetworkCall can neither abort a request nor be removed.
    await page.route(STORAGE_OBJECT_READS, dropFileDeletes);

    const listRead = interceptNetworkCall({ method: 'GET', url: PHOTOS_LIST_READ });
    await page.goto('/photos');
    const list = await listRead;
    expect(list.status).toBe(200);
    expect(list.responseJson).toEqual(
      expect.arrayContaining(album.map((photo) => expect.objectContaining({ id: photo.id })))
    );
    await expect(tile(page, own.caption)).toBeVisible();

    await log.step('Confirm a delete whose file delete gets no answer');
    let confirmation = await openDeleteConfirmation(page, own);
    // From here the app may have deleted the row, so teardown no longer expects it.
    own.deletedInTest = true;
    await confirmation.getByRole('button', { name: 'Delete', exact: true }).click();
    await fileDeleteAborted;

    // The confirmation stays, with the failure and Delete usable again.
    const failure = page.getByTestId('photo-viewer-delete-error');
    await expect(failure).toBeVisible();
    await expect(failure).toHaveText('Failed to delete photo. Please try again.');
    await expect(confirmation).toBeVisible();
    await expect(confirmation.getByRole('button', { name: 'Delete', exact: true })).toBeEnabled();

    // The file delete was the only delete sent: the row was never asked for,
    // and both are still on the server.
    expect(deletes).toEqual([FILE_DELETE]);
    expect(await onServer(supabaseAdmin, own)).toEqual({ row: true, file: true });

    await log.step('Reload: the server still lists the photo and the album shows it');
    const reloadRead = observeReadAfterNavigation(page, { method: 'GET', url: PHOTOS_READS });
    await page.reload();
    const reloaded = await reloadRead;
    expect(reloaded.status).toBe(200);
    expect(reloaded.responseJson).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: own.id })])
    );
    await expect(tile(page, own.caption)).toBeVisible();

    await log.step('Confirm again once Storage answers');
    confirmation = await openDeleteConfirmation(page, own);
    await page.unroute(STORAGE_OBJECT_READS, dropFileDeletes);
    const rowDelete = interceptNetworkCall({ method: 'DELETE', url: PHOTOS_READS });
    await confirmation.getByRole('button', { name: 'Delete', exact: true }).click();
    expect((await rowDelete).status).toBe(204);

    // The store has dropped the photo, and only it, before the screen is read.
    await recurseUntil(
      () =>
        page.evaluate(() => (window.__APP_STORE__?.getState().photos ?? []).map((p) => p.id)),
      (ids) => {
        expect(ids).toEqual([theirs.id]);
      }
    );

    // The photo leaves the album, and only it: the viewer moves on to the
    // partner's photo, whose tile stays.
    await expect(confirmation).toHaveCount(0);
    await page.getByRole('button', { name: 'Close viewer', exact: true }).click();
    await expect(page.getByTestId('photo-viewer-overlay')).toHaveCount(0);
    await expect(tile(page, theirs.caption)).toBeVisible();
    await expect(tile(page, own.caption)).toHaveCount(0);

    // This try sent the file delete and then the row delete, and both are gone.
    expect(deletes).toEqual([FILE_DELETE, FILE_DELETE, ROW_DELETE]);
    expect(await onServer(supabaseAdmin, own)).toEqual({ row: false, file: false });
    expect(await onServer(supabaseAdmin, theirs)).toEqual({ row: true, file: true });
  });
});
