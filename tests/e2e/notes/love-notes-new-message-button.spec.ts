/**
 * E2E: the "New message" button keeps its size and place at a phone's size
 * (epic 19, story 1, E19-REQ-07 and E19-REQ-30).
 *
 * At 390x844, a partner's note arrives over the couple's Realtime topic while
 * the reader is scrolled up, so the button shows: once with no field open, and
 * once with an edit field open, with the on-screen keyboard down and up (the
 * stand-in keyboard, `installFakeKeyboard`, raised 300 px as
 * `love-notes-edit-keyboard.spec.ts` raises it). In each, once its entrance
 * has settled, the button is as tall and as far above the composer as it was
 * on `main` before the thread's list changed (`0cab9494`, measured the same
 * way on 2026-12-05: 36 px, 32 px), and as wide as its label plus the 56 px
 * its padding, gap and arrow take, as it was there (the label's own width is
 * the machine's font's: 94.5 px on the Mac it was measured on, 96 px on CI's
 * Linux), within 1 px; it is inside the screen, inside the safe areas, and
 * above the dock.
 *
 * Clocks: the edit cases install the page clock at `clockAnchor()`, behind
 * real time, for the hold that opens the field; the notes are stored seconds
 * before real time, inside the 15 minutes an edit is offered for. Test data:
 * notes of THIS worker's pair, deleted at teardown.
 */
import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import type { TypedSupabaseClient } from '../../support/factories';
import { clockAnchor, resolveOwnPair } from '../../support/helpers/events';
import { installFakeKeyboard, setKeyboard } from '../../support/helpers/keyboard';
import { openEdit } from '../../support/helpers/love-notes-edit';
import { openingSettled } from '../../support/helpers/love-notes-first-frame';
import { openNotesUntilSubscribed } from '../../support/helpers/love-notes-partner';
import {
  firstNoteInView,
  frames,
  seedThread,
  TOLERANCE,
  type Seed,
} from '../../support/helpers/love-notes-thread';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

const PHONE = { width: 390, height: 844 };
const KEYBOARD_HEIGHT = 300;
/**
 * The button on `main` before the move, at 390x844. `aroundLabel` is its
 * width without its label: 16 px of padding each side, an 8 px gap and the
 * 16 px arrow.
 */
const BUTTON = { height: 36, aroundLabel: 56, gapToComposer: 32 };
/** Sub-pixel layout. */
const PIXEL = 1;

/**
 * The partner's note `content` reaches the reader's thread live: stored, then
 * broadcast on the reader's topic, as the partner's send does.
 */
async function partnerNoteArrives(supabaseAdmin: TypedSupabaseClient, content: string) {
  const { userId, partnerId } = await resolveOwnPair(supabaseAdmin);
  const { data: row, error } = await supabaseAdmin
    .from('love_notes')
    .insert({ from_user_id: partnerId, to_user_id: userId, content, idempotency_key: randomUUID() })
    .select('*')
    .single();
  expect(error).toBeNull();
  const channel = supabaseAdmin.channel(`love-notes:${userId}`, { config: { private: true } });
  try {
    await channel.httpSend('new_message', { message: row });
  } finally {
    await supabaseAdmin.removeChannel(channel);
  }
}

/** Seed this test's notes, every second one mine, and delete them and any arrival at teardown. */
async function seedNotes(
  supabaseAdmin: TypedSupabaseClient,
  cleanup: Parameters<typeof seedThread>[1],
  stamp: string
): Promise<Seed[]> {
  const seeds: Seed[] = Array.from({ length: 30 }, (_, index) => ({
    content: `${stamp} n${String(index).padStart(2, '0')}`,
    mine: index % 2 === 1,
  }));
  await seedThread(supabaseAdmin, cleanup, seeds);
  cleanup.defer('delete the note that arrived', async () => {
    const { error } = await supabaseAdmin
      .from('love_notes')
      .delete()
      .eq('content', `${stamp} arrived`);
    if (error) throw error;
  });
  return seeds;
}

/** Wheel `page`'s thread up by `distance` px, then let the rows settle. */
async function scrollThreadUp(page: Page, distance: number) {
  await page.getByTestId('virtualized-list').hover();
  await page.mouse.wheel(0, -distance);
  for (let frame = 0; frame < 12; frame++) await frames(page);
}

/**
 * The button's box, its label's width, the composer's top, the dock's top and
 * the safe-area insets.
 */
function measureButton(page: Page) {
  return page.evaluate(() => {
    const button = document
      .querySelector('[data-testid="new-message-indicator"]')!
      .getBoundingClientRect();
    const label = document
      .querySelector('[data-testid="new-message-indicator"] span')!
      .getBoundingClientRect().width;
    const composer = document.querySelector('[data-testid="message-composer"]')!;
    const dock = document.querySelector('[data-testid="nav-dock"]')?.getBoundingClientRect();
    const probe = document.createElement('div');
    probe.style.cssText =
      'position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
    document.body.appendChild(probe);
    const inset = getComputedStyle(probe);
    const safe = {
      top: parseFloat(inset.paddingTop),
      right: parseFloat(inset.paddingRight),
      bottom: parseFloat(inset.paddingBottom),
      left: parseFloat(inset.paddingLeft),
    };
    probe.remove();
    return {
      button: {
        top: button.top,
        bottom: button.bottom,
        left: button.left,
        right: button.right,
        height: button.height,
        width: button.width,
      },
      label,
      composerTop: composer.getBoundingClientRect().top,
      dockTop: dock?.top ?? null,
      safe,
      screen: { width: window.innerWidth, height: window.innerHeight },
    };
  });
}

/**
 * The button shows, settled, at its size and place on `main`, inside the
 * screen and above the dock.
 */
async function expectButtonAsOnMain(page: Page) {
  const button = page.getByTestId('new-message-indicator');
  await expect(button).toBeVisible();
  // Its entrance (a fade and a rise) has ended
  await expect(button).toHaveCSS('opacity', '1');
  await expect(button).toHaveCSS('transform', /^(none|matrix\(1, 0, 0, 1, -?[\d.]+, 0\))$/);
  const { button: box, label, composerTop, dockTop, safe, screen } = await measureButton(page);

  expect(Math.abs(box.height - BUTTON.height), `height ${box.height}`).toBeLessThanOrEqual(PIXEL);
  expect(
    Math.abs(box.width - (label + BUTTON.aroundLabel)),
    `width ${box.width}, label ${label}`
  ).toBeLessThanOrEqual(PIXEL);
  const gap = composerTop - box.bottom;
  expect(Math.abs(gap - BUTTON.gapToComposer), `gap to the composer ${gap}`).toBeLessThanOrEqual(
    PIXEL
  );
  expect(box.left, 'inside the screen and its left safe area').toBeGreaterThanOrEqual(safe.left);
  expect(box.right, 'inside the screen and its right safe area').toBeLessThanOrEqual(
    screen.width - safe.right
  );
  expect(box.top, 'inside the screen and its top safe area').toBeGreaterThanOrEqual(safe.top);
  expect(box.bottom, 'inside the screen and its bottom safe area').toBeLessThanOrEqual(
    screen.height - safe.bottom
  );
  expect(dockTop, 'premise: the dock is drawn').not.toBeNull();
  expect(box.bottom, 'above the dock').toBeLessThanOrEqual(dockTop!);
}

test.describe('The New message button at 390x844', () => {
  test.beforeEach(async ({ page }) => {
    await dismissWelcomeSplash(page);
    await page.setViewportSize(PHONE);
  });

  test(
    '[P1] E19-REQ-07: scrolled up, a note arrives and the button shows at its size and place',
    async ({ page, supabaseAdmin, cleanup }) => {
      const stamp = `E2E-NEW-MESSAGE-${randomUUID().slice(0, 8)}`;
      const seeds = await seedNotes(supabaseAdmin, cleanup, stamp);
      expect(await openNotesUntilSubscribed(page)).toBe(200);
      await openingSettled(page, seeds[29].content);
      await scrollThreadUp(page, 600);
      await expect(page.getByTestId('new-message-indicator')).toHaveCount(0);

      await partnerNoteArrives(supabaseAdmin, `${stamp} arrived`);

      await expectButtonAsOnMain(page);
    }
  );

  test("[P1] E19-REQ-06: scrolled up, a note arrives and the reader's note stays", async ({
    page,
    supabaseAdmin,
    cleanup,
  }) => {
    // GIVEN: Love Notes opened from a load (not through Back), no field open,
    // the reader scrolled up from the newest note
    const stamp = `E2E-NEW-MESSAGE-STILL-${randomUUID().slice(0, 8)}`;
    const seeds = await seedNotes(supabaseAdmin, cleanup, stamp);
    expect(await openNotesUntilSubscribed(page)).toBe(200);
    await openingSettled(page, seeds[29].content);
    await scrollThreadUp(page, 600);
    const { text: readerOn, row: reader } = await firstNoteInView(page, stamp);
    const before = (await reader.boundingBox())!.y;

    // WHEN: the partner's note arrives live
    await partnerNoteArrives(supabaseAdmin, `${stamp} arrived`);

    // THEN: the button shows, and the note the reader was on has not moved
    await expect(page.getByTestId('new-message-indicator')).toBeVisible();
    for (let frame = 0; frame < 12; frame++) await frames(page);
    const after = (await reader.boundingBox())!.y;
    expect(Math.abs(after - before), `the shift of "${readerOn}", in px`).toBeLessThanOrEqual(
      TOLERANCE
    );
  });

  for (const keyboard of ['down', 'up'] as const) {
    test(`[P1] E19-REQ-30: an edit field open, keyboard ${keyboard}, a note arrives and the button shows at its size and place`, async ({
      page,
      supabaseAdmin,
      cleanup,
    }) => {
      await installFakeKeyboard(page);
      await page.clock.install({ time: clockAnchor() });
      const stamp = `E2E-NEW-MESSAGE-EDIT-${randomUUID().slice(0, 8)}`;
      const seeds = await seedNotes(supabaseAdmin, cleanup, stamp);
      expect(await openNotesUntilSubscribed(page)).toBe(200);
      await openingSettled(page, seeds[29].content);
      await scrollThreadUp(page, 300);
      // A note of mine in view
      await openEdit(page, seeds[23].content);
      if (keyboard === 'up') {
        await setKeyboard(page, KEYBOARD_HEIGHT);
        for (let frame = 0; frame < 12; frame++) await frames(page);
      }
      await expect(page.getByTestId('new-message-indicator')).toHaveCount(0);

      await partnerNoteArrives(supabaseAdmin, `${stamp} arrived`);

      await expectButtonAsOnMain(page);
    });
  }
});
