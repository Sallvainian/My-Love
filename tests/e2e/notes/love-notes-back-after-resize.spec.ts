/**
 * E2E: Back from a reply's question box finds the tapped reply in view after
 * the thread's width changed while Love Notes was closed (epic 18, story 6;
 * DW-618).
 *
 * The thread keeps Virtuoso's snapshot (row sizes and a scroll distance), the
 * tapped note and the list's width at the tap. On Back at another width the
 * rows have rewrapped, so the list opens with the tapped note at the top of the
 * view instead of restoring the snapshot (`MessageList`). Each case resizes the
 * page while it shows Daily or Past questions, as the Duo does when folded,
 * unfolded or turned, and checks the box is wholly inside the thread's
 * scroller once Back has opened Love Notes, and still after 12 frames.
 *
 * Every thread is long notes (about 350 characters) around one reply, so a
 * row's height differs between the Duo's two sizes; each case checks that
 * premise, measuring a long note's row before the tap and after Back.
 *
 * a. E18-REQ-35 unfolded -> folded, today's reply low in view (Daily).
 * b. E18-REQ-35 unfolded -> folded, an earlier day's reply (Past questions).
 * c. E18-REQ-35 folded -> unfolded, the box about 100 px down, with the long
 *    note above it partly in view.
 * d. E18-REQ-37 a thread of 80 long notes, the reply within 10 rows of the
 *    loaded top and low in view, unfolded -> folded: after Back the older page
 *    is asked for and lands, and every frame from the first after Back shows
 *    the box wholly in view, within 2 px of where the first frame showed it,
 *    with no spinner and no note in view fading or rising.
 *
 * Each case saves screenshots of the thread before the tap and after Back, at
 * both sizes, for the review to open.
 *
 * playwright-utils deviation: the aborted older read uses `page.route`, as
 * `love-notes-back-to-reply.spec.ts` does; `interceptNetworkCall` cannot abort a
 * read the test later lets through.
 */
import { randomUUID } from 'node:crypto';
import type { Page, TestInfo } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import type { TypedSupabaseClient } from '../../support/factories';
import type { Cleanup } from '../../support/fixtures/cleanup';
import {
  firstCountedFrame,
  frameFaultsFrom,
  installFirstFrames,
  letFramesPass,
  settled,
  startFrames,
  stopRecording,
} from '../../support/helpers/first-frames';
import { tapBox } from '../../support/helpers/love-notes';
import {
  boxWhollyInView,
  DUO,
  expectAtField,
  frames,
  goBackToNotes,
  notesInStore,
  openAt,
  scrollToBox,
  seedDays,
  seedThread,
  threadScroller,
  TOLERANCE,
  type Seed,
} from '../../support/helpers/love-notes-thread';
import { isOlderNotesRead, LOVE_NOTES_READ } from '../../support/helpers/reads';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

type Size = (typeof DUO)[keyof typeof DUO];

/** Words that wrap: a note of about 350 characters is several lines at either size. */
const FILLER =
  'We should plan the weekend away soon, pick the cabin by the lake, pack the warm ' +
  'blankets, find the old board games, and leave early enough to watch the sunset. ';

/** A long note's text: its tag, then filler to about 350 characters. */
function longText(tag: string): string {
  return `${tag} ${FILLER.repeat(3)}`.slice(0, 350).trimEnd();
}

interface LongThread {
  /** The tag every note's text starts with */
  stamp: string;
  /** The reply's tag: the start of its text, unique in the thread */
  reply: string;
  /** The newest note's whole text */
  newest: string;
}

/**
 * Seed a thread of `total` long notes whose note `replyAt` replies to the day
 * `daysAgo` (0 is today), seeding that day with both picks first.
 */
async function seedLongThread(
  page: Page,
  supabaseAdmin: TypedSupabaseClient,
  cleanup: Cleanup,
  testInfo: TestInfo,
  { total, replyAt, daysAgo }: { total: number; replyAt: number; daysAgo: number }
): Promise<LongThread> {
  const { dayId } = await seedDays(supabaseAdmin, cleanup, testInfo, [daysAgo]);
  const stamp = randomUUID().slice(0, 8);
  const reply = `${stamp} reply`;
  const seeds: Seed[] = Array.from({ length: total }, (_, index) => {
    const tag =
      index === replyAt ? reply : index === total - 1 ? `${stamp} newest` : `${stamp} n${index}`;
    return {
      content: longText(tag),
      mine: index % 2 === 0,
      ...(index === replyAt && { dayId: dayId(daysAgo) }),
    };
  });
  await seedThread(supabaseAdmin, cleanup, seeds);
  await dismissWelcomeSplash(page);
  return { stamp, reply, newest: seeds[total - 1].content };
}

/** Open Love Notes at `size` and wait until the thread has settled at its newest note. */
async function openThreadAt(page: Page, size: Size, newest: string) {
  await openAt(page, size, newest);
  await expectAtField(page, newest);
}

/**
 * The height of a long note's row in the thread: the first row in it of a note
 * of this thread other than the reply, whose row also holds its box. Every
 * such note has the same length of text, so the same height at one width.
 */
function longRowHeight(page: Page, stamp: string): Promise<number> {
  return threadScroller(page).evaluate((scroller, tag) => {
    const row = [...scroller.querySelectorAll<HTMLElement>('[data-item-index]')].find(
      (el) => el.textContent?.includes(tag) && !el.querySelector('[data-testid="note-reply-box"]')
    );
    if (!row) throw new Error('no long note is in the thread');
    return row.getBoundingClientRect().height;
  }, stamp);
}

/**
 * The premise of every case: a long note's row at the size after Back differs
 * from its height `before` the tap by more than two lines of text, so the rows
 * have rewrapped.
 */
async function expectRowsRewrapped(page: Page, stamp: string, before: number) {
  const after = await longRowHeight(page, stamp);
  expect(
    Math.abs(after - before),
    `premise: a long note's row is a different height after the resize (${before} to ${after} px)`
  ).toBeGreaterThan(40);
}

/** A screenshot of the page, saved in the test's output folder. */
async function snap(page: Page, testInfo: TestInfo, name: string) {
  await page.screenshot({ path: testInfo.outputPath(`${name}.png`) });
}

/** The box on `content` is wholly inside the thread's scroller, and still is 12 frames later. */
async function expectBoxStaysInView(page: Page, content: string) {
  await expect(async () => {
    expect(await boxWhollyInView(page, content), 'the box is wholly in view').toBe(true);
  }).toPass();
  for (let frame = 0; frame < 12; frame++) await frames(page);
  expect(await boxWhollyInView(page, content), 'the box is still wholly in view').toBe(true);
}

/**
 * Where the box on `content` is in the thread's scroller: how far its top is
 * below the scroller's top, its height, and the scroller's height.
 */
function boxPlace(page: Page, content: string) {
  return threadScroller(page).evaluate((scroller, text) => {
    const message = [
      ...scroller.querySelectorAll<HTMLElement>('[data-testid="love-note-message"]'),
    ].find((el) => el.textContent?.includes(text));
    const box = message?.querySelector('[data-testid="note-reply-box"]')?.getBoundingClientRect();
    if (!box) throw new Error(`no box on "${text}"`);
    const area = scroller.getBoundingClientRect();
    return { distance: box.top - area.top, height: box.height, viewHeight: area.height };
  }, content);
}

/**
 * The reader scrolls by the wheel until the box on `content` is wholly in view,
 * then on until its top is `distance` px below the top of the thread's view
 * (`'low'`: its bottom 40 px above the view's bottom), and the rows settle.
 * Rows scrolled into view are measured as they mount and Virtuoso moves the
 * list by the difference, so the wheel is turned again by what is left until
 * the box is there.
 */
async function scrollBoxTo(page: Page, content: string, distance: number | 'low') {
  await scrollToBox(page, content);
  const place = await boxPlace(page, content);
  const target = distance === 'low' ? place.viewHeight - place.height - 40 : distance;
  await threadScroller(page).hover();
  await expect(async () => {
    const left = (await boxPlace(page, content)).distance - target;
    if (Math.abs(left) >= 5) {
      await page.mouse.wheel(0, left);
      await frames(page);
    }
    expect(
      Math.abs((await boxPlace(page, content)).distance - target),
      `premise: the box's top is ${Math.round(target)} px down the view`
    ).toBeLessThan(5);
  }).toPass({ intervals: [100, 250, 500] });
  for (let frame = 0; frame < 12; frame++) await frames(page);
  expect(await boxWhollyInView(page, content), 'premise: the box is in view').toBe(true);
}

test.describe('Back finds the tapped reply in view after the width changed', () => {
  test.describe.configure({ timeout: 120_000 });

  for (const way of [
    { name: "today's reply, from Daily", daysAgo: 0, opens: 'daily', tag: 'today' },
    {
      name: "an earlier day's reply, from Past questions",
      daysAgo: 3,
      opens: 'history',
      tag: 'earlier',
    },
  ] as const) {
    test(`[P0] E18-REQ-35 unfolded to folded, ${way.name}: the box is wholly in view`, async ({
      page,
      supabaseAdmin,
      cleanup,
    }, testInfo) => {
      // GIVEN: long notes around the reply, opened unfolded and scrolled up until
      // the reply's box is in view, low in the view
      const thread = await seedLongThread(page, supabaseAdmin, cleanup, testInfo, {
        total: 30,
        replyAt: 22,
        daysAgo: way.daysAgo,
      });
      await openThreadAt(page, DUO.unfolded, thread.newest);
      await scrollBoxTo(page, thread.reply, 'low');
      const rowBefore = await longRowHeight(page, thread.stamp);
      await snap(page, testInfo, `${way.tag}-before-tap-unfolded`);

      // WHEN: the box is tapped, the Duo is folded, and the reader comes Back
      await tapBox(page, thread.reply, way.opens);
      await page.setViewportSize(DUO.folded);
      await goBackToNotes(page, thread.reply);
      await expectRowsRewrapped(page, thread.stamp, rowBefore);

      // THEN: the box is wholly inside the thread's scroller, and stays there
      await expectBoxStaysInView(page, thread.reply);
      await snap(page, testInfo, `${way.tag}-after-back-folded`);
    });
  }

  test('[P0] E18-REQ-35 folded to unfolded, the box near the top under a long note partly in view: the box is wholly in view', async ({
    page,
    supabaseAdmin,
    cleanup,
  }, testInfo) => {
    // GIVEN: opened folded, the reply's box about 100 px below the top of the
    // view, with the long note above it cut off by the top edge
    const thread = await seedLongThread(page, supabaseAdmin, cleanup, testInfo, {
      total: 30,
      replyAt: 20,
      daysAgo: 0,
    });
    await openThreadAt(page, DUO.folded, thread.newest);
    await scrollBoxTo(page, thread.reply, 100);
    const aboveCutOff = await threadScroller(page).evaluate((scroller, text) => {
      const top = scroller.getBoundingClientRect().top;
      const rows = [...scroller.querySelectorAll<HTMLElement>('[data-item-index]')];
      const at = rows.findIndex((row) => row.textContent?.includes(text));
      const above = rows[at - 1]?.getBoundingClientRect();
      return !!above && above.top < top && above.bottom > top;
    }, thread.reply);
    expect(aboveCutOff, 'premise: the long note above is partly in view').toBe(true);
    const rowBefore = await longRowHeight(page, thread.stamp);
    await snap(page, testInfo, 'near-top-before-tap-folded');

    // WHEN: the box is tapped, the Duo is unfolded, and the reader comes Back
    await tapBox(page, thread.reply, 'daily');
    await page.setViewportSize(DUO.unfolded);
    await goBackToNotes(page, thread.reply);
    await expectRowsRewrapped(page, thread.stamp, rowBefore);

    // THEN: the box is wholly inside the thread's scroller, and stays there
    await expectBoxStaysInView(page, thread.reply);
    await snap(page, testInfo, 'near-top-after-back-unfolded');
  });

  test('[P1] E18-REQ-37 near the loaded top, unfolded to folded: the older page lands and every frame from the first after Back shows the box in place', async ({
    page,
    supabaseAdmin,
    cleanup,
  }, testInfo) => {
    // GIVEN: 80 long notes, so the newest page is notes 30-79 and the reply,
    // note 33, is within 10 rows of the loaded top; the older page's read is
    // aborted until the box is tapped, so the loaded top stays the top
    const TOTAL = 80;
    const thread = await seedLongThread(page, supabaseAdmin, cleanup, testInfo, {
      total: TOTAL,
      replyAt: 33,
      daysAgo: 0,
    });
    let blocked = 0;
    await page.route(LOVE_NOTES_READ, async (route) => {
      if (!isOlderNotesRead(route.request().url())) return route.continue();
      blocked += 1;
      return route.abort();
    });
    await installFirstFrames(page);
    await openThreadAt(page, DUO.unfolded, thread.newest);
    await scrollBoxTo(page, thread.reply, 'low');
    await expect
      .poll(() => blocked, { message: 'premise: the older page was asked for' })
      .toBeGreaterThan(0);
    expect(await notesInStore(page), 'premise: the older page did not land').toBe(TOTAL - 30);
    const rowBefore = await longRowHeight(page, thread.stamp);
    await snap(page, testInfo, 'older-page-before-tap-unfolded');

    // WHEN: the box is tapped, the older read is allowed again, the Duo is
    // folded, and the reader comes Back with every frame recorded
    await tapBox(page, thread.reply, 'daily');
    await page.unroute(LOVE_NOTES_READ);
    await page.route(LOVE_NOTES_READ, async (route) => {
      // The client retries a dropped read in the background, marking each retry
      // (postgrest-js `X-Retry-Count`): those belong to the read aborted before the tap
      if (isOlderNotesRead(route.request().url()) && route.request().headers()['x-retry-count']) {
        return route.abort();
      }
      return route.continue();
    });
    await page.setViewportSize(DUO.folded);
    const olderRead = page.waitForResponse((response) => isOlderNotesRead(response.url()));
    await startFrames(page);
    await goBackToNotes(page, thread.reply);
    await expectRowsRewrapped(page, thread.stamp, rowBefore);

    // THEN: the older page is asked for and lands with no scroll
    expect((await olderRead).status()).toBe(200);
    await expect.poll(() => notesInStore(page)).toBe(TOTAL);
    await letFramesPass(page, 12);
    const recording = await stopRecording(page);
    await snap(page, testInfo, 'older-page-after-back-folded');

    // AND: from the first frame after Back, every frame shows the box wholly in
    // view, within 2 px of where the first frame showed it
    const first = firstCountedFrame(recording, false);
    const boxIn = (frame: (typeof recording.frames)[number]) =>
      frame.notes.find(
        (note) => note.drawn && note.boxTop !== null && note.text.startsWith(thread.reply)
      );
    const firstBox = boxIn(recording.frames[first]);
    expect(firstBox, 'the first frame after Back shows the box').toBeDefined();
    const firstDistance = firstBox!.boxTop! - recording.frames[first].threadTop!;
    expect(
      frameFaultsFrom(recording, first, (frame) => {
        const note = boxIn(frame);
        if (!note || frame.threadTop === null || frame.threadBottom === null) {
          return 'the box is not drawn';
        }
        if (note.boxTop! < frame.threadTop || note.boxBottom! > frame.threadBottom) {
          const view = `${frame.threadTop} to ${frame.threadBottom}`;
          return `the box (${note.boxTop} to ${note.boxBottom}) is not wholly in view (${view})`;
        }
        const distance = note.boxTop! - frame.threadTop;
        return Math.abs(distance - firstDistance) > TOLERANCE
          ? `the box is ${distance} px down, not ${firstDistance}`
          : null;
      }),
      `every frame after Back shows the box in place (${recording.frames.length} recorded)`
    ).toEqual([]);
    // AND: no frame from the first after Back shows a spinner, or a note in view
    // fading or rising: the notes show at once, as on every opening
    expect(
      frameFaultsFrom(recording, first, (frame) => {
        if (frame.spinner) return 'a spinner is visible';
        const moving = frame.notes.filter((note) => note.drawn && !settled(note));
        if (moving.length === 0) return null;
        return `notes are fading or rising: ${moving
          .map((note) => `"${note.text.slice(0, 20)}" opacity ${note.opacity} ${note.transform}`)
          .join('; ')}`;
      }),
      `every frame after Back: notes settled, no spinner (${recording.frames.length} recorded)`
    ).toEqual([]);
    expect(await boxWhollyInView(page, thread.reply), 'the box is still wholly in view').toBe(true);
  });
});
