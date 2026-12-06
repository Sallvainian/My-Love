/**
 * E2E: the open edit field stays above the on-screen keyboard (epic 18,
 * story 3, E18-REQ-26).
 *
 * At a phone's size, 390x844, with the stand-in keyboard (`installFakeKeyboard`,
 * as `love-notes-row-heights.spec.ts` raises it): the field opens on the newest
 * note, and on a note mid-thread, with the thread scrolled up from its end,
 * whose field ends below where the keyboard's top will be (both asserted
 * before the keyboard rises); the keyboard then rises
 * 300 px, and the field's and both buttons' bottom edges end at or above the
 * keyboard's top. The thread moves through the list's own `scrollToIndex`
 * (`align: 'auto'`), asked again on the frame after the list's height changed.
 *
 * Test data: notes of THIS worker's pair (`resolveOwnPair`), deleted at
 * teardown. The page clock is installed at `clockAnchor()`, behind real time,
 * for the hold.
 */
import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import { clockAnchor } from '../../support/helpers/events';
import { installFakeKeyboard, setKeyboard } from '../../support/helpers/keyboard';
import {
  cancelEdit,
  editField,
  FRAME_MS,
  openEdit,
  saveEdit,
} from '../../support/helpers/love-notes-edit';
import { openingSettled } from '../../support/helpers/love-notes-first-frame';
import { seedThread, threadScroller, type Seed } from '../../support/helpers/love-notes-thread';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

const PHONE = { width: 390, height: 844 };
/** A keyboard taller than the dock's clearance, as in `love-notes-row-heights.spec.ts`. */
const KEYBOARD_HEIGHT = 300;
const KEYBOARD_TOP = PHONE.height - KEYBOARD_HEIGHT;
/** Sub-pixel layout. */
const SUBPIXEL = 0.5;

/** The bottom edges of the open field and its two buttons. */
async function fieldBottoms(page: Page) {
  const bottomOf = async (name: string, locator: ReturnType<typeof editField>) => {
    const box = await locator.boundingBox();
    expect(box, `premise: ${name} is on screen`).not.toBeNull();
    return { name, bottom: box!.y + box!.height };
  };
  return Promise.all([
    bottomOf('the field', editField(page)),
    bottomOf('Cancel', cancelEdit(page)),
    bottomOf('Save', saveEdit(page)),
  ]);
}

test.describe('The open edit field and the on-screen keyboard at 390x844', () => {
  test.beforeEach(async ({ page }) => {
    await dismissWelcomeSplash(page);
    await page.setViewportSize(PHONE);
    await installFakeKeyboard(page);
    await page.clock.install({ time: clockAnchor() });
  });

  for (const which of ['the newest note', 'a note mid-thread'] as const) {
    test(`[P1] E18-REQ-26: on ${which}, the field and both buttons stay above the keyboard`, async ({
      page,
      supabaseAdmin,
      cleanup,
    }) => {
      // Short enough to be one line in any bubble
      const stamp = `KB-${randomUUID().slice(0, 6)}`;
      // One-line notes, every second one mine, the newest mine; enough to scroll well up
      const seeds: Seed[] = Array.from({ length: 30 }, (_, index) => ({
        content: `${stamp} n${String(index).padStart(2, '0')}`,
        mine: index % 2 === 1,
      }));
      const mine = seeds.filter((seed) => seed.mine).map((seed) => seed.content);
      await seedThread(supabaseAdmin, cleanup, seeds);
      const newest = seeds[29].content;
      await page.goto('/notes');
      // The opening has finished: the thread rests at its newest note
      await openingSettled(page, newest);

      let target = newest;
      if (which === 'a note mid-thread') {
        // The reader scrolls up from the end: a list away from its end does
        // not follow it when the keyboard shrinks the view, so only the field
        // being kept in view can lift the note above the keyboard
        await threadScroller(page).hover();
        await page.mouse.wheel(0, -300);
        await expect
          .poll(() => distanceFromEnd(page), { message: 'premise: the list is away from its end' })
          .toBeGreaterThan(200);
        // The lowest of my notes wholly in view
        target = await lowestInView(page, mine);
      }

      await openEdit(page, target);
      // The keyboard would cover the field: without a move, it ends below the keyboard's top
      for (const { name, bottom } of await fieldBottoms(page)) {
        expect(
          bottom,
          `premise: ${name} ends below where the keyboard's top will be`
        ).toBeGreaterThan(KEYBOARD_TOP);
      }

      // WHEN: the on-screen keyboard rises
      await setKeyboard(page, KEYBOARD_HEIGHT);

      // THEN: the field and both buttons end at or above the keyboard's top
      await expect(async () => {
        await page.clock.runFor(FRAME_MS);
        for (const { name, bottom } of await fieldBottoms(page)) {
          expect(bottom, `${name} ends above the keyboard`).toBeLessThanOrEqual(
            KEYBOARD_TOP + SUBPIXEL
          );
        }
      }).toPass({ intervals: [50] });
      await expect(editField(page)).toHaveValue(target);
    });
  }
});

/** How far, in px, the thread's view is above the end of the list. */
function distanceFromEnd(page: Page): Promise<number> {
  return threadScroller(page).evaluate(
    (scroller) => scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight
  );
}

/** The text of the lowest note wholly in the thread's view among `texts`. */
async function lowestInView(page: Page, texts: string[]): Promise<string> {
  const text = await threadScroller(page).evaluate((scroller, wanted) => {
    const view = scroller.getBoundingClientRect();
    const rows = [...scroller.querySelectorAll<HTMLElement>('[data-item-index]')]
      .map((row) => ({
        text: row.querySelector('[data-testid="love-note-text"]')?.textContent ?? '',
        box: row.getBoundingClientRect(),
      }))
      .filter(
        ({ text, box }) => wanted.includes(text) && box.top >= view.top && box.bottom <= view.bottom
      )
      .sort((a, b) => b.box.bottom - a.box.bottom);
    return rows[0]?.text ?? '';
  }, texts);
  expect(text, 'premise: one of my notes is wholly in view').not.toBe('');
  return text;
}
