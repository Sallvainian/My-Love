/**
 * Photos specs' shared seeding and tile helpers: open the gallery, seed a
 * pair's album (rows and Storage objects, with their teardown deferred as they
 * are made), find a tile by caption, check it shows its image, reload with no
 * server answer, and read and remove what an upload made through the app
 * left on the server.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 *
 * Test data: photos of THIS worker's pair (`resolveOwnPair`, keyed on
 * TEST_PARALLEL_INDEX) — rows inserted and Storage objects uploaded through the
 * service client, all deleted by id / path at teardown; and what the worker
 * user uploads through the app, found by its caption and removed with the bell
 * line its row gave the partner. No partner is linked or unlinked, no password
 * reset, no shared row nulled.
 */
import type { Page } from '@playwright/test';
import type { InterceptNetworkCallFn } from '@seontechnologies/playwright-utils/intercept-network-call';
import { expect } from '../merged-fixtures';
import { createPhotoInsert } from '../factories/photos';
import type { TypedSupabaseClient } from '../factories';
import type { Cleanup } from '../fixtures/cleanup';
import { resolveOwnPair } from './events';
import { savedLocalCopy } from './local-copy';
import { goOffline, startUpCodeLoaded } from './offline';
import { PNG_BYTES } from './love-notes';
import { PHOTOS_LIST_READ } from './reads';
import { recurseUntil } from './recurse';
import { listFolderNames } from './storage-list';
import { deleteRowById } from './teardown';

/** The photo list read and Storage, as `page.route` globs. */
export const PHOTOS_REST = '**/rest/v1/photos*';
export const STORAGE = '**/storage/v1/object/**';
/** The Storage bucket album photos are kept in. */
export const PHOTOS_BUCKET = 'photos';

/**
 * Open the gallery and return once its list has loaded. The loading skeleton
 * also carries `photo-gallery`, so only the grid or the empty state counts.
 */
export async function openGallery(page: Page, interceptNetworkCall: InterceptNetworkCallFn) {
  const listRead = interceptNetworkCall({ method: 'GET', url: PHOTOS_LIST_READ });
  await page.goto('/photos');
  expect((await listRead).status).toBe(200);
  await expect(
    page.getByTestId('photo-gallery-grid').or(page.getByTestId('photo-gallery-empty-state'))
  ).toBeVisible();
}

export interface SeededPhoto {
  id: string;
  path: string;
  caption: string;
  /**
   * A test that deletes this photo through the app sets this before the
   * delete: teardown then still removes whatever is left, without expecting to
   * find the row.
   */
  deletedInTest?: boolean;
}

/** A picture to seed photos with: the 2x2 PNG unless a spec gives another. */
export interface SeedImage {
  bytes: Buffer;
  contentType: string;
  extension: string;
}

const TINY_PNG: SeedImage = { bytes: PNG_BYTES, contentType: 'image/png', extension: 'png' };

/**
 * Seed `count` photos, newest first: the first is the worker's partner's, the
 * rest the worker user's own, each a minute older than the one before. Each
 * object's removal, each row's delete and the delete of the bell line the row
 * gave the other half of the pair is deferred as it is created, so a seed that
 * fails half-way still undoes what it made.
 */
export async function seedPhotos(
  supabaseAdmin: TypedSupabaseClient,
  cleanup: Cleanup,
  count: number,
  label: string,
  image: SeedImage = TINY_PNG
): Promise<SeededPhoto[]> {
  const { userId, partnerId } = await resolveOwnPair(supabaseAdmin);
  const stamp = Date.now();
  const seeded: SeededPhoto[] = [];
  for (let i = 0; i < count; i++) {
    const owner = i === 0 ? partnerId : userId;
    const path = `${owner}/e2e-offline-${label}-${stamp}-${i}.${image.extension}`;
    cleanup.defer(`remove photo object ${i}`, async () => {
      const { error } = await supabaseAdmin.storage.from(PHOTOS_BUCKET).remove([path]);
      if (error) throw error;
    });
    const upload = await supabaseAdmin.storage
      .from(PHOTOS_BUCKET)
      .upload(path, image.bytes, { contentType: image.contentType, upsert: true });
    expect(upload.error).toBeNull();
    const caption = `E2E offline ${label} ${stamp} #${i}`;
    const { data, error } = await supabaseAdmin
      .from('photos')
      .insert(
        createPhotoInsert({
          user_id: owner,
          storage_path: path,
          file_size: image.bytes.length,
          filename: `offline-${i}.${image.extension}`,
          mime_type: image.contentType,
          caption,
          created_at: new Date(stamp - i * 60_000).toISOString(),
        })
      )
      .select('id')
      .single();
    expect(error).toBeNull();
    const photo: SeededPhoto = { id: data!.id, path, caption };
    cleanup.defer(`delete photo row ${i}`, () =>
      deleteRowById(supabaseAdmin, 'photos', photo.id, !photo.deletedInTest)
    );
    // The row's insert gave the other half of the pair a bell line, which
    // nothing ties to the row: it is removed on its own.
    cleanup.defer(`delete photo bell line ${i}`, () =>
      deletePhotoBellLine(supabaseAdmin, photo.id)
    );
    seeded.push(photo);
  }
  return seeded;
}

/** The test's premise: the pair's album holds exactly the seeded photos. */
export async function expectAlbumIsSeeded(
  supabaseAdmin: TypedSupabaseClient,
  seeded: SeededPhoto[]
) {
  const { userId, partnerId } = await resolveOwnPair(supabaseAdmin);
  const { data, error } = await supabaseAdmin
    .from('photos')
    .select('id')
    .in('user_id', [userId, partnerId]);
  expect(error).toBeNull();
  expect(
    (data ?? []).map((row) => row.id).sort(),
    "the worker pair's album holds photos this spec did not seed"
  ).toEqual(seeded.map((photo) => photo.id).sort());
}

/** Ids in the signed-in account's saved `photos` copy, or `null`. */
export async function savedPhotoIds(page: Page): Promise<string[] | null> {
  return (await savedLocalCopy<{ id: string }[]>(page, 'photos'))?.map((row) => row.id) ?? null;
}

/** The grid tile whose caption is `caption`. */
export function tile(page: Page, caption: string) {
  return page.getByTestId('photo-gallery-grid').getByRole('button', { name: caption, exact: true });
}

/** The tile shows its image, decoded, and not the "not saved" placeholder. */
export async function expectTileShowsImage(page: Page, caption: string) {
  const image = tile(page, caption).getByTestId('photo-grid-item-image');
  await expect(image).toHaveAttribute('src', /^blob:/);
  await recurseUntil(
    () => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
    (v) => {
      expect(v).toBe(true);
    }
  );
  await expect(tile(page, caption).getByTestId('photo-grid-item-not-saved')).toHaveCount(0);
}

/**
 * Reload with neither the photo list nor Storage answering, then go offline.
 * Returns once the start read has really hit the aborted route.
 */
export async function reloadWithoutServerThenGoOffline(page: Page) {
  let abortedReads = 0;
  // playwright-utils deviation: the route must be installed before the next navigation and count and abort every match; interceptNetworkCall registers its route inside a test.step the caller cannot await, so nothing guarantees it is in place first.
  await page.route(PHOTOS_REST, (route) => {
    abortedReads += 1;
    return route.abort();
  });
  await page.route(STORAGE, (route) => route.abort());
  const codeLoaded = startUpCodeLoaded(page);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Photos' })).toBeVisible();
  await recurseUntil(
    async () => abortedReads,
    (v) => {
      expect(v).toBeGreaterThan(0);
    }
  );
  await codeLoaded;
  await goOffline(page, true);
}

/**
 * Teardown for the bell line a `photos` insert gives the partner
 * (`add_photo_notification`), found by the photo's id. The line has no foreign
 * key to the photo, so deleting the row leaves it.
 */
export async function deletePhotoBellLine(
  supabaseAdmin: TypedSupabaseClient,
  photoId: string
): Promise<void> {
  const { error } = await supabaseAdmin
    .from('notifications')
    .delete()
    .eq('kind', 'photo')
    .eq('source_id', photoId);
  if (error) throw error;
}

/** A photo row as an upload through the app stored it. */
export interface UploadedPhotoRow {
  id: string;
  storage_path: string;
  mime_type: string;
  file_size: number;
  width: number;
  height: number;
}

/**
 * What the server holds of the worker user's uploads: that user's photo rows
 * whose caption is `caption`, oldest first, and the path of every file in that
 * user's folder of the photos bucket, read to its end however many files
 * failed runs have left in it (`listFolderNames`). A spec that uploads through
 * the app never learns the row's id or the file's name, so a caption no other
 * photo has is the handle, and a file is the upload's when the folder did not
 * hold it before.
 */
export async function uploadedPhotos(
  supabaseAdmin: TypedSupabaseClient,
  caption: string
): Promise<{ rows: UploadedPhotoRow[]; files: string[] }> {
  const { userId } = await resolveOwnPair(supabaseAdmin);
  const rows = await supabaseAdmin
    .from('photos')
    .select('id, storage_path, mime_type, file_size, width, height')
    .eq('user_id', userId)
    .eq('caption', caption)
    .order('created_at', { ascending: true });
  if (rows.error) throw rows.error;
  const names = await listFolderNames(supabaseAdmin.storage.from(PHOTOS_BUCKET), userId);
  return {
    rows: rows.data,
    files: names.map((name) => `${userId}/${name}`).sort(),
  };
}

/**
 * Remove, at teardown, everything an upload through the app with `caption`
 * leaves on the server: every row of the worker user with that caption, each
 * row's stored file and the bell line it gave the partner, and any file the
 * user's folder has gained since this call (an upload whose row was never
 * written). Call it BEFORE the upload. The page's context is closed first, so
 * nothing it still sends lands after the removal. Returns the folder's files as
 * they are now, for a test that counts what its upload added.
 */
export async function deferUploadedPhotoRemoval(
  page: Page,
  supabaseAdmin: TypedSupabaseClient,
  cleanup: Cleanup,
  caption: string
): Promise<string[]> {
  const filesBefore = (await uploadedPhotos(supabaseAdmin, caption)).files;
  cleanup.defer(`remove the photos uploaded as "${caption}"`, async () => {
    await page.context().close();
    const { rows, files } = await uploadedPhotos(supabaseAdmin, caption);
    const paths = new Set(rows.map((row) => row.storage_path));
    for (const file of files) if (!filesBefore.includes(file)) paths.add(file);
    const removal =
      paths.size > 0
        ? await supabaseAdmin.storage.from(PHOTOS_BUCKET).remove([...paths])
        : { error: null };
    // Every row and bell line is tried even when a file or another of them
    // could not be removed; the first failure is reported afterwards.
    const deletes = await Promise.allSettled(
      rows.flatMap((row) => [
        deletePhotoBellLine(supabaseAdmin, row.id),
        deleteRowById(supabaseAdmin, 'photos', row.id),
      ])
    );
    if (removal.error) throw removal.error;
    const failed = deletes.find(
      (result): result is PromiseRejectedResult => result.status === 'rejected'
    );
    if (failed) throw failed.reason;
  });
  return filesBefore;
}
