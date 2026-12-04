/**
 * E2E: Back from a reply's question box returns the Love Notes thread to the
 * tapped reply (epic love-notes-thread-on-virtuoso, ticket 2).
 *
 * Tapping a reply's question box opens Daily (today's day) or Past questions
 * (an earlier day). Love Notes unmounts there, and on Back its mount fetch keeps
 * only the newest 50 notes. The place is kept as Virtuoso's own snapshot
 * (`getState`) and handed back as `restoreStateFrom`; these specs measure that
 * in a browser, since jsdom measures nothing.
 *
 * The fixture of tests a to g: today and two earlier days seeded with both picks
 * (cleared before and after) and a thread of 80 notes, so the newest page (50) is
 * notes 30-79 and notes 0-29 are one older page. Replies naming a day sit at:
 *   - 60 (today) and 55 (earlier day): on the newest page, far from its top;
 *   - 31 (today) and 33 (earlier day): near the newest page's top (within the 10-row ask range);
 *   - 27 (earlier day): on the older page.
 *
 * a. today's reply, scrolled off the bottom: box -> Daily -> Back.
 * b. an earlier day's reply: box -> Past questions -> Back.
 * c. a reply on the older page, after the older page loaded: box -> Back.
 * d. #1405: Back puts a reply within 10 rows of the loaded top; the older page
 *    asked for once the refresh settles lands above it and the reply stays.
 * e. a partner note arrived while away: reply in place, New message button shows;
 *    that note plays its entrance and the notes around the reply do not (bug 9).
 * f. the dock's Love Notes opens at the newest note, the place dropped.
 * g. epic 15 story 1: the box is tapped while the older page is loading, and the
 *    page finishes before Back or as Back opens (from Daily and from Past
 *    questions): the reply is where it was, and the older page is asked for
 *    again and lands above it.
 * h. DW-617, on a short thread of its own whose reply is the note before the
 *    newest: Back from Daily returns the thread to its newest note, and a note
 *    sent then is followed to the field, with no New message button on any
 *    frame of the send: the restored list took Virtuoso's report that it is at
 *    the bottom before the note came, not after.
 *
 * Sign-out is proven at store level (`signOutClearsAccountState.test.ts`):
 * pooled accounts cannot sign out in Playwright.
 *
 * playwright-utils deviation: the held and aborted reads use `page.route`, as
 * `love-notes-place-keeping.spec.ts` does; `interceptNetworkCall` cannot hold or
 * abort a read the test later lets through.
 */
import { randomUUID } from 'node:crypto';
import type { Page, TestInfo } from '@playwright/test';
import { test as base, expect } from '../../support/merged-fixtures';
import type { TypedSupabaseClient } from '../../support/factories';
import {
  clearPairDays,
  readPairDayIdsByDate,
  readPairDayWriter,
  seedPairDays,
} from '../../support/factories/daily-question';
import { resolveWorkerPairIds } from '../../support/factories/events';
import type { Cleanup } from '../../support/fixtures/cleanup';
import { isoDateDaysFromNow, resolveOwnPair, waitClearOfDailyTurns } from '../../support/helpers/events';
import {
  frameFaultsFrom,
  installFirstFrames,
  letFramesPass,
  otherNotesMoving,
  playedEntrance,
  startFrames,
  stopFrames,
  stopRecording,
} from '../../support/helpers/first-frames';
import {
  boxOn,
  composerInput,
  deleteOwnPairNotes,
  noteBubble,
  tapBox,
} from '../../support/helpers/love-notes';
import {
  DUO,
  expectBubbleAtField,
  expectNear,
  frames,
  layout,
  notesInStore,
  openAt,
  seedThread,
  threadScroller,
  type Seed,
} from '../../support/helpers/love-notes-thread';
import { navigateTo } from '../../support/helpers/navigation';
import { isOlderNotesRead, LOVE_NOTE_SEND, LOVE_NOTES_READ } from '../../support/helpers/reads';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

const TOTAL = 80;
const NEWEST_PAGE_FIRST = 30;
const TODAY_REPLY = 60;
const EARLIER_REPLY = 55;
const NEAR_TOP_REPLY = 31;
const NEAR_TOP_EARLIER_REPLY = 33;
const OLDER_REPLY = 27;

/** The "New message" button a list scrolled up shows when a note arrives. */
const NEW_MESSAGE_BUTTON = 'new-message-indicator';

interface Fixture {
  stamp: string;
  newest: string;
  today: string;
  earlier: string;
  nearTop: string;
  nearTopEarlier: string;
  older: string;
  /** Today's day is the user's to write tomorrow's question from: Daily opens the write sheet. */
  isTodayWriter: boolean;
}

/**
 * Seed this worker's pair's days `daysAgo` (0 is today) with both picks, cleared
 * before and after, and give the pair, the moment the dates were read at and
 * each seeded day's id.
 */
async function seedDays(
  supabaseAdmin: TypedSupabaseClient,
  cleanup: Cleanup,
  testInfo: TestInfo,
  daysAgo: number[]
) {
  await waitClearOfDailyTurns(testInfo);
  const pair = await resolveWorkerPairIds(supabaseAdmin);
  await clearPairDays(supabaseAdmin, pair);
  cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
  await seedPairDays(
    supabaseAdmin,
    pair,
    daysAgo.map((ago) => ({ daysAgo: ago, picks: 'both' as const }))
  );
  const now = new Date();
  const ids = await readPairDayIdsByDate(supabaseAdmin, pair);
  const dayId = (ago: number): string => {
    const id = ids[isoDateDaysFromNow(-ago, now)];
    expect(id, `premise: day ${ago} is seeded`).toBeTruthy();
    return id;
  };
  return { pair, now, dayId };
}

const test = base.extend<{ fixture: Fixture }>({
  fixture: async ({ page, supabaseAdmin, cleanup }, use, testInfo) => {
    const { pair, now, dayId } = await seedDays(supabaseAdmin, cleanup, testInfo, [0, 3, 4]);

    const stamp = randomUUID().slice(0, 8);
    const replies = new Map<number, { name: string; dayId: string }>([
      [TODAY_REPLY, { name: 'reply-today', dayId: dayId(0) }],
      [EARLIER_REPLY, { name: 'reply-earlier', dayId: dayId(3) }],
      [NEAR_TOP_REPLY, { name: 'reply-near-top', dayId: dayId(0) }],
      [NEAR_TOP_EARLIER_REPLY, { name: 'earlier-reply-near-top', dayId: dayId(3) }],
      [OLDER_REPLY, { name: 'reply-older', dayId: dayId(4) }],
    ]);
    const seeds: Seed[] = Array.from({ length: TOTAL }, (_, index) => {
      const reply = replies.get(index);
      return {
        content: reply ? `${stamp} ${reply.name}` : `${stamp} note ${index}`,
        mine: index % 2 === 0,
        ...(reply && { dayId: reply.dayId }),
      };
    });
    await seedThread(supabaseAdmin, cleanup, seeds);
    await dismissWelcomeSplash(page);
    await use({
      stamp,
      newest: seeds[TOTAL - 1].content,
      today: `${stamp} reply-today`,
      earlier: `${stamp} reply-earlier`,
      nearTop: `${stamp} reply-near-top`,
      nearTopEarlier: `${stamp} earlier-reply-near-top`,
      older: `${stamp} reply-older`,
      isTodayWriter:
        (await readPairDayWriter(supabaseAdmin, pair, isoDateDaysFromNow(0, now))) === pair.userId,
    });
  },
});

/** The bubble of the note reading `content` ends 40 px above the text field, once rows settle. */
async function expectAtField(page: Page, content: string) {
  await expect(async () => {
    const { notes, fieldTop } = await layout(page, [content]);
    expectBubbleAtField(notes[0], fieldTop);
  }).toPass();
}

/** Open Love Notes at the Duo's size and wait until the thread has settled at its newest note. */
async function openThread(page: Page, newest: string) {
  await openAt(page, DUO.unfolded, newest);
  await expectAtField(page, newest);
}

/** The top of the note's row, which Virtuoso places (the bubble inside it rises on mount). */
async function topOf(page: Page, content: string): Promise<number> {
  return (await noteBubble(page, content).boundingBox())!.y;
}

/** The box on `content` is wholly inside the thread's scroller. */
function boxWhollyInView(page: Page, content: string): Promise<boolean> {
  return threadScroller(page).evaluate((scroller, text) => {
    const area = scroller.getBoundingClientRect();
    const message = [
      ...scroller.querySelectorAll<HTMLElement>('[data-testid="love-note-message"]'),
    ].find((el) => el.textContent?.includes(text));
    const box = message?.querySelector('[data-testid="note-reply-box"]')?.getBoundingClientRect();
    return !!box && box.top >= area.top && box.bottom <= area.bottom;
  }, content);
}

/** The newest note is in the thread's view. */
function newestShown(page: Page, newest: string): Promise<boolean> {
  return threadScroller(page).evaluate((scroller, text) => {
    const area = scroller.getBoundingClientRect();
    return [...scroller.querySelectorAll<HTMLElement>('[data-testid="love-note-text"]')].some(
      (el) => {
        const rect = el.getBoundingClientRect();
        return el.textContent?.includes(text) && rect.bottom > area.top && rect.top < area.bottom;
      }
    );
  }, newest);
}

/**
 * The box on `content` is wholly in view once its row has finished rising: a
 * row first shown by the scroll plays its 10 px entrance, so a box just inside
 * the top edge can rise out of view after an earlier reading.
 */
async function boxSettledInView(page: Page, content: string): Promise<boolean> {
  const row = noteBubble(page, content);
  if (await row.count()) await expect(row).toHaveCSS('transform', 'none');
  return boxWhollyInView(page, content);
}

/** The reader scrolls by the wheel, up or down, until the box on `content` is wholly in view. */
async function scrollToBox(page: Page, content: string, direction: 'up' | 'down' = 'up') {
  await threadScroller(page).hover();
  for (let step = 0; step < 200 && !(await boxSettledInView(page, content)); step++) {
    await page.mouse.wheel(0, direction === 'up' ? -120 : 120);
    await frames(page);
  }
  expect(await boxSettledInView(page, content), 'premise: the box is in view').toBe(true);
  // Let the rows the scroll brought settle
  for (let frame = 0; frame < 12; frame++) await frames(page);
}

/**
 * The reader scrolls to the top, and if that did not make the list ask for the
 * older page, down a little and up again, until `asked` is true.
 */
async function scrollToTopUntil(page: Page, asked: () => boolean | Promise<boolean>) {
  await threadScroller(page).hover();
  await expect(async () => {
    // Away from the top first, so that each trip up is a scroll the list reports
    await page.mouse.wheel(0, 200);
    await frames(page);
    await page.mouse.wheel(0, -100_000);
    await frames(page);
    expect(await asked(), 'the list asked for the older page').toBe(true);
  }).toPass({ intervals: [100, 250, 500, 1000] });
}

/** The reader's note is where it was, and stays there. */
async function expectStillAt(page: Page, content: string, before: number) {
  await expect(async () => expectNear(await topOf(page, content), before)).toPass();
  for (let frame = 0; frame < 12; frame++) await frames(page);
  expectNear(await topOf(page, content), before);
}

/** Back, and Love Notes shows with the note's box. */
async function goBackToNotes(page: Page, content: string) {
  await page.goBack();
  await expect(page).toHaveURL(/\/notes$/);
  await expect(page.getByTestId('love-notes-view')).toBeVisible();
  await expect(boxOn(page, content)).toBeVisible();
}

test.describe('Back from a reply question returns the thread to the tapped reply', () => {
  test.describe.configure({ timeout: 120_000 });

  test("[P0] Back from Daily: today's reply is where it was, not the newest notes", async ({
    page,
    fixture,
  }) => {
    await openThread(page, fixture.newest);
    await scrollToBox(page, fixture.today);
    expect(await newestShown(page, fixture.newest), 'premise: scrolled off the newest note').toBe(
      false
    );
    const before = await topOf(page, fixture.today);

    await tapBox(page, fixture.today, 'daily');
    await goBackToNotes(page, fixture.today);

    await expectStillAt(page, fixture.today, before);
    expect(await newestShown(page, fixture.newest), 'not at the newest notes').toBe(false);
  });

  test('[P0] Back from Past questions: an earlier day\'s reply is where it was', async ({
    page,
    fixture,
  }) => {
    await openThread(page, fixture.newest);
    await scrollToBox(page, fixture.earlier);
    expect(await newestShown(page, fixture.newest), 'premise: scrolled off the newest note').toBe(
      false
    );
    const before = await topOf(page, fixture.earlier);

    await tapBox(page, fixture.earlier, 'history');
    await goBackToNotes(page, fixture.earlier);

    await expectStillAt(page, fixture.earlier, before);
    expect(await newestShown(page, fixture.newest), 'not at the newest notes').toBe(false);
  });

  test('[P0] a reply on a loaded older page: the older page is still loaded and the reply is where it was', async ({
    page,
    fixture,
  }) => {
    await openThread(page, fixture.newest);
    const notesInPage = () => notesInStore(page);
    expect(await notesInPage(), 'premise: only the newest page is loaded').toBeLessThan(TOTAL);

    // The reader scrolls to the top, the older page lands, and the reader scrolls up to its reply
    await scrollToTopUntil(page, async () => (await notesInPage()) === TOTAL);
    await expect
      .poll(() =>
        page.evaluate(
          (content) =>
            window.__APP_STORE__?.getState().notes.find((note) => note.content === content)
              ?.replyDay !== undefined,
          fixture.older
        )
      )
      .toBe(true);
    // The older page lands above the reader; the reply is below the top of it
    await page.mouse.wheel(0, -100_000);
    await frames(page);
    await scrollToBox(page, fixture.older, 'down');
    const before = await topOf(page, fixture.older);

    await tapBox(page, fixture.older, 'history');
    await goBackToNotes(page, fixture.older);

    await expectStillAt(page, fixture.older, before);
    expect(await notesInPage(), 'the older page is still loaded').toBe(TOTAL);
  });

  test('[P1] #1405: near the loaded top after Back, the older page is asked for once and lands above without moving the reply', async ({
    page,
    cleanup,
    fixture,
  }) => {
    // GIVEN: the older page's read is aborted until the box is tapped
    let blocked = 0;
    await page.route(LOVE_NOTES_READ, async (route) => {
      if (!isOlderNotesRead(route.request().url())) return route.continue();
      blocked += 1;
      return route.abort();
    });
    await openThread(page, fixture.newest);
    const notesInPage = () => notesInStore(page);
    await scrollToTopUntil(page, () => blocked > 0);
    for (let frame = 0; frame < 12; frame++) await frames(page);
    expect(await notesInPage(), 'premise: the older page did not land').toBe(
      TOTAL - NEWEST_PAGE_FIRST
    );
    expect(await boxWhollyInView(page, fixture.nearTop), 'premise: the reply is on screen').toBe(
      true
    );
    const before = await topOf(page, fixture.nearTop);

    // WHEN: the box is tapped, the older read is allowed again, and the Back
    // refresh is held, so the list reports its range while that load is running
    await tapBox(page, fixture.nearTop, 'daily');
    await page.unroute(LOVE_NOTES_READ);
    let release!: () => void;
    const released = new Promise<void>((resolve) => (release = resolve));
    cleanup.defer('release the held refresh', async () => release());
    let olderReads = 0;
    await page.route(LOVE_NOTES_READ, async (route) => {
      if (isOlderNotesRead(route.request().url())) {
        // The client retries a dropped read in the background, marking each retry
        // (postgrest-js `X-Retry-Count`): those belong to the read aborted before the tap
        if (route.request().headers()['x-retry-count']) return route.abort();
        olderReads += 1;
        return route.continue();
      }
      await released;
      return route.continue();
    });
    await goBackToNotes(page, fixture.nearTop);
    await expect
      .poll(() => page.evaluate(() => window.__APP_STORE__?.getState().notesIsLoading))
      .toBe(true);
    await expectStillAt(page, fixture.nearTop, before);
    expect(olderReads, 'nothing asks for the older page while the refresh runs').toBe(0);

    // THEN: once the refresh settles the older page is asked for, lands, and the reply has not moved
    const olderRead = page.waitForResponse((response) => isOlderNotesRead(response.url()));
    release();
    expect((await olderRead).status()).toBe(200);
    await expect.poll(notesInPage).toBe(TOTAL);
    await expectStillAt(page, fixture.nearTop, before);
  });

  test('[P1] DW-626 the first loaded note touching the top of the view at the tap: Back opens the reply where it was, not a header lower', async ({
    page,
    fixture,
  }) => {
    // GIVEN: the older page's read is aborted, so the loaded top stays the top,
    // and the reader is the header's 120 px (one wheel step) down from it: the
    // header is exactly out of view and the first loaded note touches the top
    let blocked = 0;
    await page.route(LOVE_NOTES_READ, async (route) => {
      if (!isOlderNotesRead(route.request().url())) return route.continue();
      blocked += 1;
      return route.abort();
    });
    await openThread(page, fixture.newest);
    await scrollToTopUntil(page, () => blocked > 0);
    for (let frame = 0; frame < 12; frame++) await frames(page);
    await page.mouse.wheel(0, 120);
    await expect
      .poll(() => threadScroller(page).evaluate((scroller) => scroller.scrollTop), {
        message: "premise: the reader is exactly the header's height down",
      })
      .toBe(120);
    for (let frame = 0; frame < 12; frame++) await frames(page);
    expect(await notesInStore(page), 'premise: the older page did not land').toBe(
      TOTAL - NEWEST_PAGE_FIRST
    );
    expect(await boxWhollyInView(page, fixture.nearTop), 'premise: the reply is on screen').toBe(
      true
    );
    const before = await topOf(page, fixture.nearTop);

    // WHEN: the box is tapped and the reader comes Back
    await tapBox(page, fixture.nearTop, 'daily');
    await goBackToNotes(page, fixture.nearTop);

    // THEN: the reply is where it was, the header still out of view
    await expectStillAt(page, fixture.nearTop, before);
    expect(
      await threadScroller(page).evaluate((scroller) => scroller.scrollTop),
      'the list did not open at its very top'
    ).toBeGreaterThanOrEqual(120 - 2);
  });

  for (const way of [
    { opens: 'daily', from: 'Daily', reply: 'nearTop' },
    { opens: 'history', from: 'Past questions', reply: 'nearTopEarlier' },
  ] as const) {
    for (const landing of ['before Back', 'as Back opens'] as const) {
      test(`[P0] the box tapped while the older page loads, the page landing ${landing} from ${way.from}: the reply is where it was`, async ({
        page,
        cleanup,
        fixture,
      }) => {
        const reply = fixture[way.reply];
        // GIVEN: the older page's read is held, the reader at the top with it loading
        let release!: () => void;
        const released = new Promise<void>((resolve) => (release = resolve));
        cleanup.defer('release the held older read', async () => release());
        let olderReads = 0;
        await page.route(LOVE_NOTES_READ, async (route) => {
          if (!isOlderNotesRead(route.request().url())) return route.continue();
          olderReads += 1;
          await released;
          return route.continue();
        });
        await openThread(page, fixture.newest);
        const notesInPage = () => notesInStore(page);
        await scrollToTopUntil(page, () => olderReads > 0);
        // Off the top by other than the 120 px header first (one wheel step is
        // 120): Virtuoso saves a place exactly the header's height down as 0,
        // which its restore takes as no place at all and opens at the top
        await page.mouse.wheel(0, 150);
        await frames(page);
        await scrollToBox(page, reply, 'down');
        await expect(
          page.getByTestId('loading-spinner'),
          'premise: the older page is loading'
        ).toBeVisible();
        expect(await notesInPage(), 'premise: the older page has not landed').toBe(
          TOTAL - NEWEST_PAGE_FIRST
        );
        const before = await topOf(page, reply);

        // WHEN: the box is tapped, and the held read finishes while Love Notes is
        // closed, or as Back opens it and restores the place
        await tapBox(page, reply, way.opens);
        const olderRead = page.waitForResponse((response) => isOlderNotesRead(response.url()));
        if (landing === 'before Back') {
          release();
          expect((await olderRead).status()).toBe(200);
          await expect
            .poll(() => page.evaluate(() => window.__APP_STORE__?.getState().notesIsLoading), {
              message: 'the older load settled before Back',
            })
            .toBe(false);
          await goBackToNotes(page, reply);
        } else {
          const back = goBackToNotes(page, reply);
          release();
          expect((await olderRead).status()).toBe(200);
          await back;
        }

        // THEN: the reply is where it was, and the older page, asked for again,
        // lands above it without moving it
        await expectStillAt(page, reply, before);
        await expect.poll(notesInPage).toBe(TOTAL);
        await expectStillAt(page, reply, before);
      });
    }
  }

  test('[P1] a note that arrived while away shows the New message button and the reply stays', async ({
    page,
    supabaseAdmin,
    cleanup,
    fixture,
  }) => {
    await installFirstFrames(page);
    await openThread(page, fixture.newest);
    await scrollToBox(page, fixture.today);
    const before = await topOf(page, fixture.today);
    await tapBox(page, fixture.today, 'daily');

    // WHILE on Daily: the partner sends a note
    const { userId, partnerId } = await resolveOwnPair(supabaseAdmin);
    const arrived = `${fixture.stamp} arrived while away`;
    const { error } = await supabaseAdmin.from('love_notes').insert({
      from_user_id: partnerId,
      to_user_id: userId,
      content: arrived,
      idempotency_key: randomUUID(),
    });
    expect(error).toBeNull();
    cleanup.defer('delete the note that arrived', async () => {
      const { error: deleteError } = await supabaseAdmin
        .from('love_notes')
        .delete()
        .eq('content', arrived);
      if (deleteError) throw deleteError;
    });

    // The Back refresh is held until the thread is drawn, so the note arrives
    // after the list appears rather than before its rows mount
    let release!: () => void;
    const released = new Promise<void>((resolve) => (release = resolve));
    cleanup.defer('release the held refresh', async () => release());
    let refreshHeld = false;
    await page.route(LOVE_NOTES_READ, async (route) => {
      if (isOlderNotesRead(route.request().url())) return route.continue();
      refreshHeld = true;
      await released;
      return route.continue();
    });

    await startFrames(page);
    await goBackToNotes(page, fixture.today);
    expect(refreshHeld, 'premise: the Back refresh is held').toBe(true);
    await expect(noteBubble(page, fixture.today)).toHaveCSS('visibility', 'visible');
    await letFramesPass(page, 30);
    release();

    await expect(page.getByTestId('new-message-indicator')).toBeVisible();
    await expect
      .poll(() =>
        page.evaluate(
          (content) =>
            window.__APP_STORE__?.getState().notes.some((note) => note.content === content),
          arrived
        )
      )
      .toBe(true);
    await expectStillAt(page, fixture.today, before);
    // The notes around the reply showed at once: none faded or rose in
    const back = await stopFrames(page);
    expect(
      back.some((frame) => frame.notes.some((note) => note.drawn)),
      'premise: notes were in view'
    ).toBe(true);
    expect(otherNotesMoving(back, [arrived]), 'no note shown on Back fades in').toEqual([]);

    // The button takes the reader to the arrived note, which plays its entrance
    await startFrames(page);
    await page.getByTestId('new-message-indicator').click();
    await expect(noteBubble(page, arrived)).toBeVisible();
    await letFramesPass(page, 30);
    const arrival = await stopFrames(page);
    expect(playedEntrance(arrival, arrived), 'the note that arrived while away fades in').toBe(
      true
    );
    expect(otherNotesMoving(arrival, [arrived]), 'no other note fades in').toEqual([]);
  });

  test('[P1] Love Notes opened from the dock opens at the newest note, the kept place dropped', async ({
    page,
    fixture,
  }) => {
    await openThread(page, fixture.newest);
    await scrollToBox(page, fixture.today);
    await tapBox(page, fixture.today, 'daily');
    if (fixture.isTodayWriter) {
      // The write sheet covers the dock until it closes
      await expect(page.getByTestId('daily-write-sheet')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByTestId('daily-write-sheet')).toHaveCount(0);
    }

    await navigateTo(page, 'notes');

    await expect(page.getByTestId('love-notes-view')).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => window.__APP_STORE__?.getState().noteThreadPlace))
      .toBeNull();
    await expect(async () => {
      const { notes, fieldTop } = await layout(page, [fixture.newest]);
      expectBubbleAtField(notes[0], fieldTop);
    }).toPass();
    expect(await boxWhollyInView(page, fixture.today), 'the tapped reply is not kept').toBe(false);
  });

  test('[P1] DW-617 Back to a reply at the newest notes: a note sent then is followed to the field', async ({
    page,
    supabaseAdmin,
    cleanup,
    interceptNetworkCall,
  }, testInfo) => {
    // GIVEN: a thread of its own, longer than the view, whose reply to today's
    // question is the note before the newest, so its box shows at the bottom
    const { dayId } = await seedDays(supabaseAdmin, cleanup, testInfo, [0]);
    const stamp = randomUUID().slice(0, 8);
    const reply = `${stamp} reply-at-the-bottom`;
    const REPLY_AT = 12;
    const seeds: Seed[] = Array.from({ length: REPLY_AT + 2 }, (_, index) => ({
      content: index === REPLY_AT ? reply : `${stamp} note ${index}`,
      mine: index % 2 === 0,
      ...(index === REPLY_AT && { dayId: dayId(0) }),
    }));
    const newest = seeds[REPLY_AT + 1].content;
    await seedThread(supabaseAdmin, cleanup, seeds);
    await dismissWelcomeSplash(page);
    await installFirstFrames(page, { watch: [NEW_MESSAGE_BUTTON] });
    await openThread(page, newest);
    await expect(boxOn(page, reply)).toBeVisible();
    await expectAtField(page, newest);
    expect(await boxWhollyInView(page, reply), 'premise: the reply is in view at the bottom').toBe(
      true
    );
    expect(
      await threadScroller(page).evaluate((scroller) => scroller.scrollTop),
      'premise: the thread is longer than its view'
    ).toBeGreaterThan(0);

    // WHEN: the box is tapped, the reader comes Back to the restored thread,
    // still at its newest note, and sends a note
    await tapBox(page, reply, 'daily');
    await expect
      .poll(() => page.evaluate(() => window.__APP_STORE__?.getState().noteThreadPlace != null), {
        message: 'premise: the place was kept at the tap, so Back restores it',
      })
      .toBe(true);
    await goBackToNotes(page, reply);
    await expectAtField(page, newest);

    const sent = `${stamp} sent after Back`;
    cleanup.defer('delete the sent note', async () => {
      const { error } = await deleteOwnPairNotes(supabaseAdmin, sent);
      if (error) throw error;
    });
    const saved = interceptNetworkCall({ method: 'POST', url: LOVE_NOTE_SEND });
    await startFrames(page);
    await composerInput(page).fill(sent);
    await page.getByLabel('Send message', { exact: true }).click();
    expect((await saved).status).toBe(201);
    await expect
      .poll(
        () =>
          page.evaluate((content) => {
            const note = window.__APP_STORE__?.getState().notes.find((n) => n.content === content);
            return note ? !note.sending : null;
          }, sent),
        { message: 'the sent note is in the store, confirmed' }
      )
      .toBe(true);

    // THEN: the thread followed it: its bubble ends at the field and stays
    // there, and nothing says a message is waiting below. The button is what
    // shows that the restored list took Virtuoso's report of the bottom: a
    // list still counted as scrolled up shows it for every new note.
    await expectAtField(page, sent);
    for (let frame = 0; frame < 12; frame++) await frames(page);
    const { notes, fieldTop } = await layout(page, [sent]);
    expectBubbleAtField(notes[0], fieldTop);
    // On no frame of the send, either: a list that took the report only after
    // the note came would show the button for a moment and hide it again.
    const sending = await stopRecording(page);
    const drawnOn = (frame: (typeof sending.frames)[number]) =>
      frame.notes.some((note) => note.drawn && note.text.includes(sent));
    expect(
      sending.frames.length > 0 && !drawnOn(sending.frames[0]),
      'premise: the recording starts before the sent note is drawn'
    ).toBe(true);
    expect(
      sending.frames.length > 0 && drawnOn(sending.frames[sending.frames.length - 1]),
      'premise: the recording ends with the sent note drawn'
    ).toBe(true);
    expect(
      frameFaultsFrom(sending, 0, (frame) =>
        frame.present.includes(NEW_MESSAGE_BUTTON) ? 'the New message button is drawn' : null
      ),
      `no frame of the send shows the New message button (${sending.frames.length} recorded)`
    ).toEqual([]);
    await expect(page.getByTestId(NEW_MESSAGE_BUTTON)).toHaveCount(0);
  });
});
