/**
 * E2E: Love Notes on the style kit
 *
 * Love Notes at 390x844 in both OS themes, read at the rendered surface: the
 * partner row replaces the old in-view header (no back arrow), the page ground
 * and composer controls resolve to the kit colours (no light surface left in
 * dark mode), a sent note's bubble shares the Send button's `fill` pink, and
 * the page does not scroll. The kit colours are `--kit-*` variables that switch
 * under `prefers-color-scheme`, so `emulateMedia` alone flips them. The
 * composer's picture preview is measured too: its box fits the picture, with
 * the remove button on the picture (DW-669).
 */
import { test, expect } from '../../support/merged-fixtures';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';
import type { Locator, Page } from '@playwright/test';
import { attachPicture, deleteSentNote, solidPngFile } from '../../support/helpers/love-notes';
import { installFakeKeyboard, setKeyboard } from '../../support/helpers/keyboard';

type Scheme = 'light' | 'dark';

const KIT_PAGE = {
  light: 'rgb(253, 244, 247)', // #fdf4f7
  dark: 'rgb(11, 14, 20)', // #0b0e14
} as const;

const KIT_CARD = {
  light: 'rgb(255, 255, 255)', // #ffffff
  dark: 'rgb(20, 25, 37)', // #141925
} as const;

const KIT_CARD2 = {
  light: 'rgb(246, 238, 242)', // #f6eef2
  dark: 'rgb(28, 34, 48)', // #1c2230
} as const;

const KIT_INK = {
  light: 'rgb(31, 36, 48)', // #1f2430
  dark: 'rgb(243, 244, 246)', // #f3f4f6
} as const;

/** `fill` is the same pink in both themes. */
const KIT_FILL = 'rgb(219, 39, 119)'; // #db2777

/** The composer's bottom pad, `pb-3` in src/components/love-notes/MessageInput.tsx. */
const COMPOSER_BOTTOM_PAD_PX = 12;

/** Slack over that pad: the gap is measured from the input's box, which need
 * not end flush with the composer row. */
const LAYOUT_TOLERANCE_PX = 4;

/**
 * Pictures for the composer's preview, with the size each is drawn at there: no
 * wider than 200px and no taller than 150px (`max-w-50 max-h-37.5` in
 * src/components/love-notes/ImagePreview.tsx), keeping its shape.
 */
const PREVIEW_PICTURES = [
  { shape: 'wide', file: solidPngFile(800, 400, [214, 120, 140]), width: 200, height: 100 },
  { shape: 'tall', file: solidPngFile(300, 900, [214, 120, 140]), width: 50, height: 150 },
] as const;

/** The preview box's border, `border` in ImagePreview.tsx, on each side. */
const PREVIEW_BORDER_PX = 1;

/** Text on the `fill` pink: white in both themes. */
const KIT_ON_FILL = 'rgb(255, 255, 255)'; // #ffffff

const TRANSPARENT = 'rgba(0, 0, 0, 0)';

async function openNotes(page: Page, colorScheme: Scheme) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme });
  await page.goto('/notes');
  await expect(page.getByTestId('notes-partner-row')).toBeVisible();
  await expect(page.getByLabel(/love note message input/i)).toBeVisible();
}

const background = (locator: Locator) =>
  locator.evaluate((el) => getComputedStyle(el).backgroundColor);

test.describe('Love Notes on the style kit', () => {
  test.beforeEach(async ({ page }) => {
    await dismissWelcomeSplash(page);
  });

  /**
   * The note the bubble test puts on the server, recorded before the send click,
   * and whether its POST answered 2xx. Deleted from `test.afterEach`, not from
   * the end of the test, so a failure or a timeout mid-test cannot leave it in
   * this worker pair's shared thread.
   */
  let sentNote: string | null = null;
  let committed = false;

  test.afterEach(async ({ supabaseAdmin }) => {
    const content = sentNote;
    const wasCommitted = committed;
    sentNote = null;
    committed = false;
    if (content) await deleteSentNote(supabaseAdmin, content, wasCommitted);
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`[P1] should replace the header bar with the partner row in ${colorScheme}`, async ({
      page,
    }) => {
      await openNotes(page, colorScheme);

      // The partner row replaces the header bar: no back arrow, and the view
      // title survives only as a visually hidden h1.
      await expect(page.getByTestId('notes-partner-row')).toBeVisible();
      await expect(page.getByRole('button', { name: /go back home/i })).toHaveCount(0);
      await expect(page.getByRole('heading', { level: 1, name: /love notes/i })).toBeAttached();
    });

    test(`[P1] should draw the page ground and the composer controls on kit surfaces in ${colorScheme}`, async ({
      page,
    }) => {
      await openNotes(page, colorScheme);

      // Page ground: the view container is `page`.
      await expect(page.getByTestId('love-notes-view')).toHaveCSS(
        'background-color',
        KIT_PAGE[colorScheme]
      );

      // Composer: transparent over the ground, its controls on kit surfaces.
      const input = page.getByLabel(/love note message input/i);
      await expect(page.getByTestId('message-composer')).toHaveCSS(
        'background-color',
        TRANSPARENT
      );
      expect(await background(input)).toBe(KIT_CARD[colorScheme]);
      await expect(input).toHaveCSS('color', KIT_INK[colorScheme]);
      expect(await background(page.getByLabel(/attach image/i))).toBe(KIT_CARD2[colorScheme]);
      expect(await background(page.getByLabel(/send message/i))).toBe(KIT_FILL);
    });

    test(`[P1] should end the composer just above the dock in ${colorScheme}`, async ({ page }) => {
      await openNotes(page, colorScheme);

      const input = page.getByLabel(/love note message input/i);
      const sendBox = await page.getByLabel(/send message/i).boundingBox();
      const inputBox = await input.boundingBox();
      const dockBox = await page.getByTestId('nav-dock').boundingBox();
      if (!sendBox || !inputBox || !dockBox) {
        throw new Error('[notes-kit.spec] expected composer and dock boxes');
      }
      expect(sendBox.y + sendBox.height).toBeLessThanOrEqual(dockBox.y);

      // The composer sits just above the dock: its bottom pad is the gap.
      const gap = dockBox.y - (inputBox.y + inputBox.height);
      expect(gap).toBeGreaterThanOrEqual(0);
      expect(gap).toBeLessThanOrEqual(COMPOSER_BOTTOM_PAD_PX + LAYOUT_TOLERANCE_PX);
    });

    test(`[P1] should pin the view to the screen so the page never scrolls in ${colorScheme}`, async ({
      page,
    }) => {
      await openNotes(page, colorScheme);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollHeight - window.innerHeight
      );
      expect(overflow).toBeLessThanOrEqual(0);
      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(sideways).toBeLessThanOrEqual(0);

      // The view is pinned to the visible screen rather than sized from 100dvh
      // (which the installed iOS app reads about 60pt too tall), so the page
      // has nothing to scroll: a scroll request leaves it where it is.
      await expect(page.getByTestId('app-container')).toHaveCSS('position', 'fixed');
      const scrolledTo = await page.evaluate(() => {
        window.scrollTo(0, 200);
        return window.scrollY;
      });
      expect(scrolledTo).toBe(0);
    });

    test(`[P1] should neither zoom on focus nor rubber-band on iOS in ${colorScheme}`, async ({
      page,
    }) => {
      await openNotes(page, colorScheme);

      // iOS zooms the page in when a field under 16px is focused and leaves it
      // zoomed, which lets the whole page be dragged about; and the page must
      // not rubber-band when dragged past its edge.
      await expect(page.getByLabel(/love note message input/i)).toHaveCSS('font-size', '16px');
      await expect(page.locator('html')).toHaveCSS('overscroll-behavior', 'none');
      await expect(page.locator('body')).toHaveCSS('overscroll-behavior', 'none');
    });

    test(`[P1] should fill a sent note's bubble with the Send button's pink in ${colorScheme}`, async ({
      page,
      interceptNetworkCall,
    }) => {
      const notesCall = interceptNetworkCall({ url: '**/rest/v1/love_notes**' });
      await openNotes(page, colorScheme);
      await notesCall;

      const uniqueMessage = `Kit note ${colorScheme} ${Date.now()}`;
      await page.getByLabel(/love note message input/i).fill(uniqueMessage);
      sentNote = uniqueMessage;

      const sendCall = interceptNetworkCall({ method: 'POST', url: '**/rest/v1/love_notes**' });
      await page.getByLabel(/send message/i).click();

      const message = page.getByTestId('love-note-message').filter({ hasText: uniqueMessage });
      await expect(message).toBeVisible();
      const { status } = await sendCall;
      committed = status >= 200 && status < 300;
      expect(status).toBeLessThan(400);

      // The bubble is the element that directly wraps the text block.
      const bubble = message.getByTestId('love-note-bubble');
      const bubbleFill = await background(bubble);
      const sendFill = await background(page.getByLabel(/send message/i));
      expect(bubbleFill).toBe(KIT_FILL);
      expect(sendFill).toBe(bubbleFill);
      await expect(bubble).toHaveCSS('color', KIT_ON_FILL);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollHeight - window.innerHeight
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }

  test('[P1] should lift the composer to just above the on-screen keyboard, and back down when it closes', async ({
    page,
  }) => {
    // A browser here has no on-screen keyboard: a stand-in visual viewport
    // the test can shrink, as iOS shrinks it under a keyboard. iOS leaves the
    // layout viewport at full height, so without the fix nothing moves.
    await installFakeKeyboard(page);

    await openNotes(page, 'light');
    const input = page.getByLabel(/love note message input/i);
    const partnerRow = page.getByTestId('notes-partner-row');
    // The row gains its "Connected" line once the live feed joins, a moment
    // after the thread shows: its box is read after that, not before
    await expect(page.getByTestId('notes-partner-connected')).toBeVisible();
    const before = await partnerRow.boundingBox();
    if (!before) throw new Error('[notes-kit.spec] expected the partner row box');

    // WHEN: A 320px keyboard opens (taller than the dock's 76px + its inset)
    await input.click();
    await setKeyboard(page, 320);

    // THEN: The composer ends just above the keyboard, its bottom pad the gap
    const keyboardTop = 844 - 320;
    await expect(async () => {
      const box = await input.boundingBox();
      if (!box) throw new Error('[notes-kit.spec] expected the input box');
      const gap = keyboardTop - (box.y + box.height);
      expect(gap).toBeGreaterThanOrEqual(0);
      expect(gap).toBeLessThanOrEqual(COMPOSER_BOTTOM_PAD_PX + LAYOUT_TOLERANCE_PX);
    }).toPass();
    await expect(input).toBeInViewport();
    await expect(page.getByLabel(/send message/i)).toBeInViewport();
    // AND: The top of the screen stays put; only the end of the thread moves up
    expect(await partnerRow.boundingBox()).toEqual(before);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);

    // WHEN: The keyboard closes
    await setKeyboard(page, 0);

    // THEN: The composer is back just above the dock
    await expect(async () => {
      const box = await input.boundingBox();
      const dockBox = await page.getByTestId('nav-dock').boundingBox();
      if (!box || !dockBox) throw new Error('[notes-kit.spec] expected input and dock boxes');
      const gap = dockBox.y - (box.y + box.height);
      expect(gap).toBeGreaterThanOrEqual(0);
      expect(gap).toBeLessThanOrEqual(COMPOSER_BOTTOM_PAD_PX + LAYOUT_TOLERANCE_PX);
    }).toPass();
  });

  for (const { shape, file, width, height } of PREVIEW_PICTURES) {
    test(`[P1] DW-669 should fit the preview's box to a ${shape} picture, with the remove button on the picture`, async ({
      page,
    }, testInfo) => {
      await openNotes(page, 'light');

      // WHEN: a picture is attached, and its preview has settled (the picture
      // is decoded and the preview's entrance, which scales it up, is over)
      await attachPicture(page, file);
      const preview = page.getByTestId('image-preview');
      const picture = preview.getByAltText('Selected image preview');
      await expect(picture).toHaveJSProperty('complete', true);
      await expect(picture).not.toHaveJSProperty('naturalWidth', 0);
      await expect(preview).toHaveCSS('transform', 'none');

      const size = await picture.evaluate((img) => {
        const box = (element: Element) => {
          const { top, left, right, bottom, width, height } = element.getBoundingClientRect();
          return { top, left, right, bottom, width, height };
        };
        const frame = img.parentElement!;
        return {
          picture: box(img),
          frame: box(frame),
          remove: box(frame.querySelector('button[aria-label="Remove selected image"]')!),
        };
      });
      await page.screenshot({ path: testInfo.outputPath(`preview-${shape}-390.png`) });

      // THEN: the picture is drawn at its capped size
      expect(Math.abs(size.picture.width - width), `picture width ${size.picture.width}`).toBeLessThan(
        0.5
      );
      expect(
        Math.abs(size.picture.height - height),
        `picture height ${size.picture.height}`
      ).toBeLessThan(0.5);

      // AND: the grey box is the picture plus its border, no wider and no taller
      expect(
        Math.abs(size.frame.width - (width + 2 * PREVIEW_BORDER_PX)),
        `box width ${size.frame.width} around a ${width}px picture`
      ).toBeLessThan(0.5);
      expect(
        Math.abs(size.frame.height - (height + 2 * PREVIEW_BORDER_PX)),
        `box height ${size.frame.height} around a ${height}px picture`
      ).toBeLessThan(0.5);

      // AND: the remove button lies on the picture
      await expect(preview.getByRole('button', { name: 'Remove selected image' })).toBeVisible();
      expect(size.remove.left).toBeGreaterThanOrEqual(size.picture.left);
      expect(size.remove.top).toBeGreaterThanOrEqual(size.picture.top);
      expect(size.remove.right).toBeLessThanOrEqual(size.picture.right);
      expect(size.remove.bottom).toBeLessThanOrEqual(size.picture.bottom);
    });
  }
});
