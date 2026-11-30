/**
 * E2E: Love Notes rows are as tall as the notes in them
 *
 * Each note's row used to be a height guessed from its length, and the note
 * sat at the top of it: a one-line note left the rest of its guess empty
 * under it, so the newest bubble ended far above the composer (about 87px on
 * the iPhone Duo unfolded, 45px folded), and a long note on the narrow folded
 * screen ran past its guess into the next note. The thread now runs on
 * react-virtuoso, which measures every row, and keeps a set space under the
 * newest note so its bubble ends 40px above the text field, as in iOS Messages.
 *
 * Measured at the Duo's two sizes with its 84pt side column on the right.
 */
import { randomUUID } from 'node:crypto';
import { test, expect } from '../../support/merged-fixtures';
import {
  clearPairDays,
  readPairDayIdsByDate,
  seedPairDays,
} from '../../support/factories/daily-question';
import { resolveWorkerPairIds } from '../../support/factories/events';
import { isoDateDaysFromNow, waitClearOfDailyTurns } from '../../support/helpers/events';
import { installFakeKeyboard, setKeyboard } from '../../support/helpers/keyboard';
import {
  DUO,
  expectNear,
  gapsBetween,
  LAST_BUBBLE_TO_FIELD,
  layout,
  NOTE_MARGIN,
  olderPageShift,
  openAt,
  seedThread,
  TOLERANCE,
  type Seed,
} from '../../support/helpers/love-notes-thread';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

/** A keyboard taller than the dock's clearance, as the Duo's split keyboard is. */
const KEYBOARD_HEIGHT = 300;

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

      // THEN: the field is above the keyboard, the newest bubble still 40px above it.
      // Only the newest note is measured: the keyboard leaves room for two, and
      // the list draws only the notes in view.
      const keyboardTop = DUO[form].height - KEYBOARD_HEIGHT;
      await expect(async () => {
        const { notes, fieldTop, fieldBottom } = await layout(page, [lastFour[3]]);
        expect(fieldBottom).toBeLessThanOrEqual(keyboardTop);
        expectNear(fieldTop - notes[0].bubbleBottom, LAST_BUBBLE_TO_FIELD);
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

      const { before, after } = await olderPageShift(page, {
        where,
        stamp,
        total: seeds.length,
        open: () => openAt(page, DUO.unfolded, seeds[59].content),
      });

      // THEN: the note the reader was on has not moved
      expect(Math.abs(after - before)).toBeLessThanOrEqual(TOLERANCE);
    });
  }
});
