/**
 * The `love-notes-images` bucket's own size cap and list of picture types, run
 * as a real signed-in account that uploads straight to local Storage (DW-674).
 *
 * The app sends every note picture through the `upload-love-note-image`
 * function, which refuses a body over 5 MiB and a file that is not a JPEG, PNG,
 * WebP or GIF, and then stores it with the caller's own token. An account that
 * calls Storage itself skips the function, so the bucket carries the same two
 * limits (`supabase/migrations/20261205030000_storage_bucket_upload_limits.sql`):
 *   - `file_size_limit` 5242880, the function's `CONFIG.MAX_FILE_SIZE_BYTES`;
 *   - `allowed_mime_types`, the function's `CONFIG.ALLOWED_MIME_TYPES`. GIF is
 *     on the list because the function stores a GIF as `image/gif` under a
 *     `.jpg` name: a list without it would fail the function's own upload.
 *
 * What the bucket does not do: Storage compares the type the upload states,
 * not the file's contents (measured on the local stack, storage-api v1.98.8,
 * 2026-12-04), and a direct upload is not counted against the function's 10 a
 * minute. Both stay with the function.
 *
 * Every file here is named `.jpg` or `.png`, which the bucket's INSERT policy
 * (`20251205000002_add_mime_validation.sql`) lets through, and each refusal
 * comes after the same account's upload into the same folder was accepted, so
 * "refused" is never the policy, the folder or "nobody was signed in".
 *
 * Requires `supabase start`. No Edge Function is called: the function's own
 * cap is `tests/api/upload-love-note-image-limits.spec.ts`.
 *
 * Test data: files in this worker's own user's folder (`resolveOwnPair`),
 * removed at teardown.
 */
import { randomUUID } from 'node:crypto';
import { LOVE_NOTE_IMAGES_BUCKET, PNG_BYTES } from '../support/helpers/love-notes';
import {
  deferObjectRemoval,
  GIF_BYTES,
  jpegBody,
  refusalOf,
  signInOwnPair,
  storedObject,
  WEBP_BYTES,
} from '../support/helpers/storage-rules';
import { test, expect } from '../support/merged-fixtures';

const BUCKET = LOVE_NOTE_IMAGES_BUCKET;

/** Mirrors the bucket's `file_size_limit` and the function's cap: 5 MiB. */
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

test.describe('Love notes bucket rules', () => {
  test('[P0] a picture of exactly 5 MiB is stored and one byte more is refused', async ({
    supabaseAdmin,
    cleanup,
  }) => {
    const { userId, user: uploader } = await signInOwnPair(supabaseAdmin);
    const stamp = randomUUID();
    const atCap = `${userId}/bucket-rules-${stamp}-at-cap.jpg`;
    const overCap = `${userId}/bucket-rules-${stamp}-over-cap.jpg`;
    deferObjectRemoval(supabaseAdmin, cleanup, BUCKET, [atCap, overCap]);

    // The largest body the function passes on, stored the way it stores one.
    const accepted = await uploader.storage
      .from(BUCKET)
      .upload(atCap, jpegBody(MAX_FILE_SIZE_BYTES), { contentType: 'image/jpeg' });
    expect(accepted.error, 'the cap itself is inclusive').toBeNull();
    expect(await storedObject(supabaseAdmin, BUCKET, atCap), 'the 5 MiB file is stored').toEqual({
      size: MAX_FILE_SIZE_BYTES,
      mimetype: 'image/jpeg',
    });

    const refused = await uploader.storage
      .from(BUCKET)
      .upload(overCap, jpegBody(MAX_FILE_SIZE_BYTES + 1), { contentType: 'image/jpeg' });
    expect(refusalOf(refused.error), 'one byte past 5 MiB is refused').toEqual({
      statusCode: '413',
      message: 'The object exceeded the maximum allowed size',
    });
    expect(refused.data).toBeNull();
    expect(
      await storedObject(supabaseAdmin, BUCKET, overCap),
      'a refused upload stores nothing'
    ).toBeNull();
  });

  test("[P0] the function's four picture types are stored and another type is refused", async ({
    supabaseAdmin,
    cleanup,
  }) => {
    const { userId, user: uploader } = await signInOwnPair(supabaseAdmin);
    const stamp = randomUUID();

    // Allowed: each type the function stores, under the `.jpg` name it gives
    // every picture whatever its type.
    for (const { label, mimeType, bytes } of [
      { label: 'jpeg', mimeType: 'image/jpeg', bytes: jpegBody(64) },
      { label: 'png', mimeType: 'image/png', bytes: PNG_BYTES },
      { label: 'webp', mimeType: 'image/webp', bytes: WEBP_BYTES },
      { label: 'gif', mimeType: 'image/gif', bytes: GIF_BYTES },
    ]) {
      const path = `${userId}/bucket-rules-${stamp}-${label}.jpg`;
      deferObjectRemoval(supabaseAdmin, cleanup, BUCKET, [path]);

      const upload = await uploader.storage
        .from(BUCKET)
        .upload(path, bytes, { contentType: mimeType });
      expect(upload.error, `a ${mimeType} file is accepted by the bucket`).toBeNull();
      expect(
        await storedObject(supabaseAdmin, BUCKET, path),
        `the ${mimeType} file is stored as that type`
      ).toEqual({ size: bytes.length, mimetype: mimeType });
    }

    // Refused: the same account, folder and name ending, a type the list does
    // not hold.
    const svg = `${userId}/bucket-rules-${stamp}-svg.png`;
    deferObjectRemoval(supabaseAdmin, cleanup, BUCKET, [svg]);
    const refused = await uploader.storage
      .from(BUCKET)
      .upload(svg, Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), {
        contentType: 'image/svg+xml',
      });
    expect(refusalOf(refused.error), 'a type outside the list is refused').toEqual({
      statusCode: '415',
      message: 'mime type image/svg+xml is not supported',
    });
    expect(refused.data).toBeNull();
    expect(
      await storedObject(supabaseAdmin, BUCKET, svg),
      'a refused upload stores nothing'
    ).toBeNull();
  });
});
