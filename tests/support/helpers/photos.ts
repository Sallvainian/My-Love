/**
 * Photos specs' shared seeding and tile helpers: seed a pair's album (rows and
 * Storage objects, with their teardown deferred as they are made), find a tile
 * by caption, check it shows its image, and reload with no server answer.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 *
 * Test data: photos of THIS worker's pair (`resolveOwnPair`, keyed on
 * TEST_PARALLEL_INDEX) — rows inserted and Storage objects uploaded through the
 * service client, all deleted by id / path at teardown. No partner is linked
 * or unlinked, no password reset, no shared row nulled.
 */
import type { Page } from '@playwright/test';
import { expect } from '../merged-fixtures';
import { createPhotoInsert } from '../factories/photos';
import type { TypedSupabaseClient } from '../factories';
import type { Cleanup } from '../fixtures/cleanup';
import { resolveOwnPair } from './events';
import { savedLocalCopy } from './local-copy';
import { goOffline, startUpCodeLoaded } from './offline';
import { PNG_BYTES } from './love-notes';
import { recurseUntil } from './recurse';
import { deleteRowById } from './teardown';

/** The photo list read and Storage, as `page.route` globs. */
export const PHOTOS_REST = '**/rest/v1/photos*';
export const STORAGE = '**/storage/v1/object/**';
/** The Storage bucket album photos are kept in. */
export const PHOTOS_BUCKET = 'photos';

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

/**
 * Seed `count` photos, newest first: the first is the worker's partner's, the
 * rest the worker user's own, each a minute older than the one before. Each
 * object's removal and each row's delete is deferred as it is created, so a
 * seed that fails half-way still undoes what it made.
 */
export async function seedPhotos(
  supabaseAdmin: TypedSupabaseClient,
  cleanup: Cleanup,
  count: number,
  label: string
): Promise<SeededPhoto[]> {
  const { userId, partnerId } = await resolveOwnPair(supabaseAdmin);
  const stamp = Date.now();
  const seeded: SeededPhoto[] = [];
  for (let i = 0; i < count; i++) {
    const owner = i === 0 ? partnerId : userId;
    const path = `${owner}/e2e-offline-${label}-${stamp}-${i}.png`;
    cleanup.defer(`remove photo object ${i}`, async () => {
      const { error } = await supabaseAdmin.storage.from(PHOTOS_BUCKET).remove([path]);
      if (error) throw error;
    });
    const upload = await supabaseAdmin.storage
      .from(PHOTOS_BUCKET)
      .upload(path, PNG_BYTES, { contentType: 'image/png', upsert: true });
    expect(upload.error).toBeNull();
    const caption = `E2E offline ${label} ${stamp} #${i}`;
    const { data, error } = await supabaseAdmin
      .from('photos')
      .insert(
        createPhotoInsert({
          user_id: owner,
          storage_path: path,
          file_size: PNG_BYTES.length,
          filename: `offline-${i}.png`,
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
