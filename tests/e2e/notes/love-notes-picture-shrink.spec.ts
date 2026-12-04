/**
 * E2E: a love note's picture is shrunk before it is uploaded (trace NOTES-12).
 *
 * The shrinking (`imageCompressionService.compressImage`) decodes the picture
 * and redraws it on a canvas, which only a browser can do: every unit and
 * store test mocks it or stands in the canvas. Here the real code runs in
 * Chromium on a 3000 by 2000 PNG, and the test reads what the app uploaded:
 * a JPEG of 2048 by 1365 (2000 * 2048 / 3000, rounded down). The size is
 * exact, so a raised limit and a lowered one both fail. The quality asked of
 * the canvas cannot be read back from a JPEG; the unit test in
 * `src/services/__tests__/imageCompressionService.test.ts` pins it.
 *
 * The upload Edge Function runs only in the `api` project's CI leg, so its
 * call is answered with `fakeUpload`, which stores the request body unchanged
 * in the `love-notes-images` bucket: the stored object is the app's output
 * byte for byte. The insert, the read and Storage are the real local stack.
 *
 * Test data: one note and one Storage object of THIS worker's pair
 * (`resolveOwnPair`, keyed on TEST_PARALLEL_INDEX), under the sender's folder
 * at a path no other test uses, deleted by that path. No partner is linked or
 * unlinked, no password reset, no shared row nulled.
 */
import { randomUUID } from 'node:crypto';
import { test, expect } from '../../support/merged-fixtures';
import { resolveOwnPair } from '../../support/helpers/events';
import { jpegSize } from '../../support/helpers/jpeg';
import {
  attachPicture,
  deleteNoteAndObject,
  fakeUpload,
  LOVE_NOTE_IMAGES_BUCKET,
  notesAtPath,
  openNotesThread,
  solidPngFile,
} from '../../support/helpers/love-notes';
import { recurseUntil } from '../../support/helpers/recurse';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

test.beforeEach(async ({ page }) => {
  await dismissWelcomeSplash(page);
});

test.describe('A love note with a large picture', () => {
  test('[P1] uploads a 3000 by 2000 PNG as a JPEG of 2048 by 1365', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }) => {
    const { userId, partnerId } = await resolveOwnPair(supabaseAdmin);
    const path = `${userId}/e2e-picture-shrink-${randomUUID()}.jpg`;
    cleanup.defer('delete the shrunk-picture note and its object', async () => {
      // The sender's context first, so nothing it still sends lands after the delete.
      await page.context().close();
      await deleteNoteAndObject(supabaseAdmin, path);
    });

    // GIVEN: the sender is on Notes with the upload answered.
    await fakeUpload(page, supabaseAdmin, path);
    await openNotesThread(page, interceptNetworkCall);
    const picture = solidPngFile(3000, 2000, [200, 60, 90]);
    // Premise: what goes in is a PNG, so a JPEG coming out was made by the app.
    expect([...picture.buffer.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
    await attachPicture(page, picture);

    // WHEN: it is sent.
    await page.getByLabel('Send message', { exact: true }).click();

    // THEN: the note is stored at the path the upload answered, so the object
    // there is the picture this send uploaded.
    await recurseUntil(
      () => notesAtPath(supabaseAdmin, path),
      (rows) => {
        expect(rows).toEqual([
          expect.objectContaining({ from_user_id: userId, to_user_id: partnerId, image_url: path }),
        ]);
      }
    );

    // AND: what was uploaded is a JPEG no larger than 2048 pixels a side.
    const stored = await supabaseAdmin.storage.from(LOVE_NOTE_IMAGES_BUCKET).download(path);
    expect(stored.error).toBeNull();
    const uploaded = Buffer.from(await stored.data!.arrayBuffer());
    expect([...uploaded.subarray(0, 3)], 'the upload starts as a JPEG does').toEqual([
      0xff, 0xd8, 0xff,
    ]);
    expect(jpegSize(uploaded)).toEqual({ width: 2048, height: 1365 });
  });
});
