/**
 * E2E: the sender edits the words of a note inside its bubble (epic 18,
 * story 1).
 *
 * 1. E18-REQ-01, E18-REQ-04: press and hold on an own note stored a minute ago
 *    opens a menu whose items are Copy, then Edit; a tap outside closes it, the note is
 *    unchanged and no edit is sent.
 * 2. E18-REQ-02, E18-REQ-03: no menu on the partner's note, a note stored 16
 *    minutes ago, a note not yet stored (its send refused, so it waits on the
 *    device) or a picture with no words.
 * 3. E18-REQ-02: a note's 15 minutes end while the thread is open (the page
 *    clock moved on) and the next hold offers nothing, with no reload.
 * 4. E18-REQ-02: while a field is open, a hold on another note offers nothing.
 * 5. E18-REQ-05 to E18-REQ-07: the field holds the words between Cancel (left)
 *    and Save (right); Save is disabled for the words unchanged, emptied, only
 *    spaces and 1,001 characters; Cancel shows the note as it was and sends
 *    nothing.
 * 6. E18-REQ-08, E18-REQ-09: a save with the server's answer held keeps the old
 *    words and the open field; once answered the field closes and the note
 *    shows the new words and "Edited" after the same time, in the same place;
 *    the stored row has the new words, an edited time and its stored time.
 * 7. E18-REQ-08, INV-3: two edits inside the 15 minutes are both stored.
 * 8. E18-REQ-11: the words of a note with a picture are edited and the picture
 *    stays; holding it opens no picture viewer.
 * 9. E18-REQ-12: a save offline shows the needs-a-connection sentence, keeps
 *    the field open with the typed words and sends nothing.
 * 10. The owner's request on PR #595: Copy in the menu puts the note's words on
 *    the clipboard and closes the menu; no field opens and no edit is sent.
 * 11. PR #595 retrospective R1: a note sent from the composer, once the server
 *    confirms it (its id no longer the temporary one), is held, edited and
 *    saved: the server's answer, the store and "· Edited" on screen. Every
 *    other case seeds its note on the server, so none runs this path.
 *
 * The server's refusals (too late, any other failure) are in
 * `love-notes-edit-refusals.spec.ts`; sizes and places in
 * `love-notes-edit-layout.spec.ts`; the reload in
 * `love-notes-edit-first-frame.spec.ts`.
 *
 * Clocks: the page clock is installed at `clockAnchor()`, at or behind real
 * time, before the first navigation, so a hold ends with `page.clock.runFor`
 * (`pressAndHold`). A note only the app judges (the offer of Edit) is stored
 * relative to that clock; a note the server must accept an edit of is stored a
 * minute before real time, which the page's clock, behind it, counts as inside
 * the 15 minutes.
 *
 * Test data: notes of THIS worker's pair (`resolveOwnPair`), deleted at
 * teardown. No partner is linked or unlinked, no shared row nulled.
 *
 * playwright-utils deviation: `interceptNetworkCall` cannot hold a request until
 * the test releases it, nor count every request over a test, so the held save
 * uses `page.route` and the edit requests are counted with `page.on('request')`.
 */
import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import { clockAnchor } from '../../support/helpers/events';
import {
  bubbleOf,
  cancelEdit,
  copyMenuItem,
  EDIT_OFFLINE,
  editField,
  editMenu,
  editMenuItem,
  expectEditShown,
  noteInStore,
  noteRow,
  openEdit,
  pressAndHold,
  saveEdit,
  seedOwnNoteAt,
  storedNote,
} from '../../support/helpers/love-notes-edit';
import {
  composerInput,
  deleteOwnPairNotes,
  noteBubble,
  openNotesThread,
  uploadPicture,
} from '../../support/helpers/love-notes';
import { goOffline } from '../../support/helpers/offline';
import {
  LOVE_NOTE_EDIT,
  LOVE_NOTE_EDIT_PATH,
  LOVE_NOTE_SEND,
  LOVE_NOTES_PATH,
} from '../../support/helpers/reads';
import { resolveOwnPair } from '../../support/helpers/events';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

// Tracing corrupts when the context goes offline (see network-status.spec.ts), which
// the offline test does; `trace` can only be set for the whole file.
test.use({ trace: 'off' });

const MINUTE = 60_000;

/** Count every edit request the page sends from now on. Attach before the first navigation. */
function countEdits(page: Page): () => number {
  let count = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === LOVE_NOTE_EDIT_PATH) count += 1;
  });
  return () => count;
}

/** Open Love Notes and wait until the note carrying `content` shows. */
async function openThread(page: Page, content: string) {
  await page.goto('/notes');
  await expect(noteBubble(page, content).getByTestId('love-note-text')).toBeVisible();
}

/** The text of every note the thread shows, in order. */
const threadOrder = (page: Page) => page.getByTestId('love-note-text').allTextContents();

test.describe('Editing a love note', () => {
  let anchor: Date;
  let stamp: string;

  test.beforeEach(async ({ page }) => {
    await dismissWelcomeSplash(page);
    anchor = clockAnchor();
    await page.clock.install({ time: anchor });
    stamp = `E2E-EDIT-${randomUUID().slice(0, 8)}`;
  });

  test('[P0] E18-REQ-01/04: a hold on a note just sent offers Edit; a tap outside closes it and changes nothing', async ({
    page,
    supabaseAdmin,
    cleanup,
  }) => {
    const content = `${stamp} just sent`;
    const { id } = await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content,
      createdAt: new Date(anchor.getTime() - MINUTE),
    });
    const edits = countEdits(page);
    await openThread(page, content);

    // WHEN: the note is pressed and held
    await pressAndHold(page, bubbleOf(page, content));

    // THEN: a menu with the items Copy, then Edit
    await expect(editMenu(page)).toBeVisible();
    await expect(editMenu(page).getByRole('menuitem')).toHaveText(['Copy', 'Edit']);

    // WHEN: the person taps outside it
    await page.mouse.click(10, 300);

    // THEN: it closes, the note is as it was, and nothing was sent
    await expect(editMenu(page)).toHaveCount(0);
    await expect(editField(page)).toHaveCount(0);
    await expect(noteBubble(page, content).getByTestId('love-note-text')).toHaveText(content);
    await expect(noteBubble(page, content).getByTestId('love-note-caption')).not.toContainText(
      'Edited'
    );
    expect(edits()).toBe(0);
    expect((await storedNote(supabaseAdmin, id)).edited_at).toBeNull();
  });

  test("[P1] PR #595 owner request: Copy puts the note's words on the clipboard and closes the menu", async ({
    page,
    context,
    supabaseAdmin,
    cleanup,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const content = `${stamp} copy these words`;
    await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content,
      createdAt: new Date(anchor.getTime() - MINUTE),
    });
    const edits = countEdits(page);
    await openThread(page, content);
    const clipboard = () => page.evaluate(() => navigator.clipboard.readText());
    await page.evaluate(() => navigator.clipboard.writeText('before the copy'));
    expect(await clipboard(), 'premise: the clipboard holds other words').toBe('before the copy');

    // WHEN: the note is pressed and held, and Copy chosen
    await pressAndHold(page, bubbleOf(page, content));
    await expect(editMenu(page)).toBeVisible();
    await copyMenuItem(page).click();

    // THEN: the menu closes and the clipboard holds the note's words
    await expect(editMenu(page)).toHaveCount(0);
    await expect.poll(clipboard, { message: "the clipboard holds the note's words" }).toBe(content);
    // AND: no field opened and no edit was sent
    await expect(editField(page)).toHaveCount(0);
    expect(edits()).toBe(0);
  });

  test("[P0] E18-REQ-02/03: no menu on the partner's note, a note stored 16 minutes ago, a note not yet stored, or a picture with no words", async ({
    page,
    supabaseAdmin,
    cleanup,
  }) => {
    const { userId } = await resolveOwnPair(supabaseAdmin);
    const partners = `${stamp} partner's`;
    const old = `${stamp} sixteen minutes`;
    const fresh = `${stamp} fresh`;
    await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content: partners,
      mine: false,
      createdAt: new Date(anchor.getTime() - 2 * MINUTE),
    });
    await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content: old,
      createdAt: new Date(anchor.getTime() - 16 * MINUTE),
    });
    const path = await uploadPicture(supabaseAdmin, cleanup, {
      folder: userId,
      name: `${stamp}-picture-only.png`,
    });
    const pictureOnly = await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content: '',
      imagePath: path,
      createdAt: new Date(anchor.getTime() - 90_000),
    });
    await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content: fresh,
      createdAt: new Date(anchor.getTime() - MINUTE),
    });
    // Every send is refused before it leaves the browser, so the typed note
    // waits on the device, not yet stored
    // playwright-utils deviation: the route must refuse every send for the
    // whole test, including the drain's retries.
    await page.route(`**${LOVE_NOTES_PATH}?*`, (route) =>
      route.request().method() === 'POST' ? route.abort() : route.fallback()
    );
    await openThread(page, fresh);
    await expect(noteRow(page, pictureOnly.key)).toBeVisible();
    const unsent = `${stamp} not yet stored`;
    await composerInput(page).fill(unsent);
    await page.getByLabel('Send message').click();
    await expect(noteBubble(page, unsent)).toContainText('Waiting to send');

    // WHEN: each is pressed and held, the hold ending each time
    for (const content of [partners, old, unsent]) {
      await pressAndHold(page, bubbleOf(page, content));
      await expect(editMenu(page), `no menu on "${content}"`).toHaveCount(0);
    }
    await expect(noteRow(page, pictureOnly.key).getByRole('img')).toBeVisible();
    await pressAndHold(page, noteRow(page, pictureOnly.key).getByTestId('love-note-bubble'));
    await expect(editMenu(page), 'no menu on the picture with no words').toHaveCount(0);
    // The release of that hold is a tap on the picture, as it always was
    await expect(page.getByTestId('fullscreen-image-viewer')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('fullscreen-image-viewer')).toHaveCount(0);

    // THEN, the positive control: the same hold on the own note just sent does
    // open the menu, so the holds above ran and offered nothing
    await pressAndHold(page, bubbleOf(page, fresh));
    await expect(editMenu(page)).toBeVisible();
  });

  test('[P0] E18-REQ-02: the 15 minutes end with the thread open, and the next hold offers nothing', async ({
    page,
    supabaseAdmin,
    cleanup,
  }) => {
    const content = `${stamp} fourteen minutes`;
    await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content,
      createdAt: new Date(anchor.getTime() - 14 * MINUTE),
    });
    await openThread(page, content);

    // GIVEN: at 14 minutes the hold offers Edit
    await pressAndHold(page, bubbleOf(page, content));
    await expect(editMenu(page)).toBeVisible();
    await page.mouse.click(10, 300);
    await expect(editMenu(page)).toHaveCount(0);

    // WHEN: two minutes pass on the page's clock, with no reload
    await page.clock.fastForward(2 * MINUTE);

    // THEN: the hold offers nothing
    await pressAndHold(page, bubbleOf(page, content));
    await expect(editMenu(page)).toHaveCount(0);
    await expect(noteBubble(page, content).getByTestId('love-note-text')).toHaveText(content);
  });

  test('[P0] E18-REQ-02: while one field is open, a hold on another note offers nothing', async ({
    page,
    supabaseAdmin,
    cleanup,
  }) => {
    const first = `${stamp} first`;
    const second = `${stamp} second`;
    await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content: first,
      createdAt: new Date(anchor.getTime() - 2 * MINUTE),
    });
    await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content: second,
      createdAt: new Date(anchor.getTime() - MINUTE),
    });
    await openThread(page, second);
    await openEdit(page, first);

    await pressAndHold(page, bubbleOf(page, second));

    await expect(editMenu(page)).toHaveCount(0);
    await expect(editField(page)).toHaveCount(1);
    await expect(editField(page)).toHaveValue(first);
  });

  test('[P0] E18-REQ-05/06/07: the field sits between Cancel and Save, Save stays disabled for unchanged, empty and overlong words, and Cancel changes nothing', async ({
    page,
    supabaseAdmin,
    cleanup,
  }) => {
    const content = `${stamp} to edit`;
    const { key } = await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content,
      createdAt: new Date(anchor.getTime() - MINUTE),
    });
    const edits = countEdits(page);
    await openThread(page, content);

    await openEdit(page, content);

    // The words became the field, inside the note, with Cancel left and Save right
    const note = noteRow(page, key);
    await expect(note.getByTestId('love-note-text')).toHaveCount(0);
    await expect(note.getByTestId('love-note-edit-field')).toHaveValue(content);
    const [cancel, field, save] = await Promise.all(
      [cancelEdit(page), editField(page), saveEdit(page)].map(
        async (part) => (await part.boundingBox())!
      )
    );
    expect(cancel.x + cancel.width).toBeLessThanOrEqual(field.x);
    expect(field.x + field.width).toBeLessThanOrEqual(save.x);

    // Save is disabled for the words unchanged, emptied, only spaces, 1,001 characters
    await expect(saveEdit(page)).toBeDisabled();
    for (const words of ['', '    ', 'x'.repeat(1001)]) {
      await editField(page).fill(words);
      await expect(saveEdit(page), `Save with ${words.length} characters`).toBeDisabled();
    }
    await editField(page).fill(`${stamp} changed`);
    await expect(saveEdit(page)).toBeEnabled();

    // Cancel shows the note as it was and sends nothing
    await cancelEdit(page).click();
    await expect(editField(page)).toHaveCount(0);
    await expect(note.getByTestId('love-note-text')).toHaveText(content);
    await expect(note.getByTestId('love-note-caption')).not.toContainText('Edited');
    expect(edits()).toBe(0);
  });

  test('[P0] E18-REQ-08/09: a held save keeps the old words, then the field closes on the new words and "Edited", in the same place', async ({
    page,
    supabaseAdmin,
    cleanup,
  }) => {
    const before = `${stamp} before`;
    const content = `${stamp} as sent`;
    const after = `${stamp} after`;
    const edited = `${stamp} as edited`;
    await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content: before,
      createdAt: new Date(Date.now() - 3 * MINUTE),
    });
    const { id } = await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content,
      createdAt: new Date(Date.now() - 2 * MINUTE),
    });
    await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content: after,
      mine: false,
      createdAt: new Date(Date.now() - MINUTE),
    });
    const stored = await storedNote(supabaseAdmin, id);
    // The save's answer is held until released
    let release!: () => void;
    const released = new Promise<void>((resolve) => (release = resolve));
    let held!: () => void;
    const heldAtRoute = new Promise<void>((resolve) => (held = resolve));
    await page.route(LOVE_NOTE_EDIT, async (route) => {
      held();
      await released;
      await route.continue();
    });
    cleanup.defer('release the held edit', async () => release());
    await openThread(page, after);
    const orderBefore = await threadOrder(page);
    const caption = noteBubble(page, content).getByTestId('love-note-caption');
    const captionBefore = (await caption.textContent())!;

    // WHEN: new words are saved, with the answer held
    await openEdit(page, content);
    await editField(page).fill(edited);
    const answer = page.waitForResponse(
      (response) => new URL(response.url()).pathname === LOVE_NOTE_EDIT_PATH
    );
    await saveEdit(page).click();
    await heldAtRoute;

    // THEN: while held, the old words stay and the field stays open with the new
    // ones, with Save and Cancel disabled so the edit cannot be sent twice
    expect(await noteInStore(page, id)).toEqual({ content, edited_at: null });
    await expect(editField(page)).toHaveValue(edited);
    await expect(saveEdit(page)).toBeDisabled();
    await expect(cancelEdit(page)).toBeDisabled();

    // WHEN: the server answers
    release();
    expect((await answer).status()).toBe(200);

    // THEN: the store, then the screen: the field closes on the new words and
    // "Edited" after the same time, and the note keeps its place
    await expect
      .poll(() => noteInStore(page, id))
      .toEqual({
        content: edited,
        edited_at: expect.any(String),
      });
    await expect(editField(page)).toHaveCount(0);
    await expect(noteBubble(page, edited).getByTestId('love-note-text')).toHaveText(edited);
    await expect(noteBubble(page, edited).getByTestId('love-note-caption')).toHaveText(
      `${captionBefore} · Edited`
    );
    expect(await threadOrder(page)).toEqual(
      orderBefore.map((text) => (text === content ? edited : text))
    );

    // AND: the stored row has the new words, an edited time and its stored time
    const row = await storedNote(supabaseAdmin, id);
    expect(row.content).toBe(edited);
    expect(row.edited_at).not.toBeNull();
    expect(row.created_at).toBe(stored.created_at);
  });

  test('[P0] PR #595 retrospective R1: a note sent from the composer is edited once the server confirms it', async ({
    page,
    supabaseAdmin,
    cleanup,
    interceptNetworkCall,
  }) => {
    const sent = `${stamp} sent from the composer`;
    const edited = `${stamp} sent, then edited`;
    cleanup.defer('delete the sent note', async () => {
      for (const content of [sent, edited]) {
        const { error } = await deleteOwnPairNotes(supabaseAdmin, content);
        if (error) throw error;
      }
    });
    await openNotesThread(page, interceptNetworkCall);

    // WHEN: a note is sent from the composer and the server stores it
    const saved = interceptNetworkCall({ method: 'POST', url: LOVE_NOTE_SEND });
    await composerInput(page).fill(sent);
    await page.getByLabel('Send message', { exact: true }).click();
    expect((await saved).status).toBe(201);
    // AND: the thread holds it under its confirmed id, no longer the temporary one
    const confirmedId = () =>
      page.evaluate((content) => {
        const note = window.__APP_STORE__?.getState().notes.find((n) => n.content === content);
        return note && !note.tempId && !note.sending ? note.id : null;
      }, sent);
    await expect
      .poll(confirmedId, { message: 'the sent note carries its confirmed id' })
      .not.toBeNull();
    const id = (await confirmedId())!;
    expect(id.startsWith('temp-'), 'the confirmed id is the server row').toBe(false);
    expect((await storedNote(supabaseAdmin, id)).content).toBe(sent);
    // AND: the thread's own list shows it (the stand-in drawn over the list while
    // it places itself takes no hold)
    await expect(noteBubble(page, sent).getByTestId('love-note-text')).toBeVisible();

    // WHEN: it is held, Edit chosen and new words saved
    await openEdit(page, sent);
    await editField(page).fill(edited);
    const answer = interceptNetworkCall({ method: 'POST', url: LOVE_NOTE_EDIT });
    await saveEdit(page).click();

    // THEN: the server's answer, then the store, then the screen
    const reply = await answer;
    expect(reply.status).toBe(200);
    expect(reply.responseJson).toEqual([{ id, content: edited, edited_at: expect.any(String) }]);
    await expect
      .poll(() => noteInStore(page, id))
      .toEqual({ content: edited, edited_at: expect.any(String) });
    await expect(editField(page)).toHaveCount(0);
    await expectEditShown(page, edited);
    const row = await storedNote(supabaseAdmin, id);
    expect(row.content).toBe(edited);
    expect(row.edited_at).not.toBeNull();
  });

  test('[P1] E18-REQ-08, INV-3: two edits inside the 15 minutes are both stored', async ({
    page,
    supabaseAdmin,
    cleanup,
    interceptNetworkCall,
  }) => {
    const content = `${stamp} twice`;
    const { id } = await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content,
      createdAt: new Date(Date.now() - MINUTE),
    });
    await openThread(page, content);

    for (const words of [`${stamp} once more`, `${stamp} and again`]) {
      const current = (await storedNote(supabaseAdmin, id)).content;
      await openEdit(page, current);
      await editField(page).fill(words);
      const saved = interceptNetworkCall({ method: 'POST', url: LOVE_NOTE_EDIT });
      await saveEdit(page).click();
      expect((await saved).status).toBe(200);
      await expect.poll(async () => (await noteInStore(page, id))?.content).toBe(words);
      await expect(editField(page)).toHaveCount(0);
      expect((await storedNote(supabaseAdmin, id)).content).toBe(words);
    }
    await expect(
      noteBubble(page, `${stamp} and again`).getByTestId('love-note-caption')
    ).toContainText('Edited');
  });

  test('[P1] E18-REQ-11: the words of a note with a picture are edited and the picture stays', async ({
    page,
    supabaseAdmin,
    cleanup,
    interceptNetworkCall,
  }) => {
    const { userId } = await resolveOwnPair(supabaseAdmin);
    const content = `${stamp} with a picture`;
    const edited = `${stamp} picture, edited`;
    const path = await uploadPicture(supabaseAdmin, cleanup, {
      folder: userId,
      name: `${stamp}-with-words.png`,
    });
    const { id, key } = await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content,
      imagePath: path,
      createdAt: new Date(Date.now() - MINUTE),
    });
    await openThread(page, content);
    const picture = noteRow(page, key).getByRole('img');
    await expect(picture).toBeVisible();

    // The hold lands on the picture: Edit is offered and no viewer opens
    await pressAndHold(page, picture);
    await expect(editMenu(page)).toBeVisible();
    await expect(page.getByTestId('fullscreen-image-viewer')).toHaveCount(0);
    await editMenuItem(page).click();
    await expect(editField(page)).toHaveValue(content);
    // The picture stays above the field
    await expect
      .poll(async () => {
        const pictureBox = (await picture.boundingBox())!;
        const fieldBox = (await editField(page).boundingBox())!;
        return fieldBox.y - (pictureBox.y + pictureBox.height);
      }, 'the picture ends above the field')
      .toBeGreaterThanOrEqual(0);

    await editField(page).fill(edited);
    const saved = interceptNetworkCall({ method: 'POST', url: LOVE_NOTE_EDIT });
    await saveEdit(page).click();
    expect((await saved).status).toBe(200);

    await expect.poll(async () => (await noteInStore(page, id))?.content).toBe(edited);
    const note = noteRow(page, key);
    await expect(note.getByTestId('love-note-text')).toHaveText(edited);
    await expect(note.getByTestId('love-note-caption')).toContainText('Edited');
    await expect(note.getByRole('img')).toBeVisible();
    expect((await storedNote(supabaseAdmin, id)).image_url).toBe(path);
  });

  test("[P1] E18-REQ-01: the 15 minutes count from the server's stored time, not the written time", async ({
    page,
    supabaseAdmin,
    cleanup,
  }) => {
    // Written offline half an hour ago, stored by the server a minute ago
    const content = `${stamp} written late`;
    await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content,
      writtenAt: new Date(anchor.getTime() - 30 * MINUTE),
      createdAt: new Date(anchor.getTime() - MINUTE),
    });
    await openThread(page, content);

    await pressAndHold(page, bubbleOf(page, content));

    await expect(editMenu(page)).toBeVisible();
    await expect(editMenuItem(page)).toHaveText('Edit');
  });

  test('[P1] E18-REQ-02: removing the note whose field is open lets the next hold offer Edit again', async ({
    page,
    supabaseAdmin,
    cleanup,
  }) => {
    const removed = `${stamp} removed while editing`;
    const other = `${stamp} still here`;
    const { key } = await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content: removed,
      createdAt: new Date(anchor.getTime() - 2 * MINUTE),
    });
    await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content: other,
      createdAt: new Date(anchor.getTime() - MINUTE),
    });
    await openThread(page, other);
    await openEdit(page, removed);

    // WHEN: the note being edited is removed with its trash button
    await noteRow(page, key).getByTestId('note-remove-button').click();
    await page.getByTestId('note-remove-confirm').click();
    await expect(page.getByTestId('note-remove-confirmation')).toHaveCount(0);
    await expect(noteRow(page, key)).toHaveCount(0);
    await expect(editField(page)).toHaveCount(0);

    // THEN: a hold on another own note offers Edit
    await pressAndHold(page, bubbleOf(page, other));
    await expect(editMenu(page)).toBeVisible();
  });

  test.describe('offline', () => {
    test('[P0] E18-REQ-12: a save offline says it needs a connection, keeps the field and sends nothing', async ({
      page,
      supabaseAdmin,
      cleanup,
    }) => {
      const content = `${stamp} offline`;
      const typed = `${stamp} typed offline`;
      const { id, key } = await seedOwnNoteAt(supabaseAdmin, cleanup, {
        content,
        createdAt: new Date(Date.now() - MINUTE),
      });
      const edits = countEdits(page);
      await openThread(page, content);
      await openEdit(page, content);
      await editField(page).fill(typed);

      await goOffline(page, true);
      await expect(page.getByTestId('network-status-label')).toHaveText('Offline');
      await saveEdit(page).click();

      await expect(noteRow(page, key).getByRole('alert')).toHaveText(EDIT_OFFLINE);
      await expect(editField(page)).toHaveValue(typed);
      expect(edits()).toBe(0);
      expect(await noteInStore(page, id)).toEqual({ content, edited_at: null });
      expect((await storedNote(supabaseAdmin, id)).content).toBe(content);
      await goOffline(page, false);
    });
  });
});
