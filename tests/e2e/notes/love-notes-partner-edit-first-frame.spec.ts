/**
 * E2E: the partner's device keeps an edit: on its next open after missing it,
 * and on every frame of a reload offline after showing it (epic 18, story 2).
 *
 * Two sessions: `page` is the sender, who edits a note through the real UI;
 * the partner is a second context signed in as this worker's partner identity
 * (`openPartnerContext`).
 *
 * 1. E18-REQ-16: the partner opened Love Notes (its saved copy holds the words
 *    as sent), then closed the app (its page closed; the context, and the
 *    device's storage with it, stays). The sender edits. The partner opens
 *    Love Notes again with the thread's reads held: the copy's old words show
 *    meanwhile (allowed); once the reads answer, the new words and "Edited",
 *    and the copy holds them.
 * 2. E18-REQ-17: the partner's open thread shows the edit live and its copy
 *    holds it; the partner reloads with the thread's reads aborted, so the
 *    copy is the only source: every frame from start-up's end shows the edited
 *    words with "Edited" and never the old words (`first-frames.ts`); then
 *    offline the edit stays. Dev mode has no service worker, so a reload
 *    cannot happen while the context is offline (see
 *    `love-notes-edit-first-frame.spec.ts`).
 *
 * Clocks: the sender's page clock is installed at `clockAnchor()`, behind real
 * time, for the hold; the edited note is stored a minute before real time, so
 * the server accepts the edit. Test data: notes of THIS worker's pair, deleted
 * at teardown.
 *
 * playwright-utils deviation: the held and aborted reads use `page.route`
 * (`holdReads`, `abortReads`), which `interceptNetworkCall` cannot hold in
 * place across a navigation.
 */
import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import { abortReads, holdReads, readsPast } from '../../support/helpers/abort-reads';
import { clockAnchor } from '../../support/helpers/events';
import {
  expectNotesShownAtOnce,
  installFirstFrames,
  letFramesPass,
  startFramesOnNextLoad,
  stopRecording,
} from '../../support/helpers/first-frames';
import { savedLocalCopy } from '../../support/helpers/local-copy';
import {
  expectEditedOnEveryFrame,
  expectEditShown,
  noteInStore,
  seedOwnNoteAt,
} from '../../support/helpers/love-notes-edit';
import {
  noteText,
  openingSettled,
  partnerNameShown,
} from '../../support/helpers/love-notes-first-frame';
import {
  countThreadReads,
  exactNoteText,
  openNotesUntilSubscribed,
  openPartnerContext,
  openPartnerNotes,
  senderEdits,
  type PartnerFixtures,
} from '../../support/helpers/love-notes-partner';
import { goOffline } from '../../support/helpers/offline';
import { LOVE_NOTES_READ } from '../../support/helpers/reads';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

// Tracing corrupts when the context goes offline (see network-status.spec.ts).
test.use({ trace: 'off', video: 'off' });

const MINUTE = 60_000;

/** The note `id` in `page`'s saved copy of the thread: its words, and whether it is edited. */
async function savedNote(page: Page, id: string) {
  const copy =
    (await savedLocalCopy<{ id: string; content: string; edited_at?: string | null }[]>(
      page,
      'love-notes'
    )) ?? [];
  const note = copy.find((entry) => entry.id === id);
  return note ? { content: note.content, edited: !!note.edited_at } : null;
}

test.describe("The partner's device keeps an edit", () => {
  test.describe.configure({ timeout: 120_000 });

  let stamp: string;
  let sent: string;
  let edited: string;
  let id: string;

  test.beforeEach(async ({ page, supabaseAdmin, cleanup }) => {
    await dismissWelcomeSplash(page);
    await page.clock.install({ time: clockAnchor() });
    stamp = `E2E-PARTNER-EDIT-FRAME-${randomUUID().slice(0, 8)}`;
    sent = `${stamp} as sent`;
    edited = `${stamp} as edited`;
    await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content: `${stamp} from the partner`,
      mine: false,
      createdAt: new Date(Date.now() - 2 * MINUTE),
    });
    ({ id } = await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content: sent,
      createdAt: new Date(Date.now() - MINUTE),
    }));
  });

  test('[P0] E18-REQ-16: after an edit the closed app missed, Love Notes shows the new words and "Edited" once the read answers', async ({
    page,
    browser,
    baseURL,
    authOptions,
    partnerUserIdentifier,
    partnerAuthToken,
    cleanup,
    interceptNetworkCall,
  }) => {
    const fixtures: PartnerFixtures = {
      browser,
      baseURL,
      authOptions,
      partnerUserIdentifier,
      partnerAuthToken,
      cleanup,
    };
    // GIVEN: the partner opened Love Notes, and its saved copy holds the words as sent
    const { partnerContext, partnerPage: first } = await openPartnerContext(fixtures);
    await dismissWelcomeSplash(first);
    expect(await openNotesUntilSubscribed(first)).toBe(200);
    await openingSettled(first, sent);
    await expect
      .poll(() => savedNote(first, id), { message: "the partner's copy holds the words as sent" })
      .toEqual({ content: sent, edited: false });

    // AND: the partner's app is closed
    await first.close();

    // WHEN: the sender edits the note
    await page.goto('/notes');
    await openingSettled(page, sent);
    await senderEdits(page, interceptNetworkCall, sent, edited);

    // AND: the partner opens Love Notes again, its thread reads held
    const partnerPage = await partnerContext.newPage();
    await dismissWelcomeSplash(partnerPage);
    const threadReads = countThreadReads(partnerPage);
    const held = await holdReads(partnerPage, LOVE_NOTES_READ);
    await partnerPage.goto('/notes');

    // THEN: until the read answers, the copy's words (allowed)
    await readsPast(held, 0);
    await expect(exactNoteText(partnerPage, sent)).toBeVisible();
    await expect(noteText(partnerPage, edited)).toHaveCount(0);

    // WHEN: the reads answer
    held.release();
    await threadReads.allSettled();

    // THEN: the new words and "Edited", and the copy holds them
    await expectEditShown(partnerPage, edited);
    await expect(exactNoteText(partnerPage, sent)).toHaveCount(0);
    expect((await noteInStore(partnerPage, id))?.edited_at).not.toBeNull();
    await expect
      .poll(() => savedNote(partnerPage, id), { message: "the partner's copy holds the edit" })
      .toEqual({ content: edited, edited: true });
  });

  test('[P0] E18-REQ-17: after the partner saw an edit live, every frame of a reload from the copy shows it, and offline it stays', async ({
    page,
    browser,
    baseURL,
    authOptions,
    partnerUserIdentifier,
    partnerAuthToken,
    cleanup,
    interceptNetworkCall,
  }) => {
    // GIVEN: the partner's thread is open and joined, its frames recordable
    const { partnerPage } = await openPartnerNotes(
      { browser, baseURL, authOptions, partnerUserIdentifier, partnerAuthToken, cleanup },
      {
        prepare: async (partner) => {
          await dismissWelcomeSplash(partner);
          await installFirstFrames(partner);
        },
      }
    );
    await openingSettled(partnerPage, sent);

    // AND: the sender's edit shows there live, and the partner's copy holds it
    await page.goto('/notes');
    await openingSettled(page, sent);
    await senderEdits(page, interceptNetworkCall, sent, edited);
    await expectEditShown(partnerPage, edited);
    await expect
      .poll(() => savedNote(partnerPage, id), { message: "the partner's copy holds the edit" })
      .toEqual({ content: edited, edited: true });
    const partnerName = await partnerNameShown(partnerPage);

    // WHEN: the partner reloads with the thread's reads aborted: the saved copy alone
    const reads = await abortReads(partnerPage, LOVE_NOTES_READ);
    await startFramesOnNextLoad(partnerPage);
    await partnerPage.reload();
    await expect(noteText(partnerPage, edited)).toBeVisible();
    await expect.poll(reads.count, 'premise: the thread read was aborted').toBeGreaterThan(0);
    await expect
      .poll(() => partnerPage.evaluate(() => window.__APP_STORE__?.getState().notesIsLoading))
      .toBe(false);
    await letFramesPass(partnerPage, 30);

    // THEN: every frame from start-up's end shows the note edited, from the copy
    const fromCopy = await stopRecording(partnerPage);
    expectNotesShownAtOnce(fromCopy, { reload: true, shows: edited, partnerName });
    expectEditedOnEveryFrame(fromCopy, sent, edited);

    // AND: offline, the edit stays
    await goOffline(partnerPage, true);
    await expect(partnerPage.getByTestId('network-status-label')).toHaveText('Offline');
    await expectEditShown(partnerPage, edited);
    await expect(exactNoteText(partnerPage, sent)).toHaveCount(0);
    await goOffline(partnerPage, false);
  });
});
