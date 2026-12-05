/**
 * Love-note test helpers — teardown for the notes a spec sends, and the
 * picture a spec attaches in the composer.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 *
 * A spec that sends a note through the UI never learns the row's id, so the
 * note's unique content is the only handle there is. The delete is also keyed
 * on THIS worker's own pair (`resolveOwnPair`, keyed on `TEST_PARALLEL_INDEX`),
 * so a content collision or a mis-resolved identity deletes nothing of another
 * worker's — the same shape as the teardown in `love-notes-realtime.spec.ts`.
 */
import { crc32, deflateSync } from 'node:zlib';
import type { Page, Route } from '@playwright/test';
import type { InterceptNetworkCallFn } from '@seontechnologies/playwright-utils/intercept-network-call';
import type { PostgrestError } from '@supabase/supabase-js';
import type { TypedSupabaseClient } from '../factories';
import type { Cleanup } from '../fixtures/cleanup';
import { expect } from '../merged-fixtures';
import { resolveOwnPair } from './events';
import { LOVE_NOTES_READ } from './reads';

/** The upload Edge Function a note's picture goes to, as a `page.route` glob. */
export const UPLOAD_FUNCTION = '**/functions/v1/upload-love-note-image';

/** The Storage bucket a note's picture is kept in. */
export const LOVE_NOTE_IMAGES_BUCKET = 'love-notes-images';

/** A 2x2 opaque PNG: valid for the upload validators and decodable. */
export const PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGP479AARAwQCgAy7gb9EreIQQAAAABJRU5ErkJggg==',
  'base64'
);

/** That PNG as a file for `setInputFiles`. */
export const PNG_FILE = { name: 'picture.png', mimeType: 'image/png', buffer: PNG_BYTES };

/** The composer's text box. */
export const composerInput = (page: Page) => page.getByLabel('Love note message input');

/** One PNG chunk: its length, type, data and checksum. */
function pngChunk(type: string, data: Buffer): Buffer {
  const typed = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const chunk = Buffer.alloc(typed.length + 8);
  chunk.writeUInt32BE(data.length, 0);
  typed.copy(chunk, 4);
  chunk.writeUInt32BE(crc32(typed), typed.length + 4);
  return chunk;
}

/**
 * A one-colour PNG of the given size, as a file for `setInputFiles`. For a
 * screenshot that must show the composer's thumbnail: the preview draws a
 * picture at its own size, so the 2x2 `PNG_FILE` is a dot there.
 *
 * `deflateLevel` 0 stores the pixels uncompressed, about three bytes each, for
 * a test that needs a PNG larger in bytes than a JPEG of the same picture; left
 * out, one colour deflates to a few kilobytes.
 */
export function solidPngFile(
  width: number,
  height: number,
  rgb: [number, number, number],
  deflateLevel?: number
) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bits per channel
  header[9] = 2; // colour type: RGB
  // Each row: filter type 0 (none), then the pixels.
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, Buffer.from(rgb))]);
  const buffer = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', header),
    pngChunk(
      'IDAT',
      deflateSync(
        Buffer.concat(Array.from({ length: height }, () => row)),
        deflateLevel === undefined ? undefined : { level: deflateLevel }
      )
    ),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
  return { name: 'picture.png', mimeType: 'image/png', buffer };
}

/** Attach a picture (the 2x2 PNG unless one is given) in the composer and wait for its preview. */
export async function attachPicture(page: Page, file: typeof PNG_FILE = PNG_FILE): Promise<void> {
  await page.getByTestId('message-input-file').setInputFiles(file);
  await expect(page.getByAltText('Selected image preview')).toBeVisible();
}

/**
 * Open Love Notes from a fresh load and wait for the thread's read to answer
 * and the screen's heading to show.
 */
export async function openNotesThread(
  page: Page,
  interceptNetworkCall: InterceptNetworkCallFn
): Promise<void> {
  const threadRead = interceptNetworkCall({ method: 'GET', url: LOVE_NOTES_READ });
  await page.goto('/notes');
  expect((await threadRead).status).toBe(200);
  await expect(page.getByRole('heading', { level: 1, name: /love notes/i })).toBeVisible();
}

/**
 * Answer the upload function as it answers a stored picture: the request body
 * goes into the bucket at `path` through the service client.
 */
export async function fakeUpload(page: Page, supabaseAdmin: TypedSupabaseClient, path: string) {
  // playwright-utils deviation: the route must be installed before the send that calls the function and store the body it receives; interceptNetworkCall registers its route inside a test.step the caller cannot await, and cannot act on the body.
  await page.route(UPLOAD_FUNCTION, async (route: Route) => {
    if (route.request().method() !== 'POST') return route.continue();
    const body = route.request().postDataBuffer() ?? Buffer.alloc(0);
    const { error } = await supabaseAdmin.storage
      .from(LOVE_NOTE_IMAGES_BUCKET)
      .upload(path, body, { contentType: 'image/jpeg', upsert: true });
    if (error) throw error;
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({
        success: true,
        storagePath: path,
        size: body.length,
        mimeType: 'image/jpeg',
      }),
    });
  });
}

/**
 * Put the test PNG in the `love-notes-images` bucket at `<folder>/<name>`,
 * removed at teardown, and return its Storage path. The folder is the sender's
 * user id, as the app's own uploads are.
 */
export async function uploadPicture(
  supabaseAdmin: TypedSupabaseClient,
  cleanup: Cleanup,
  options: { folder: string; name: string }
): Promise<string> {
  const path = `${options.folder}/${options.name}`;
  const { error } = await supabaseAdmin.storage
    .from(LOVE_NOTE_IMAGES_BUCKET)
    .upload(path, PNG_BYTES, { contentType: 'image/png', upsert: true });
  expect(error, `premise: the picture is stored at ${path}`).toBeNull();
  cleanup.defer('remove the stored picture', async () => {
    const removed = await supabaseAdmin.storage.from(LOVE_NOTE_IMAGES_BUCKET).remove([path]);
    if (removed.error) throw removed.error;
  });
  return path;
}

/** The `love_notes` rows that point at `path`. */
export async function notesAtPath(supabaseAdmin: TypedSupabaseClient, path: string) {
  const { data, error } = await supabaseAdmin
    .from('love_notes')
    .select('id, from_user_id, to_user_id, content, image_url, couple_day_id')
    .eq('image_url', path);
  expect(error).toBeNull();
  return data ?? [];
}

/**
 * Delete the note that points at `path` and the Storage object there; both are
 * already gone when the app discarded the object.
 */
export async function deleteNoteAndObject(supabaseAdmin: TypedSupabaseClient, path: string) {
  const { error } = await supabaseAdmin.from('love_notes').delete().eq('image_url', path);
  if (error) throw error;
  // Already gone when the app discarded it: remove() answers without error.
  const removed = await supabaseAdmin.storage.from(LOVE_NOTE_IMAGES_BUCKET).remove([path]);
  if (removed.error) throw removed.error;
}

/**
 * Delete the `love_notes` rows with exactly this content sent by either half of
 * this worker's pair, and return the deleted ids.
 *
 * The delete's own error is returned, not thrown; resolving the pair can still
 * throw.
 */
export async function deleteOwnPairNotes(
  supabaseAdmin: TypedSupabaseClient,
  content: string
): Promise<{ data: string[] | null; error: PostgrestError | null }> {
  const { userId, partnerId } = await resolveOwnPair(supabaseAdmin);
  const { data, error } = await supabaseAdmin
    .from('love_notes')
    .delete()
    .eq('content', content)
    .in('from_user_id', [userId, partnerId])
    .select('id');

  return { data: data ? data.map((row) => row.id) : null, error };
}

/**
 * Teardown for a spec's `test.afterEach`: delete the note it sent and check the
 * delete worked.
 *
 * Every check is soft, so one failed check does not stop the next from running,
 * and a throw from resolving the pair or from the delete is recorded the same
 * way. The count is checked, not just the error, because a filter that matches
 * nothing also answers `error: null`; it is checked only when `committed` says
 * the POST answered 2xx, so a test that failed before its send gets no second,
 * false failure.
 */
export async function deleteSentNote(
  supabaseAdmin: TypedSupabaseClient,
  content: string,
  committed: boolean
): Promise<void> {
  try {
    const { data, error } = await deleteOwnPairNotes(supabaseAdmin, content);
    expect.soft(error, 'Teardown must delete the note this test sent').toBeNull();
    if (committed) {
      expect
        .soft(data ?? [], 'Teardown must delete exactly the one note this test sent')
        .toHaveLength(1);
    }
  } catch (error) {
    expect.soft(error, 'Teardown must delete the note this test sent').toBeUndefined();
  }
}

/**
 * The Love Notes banner for a note the database refused
 * (`NOTE_REFUSED_MESSAGE` in `src/stores/slices/notesSlice.ts`), typed once in
 * `love-note-sentences.ts` so a spec does not load the slice.
 */
export { NOTE_REFUSED as NOTE_REFUSED_BANNER } from '../love-note-sentences';

/** The note in the thread on `page` whose text carries `content`. */
export function noteBubble(page: Page, content: string) {
  return page.getByTestId('love-note-message').filter({ hasText: content });
}

/** The box on the note whose text carries `content`. */
export function boxOn(page: Page, content: string) {
  return noteBubble(page, content).getByTestId('note-reply-box');
}

/**
 * Tap the box on `content` where it shows in the thread, as a finger does, and
 * wait for the page it opens to show: Back before a lazy page has loaded
 * returns to the Love Notes still held under it, which is not what is under
 * test.
 *
 * The tap lands in the middle of the part of the box in the thread's view and
 * scrolls nothing. Playwright's own click scrolls a box cut off at the edge of
 * the thread wholly into view first, and whether the list's kept place (taken
 * at the tap) saw that scroll depends on whether a frame passed between the two:
 * Back then reopened the thread at its newest note or 50 px above it.
 */
export async function tapBox(page: Page, content: string, opens: 'daily' | 'history') {
  const box = boxOn(page, content);
  await expect(box, 'premise: the box is on screen').toBeInViewport();
  const position = await box.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const view =
      el.closest('[data-testid="virtuoso-scroller"]')?.getBoundingClientRect() ??
      new DOMRect(0, 0, window.innerWidth, window.innerHeight);
    const top = Math.max(rect.top, view.top);
    const bottom = Math.min(rect.bottom, view.bottom);
    return { x: rect.width / 2, y: (top + bottom) / 2 - rect.top };
  });
  await box.click({ position, scroll: 'none' });
  if (opens === 'daily') {
    await expect(page).toHaveURL(/\/daily$/);
    await expect(
      page.getByTestId('daily-reveal').or(page.getByTestId('daily-streak-up'))
    ).toBeVisible();
  } else {
    await expect(page).toHaveURL(/\/partner\/history$/);
    await expect(page.getByTestId('partner-history-title')).toBeVisible();
  }
}

/** Open Love Notes from a fresh load and wait until the note carrying `content` shows its text. */
export async function openNotesShowing(page: Page, content: string): Promise<void> {
  await page.goto('/notes');
  await expect(noteBubble(page, content).getByTestId('love-note-text')).toBeVisible();
}

/** The text of every note the thread on `page` shows, in order. */
export const threadTexts = (page: Page) => page.getByTestId('love-note-text').allTextContents();

/** Open Love Notes from a fresh load and wait for the note's box. */
export async function openNotes(page: Page, content: string): Promise<void> {
  await page.goto('/notes');
  await expect(page.getByTestId('love-notes-view')).toBeVisible();
  await expect(boxOn(page, content)).toBeVisible();
}
