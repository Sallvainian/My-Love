/**
 * E2E: the Love Notes thread keeps the reader's place, and the bottom (epic
 * love-notes-thread-on-virtuoso, ticket 1).
 *
 * The thread runs on react-virtuoso with no hand-written height or scroll
 * code, so what holds a reader's note still while the thread changes around it
 * is Virtuoso's own, and is checked here in a browser (jsdom measures nothing):
 *
 * 1. #1538: an older page lands above a reader at the top, or a few rows
 *    below it, with the CPU slowed to a quarter; in none of 10 runs each does
 *    the reader's note move past 2px.
 * 2. A picture loading at the bottom: the newest note's picture is held, then
 *    arrives taller than its loading box; the newest note's bottom stays in view,
 *    its bubble 40px above the text field.
 * 3. DW-577: an older page of replies lands with its question boxes already
 *    filled (the store reads them first), and a reader who has stopped
 *    scrolling does not move when it lands.
 *
 * Test data: notes (and, for 3, two `couple_days` of this worker's pair, cleared
 * before and after) of THIS worker's pair, deleted at teardown. The picture's
 * object is answered by `page.route`, as `love-notes-picture-only.spec.ts`
 * answers its upload; no Storage object is created.
 *
 * playwright-utils deviation: `interceptNetworkCall` cannot hold a request until
 * the test releases it, so the held reads use `page.route`.
 */
import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import {
  clearPairDays,
  readPairDayIds,
  seedPairDays,
} from '../../support/factories/daily-question';
import { resolveWorkerPairIds } from '../../support/factories/events';
import { resolveOwnPair, waitClearOfDailyTurns } from '../../support/helpers/events';
import {
  DUO,
  expectNear,
  firstNoteInView,
  forgetSavedThread,
  frames,
  LAST_BUBBLE_TO_FIELD,
  layout,
  olderPageShift,
  openAt,
  seedThread,
  threadScroller,
  TOLERANCE,
  type ReaderAt,
  type Seed,
} from '../../support/helpers/love-notes-thread';
import { DAILY_DAY_BY_ID_READ } from '../../support/helpers/reads';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

/** Runs of each older-page scenario with the CPU slowed. */
const RUNS = 10;
/** How much slower the CPU runs: #1538 was seen on a phone about this much slower than the Mac. */
const CPU_SLOWDOWN = 4;

/** Slow the page's CPU down by `CPU_SLOWDOWN` for the rest of the test. */
async function slowCpu(page: Page) {
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
}

test.describe('The Love Notes thread keeps the reader in place', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await waitClearOfDailyTurns(testInfo);
    await dismissWelcomeSplash(page);
  });

  const places: readonly ReaderAt[] = ['at the top', 'a few rows below the top'];
  for (const where of places) {
    test(`[P1] #1538: with the CPU slowed, loading older notes never moves the reader's note, ${where}`, async ({
      page,
      supabaseAdmin,
      cleanup,
    }) => {
      // Each run reloads the thread and scrolls it under a CPU a quarter as fast
      test.setTimeout(300_000);
      const stamp = randomUUID().slice(0, 8);
      // More than one page (50), the older notes of mixed lengths
      const seeds: Seed[] = Array.from({ length: 60 }, (_, index) => ({
        content:
          index < 10
            ? `${stamp} older ${index} ${'and then some more words '.repeat(index % 4)}`.trim()
            : `${stamp} page ${index}`,
        mine: index % 2 === 0,
      }));
      const newest = seeds[59].content;
      await seedThread(supabaseAdmin, cleanup, seeds);
      await slowCpu(page);

      const shifts: number[] = [];
      for (let run = 0; run < RUNS; run++) {
        const { before, after } = await olderPageShift(page, {
          where,
          stamp,
          total: seeds.length,
          open: async () => {
            if (run === 0) return openAt(page, DUO.unfolded, newest);
            // The next run opens on the newest page again, not the older pages the last kept
            await forgetSavedThread(page);
            await page.reload();
            await expect(page.getByTestId('love-note-text').filter({ hasText: newest })).toBeVisible();
          },
        });
        shifts.push(Math.abs(after - before));
      }

      // THEN: in none of the runs did the reader's note move
      expect(shifts, `the shift of the reader's note in each of ${RUNS} runs, in px`).toHaveLength(RUNS);
      for (const shift of shifts) expect(shift).toBeLessThanOrEqual(TOLERANCE);
    });
  }

  test('[P1] a picture loading at the bottom keeps the newest note in view', async ({
    page,
    supabaseAdmin,
    cleanup,
  }) => {
    const { userId } = await resolveOwnPair(supabaseAdmin);
    const stamp = randomUUID().slice(0, 8);
    const imagePath = `${userId}/e2e-place-keeping-${stamp}.svg`;
    const caption = `${stamp} the newest note, with a picture`;
    const seeds: Seed[] = [
      ...Array.from({ length: 14 }, (_, index) => ({
        content: `${stamp} short note ${index}`,
        mine: index % 2 === 1,
      })),
      { content: caption, mine: false, imagePath },
    ];
    await seedThread(supabaseAdmin, cleanup, seeds);

    // GIVEN: the picture's download is held; the picture, when it comes, is
    // taller than the box that stands in for it (192px)
    let release!: () => void;
    const released = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/storage/v1/object/**', async (route) => {
      if (route.request().method() !== 'GET' || !route.request().url().includes(stamp)) {
        return route.continue();
      }
      await released;
      return route.fulfill({
        status: 200,
        contentType: 'image/svg+xml',
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="600"><rect width="300" height="600" fill="#d5598b"/></svg>',
      });
    });
    cleanup.defer('release the held picture', async () => release());

    await openAt(page, DUO.unfolded, caption);
    await expect(page.getByTestId('love-note-image-loading')).toBeVisible();
    // Premise: while it loads the newest bubble is already 40px above the field
    await expect(async () => {
      const { notes, fieldTop } = await layout(page, [caption]);
      expectNear(fieldTop - notes[0].bubbleBottom, LAST_BUBBLE_TO_FIELD);
    }).toPass();
    const loadingBox = (await page.getByTestId('love-note-image-loading').boundingBox())!;

    // WHEN: the picture arrives
    release();
    const picture = page.getByRole('img', { name: /^Image from / });
    await expect(picture).toBeVisible();
    await expect(page.getByTestId('love-note-image-loading')).toHaveCount(0);
    expect(
      (await picture.boundingBox())!.height,
      'premise: the picture is taller than its loading box'
    ).toBeGreaterThan(loadingBox.height + TOLERANCE);

    // THEN: the newest note's bottom is in view and its bubble 40px above the field
    await expect(async () => {
      const { notes, fieldTop } = await layout(page, [caption]);
      expectNear(fieldTop - notes[0].bubbleBottom, LAST_BUBBLE_TO_FIELD);
    }).toPass();
    await expect(page.getByText(caption)).toBeInViewport();
  });

  test("[P1] DW-577: an older page of replies lands with its boxes filled and does not move a stopped reader", async ({
    page,
    supabaseAdmin,
    cleanup,
  }) => {
    // Two earlier days, picked by both, for the older notes to reply to
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
    await seedPairDays(supabaseAdmin, pair, [
      { daysAgo: 1, picks: 'both' },
      { daysAgo: 2, picks: 'both' },
    ]);
    const dayIds = await readPairDayIds(supabaseAdmin, pair);
    expect(dayIds, 'premise: both days are seeded').toHaveLength(2);

    const stamp = randomUUID().slice(0, 8);
    // More than one page (50): the 10 older notes are replies, the newest page has none
    const seeds: Seed[] = Array.from({ length: 60 }, (_, index) =>
      index < 10
        ? { content: `${stamp} reply ${index}`, mine: index % 2 === 0, dayId: dayIds[index % 2] }
        : { content: `${stamp} page ${index}`, mine: index % 2 === 0 }
    );
    await seedThread(supabaseAdmin, cleanup, seeds);

    // GIVEN: the question boxes' reads are held
    let release!: () => void;
    const released = new Promise<void>((resolve) => (release = resolve));
    let held = 0;
    await page.route(DAILY_DAY_BY_ID_READ, async (route) => {
      held += 1;
      await released;
      return route.continue();
    });
    cleanup.defer('release the held question reads', async () => release());
    const notesInStore = () =>
      page.evaluate(() => window.__APP_STORE__?.getState().notes.length ?? 0);
    const boxes = () =>
      page.evaluate(
        () => window.__APP_STORE__?.getState().notes.filter((note) => note.replyDay).length
      );

    // AND: the reader scrolled to the top, the older page was read and its boxes are being read
    await openAt(page, DUO.unfolded, seeds[59].content);
    expect(held, 'premise: nothing in the newest page asks for a question box').toBe(0);
    await threadScroller(page).hover();
    await page.mouse.wheel(0, -100_000);
    await expect.poll(() => held, { message: 'the page asks for its boxes' }).toBeGreaterThan(0);

    // THEN: the page has not landed and the spinner shows
    await expect(page.getByTestId('loading-spinner')).toBeVisible();
    expect(await notesInStore(), 'the older page is held back').toBeLessThan(seeds.length);

    // AND: the reader stops; no wheel or scroll from here to the measurement, so
    // the list's scrolling-up compensation (which ends 50ms after the last
    // scroll) cannot be what keeps the note still
    for (let frame = 0; frame < 12; frame++) await frames(page);
    const { row: anchor } = await firstNoteInView(page, stamp);
    const before = (await anchor.boundingBox())!.y;

    // WHEN: the boxes are read and the page lands
    release();
    await expect.poll(notesInStore).toBeGreaterThanOrEqual(seeds.length);
    // THEN: it landed with its boxes on its notes
    expect(await boxes(), 'every reply landed with its box').toBe(10);
    await expect(page.getByTestId('loading-spinner')).toHaveCount(0);
    for (let frame = 0; frame < 12; frame++) await frames(page);

    // AND: the note the reader was on has not moved, and does not move further
    const after = (await anchor.boundingBox())!.y;
    expect(Math.abs(after - before)).toBeLessThanOrEqual(TOLERANCE);
    for (let frame = 0; frame < 12; frame++) await frames(page);
    expect(Math.abs((await anchor.boundingBox())!.y - before)).toBeLessThanOrEqual(TOLERANCE);
  });
});
