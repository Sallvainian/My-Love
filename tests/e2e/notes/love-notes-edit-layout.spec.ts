/**
 * E2E: where the edit menu, the edit field and the "Edited" caption sit
 * (epic 18, story 1).
 *
 * At a phone's size, 390x844, with a non-zero safe-area inset on all four
 * sides (set through the browser's emulation, as an iPhone reports them), in
 * light and in dark:
 *
 * 1. E18-REQ-34: the menu's Copy and Edit items are at least 44px tall, and the menu is
 *    inside the screen, clear of all four safe areas and above the dock.
 * 2. E18-REQ-23, E18-REQ-24: the open field's two buttons are 44px round, its
 *    text is at least 16px, and field and buttons are inside the screen, clear
 *    of all four safe areas and above the dock.
 * 2a. E18-REQ-21 (story 3): once the field has widened, its bubble spans the
 *    row's content width.
 * 3. E18-REQ-09: after a save the caption reads "<name> · <time> · Edited" on
 *    one line, its own 16px line box, and the remove button beside it is
 *    inside the screen and clear of the caption's text.
 *
 * And beside the iPhone Duo's side column (its folded size, the column on the
 * right), the menu and the field end at the column's edge; and a menu opened
 * unfolded follows its note when the Duo folds, ending at the folded column's
 * edge, also when the column (and its dock) comes after the resize, from the
 * bottom dock (DW-725).
 *
 * Each state saves a screenshot under the test's output folder, for the
 * review to open: the menu, the field half way through its widening and fully
 * open, the field with Save disabled and enabled, and the "Edited" caption,
 * light and dark. The page clock is paused before Edit is chosen, so the
 * half-open picture is taken a set number of frames into the widening.
 *
 * Test data: notes of THIS worker's pair (`resolveOwnPair`), deleted at
 * teardown. The page clock is installed at `clockAnchor()`, behind real time.
 */
import { randomUUID } from 'node:crypto';
import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import { clockAnchor } from '../../support/helpers/events';
import {
  bubbleOf,
  bubbleSettled,
  cancelEdit,
  copyMenuItem,
  editField,
  editingBubble,
  editMenu,
  editMenuItem,
  FRAME_MS,
  noteInStore,
  noteRow,
  pauseClock,
  pressAndHold,
  saveEdit,
  seedOwnNoteAt,
} from '../../support/helpers/love-notes-edit';
import { DUO, emulateSideColumn, SIDE_COLUMN } from '../../support/helpers/love-notes-thread';
import { LOVE_NOTE_EDIT } from '../../support/helpers/reads';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

const PHONE = { width: 390, height: 844 };
/** An iPhone's safe areas, with sides too narrow to make a side column (44px). */
const INSETS = { top: 47, right: 20, bottom: 34, left: 20 };
/** The least a touch target measures, and the least a field's text may be so iOS never zooms. */
const TOUCH = 44;
const FIELD_TEXT = 16;
/** Sub-pixel layout. */
const TOLERANCE = 0.5;
const MINUTE = 60_000;
/** Frames into the 0.25 s widening for the half-open picture: about half way. */
const HALF_OPEN_FRAMES = 7;

type Box = { x: number; y: number; width: number; height: number };

async function boxOf(locator: Locator): Promise<Box> {
  const box = await locator.boundingBox();
  expect(box, 'premise: the element is on screen').not.toBeNull();
  return box!;
}

/** `box` is inside the screen less `insets`, and ends above `floor`. */
function expectClear(
  name: string,
  box: Box,
  screen: { width: number; height: number },
  insets: typeof INSETS,
  floor: number
) {
  expect(box.x, `${name} clears the left safe area`).toBeGreaterThanOrEqual(
    insets.left - TOLERANCE
  );
  expect(box.y, `${name} clears the top safe area`).toBeGreaterThanOrEqual(insets.top - TOLERANCE);
  expect(box.x + box.width, `${name} clears the right safe area`).toBeLessThanOrEqual(
    screen.width - insets.right + TOLERANCE
  );
  expect(box.y + box.height, `${name} clears the bottom safe area`).toBeLessThanOrEqual(
    screen.height - insets.bottom + TOLERANCE
  );
  expect(box.y + box.height, `${name} ends above the dock`).toBeLessThanOrEqual(floor + TOLERANCE);
}

/** Give the page a safe-area inset on every side. Call before it opens. */
async function emulateInsets(page: Page) {
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setSafeAreaInsetsOverride', { insets: INSETS });
}

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`The edit's layout at 390x844 in ${colorScheme}`, () => {
    test.beforeEach(async ({ page }) => {
      await dismissWelcomeSplash(page);
      await page.clock.install({ time: clockAnchor() });
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize(PHONE);
      await emulateInsets(page);
    });

    test(`[P1] E18-REQ-34/23/24/09: the menu, the field and the "Edited" caption fit the screen, clear of the dock and the safe areas (${colorScheme})`, async ({
      page,
      supabaseAdmin,
      cleanup,
      interceptNetworkCall,
    }, testInfo) => {
      const stamp = `E2E-EDIT-LAYOUT-${randomUUID().slice(0, 8)}`;
      const content = `${stamp} a note to edit`;
      const edited = `${stamp} edited`;
      const { id, key } = await seedOwnNoteAt(supabaseAdmin, cleanup, {
        content,
        createdAt: new Date(Date.now() - MINUTE),
      });
      await page.goto('/notes');
      await expect(bubbleOf(page, content)).toBeVisible();
      await expect(page.getByTestId('nav-dock')).toHaveAttribute('data-form', 'bottom');
      const dockTop = (await boxOf(page.getByTestId('nav-dock'))).y;

      // The menu
      await pressAndHold(page, bubbleOf(page, content));
      await expect(editMenu(page)).toBeVisible();
      const copy = await boxOf(copyMenuItem(page));
      expect(copy.height, 'Copy is at least 44px tall').toBeGreaterThanOrEqual(TOUCH - TOLERANCE);
      const item = await boxOf(editMenuItem(page));
      expect(item.height, 'Edit is at least 44px tall').toBeGreaterThanOrEqual(TOUCH - TOLERANCE);
      expectClear('the menu', await boxOf(editMenu(page)), PHONE, INSETS, dockTop);
      await page.screenshot({ path: testInfo.outputPath(`edit-menu-${colorScheme}.png`) });

      // The field half way through its widening
      const bubbleWidth = (await boxOf(bubbleOf(page, content))).width;
      await pauseClock(page);
      await editMenuItem(page).click();
      await expect(editField(page)).toHaveValue(content);
      await page.clock.runFor(HALF_OPEN_FRAMES * FRAME_MS);
      await expect(editingBubble(page)).toHaveAttribute('data-animating', 'true');
      const halfWidth = (await boxOf(editingBubble(page))).width;
      const rowWidth = await noteRow(page, key).evaluate((row) => {
        const style = getComputedStyle(row);
        return row.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      });
      expect(halfWidth, 'premise: the picture is taken mid-widening').toBeGreaterThan(bubbleWidth);
      expect(halfWidth, 'premise: the picture is taken mid-widening').toBeLessThan(rowWidth);
      await page.screenshot({
        path: testInfo.outputPath(`edit-field-half-open-${colorScheme}.png`),
      });

      // The field fully open: its bubble spans the row's content width
      await page.clock.resume();
      await bubbleSettled(page);
      expect(
        Math.abs((await boxOf(editingBubble(page))).width - rowWidth),
        "the open field spans the row's content width"
      ).toBeLessThanOrEqual(TOLERANCE);
      await page.screenshot({ path: testInfo.outputPath(`edit-field-open-${colorScheme}.png`) });

      // Save disabled while the words are unchanged
      await expect(saveEdit(page)).toBeDisabled();
      for (const [name, button] of [
        ['Cancel', cancelEdit(page)],
        ['Save', saveEdit(page)],
      ] as const) {
        const box = await boxOf(button);
        expect(box.width, `${name} is 44px wide`).toBeCloseTo(TOUCH, 0);
        expect(box.height, `${name} is 44px tall`).toBeCloseTo(TOUCH, 0);
        expectClear(name, box, PHONE, INSETS, dockTop);
      }
      const fontSize = await editField(page).evaluate((el) =>
        parseFloat(getComputedStyle(el).fontSize)
      );
      expect(fontSize, 'the field text is at least 16px').toBeGreaterThanOrEqual(FIELD_TEXT);
      expectClear('the field', await boxOf(editField(page)), PHONE, INSETS, dockTop);
      await page.screenshot({
        path: testInfo.outputPath(`edit-field-save-disabled-${colorScheme}.png`),
      });

      // Save enabled
      await editField(page).fill(edited);
      await expect(saveEdit(page)).toBeEnabled();
      await page.screenshot({
        path: testInfo.outputPath(`edit-field-save-enabled-${colorScheme}.png`),
      });

      // The "Edited" caption
      const saved = interceptNetworkCall({ method: 'POST', url: LOVE_NOTE_EDIT });
      await saveEdit(page).click();
      expect((await saved).status).toBe(200);
      await expect.poll(async () => (await noteInStore(page, id))?.content).toBe(edited);
      const note = noteRow(page, key);
      const caption = note.getByTestId('love-note-caption');
      await expect(caption).toHaveText(/ · Edited$/);
      const captionBox = await boxOf(caption);
      const lineBox = await boxOf(caption.locator('xpath=..'));
      expect(captionBox.height, 'the caption is one 16px line').toBeLessThanOrEqual(16 + TOLERANCE);
      expect(lineBox.height, 'the caption line keeps its 16px height').toBeLessThanOrEqual(
        16 + TOLERANCE
      );
      const trash = await boxOf(note.getByTestId('note-remove-button'));
      expect(trash.x).toBeGreaterThanOrEqual(0);
      expect(trash.x + trash.width).toBeLessThanOrEqual(PHONE.width);
      expect(captionBox.x).toBeGreaterThanOrEqual(0);
      expect(captionBox.x + captionBox.width).toBeLessThanOrEqual(PHONE.width);
      // Own note: the remove button sits before the caption, apart from it
      expect(trash.x + trash.width, 'the remove button clears the caption').toBeLessThanOrEqual(
        captionBox.x + TOLERANCE
      );
      await page.screenshot({
        path: testInfo.outputPath(`edit-caption-edited-${colorScheme}.png`),
      });
    });
  });
}

test.describe("The edit's layout beside the iPhone Duo's side column", () => {
  test('[P1] E18-REQ-23/34: the menu and the field end at the side column', async ({
    page,
    supabaseAdmin,
    cleanup,
  }, testInfo) => {
    await dismissWelcomeSplash(page);
    await page.clock.install({ time: clockAnchor() });
    await emulateSideColumn(page);
    await page.setViewportSize(DUO.folded);
    const stamp = `E2E-EDIT-LAYOUT-${randomUUID().slice(0, 8)}`;
    const content = `${stamp} beside the column`;
    await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content,
      createdAt: new Date(Date.now() - MINUTE),
    });
    await page.goto('/notes');
    await expect(page.getByTestId('nav-dock')).toHaveAttribute('data-form', 'column');
    await expect(bubbleOf(page, content)).toBeVisible();
    const columnEdge = DUO.folded.width - SIDE_COLUMN;

    await pressAndHold(page, bubbleOf(page, content));
    await expect(editMenu(page)).toBeVisible();
    const menu = await boxOf(editMenu(page));
    expect(menu.x + menu.width, 'the menu ends at the column').toBeLessThanOrEqual(
      columnEdge + TOLERANCE
    );
    expect(menu.y + menu.height).toBeLessThanOrEqual(DUO.folded.height + TOLERANCE);
    await page.screenshot({ path: testInfo.outputPath('edit-menu-duo-column.png') });

    await openEditFromMenu(page, content);
    for (const part of [cancelEdit(page), editField(page), saveEdit(page)]) {
      const box = await boxOf(part);
      expect(box.x + box.width).toBeLessThanOrEqual(columnEdge + TOLERANCE);
      expect(box.y + box.height).toBeLessThanOrEqual(DUO.folded.height + TOLERANCE);
    }
    await page.screenshot({ path: testInfo.outputPath('edit-field-duo-column.png') });
  });
});

test.describe('The edit menu when the iPhone Duo folds while it is open', () => {
  test('[P1] DW-725: the menu follows its note and ends at the folded side column', async ({
    page,
    supabaseAdmin,
    cleanup,
  }, testInfo) => {
    await dismissWelcomeSplash(page);
    await page.clock.install({ time: clockAnchor() });
    await emulateSideColumn(page);
    await page.setViewportSize(DUO.unfolded);
    const stamp = `E2E-EDIT-LAYOUT-${randomUUID().slice(0, 8)}`;
    const content = `${stamp} held while the Duo folds`;
    await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content,
      createdAt: new Date(Date.now() - MINUTE),
    });
    await page.goto('/notes');
    await expect(page.getByTestId('nav-dock')).toHaveAttribute('data-form', 'column');
    await expect(bubbleOf(page, content)).toBeVisible();

    // GIVEN: the menu is open on the note, unfolded
    await pressAndHold(page, bubbleOf(page, content));
    await expect(editMenu(page)).toBeVisible();
    const unfolded = await boxOf(editMenu(page));
    const foldedEdge = DUO.folded.width - SIDE_COLUMN;
    expect(
      unfolded.x + unfolded.width,
      'premise: unfolded, the menu ends past the folded column'
    ).toBeGreaterThan(foldedEdge);

    // WHEN: the Duo folds
    await page.setViewportSize(DUO.folded);

    // THEN: the menu stays open and ends at the folded column's edge, on the screen
    await expect(editMenu(page)).toBeVisible();
    await expect(async () => {
      const menu = await boxOf(editMenu(page));
      expect(menu.x + menu.width, 'the menu ends at the column').toBeLessThanOrEqual(
        foldedEdge + TOLERANCE
      );
      expect(menu.x).toBeGreaterThanOrEqual(-TOLERANCE);
      expect(menu.y + menu.height).toBeLessThanOrEqual(DUO.folded.height + TOLERANCE);
      // AND: it sits at its note's trailing edge, just above or below it
      const bubble = await boxOf(bubbleOf(page, content));
      expect(
        Math.abs(menu.x + menu.width - (bubble.x + bubble.width)),
        "the menu ends at the note's edge"
      ).toBeLessThanOrEqual(TOLERANCE);
      const gapAbove = bubble.y - (menu.y + menu.height);
      const gapBelow = menu.y - (bubble.y + bubble.height);
      expect(
        Math.min(Math.abs(gapAbove - 8), Math.abs(gapBelow - 8)),
        'the menu sits 8px above or below its note'
      ).toBeLessThanOrEqual(TOLERANCE);
    }).toPass();
    await page.screenshot({ path: testInfo.outputPath('edit-menu-duo-folded-while-open.png') });
  });

  test('[P1] DW-725: a fold that brings the side column after the resize moves the menu clear of it', async ({
    page,
    supabaseAdmin,
    cleanup,
  }, testInfo) => {
    await dismissWelcomeSplash(page);
    await page.clock.install({ time: clockAnchor() });
    await page.setViewportSize(DUO.unfolded);
    const stamp = `E2E-EDIT-LAYOUT-${randomUUID().slice(0, 8)}`;
    const content = `${stamp} held while the column comes`;
    await seedOwnNoteAt(supabaseAdmin, cleanup, {
      content,
      createdAt: new Date(Date.now() - MINUTE),
    });
    await page.goto('/notes');
    await expect(page.getByTestId('nav-dock')).toHaveAttribute('data-form', 'bottom');
    await expect(bubbleOf(page, content)).toBeVisible();

    // GIVEN: the menu is open on the note, with the bottom dock
    await pressAndHold(page, bubbleOf(page, content));
    await expect(editMenu(page)).toBeVisible();

    // WHEN: the Duo folds: the window takes the folded size first, still with
    // the bottom dock, and the side column appears a moment after, with no
    // further resize (the dock moves when the page next reads the insets)
    await page.setViewportSize(DUO.folded);
    await expect(editMenu(page)).toBeVisible();
    const columnEdge = DUO.folded.width - SIDE_COLUMN;
    await expect(async () => {
      const beforeColumn = await boxOf(editMenu(page));
      expect(
        beforeColumn.x + beforeColumn.width,
        'premise: before the column comes, the menu ends where the column will be'
      ).toBeGreaterThan(columnEdge + TOLERANCE);
    }).toPass({ timeout: 5_000 });
    await emulateSideColumn(page);
    await expect(page.getByTestId('nav-dock')).toHaveAttribute('data-form', 'column');

    // THEN: the menu stays open, clear of the column and its dock, at its note's edge
    await expect(editMenu(page)).toBeVisible();
    await expect(async () => {
      const menu = await boxOf(editMenu(page));
      const dock = await boxOf(page.getByTestId('nav-dock'));
      expect(menu.x + menu.width, 'the menu ends at the column').toBeLessThanOrEqual(
        columnEdge + TOLERANCE
      );
      expect(menu.x + menu.width, 'the menu ends before the dock').toBeLessThanOrEqual(
        dock.x + TOLERANCE
      );
      const bubble = await boxOf(bubbleOf(page, content));
      expect(
        Math.abs(menu.x + menu.width - (bubble.x + bubble.width)),
        "the menu ends at the note's edge"
      ).toBeLessThanOrEqual(TOLERANCE);
    }).toPass({ timeout: 5_000 });
    await page.screenshot({ path: testInfo.outputPath('edit-menu-duo-column-after-fold.png') });
  });
});

/** Choose Edit in the open menu: the field opens holding `content`, and widens fully. */
async function openEditFromMenu(page: Page, content: string) {
  await editMenuItem(page).click();
  await expect(editField(page)).toHaveValue(content);
  await bubbleSettled(page);
}
