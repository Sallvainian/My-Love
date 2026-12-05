/**
 * E2E: after an accepted edit, Love Notes shows the edited words and "Edited"
 * on its first frame, online and offline (epic 18, story 1, E18-REQ-10).
 *
 * The sender edits a note, waits until the device's saved copy of the thread
 * (`love-notes`) holds the edit, then:
 *
 * 1. reloads online: from the first frame after start-up (the first with the
 *    dock) every frame is Love Notes with its notes settled
 *    (`expectNotesShownAtOnce`), and every frame that shows the note shows the
 *    edited words with "Edited" in its caption, never the words it was sent
 *    with;
 * 2. reloads with the thread's reads aborted, so the saved copy is the only
 *    source, with the same checks; then goes offline, and the edit stays.
 *    Dev mode has no service worker, so a reload cannot happen while the
 *    context is offline (see `love-notes-first-frame.spec.ts`).
 *
 * Test data: notes of THIS worker's pair (`resolveOwnPair`), deleted at
 * teardown. The page clock is installed at `clockAnchor()`, behind real time,
 * for the hold; the edited note is stored a minute before real time, so the
 * server accepts the edit.
 *
 * playwright-utils deviation: the aborted reads use `page.route`
 * (`abortReads`), which `interceptNetworkCall` cannot hold in place across a
 * reload.
 */
import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import { abortReads } from '../../support/helpers/abort-reads';
import { clockAnchor } from '../../support/helpers/events';
import {
  expectNotesShownAtOnce,
  firstCountedFrame,
  installFirstFrames,
  letFramesPass,
  startFramesOnNextLoad,
  stopRecording,
  type Recording,
} from '../../support/helpers/first-frames';
import { savedLocalCopy } from '../../support/helpers/local-copy';
import {
  editField,
  noteInStore,
  openEdit,
  saveEdit,
  seedOwnNoteAt,
} from '../../support/helpers/love-notes-edit';
import {
  noteText,
  openingSettled,
  partnerNameShown,
} from '../../support/helpers/love-notes-first-frame';
import { goOffline } from '../../support/helpers/offline';
import { LOVE_NOTE_EDIT, LOVE_NOTES_READ } from '../../support/helpers/reads';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

// Tracing corrupts when the context goes offline (see network-status.spec.ts).
test.use({ trace: 'off', video: 'off' });

const MINUTE = 60_000;

/**
 * Every counted frame (from the first with the dock) that shows the note
 * shows it edited: its text is `edited` and its caption ends "· Edited"; no
 * frame shows `sent`, the words before the edit; and the first counted frame
 * shows the note.
 */
function expectEditedOnEveryFrame(recording: Recording, sent: string, edited: string) {
  const first = firstCountedFrame(recording, true);
  const faults: string[] = [];
  recording.frames.slice(first).forEach((frame, index) => {
    for (const note of frame.notes) {
      if (note.text === sent) faults.push(`frame ${first + index}: the words before the edit`);
      if (note.text === edited && !note.caption.endsWith(' · Edited')) {
        faults.push(`frame ${first + index}: caption "${note.caption}" has no "Edited"`);
      }
    }
  });
  expect(faults, 'every frame shows the edited note as edited').toEqual([]);
  expect(
    recording.frames[first].notes.some((note) => note.drawn && note.text === edited),
    'the first frame after start-up shows the edited note'
  ).toBe(true);
}

/** The edit shows on screen: the words, and "Edited" in the caption. */
async function expectEditShown(page: Page, edited: string) {
  await expect(noteText(page, edited)).toBeVisible();
  await expect(
    page
      .getByTestId('love-note-message')
      .filter({ hasText: edited })
      .getByTestId('love-note-caption')
  ).toHaveText(/ · Edited$/);
}

test.describe('Love Notes after an edit', () => {
  test('[P0] E18-REQ-10: the edited words and "Edited" show on every frame of a reload, online and offline', async ({
    page,
    supabaseAdmin,
    cleanup,
    interceptNetworkCall,
  }) => {
    const stamp = `E2E-EDIT-FIRST-FRAME-${randomUUID().slice(0, 8)}`;
    const sent = `${stamp} as sent`;
    const edited = `${stamp} as edited`;
    await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content: `${stamp} from the partner`,
      mine: false,
      createdAt: new Date(Date.now() - 2 * MINUTE),
    });
    const { id } = await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content: sent,
      createdAt: new Date(Date.now() - MINUTE),
    });
    await dismissWelcomeSplash(page);
    await page.clock.install({ time: clockAnchor() });
    await installFirstFrames(page);

    // GIVEN: the note is edited, and the saved copy holds the edit
    await page.goto('/notes');
    await openingSettled(page, sent);
    await openEdit(page, sent);
    await editField(page).fill(edited);
    const saved = interceptNetworkCall({ method: 'POST', url: LOVE_NOTE_EDIT });
    await saveEdit(page).click();
    expect((await saved).status).toBe(200);
    await expect.poll(async () => (await noteInStore(page, id))?.content).toBe(edited);
    await expect
      .poll(async () => {
        const copy =
          (await savedLocalCopy<{ id: string; content: string; edited_at?: string | null }[]>(
            page,
            'love-notes'
          )) ?? [];
        const note = copy.find((entry) => entry.id === id);
        return note ? { content: note.content, edited: !!note.edited_at } : null;
      })
      .toEqual({ content: edited, edited: true });

    // WHEN: the page reloads online
    await startFramesOnNextLoad(page);
    await page.reload();
    await openingSettled(page, edited);

    // THEN: every frame shows the note edited
    const online = await stopRecording(page);
    const partnerName = await partnerNameShown(page);
    expectNotesShownAtOnce(online, { reload: true, shows: edited, partnerName });
    expectEditedOnEveryFrame(online, sent, edited);
    await expectEditShown(page, edited);

    // WHEN: it reloads with the thread's reads aborted: the saved copy alone
    const reads = await abortReads(page, LOVE_NOTES_READ);
    await startFramesOnNextLoad(page);
    await page.reload();
    await expect(noteText(page, edited)).toBeVisible();
    await expect.poll(reads.count, 'premise: the thread read was aborted').toBeGreaterThan(0);
    await expect
      .poll(() => page.evaluate(() => window.__APP_STORE__?.getState().notesIsLoading))
      .toBe(false);
    await letFramesPass(page, 30);

    // THEN: every frame shows the note edited, from the saved copy
    const fromCopy = await stopRecording(page);
    expectNotesShownAtOnce(fromCopy, { reload: true, shows: edited, partnerName });
    expectEditedOnEveryFrame(fromCopy, sent, edited);

    // AND: offline, the edit stays
    await goOffline(page, true);
    await expect(page.getByTestId('network-status-label')).toHaveText('Offline');
    await expectEditShown(page, edited);
    await expect(noteText(page, sent)).toHaveCount(0);
    await goOffline(page, false);
  });
});
