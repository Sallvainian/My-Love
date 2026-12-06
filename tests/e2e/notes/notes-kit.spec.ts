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
 * the remove button on the picture, or is the least width or height that
 * holds the button whole around a picture narrower or flatter than it, and
 * while the note sends the spinner and its word are drawn whole, however
 * narrow or flat the picture (DW-669). In the thread, while a sent picture
 * uploads, the spinner over it is drawn whole, and its word whole or not at
 * all, however narrow the picture; a wide picture keeps both (DW-708).
 */
import { test, expect } from '../../support/merged-fixtures';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';
import type { Locator, Page } from '@playwright/test';
import {
  attachPicture,
  deleteSentNote,
  noteBubble,
  solidPngFile,
  UPLOAD_FUNCTION,
} from '../../support/helpers/love-notes';
import { installFakeKeyboard, setKeyboard } from '../../support/helpers/keyboard';
import { KIT_INK } from '../../support/helpers/kit-colours';
import { PHONE_VIEWPORT } from '../../support/helpers/streak-up';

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
const WIDE_PICTURE = {
  shape: 'wide',
  file: solidPngFile(800, 400, [214, 120, 140]),
  width: 200,
  height: 100,
} as const;
const TALL_PICTURE = {
  shape: 'tall',
  file: solidPngFile(300, 900, [214, 120, 140]),
  width: 50,
  height: 150,
} as const;
/** Drawn narrower than the remove button: a long stitched screenshot's shape. */
const THIN_PICTURE = {
  shape: 'thin',
  file: solidPngFile(60, 900, [214, 120, 140]),
  width: 10,
  height: 150,
} as const;

/** Drawn flatter than the remove button: a wide panorama's shape. */
const FLAT_PICTURE = {
  shape: 'flat',
  file: solidPngFile(2000, 100, [214, 120, 140]),
  width: 200,
  height: 10,
} as const;

/** The preview box's border, `border` in ImagePreview.tsx, on each side. */
const PREVIEW_BORDER_PX = 1;

/** The least width and height of the preview box, `min-h-8 min-w-8` in ImagePreview.tsx. */
const PREVIEW_MIN_BOX_PX = 32;

/** The remove button: a 16px X with 4px around it, 4px from the box's top and right. */
const REMOVE_BUTTON_PX = 24;

/** The pictures smaller than the remove button one way, with the size of each one's box. */
const SMALL_PICTURES = [
  {
    ...THIN_PICTURE,
    than: 'narrower than',
    boxWidth: PREVIEW_MIN_BOX_PX,
    boxHeight: THIN_PICTURE.height + 2 * PREVIEW_BORDER_PX,
  },
  {
    ...FLAT_PICTURE,
    than: 'flatter than',
    boxWidth: FLAT_PICTURE.width + 2 * PREVIEW_BORDER_PX,
    boxHeight: PREVIEW_MIN_BOX_PX,
  },
] as const;

/** The pictures the sending state is measured on, with the width of each one's box. */
const SENDING_PICTURES = [
  { ...TALL_PICTURE, boxWidth: TALL_PICTURE.width + 2 * PREVIEW_BORDER_PX },
  { ...THIN_PICTURE, boxWidth: PREVIEW_MIN_BOX_PX },
  { ...FLAT_PICTURE, boxWidth: FLAT_PICTURE.width + 2 * PREVIEW_BORDER_PX },
] as const;

/** The pictures the thread's uploading state is measured on, and whether its word fits. */
const UPLOADING_PICTURES = [
  { ...WIDE_PICTURE, wordFits: true },
  { ...TALL_PICTURE, wordFits: false },
  { ...THIN_PICTURE, wordFits: false },
] as const;

/** Text on the `fill` pink: white in both themes. */
const KIT_ON_FILL = 'rgb(255, 255, 255)'; // #ffffff

const TRANSPARENT = 'rgba(0, 0, 0, 0)';

async function openNotes(page: Page, colorScheme: Scheme) {
  await page.setViewportSize(PHONE_VIEWPORT);
  await page.emulateMedia({ colorScheme });
  await page.goto('/notes');
  await expect(page.getByTestId('notes-partner-row')).toBeVisible();
  await expect(page.getByLabel(/love note message input/i)).toBeVisible();
}

const background = (locator: Locator) =>
  locator.evaluate((el) => getComputedStyle(el).backgroundColor);

/**
 * Attach `file` in the composer and, once its preview has settled (the picture
 * is decoded and the preview's entrance, which scales it up, is over), measure
 * the picture, the box around it and the remove button.
 */
async function attachAndMeasurePreview(page: Page, file: Parameters<typeof attachPicture>[1]) {
  await attachPicture(page, file);
  const preview = page.getByTestId('image-preview');
  const picture = preview.getByAltText('Selected image preview');
  await expect(picture).toHaveJSProperty('complete', true);
  await expect(picture).not.toHaveJSProperty('naturalWidth', 0);
  await expect(preview).toHaveCSS('transform', 'none');

  return picture.evaluate((img) => {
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
}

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

      const message = noteBubble(page, uniqueMessage);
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

  for (const { shape, file, width, height } of [WIDE_PICTURE, TALL_PICTURE]) {
    test(`[P1] DW-669 should fit the preview's box to a ${shape} picture, with the remove button on the picture`, async ({
      page,
    }, testInfo) => {
      await openNotes(page, 'light');

      // WHEN: a picture is attached, and its preview has settled
      const size = await attachAndMeasurePreview(page, file);
      const preview = page.getByTestId('image-preview');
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

  for (const { shape, file, width, height, than, boxWidth, boxHeight } of SMALL_PICTURES) {
    test(`[P1] DW-669 should keep the remove button whole on a picture ${than} the button`, async ({
      page,
    }, testInfo) => {
      await openNotes(page, 'light');

      // WHEN: a picture drawn 10px wide, or 10px high, is attached, and its
      // preview has settled
      const size = await attachAndMeasurePreview(page, file);
      const preview = page.getByTestId('image-preview');
      await page.screenshot({ path: testInfo.outputPath(`preview-${shape}-390.png`) });
      // The box's grey shows beside the picture, and follows the theme: the same
      // state in dark, for the eye
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.screenshot({ path: testInfo.outputPath(`preview-${shape}-390-dark.png`) });

      // THEN: the picture is drawn at its capped size, smaller than the button one way
      expect(
        Math.abs(size.picture.width - width),
        `picture width ${size.picture.width}`
      ).toBeLessThan(0.5);
      expect(
        Math.abs(size.picture.height - height),
        `picture height ${size.picture.height}`
      ).toBeLessThan(0.5);
      expect(size.remove.width, 'the remove button is 24px wide').toBe(REMOVE_BUTTON_PX);
      expect(size.remove.height, 'the remove button is 24px high').toBe(REMOVE_BUTTON_PX);
      expect(
        Math.min(size.picture.width, size.picture.height),
        `premise: the picture is ${than} the button`
      ).toBeLessThan(REMOVE_BUTTON_PX);

      // AND: the box is its least size that way, no larger, and the picture
      // plus its border the other way
      expect(
        Math.abs(size.frame.width - boxWidth),
        `box width ${size.frame.width} around a ${width}px picture`
      ).toBeLessThan(0.5);
      expect(
        Math.abs(size.frame.height - boxHeight),
        `box height ${size.frame.height} around a ${height}px picture`
      ).toBeLessThan(0.5);

      // AND: the picture is in the middle of the box, both ways
      const gaps = {
        left: size.picture.left - size.frame.left,
        right: size.frame.right - size.picture.right,
        top: size.picture.top - size.frame.top,
        bottom: size.frame.bottom - size.picture.bottom,
      };
      expect(
        Math.abs(gaps.left - gaps.right),
        `the picture's left gap ${gaps.left} and right gap ${gaps.right}`
      ).toBeLessThan(0.5);
      expect(
        Math.abs(gaps.top - gaps.bottom),
        `the picture's top gap ${gaps.top} and bottom gap ${gaps.bottom}`
      ).toBeLessThan(0.5);

      // AND: the remove button lies inside the box's border, which cuts off
      // whatever runs outside it
      await expect(preview.getByRole('button', { name: 'Remove selected image' })).toBeVisible();
      expect(size.remove.left, 'the button starts inside the box').toBeGreaterThanOrEqual(
        size.frame.left + PREVIEW_BORDER_PX
      );
      expect(size.remove.top).toBeGreaterThanOrEqual(size.frame.top + PREVIEW_BORDER_PX);
      expect(size.remove.right).toBeLessThanOrEqual(size.frame.right - PREVIEW_BORDER_PX);
      expect(size.remove.bottom, 'the button ends inside the box').toBeLessThanOrEqual(
        size.frame.bottom - PREVIEW_BORDER_PX
      );
    });
  }

  for (const { shape, file, boxWidth } of SENDING_PICTURES) {
    test(`[P1] DW-669 should draw the sending spinner and its word whole on a ${shape} picture`, async ({
      page,
    }, testInfo) => {
      // GIVEN: the picture's upload gets no answer until the test drops it, so
      // the composer stays in its sending state while it is measured
      let dropUpload: () => void = () => {};
      const held = new Promise<void>((resolve) => {
        dropUpload = resolve;
      });
      let uploads = 0;
      // playwright-utils deviation: the upload must be held while the sending state is measured and then dropped; interceptNetworkCall can neither hold a request nor abort one.
      await page.route(UPLOAD_FUNCTION, async (route) => {
        uploads += 1;
        await held;
        // The page may be gone when the gate opens at teardown
        await route.abort('failed').catch(() => {});
      });
      await openNotes(page, 'light');
      await attachPicture(page, file);
      const preview = page.getByTestId('image-preview');
      const picture = preview.getByAltText('Selected image preview');
      await expect(picture).toHaveJSProperty('complete', true);
      await expect(picture).not.toHaveJSProperty('naturalWidth', 0);
      await expect(preview).toHaveCSS('transform', 'none');

      // WHEN: the picture is sent and its upload is out
      await page.getByLabel(/send message/i).click();
      await expect(preview.getByRole('status')).toHaveText('Compressing...');
      await expect.poll(() => uploads, 'the upload is out, and held').toBeGreaterThan(0);

      const size = await preview.evaluate((root) => {
        const box = (element: Element) => {
          const { top, left, right, bottom, width, height } = element.getBoundingClientRect();
          return { top, left, right, bottom, width, height };
        };
        const frame = root.querySelector('img')!.parentElement!;
        const word = Array.from(root.querySelectorAll('span, [role="status"]')).find(
          (element) => element.children.length === 0 && element.textContent === 'Compressing...'
        )!;
        // Every box around the word that cuts off what runs outside it
        const clippedBy: ReturnType<typeof box>[] = [];
        for (let parent = word.parentElement; parent; parent = parent.parentElement) {
          const style = getComputedStyle(parent);
          if (style.overflowX !== 'visible' || style.overflowY !== 'visible') {
            clippedBy.push(box(parent));
          }
        }
        return {
          viewWidth: window.innerWidth,
          frame: box(frame),
          // The spinner turns, so its drawn box changes size; its centre and
          // its laid-out width do not
          spinner: (() => {
            const icon = root.querySelector('svg.animate-spin')!;
            const drawn = box(icon);
            return {
              centreX: drawn.left + drawn.width / 2,
              centreY: drawn.top + drawn.height / 2,
              width: parseFloat(getComputedStyle(icon).width),
            };
          })(),
          word: box(word),
          clippedBy,
        };
      });
      await page.screenshot({ path: testInfo.outputPath(`preview-${shape}-sending-390.png`) });
      // The word's colour follows the theme: the same state in dark, for the eye
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.screenshot({
        path: testInfo.outputPath(`preview-${shape}-sending-390-dark.png`),
      });

      // THEN: the box is still the picture's: its width plus the border for
      // the tall one (52px) and the flat one (202px), the least width for the
      // thin one (32px)
      expect(Math.abs(size.frame.width - boxWidth), `box width ${size.frame.width}`).toBeLessThan(
        0.5
      );

      // AND: the spinner lies inside the box, at its full 16px
      expect(size.spinner.width, 'the spinner is 16px').toBe(16);
      const radius = size.spinner.width / 2;
      expect(size.spinner.centreX - radius).toBeGreaterThanOrEqual(size.frame.left);
      expect(size.spinner.centreY - radius).toBeGreaterThanOrEqual(size.frame.top);
      expect(size.spinner.centreX + radius).toBeLessThanOrEqual(size.frame.right);
      expect(size.spinner.centreY + radius).toBeLessThanOrEqual(size.frame.bottom);

      // AND: the word is inside the screen and inside every box that would cut it off
      expect(size.word.width).toBeGreaterThan(0);
      expect(size.word.left).toBeGreaterThanOrEqual(0);
      expect(size.word.right).toBeLessThanOrEqual(size.viewWidth);
      for (const clip of size.clippedBy) {
        expect(size.word.left, 'the word starts inside the box').toBeGreaterThanOrEqual(
          clip.left - 0.5
        );
        expect(size.word.right, 'the word ends inside the box').toBeLessThanOrEqual(
          clip.right + 0.5
        );
        expect(size.word.top).toBeGreaterThanOrEqual(clip.top - 0.5);
        expect(size.word.bottom).toBeLessThanOrEqual(clip.bottom + 0.5);
      }

      // The upload is dropped: the note fails in the thread, and nothing reached
      // the server, so there is nothing to delete
      dropUpload();
      await expect(page.getByLabel('Retry sending message')).toBeVisible();
    });
  }

  for (const { shape, file, wordFits } of UPLOADING_PICTURES) {
    test(`[P1] DW-708 should draw the thread's uploading spinner whole, and its word whole or not at all, on a ${shape} picture`, async ({
      page,
    }, testInfo) => {
      // GIVEN: the picture's upload gets no answer until the test drops it, so
      // the sent note stays in the thread in its uploading state while it is
      // measured
      let dropUpload: () => void = () => {};
      const held = new Promise<void>((resolve) => {
        dropUpload = resolve;
      });
      let uploads = 0;
      // playwright-utils deviation: the upload must be held while the uploading state is measured and then dropped; interceptNetworkCall can neither hold a request nor abort one.
      await page.route(UPLOAD_FUNCTION, async (route) => {
        uploads += 1;
        await held;
        // The page may be gone when the gate opens at teardown
        await route.abort('failed').catch(() => {});
      });
      await openNotes(page, 'light');
      await attachPicture(page, file);
      const preview = page.getByTestId('image-preview');
      await expect(preview.getByAltText('Selected image preview')).toHaveJSProperty(
        'complete',
        true
      );

      // WHEN: the picture is sent and its upload is out
      await page.getByLabel(/send message/i).click();
      await expect.poll(() => uploads, 'the upload is out, and held').toBeGreaterThan(0);
      const overlay = page.getByTestId('love-note-image-uploading');
      await expect(overlay).toBeVisible();
      const row = page.getByTestId('love-note-message').filter({ has: overlay });
      const picture = row.getByRole('img');
      await expect(picture).toHaveJSProperty('complete', true);
      await expect(picture).not.toHaveJSProperty('naturalWidth', 0);
      // The row's entrance (a fade and a rise) is over
      await expect(row).toHaveCSS('opacity', '1');

      const size = await overlay.evaluate((root) => {
        const box = (element: Element) => {
          const { top, left, right, bottom, width, height } = element.getBoundingClientRect();
          return { top, left, right, bottom, width, height };
        };
        const icon = root.querySelector('svg.animate-spin')!;
        const drawn = box(icon);
        const word = Array.from(root.querySelectorAll('span')).find(
          (element) => element.textContent === 'Uploading...'
        );
        return {
          // The bubble cuts off whatever runs outside it
          bubble: box(root.closest('[data-testid="love-note-bubble"]')!),
          // The spinner turns, so its drawn box changes size; its centre and
          // its laid-out width do not
          spinner: {
            centreX: drawn.left + drawn.width / 2,
            centreY: drawn.top + drawn.height / 2,
            width: parseFloat(getComputedStyle(icon).width),
          },
          word: word ? box(word) : null,
          wordShown: !!word && getComputedStyle(word).display !== 'none',
        };
      });
      await page.screenshot({ path: testInfo.outputPath(`thread-${shape}-uploading-390.png`) });

      // THEN: the spinner lies inside the bubble, at its full 16px
      expect(size.spinner.width, 'the spinner is 16px').toBe(16);
      const radius = size.spinner.width / 2;
      expect(
        size.spinner.centreX - radius,
        'the spinner starts inside the bubble'
      ).toBeGreaterThanOrEqual(size.bubble.left - 0.5);
      expect(
        size.spinner.centreX + radius,
        'the spinner ends inside the bubble'
      ).toBeLessThanOrEqual(size.bubble.right + 0.5);
      expect(size.spinner.centreY - radius).toBeGreaterThanOrEqual(size.bubble.top - 0.5);
      expect(size.spinner.centreY + radius).toBeLessThanOrEqual(size.bubble.bottom + 0.5);

      // AND: the word shows on the wide picture, as before; on a narrow one the
      // bubble has no room for both
      if (wordFits) {
        expect(size.wordShown, 'the word shows on a wide picture').toBe(true);
      } else {
        expect(
          size.bubble.width,
          `premise: the ${shape} picture's bubble is narrower than the spinner and its word`
        ).toBeLessThan(100);
      }
      // AND: wherever the word shows, it lies whole inside the bubble
      if (size.wordShown) {
        expect(size.word!.width).toBeGreaterThan(0);
        expect(size.word!.left, 'the word starts inside the bubble').toBeGreaterThanOrEqual(
          size.bubble.left - 0.5
        );
        expect(size.word!.right, 'the word ends inside the bubble').toBeLessThanOrEqual(
          size.bubble.right + 0.5
        );
        expect(size.word!.top).toBeGreaterThanOrEqual(size.bubble.top - 0.5);
        expect(size.word!.bottom).toBeLessThanOrEqual(size.bubble.bottom + 0.5);
      }

      // The upload is dropped: the note fails in the thread, and nothing reached
      // the server, so there is nothing to delete
      dropUpload();
      await expect(page.getByLabel('Retry sending message')).toBeVisible();
    });
  }
});
