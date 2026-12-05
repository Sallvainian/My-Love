/**
 * E2E: the partner sees an edit in their open thread (epic 18, story 2).
 *
 * Two sessions: `page` is the sender (this worker's user), who edits a note
 * through the real UI; `partnerPage` is the partner, in a second context
 * signed in as this worker's partner identity (`openPartnerNotes`), with Love
 * Notes open and its own `useRealtimeMessages` joined before anything is sent.
 *
 * 1. E18-REQ-15, at 390x844 in light and dark: once the server accepts the
 *    edit and the sender's `note_edited` broadcast is admitted (202), the
 *    partner's thread shows the new words and "· Edited" after the same sent
 *    time, at the same place among the bubbles, and starts no thread read; the
 *    caption stays one line inside the screen, on the left. A screenshot each.
 * 2. INV-4: the partner's bell lines (store) and `notifications` rows, the
 *    love-notes and bell read marks, and the vibration are unchanged by the
 *    edit, read after the edit shows; the sender sends no
 *    `notifications_changed` poke.
 * 3. E18-REQ-18: the partner removed the note first; after the sender's
 *    accepted edit it stays out of the partner's thread, live and after a
 *    reload.
 * 4. E18-REQ-20: the note sits on a page the partner has not loaded; after the
 *    sender's accepted edit the partner's store holds no such note and logs no
 *    error; scrolling the partner's thread to the top loads it with the new
 *    words and "Edited".
 *
 * Every wait and check names the page that acts. The partner's handling of an
 * edit it cannot apply is read from its own debug line (`logger.debug` prints
 * in the dev server), registered before the save, so an absence is checked
 * only after that positive signal.
 *
 * Clocks: the sender's page clock is installed at `clockAnchor()`, behind real
 * time, for the hold (`pressAndHold`); the edited note is stored a minute or
 * so before real time, so the server accepts the edit. The partner's page
 * runs on real time.
 *
 * Test data: notes of THIS worker's pair, deleted at teardown (a removal row
 * goes with its note). Nothing links, unlinks or resets an account.
 */
import { randomUUID } from 'node:crypto';
import type { ConsoleMessage, Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import {
  clockAnchor,
  resolveOwnPair,
  waitClearOfDailyTurns,
  waitClearOfReminderTicks,
} from '../../support/helpers/events';
import { letFramesPass } from '../../support/helpers/first-frames';
import { noteInStore, seedOwnNoteAt } from '../../support/helpers/love-notes-edit';
import { noteText, openingSettled } from '../../support/helpers/love-notes-first-frame';
import {
  exactNoteText,
  openPartnerNotes,
  senderEdits,
  type PartnerFixtures,
} from '../../support/helpers/love-notes-partner';
import {
  frames,
  seedThread,
  threadScroller,
  type Seed,
} from '../../support/helpers/love-notes-thread';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

const MINUTE = 60_000;
const PHONE = { width: 390, height: 844 };
/** Sub-pixel layout. */
const TOLERANCE = 0.5;
/** The partner's debug line for an edit of a note its thread does not show. */
const NOT_SHOWN_LOG = '[NotesSlice] A partner edit names a note the thread does not show:';

/** The caption of the note whose text is exactly `content`. */
const captionOf = (page: Page, content: string) =>
  page
    .getByTestId('love-note-message')
    .filter({ has: exactNoteText(page, content) })
    .getByTestId('love-note-caption');

/** The text of every note `page`'s thread shows, in order. */
const threadOrder = (page: Page) => page.getByTestId('love-note-text').allTextContents();

/** Open the sender's Love Notes and wait until the note carrying `content` shows. */
async function senderOpens(page: Page, content: string) {
  await page.goto('/notes');
  await openingSettled(page, content);
}

/** Wait on `page` for its debug line saying it did not apply an edit of `noteId`. */
function editNotShown(page: Page, noteId: string): Promise<ConsoleMessage> {
  return page.waitForEvent('console', {
    predicate: (message) => message.text() === `${NOT_SHOWN_LOG} ${noteId}`,
    timeout: 30_000,
  });
}

/**
 * Collect `page`'s console errors and warnings from now on. Chromium reports
 * the thread's `ResizeObserver loop completed with undelivered notifications`
 * (Virtuoso's `skipAnimationFrameInResizeObserver`, see story 18.1's plan),
 * which no app code logs, so it is left out.
 */
function collectConsoleProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() !== 'error' && message.type() !== 'warning') return;
    if (/ResizeObserver loop/.test(message.text())) return;
    problems.push(`${message.type()}: ${message.text()}`);
  });
  return problems;
}

test.describe("The partner's thread shows an edit", () => {
  // Two sessions, each opening Love Notes, and the sender's hold and save
  test.describe.configure({ timeout: 120_000 });

  let stamp: string;

  test.beforeEach(async ({ page }) => {
    await dismissWelcomeSplash(page);
    await page.clock.install({ time: clockAnchor() });
    stamp = `E2E-PARTNER-EDIT-${randomUUID().slice(0, 8)}`;
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`[P0] E18-REQ-15: the open thread shows the new words and "Edited" live, after the same time and in the same place, on one line at 390x844 (${colorScheme})`, async ({
      page,
      browser,
      baseURL,
      supabaseAdmin,
      authOptions,
      partnerUserIdentifier,
      partnerAuthToken,
      cleanup,
      interceptNetworkCall,
    }, testInfo) => {
      const fixtures: PartnerFixtures = {
        browser,
        baseURL,
        authOptions,
        partnerUserIdentifier,
        partnerAuthToken,
        cleanup,
      };
      const { partnerId } = await resolveOwnPair(supabaseAdmin);
      const before = `${stamp} from the partner before`;
      const sent = `${stamp} as sent`;
      const edited = `${stamp} as edited`;
      const newest = `${stamp} the newest`;
      await seedOwnNoteAt(supabaseAdmin, cleanup, {
        content: before,
        mine: false,
        createdAt: new Date(Date.now() - 3 * MINUTE),
      });
      const { id } = await seedOwnNoteAt(supabaseAdmin, cleanup, {
        content: sent,
        createdAt: new Date(Date.now() - 2 * MINUTE),
      });
      await seedOwnNoteAt(supabaseAdmin, cleanup, {
        content: newest,
        mine: false,
        createdAt: new Date(Date.now() - MINUTE),
      });

      // GIVEN: the partner's thread is open at 390x844 and joined, its reads settled
      const { partnerPage, threadReads } = await openPartnerNotes(fixtures, {
        context: { viewport: PHONE, colorScheme },
        prepare: (partner) => dismissWelcomeSplash(partner),
      });
      await openingSettled(partnerPage, sent);
      await expect(captionOf(partnerPage, sent)).not.toContainText('Edited');
      const captionBefore = (await captionOf(partnerPage, sent).textContent()) ?? '';
      expect(captionBefore, 'premise: the caption names the sender and the time').toMatch(/ · /);
      const orderBefore = await threadOrder(partnerPage);
      expect(
        orderBefore.filter((text) => [before, sent, newest].includes(text)),
        'premise: the three notes show in order'
      ).toEqual([before, sent, newest]);

      // AND: the sender's thread is open
      await senderOpens(page, sent);
      await threadReads.allSettled();
      const partnerReadsBeforeSave = threadReads.started();

      // WHEN: the sender saves an edit
      await senderEdits(page, interceptNetworkCall, sent, edited, { broadcastTo: partnerId });

      // THEN: the partner's thread shows the new words and "Edited", after the same time
      await expect(noteText(partnerPage, edited)).toBeVisible();
      await expect(captionOf(partnerPage, edited)).toHaveText(`${captionBefore} · Edited`);
      await expect(exactNoteText(partnerPage, sent)).toHaveCount(0);
      // AND: in the same place among the bubbles
      expect(await threadOrder(partnerPage)).toEqual(
        orderBefore.map((text) => (text === sent ? edited : text))
      );
      // AND: the partner's store holds the edit, from the broadcast, not a read
      const inStore = await noteInStore(partnerPage, id);
      expect(inStore?.content).toBe(edited);
      expect(inStore?.edited_at, 'the partner holds an edited time').not.toBeNull();
      expect(threadReads.started(), 'no thread read delivered the edit instead').toBe(
        partnerReadsBeforeSave
      );

      // AND: the caption stays one line, inside the screen, on the partner's (left) side
      const caption = captionOf(partnerPage, edited);
      const captionBox = (await caption.boundingBox())!;
      const lineBox = (await caption.locator('xpath=..').boundingBox())!;
      expect(captionBox.height, 'the caption is one 16px line').toBeLessThanOrEqual(16 + TOLERANCE);
      expect(lineBox.height, 'the caption line keeps its 16px height').toBeLessThanOrEqual(
        16 + TOLERANCE
      );
      expect(captionBox.x).toBeGreaterThanOrEqual(0);
      expect(captionBox.x + captionBox.width).toBeLessThanOrEqual(PHONE.width);
      expect(captionBox.x, "the partner's caption sits on the left").toBeLessThan(PHONE.width / 2);
      const trash = caption
        .locator('xpath=..')
        .getByTestId('note-remove-button');
      if ((await trash.count()) > 0) {
        const trashBox = (await trash.boundingBox())!;
        expect(trashBox.x + trashBox.width).toBeLessThanOrEqual(PHONE.width);
        // The partner's note: the remove button sits after the caption, apart from it
        expect(trashBox.x, 'the remove button clears the caption').toBeGreaterThanOrEqual(
          captionBox.x + captionBox.width - TOLERANCE
        );
      }
      await partnerPage.screenshot({
        path: testInfo.outputPath(`partner-edited-caption-${colorScheme}.png`),
      });
    });
  }

  test("[P0] INV-4: an edit changes none of the partner's bell lines or unread marks, and does not vibrate", async ({
    page,
    browser,
    baseURL,
    supabaseAdmin,
    authOptions,
    partnerUserIdentifier,
    partnerAuthToken,
    cleanup,
    interceptNetworkCall,
  }, testInfo) => {
    // The bell's lines turn at midnight and a reminder can add one at 20:00
    await waitClearOfDailyTurns(testInfo);
    await waitClearOfReminderTicks(testInfo);
    const fixtures: PartnerFixtures = {
      browser,
      baseURL,
      authOptions,
      partnerUserIdentifier,
      partnerAuthToken,
      cleanup,
    };
    const { partnerId } = await resolveOwnPair(supabaseAdmin);
    const sent = `${stamp} as sent`;
    const edited = `${stamp} as edited`;
    // Stored through the service client: the trigger adds the partner's bell item
    const { id } = await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content: sent,
      createdAt: new Date(Date.now() - MINUTE),
    });
    const partnerItems = async () => {
      const { data, error } = await supabaseAdmin
        .from('notifications')
        .select('*')
        .eq('user_id', partnerId)
        .order('id');
      expect(error).toBeNull();
      return data ?? [];
    };
    expect(
      (await partnerItems()).some((item) => item.love_note_id === id),
      "premise: the note put an item in the partner's bell"
    ).toBe(true);

    // GIVEN: the partner's thread is open, its vibrations and read marks counted
    const marks = { loveNotes: 0, bell: 0 };
    const { partnerPage } = await openPartnerNotes(fixtures, {
      prepare: async (partner) => {
        await dismissWelcomeSplash(partner);
        await partner.addInitScript(() => {
          const counted = window as unknown as { __vibrations: number };
          counted.__vibrations = 0;
          Object.defineProperty(navigator, 'vibrate', {
            configurable: true,
            value: () => {
              counted.__vibrations += 1;
              return true;
            },
          });
        });
        // playwright-utils deviation: counts every mark over the test; interceptNetworkCall latches onto the first matching request only.
        partner.on('requestfinished', (request) => {
          const path = new URL(request.url()).pathname;
          if (path === '/rest/v1/rpc/mark_love_notes_read') marks.loveNotes += 1;
          if (path === '/rest/v1/rpc/mark_notifications_read') marks.bell += 1;
        });
      },
    });
    await openingSettled(partnerPage, sent);
    // The visit's own marks (the love notes and the bell's love-note lines) have landed
    await expect
      .poll(() => marks.loveNotes, { message: 'the visit marked the notes read' })
      .toBeGreaterThan(0);
    await expect
      .poll(() => marks.bell, { message: "the visit marked the bell's lines read" })
      .toBeGreaterThan(0);
    const bellLines = () =>
      partnerPage.evaluate(() => {
        const state = window.__APP_STORE__?.getState();
        return state?.bellLinesLoaded ? state.bellLines : null;
      });
    await expect.poll(bellLines, { message: "the partner's bell lines are loaded" }).not.toBeNull();
    // Settled: the visit's marks are read back the same twice in a row
    let linesBefore = await bellLines();
    await expect
      .poll(async () => {
        const now = await bellLines();
        const same = JSON.stringify(now) === JSON.stringify(linesBefore);
        linesBefore = now;
        return same;
      })
      .toBe(true);
    const itemsBefore = await partnerItems();
    const marksBefore = { ...marks };

    // AND: the sender's thread is open, its pokes to the partner counted
    let pokes = 0;
    // playwright-utils deviation: counts every poke over the test; interceptNetworkCall latches onto the first matching request only.
    const pokeTopic = encodeURIComponent(`mood-updates:${partnerId}`);
    const pokePath = `${pokeTopic}/events/notifications_changed`;
    page.on('request', (request) => {
      if (request.url().includes(pokePath)) pokes += 1;
    });
    await senderOpens(page, sent);

    // WHEN: the sender saves an edit, and the partner's thread shows it
    await senderEdits(page, interceptNetworkCall, sent, edited, { broadcastTo: partnerId });
    await expect(noteText(partnerPage, edited)).toBeVisible();
    await expect(captionOf(partnerPage, edited)).toHaveText(/ · Edited$/);
    await expect.poll(async () => (await noteInStore(partnerPage, id))?.content).toBe(edited);
    await letFramesPass(partnerPage, 30);

    // THEN: the partner's bell lines and items are as they were
    expect(await bellLines(), "the partner's bell lines").toEqual(linesBefore);
    expect(await partnerItems(), "the partner's notifications rows").toEqual(itemsBefore);
    // AND: no read mark was sent, and nothing vibrated
    expect(marks, 'no love-notes or bell read mark after the edit').toEqual(marksBefore);
    expect(
      await partnerPage.evaluate(
        () => (window as unknown as { __vibrations: number }).__vibrations
      ),
      'no vibration on the partner'
    ).toBe(0);
    // AND: the sender poked no bell
    expect(pokes, 'no notifications_changed poke from the sender').toBe(0);
  });

  test('[P1] E18-REQ-18: a note the partner removed stays out of their thread after an edit, live and after a reload', async ({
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
    const fixtures: PartnerFixtures = {
      browser,
      baseURL,
      authOptions,
      partnerUserIdentifier,
      partnerAuthToken,
      cleanup,
    };
    const { partnerId } = await resolveOwnPair(supabaseAdmin);
    const sent = `${stamp} removed by the partner`;
    const edited = `${stamp} edited after the removal`;
    const stays = `${stamp} stays`;
    const { id } = await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content: sent,
      createdAt: new Date(Date.now() - 2 * MINUTE),
    });
    await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content: stays,
      mine: false,
      createdAt: new Date(Date.now() - MINUTE),
    });

    // GIVEN: the partner removed the note from their history
    const { partnerPage } = await openPartnerNotes(fixtures, {
      prepare: (partner) => dismissWelcomeSplash(partner),
    });
    await openingSettled(partnerPage, sent);
    const removed = partnerPage.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/rest/v1/love_note_removals' &&
        response.request().method() === 'POST'
    );
    await partnerPage
      .getByTestId('love-note-message')
      .filter({ hasText: sent })
      .getByTestId('note-remove-button')
      .click();
    await partnerPage.getByTestId('note-remove-confirm').click();
    expect((await removed).ok(), "premise: the partner's removal is stored").toBe(true);
    await expect(noteText(partnerPage, sent)).toHaveCount(0);

    // WHEN: the sender edits it
    await senderOpens(page, sent);
    const ignored = editNotShown(partnerPage, id);
    await senderEdits(page, interceptNetworkCall, sent, edited, { broadcastTo: partnerId });

    // THEN: the partner's device ignored the edit, and the note stays out
    await ignored;
    expect(await noteInStore(partnerPage, id), 'the note stays out of the store').toBeNull();
    await expect(noteText(partnerPage, edited)).toHaveCount(0);
    await expect(noteText(partnerPage, sent)).toHaveCount(0);

    // AND: after a reload
    await partnerPage.reload();
    await openingSettled(partnerPage, stays);
    expect(await noteInStore(partnerPage, id)).toBeNull();
    await expect(noteText(partnerPage, edited)).toHaveCount(0);
    await expect(noteText(partnerPage, sent)).toHaveCount(0);
  });

  test('[P1] E18-REQ-20: an edit of a note on a page the partner has not loaded changes nothing and logs no error; the page brings it edited', async ({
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
    const fixtures: PartnerFixtures = {
      browser,
      baseURL,
      authOptions,
      partnerUserIdentifier,
      partnerAuthToken,
      cleanup,
    };
    const { partnerId } = await resolveOwnPair(supabaseAdmin);
    const sent = `${stamp} on an older page`;
    const edited = `${stamp} edited from an older page`;
    const { id } = await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content: sent,
      createdAt: new Date(Date.now() - 5 * MINUTE),
    });
    // A whole page (50) of newer notes: the note is on the page before it
    const seeds: Seed[] = Array.from({ length: 50 }, (_, index) => ({
      content: `${stamp} newer ${index}`,
      mine: index % 2 === 1,
    }));
    await seedThread(supabaseAdmin, cleanup, seeds);
    const newest = seeds[49].content;

    // GIVEN: the partner's thread shows the newest page, without the note
    const { partnerPage } = await openPartnerNotes(fixtures, {
      prepare: (partner) => dismissWelcomeSplash(partner),
    });
    await openingSettled(partnerPage, newest);
    expect(
      await noteInStore(partnerPage, id),
      'premise: the partner has not loaded the note'
    ).toBeNull();

    // AND: the sender loaded the older page and holds the note on screen
    await senderOpens(page, newest);
    await threadScroller(page).hover();
    for (let step = 0; step < 300 && !(await noteText(page, sent).isVisible()); step++) {
      await page.mouse.wheel(0, -400);
      await frames(page);
    }
    await noteText(page, sent).scrollIntoViewIfNeeded();
    await expect(noteText(page, sent)).toBeInViewport({ ratio: 1 });

    // WHEN: the sender edits it
    const problems = collectConsoleProblems(partnerPage);
    const ignored = editNotShown(partnerPage, id);
    await senderEdits(page, interceptNetworkCall, sent, edited, { broadcastTo: partnerId });

    // THEN: the partner's device ignored it: no such note, nothing changed, no error
    await ignored;
    await letFramesPass(partnerPage, 10);
    expect(
      await noteInStore(partnerPage, id),
      'the partner still has not loaded the note'
    ).toBeNull();
    expect(problems, 'the partner logged no error or warning').toEqual([]);

    // WHEN: the partner scrolls to the top, which loads the older page
    await threadScroller(partnerPage).hover();
    for (let step = 0; step < 300 && !(await noteText(partnerPage, edited).isVisible()); step++) {
      await partnerPage.mouse.wheel(0, -400);
      await frames(partnerPage);
    }

    // THEN: it shows the note with its new words and "Edited"
    await expect(noteText(partnerPage, edited)).toBeVisible();
    await expect(captionOf(partnerPage, edited)).toHaveText(/ · Edited$/);
    await expect(exactNoteText(partnerPage, sent)).toHaveCount(0);
    expect((await noteInStore(partnerPage, id))?.edited_at).not.toBeNull();
  });
});
