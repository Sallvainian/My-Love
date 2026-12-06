/**
 * E2E: an edit that makes a note above the partner's view taller keeps the
 * note the partner was reading where it was (epic 18, story 2, E18-REQ-19).
 *
 * Two sessions: `page` is the sender, who edits one of their notes through the
 * real UI to a long text; `partnerPage` is the partner, scrolled up so that
 * the edited note is above the first note wholly in view:
 *
 * 1. mounted: the edited note straddles the top of the thread, half of it
 *    above the view, so the list measures it growing;
 * 2. not mounted: the edited note is a screen's worth above the view, where
 *    the list draws no row for it.
 *
 * Once the partner's store holds the new words (and, mounted, the note has
 * grown), the top of the note the partner was on is within 2px of where it
 * was. The thread has no height or scroll code of its own (epic 14, R4): what
 * keeps the reader still is TanStack Virtual's own size-change callback
 * (epic 19, story 1; case 1 was a known gap on the earlier list, DW-727).
 *
 * The scroll that places the partner is the test's own (`scrollBy` on the
 * thread's scroller), not the app's; the partner stops scrolling for 12 frames
 * before the measurement, so no compensation that runs only while the list is
 * scrolling can be what keeps the note still.
 *
 * Clocks: the sender's page clock is installed at `clockAnchor()`, behind real
 * time, for the hold; the notes are stored seconds before real time, so the
 * server accepts the edit. Test data: notes of THIS worker's pair, deleted at
 * teardown.
 */
import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import { clockAnchor } from '../../support/helpers/events';
import {
  editField,
  noteInStore,
  openEdit,
  saveEdit,
} from '../../support/helpers/love-notes-edit';
import { noteText, openingSettled } from '../../support/helpers/love-notes-first-frame';
import { openPartnerNotes } from '../../support/helpers/love-notes-partner';
import {
  firstNoteInView,
  frames,
  seedThread,
  threadScroller,
  TOLERANCE,
  type Seed,
} from '../../support/helpers/love-notes-thread';
import { LOVE_NOTE_EDIT } from '../../support/helpers/reads';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

/** Notes in the thread, and the index of the one the sender edits. */
const TOTAL = 40;
const EDITED = 20;

/**
 * Where the row of the note whose text is exactly `content` sits against the
 * top of `page`'s thread: its top and bottom less the scroller's top, or null
 * while the list draws no row for it.
 */
function rowAgainstTop(page: Page, content: string) {
  return threadScroller(page).evaluate((scroller, wanted) => {
    const top = scroller.getBoundingClientRect().top;
    const row = [...scroller.querySelectorAll<HTMLElement>('[data-item-index]')].find(
      (r) => r.querySelector('[data-testid="love-note-text"]')?.textContent === wanted
    );
    if (!row) return null;
    const box = row.getBoundingClientRect();
    return { top: box.top - top, bottom: box.bottom - top, height: box.height };
  }, content);
}

/** Scroll `page`'s thread by `delta` px, then let 12 frames pass. */
async function scrollThreadBy(page: Page, delta: number) {
  await threadScroller(page).evaluate((scroller, by) => scroller.scrollBy(0, by), delta);
  for (let frame = 0; frame < 12; frame++) await frames(page);
}

/**
 * Wheel `page`'s thread up until the note carrying `content` is drawn, then let
 * 12 frames pass. In WebKit the list holds its corrections until 150ms after
 * the last wheel event and then writes the scroll position it had taken in;
 * a scroll the test makes itself (`scrollThreadBy`) before that write can be
 * undone by it, so the frames let the wheel's hold end first.
 */
async function scrollUpUntilDrawn(page: Page, content: string) {
  await threadScroller(page).hover();
  for (let step = 0; step < 300 && (await rowAgainstTop(page, content)) === null; step++) {
    await page.mouse.wheel(0, -200);
    await frames(page);
  }
  expect(await rowAgainstTop(page, content), `premise: "${content}" is drawn`).not.toBeNull();
  for (let frame = 0; frame < 12; frame++) await frames(page);
}

/**
 * Wheel `page`'s thread up until the note carrying `content` is wholly in its
 * view: a drawn row can be one of the rows the list draws beyond the view.
 */
async function scrollUpUntilInView(page: Page, content: string) {
  const inView = async () => {
    const row = await rowAgainstTop(page, content);
    const height = await threadScroller(page).evaluate((el) => el.clientHeight);
    return row !== null && row.top >= 0 && row.bottom <= height;
  };
  await threadScroller(page).hover();
  for (let step = 0; step < 300 && !(await inView()); step++) {
    await page.mouse.wheel(0, -120);
    await frames(page);
  }
  expect(await inView(), `premise: "${content}" is wholly in view`).toBe(true);
}

test.describe("An edit above the partner's view keeps their place", () => {
  test.describe.configure({ timeout: 120_000 });

  for (const where of ['mounted', 'not mounted'] as const) {
    test(`[P1] E18-REQ-19: a note above the view grows with an edit and the note the partner was on stays (${where})`, async ({
      page,
      browser,
      baseURL,
      supabaseAdmin,
      authOptions,
      partnerUserIdentifier,
      partnerAuthToken,
      cleanup,
      interceptNetworkCall,
    }) => {
      await dismissWelcomeSplash(page);
      await page.clock.install({ time: clockAnchor() });
      const stamp = `E2E-PARTNER-EDIT-PLACE-${randomUUID().slice(0, 8)}`;
      const seeds: Seed[] = Array.from({ length: TOTAL }, (_, index) => ({
        content:
          index === EDITED ? `${stamp} the note to edit` : `${stamp} note ${index}`,
        // The edited note is the sender's; the rest alternate
        mine: index === EDITED || index % 2 === 1,
      }));
      await seedThread(supabaseAdmin, cleanup, seeds);
      const sent = seeds[EDITED].content;
      const newest = seeds[TOTAL - 1].content;
      const longer = 'every word of the new and much longer text '.repeat(20);
      const edited = `${stamp} edited: ${longer}`.trim();
      const { data: row } = await supabaseAdmin
        .from('love_notes')
        .select('id')
        .eq('content', sent)
        .single();
      const id = row!.id;

      // GIVEN: the partner's thread is open and joined
      const { partnerPage } = await openPartnerNotes(
        { browser, baseURL, authOptions, partnerUserIdentifier, partnerAuthToken, cleanup },
        { prepare: (partner) => dismissWelcomeSplash(partner) }
      );
      await openingSettled(partnerPage, newest);

      // AND: the sender holds the note on screen
      await page.goto('/notes');
      await openingSettled(page, newest);
      await scrollUpUntilInView(page, sent);
      await expect(noteText(page, sent)).toBeInViewport({ ratio: 1 });

      // AND: the partner scrolled up so that the note is above the first note wholly in view
      await scrollUpUntilDrawn(partnerPage, sent);
      const drawn = (await rowAgainstTop(partnerPage, sent))!;
      // Half the note above the view
      await scrollThreadBy(partnerPage, drawn.top + drawn.height / 2);
      if (where === 'not mounted') {
        // A screen's worth further on: the list draws no row for it
        const height = await threadScroller(partnerPage).evaluate((el) => el.clientHeight);
        await scrollThreadBy(partnerPage, height);
      }
      const placed = await rowAgainstTop(partnerPage, sent);
      if (where === 'mounted') {
        expect(placed, 'premise: the note is drawn').not.toBeNull();
        expect(placed!.top, 'premise: the note starts above the view').toBeLessThan(0);
        expect(placed!.bottom, 'premise: the note ends inside the view').toBeGreaterThan(0);
      } else {
        expect(placed, 'premise: the list draws no row for the note').toBeNull();
      }
      const { text: readerOn, row: reader } = await firstNoteInView(partnerPage, stamp);
      expect(readerOn, 'premise: the partner is on another note').not.toBe(sent);
      const before = (await reader.boundingBox())!.y;

      // WHEN: the sender's edit makes the note much taller
      await openEdit(page, sent);
      await editField(page).fill(edited);
      const saved = interceptNetworkCall({ method: 'POST', url: LOVE_NOTE_EDIT });
      await saveEdit(page).click();
      expect((await saved).status).toBe(200);

      // THEN: the partner's store holds the new words
      await expect.poll(async () => (await noteInStore(partnerPage, id))?.content).toBe(edited);
      if (where === 'mounted') {
        // AND: the drawn note grew
        await expect
          .poll(async () => (await rowAgainstTop(partnerPage, edited))?.height ?? 0)
          .toBeGreaterThan(placed!.height + 40);
      }
      for (let frame = 0; frame < 12; frame++) await frames(partnerPage);

      // AND: the note the partner was on has not moved, and does not move further
      const after = (await reader.boundingBox())!.y;
      expect(Math.abs(after - before), `the shift of "${readerOn}", in px`).toBeLessThanOrEqual(
        TOLERANCE
      );
      for (let frame = 0; frame < 12; frame++) await frames(partnerPage);
      expect(Math.abs((await reader.boundingBox())!.y - before)).toBeLessThanOrEqual(TOLERANCE);
    });
  }
});
