/**
 * E2E: the edit field opens and closes like Apple Messages (epic 18, story 3).
 *
 * At a phone's size, 390x844:
 *
 * 1. E18-REQ-21: on Edit the bubble widens from its own width to the row's
 *    content width over several frames, never narrowing on the way; when the
 *    field closes (Cancel, an accepted save, the server's too-late refusal)
 *    it narrows from the field's width to the width the bubble takes for the
 *    words it now shows, never widening on the way.
 * 2. E18-REQ-22: with Reduce Motion asked for, the same three closes and the
 *    opening keep one width on every frame while the bubble's opacity rises.
 * 3. E18-REQ-25: the open field has focus, with the caret after the last
 *    character.
 * 4. E18-REQ-27: opened and cancelled on the topmost wholly visible note, a
 *    note in the middle of the view and the newest note, the edited note is in
 *    the thread's view after each, and after the close the first wholly
 *    visible note and the note two above the edited one are where they were;
 *    opened on one of my notes that straddles the bottom edge of the view, the
 *    thread moves until the whole field is in view.
 * 5. INV-4: the sender opens the field, cancels, opens it again and saves with
 *    the partner's thread open; the partner's bell lines, unread marks and
 *    vibrations are as they were, read after the edit shows on its thread.
 *
 * Frames: the page clock is installed before the first navigation (the hold
 * ends with `page.clock.runFor`), and Playwright's clock fakes
 * `requestAnimationFrame`. Before the action that starts a change of width the
 * clock is paused (`pauseClock`), so the bubble moves only as the spec steps
 * it a frame at a time (`sampleBubbleWidths`); the bubble carries
 * `data-animating` from the first frame to the last, the positive signal that
 * the frames read belong to the animation.
 *
 * Test data: notes of THIS worker's pair (`resolveOwnPair`), deleted at
 * teardown. Nothing links, unlinks or resets an account.
 */
import { randomUUID } from 'node:crypto';
import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import {
  clockAnchor,
  resolveOwnPair,
  waitClearOfDailyTurns,
  waitClearOfReminderTicks,
} from '../../support/helpers/events';
import { letFramesPass } from '../../support/helpers/first-frames';
import {
  bubbleOf,
  bubbleSettled,
  cancelEdit,
  EDIT_TOO_LATE,
  editField,
  editingBubble,
  editMenu,
  editMenuItem,
  noteInStore,
  noteRow,
  openEdit,
  pauseClock,
  pressAndHold,
  sampleBubbleWidths,
  saveEdit,
  seedOwnNoteAt,
  type BubbleFrame,
} from '../../support/helpers/love-notes-edit';
import { noteText, openingSettled } from '../../support/helpers/love-notes-first-frame';
import {
  countPartnerAlerts,
  openPartnerNotes,
  partnerAlertsSettled,
  senderEdits,
  type PartnerAlerts,
  type PartnerFixtures,
} from '../../support/helpers/love-notes-partner';
import {
  frames,
  seedThread,
  threadScroller,
  TOLERANCE,
  type Seed,
} from '../../support/helpers/love-notes-thread';
import { LOVE_NOTE_EDIT } from '../../support/helpers/reads';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

const PHONE = { width: 390, height: 844 };
const MINUTE = 60_000;
/** Frames read for one change of width: past its 0.25 s at 16 ms a frame. */
const SAMPLED_FRAMES = 24;
/** Sub-pixel layout. */
const SUBPIXEL = 0.5;
/** Frames whose width lies strictly between the start and the end. */
const FRAMES_BETWEEN = 3;

type Mode = 'full' | 'reduce';

/** The width of `locator`'s box. */
async function widthOf(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  expect(box, 'premise: the element is on screen').not.toBeNull();
  return box!.width;
}

/** The row's content width: the note's row less its side padding, the width the field fills. */
function rowContentWidth(page: Page, key: string): Promise<number> {
  return noteRow(page, key).evaluate((row) => {
    const style = getComputedStyle(row);
    return row.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  });
}

/** The widths read, for a failure message. */
const widthsOf = (samples: BubbleFrame[]) => samples.map((s) => s.width.toFixed(1)).join(', ');

/**
 * `samples` go from `from` to `to` over several frames, every step in one
 * direction, and end at `to` with the animation over.
 */
function expectWidthChange(samples: BubbleFrame[], from: number, to: number) {
  const widths = samples.map((sample) => sample.width);
  expect(samples[0].animating, 'premise: the change of width has started').toBe(true);
  expect(widths[0], `it starts at ${from.toFixed(1)} (${widthsOf(samples)})`).toBeCloseTo(from, 0);
  const [low, high] = from < to ? [from, to] : [to, from];
  const between = widths.filter((width) => width > low + SUBPIXEL && width < high - SUBPIXEL);
  expect(
    between.length,
    `at least ${FRAMES_BETWEEN} frames between ${from.toFixed(1)} and ${to.toFixed(1)} (${widthsOf(samples)})`
  ).toBeGreaterThanOrEqual(FRAMES_BETWEEN);
  widths.slice(1).forEach((width, index) => {
    if (from < to) {
      expect(width, `never narrows on the way (${widthsOf(samples)})`).toBeGreaterThanOrEqual(
        widths[index] - 0.01
      );
    } else {
      expect(width, `never widens on the way (${widthsOf(samples)})`).toBeLessThanOrEqual(
        widths[index] + 0.01
      );
    }
  });
  expect(samples.at(-1)!.animating, 'the change of width has ended').toBe(false);
  expect(widths.at(-1)!, `it ends at ${to.toFixed(1)} (${widthsOf(samples)})`).toBeCloseTo(to, 0);
}

/** `samples` keep `width` on every frame while their opacity rises to 1. */
function expectFade(samples: BubbleFrame[], width: number) {
  expect(samples[0].animating, 'premise: the fade has started').toBe(true);
  for (const sample of samples) {
    expect(sample.width, `one width on every frame (${widthsOf(samples)})`).toBeCloseTo(width, 1);
  }
  const opacities = samples.map((sample) => sample.opacity);
  expect(opacities[0], 'it starts faded').toBeLessThan(1);
  expect(
    opacities.filter((opacity) => opacity > 0 && opacity < 1).length,
    `it fades in over several frames (${opacities.join(', ')})`
  ).toBeGreaterThanOrEqual(FRAMES_BETWEEN);
  opacities.slice(1).forEach((opacity, index) => {
    expect(opacity, 'the opacity never falls').toBeGreaterThanOrEqual(opacities[index]);
  });
  expect(samples.at(-1)!.animating, 'the fade has ended').toBe(false);
  expect(opacities.at(-1)).toBe(1);
}

/** The close of the field, as `mode` plays it: narrowing from `from` to `to`, or a fade at `to`. */
function expectClose(mode: Mode, samples: BubbleFrame[], from: number, to: number) {
  if (mode === 'full') expectWidthChange(samples, from, to);
  else expectFade(samples, to);
}

/** The bubble of the note composed with `key`, not being edited. */
const closedBubble = (page: Page, key: string) =>
  noteRow(page, key).locator('[data-testid="love-note-bubble"]:not([data-editing])');

/** Open Love Notes and wait until the note carrying `content` shows. */
async function openThread(page: Page, content: string) {
  await page.goto('/notes');
  await expect(noteText(page, content)).toBeVisible();
}

for (const mode of ['full', 'reduce'] as const) {
  test.describe(`The edit field's ${mode === 'full' ? 'widening and narrowing' : 'fade under Reduce Motion'} at 390x844`, () => {
    test.use({ reducedMotion: mode === 'reduce' ? 'reduce' : 'no-preference' });

    let stamp: string;

    test.beforeEach(async ({ page }) => {
      await dismissWelcomeSplash(page);
      await page.setViewportSize(PHONE);
      stamp = `MO-${randomUUID().slice(0, 6)}`;
    });

    test(`[P1] ${mode === 'full' ? 'E18-REQ-21' : 'E18-REQ-22'}: the field opens, and closes on Cancel (${mode})`, async ({
      page,
      supabaseAdmin,
      cleanup,
    }) => {
      const content = `${stamp} short`;
      const { key } = await seedOwnNoteAt(supabaseAdmin, cleanup, {
        content,
        createdAt: new Date(Date.now() - MINUTE),
      });
      await page.clock.install({ time: clockAnchor() });
      await openThread(page, content);
      const bubbleWidth = await widthOf(bubbleOf(page, content));
      const rowWidth = await rowContentWidth(page, key);
      expect(bubbleWidth, 'premise: a one-line bubble is narrower than the row').toBeLessThan(
        rowWidth - 50
      );

      // WHEN: Edit is chosen
      await pressAndHold(page, bubbleOf(page, content));
      await expect(editMenu(page)).toBeVisible();
      await pauseClock(page);
      await editMenuItem(page).click();
      await expect(editField(page)).toHaveValue(content);

      // THEN: the bubble widens from its own width to the row's, or fades in at the row's
      const opening = await sampleBubbleWidths(page, editingBubble(page), SAMPLED_FRAMES);
      if (mode === 'full') expectWidthChange(opening, bubbleWidth, rowWidth);
      else expectFade(opening, rowWidth);
      const fieldWidth = await widthOf(editingBubble(page));

      // WHEN: Cancel
      await cancelEdit(page).click();
      await expect(editField(page)).toHaveCount(0);

      // THEN: the field narrows back to the bubble's width, or the bubble fades in at it
      const closing = await sampleBubbleWidths(page, closedBubble(page, key), SAMPLED_FRAMES);
      expectClose(mode, closing, fieldWidth, bubbleWidth);
      await page.clock.resume();
      expect(await widthOf(bubbleOf(page, content)), 'the bubble keeps its width').toBeCloseTo(
        bubbleWidth,
        0
      );
    });

    test(`[P1] ${mode === 'full' ? 'E18-REQ-21' : 'E18-REQ-22'}: an accepted save closes the field to the width of the new words (${mode})`, async ({
      page,
      supabaseAdmin,
      cleanup,
      interceptNetworkCall,
    }) => {
      const content = `${stamp} a note whose words get shorter`;
      // Found by its row's key, so the words need not carry the stamp
      const edited = 'Okay';
      const { id, key } = await seedOwnNoteAt(supabaseAdmin, cleanup, {
        content,
        createdAt: new Date(Date.now() - MINUTE),
      });
      await page.clock.install({ time: clockAnchor() });
      await openThread(page, content);
      const before = await widthOf(bubbleOf(page, content));
      await openEdit(page, content);
      const fieldWidth = await widthOf(editingBubble(page));
      await editField(page).fill(edited);

      // WHEN: the save is accepted
      await pauseClock(page);
      const saved = interceptNetworkCall({ method: 'POST', url: LOVE_NOTE_EDIT });
      await saveEdit(page).click();
      expect((await saved).status).toBe(200);
      await expect(editField(page)).toHaveCount(0);
      await expect(noteRow(page, key).getByTestId('love-note-text')).toHaveText(edited);

      // THEN: the field narrows to the width the new words take, or fades in at it
      const closing = await sampleBubbleWidths(page, closedBubble(page, key), SAMPLED_FRAMES);
      await page.clock.resume();
      await bubbleSettled(page);
      const after = await widthOf(closedBubble(page, key));
      expect(after, 'premise: the new words take a narrower bubble').toBeLessThan(before - 20);
      expectClose(mode, closing, fieldWidth, after);
      expect((await noteInStore(page, id))?.content).toBe(edited);
    });

    test(
      `[P1] ${mode === 'full' ? 'E18-REQ-21' : 'E18-REQ-22'}: the server's too-late refusal closes the field to the old words' width (${mode})`,
      { annotation: [{ type: 'skipNetworkMonitoring' }] },
      async ({ page, supabaseAdmin, cleanup, interceptNetworkCall }) => {
        const content = `${stamp} stored twenty minutes ago`;
        const storedAt = new Date(Date.now() - 20 * MINUTE);
        const { key } = await seedOwnNoteAt(supabaseAdmin, cleanup, {
          content,
          createdAt: storedAt,
        });
        // The page's clock a minute after the stored time: Edit is still offered
        await page.clock.install({ time: new Date(storedAt.getTime() + MINUTE) });
        await openThread(page, content);
        const before = await widthOf(bubbleOf(page, content));
        await openEdit(page, content);
        const fieldWidth = await widthOf(editingBubble(page));
        await editField(page).fill(`${stamp} too late`);

        // WHEN: the server refuses the save as too late (LN001)
        await pauseClock(page);
        const refusal = interceptNetworkCall({ method: 'POST', url: LOVE_NOTE_EDIT });
        await saveEdit(page).click();
        const answer = await refusal;
        expect(answer.status).toBe(400);
        expect(answer.responseJson).toMatchObject({ code: 'LN001' });
        await expect(page.getByTestId('notes-error-banner')).toHaveText(EDIT_TOO_LATE);
        await expect(editField(page)).toHaveCount(0);
        await expect(noteRow(page, key).getByTestId('love-note-text')).toHaveText(content);

        // THEN: the field narrows back to the old words' width, or the bubble fades in at it
        const closing = await sampleBubbleWidths(page, closedBubble(page, key), SAMPLED_FRAMES);
        expectClose(mode, closing, fieldWidth, before);
        await page.clock.resume();
      }
    );
  });
}

test.describe('The open edit field', () => {
  test.beforeEach(async ({ page }) => {
    await dismissWelcomeSplash(page);
    await page.setViewportSize(PHONE);
    await page.clock.install({ time: clockAnchor() });
  });

  test('[P1] E18-REQ-25: the field has focus with the caret after the last character', async ({
    page,
    supabaseAdmin,
    cleanup,
  }) => {
    const content = `E2E-EDIT-CARET-${randomUUID().slice(0, 8)} the caret goes after this`;
    await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content,
      createdAt: new Date(Date.now() - MINUTE),
    });
    await openThread(page, content);

    await pressAndHold(page, bubbleOf(page, content));
    await expect(editMenu(page)).toBeVisible();
    await editMenuItem(page).click();
    await expect(editField(page)).toHaveValue(content);

    const caret = () =>
      editField(page).evaluate((field: HTMLTextAreaElement) => ({
        focused: document.activeElement === field,
        start: field.selectionStart,
        end: field.selectionEnd,
      }));
    const end = { focused: true, start: content.length, end: content.length };
    expect(await caret(), 'focused, the caret after the last character').toEqual(end);
    await bubbleSettled(page);
    expect(await caret(), 'still so once the field has widened').toEqual(end);
  });

  test('[P1] E18-REQ-27: the edited note stays in view, and the notes around it come back to their places', async ({
    page,
    supabaseAdmin,
    cleanup,
  }) => {
    // Short enough to be one line in any bubble
    const stamp = `PL-${randomUUID().slice(0, 6)}`;
    // One-line notes, every second one mine, the newest mine; enough to scroll
    const seeds: Seed[] = Array.from({ length: 24 }, (_, index) => ({
      content: `${stamp} n${String(index).padStart(2, '0')}`,
      mine: index % 2 === 1,
    }));
    const mine = new Set(seeds.filter((seed) => seed.mine).map((seed) => seed.content));
    await seedThread(supabaseAdmin, cleanup, seeds);
    const newest = seeds[23].content;
    await page.goto('/notes');
    // The opening has finished: the thread rests at its newest note
    await openingSettled(page, newest);

    const positions: { name: string; pick: (rows: RowInView[]) => RowInView | undefined }[] = [
      {
        name: 'the topmost wholly visible note',
        pick: (rows) => rows.find((r) => mine.has(r.text)),
      },
      {
        name: 'a note in the middle of the view',
        pick: (rows) => rows.filter((r) => mine.has(r.text))[Math.floor(rows.length / 4)],
      },
      { name: 'the newest note', pick: (rows) => rows.find((r) => r.text === newest) },
    ];

    for (const position of positions) {
      const rows = await rowsWhollyInView(page, stamp);
      const target = position.pick(rows);
      expect(target, `premise: ${position.name} is mine and wholly in view`).toBeDefined();
      const index = rows.findIndex((row) => row.text === target!.text);
      const firstInView = rows[0];
      const twoAbove = index >= 2 ? rows[index - 2] : undefined;

      // WHEN: the field opens on it
      await openEdit(page, target!.text);

      // THEN: the edited note is in the thread's view
      await expectInView(page, editingBubble(page), `${position.name}, open`);

      // WHEN: the field is cancelled
      await cancelEdit(page).click();
      await expect(editField(page)).toHaveCount(0);
      await bubbleSettled(page);

      // THEN: the note is in view, and the notes around it are where they were
      await expectInView(page, bubbleOf(page, target!.text), `${position.name}, closed`);
      await expect(async () => {
        const now = await rowTops(page, [firstInView.text, ...(twoAbove ? [twoAbove.text] : [])]);
        expect(
          Math.abs(now[0] - firstInView.top),
          `${position.name}: the first note in view is back in its place`
        ).toBeLessThanOrEqual(TOLERANCE);
        if (twoAbove) {
          expect(
            Math.abs(now[1] - twoAbove.top),
            `${position.name}: the note two above it is back in its place`
          ).toBeLessThanOrEqual(TOLERANCE);
        }
      }).toPass();
    }
  });
});

test.describe('The open edit field on a note half out of view', () => {
  test.beforeEach(async ({ page }) => {
    await dismissWelcomeSplash(page);
    await page.setViewportSize(PHONE);
    await page.clock.install({ time: clockAnchor() });
  });

  test('[P1] E18-REQ-27: opened on a note straddling the bottom of the view, the field comes wholly into view', async ({
    page,
    supabaseAdmin,
    cleanup,
  }) => {
    // Short enough to be one line in any bubble
    const stamp = `PB-${randomUUID().slice(0, 6)}`;
    const seeds: Seed[] = Array.from({ length: 24 }, (_, index) => ({
      content: `${stamp} n${String(index).padStart(2, '0')}`,
      mine: index % 2 === 1,
    }));
    const mine = seeds.filter((seed) => seed.mine).map((seed) => seed.content);
    await seedThread(supabaseAdmin, cleanup, seeds);
    const newest = seeds[23].content;
    await page.goto('/notes');
    await openingSettled(page, newest);

    // GIVEN: the reader scrolls up until one of my notes, not the newest, has
    // its bubble's middle in view and its bottom below the view's bottom
    await threadScroller(page).hover();
    let target = '';
    for (let step = 0; step < 60 && !target; step++) {
      await page.mouse.wheel(0, -15);
      await frames(page);
      target = await bubbleStraddlingBottom(
        page,
        mine.filter((text) => text !== newest)
      );
    }
    expect(target, 'premise: one of my notes straddles the bottom of the view').not.toBe('');

    // WHEN: the field opens on it
    await openEdit(page, target);

    // THEN: the whole field is inside the thread's view
    await expect(async () => {
      await expectInView(page, editingBubble(page), 'the note half out of view, open');
    }).toPass();
  });
});

/**
 * The text of the note among `texts` whose bubble straddles the bottom of the
 * thread's view: its middle in view, so a press reaches it, and its bottom out
 * of view. Empty when none does.
 */
function bubbleStraddlingBottom(page: Page, texts: string[]): Promise<string> {
  return threadScroller(page).evaluate((scroller, wanted) => {
    const view = scroller.getBoundingClientRect();
    for (const message of scroller.querySelectorAll<HTMLElement>(
      '[data-testid="love-note-message"]'
    )) {
      const text = message.querySelector('[data-testid="love-note-text"]')?.textContent ?? '';
      const bubble = message.querySelector('[data-testid="love-note-bubble"]');
      if (!bubble || !wanted.includes(text)) continue;
      const box = bubble.getBoundingClientRect();
      if (box.top + box.height / 2 < view.bottom - 2 && box.bottom > view.bottom + 2) return text;
    }
    return '';
  }, texts);
}

/** A note's row wholly inside the thread's view: its text and its top. */
interface RowInView {
  text: string;
  top: number;
}

/** The rows of this test's notes wholly inside the thread's view, top first. */
function rowsWhollyInView(page: Page, stamp: string): Promise<RowInView[]> {
  return threadScroller(page).evaluate((scroller, wanted) => {
    const view = scroller.getBoundingClientRect();
    return [...scroller.querySelectorAll<HTMLElement>('[data-item-index]')]
      .map((row) => ({
        text: row.querySelector('[data-testid="love-note-text"]')?.textContent ?? '',
        box: row.getBoundingClientRect(),
      }))
      .filter(
        ({ text, box }) =>
          text.startsWith(wanted) && box.top >= view.top && box.bottom <= view.bottom
      )
      .sort((a, b) => a.box.top - b.box.top)
      .map(({ text, box }) => ({ text, top: box.top }));
  }, stamp);
}

/** The tops of the rows of the notes whose texts are `texts`, in that order. */
function rowTops(page: Page, texts: string[]): Promise<number[]> {
  return threadScroller(page).evaluate((scroller, wanted) => {
    const rows = [...scroller.querySelectorAll<HTMLElement>('[data-item-index]')];
    return wanted.map((text) => {
      const row = rows.find(
        (r) => r.querySelector('[data-testid="love-note-text"]')?.textContent === text
      );
      return row ? row.getBoundingClientRect().top : Number.NaN;
    });
  }, texts);
}

/** `locator`'s box lies inside the thread's view. */
async function expectInView(page: Page, locator: Locator, what: string) {
  const view = await threadScroller(page).boundingBox();
  const box = await locator.boundingBox();
  expect(box, `${what}: the note is drawn`).not.toBeNull();
  expect(box!.y, `${what}: its top is in view`).toBeGreaterThanOrEqual(view!.y - SUBPIXEL);
  expect(box!.y + box!.height, `${what}: its bottom is in view`).toBeLessThanOrEqual(
    view!.y + view!.height + SUBPIXEL
  );
}

test.describe("The partner's device during an edit", () => {
  // Two sessions, each opening Love Notes, and the sender's two openings
  test.describe.configure({ timeout: 120_000 });

  test("[P0] INV-4: opening, cancelling and saving the field changes none of the partner's bell lines or unread marks, and does not vibrate", async ({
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
    await dismissWelcomeSplash(page);
    await page.setViewportSize(PHONE);
    await page.clock.install({ time: clockAnchor() });
    const fixtures: PartnerFixtures = {
      browser,
      baseURL,
      authOptions,
      partnerUserIdentifier,
      partnerAuthToken,
      cleanup,
    };
    const { partnerId } = await resolveOwnPair(supabaseAdmin);
    const stamp = `E2E-EDIT-MOTION-INV4-${randomUUID().slice(0, 8)}`;
    const sent = `${stamp} as sent`;
    const edited = `${stamp} as edited`;
    const { id } = await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content: sent,
      createdAt: new Date(Date.now() - MINUTE),
    });

    // GIVEN: the partner's thread is open, its vibrations and read marks counted
    let alerts!: PartnerAlerts;
    const { partnerPage } = await openPartnerNotes(fixtures, {
      prepare: async (partner) => {
        await dismissWelcomeSplash(partner);
        alerts = await countPartnerAlerts(partner);
      },
    });
    await openingSettled(partnerPage, sent);
    const linesBefore = await partnerAlertsSettled(alerts);
    const marksBefore = { ...alerts.marks };

    // AND: the sender's thread is open
    await page.goto('/notes');
    await openingSettled(page, sent);

    // WHEN: the sender opens the field, cancels, opens it again and saves
    await openEdit(page, sent);
    await cancelEdit(page).click();
    await expect(editField(page)).toHaveCount(0);
    await bubbleSettled(page);
    await senderEdits(page, interceptNetworkCall, sent, edited, { broadcastTo: partnerId });
    await bubbleSettled(page);

    // AND: the partner's thread shows the edit
    await expect(noteText(partnerPage, edited)).toBeVisible();
    await expect.poll(async () => (await noteInStore(partnerPage, id))?.content).toBe(edited);
    await letFramesPass(partnerPage, 30);

    // THEN: the partner's bell lines, read marks and vibrations are as they were
    expect(await alerts.bellLines(), "the partner's bell lines").toEqual(linesBefore);
    expect(alerts.marks, 'no love-notes or bell read mark').toEqual(marksBefore);
    expect(await alerts.vibrations(), 'no vibration on the partner').toBe(0);
  });
});
