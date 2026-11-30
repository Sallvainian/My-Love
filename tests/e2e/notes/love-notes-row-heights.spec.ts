/**
 * E2E: Love Notes rows are as tall as the notes in them
 *
 * Each note's row used to be a height guessed from its length, and the note
 * sat at the top of it: a one-line note left the rest of its guess empty
 * under it, so the newest bubble ended far above the composer (about 87px on
 * the iPhone Duo unfolded, 45px folded), and a long note on the narrow folded
 * screen ran past its guess into the next note. Rows are now measured, and
 * the thread keeps a set space under the newest note so its bubble ends 40px
 * above the text field, as in iOS Messages.
 *
 * Measured at the Duo's two sizes with its 84pt side column on the right.
 */
import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import type { TypedSupabaseClient } from '../../support/factories';
import type { Cleanup } from '../../support/fixtures/cleanup';
import {
  clearPairDays,
  readPairDayIdsByDate,
  seedPairDays,
} from '../../support/factories/daily-question';
import { resolveWorkerPairIds } from '../../support/factories/events';
import {
  isoDateDaysFromNow,
  resolveOwnPair,
  waitClearOfDailyTurns,
} from '../../support/helpers/events';
import { installFakeKeyboard, setKeyboard } from '../../support/helpers/keyboard';
import { LOVE_NOTES_READ } from '../../support/helpers/reads';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

/** The iPhone Duo in the shell, in CSS px, with its side column. */
const DUO = {
  unfolded: { width: 962, height: 677 },
  folded: { width: 476, height: 693 },
} as const;
const SIDE_COLUMN = 84;

/** Last bubble to the text field, as iOS Messages leaves it. */
const LAST_BUBBLE_TO_FIELD = 40;
/** A note's bottom margin, `mb-3` in LoveNoteMessage: the whole gap between two notes. */
const NOTE_MARGIN = 12;
/** Sub-pixel row positions and rounding. */
const TOLERANCE = 2;

/** A keyboard taller than the dock's clearance, as the Duo's split keyboard is. */
const KEYBOARD_HEIGHT = 300;

/** A note to seed; `dayId` makes it a reply to that day's question. */
type Seed = { content: string; mine: boolean; dayId?: string };

/**
 * Put `seeds` in this worker's pair's thread, oldest first and newer than
 * anything else there, and delete them at teardown.
 */
async function seedThread(supabaseAdmin: TypedSupabaseClient, cleanup: Cleanup, seeds: Seed[]) {
  const { userId, partnerId } = await resolveOwnPair(supabaseAdmin);
  const start = Date.now() - seeds.length * 1000;
  const rows = seeds.map((seed, index) => ({
    from_user_id: seed.mine ? userId : partnerId,
    to_user_id: seed.mine ? partnerId : userId,
    content: seed.content,
    couple_day_id: seed.dayId ?? null,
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

/** Open Love Notes at a Duo size with the side column, and wait for the newest note. */
async function openAt(page: Page, size: { width: number; height: number }, newest: string) {
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setSafeAreaInsetsOverride', {
    insets: { left: 0, right: SIDE_COLUMN, top: 0, bottom: 0 },
  });
  await page.setViewportSize(size);
  await page.goto('/notes');
  await expect(page.getByTestId('nav-dock')).toHaveAttribute('data-form', 'column');
  await expect(page.getByTestId('love-note-text').filter({ hasText: newest })).toBeVisible();
}

/** The boxes of the notes carrying `contents`, in that order, and the text field's top. */
async function layout(page: Page, contents: string[]) {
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
function expectNear(actual: number, target: number) {
  expect(actual).toBeGreaterThanOrEqual(target - TOLERANCE);
  expect(actual).toBeLessThanOrEqual(target + TOLERANCE);
}

/** Every gap between consecutive notes in `notes`. */
function gapsBetween(notes: { top: number; bottom: number }[]): number[] {
  return notes.slice(1).map((note, index) => note.top - notes[index].bottom);
}

test.describe('Love Notes rows are as tall as their notes', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await waitClearOfDailyTurns(testInfo);
    await dismissWelcomeSplash(page);
  });

  for (const form of ['unfolded', 'folded'] as const) {
    test(`[P1] ${form}: the newest bubble ends 40px above the field, keyboard up or down`, async ({
      page,
      supabaseAdmin,
      cleanup,
    }) => {
      const stamp = randomUUID().slice(0, 8);
      // Enough one-line notes that the thread scrolls, mine and the partner's
      const seeds: Seed[] = Array.from({ length: 14 }, (_, index) => ({
        content: `${stamp} short note ${index}`,
        mine: index % 2 === 1,
      }));
      const lastFour = seeds.slice(-4).map((seed) => seed.content);
      await seedThread(supabaseAdmin, cleanup, seeds);
      await installFakeKeyboard(page);

      await openAt(page, DUO[form], lastFour[3]);

      // THEN: the newest bubble ends 40px above the text field, and each
      // one-line note sits its margin below the one before
      await expect(async () => {
        const { notes, fieldTop } = await layout(page, lastFour);
        expectNear(fieldTop - notes[3].bubbleBottom, LAST_BUBBLE_TO_FIELD);
        for (const gap of gapsBetween(notes)) expectNear(gap, NOTE_MARGIN);
      }).toPass();

      // WHEN: the on-screen keyboard opens
      await page.getByLabel(/love note message input/i).click();
      await setKeyboard(page, KEYBOARD_HEIGHT);

      // THEN: the field is above the keyboard, the newest bubble still 40px above it
      const keyboardTop = DUO[form].height - KEYBOARD_HEIGHT;
      await expect(async () => {
        const { notes, fieldTop, fieldBottom } = await layout(page, lastFour);
        expect(fieldBottom).toBeLessThanOrEqual(keyboardTop);
        expectNear(fieldTop - notes[3].bubbleBottom, LAST_BUBBLE_TO_FIELD);
      }).toPass();
      await expect(page.getByText(lastFour[3])).toBeInViewport();
    });
  }

  test("[P1] a reply's question box adds only its own height to the note's row", async ({
    page,
    supabaseAdmin,
    cleanup,
  }) => {
    // Today's question, picked by both, for the newest note to reply to
    const pair = await resolveWorkerPairIds(supabaseAdmin);
    await clearPairDays(supabaseAdmin, pair);
    cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
    await seedPairDays(supabaseAdmin, pair, [{ daysAgo: 0, picks: 'both' }]);
    const dayId = (await readPairDayIdsByDate(supabaseAdmin, pair))[
      isoDateDaysFromNow(0, new Date())
    ];
    expect(dayId, "premise: today's day is seeded").toBeTruthy();

    const stamp = randomUUID().slice(0, 8);
    const seeds: Seed[] = [
      ...Array.from({ length: 12 }, (_, index) => ({
        content: `${stamp} short note ${index}`,
        mine: index % 2 === 1,
      })),
      { content: `${stamp} my answer`, mine: true, dayId },
    ];
    const lastTwo = [seeds[11].content, seeds[12].content];
    await seedThread(supabaseAdmin, cleanup, seeds);

    await openAt(page, DUO.unfolded, lastTwo[1]);
    const reply = page.getByTestId('love-note-message').filter({ hasText: lastTwo[1] });
    await expect(reply.getByTestId('note-reply-box')).toBeVisible();

    // THEN: the reply sits a margin below the note before it, and its bubble
    // ends 40px above the text field, with no room kept for a longer box
    await expect(async () => {
      const { notes, fieldTop } = await layout(page, lastTwo);
      const [gap] = gapsBetween(notes);
      expectNear(gap, NOTE_MARGIN);
      expectNear(fieldTop - notes[1].bubbleBottom, LAST_BUBBLE_TO_FIELD);
    }).toPass();
  });

  test('[P1] folded: a long note that wraps does not run into the notes around it', async ({
    page,
    supabaseAdmin,
    cleanup,
  }) => {
    const stamp = randomUUID().slice(0, 8);
    const sentence = 'I keep thinking about our trip and every little thing we did. ';
    const long = `${stamp} ${sentence.repeat(7).trim()}`;
    const seeds: Seed[] = [
      ...Array.from({ length: 8 }, (_, index) => ({
        content: `${stamp} before ${index}`,
        mine: index % 2 === 0,
      })),
      { content: long, mine: false },
      { content: `${stamp} after the long one`, mine: true },
    ];
    const around = [seeds[7].content, long, seeds[9].content];
    await seedThread(supabaseAdmin, cleanup, seeds);

    await openAt(page, DUO.folded, seeds[9].content);

    // The premise: on this screen the long note wraps well past a few lines
    const longText = page.getByTestId('love-note-text').filter({ hasText: stamp + ' I keep' });
    expect((await longText.boundingBox())?.height ?? 0).toBeGreaterThan(150);

    // THEN: the long note ends a margin above the next note rather than
    // running into it, and starts a margin below the one before
    await expect(async () => {
      const { notes } = await layout(page, around);
      const [aboveLong, belowLong] = gapsBetween(notes);
      for (const gap of [belowLong, aboveLong]) expectNear(gap, NOTE_MARGIN);
    }).toPass();
  });

  /** Two animation frames: a wheel's scroll and the rows it brings have rendered. */
  const frames = (page: Page) =>
    page.evaluate(
      () =>
        new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
    );

  for (const where of ['at the top', 'a few rows below the top'] as const) {
    test(`[P1] loading older notes keeps the reader's note where it was, ${where}`, async ({
      page,
      supabaseAdmin,
      cleanup,
    }) => {
      const stamp = randomUUID().slice(0, 8);
      // More than one page (50), the older notes of mixed lengths, so measured
      // heights differ from any guess
      const seeds: Seed[] = Array.from({ length: 60 }, (_, index) => ({
        content:
          index < 10
            ? `${stamp} older ${index} ${'and then some more words '.repeat(index % 4)}`.trim()
            : `${stamp} page ${index}`,
        mine: index % 2 === 0,
      }));
      await seedThread(supabaseAdmin, cleanup, seeds);

      // Hold the older page until the reader's place is recorded
      let release!: () => void;
      const released = new Promise<void>((resolve) => (release = resolve));
      let asked = false;
      // playwright-utils deviation: interceptNetworkCall cannot hold a request until the test
      // releases it.
      await page.route(LOVE_NOTES_READ, async (route) => {
        if (!route.request().url().includes('created_at=lt.')) return route.continue();
        asked = true;
        await released;
        return route.continue();
      });

      await openAt(page, DUO.unfolded, seeds[59].content);
      const list = page.getByTestId('virtualized-list').locator('[role="list"]');
      await list.hover();

      // WHEN: the reader scrolls up until the list asks for the older page: all
      // the way to the top, or only as far as it takes, which leaves them a few
      // rows below the top (the loader asks within 10 rows of it)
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

      // The first note row wholly in view. Its row, which react-window places:
      // the bubble inside it rises into place as it first mounts.
      const anchorText = await list.evaluate((el) => {
        const top = el.getBoundingClientRect().top;
        const row = [...el.querySelectorAll<HTMLElement>('[aria-posinset]')]
          .filter((r) => r.querySelector('[data-testid="love-note-text"]'))
          .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
          .find((r) => r.getBoundingClientRect().top >= top);
        return row?.querySelector('[data-testid="love-note-text"]')?.textContent ?? '';
      });
      expect(anchorText, 'premise: a note is in view').toContain(stamp);
      const anchor = page.locator('[aria-posinset]').filter({ hasText: anchorText });
      const before = (await anchor.boundingBox())!.y;
      const threadHeight = () =>
        page.getByTestId('thread-height').evaluate((el) => (el as HTMLElement).offsetHeight);
      const heightBefore = await threadHeight();

      // AND: the older page lands
      const olderPage = page.waitForResponse(
        (response) =>
          response.url().includes('love_notes_visible') &&
          response.url().includes('created_at=lt.')
      );
      release();
      expect((await olderPage).status()).toBe(200);
      await expect
        .poll(() => page.evaluate(() => window.__APP_STORE__?.getState().notes.length))
        .toBeGreaterThanOrEqual(60);
      // The thread has rendered the older notes above the reader
      await expect.poll(threadHeight).toBeGreaterThan(heightBefore);

      // THEN: the note the reader was on has not moved
      await expect(async () => {
        const after = (await anchor.boundingBox())!.y;
        expect(Math.abs(after - before)).toBeLessThanOrEqual(TOLERANCE);
      }).toPass();
    });
  }
});
