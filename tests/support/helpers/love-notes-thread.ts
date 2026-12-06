/**
 * Love Notes thread helpers for the specs that measure where notes sit.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel. Shared by
 * the `love-notes-row-heights`, `love-notes-place-keeping`,
 * `love-notes-back-to-reply` and `love-notes-first-frame` specs; the steps of
 * a Back from a reply's question box (`seedDays`, `expectAtField`, `topOf`,
 * `boxWhollyInView`, `boxSettledInView`, `scrollToBox`, `goBackToNotes`) by
 * `love-notes-back-to-reply` and `love-notes-back-after-resize`. The photo
 * upload spec (`tests/e2e/photos/photo-upload.spec.ts`) uses `emulateSideColumn`
 * alone, to measure its dialog beside the side column without opening Love
 * Notes; the dock spec (`tests/e2e/navigation/dock.spec.ts`) and the Partner
 * history spec (`tests/e2e/partner/partner-history.spec.ts`) use it alone too,
 * with the column on either side, and the edit layout spec
 * (`tests/e2e/notes/love-notes-edit-layout.spec.ts`) with `DUO` and
 * `SIDE_COLUMN`.
 *
 * Measured at the iPhone Duo's two sizes with its 84pt side column on the
 * right. The thread runs on TanStack Virtual: its scroller is
 * `[data-testid="thread-scroller"]` inside the `virtualized-list` wrapper and
 * every note's row is a `[data-item-index]` element, numbered from 0 at the
 * oldest loaded note (an older page renumbers them).
 */
import { randomUUID } from 'node:crypto';
import type { Locator, Page, TestInfo } from '@playwright/test';
import { expect } from '../merged-fixtures';
import type { TypedSupabaseClient } from '../factories';
import { clearPairDays, readPairDayIdsByDate, seedPairDays } from '../factories/daily-question';
import { resolveWorkerPairIds } from '../factories/events';
import type { Cleanup } from '../fixtures/cleanup';
import { isoDateDaysFromNow, resolveOwnPair, waitClearOfDailyTurns } from './events';
import { forgetSavedCopy } from './local-copy';
import { boxOn, noteBubble } from './love-notes';
import { isOlderNotesRead, LOVE_NOTES_READ } from './reads';

/** The iPhone Duo in the shell, in CSS px, with its side column. */
export const DUO = {
  unfolded: { width: 962, height: 677 },
  folded: { width: 476, height: 693 },
} as const;
export const SIDE_COLUMN = 84;

/** Last bubble to the text field, as iOS Messages leaves it. */
export const LAST_BUBBLE_TO_FIELD = 40;
/** A note's bottom margin, `mb-3` in LoveNoteMessage: the whole gap between two notes. */
export const NOTE_MARGIN = 12;
/** Sub-pixel row positions and rounding. */
export const TOLERANCE = 2;

/** A note to seed; `dayId` makes it a reply to that day's question, `imagePath` gives it a picture. */
export type Seed = { content: string; mine: boolean; dayId?: string; imagePath?: string };

/**
 * Put `seeds` in this worker's pair's thread, oldest first and newer than
 * anything else there, and delete them at teardown.
 */
export async function seedThread(
  supabaseAdmin: TypedSupabaseClient,
  cleanup: Cleanup,
  seeds: Seed[]
) {
  const { userId, partnerId } = await resolveOwnPair(supabaseAdmin);
  const start = Date.now() - seeds.length * 1000;
  const rows = seeds.map((seed, index) => ({
    from_user_id: seed.mine ? userId : partnerId,
    to_user_id: seed.mine ? partnerId : userId,
    content: seed.content,
    couple_day_id: seed.dayId ?? null,
    image_url: seed.imagePath ?? null,
    idempotency_key: randomUUID(),
    created_at: new Date(start + index * 1000).toISOString(),
  }));
  const { data, error } = await supabaseAdmin.from('love_notes').insert(rows).select('id');
  expect(error).toBeNull();
  const ids = (data ?? []).map((row) => row.id);
  expect(ids, 'premise: every note is seeded').toHaveLength(seeds.length);
  cleanup.defer('delete the seeded notes', async () => {
    const { error: deleteError } = await supabaseAdmin.from('love_notes').delete().in('id', ids);
    if (deleteError) throw deleteError;
  });
}

/**
 * Give `page` the iPhone Duo's side column: a safe-area inset of SIDE_COLUMN px
 * on `side` and none on the other, as `env(safe-area-inset-right)` (the
 * default) or `env(safe-area-inset-left)`. Call it before the page is opened.
 */
export async function emulateSideColumn(
  page: Page,
  side: 'left' | 'right' = 'right'
): Promise<void> {
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setSafeAreaInsetsOverride', {
    insets: {
      left: side === 'left' ? SIDE_COLUMN : 0,
      right: side === 'right' ? SIDE_COLUMN : 0,
      top: 0,
      bottom: 0,
    },
  });
}

/** Open Love Notes at a Duo size with the side column, and wait for the newest note. */
export async function openAt(page: Page, size: { width: number; height: number }, newest: string) {
  await emulateSideColumn(page);
  await page.setViewportSize(size);
  await page.goto('/notes');
  await expect(page.getByTestId('nav-dock')).toHaveAttribute('data-form', 'column');
  await expect(page.getByTestId('love-note-text').filter({ hasText: newest })).toBeVisible();
}

/** The boxes of the notes carrying `contents`, in that order, and the text field's top. */
export async function layout(page: Page, contents: string[]) {
  return page.evaluate((wanted) => {
    const messages = [
      ...document.querySelectorAll<HTMLElement>('[data-testid="love-note-message"]'),
    ];
    const notes = wanted.map((content) => {
      const message = messages.find(
        (el) => el.querySelector('[data-testid="love-note-text"]')?.textContent === content
      );
      if (!message) throw new Error(`no note reads "${content}"`);
      const bubble = message.querySelector('[data-testid="love-note-bubble"]')!;
      return {
        top: message.getBoundingClientRect().top,
        bottom: message.getBoundingClientRect().bottom,
        bubbleBottom: bubble.getBoundingClientRect().bottom,
      };
    });
    const field = document
      .querySelector('[aria-label="Love note message input"]')!
      .getBoundingClientRect();
    return { notes, fieldTop: field.top, fieldBottom: field.bottom };
  }, contents);
}

/** `actual` is `target`, give or take TOLERANCE. */
export function expectNear(actual: number, target: number) {
  expect(actual).toBeGreaterThanOrEqual(target - TOLERANCE);
  expect(actual).toBeLessThanOrEqual(target + TOLERANCE);
}

/** The bubble of `note` (a `layout` box) ends LAST_BUBBLE_TO_FIELD above the text field's top. */
export function expectBubbleAtField(note: { bubbleBottom: number }, fieldTop: number) {
  expectNear(fieldTop - note.bubbleBottom, LAST_BUBBLE_TO_FIELD);
}

/** How many notes the store holds, loaded pages and unsent notes alike. */
export function notesInStore(page: Page): Promise<number> {
  return page.evaluate(() => window.__APP_STORE__?.getState().notes.length ?? 0);
}

/** Every gap between consecutive notes in `notes`. */
export function gapsBetween(notes: { top: number; bottom: number }[]): number[] {
  return notes.slice(1).map((note, index) => note.top - notes[index].bottom);
}

/** Two animation frames: a wheel's scroll and the rows it brings have rendered. */
export const frames = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
  );

/** The thread's scroller, which the reader's wheel scrolls. */
export const threadScroller = (page: Page): Locator =>
  page.getByTestId('virtualized-list').getByTestId('thread-scroller');

/**
 * Seed this worker's pair's days `daysAgo` (0 is today) with both picks, cleared
 * before and after, and give the pair, the moment the dates were read at and
 * each seeded day's id.
 */
export async function seedDays(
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

/** The bubble of the note reading `content` ends 40 px above the text field, once rows settle. */
export async function expectAtField(page: Page, content: string) {
  await expect(async () => {
    const { notes, fieldTop } = await layout(page, [content]);
    expectBubbleAtField(notes[0], fieldTop);
  }).toPass();
}

/** The top of the note's row, which the list places (the bubble inside it rises on mount). */
export async function topOf(page: Page, content: string): Promise<number> {
  return (await noteBubble(page, content).boundingBox())!.y;
}

/** The box on `content` is wholly inside the thread's scroller. */
export function boxWhollyInView(page: Page, content: string): Promise<boolean> {
  return threadScroller(page).evaluate((scroller, text) => {
    const area = scroller.getBoundingClientRect();
    const message = [
      ...scroller.querySelectorAll<HTMLElement>('[data-testid="love-note-message"]'),
    ].find((el) => el.textContent?.includes(text));
    const box = message?.querySelector('[data-testid="note-reply-box"]')?.getBoundingClientRect();
    return !!box && box.top >= area.top && box.bottom <= area.bottom;
  }, content);
}

/**
 * The box on `content` is wholly in view once its row has finished rising: a
 * row first shown by the scroll plays its 10 px entrance, so a box just inside
 * the top edge can rise out of view after an earlier reading.
 */
export async function boxSettledInView(page: Page, content: string): Promise<boolean> {
  const row = noteBubble(page, content);
  if (await row.count()) await expect(row).toHaveCSS('transform', 'none');
  return boxWhollyInView(page, content);
}

/** The reader scrolls by the wheel, up or down, until the box on `content` is wholly in view. */
export async function scrollToBox(page: Page, content: string, direction: 'up' | 'down' = 'up') {
  await threadScroller(page).hover();
  for (let step = 0; step < 200 && !(await boxSettledInView(page, content)); step++) {
    await page.mouse.wheel(0, direction === 'up' ? -120 : 120);
    await frames(page);
  }
  expect(await boxSettledInView(page, content), 'premise: the box is in view').toBe(true);
  // Let the rows the scroll brought settle
  for (let frame = 0; frame < 12; frame++) await frames(page);
}

/** Back, and Love Notes shows with the note's box. */
export async function goBackToNotes(page: Page, content: string) {
  await page.goBack();
  await expect(page).toHaveURL(/\/notes$/);
  await expect(page.getByTestId('love-notes-view')).toBeVisible();
  await expect(boxOn(page, content)).toBeVisible();
}

/**
 * The text of the first note wholly in view in the thread, and that note's
 * row: the box the list places, since the bubble inside it rises into place as
 * it first mounts.
 */
export async function firstNoteInView(page: Page, stamp: string) {
  const text = await threadScroller(page).evaluate((scroller) => {
    const top = scroller.getBoundingClientRect().top;
    const row = [...scroller.querySelectorAll<HTMLElement>('[data-item-index]')]
      .filter((r) => r.querySelector('[data-testid="love-note-text"]'))
      .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
      .find((r) => r.getBoundingClientRect().top >= top);
    return row?.querySelector('[data-testid="love-note-text"]')?.textContent ?? '';
  });
  expect(text, 'premise: a note is in view').toContain(stamp);
  return { text, row: page.locator('[data-item-index]').filter({ hasText: text }) };
}

/**
 * Forget the saved copy of the thread (`local-copies`, kind `love-notes`), so a
 * reload opens on the newest page the server gives rather than the older pages
 * a previous run scrolled back through and the copy kept.
 */
export async function forgetSavedThread(page: Page): Promise<void> {
  await forgetSavedCopy(page, 'love-notes');
}

/** Where the reader is when the older page is asked for. */
export type ReaderAt = 'at the top' | 'a few rows below the top';

/**
 * One run of the older page scenario: open the thread, scroll the reader up
 * until it asks for the older page (all the way to the top, or only as far as
 * it takes, which leaves them a few rows below the top: the list asks within 10
 * rows of it), hold that page, then release it and let the rows settle.
 * Returns the top of the reader's note (the first note wholly in view) before
 * the page and after it landed.
 *
 * `open` opens a thread of `total` notes whose first page ends at the note
 * `newest` reads.
 */
export async function olderPageShift(
  page: Page,
  options: { where: ReaderAt; stamp: string; total: number; open: () => Promise<void> }
): Promise<{ before: number; after: number }> {
  const { where, stamp, total, open } = options;
  // Hold the older page until the reader's place is recorded
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  let asked = false;
  // playwright-utils deviation: interceptNetworkCall cannot hold a request until the test
  // releases it.
  await page.route(LOVE_NOTES_READ, async (route) => {
    if (!isOlderNotesRead(route.request().url())) return route.continue();
    asked = true;
    await released;
    return route.continue();
  });
  try {
    await open();
    const list = threadScroller(page);
    await list.hover();

    // WHEN: the reader scrolls up until the list asks for the older page
    if (where === 'at the top') {
      await page.mouse.wheel(0, -100_000);
      await expect.poll(() => asked).toBe(true);
    } else {
      for (let step = 0; step < 100 && !asked; step++) {
        await page.mouse.wheel(0, -120);
        await frames(page);
      }
      expect(asked, 'premise: the older page is asked for').toBe(true);
    }
    await frames(page);
    const scrollTop = await list.evaluate((el) => el.scrollTop);
    if (where === 'at the top') expect(scrollTop).toBe(0);
    else expect(scrollTop, 'premise: rows are above the view').toBeGreaterThan(200);

    const { row: anchor } = await firstNoteInView(page, stamp);
    const before = (await anchor.boundingBox())!.y;
    const scrollHeight = () => list.evaluate((el) => el.scrollHeight);
    const heightBefore = await scrollHeight();

    // AND: the older page lands
    const olderPage = page.waitForResponse((response) => isOlderNotesRead(response.url()));
    release();
    expect((await olderPage).status()).toBe(200);
    await expect.poll(() => notesInStore(page)).toBeGreaterThanOrEqual(total);
    // The thread has rendered the older notes above the reader
    await expect.poll(scrollHeight).toBeGreaterThan(heightBefore);
    // Let every row the page brought settle: a late shift is a shift
    for (let frame = 0; frame < 6; frame++) await frames(page);

    return { before, after: (await anchor.boundingBox())!.y };
  } finally {
    release();
    await page.unroute(LOVE_NOTES_READ);
  }
}
