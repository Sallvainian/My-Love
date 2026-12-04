/**
 * NOTES-15: who may read and who may delete a love-note picture, run as real
 * signed-in accounts against local Storage.
 *
 * The rules are four policies on `storage.objects` for the `love-notes-images`
 * bucket (`supabase/migrations/20251205000001_add_love_notes_images.sql`,
 * `20251205000002_add_mime_validation.sql`): a person stores a picture only in
 * the folder named after their own id, reads their own folder and their
 * partner's, and deletes only from their own. Before this file only the names
 * of those policies were checked
 * (`supabase/tests/database/16_photos_storage_update_policy.sql`): nothing ever
 * tried the read as a third person or the delete as the partner.
 *
 * Each refusal comes after the same file was stored by its uploader and served
 * to the partner, so "refused" is never "there was no file" or "nobody was
 * signed in".
 *
 * Requires `supabase start`. No Edge Function is called.
 *
 * Test data: one picture per test in this worker's own user's folder
 * (`resolveOwnPair`), removed at teardown, and a throwaway third account,
 * deleted at teardown.
 */
import { randomUUID } from 'node:crypto';
import { LOVE_NOTE_IMAGES_BUCKET, PNG_BYTES } from '../support/helpers/love-notes';
import {
  deferObjectRemoval,
  downloadAs,
  HIDDEN_FROM_CALLER,
  refusalOf,
  signInOwnPair,
  storedObject,
} from '../support/helpers/storage-rules';
import { createThrowaway } from '../support/helpers/throwaway-account';
import { test, expect } from '../support/merged-fixtures';

const BUCKET = LOVE_NOTE_IMAGES_BUCKET;

test.describe('Love note picture access', () => {
  test('[P0] a note picture is served to the partner and refused to a third account', async ({
    supabaseAdmin,
    cleanup,
  }) => {
    const { userId, user: uploader, partner } = await signInOwnPair(supabaseAdmin);
    const outsider = await createThrowaway(supabaseAdmin, cleanup, 'note-picture-reader');
    const path = `${userId}/picture-access-read-${randomUUID()}.png`;
    deferObjectRemoval(supabaseAdmin, cleanup, BUCKET, [path]);

    const upload = await uploader.storage
      .from(BUCKET)
      .upload(path, PNG_BYTES, { contentType: 'image/png' });
    expect(upload.error, 'the uploader stores a picture in their own folder').toBeNull();
    expect(await storedObject(supabaseAdmin, BUCKET, path), 'the picture is stored').toEqual({
      size: PNG_BYTES.length,
      mimetype: 'image/png',
    });

    const served = await downloadAs(partner, BUCKET, path);
    expect(served.error, "the partner's read is served").toBeNull();
    expect(served.bytes?.equals(PNG_BYTES), 'the partner gets the picture as stored').toBe(true);

    const refused = await downloadAs(outsider.client, BUCKET, path);
    expect(refused.bytes, 'a third account gets none of the picture').toBeNull();
    expect(refusalOf(refused.error), "a third account's read is refused").toEqual(
      HIDDEN_FROM_CALLER
    );
  });

  test('[P0] the partner cannot delete a note picture and its uploader can', async ({
    supabaseAdmin,
    cleanup,
  }) => {
    const { userId, user: uploader, partner } = await signInOwnPair(supabaseAdmin);
    const path = `${userId}/picture-access-delete-${randomUUID()}.png`;
    deferObjectRemoval(supabaseAdmin, cleanup, BUCKET, [path]);

    const upload = await uploader.storage
      .from(BUCKET)
      .upload(path, PNG_BYTES, { contentType: 'image/png' });
    expect(upload.error, 'the uploader stores a picture in their own folder').toBeNull();

    // The partner reaches the file, so a delete that removes nothing below is
    // the delete rule and not a file the partner cannot see.
    const served = await downloadAs(partner, BUCKET, path);
    expect(served.bytes?.equals(PNG_BYTES), 'the partner reads the picture').toBe(true);

    // DW-670: Storage answers a delete its rules refuse with no error and an
    // empty list, the same as for a file already gone. So the refusal is read
    // from the bucket: the picture is still there.
    const byPartner = await partner.storage.from(BUCKET).remove([path]);
    expect(byPartner.error).toBeNull();
    expect(byPartner.data, "the partner's delete removes nothing").toEqual([]);
    expect(
      await storedObject(supabaseAdmin, BUCKET, path),
      "the picture is still stored after the partner's delete"
    ).toEqual({ size: PNG_BYTES.length, mimetype: 'image/png' });

    const byUploader = await uploader.storage.from(BUCKET).remove([path]);
    expect(byUploader.error).toBeNull();
    expect(
      (byUploader.data ?? []).map((object) => object.name),
      "the uploader's delete removes the picture"
    ).toEqual([path]);
    expect(
      await storedObject(supabaseAdmin, BUCKET, path),
      "the picture is gone after its uploader's delete"
    ).toBeNull();
  });
});
