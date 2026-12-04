/**
 * PHOTO-10: the Photos bucket's size cap, its folder rule and the picture
 * types a photo may have, run as real signed-in accounts on the local stack.
 *
 * Where each rule lives
 * (`supabase/migrations/20251203190800_create_photos_table.sql`):
 *   - the 10 MB cap is the `photos` bucket's own `file_size_limit` (10485760);
 *   - the folder rule is four policies on `storage.objects`: a person stores
 *     a file only in the folder named after their own id (INSERT), reads their
 *     own folder (SELECT) and their partner's (a second SELECT), and deletes
 *     only from their own (DELETE);
 *   - the type rule is NOT on the bucket, which has no list of accepted types:
 *     it is the `valid_mime_type` check on the `public.photos` row (JPEG, PNG,
 *     WebP). So the type test stores the file and then creates its row. The
 *     row's refusal of a GIF is
 *     `tests/api/check-constraint-error-mapping.spec.ts` (`valid_mime_type`).
 *
 * Each refusal comes after the owner's own upload was accepted, so "refused"
 * is never "nobody was signed in".
 *
 * Requires `supabase start`. No Edge Function is called.
 *
 * Test data: files in this worker's own user's folder (`resolveOwnPair`), two
 * `photos` rows of that user, each removed at teardown with the bell line its
 * insert gave the partner, and a throwaway third account, deleted at teardown.
 */
import { randomUUID } from 'node:crypto';
import type { TypedSupabaseClient } from '../support/factories';
import { createPhotoInsert } from '../support/factories/photos';
import { PNG_BYTES } from '../support/helpers/love-notes';
import { PHOTOS_BUCKET } from '../support/helpers/photos';
import {
  deferObjectRemoval,
  downloadAs,
  HIDDEN_FROM_CALLER,
  refusalOf,
  signInOwnPair,
  storedObject,
} from '../support/helpers/storage-rules';
import { deleteRowById } from '../support/helpers/teardown';
import { createThrowaway } from '../support/helpers/throwaway-account';
import { test, expect } from '../support/merged-fixtures';

const BUCKET = PHOTOS_BUCKET;

/** Mirrors the `photos` bucket's `file_size_limit`: 10 MB. */
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

/** A 1x1 WebP: the real format, small enough to read here. */
const WEBP_BYTES = Buffer.from('UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==', 'base64');

/** A body of `totalSize` bytes that starts as a JPEG does. */
function jpegBody(totalSize: number): Buffer {
  const body = Buffer.alloc(totalSize);
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]).copy(body);
  return body;
}

/**
 * Teardown for the bell line a `photos` insert gives the partner
 * (`add_photo_notification`), found by the photo's id. Deferred apart from the
 * row's own delete, so a failure here is reported and the row still goes.
 */
async function deletePhotoBellLine(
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

test.describe('Photos bucket rules', () => {
  test('[P0] a file of exactly 10 MB is stored and one byte more is refused', async ({
    supabaseAdmin,
    cleanup,
  }) => {
    const { userId, user: owner } = await signInOwnPair(supabaseAdmin);
    const stamp = randomUUID();
    const atCap = `${userId}/bucket-rules-${stamp}-at-cap.jpg`;
    const overCap = `${userId}/bucket-rules-${stamp}-over-cap.jpg`;
    deferObjectRemoval(supabaseAdmin, cleanup, BUCKET, [atCap, overCap]);

    const accepted = await owner.storage
      .from(BUCKET)
      .upload(atCap, jpegBody(MAX_FILE_SIZE_BYTES), { contentType: 'image/jpeg' });
    expect(accepted.error, 'the cap itself is inclusive').toBeNull();
    expect(await storedObject(supabaseAdmin, BUCKET, atCap), 'the 10 MB file is stored').toEqual({
      size: MAX_FILE_SIZE_BYTES,
      mimetype: 'image/jpeg',
    });

    const refused = await owner.storage
      .from(BUCKET)
      .upload(overCap, jpegBody(MAX_FILE_SIZE_BYTES + 1), { contentType: 'image/jpeg' });
    expect(refusalOf(refused.error), 'one byte past 10 MB is refused').toEqual({
      statusCode: '413',
      message: 'The object exceeded the maximum allowed size',
    });
    expect(refused.data).toBeNull();
    expect(
      await storedObject(supabaseAdmin, BUCKET, overCap),
      'a refused upload stores nothing'
    ).toBeNull();
  });

  test("[P0] a file is stored, read and deleted only as its folder's rules allow", async ({
    supabaseAdmin,
    cleanup,
  }) => {
    const { userId, partnerId, user: owner, partner } = await signInOwnPair(supabaseAdmin);
    const outsider = await createThrowaway(supabaseAdmin, cleanup, 'photos-folder-outsider');
    const stamp = randomUUID();
    const own = `${userId}/bucket-rules-${stamp}-own.png`;
    const foreign = `${partnerId}/bucket-rules-${stamp}-foreign.png`;
    deferObjectRemoval(supabaseAdmin, cleanup, BUCKET, [own, foreign]);
    const stored = { size: PNG_BYTES.length, mimetype: 'image/png' };

    // Allowed: the owner's own folder, and the partner's read of it.
    const accepted = await owner.storage
      .from(BUCKET)
      .upload(own, PNG_BYTES, { contentType: 'image/png' });
    expect(accepted.error, 'an upload into the own folder is accepted').toBeNull();
    expect(await storedObject(supabaseAdmin, BUCKET, own), 'the file is stored').toEqual(stored);

    const served = await downloadAs(partner, BUCKET, own);
    expect(served.error, "the partner's read is served").toBeNull();
    expect(served.bytes?.equals(PNG_BYTES), 'the partner gets the file as stored').toBe(true);

    // Refused: the same account's upload into another person's folder.
    const elsewhere = await owner.storage
      .from(BUCKET)
      .upload(foreign, PNG_BYTES, { contentType: 'image/png' });
    expect(refusalOf(elsewhere.error), "an upload into the partner's folder is refused").toEqual({
      statusCode: '403',
      message: 'new row violates row-level security policy',
    });
    expect(elsewhere.data).toBeNull();
    expect(
      await storedObject(supabaseAdmin, BUCKET, foreign),
      'the refused upload stores nothing'
    ).toBeNull();

    // Refused: a delete by anyone but the owner. DW-670: Storage answers a
    // delete its rules refuse with no error and an empty list, so each refusal
    // is read from the bucket. The third account's delete comes first, and
    // before its read: it is stopped by the read rule and the delete rule
    // together, so with both loosened it is the first check to fail, with the
    // delete rule alone loosened the partner's delete is, and with the read
    // rule alone loosened the third account's read is.
    const byOutsider = await outsider.client.storage.from(BUCKET).remove([own]);
    expect(byOutsider.error).toBeNull();
    expect(byOutsider.data, "a third account's delete removes nothing").toEqual([]);
    expect(
      await storedObject(supabaseAdmin, BUCKET, own),
      "the file is still stored after a third account's delete"
    ).toEqual(stored);

    const byPartner = await partner.storage.from(BUCKET).remove([own]);
    expect(byPartner.error).toBeNull();
    expect(byPartner.data, "the partner's delete removes nothing").toEqual([]);
    expect(
      await storedObject(supabaseAdmin, BUCKET, own),
      "the file is still stored after the partner's delete"
    ).toEqual(stored);

    // Refused: a read by someone who is neither the owner nor their partner.
    const hidden = await downloadAs(outsider.client, BUCKET, own);
    expect(hidden.bytes, 'a third account gets none of the file').toBeNull();
    expect(refusalOf(hidden.error), "a third account's read is refused").toEqual(
      HIDDEN_FROM_CALLER
    );
  });

  test('[P0] a WebP and a PNG are stored and their photos rows are created', async ({
    supabaseAdmin,
    cleanup,
  }) => {
    const { userId, user: owner } = await signInOwnPair(supabaseAdmin);
    const stamp = randomUUID();

    for (const { extension, mimeType, bytes, side } of [
      { extension: 'webp', mimeType: 'image/webp', bytes: WEBP_BYTES, side: 1 },
      { extension: 'png', mimeType: 'image/png', bytes: PNG_BYTES, side: 2 },
    ]) {
      const path = `${userId}/bucket-rules-${stamp}.${extension}`;
      const row = { id: randomUUID(), committed: false };
      deferObjectRemoval(supabaseAdmin, cleanup, BUCKET, [path]);
      // `row.committed` is set once the insert is known to have stored the row.
      cleanup.defer(`delete the ${mimeType} photos row's bell line`, () =>
        deletePhotoBellLine(supabaseAdmin, row.id)
      );
      cleanup.defer(`delete the ${mimeType} photos row`, () =>
        deleteRowById(supabaseAdmin, 'photos', row.id, row.committed)
      );

      const upload = await owner.storage
        .from(BUCKET)
        .upload(path, bytes, { contentType: mimeType });
      expect(upload.error, `a ${mimeType} file is accepted by the bucket`).toBeNull();
      expect(
        await storedObject(supabaseAdmin, BUCKET, path),
        `the ${mimeType} file is stored as that type`
      ).toEqual({ size: bytes.length, mimetype: mimeType });

      const created = await owner
        .from('photos')
        .insert(
          createPhotoInsert({
            id: row.id,
            user_id: userId,
            storage_path: path,
            file_size: bytes.length,
            mime_type: mimeType,
            width: side,
            height: side,
          })
        )
        .select('id, mime_type')
        .single();
      // Recorded for cleanup before any assertion can throw.
      row.committed = created.error === null;

      expect(created.error, `a photos row of type ${mimeType} is accepted`).toBeNull();
      expect(created.status, `the ${mimeType} row is created`).toBe(201);
      expect(created.data).toEqual({ id: row.id, mime_type: mimeType });
    }
  });
});
