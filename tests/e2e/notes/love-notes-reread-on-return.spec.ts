/**
 * DW-714: Love Notes re-reads its thread when the app returns to the front.
 *
 * A phone suspends the Realtime socket in the background without a re-join, so
 * a partner's note broadcast meanwhile is lost and the SUBSCRIBED catch-up never
 * runs. `useRealtimeMessages` therefore re-reads the thread on every
 * `visibilitychange` to `visible`.
 *
 * The partner note here is inserted through `supabaseAdmin`, which sends no
 * broadcast, so the live channel cannot deliver it: only a re-read can show it.
 * The page is sent to the background and brought back by overriding
 * `document.visibilityState` and firing `visibilitychange`, which is what the
 * browser does on a real switch; the socket itself stays up, so no re-join runs
 * either.
 *
 * Identities are this worker's own pair. Teardown deletes only the two notes
 * this test inserted, by their unique content.
 */
import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import { resolveOwnPair } from '../../support/helpers/events';
import { deleteOwnPairNotes, noteBubble } from '../../support/helpers/love-notes';
import {
  countThreadReads,
  openNotesUntilSubscribed,
} from '../../support/helpers/love-notes-partner';

/** Sets the page's visibility as the browser does on an app switch, and fires the event. */
async function setVisibility(page: Page, state: 'hidden' | 'visible') {
  await page.evaluate((next) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => next });
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => next === 'hidden',
    });
    document.dispatchEvent(new Event('visibilitychange'));
  }, state);
}

test.describe('Love Notes re-read on return', () => {
  test('[P1] DW-714 a partner note sent while the app was away shows on return, once, without a reload', async ({
    page,
    supabaseAdmin,
    cleanup,
  }) => {
    const { userId, partnerId } = await resolveOwnPair(supabaseAdmin);
    const runId = randomUUID();
    const earlierText = `DW-714 shown before leaving ${runId}`;
    const awayText = `DW-714 sent while away ${runId}`;
    cleanup.defer("delete this test's notes", async () => {
      for (const content of [earlierText, awayText]) {
        const { error } = await deleteOwnPairNotes(supabaseAdmin, content);
        if (error) throw error;
      }
    });

    const insertPartnerNote = async (content: string) => {
      const { error } = await supabaseAdmin.from('love_notes').insert({
        from_user_id: partnerId,
        to_user_id: userId,
        content,
        idempotency_key: randomUUID(),
      });
      expect(error).toBeNull();
    };

    // GIVEN: an earlier partner note, and Love Notes open, joined and settled.
    await insertPartnerNote(earlierText);
    const threadReads = countThreadReads(page);
    expect(await openNotesUntilSubscribed(page)).toBe(200);
    await threadReads.allSettled();
    await expect(noteBubble(page, earlierText)).toBeVisible();
    // Marked to prove no reload happens: a reload makes a new document.
    await page.evaluate(() => {
      (window as unknown as { __sameDocument: boolean }).__sameDocument = true;
    });

    // WHEN: the app goes to the background, the partner sends a note no
    // broadcast carries, and the app comes back to the front.
    await setVisibility(page, 'hidden');
    const readsBeforeReturn = threadReads.started();
    await insertPartnerNote(awayText);
    await setVisibility(page, 'visible');

    // THEN: the return starts a thread read...
    await expect
      .poll(threadReads.started, { message: 'the return to the front re-read the thread' })
      .toBeGreaterThan(readsBeforeReturn);
    await threadReads.allSettled();

    // ...and the note sent while away shows exactly once, beside the earlier one.
    await expect(noteBubble(page, awayText)).toBeVisible();
    await expect(noteBubble(page, awayText)).toHaveCount(1);
    await expect(noteBubble(page, earlierText)).toBeVisible();
    await expect(noteBubble(page, earlierText)).toHaveCount(1);
    expect(
      await page.evaluate(() => (window as unknown as { __sameDocument?: boolean }).__sameDocument),
      'the page was not reloaded'
    ).toBe(true);
  });
});
