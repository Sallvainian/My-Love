/**
 * E2E: Love Notes shows its notes at once, with no fade, whenever it opens
 * (backlog bug 9).
 *
 * Every way in is measured frame by frame (`tests/support/helpers/first-frames.ts`):
 * from the action (the dock tap, the Back press, the reload) every frame is the
 * previous screen or Love Notes with its notes in view, fully visible and in
 * place: no empty list, no spinner, no loading screen and no fade or rise. A
 * reload's own start-up (the auth check and "Loading your data...") is not
 * under test. Each way in saves a screenshot as Love Notes first shows, for the
 * review to open.
 *
 * 1. The dock, the first time since the page loaded and again later.
 * 2. Back from a reply's question box, from Daily and from Past questions.
 * 3. A reload online; a reload online with an unsent note (its send refused, so
 *    it stays queued on the device), which shows at once with the rest; and a
 *    reload with the thread's reads aborted, then offline (dev mode has no
 *    service worker, so a reload cannot happen while the context is offline;
 *    see `love-notes-reply-open.spec.ts`).
 * 4. Opened each of the six ways above (the unsent-note reload aside): a note
 *    that arrives (the partner's, over the couple's Realtime topic) and one
 *    the reader sends play their entrance, and no other note fades
 *    (criterion 5).
 * 5. Opened the same six ways: scrolling up through the loaded notes and an
 *    older page, then down again, fades no note in (criterion 6). With the
 *    reads aborted, the saved notes are scrolled offline first.
 * 6. DW-625: a note the opening's refresh brings while the list is still being
 *    placed shows once and never dims; and a thread that was empty shows its
 *    first notes at once, with no fade, drawn in the first frame the thread
 *    shows a note in (the first load with nothing saved on the device, and the
 *    first note sent in an empty thread).
 *
 * One fixture: today and three days ago seeded with both picks (cleared before
 * and after) and a thread of 60 notes, so the newest page (50) is notes 10-59
 * and notes 0-9 are an older page. Notes 56 (today) and 57 (three days ago) are
 * replies, on screen when the thread opens at its newest note. Each way in
 * first opens Love Notes once, so the thread's saved copy is on the device.
 *
 * playwright-utils deviation: the aborted reads use `page.route` (`abortReads`),
 * which `interceptNetworkCall` cannot hold in place before a reload.
 */
import { randomUUID } from 'node:crypto';
import type { APIResponse, Page } from '@playwright/test';
import { test as base, expect } from '../../support/merged-fixtures';
import { abortReads, holdReads } from '../../support/helpers/abort-reads';
import { homeShown } from '../../support/helpers/first-frame-steps';
import {
  expectNotesShownAtOnce,
  type Frame,
  letFramesPass,
  otherNotesMoving,
  playedEntrance,
  startFrames,
  startFramesOnNextLoad,
  stopFrames,
  stopRecording,
} from '../../support/helpers/first-frames';
import { savedLocalCopy } from '../../support/helpers/local-copy';
import { boxOn, composerInput, noteBubble, tapBox } from '../../support/helpers/love-notes';
import {
  firstFrameShot,
  noteText,
  openingSettled,
  partnerNameShown,
  scrollOffNewest,
  seedFirstFrameThread,
  type Fixture,
} from '../../support/helpers/love-notes-first-frame';
import { frames, threadScroller } from '../../support/helpers/love-notes-thread';
import { navigateTo } from '../../support/helpers/navigation';
import { goOffline } from '../../support/helpers/offline';
import { isOlderNotesRead, LOVE_NOTES_PATH, LOVE_NOTES_READ } from '../../support/helpers/reads';

// Tracing corrupts when the context goes offline (see network-status.spec.ts).
base.use({ trace: 'off', video: 'off' });

const test = base.extend<{ fixture: Fixture }>({
  fixture: async ({ page, supabaseAdmin, cleanup }, use, testInfo) => {
    await use(
      await seedFirstFrameThread(page, supabaseAdmin, cleanup, testInfo, {
        stampPrefix: 'E2E-FIRST-FRAME',
      })
    );
  },
});

/** A note's send: the upsert into `love_notes` (the thread reads `love_notes_visible`). */
const isNoteInsert = (url: URL) => url.pathname === LOVE_NOTES_PATH;

/** Saved notes as the `love-notes` copy holds them. */
type SavedNote = { content: string; couple_day_id?: string; reply_day?: unknown };

/**
 * Open Love Notes from a fresh load and wait until its saved copy holds the
 * newest note and both replies with their boxes, so the next opening has the
 * whole thread saved on the device.
 */
async function saveThread(page: Page, fixture: Fixture) {
  await page.goto('/notes');
  await expect(noteText(page, fixture.newest)).toBeVisible();
  await expect(boxOn(page, fixture.today)).toBeVisible();
  await expect(boxOn(page, fixture.earlier)).toBeVisible();
  await expect
    .poll(async () => {
      const saved = (await savedLocalCopy<SavedNote[]>(page, 'love-notes')) ?? [];
      const has = (content: string, box = false) =>
        saved.some((note) => note.content === content && (!box || note.reply_day !== undefined));
      return has(fixture.newest) && has(fixture.today, true) && has(fixture.earlier, true);
    })
    .toBe(true);
}

/** What the frame hold saw as the note reached the thread (`installFrameHold`). */
interface HeldFrames {
  /** The thread holds the note, and the frames run again */
  arrived: boolean;
  /** Love Notes' list was in the page at that moment */
  listUp: boolean;
}

declare global {
  interface Window {
    /** Hold every animation frame from now until the thread holds a note reading `content` */
    __holdFramesUntilNote?: (content: string) => void;
    __heldFrames?: HeldFrames;
  }
}

/**
 * Lets a test hold the page's animation frames until a note reaches the
 * thread. Call before the page's first navigation.
 *
 * The list is in the page from Love Notes' first commit, and its opening at the
 * newest note settles through animation frames (the library's scroll command
 * checks its target on each). With every frame held from before the dock tap,
 * the opening cannot settle, however slow the machine or the note's read. The
 * moment the store holds the note the frames run again, so the note is in the
 * thread while the list is still being placed, by construction. A frame asked
 * for meanwhile is kept, in order, and can be cancelled as usual.
 */
async function installFrameHold(page: Page) {
  await page.addInitScript(() => {
    const request = window.requestAnimationFrame.bind(window);
    const cancel = window.cancelAnimationFrame.bind(window);
    // Held callbacks by the id handed out for them (negative, so never a real
    // one), and the real id each got once the frames ran again
    let held: Map<number, FrameRequestCallback> | null = null;
    const released = new Map<number, number>();
    let nextId = -1;
    window.requestAnimationFrame = (callback) => {
      if (!held) return request(callback);
      held.set(nextId, callback);
      return nextId--;
    };
    window.cancelAnimationFrame = (id) => {
      if (id >= 0) cancel(id);
      else if (held?.delete(id) !== true && released.has(id)) cancel(released.get(id)!);
    };
    window.__holdFramesUntilNote = (content) => {
      const store = window.__APP_STORE__;
      if (!store) throw new Error('the app store is not on the page');
      const report = { arrived: false, listUp: false };
      window.__heldFrames = report;
      const queued = new Map<number, FrameRequestCallback>();
      held = queued;
      const unsubscribe = store.subscribe((state) => {
        if (!state.notes.some((note) => note.content === content)) return;
        unsubscribe();
        report.listUp = document.querySelector('[data-testid="thread-scroller"]') !== null;
        report.arrived = true;
        held = null;
        for (const [id, callback] of queued) released.set(id, request(callback));
      });
    };
  });
}

/** Type `text` in the composer, send it, and wait until the server has stored the note. */
async function sendNote(page: Page, text: string) {
  const posted = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === LOVE_NOTES_PATH && response.request().method() === 'POST'
  );
  await composerInput(page).fill(text);
  await page.getByLabel('Send message').click();
  expect((await posted).ok()).toBe(true);
}

/**
 * How the note carrying `text` showed from the first frame it was drawn in:
 * that frame's index (-1 when it never showed), every frame from there on in
 * which it was not drawn exactly once or was less visible than in the frame
 * before, and its opacity in the last frame.
 */
function drawnOnceNeverDimming(
  recorded: Frame[],
  text: string
): { first: number; faults: string[]; last: number } {
  const shown = recorded.map((frame) =>
    frame.notes.filter((note) => note.drawn && note.text.includes(text))
  );
  const first = shown.findIndex((copies) => copies.length > 0);
  const faults: string[] = [];
  let before = 0;
  if (first < 0) return { first, faults, last: before };
  shown.slice(first).forEach((copies, offset) => {
    const frame = recorded[first + offset];
    const at = `frame ${first + offset} (${Math.round(frame.t - recorded[0].t)} ms)`;
    if (copies.length !== 1) {
      faults.push(`${at}: the note is drawn ${copies.length} times`);
      return;
    }
    if (copies[0].opacity < before) {
      faults.push(`${at}: the note dims from opacity ${before} to ${copies[0].opacity}`);
    }
    before = copies[0].opacity;
  });
  return { first, faults, last: before };
}

/** The six ways into Love Notes, as the [P0] tests above take them. */
const WAYS = [
  'dock-first',
  'dock-later',
  'back-daily',
  'back-history',
  'reload',
  'reload-reads-aborted',
] as const;
type Way = (typeof WAYS)[number];

/**
 * Open Love Notes `way`, with its saved copy on the device, and wait until
 * the opening has finished. Returns the note the opening shows. For
 * `reload-reads-aborted` the thread's reads stay aborted (`LOVE_NOTES_READ`).
 */
async function openLoveNotes(page: Page, fixture: Fixture, way: Way): Promise<string> {
  await saveThread(page, fixture);
  let shows = fixture.newest;
  if (way === 'dock-first') {
    await page.goto('/');
    await homeShown(page);
    await navigateTo(page, 'notes');
  } else if (way === 'dock-later') {
    await navigateTo(page, 'home');
    await homeShown(page);
    await navigateTo(page, 'notes');
  } else if (way === 'back-daily') {
    await tapBox(page, fixture.today, 'daily');
    await page.goBack();
    shows = fixture.today;
  } else if (way === 'back-history') {
    await tapBox(page, fixture.earlier, 'history');
    await page.goBack();
    shows = fixture.earlier;
  } else if (way === 'reload') {
    await page.reload();
  } else {
    const reads = await abortReads(page, LOVE_NOTES_READ);
    await page.reload();
    await expect(noteText(page, shows)).toBeVisible();
    await expect.poll(reads.count, 'premise: the thread read was aborted').toBeGreaterThan(0);
  }
  await openingSettled(page, shows);
  if (way === 'back-daily' || way === 'back-history') {
    // The reply was tapped at the newest end, so Back reopens the thread there,
    // and a note that arrives lands in view rather than below it
    await expect(
      noteText(page, fixture.newest),
      'premise: Back reopened the thread at its newest note'
    ).toBeInViewport({ ratio: 1 });
  }
  // Realtime has joined, so a partner's broadcast is delivered
  await expect(page.getByTestId('notes-partner-connected')).toBeVisible();
  return shows;
}

test.describe('Love Notes shows its notes at once whenever it opens', () => {
  test.describe.configure({ timeout: 120_000 });

  test('[P0] the dock, the first time since the page loaded', async ({
    page,
    fixture,
  }, testInfo) => {
    await saveThread(page, fixture);
    await page.goto('/');
    await homeShown(page);

    await startFrames(page);
    await navigateTo(page, 'notes');
    await firstFrameShot(page, testInfo, 'dock-first');
    await openingSettled(page, fixture.newest);

    expectNotesShownAtOnce(await stopRecording(page), {
      shows: fixture.newest,
      partnerName: await partnerNameShown(page),
    });
  });

  test('[P0] the dock, again later', async ({ page, fixture }, testInfo) => {
    await saveThread(page, fixture);
    await navigateTo(page, 'home');
    await homeShown(page);

    await startFrames(page);
    await navigateTo(page, 'notes');
    await firstFrameShot(page, testInfo, 'dock-later');
    await openingSettled(page, fixture.newest);

    expectNotesShownAtOnce(await stopRecording(page), {
      shows: fixture.newest,
      partnerName: await partnerNameShown(page),
    });
  });

  test("[P0] Back from Daily, after tapping today's reply", async ({ page, fixture }, testInfo) => {
    await saveThread(page, fixture);
    await scrollOffNewest(page, fixture, fixture.today);
    await tapBox(page, fixture.today, 'daily');

    await startFrames(page);
    await page.goBack();
    await firstFrameShot(page, testInfo, 'back-daily');
    await openingSettled(page, fixture.today);

    expectNotesShownAtOnce(await stopRecording(page), {
      shows: fixture.today,
      partnerName: await partnerNameShown(page),
    });
  });

  test("[P0] Back from Past questions, after tapping an earlier day's reply", async ({
    page,
    fixture,
  }, testInfo) => {
    await saveThread(page, fixture);
    await scrollOffNewest(page, fixture, fixture.earlier);
    await tapBox(page, fixture.earlier, 'history');

    await startFrames(page);
    await page.goBack();
    await firstFrameShot(page, testInfo, 'back-history');
    await openingSettled(page, fixture.earlier);

    expectNotesShownAtOnce(await stopRecording(page), {
      shows: fixture.earlier,
      partnerName: await partnerNameShown(page),
    });
  });

  test('[P0] a reload online', async ({ page, fixture }, testInfo) => {
    await saveThread(page, fixture);

    await startFramesOnNextLoad(page);
    await page.reload();
    await firstFrameShot(page, testInfo, 'reload');
    await openingSettled(page, fixture.newest);

    expectNotesShownAtOnce(await stopRecording(page), {
      reload: true,
      shows: fixture.newest,
      partnerName: await partnerNameShown(page),
    });
  });

  test('[P0] a reload online with an unsent note', async ({ page, fixture }, testInfo) => {
    await saveThread(page, fixture);
    // Every send is refused before it leaves the browser, so the note stays
    // queued on the device, through the reload too
    let sendsAborted = 0;
    // playwright-utils deviation: the route must stay in place across the
    // reload and count and abort every send; interceptNetworkCall registers its
    // route inside a test.step the caller cannot await.
    await page.route(isNoteInsert, (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      sendsAborted += 1;
      return route.abort();
    });
    const unsent = `${fixture.stamp} unsent`;
    await composerInput(page).fill(unsent);
    await page.getByLabel('Send message').click();
    await expect.poll(() => sendsAborted, 'premise: the send was refused').toBeGreaterThan(0);
    const bubble = noteBubble(page, unsent);
    await expect(bubble).toContainText('Waiting to send');

    await startFramesOnNextLoad(page);
    await page.reload();
    await firstFrameShot(page, testInfo, 'reload-unsent');
    await openingSettled(page, unsent);

    // The unsent note is in the first frame, at the newest end, and fades in no more than the rest
    expectNotesShownAtOnce(await stopRecording(page), {
      reload: true,
      shows: unsent,
      partnerName: await partnerNameShown(page),
    });
    await expect(bubble).toContainText('Waiting to send');
  });

  test("[P0] a reload with the thread's reads aborted, then offline", async ({
    page,
    fixture,
  }, testInfo) => {
    await saveThread(page, fixture);
    const reads = await abortReads(page, LOVE_NOTES_READ);

    await startFramesOnNextLoad(page);
    await page.reload();
    await firstFrameShot(page, testInfo, 'reload-reads-aborted');
    await expect(noteText(page, fixture.newest)).toBeVisible();
    await expect.poll(reads.count, 'premise: the thread read was aborted').toBeGreaterThan(0);
    // The failed read has settled
    await expect
      .poll(() => page.evaluate(() => window.__APP_STORE__?.getState().notesIsLoading))
      .toBe(false);
    await letFramesPass(page, 30);

    expectNotesShownAtOnce(await stopRecording(page), {
      reload: true,
      shows: fixture.newest,
      partnerName: await partnerNameShown(page),
    });
    // The failed read kept the saved notes and raised no banner
    await expect(page.getByTestId('notes-error-banner')).toHaveCount(0);

    // Offline, the saved notes stay, with no banner over them
    await goOffline(page, true);
    await expect(page.getByTestId('network-status-label')).toHaveText('Offline');
    await expect(noteText(page, fixture.newest)).toBeVisible();
    await expect(page.getByTestId('notes-error-banner')).toHaveCount(0);
  });

  test('[P1] DW-625 a note that arrives while the opening list is still being placed shows once, never dims and ends fully visible', async ({
    page,
    supabaseAdmin,
    fixture,
  }) => {
    // GIVEN: the partner's note is on the server, and every read of the newest
    // page is answered without it, as the server answered before it was sent,
    // until `arrives`. The answer with it is kept, and answers the read Love
    // Notes makes as it opens (the list is up before that read is made).
    await installFrameHold(page);
    const arrived = `${fixture.stamp} arrived as it opened`;
    const { error } = await supabaseAdmin.from('love_notes').insert({
      from_user_id: fixture.partnerId,
      to_user_id: fixture.userId,
      content: arrived,
      idempotency_key: randomUUID(),
    });
    expect(error).toBeNull();
    let arrives = false;
    let kept: { response: APIResponse; rows: { content: string }[] } | null = null;
    // playwright-utils deviation: the route answers every newest-page read, the
    // last one from an answer kept earlier; interceptNetworkCall answers one
    // match with a fixed body.
    await page.route(LOVE_NOTES_READ, async (route) => {
      if (isOlderNotesRead(route.request().url())) return route.continue();
      if (arrives && kept) return route.fulfill({ response: kept.response, json: kept.rows });
      const response = await route.fetch();
      const rows = (await response.json()) as { content: string }[];
      kept = { response, rows };
      return route.fulfill({ response, json: rows.filter((row) => row.content !== arrived) });
    });
    await saveThread(page, fixture);
    expect(
      (kept as { rows: { content: string }[] } | null)?.rows.some((row) => row.content === arrived),
      'premise: the server holds the note, and the thread was saved without it'
    ).toBe(true);
    await expect(noteText(page, arrived)).toHaveCount(0);
    await navigateTo(page, 'home');
    await homeShown(page);

    // WHEN: Love Notes opens from the dock and its refresh brings the note. The
    // animation frames are held from before the tap until the thread holds the
    // note, so the list cannot settle at its opening first (`installFrameHold`).
    arrives = true;
    await startFrames(page);
    await page.evaluate((content) => window.__holdFramesUntilNote?.(content), arrived);
    await navigateTo(page, 'notes');
    await expect
      .poll(() => page.evaluate(() => window.__heldFrames), {
        message: "premise: the note arrived while Love Notes' list was being placed",
      })
      .toEqual({ arrived: true, listUp: true });
    await openingSettled(page, arrived);
    const recorded = await stopFrames(page);

    // No frame was recorded between the tap and the note (the recorder runs on
    // the held frames), so every frame with notes in it was drawn after the
    // note arrived. (The stand-in the old list needed is gone: this list
    // draws its rows from its first frame, so the premise is the list's own.)
    expect(
      recorded.some((frame) => frame.notes.some((note) => note.drawn)),
      "premise: the thread's notes were drawn after the note arrived"
    ).toBe(true);

    // THEN: from the first frame the note shows in, it is in every frame, once,
    // and never less visible than in the frame before. That its fade is seen is
    // not checked: how much of the entrance is left when its row first shows
    // depends on how long the frames take.
    const { first, faults, last } = drawnOnceNeverDimming(recorded, arrived);
    expect(first, 'the note shows').toBeGreaterThanOrEqual(0);
    expect(faults, 'the note is never less visible than in the frame before').toEqual([]);
    expect(last, 'the note ends fully visible').toBe(1);
    expect(
      playedEntrance(recorded, arrived),
      "the arrived note's row plays its entrance"
    ).toBe(true);
    expect(otherNotesMoving(recorded, [arrived]), 'no other note fades in').toEqual([]);
  });

  test('[P1] DW-625 the first notes of a thread with nothing saved show at once, with no fade', async ({
    page,
    fixture,
  }) => {
    // GIVEN: nothing saved on this device and the thread's reads still out, so
    // Love Notes opens on its spinner with an empty thread
    const reads = await holdReads(page, LOVE_NOTES_READ);
    await page.goto('/notes');
    await expect(page.getByTestId('love-notes-view')).toBeVisible();
    await expect.poll(reads.count, 'premise: the thread read is out').toBeGreaterThan(0);
    expect(
      await savedLocalCopy<SavedNote[]>(page, 'love-notes'),
      'premise: no thread is saved on the device'
    ).toBeNull();

    // WHEN: the server answers with the thread's newest page
    await startFrames(page);
    await letFramesPass(page, 2);
    reads.release();
    await openingSettled(page, fixture.newest);
    const recorded = await stopFrames(page);

    expect(
      recorded[0].spinner && recorded[0].notes.length === 0,
      'premise: the thread was empty, on its spinner, before the answer'
    ).toBe(true);
    // THEN: the newest note is drawn in the first frame that shows a note (the
    // stand-in that drew it there while the old list placed itself is gone;
    // the list's own rows must), no note plays an entrance, and the newest
    // note is in every frame from its first, once, never less visible
    const firstWithNotes = recorded.findIndex((frame) => frame.notes.some((note) => note.drawn));
    expect(otherNotesMoving(recorded), 'no note fades or rises').toEqual([]);
    const { first, faults, last } = drawnOnceNeverDimming(recorded, fixture.newest);
    expect(first, 'the newest note shows').toBeGreaterThanOrEqual(0);
    expect(first, 'the newest note is drawn in the first frame that shows a note').toBe(
      firstWithNotes
    );
    expect(faults, 'the newest note is never less visible than in the frame before').toEqual([]);
    expect(last, 'the newest note ends fully visible').toBe(1);
  });

  test('[P1] DW-625 the first note sent in an empty thread shows at once and never dims', async ({
    page,
    fixture,
  }) => {
    // GIVEN: an empty thread. Every read of the thread is answered with the
    // notes this test sends and no other, as the server answers for a couple
    // who have sent none before.
    const sent = `${fixture.stamp} first note`;
    // playwright-utils deviation: the route answers every read of the thread
    // with the server's own rows, filtered; interceptNetworkCall answers one
    // match with a fixed body.
    await page.route(LOVE_NOTES_READ, async (route) => {
      const response = await route.fetch();
      const rows = (await response.json()) as { content: string }[];
      return route.fulfill({ response, json: rows.filter((row) => row.content === sent) });
    });
    await page.goto('/notes');
    await expect(
      page.getByRole('heading', { level: 3, name: 'No messages to show' }),
      'premise: the thread is empty'
    ).toBeVisible();

    // WHEN: the reader sends the thread's first note
    await startFrames(page);
    await sendNote(page, sent);
    await expect(noteText(page, sent)).toBeVisible();
    await letFramesPass(page, 30);
    const recorded = await stopFrames(page);

    // THEN: the note is drawn in the first frame that shows Love Notes' list
    // (the stand-in that drew it there while the old list placed itself is
    // gone; the list's own row must), in every frame from then on, once, fully
    // visible, and its row plays no entrance
    const firstWithList = recorded.findIndex((frame) => frame.threadTop !== null);
    const { first, faults, last } = drawnOnceNeverDimming(recorded, sent);
    expect(first, 'the note shows').toBeGreaterThanOrEqual(0);
    expect(first, "the note is drawn in the first frame that shows the thread's list").toBe(
      firstWithList
    );
    expect(faults, 'the note is never less visible than in the frame before').toEqual([]);
    expect(last, 'the note ends fully visible').toBe(1);
    expect(playedEntrance(recorded, sent), 'the note shows at once, with no fade').toBe(false);
  });

  for (const way of WAYS) {
    const arrivesAndSent =
      `[P1] opened by ${way}: a note that arrives and one sent fade in, no other note does`;
    test(arrivesAndSent, async ({ page, supabaseAdmin, fixture }) => {
      await openLoveNotes(page, fixture, way);
      // An arrival and a send need the connection, so after the opening with
      // its reads aborted the thread's reads are let through again
      if (way === 'reload-reads-aborted') await page.unroute(LOVE_NOTES_READ);

      // WHEN: the partner's note arrives over the couple's topic
      const arrived = `${fixture.stamp} arrived`;
      await startFrames(page);
      const { data: row, error } = await supabaseAdmin
        .from('love_notes')
        .insert({
          from_user_id: fixture.partnerId,
          to_user_id: fixture.userId,
          content: arrived,
          idempotency_key: randomUUID(),
        })
        .select('*')
        .single();
      expect(error).toBeNull();
      const channel = supabaseAdmin.channel(`love-notes:${fixture.userId}`, {
        config: { private: true },
      });
      try {
        await channel.httpSend('new_message', { message: row });
      } finally {
        await supabaseAdmin.removeChannel(channel);
      }
      const indicator = page.getByTestId('new-message-indicator');
      await expect(noteText(page, arrived).or(indicator).first()).toBeVisible();
      // A reader not at the bottom is shown the button, and goes to the note
      if (await indicator.isVisible()) await indicator.click();
      await expect(noteText(page, arrived)).toBeVisible();
      await letFramesPass(page, 30);
      const arrival = await stopFrames(page);

      // THEN: that note plays its entrance, and no other note fades or rises
      expect(playedEntrance(arrival, arrived), 'the arrived note fades in').toBe(true);
      expect(otherNotesMoving(arrival, [arrived]), 'no other note fades in').toEqual([]);

      // WHEN: the reader sends a note
      const sent = `${fixture.stamp} sent`;
      await startFrames(page);
      await sendNote(page, sent);
      await expect(noteText(page, sent)).toBeVisible();
      await letFramesPass(page, 30);
      const send = await stopFrames(page);

      // THEN: the sent note fades in once, and no other note does
      expect(playedEntrance(send, sent), 'the sent note fades in').toBe(true);
      expect(otherNotesMoving(send, [sent]), 'no other note fades in').toEqual([]);
    });

    const scrolledInto =
      `[P1] opened by ${way}: notes scrolled into view and an older page never fade in`;
    test(scrolledInto, async ({ page, fixture }) => {
      await openLoveNotes(page, fixture, way);
      const hasOldest = () =>
        page.evaluate(
          (content) =>
            window.__APP_STORE__?.getState().notes.some((note) => note.content === content) ??
            false,
          fixture.oldest
        );
      expect(await hasOldest(), 'premise: the older page is not loaded yet').toBe(false);

      // WHEN: the reader scrolls up through the loaded notes until the older
      // page lands, on up to its oldest note, then all the way down again
      await startFrames(page);
      await threadScroller(page).hover();
      if (way === 'reload-reads-aborted') {
        // Offline, with the reads still aborted, up through the saved notes to
        // the first of them (note 10). The older page needs the server, so the
        // reads are then let through and the device goes back online, and one
        // scroll down asks for it again (an ask made offline does not count).
        await goOffline(page, true);
        await expect(page.getByTestId('network-status-label')).toHaveText('Offline');
        const firstSavedShown = () => noteText(page, `${fixture.stamp} note 10`).isVisible();
        for (let step = 0; step < 300 && !(await firstSavedShown()); step++) {
          await page.mouse.wheel(0, -240);
          await frames(page);
        }
        await expect(noteText(page, `${fixture.stamp} note 10`)).toBeVisible();
        expect(await hasOldest(), 'premise: no older page loads offline').toBe(false);
        await page.unroute(LOVE_NOTES_READ);
        await goOffline(page, false);
        await expect(page.getByTestId('network-status-banner')).toHaveCount(0);
        await page.mouse.wheel(0, 240);
        await frames(page);
      }
      const oldestShown = () => noteText(page, fixture.oldest).isVisible();
      for (let step = 0; step < 300 && !(await oldestShown()); step++) {
        await page.mouse.wheel(0, -240);
        await frames(page);
      }
      expect(await hasOldest(), 'the older page landed').toBe(true);
      await expect(noteText(page, fixture.oldest)).toBeVisible();
      const newestShown = () => noteText(page, fixture.newest).isVisible();
      for (let step = 0; step < 300 && !(await newestShown()); step++) {
        await page.mouse.wheel(0, 240);
        await frames(page);
      }
      await expect(noteText(page, fixture.newest)).toBeVisible();
      await letFramesPass(page, 30);
      const scrolled = await stopFrames(page);

      // THEN: every note came into view fully visible and in place
      expect(
        scrolled.some((frame) => frame.notes.some((note) => note.drawn)),
        'premise: notes were in view'
      ).toBe(true);
      expect(otherNotesMoving(scrolled), 'no note fades or rises into view').toEqual([]);
    });
  }
});
