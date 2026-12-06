/**
 * P0 E2E: Photo Upload
 *
 * Critical path: Users must be able to upload photos.
 * Covers upload modal and file selection.
 *
 * Test IDs: 4.4-E2E-001, 4.4-E2E-002, DW-206-E2E-001, 17.9-E2E-001,
 * DW-671-E2E-001, DW-671-E2E-002, DW-671-E2E-003, DW-707-E2E-001
 */
import { writeFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import type { InterceptNetworkCallFn } from '@seontechnologies/playwright-utils/intercept-network-call';
import { test, expect } from '../../support/merged-fixtures';
import { solidPngFile } from '../../support/helpers/love-notes';
import { emulateSideColumn, SIDE_COLUMN } from '../../support/helpers/love-notes-thread';
import { openGallery } from '../../support/helpers/photos';
import { recurseUntil } from '../../support/helpers/recurse';
import { PHONE_VIEWPORT } from '../../support/helpers/viewports';

/** A point in the viewport's top-left corner, outside the centred upload modal. */
const OUTSIDE_TAP = { x: 4, y: 4 };

/** The two hints under the caption box. */
const CAPTION_HINT = 'Supports emoji and multiple lines';
const CAPTION_COUNTDOWN = '500 characters remaining';
/** The least space between the two hints when they share a line, `gap-x-4`. */
const HINT_GAP_PX = 16;

/**
 * Open the upload dialog, choose a picture and wait until the dialog has
 * settled (the preview decoded, the open animation over, the fonts in).
 */
async function openPreview(page: Page, interceptNetworkCall: InterceptNetworkCallFn) {
  await openGallery(page, interceptNetworkCall);
  await page
    .getByTestId('photo-gallery-upload-fab')
    .or(page.getByTestId('photo-gallery-empty-upload-button'))
    .click();
  const modal = page.getByTestId('photo-upload-modal');
  await expect(modal).toBeVisible();
  await page
    .getByTestId('photo-upload-file-input')
    .setInputFiles(solidPngFile(600, 400, [214, 120, 140]));
  const preview = page.getByTestId('photo-upload-preview-image');
  await expect(preview).toBeVisible();
  await expect(preview).toHaveJSProperty('complete', true);
  await expect(preview).toHaveJSProperty('naturalWidth', 600);
  await expect(page.getByTestId('photo-upload-overlay')).toHaveCSS('transform', 'none');
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  return modal;
}

/**
 * Open the preview step, then measure the two hints under the caption box and
 * the row they sit in.
 */
async function measureCaptionHints(page: Page, interceptNetworkCall: InterceptNetworkCallFn) {
  const modal = await openPreview(page, interceptNetworkCall);
  const hint = modal.getByText(CAPTION_HINT, { exact: true });
  const countdown = modal.getByText(CAPTION_COUNTDOWN, { exact: true });
  await countdown.scrollIntoViewIfNeeded();
  await expect(hint).toBeVisible();
  await expect(countdown).toBeVisible();

  return page.evaluate(
    ({ hintText, countdownText }) => {
      const box = (element: Element) => {
        const { top, left, right, bottom, width, height } = element.getBoundingClientRect();
        return { top, left, right, bottom, width, height };
      };
      const panel = document.querySelector('[data-testid="photo-upload-modal"]')!;
      const paragraph = (text: string) =>
        Array.from(panel.querySelectorAll('p')).find((p) => p.textContent === text)!;
      const hintElement = paragraph(hintText);
      const countdownElement = paragraph(countdownText);
      return {
        viewWidth: window.innerWidth,
        row: box(countdownElement.parentElement!),
        sameRow: countdownElement.parentElement === hintElement.parentElement,
        hint: {
          ...box(hintElement),
          lineHeight: parseFloat(getComputedStyle(hintElement).lineHeight),
        },
        countdown: {
          ...box(countdownElement),
          lineHeight: parseFloat(getComputedStyle(countdownElement).lineHeight),
        },
      };
    },
    { hintText: CAPTION_HINT, countdownText: CAPTION_COUNTDOWN }
  );
}

/**
 * Open the preview step, then measure the two parts of the size line under the
 * preview ("Original size" and "Will compress to") and the row they sit in.
 */
async function measureSizeLine(page: Page, interceptNetworkCall: InterceptNetworkCallFn) {
  const modal = await openPreview(page, interceptNetworkCall);
  const original = modal.getByTestId('photo-upload-original-size');
  const compressed = modal.getByTestId('photo-upload-compressed-size');
  await compressed.scrollIntoViewIfNeeded();
  await expect(original).toBeVisible();
  await expect(compressed).toBeVisible();

  return page.evaluate(() => {
    const originalElement = document.querySelector('[data-testid="photo-upload-original-size"]')!;
    const compressedElement = document.querySelector(
      '[data-testid="photo-upload-compressed-size"]'
    )!;
    const part = (element: Element) => {
      const { top, left, right, bottom, height } = element.getBoundingClientRect();
      const lineHeight = parseFloat(getComputedStyle(element).lineHeight);
      return { top, left, right, bottom, height, lineHeight };
    };
    const { left, right } = compressedElement.parentElement!.getBoundingClientRect();
    return {
      viewWidth: window.innerWidth,
      row: { left, right },
      sameRow: originalElement.parentElement === compressedElement.parentElement,
      original: part(originalElement),
      compressed: part(compressedElement),
    };
  });
}

test.describe('Photo Upload', () => {
  test('[P0] 4.4-E2E-001 should open upload modal when upload button clicked', async ({
    page,
    interceptNetworkCall,
  }) => {
    // GIVEN: User is on photo gallery
    await openGallery(page, interceptNetworkCall);

    // WHEN: User clicks upload button (FAB or empty-state button — .or() handles both)
    const uploadButton = page
      .getByTestId('photo-gallery-upload-fab')
      .or(page.getByTestId('photo-gallery-empty-upload-button'));
    await uploadButton.click();

    // THEN: Upload modal opens
    await expect(page.getByTestId('photo-upload-modal')).toBeVisible();
    await expect(page.getByRole('heading', { name: /upload photo/i })).toBeVisible();
    await expect(page.getByTestId('photo-upload-select-button')).toBeVisible();
  });

  test('[P0] 4.4-E2E-002 should accept image file for upload', async ({
    page,
    interceptNetworkCall,
  }) => {
    // GIVEN: User has upload modal open
    await openGallery(page, interceptNetworkCall);

    // Open the upload modal
    const uploadButton = page
      .getByTestId('photo-gallery-upload-fab')
      .or(page.getByTestId('photo-gallery-empty-upload-button'));
    await uploadButton.click();
    await expect(page.getByTestId('photo-upload-modal')).toBeVisible();

    // WHEN: User selects an image file
    const fileInput = page.getByTestId('photo-upload-file-input');

    // Create a minimal valid JPEG buffer (1x1 pixel)
    const jpegBytes = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00,
      0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x43, 0x00, 0x08, 0x06, 0x06, 0x07, 0x06,
      0x05, 0x08, 0x07, 0x07, 0x07, 0x09, 0x09, 0x08, 0x0a, 0x0c, 0x14, 0x0d, 0x0c, 0x0b, 0x0b,
      0x0c, 0x19, 0x12, 0x13, 0x0f, 0x14, 0x1d, 0x1a, 0x1f, 0x1e, 0x1d, 0x1a, 0x1c, 0x1c, 0x20,
      0x24, 0x2e, 0x27, 0x20, 0x22, 0x2c, 0x23, 0x1c, 0x1c, 0x28, 0x37, 0x29, 0x2c, 0x30, 0x31,
      0x34, 0x34, 0x34, 0x1f, 0x27, 0x39, 0x3d, 0x38, 0x32, 0x3c, 0x2e, 0x33, 0x34, 0x32, 0xff,
      0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01, 0x11, 0x00, 0xff, 0xc4, 0x00,
      0x1f, 0x00, 0x00, 0x01, 0x05, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b,
      0xff, 0xc4, 0x00, 0xb5, 0x10, 0x00, 0x02, 0x01, 0x03, 0x03, 0x02, 0x04, 0x03, 0x05, 0x05,
      0x04, 0x04, 0x00, 0x00, 0x01, 0x7d, 0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12, 0x21,
      0x31, 0x41, 0x06, 0x13, 0x51, 0x61, 0x07, 0x22, 0x71, 0x14, 0x32, 0x81, 0x91, 0xa1, 0x08,
      0x23, 0x42, 0xb1, 0xc1, 0x15, 0x52, 0xd1, 0xf0, 0x24, 0x33, 0x62, 0x72, 0x82, 0x09, 0x0a,
      0x16, 0x17, 0x18, 0x19, 0x1a, 0x25, 0x26, 0x27, 0x28, 0x29, 0x2a, 0x34, 0x35, 0x36, 0x37,
      0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4a, 0x53, 0x54, 0x55, 0x56,
      0x57, 0x58, 0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6a, 0x73, 0x74, 0x75,
      0x76, 0x77, 0x78, 0x79, 0x7a, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89, 0x8a, 0x92, 0x93,
      0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xa9,
      0xaa, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6,
      0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda, 0xe1, 0xe2,
      0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf1, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7,
      0xf8, 0xf9, 0xfa, 0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x7b, 0x94,
      0x11, 0x00, 0x00, 0x00, 0x00, 0x00, 0xff, 0xd9,
    ]);

    await fileInput.setInputFiles({
      name: 'test-photo.jpg',
      mimeType: 'image/jpeg',
      buffer: jpegBytes,
    });

    // THEN: File is accepted and preview is shown
    await expect(page.getByTestId('photo-upload-preview-image')).toBeVisible();
    await expect(page.getByTestId('photo-upload-submit-button')).toBeVisible();
    await expect(page.getByTestId('photo-upload-cancel')).toBeVisible();
  });

  test('[P1] DW-206-E2E-001 tapping outside the upload modal closes it', async ({
    page,
    interceptNetworkCall,
  }) => {
    await openGallery(page, interceptNetworkCall);
    await page
      .getByTestId('photo-gallery-upload-fab')
      .or(page.getByTestId('photo-gallery-empty-upload-button'))
      .click();
    const modal = page.getByTestId('photo-upload-modal');
    await expect(modal).toBeVisible();

    // A real pointer tap, not a dispatched click: the bug was which layer sits
    // on top, which only hit-testing sees. The overlay scales in from 0.9, and
    // mid-animation the corner still reaches the backdrop beneath it, so tap
    // only once the overlay covers the corner.
    const box = (await modal.boundingBox())!;
    expect(box.y).toBeGreaterThan(OUTSIDE_TAP.y);
    await recurseUntil(
      () =>
        page.evaluate(
          ({ x, y }) => document.elementFromPoint(x, y)?.getAttribute('data-testid'),
          OUTSIDE_TAP
        ),
      (v) => {
        expect(v).toBe('photo-upload-overlay');
      }
    );
    await page.mouse.click(OUTSIDE_TAP.x, OUTSIDE_TAP.y);

    await expect(modal).toBeHidden();
  });

  test('[P1] 17.9-E2E-001 a chosen picture shows no Tags field, and the dialog fits beside the side column', async ({
    page,
    interceptNetworkCall,
  }, testInfo) => {
    // GIVEN: a phone-sized screen with the iPhone Duo's side column on the right
    await emulateSideColumn(page);
    await page.setViewportSize(PHONE_VIEWPORT);
    await openGallery(page, interceptNetworkCall);
    await expect(page.getByTestId('nav-dock')).toHaveAttribute('data-form', 'column');

    // WHEN: a tall picture is chosen (600x800 takes the preview to its 300 px cap,
    // the tallest the dialog gets)
    await page
      .getByTestId('photo-gallery-upload-fab')
      .or(page.getByTestId('photo-gallery-empty-upload-button'))
      .click();
    const modal = page.getByTestId('photo-upload-modal');
    await expect(modal).toBeVisible();
    await page
      .getByTestId('photo-upload-file-input')
      .setInputFiles(solidPngFile(600, 800, [214, 120, 140]));

    // The dialog has settled: the preview is decoded, the open animation is over
    // (the overlay scales in from 0.9) and the fonts that size Upload are in.
    const preview = page.getByTestId('photo-upload-preview-image');
    await expect(preview).toBeVisible();
    await expect(preview).toHaveJSProperty('complete', true);
    await expect(preview).toHaveJSProperty('naturalWidth', 600);
    await expect(page.getByTestId('photo-upload-overlay')).toHaveCSS('transform', 'none');
    await page.evaluate(async () => {
      await document.fonts.ready;
    });

    // The panel scrolls when its content is taller than the screen, so Upload is
    // measured where the reader meets it: scrolled into view.
    const upload = page.getByTestId('photo-upload-submit-button');
    await upload.scrollIntoViewIfNeeded();
    await expect(upload).toBeVisible();

    const size = await page.evaluate(() => {
      const panelElement = document.querySelector<HTMLElement>(
        '[data-testid="photo-upload-modal"]'
      )!;
      const uploadElement = document.querySelector<HTMLElement>(
        '[data-testid="photo-upload-submit-button"]'
      )!;
      // Upload's width when nothing squeezes or stretches it: a hidden copy laid
      // out on its own, removed before the page can paint it.
      const copy = uploadElement.cloneNode(true) as HTMLElement;
      copy.removeAttribute('data-testid');
      copy.style.position = 'absolute';
      copy.style.visibility = 'hidden';
      copy.style.width = 'max-content';
      document.body.appendChild(copy);
      const intrinsicWidth = copy.getBoundingClientRect().width;
      copy.remove();
      const box = (element: Element) => {
        const { top, left, right, bottom, width, height } = element.getBoundingClientRect();
        return { top, left, right, bottom, width, height };
      };
      // What that width is made of, apart from the font the word is drawn in.
      const style = getComputedStyle(uploadElement);
      const icon = box(uploadElement.querySelector('svg')!);
      return {
        viewWidth: window.innerWidth,
        viewHeight: window.innerHeight,
        panel: box(panelElement),
        panelContentHeight: panelElement.scrollHeight,
        panelVisibleHeight: panelElement.clientHeight,
        upload: {
          ...box(uploadElement),
          intrinsicWidth,
          paddingLeft: style.paddingLeft,
          paddingRight: style.paddingRight,
          gap: style.columnGap,
          iconWidth: icon.width,
          iconHeight: icon.height,
          label: uploadElement.textContent,
        },
      };
    });
    const sizePath = testInfo.outputPath('upload-size.json');
    await writeFile(sizePath, JSON.stringify(size, null, 2));
    await testInfo.attach('upload-size.json', { path: sizePath, contentType: 'application/json' });

    // THEN: the panel is inside the screen and clear of the side column
    expect(size.viewWidth, 'premise: the page is at phone size').toBe(PHONE_VIEWPORT.width);
    expect(size.viewHeight, 'premise: the page is at phone size').toBe(PHONE_VIEWPORT.height);
    expect(size.panel.left).toBeGreaterThanOrEqual(0);
    expect(size.panel.top).toBeGreaterThanOrEqual(0);
    expect(size.panel.bottom).toBeLessThanOrEqual(size.viewHeight);
    expect(size.panel.right, 'the panel ends left of the side column').toBeLessThanOrEqual(
      size.viewWidth - SIDE_COLUMN
    );

    // AND: Upload is a 48 px button exactly as wide as its own content, neither
    // squeezed by the action row nor stretched, and inside the panel
    expect(
      Math.abs(size.upload.height - 48),
      `Upload height ${size.upload.height}`
    ).toBeLessThan(0.5);
    expect(
      Math.abs(size.upload.width - size.upload.intrinsicWidth),
      `Upload width ${size.upload.width}, its content's ${size.upload.intrinsicWidth}`
    ).toBeLessThan(0.5);
    // That content is 24 px of padding each side, a 20 px icon, an 8 px gap and
    // the word: with the font, all that sets the width. A copy of the button
    // changes with it, so these are pinned on their own.
    expect(size.upload.paddingLeft).toBe('24px');
    expect(size.upload.paddingRight).toBe('24px');
    expect(size.upload.gap).toBe('8px');
    expect(size.upload.iconWidth).toBe(20);
    expect(size.upload.iconHeight).toBe(20);
    expect(size.upload.label).toBe('Upload');
    expect(size.upload.left).toBeGreaterThanOrEqual(size.panel.left);
    expect(size.upload.top).toBeGreaterThanOrEqual(size.panel.top);
    expect(size.upload.right).toBeLessThanOrEqual(size.panel.right);
    expect(size.upload.bottom).toBeLessThanOrEqual(size.panel.bottom);

    await page.screenshot({ path: testInfo.outputPath('upload-dialog-390.png') });

    // AND: no Tags field. Checked last, so a run against a dialog that still has
    // one measures and pictures it before failing here.
    await expect(modal.getByLabel(/tags/i)).toHaveCount(0);
    await expect(modal.getByTestId('photo-upload-tags-input')).toHaveCount(0);
    await expect(modal.getByText(/comma-separated/i)).toHaveCount(0);
  });

  for (const { id, sideColumn } of [
    { id: 'DW-671-E2E-001', sideColumn: false },
    { id: 'DW-671-E2E-002', sideColumn: true },
  ]) {
    test(`[P1] ${id} on a phone${sideColumn ? ' with the side column' : ''}, the caption's countdown sits on its own line under the first hint`, async ({
      page,
      interceptNetworkCall,
    }, testInfo) => {
      // GIVEN: a phone-sized screen, too narrow for the two hints side by side
      if (sideColumn) await emulateSideColumn(page);
      await page.setViewportSize(PHONE_VIEWPORT);

      // WHEN: a picture is chosen, which shows the caption box and its hints
      const size = await measureCaptionHints(page, interceptNetworkCall);
      await expect(page.getByTestId('nav-dock')).toHaveAttribute(
        'data-form',
        sideColumn ? 'column' : 'bottom'
      );
      await page.screenshot({
        path: testInfo.outputPath(`caption-hints-390${sideColumn ? '-side-column' : ''}.png`),
      });

      // THEN: each hint is one line of text
      expect(size.viewWidth, 'premise: the page is at phone size').toBe(PHONE_VIEWPORT.width);
      expect(size.sameRow, 'premise: the two hints share one row element').toBe(true);
      expect(size.hint.height, 'the first hint is one line').toBeLessThan(
        size.hint.lineHeight * 1.5
      );
      expect(size.countdown.height, 'the countdown is one line').toBeLessThan(
        size.countdown.lineHeight * 1.5
      );

      // AND: the countdown starts under the first hint, at the same left edge
      expect(size.countdown.top).toBeGreaterThanOrEqual(size.hint.bottom);
      expect(Math.abs(size.countdown.left - size.hint.left)).toBeLessThan(0.5);

      // AND: neither runs out of the row
      expect(size.hint.right).toBeLessThanOrEqual(size.row.right + 0.5);
      expect(size.countdown.right).toBeLessThanOrEqual(size.row.right + 0.5);
    });
  }

  test('[P1] DW-707-E2E-001 on a phone with the side column, each part of the size line under the preview is one line', async ({
    page,
    interceptNetworkCall,
  }, testInfo) => {
    // GIVEN: a phone-sized screen with the side column, too narrow for the two parts side by side
    await emulateSideColumn(page);
    await page.setViewportSize(PHONE_VIEWPORT);

    // WHEN: a picture is chosen, which shows the preview and its size line
    const size = await measureSizeLine(page, interceptNetworkCall);
    await expect(page.getByTestId('nav-dock')).toHaveAttribute('data-form', 'column');
    await page.screenshot({ path: testInfo.outputPath('size-line-390-side-column.png') });

    // THEN: each part is one line of text
    expect(size.viewWidth, 'premise: the page is at phone size').toBe(PHONE_VIEWPORT.width);
    expect(size.sameRow, 'premise: the two parts share one row element').toBe(true);
    expect(size.original.height, '"Original size" is one line').toBeLessThan(
      size.original.lineHeight * 1.5
    );
    expect(size.compressed.height, '"Will compress to" is one line').toBeLessThan(
      size.compressed.lineHeight * 1.5
    );

    // AND: "Will compress to" starts under "Original size", at the same left edge
    expect(size.compressed.top).toBeGreaterThanOrEqual(size.original.bottom);
    expect(Math.abs(size.compressed.left - size.original.left)).toBeLessThan(0.5);
    expect(Math.abs(size.original.left - size.row.left)).toBeLessThan(0.5);

    // AND: neither runs out of the row
    expect(size.original.right).toBeLessThanOrEqual(size.row.right + 0.5);
    expect(size.compressed.right).toBeLessThanOrEqual(size.row.right + 0.5);
  });

  test('[P1] DW-671-E2E-003 on a wide screen, the two caption hints share one line', async ({
    page,
    interceptNetworkCall,
  }, testInfo) => {
    // GIVEN: a screen wide enough for the two hints side by side
    await page.setViewportSize({ width: 1280, height: 800 });

    const size = await measureCaptionHints(page, interceptNetworkCall);
    await page.screenshot({ path: testInfo.outputPath('caption-hints-1280.png') });

    // THEN: both are one line, level with each other
    expect(size.viewWidth, 'premise: the page is at the wide size').toBe(1280);
    expect(size.sameRow, 'premise: the two hints share one row element').toBe(true);
    expect(size.hint.height).toBeLessThan(size.hint.lineHeight * 1.5);
    expect(size.countdown.height).toBeLessThan(size.countdown.lineHeight * 1.5);
    expect(Math.abs(size.countdown.top - size.hint.top)).toBeLessThan(0.5);

    // AND: the first hint starts the row, the countdown ends it, with space between
    expect(Math.abs(size.hint.left - size.row.left)).toBeLessThan(0.5);
    expect(Math.abs(size.countdown.right - size.row.right)).toBeLessThan(0.5);
    expect(size.countdown.left - size.hint.right).toBeGreaterThanOrEqual(HINT_GAP_PX);
  });
});
