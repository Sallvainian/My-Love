/**
 * E2E: a love note with only a picture sends (bug ticket 3).
 *
 * The composer sends a picture with no text as `content ''`, which the old
 * `love_notes_content_check` (1 to 1000 characters) refused with 23514, while
 * the composer cleared as if the note had gone. Since 20261128120000 a note
 * needs text, a picture, or both, and a picture note the database still
 * refuses goes back to the composer instead of sitting failed with a Retry the
 * database would refuse again.
 *
 * 1. A picture-only note shows in the sender's thread (not failed, no Retry,
 *    no banner) and live in the partner's, over the private couple topic, and
 *    in both after a reload; the stored row has `content ''` and the path.
 * 2. An insert the database refuses (answered 400 with SQLSTATE 23514): the
 *    composer keeps text and picture, no bubble is left, and the banner shows
 *    the reason, with no composer message of its own.
 * 3. An insert whose connection drops: a failed note with Retry, as before.
 *
 * The upload Edge Function runs only in the `api` project's CI leg, so its
 * call is answered with `page.route`: the fake stores the request body in the
 * `love-notes-images` bucket through the service client, under this worker's
 * user folder and a path no other test uses, and answers as the function does.
 * The insert, the read and Storage are the real local stack.
 *
 * Why the partner's thread reads are counted: a broadcast has no replay, and a
 * thread read made after the send would also show the note. Delivery is live
 * only if the partner had joined, every thread read had settled before the
 * send, and none started afterwards (as in `love-notes-realtime.spec.ts`).
 *
 * Test data: notes and Storage objects of THIS worker's pair
 * (`resolveOwnPair`, keyed on TEST_PARALLEL_INDEX), deleted by the storage
 * path the fake handed out. No partner is linked or unlinked, no password
 * reset, no shared row nulled.
 *
 * playwright-utils deviation: the library has no two-context helper, so the
 * receiving context is opened with `browser.newContext`.
 */
import { randomUUID } from 'node:crypto';
import type { Page, Route } from '@playwright/test';
import { getStorageStatePath } from '@seontechnologies/playwright-utils/auth-session';
import {
  interceptNetworkCall as interceptOnPage,
  type InterceptNetworkCallFn,
} from '@seontechnologies/playwright-utils/intercept-network-call';
import { test, expect } from '../../support/merged-fixtures';
import { closeContext } from '../../support/fixtures/cleanup';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';
import { resolveOwnPair } from '../../support/helpers/events';
import { attachPicture, UPLOAD_FUNCTION } from '../../support/helpers/love-notes';
import { LOVE_NOTE_SEND, LOVE_NOTES_READ } from '../../support/helpers/reads';
import { recurseUntil } from '../../support/helpers/recurse';
import { NOTES_SUBSCRIBED_LOG, trackReads } from '../../support/helpers/request-tracker';
import {
  CHECK_VIOLATION_HTTP_STATUS,
  CHECK_VIOLATION_MESSAGE,
  checkViolation,
} from '../../support/check-constraint-envelopes';
import type { TypedSupabaseClient } from '../../support/factories';

const BUCKET = 'love-notes-images';

/** A note bubble holding a picture whose note has no text: its alt text names no caption. */
function pictureOnlyBubble(page: Page) {
  return page
    .getByTestId('love-note-message')
    .filter({ has: page.getByRole('img', { name: /^Photo shared by / }) });
}

function noteBubble(page: Page, content: string) {
  return page.getByTestId('love-note-message').filter({ hasText: content });
}

/** The page banner's alert, which holds `notesError`. */
function notesBanner(page: Page, text: string) {
  return page.getByRole('alert').filter({ hasText: text });
}

const composerInput = (page: Page) => page.getByLabel('Love note message input');

/**
 * Answer the upload function as it answers a stored picture: the request body
 * goes into the bucket at `path` through the service client.
 */
async function fakeUpload(page: Page, supabaseAdmin: TypedSupabaseClient, path: string) {
  // playwright-utils deviation: the route must be installed before the send that calls the function and store the body it receives; interceptNetworkCall registers its route inside a test.step the caller cannot await, and cannot act on the body.
  await page.route(UPLOAD_FUNCTION, async (route: Route) => {
    if (route.request().method() !== 'POST') return route.continue();
    const body = route.request().postDataBuffer() ?? Buffer.alloc(0);
    const { error } = await supabaseAdmin.storage
      .from(BUCKET)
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

/** The love_notes rows that point at `path`. */
async function rowsAt(supabaseAdmin: TypedSupabaseClient, path: string) {
  const { data, error } = await supabaseAdmin
    .from('love_notes')
    .select('id, from_user_id, to_user_id, content, image_url')
    .eq('image_url', path);
  expect(error).toBeNull();
  return data ?? [];
}

async function deleteNoteAndObject(supabaseAdmin: TypedSupabaseClient, path: string) {
  const { error } = await supabaseAdmin.from('love_notes').delete().eq('image_url', path);
  if (error) throw error;
  // Already gone when the app discarded it: remove() answers without error.
  const removed = await supabaseAdmin.storage.from(BUCKET).remove([path]);
  if (removed.error) throw removed.error;
}

/** Open Notes once the thread has been read. */
async function openNotes(page: Page, interceptNetworkCall: InterceptNetworkCallFn) {
  const threadRead = interceptNetworkCall({ method: 'GET', url: LOVE_NOTES_READ });
  await page.goto('/notes');
  expect((await threadRead).status).toBe(200);
  await expect(page.getByRole('heading', { level: 1, name: /love notes/i })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await dismissWelcomeSplash(page);
});

test.describe('A love note with only a picture', () => {
  // The two-context test waits on a join, a broadcast and two reloads, each
  // bounded on its own; this contains them. It completes in seconds.
  test.describe.configure({ timeout: 120_000 });

  test('[P0] sends, shows in both threads live and after a reload, and stores content \'\'', async ({
    page,
    browser,
    baseURL,
    supabaseAdmin,
    authOptions,
    partnerUserIdentifier,
    partnerAuthToken,
    interceptNetworkCall,
    cleanup,
  }) => {
    // Depended on for its side effect: it writes the partner's storage state.
    expect(partnerAuthToken).not.toBe('');
    const { userId, partnerId } = await resolveOwnPair(supabaseAdmin);
    const path = `${userId}/e2e-picture-only-${randomUUID()}.jpg`;
    cleanup.defer('delete the picture-only note and its object', async () => {
      // The sender's context first, so nothing it still sends lands after the delete.
      await page.context().close();
      await deleteNoteAndObject(supabaseAdmin, path);
    });

    // GIVEN: the partner is on Notes, joined, with every thread read settled.
    const partnerContext = await browser.newContext({
      storageState: getStorageStatePath({ ...authOptions, userIdentifier: partnerUserIdentifier }),
      baseURL,
    });
    cleanup.defer('close the partner context', () => closeContext(partnerContext));
    const partnerPage = await partnerContext.newPage();
    await dismissWelcomeSplash(partnerPage);
    const threadReads = trackReads(partnerPage, '/rest/v1/love_notes_visible');
    const subscribed = partnerPage.waitForEvent('console', {
      predicate: (message) => NOTES_SUBSCRIBED_LOG.test(message.text()),
      timeout: 30_000,
    });
    await partnerPage.goto('/notes');
    await subscribed;
    await expect(partnerPage.getByRole('heading', { level: 1, name: /love notes/i })).toBeVisible();

    // AND: the sender is on Notes with the upload answered.
    await fakeUpload(page, supabaseAdmin, path);
    await openNotes(page, interceptNetworkCall);
    await expect(pictureOnlyBubble(page)).toHaveCount(0);
    await attachPicture(page);
    await recurseUntil(
      async () => threadReads.inFlight(),
      (v) => {
        expect(v, "every one of the partner's thread reads has settled").toBe(0);
      },
      { timeout: 15_000 }
    );
    const threadReadsBeforeSend = threadReads.started();

    // WHEN: the picture is sent with no text.
    await page.getByLabel('Send message', { exact: true }).click();

    // THEN: the send settles. The composer clears only once sendNote has
    // resolved, and the stored row has no text and the path the upload answered.
    await expect(page.getByAltText('Selected image preview')).toHaveCount(0);
    await recurseUntil(
      () => rowsAt(supabaseAdmin, path),
      (rows) => {
        expect(rows).toEqual([
          expect.objectContaining({ from_user_id: userId, to_user_id: partnerId, content: '', image_url: path }),
        ]);
      }
    );

    // AND: the sender's note, now confirmed, shows with no failure, no pending
    // state, no text line and no error anywhere on the page.
    const sent = pictureOnlyBubble(page);
    await expect(sent).toHaveCount(1);
    await expect(sent).toBeVisible();
    await expect(sent.getByLabel('Retry sending message')).toHaveCount(0);
    await expect(sent.getByTestId('love-note-status')).toHaveCount(0);
    await expect(sent.getByTestId('love-note-text')).toHaveCount(0);
    await expect(sent.getByTestId('love-note-image-uploading')).toHaveCount(0);
    expect(await page.evaluate(() => window.__APP_STORE__?.getState().notesError ?? null)).toBeNull();
    await expect(notesBanner(page, CHECK_VIOLATION_MESSAGE)).toHaveCount(0);
    await expect(page.getByRole('alert').filter({ hasText: 'Failed to send' })).toHaveCount(0);

    // AND: it reached the partner live, with no thread read in between.
    const received = pictureOnlyBubble(partnerPage);
    await expect(received).toHaveCount(1, { timeout: 15_000 });
    await expect(received.getByTestId('love-note-text')).toHaveCount(0);
    expect(threadReads.started(), 'no thread read may deliver the note instead').toBe(threadReadsBeforeSend);

    // AND: both threads still show it after a reload.
    for (const each of [page, partnerPage]) {
      // A page per pass, so the standalone form: the fixture is bound to `page`.
      const read = interceptOnPage({ page: each, method: 'GET', url: LOVE_NOTES_READ, timeout: 30_000 });
      await each.reload();
      expect((await read).status).toBe(200);
      const shown = pictureOnlyBubble(each);
      await expect(shown).toHaveCount(1);
      await expect(shown).toBeVisible();
      await expect(shown.getByTestId('love-note-text')).toHaveCount(0);
      await expect(shown.getByLabel('Retry sending message')).toHaveCount(0);
      await expect(shown.getByTestId('love-note-image-error')).toHaveCount(0);
    }
  });

  test(
    '[P1] a picture note the database refuses goes back to the composer with the reason in the banner',
    // The stubbed 400 is the subject; without this the network monitor fails
    // the test on the very response it was told to inject.
    { annotation: [{ type: 'skipNetworkMonitoring' }] },
    async ({ page, supabaseAdmin, interceptNetworkCall, cleanup }) => {
      const { userId } = await resolveOwnPair(supabaseAdmin);
      const path = `${userId}/e2e-picture-refused-${randomUUID()}.jpg`;
      const text = `E2E-PIC-REFUSED-${Date.now()}`;
      cleanup.defer('delete any note and object at the path', () => deleteNoteAndObject(supabaseAdmin, path));

      await fakeUpload(page, supabaseAdmin, path);
      let refusedInserts = 0;
      // playwright-utils deviation: only the insert (a POST) is answered, and every match must be; interceptNetworkCall fulfils one call and cannot let the image check's GET through.
      await page.route(LOVE_NOTE_SEND, async (route) => {
        if (route.request().method() !== 'POST') return route.continue();
        refusedInserts += 1;
        // The authenticated envelope PostgREST sends for 23514 (measured).
        await route.fulfill({
          status: CHECK_VIOLATION_HTTP_STATUS,
          contentType: 'application/json',
          headers: { 'Access-Control-Allow-Origin': '*' },
          body: JSON.stringify(
            checkViolation({
              message: 'new row for relation "love_notes" violates check constraint "love_notes_content_check"',
            })
          ),
        });
      });
      await openNotes(page, interceptNetworkCall);
      await attachPicture(page);
      await composerInput(page).fill(text);

      await page.getByLabel('Send message', { exact: true }).click();

      // The banner shows the reason; the composer shows no message of its own.
      await expect(notesBanner(page, CHECK_VIOLATION_MESSAGE)).toBeVisible();
      expect(refusedInserts).toBe(1);
      await expect(page.getByRole('alert').filter({ hasText: 'Failed to send. Try again.' })).toHaveCount(0);
      // The composer keeps the text and the picture; no bubble is left to Retry.
      await expect(composerInput(page)).toBeEnabled();
      await expect(composerInput(page)).toHaveValue(text);
      await expect(page.getByAltText('Selected image preview')).toBeVisible();
      await expect(noteBubble(page, text)).toHaveCount(0);
      await expect(page.getByLabel('Retry sending message')).toHaveCount(0);
      // Nothing was stored, and the uploaded object was discarded.
      expect(await rowsAt(supabaseAdmin, path)).toEqual([]);
      await recurseUntil(
        async () => {
          const { data } = await supabaseAdmin.storage.from(BUCKET).list(userId, { search: path.split('/')[1] });
          return (data ?? []).length;
        },
        (count) => {
          expect(count, 'the refused note\'s object is removed').toBe(0);
        }
      );
    }
  );

  test('[P1] a picture note whose insert loses its connection stays failed with Retry', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }) => {
    const { userId } = await resolveOwnPair(supabaseAdmin);
    const path = `${userId}/e2e-picture-dropped-${randomUUID()}.jpg`;
    const text = `E2E-PIC-DROPPED-${Date.now()}`;
    cleanup.defer('delete any note and object at the path', () => deleteNoteAndObject(supabaseAdmin, path));

    await fakeUpload(page, supabaseAdmin, path);
    // playwright-utils deviation: only the insert (a POST) is aborted, and every match must be; interceptNetworkCall cannot abort a request.
    await page.route(LOVE_NOTE_SEND, (route) =>
      route.request().method() === 'POST' ? route.abort() : route.continue()
    );
    await openNotes(page, interceptNetworkCall);
    await attachPicture(page);
    await composerInput(page).fill(text);

    await page.getByLabel('Send message', { exact: true }).click();

    // The note stays in the thread, failed, with Retry; the composer cleared.
    const failed = noteBubble(page, text);
    await expect(failed.getByLabel('Retry sending message')).toBeVisible();
    await expect(composerInput(page)).toHaveValue('');
    await expect(notesBanner(page, CHECK_VIOLATION_MESSAGE)).toHaveCount(0);
    expect(await rowsAt(supabaseAdmin, path)).toEqual([]);
  });
});
