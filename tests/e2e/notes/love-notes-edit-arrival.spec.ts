/**
 * E2E: a note that arrives while an edit field is open is followed, as it is
 * with no field open (epic 19, story 1). The owner's decision of 2026-12-06
 * withdrew E19-REQ-22 and E19-REQ-30: here the thread behaves as it did before
 * its list changed.
 *
 * Two sessions at a phone's size, 390x844: `page` is the user, whose newest
 * note has its edit field open with words typed and the thread at its newest
 * note; `partnerPage` is the partner, who sends a note through the composer.
 * With the on-screen keyboard down, and up (the stand-in keyboard,
 * `installFakeKeyboard`, raised 300 px as `love-notes-edit-keyboard.spec.ts`
 * raises it), and for a one-line note and a note many lines tall: once the
 * note is in the user's store it is drawn in the user's thread, the thread is
 * at its end again, no "New message" button shows, and the field still holds
 * the typed words.
 *
 * Clocks: the user's page clock is installed at `clockAnchor()`, behind real
 * time, for the hold that opens the field; the notes are stored seconds before
 * real time, inside the 15 minutes an edit is offered for. Test data: notes of
 * THIS worker's pair, deleted at teardown.
 */
import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import { clockAnchor } from '../../support/helpers/events';
import { installFakeKeyboard, setKeyboard } from '../../support/helpers/keyboard';
import { composerInput } from '../../support/helpers/love-notes';
import { editField, FRAME_MS, openEdit } from '../../support/helpers/love-notes-edit';
import { openingSettled } from '../../support/helpers/love-notes-first-frame';
import {
  exactNoteText,
  openNotesUntilSubscribed,
  openPartnerNotes,
} from '../../support/helpers/love-notes-partner';
import {
  frames,
  seedThread,
  threadScroller,
  TOLERANCE,
  type Seed,
} from '../../support/helpers/love-notes-thread';
import { LOVE_NOTES_PATH } from '../../support/helpers/reads';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

const PHONE = { width: 390, height: 844 };
const KEYBOARD_HEIGHT = 300;
const NEW_MESSAGE_BUTTON = 'new-message-indicator';
const TYPED = 'words typed into the open field';

/** The open edit field's box against `page`'s thread view, in px from the view's top. */
function fieldAgainstView(page: Page) {
  return threadScroller(page).evaluate((scroller) => {
    const view = scroller.getBoundingClientRect();
    const field = scroller
      .querySelector('[data-testid="love-note-bubble"][data-editing="true"]')
      ?.getBoundingClientRect();
    return field
      ? { top: field.top - view.top, bottom: field.bottom - view.top, viewHeight: view.height }
      : null;
  });
}

/** How far, in px, `page`'s thread view is above the end of the list. */
function distanceFromEnd(page: Page): Promise<number> {
  return threadScroller(page).evaluate(
    (scroller) => scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight
  );
}

/** Whether `content` is in `page`'s store. */
function inStore(page: Page, content: string) {
  return page.evaluate(
    (text) => window.__APP_STORE__?.getState().notes.some((note) => note.content === text),
    content
  );
}

test.describe('A note arriving while an edit field is open', () => {
  test.describe.configure({ timeout: 120_000 });

  for (const keyboard of ['down', 'up'] as const) {
    for (const arrival of ['many lines tall', 'one line'] as const) {
      test(`[P1] keyboard ${keyboard}, a note ${arrival} is followed with the edit field open`, async ({
        page,
        browser,
        baseURL,
        supabaseAdmin,
        authOptions,
        partnerUserIdentifier,
        partnerAuthToken,
        cleanup,
      }) => {
        await dismissWelcomeSplash(page);
        await page.setViewportSize(PHONE);
        await installFakeKeyboard(page);
        await page.clock.install({ time: clockAnchor() });
        const stamp = `E2E-EDIT-ARRIVAL-${randomUUID().slice(0, 8)}`;
        // One-line notes, every second one mine, the newest mine
        const seeds: Seed[] = Array.from({ length: 24 }, (_, index) => ({
          content: `${stamp} n${String(index).padStart(2, '0')}`,
          mine: index % 2 === 1,
        }));
        await seedThread(supabaseAdmin, cleanup, seeds);
        cleanup.defer('delete the note the partner sent', async () => {
          const { error } = await supabaseAdmin
            .from('love_notes')
            .delete()
            .like('content', `${stamp} sent%`);
          if (error) throw error;
        });
        const newest = seeds[23].content;

        // GIVEN: the partner's Love Notes is open, at the same width
        const { partnerPage } = await openPartnerNotes(
          { browser, baseURL, authOptions, partnerUserIdentifier, partnerAuthToken, cleanup },
          { context: { viewport: PHONE }, prepare: (partner) => dismissWelcomeSplash(partner) }
        );
        await openingSettled(partnerPage, newest);

        // AND: the user's thread is open and joined, at its newest note, whose
        // field is open with words typed
        expect(await openNotesUntilSubscribed(page)).toBe(200);
        await openingSettled(page, newest);
        await openEdit(page, newest);
        await editField(page).fill(TYPED);
        if (keyboard === 'up') {
          await setKeyboard(page, KEYBOARD_HEIGHT);
          await expect(async () => {
            await page.clock.runFor(FRAME_MS);
            const field = await fieldAgainstView(page);
            expect(field?.bottom ?? Infinity).toBeLessThanOrEqual(
              PHONE.height - KEYBOARD_HEIGHT
            );
          }).toPass({ intervals: [50] });
        }
        for (let frame = 0; frame < 6; frame++) await frames(page);
        expect(await distanceFromEnd(page), 'premise: the thread is at its end').toBeLessThanOrEqual(
          TOLERANCE
        );
        await expect(page.getByTestId(NEW_MESSAGE_BUTTON)).toHaveCount(0);

        // WHEN: the partner sends a note
        const sent =
          arrival === 'one line'
            ? `${stamp} sent short`
            : `${stamp} sent ${'a long note that fills the screen line after line '.repeat(19)}`.trim();
        const posted = partnerPage.waitForResponse(
          (response) =>
            new URL(response.url()).pathname === LOVE_NOTES_PATH &&
            response.request().method() === 'POST'
        );
        await composerInput(partnerPage).fill(sent);
        await partnerPage.getByLabel('Send message').click();
        expect((await posted).ok(), "the partner's note is stored").toBe(true);

        // THEN: once the note is in the user's store it is drawn, the thread is
        // at its end again, no button shows, and the field holds the typed words
        await expect.poll(() => inStore(page, sent)).toBe(true);
        await expect(exactNoteText(page, sent)).toBeVisible();
        await expect
          .poll(() => distanceFromEnd(page), { message: 'the thread is at its end again' })
          .toBeLessThanOrEqual(TOLERANCE);
        await expect(page.getByTestId(NEW_MESSAGE_BUTTON)).toHaveCount(0);
        await expect(editField(page)).toHaveValue(TYPED);
      });
    }
  }
});
