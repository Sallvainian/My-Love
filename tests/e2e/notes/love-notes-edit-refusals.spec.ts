/**
 * E2E: an edit of a note's words that the server does not accept (epic 18,
 * story 1).
 *
 * 1. E18-REQ-13: the server's own too-late refusal. The note is stored 20
 *    minutes before real time and the page clock is installed a minute after
 *    that, so the app still offers Edit while the server, on its own clock,
 *    refuses with `LN001`: the field closes, the old words stay, and the
 *    banner says the note can no longer be edited.
 * 2. E18-REQ-14: a save whose request gets no answer (the connection drops),
 *    and one PostgREST answers with a 503 while it cannot read the database's
 *    schema (`PGRST002`): the field stays open with the typed words and the
 *    reason shows under it, the app's connection sentence for the first and
 *    "Couldn't save your edit. Try again." for the second. Nothing changes on
 *    screen or on the server.
 *
 * The refusal and the 503 reach the network monitor as a 400 and a 503, so
 * those tests carry `skipNetworkMonitoring`.
 *
 * Test data: notes of THIS worker's pair (`resolveOwnPair`), deleted at
 * teardown.
 *
 * playwright-utils deviation: the dropped connection and the 503 are answered
 * with `page.route`, which `interceptNetworkCall` cannot abort.
 */
import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import { clockAnchor } from '../../support/helpers/events';
import {
  CONNECTION_FAILED,
  EDIT_FAILED,
  EDIT_TOO_LATE,
  editField,
  noteInStore,
  noteRow,
  openEdit,
  saveEdit,
  seedOwnNoteAt,
  storedNote,
} from '../../support/helpers/love-notes-edit';
import { noteBubble } from '../../support/helpers/love-notes';
import { LOVE_NOTE_EDIT } from '../../support/helpers/reads';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

const MINUTE = 60_000;

/** Open Love Notes and wait until the note carrying `content` shows. */
async function openThread(page: Page, content: string) {
  await page.goto('/notes');
  await expect(noteBubble(page, content).getByTestId('love-note-text')).toBeVisible();
}

test.describe('An edit the server does not accept', () => {
  let stamp: string;

  test.beforeEach(async ({ page }) => {
    await dismissWelcomeSplash(page);
    stamp = `E2E-EDIT-REFUSED-${randomUUID().slice(0, 8)}`;
  });

  test(
    '[P0] E18-REQ-13: refused as too late, the field closes, the old words stay and the banner says why',
    { annotation: [{ type: 'skipNetworkMonitoring' }] },
    async ({ page, supabaseAdmin, cleanup, interceptNetworkCall }) => {
      const content = `${stamp} stored twenty minutes ago`;
      const storedAt = new Date(Date.now() - 20 * MINUTE);
      const { id, key } = await seedOwnNoteAt(supabaseAdmin, cleanup, {
        content,
        createdAt: storedAt,
      });
      // The page's clock a minute after the stored time: Edit is still offered
      await page.clock.install({ time: new Date(storedAt.getTime() + MINUTE) });
      await openThread(page, content);

      await openEdit(page, content);
      await editField(page).fill(`${stamp} too late`);
      const refusal = interceptNetworkCall({ method: 'POST', url: LOVE_NOTE_EDIT });
      await saveEdit(page).click();

      // The server's own refusal
      const answer = await refusal;
      expect(answer.status).toBe(400);
      expect(answer.responseJson).toMatchObject({
        code: 'LN001',
        message: 'love note can no longer be edited',
      });
      await expect
        .poll(() => page.evaluate(() => window.__APP_STORE__?.getState().notesError))
        .toBe(EDIT_TOO_LATE);
      await expect(page.getByTestId('notes-error-banner')).toHaveText(EDIT_TOO_LATE);
      await expect(editField(page)).toHaveCount(0);
      const note = noteRow(page, key);
      await expect(note.getByTestId('love-note-text')).toHaveText(content);
      await expect(note.getByTestId('love-note-caption')).not.toContainText('Edited');
      expect(await noteInStore(page, id)).toEqual({ content, edited_at: null });
      const row = await storedNote(supabaseAdmin, id);
      expect(row.content).toBe(content);
      expect(row.edited_at).toBeNull();
    }
  );

  const FAILURES = [
    {
      name: 'the connection drops',
      sentence: CONNECTION_FAILED,
      answer: (route: Parameters<Parameters<Page['route']>[1]>[0]) => route.abort('failed'),
    },
    {
      name: 'PostgREST answers 503 while it cannot read the schema',
      sentence: EDIT_FAILED,
      answer: (route: Parameters<Parameters<Page['route']>[1]>[0]) =>
        route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 'PGRST002',
            details: null,
            hint: null,
            message: 'Could not query the database for the schema cache. Retrying.',
          }),
        }),
    },
  ];

  for (const failure of FAILURES) {
    test(
      `[P0] E18-REQ-14: when ${failure.name}, the field stays open with the typed words and an error`,
      { annotation: [{ type: 'skipNetworkMonitoring' }] },
      async ({ page, supabaseAdmin, cleanup }) => {
        const content = `${stamp} to fail`;
        const typed = `${stamp} typed before the failure`;
        const { id, key } = await seedOwnNoteAt(supabaseAdmin, cleanup, {
          content,
          createdAt: new Date(Date.now() - MINUTE),
        });
        await page.clock.install({ time: clockAnchor() });
        let answered = 0;
        await page.route(LOVE_NOTE_EDIT, async (route) => {
          answered += 1;
          await failure.answer(route);
        });
        await openThread(page, content);

        await openEdit(page, content);
        await editField(page).fill(typed);
        await saveEdit(page).click();

        await expect.poll(() => answered, 'premise: the save was sent').toBe(1);
        await expect(noteRow(page, key).getByRole('alert')).toHaveText(failure.sentence);
        await expect(editField(page)).toHaveValue(typed);
        await expect(saveEdit(page)).toBeEnabled();
        await expect(page.getByTestId('notes-error-banner')).toHaveCount(0);
        expect(await noteInStore(page, id)).toEqual({ content, edited_at: null });
        expect((await storedNote(supabaseAdmin, id)).content).toBe(content);
      }
    );
  }
});
