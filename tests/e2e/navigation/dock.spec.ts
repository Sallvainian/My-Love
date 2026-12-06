/**
 * E2E: Bottom dock navigation
 *
 * The dock and the Settings gear against the real app: every destination is on
 * screen without a tap, each is one tap away, and aria-current follows the view.
 * Plus the /settings deep link. Four of the five `settings` registration sites
 * are untypechecked (AGENTS.md:28) — the two App route ternaries, the render
 * chain and the gear itself — so a missed one still compiles, renders nothing
 * and resets to Home on reload. The reload case below is the only thing that
 * catches that. Settings has its own bar instead of the app header, so while it
 * is open there is no gear to carry aria-current: the dock's five buttons are
 * all not-current and `settings-view` is the witness.
 */
import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';
import { navigateTo } from '../../support/helpers/navigation';
import { emulateSideColumn, SIDE_COLUMN } from '../../support/helpers/love-notes-thread';
import { createPhotoInsert } from '../../support/factories/photos';
import { PHONE_VIEWPORT } from '../../support/helpers/viewports';
import { PHOTOS_QUERY_ALL_REQUESTS, STORAGE_OBJECT_READS } from '../../support/helpers/reads';

const DOCK_DESTINATIONS = ['home', 'daily', 'notes', 'photos', 'partner'] as const;
/** The dock's accessible names, in DOM order. */
const DOCK_LABELS = ['Home', 'Daily', 'Love Notes', 'Photos', 'Partner'] as const;
const ALL_DESTINATIONS = [...DOCK_DESTINATIONS, 'settings'] as const;

const PATHS: Record<(typeof ALL_DESTINATIONS)[number], RegExp> = {
  home: /\/$/,
  daily: /\/daily$/,
  notes: /\/notes$/,
  photos: /\/photos$/,
  partner: /\/partner$/,
  settings: /\/settings$/,
};

/**
 * What shows that each dock destination's view rendered. Photos renders one of
 * two roots depending on whether the account has photos.
 */
const VIEW_WITNESS: Record<(typeof DOCK_DESTINATIONS)[number], (page: Page) => Locator> = {
  home: (page) => page.getByTestId('message-text'),
  daily: (page) => page.getByTestId('daily-question-view'),
  notes: (page) => page.getByTestId('love-notes-view'),
  photos: (page) =>
    page.getByTestId('photo-gallery').or(page.getByTestId('photo-gallery-empty-state')),
  partner: (page) => page.getByTestId('partner-view'),
};

/**
 * Where the page's content sits across the screen, in CSS px: the viewport's
 * width, the width the page is laid out in (`clientWidth`, never a literal 390:
 * a classic, non-overlay scrollbar narrows it), the content box of `<main>`
 * (its box less its own side padding), the box of the view inside it
 * (`viewTestId`), and the dock's box.
 */
async function acrossTheScreen(page: Page, viewTestId: string) {
  return page.evaluate((id) => {
    const main = document.querySelector('main#main-content');
    const view = document.querySelector(`[data-testid="${id}"]`);
    const dock = document.querySelector('[data-testid="nav-dock"]');
    if (!main || !view || !dock) throw new Error(`[dock.spec] no <main>, ${id} or dock`);
    const mainBox = main.getBoundingClientRect();
    const viewBox = view.getBoundingClientRect();
    const dockBox = dock.getBoundingClientRect();
    const style = getComputedStyle(main);
    return {
      viewport: window.innerWidth,
      width: document.documentElement.clientWidth,
      content: {
        left: mainBox.left + parseFloat(style.paddingLeft),
        right: mainBox.right - parseFloat(style.paddingRight),
      },
      view: { left: viewBox.left, right: viewBox.right, inMain: main.contains(view) },
      dock: { left: dockBox.left, right: dockBox.right, width: dockBox.width },
    };
  }, viewTestId);
}

test.describe('Bottom Dock', () => {
  test.beforeEach(async ({ page }) => {
    await dismissWelcomeSplash(page);
  });

  test('[P1] should show the dock and the gear without any tap', async ({ page }) => {
    await page.goto('/');

    const dock = page.getByTestId('nav-dock');
    await expect(dock).toBeVisible();
    for (const view of DOCK_DESTINATIONS) {
      await expect(dock.getByTestId(`nav-${view}`)).toBeVisible();
    }
    // The buttons read Home, Daily, Love Notes, Photos, Partner, in that order.
    const dockButtons = dock.locator('button[data-testid^="nav-"]');
    await expect(dockButtons).toHaveCount(DOCK_LABELS.length);
    for (const [index, label] of DOCK_LABELS.entries()) {
      await expect(dockButtons.nth(index)).toHaveAttribute('aria-label', label);
    }

    // Settings is the gear in the top bar, not a dock item.
    const gear = page.getByTestId('app-header').getByTestId('nav-settings');
    await expect(gear).toBeVisible();
    await expect(dock.getByTestId('nav-settings')).toHaveCount(0);

    await expect(page.getByTestId('nav-scripture')).toHaveCount(0);
    await expect(page.getByLabel('Scripture')).toHaveCount(0);
  });

  test('[P1] should reach each destination in one tap with aria-current following', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByTestId('nav-home')).toHaveAttribute('aria-current', 'page');

    // Home last, so it is a real navigation rather than the starting state.
    for (const view of [...ALL_DESTINATIONS.slice(1), 'home'] as const) {
      await page.getByTestId(`nav-${view}`).click();

      await expect(page).toHaveURL(PATHS[view]);
      if (view === 'settings') {
        // Settings' own bar replaces the header, gear included: nothing in the
        // chrome is current, and the view itself is the witness.
        await expect(page.getByTestId('settings-view')).toBeVisible();
        await expect(page.getByTestId('app-header')).toHaveCount(0);
        await expect(page.getByTestId('nav-settings')).toHaveCount(0);
      } else {
        await expect(page.getByTestId(`nav-${view}`)).toHaveAttribute('aria-current', 'page');
      }
      for (const other of ALL_DESTINATIONS.filter((v) => v !== view)) {
        await expect(page.getByTestId(`nav-${other}`)).not.toHaveAttribute('aria-current', 'page');
      }
      // The dock stays on every view, Love Notes included.
      await expect(page.getByTestId('nav-dock')).toBeVisible();
    }
  });

  test('[P1] should keep the Love Notes composer above the dock without scrolling', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE_VIEWPORT);
    await page.goto('/notes');

    const sendButton = page.getByLabel(/send message/i);
    await expect(page.getByLabel(/love note message input/i)).toBeVisible();
    await expect(sendButton).toBeVisible();

    const sendBox = await sendButton.boundingBox();
    const dockBox = await page.getByTestId('nav-dock').boundingBox();
    if (!sendBox || !dockBox) throw new Error('[dock.spec] expected composer and dock boxes');
    expect(sendBox.y + sendBox.height).toBeLessThanOrEqual(dockBox.y);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('[P1] should open each view at its top, not at the scroll the last one left', async ({
    page,
  }) => {
    // Short enough that Daily and Home both scroll at phone width. (Partner,
    // now a single card, does not.)
    await page.setViewportSize({ width: PHONE_VIEWPORT.width, height: 600 });
    await page.goto('/daily');
    await expect(VIEW_WITNESS.daily(page)).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 400));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

    await page.getByTestId('nav-dock').getByTestId('nav-home').click();
    await expect(VIEW_WITNESS.home(page)).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight))
      .toBeGreaterThan(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test('[P1] should put the Photos Upload button in the page header, not floating', async ({
    page,
    interceptNetworkCall,
  }) => {
    await page.setViewportSize(PHONE_VIEWPORT);

    // The header Upload button renders only beside a non-empty grid, so photos are mocked
    // rather than left to whatever the pool account holds.
    const photosCall = interceptNetworkCall({
      url: PHOTOS_QUERY_ALL_REQUESTS,
      method: 'GET',
      fulfillResponse: {
        status: 200,
        body: [
          createPhotoInsert({
            id: 'dock-photo-1',
            user_id: 'test-user',
            storage_path: 'photos/dock.jpg',
            file_size: 100000,
            mime_type: 'image/jpeg',
            width: 800,
            height: 600,
            caption: 'Dock photo',
            created_at: new Date().toISOString(),
          }),
        ],
      },
    });

    // Stub storage URLs so thumbnails resolve
    await page.route(STORAGE_OBJECT_READS, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'image/jpeg',
        body: Buffer.from('fake-image'),
      })
    );

    await page.goto('/photos');
    await photosCall;

    // The testid is kept from the old floating FAB it replaced.
    const upload = page.getByTestId('photo-gallery-upload-fab');
    await expect(upload).toBeVisible();

    const position = await upload.evaluate((el) => getComputedStyle(el).position);
    expect(position).not.toBe('fixed');

    await upload.click();
    await expect(page.getByTestId('photo-upload-modal')).toBeVisible();
  });

  test('[P0] should reach Settings from the gear and survive a reload', async ({ page }) => {
    await page.goto('/');

    // WHEN: The gear is tapped
    await navigateTo(page, 'settings');

    // THEN: Settings renders and the URL is /settings
    await page.waitForURL('**/settings');
    await expect(page.getByTestId('settings-view')).toBeVisible();
    await expect(page.getByTestId('settings-sign-out')).toBeVisible();

    // WHEN: The page is reloaded on that URL
    await page.reload();

    // THEN: Settings renders again rather than resetting to Home — the initial
    // route ternary is untypechecked, so only this catches a missed entry.
    await expect(page.getByTestId('settings-view')).toBeVisible();
    await expect(page).toHaveURL(/\/settings$/);
    // Settings' own bar stands in for the header, so there is no gear to be current.
    await expect(page.getByTestId('settings-bar')).toBeVisible();
    await expect(page.getByTestId('nav-settings')).toHaveCount(0);
  });

  // The dock's form changes with the screen (a side-column capsule on the Duo),
  // and a reload mounts it afresh: each destination must survive one.
  for (const view of DOCK_DESTINATIONS) {
    test(`[P0] should keep ${view} and its dock button current across a reload`, async ({
      page,
    }) => {
      // Start elsewhere, so the tap is a real navigation.
      await page.goto(view === 'home' ? '/daily' : '/');
      await expect(page.getByTestId('nav-dock')).toBeVisible();

      // WHEN: Its dock button is tapped
      await navigateTo(page, view);
      await expect(page).toHaveURL(PATHS[view]);
      await expect(VIEW_WITNESS[view](page)).toBeVisible();

      // AND: The page is reloaded on that URL
      await page.reload();

      // THEN: The view renders again and its button alone is current
      await expect(page).toHaveURL(PATHS[view]);
      await expect(VIEW_WITNESS[view](page)).toBeVisible();
      await expect(page.getByTestId(`nav-${view}`)).toHaveAttribute('aria-current', 'page');
      for (const other of ALL_DESTINATIONS.filter((v) => v !== view)) {
        await expect(page.getByTestId(`nav-${other}`)).not.toHaveAttribute('aria-current', 'page');
      }
    });
  }

  // SHELL-03: the side column takes its width from the page. `<main>` pads by
  // `--dock-left`/`--dock-right` (index.css), which nothing typechecks.
  for (const side of ['right', 'left'] as const) {
    test(`[P1] should end the page's content at the side column's edge, column on the ${side}`, async ({
      page,
    }) => {
      // GIVEN: A phone-size page with the 84px side column on one side only
      await emulateSideColumn(page, side);
      await page.setViewportSize(PHONE_VIEWPORT);
      await page.goto('/');
      await expect(page.getByTestId('nav-dock')).toHaveAttribute('data-form', 'column');
      await expect(page.locator('html')).toHaveAttribute('data-dock', `column-${side}`);

      for (const { view, viewTestId } of [
        { view: 'home', viewTestId: 'home-view' },
        { view: 'notes', viewTestId: 'love-notes-view' },
      ] as const) {
        // WHEN: Home shows, then Love Notes (a view pinned to the screen)
        if (view !== 'home') await navigateTo(page, view);
        await expect(page).toHaveURL(PATHS[view]);
        await expect(page.getByTestId(viewTestId)).toBeVisible();
        await expect(page.getByTestId('nav-dock')).toHaveAttribute('data-form', 'column');

        const {
          viewport,
          width,
          content,
          view: viewBox,
          dock,
        } = await acrossTheScreen(page, viewTestId);
        expect(viewport, 'premise: the phone width').toBe(PHONE_VIEWPORT.width);
        expect(viewBox.inMain, `premise: ${viewTestId} is inside <main>`).toBe(true);
        expect(dock.width, 'premise: the dock capsule has a width').toBeGreaterThan(0);
        // The strip's inner edge, and the screen edge on the side with no column
        const strip = side === 'right' ? width - SIDE_COLUMN : SIDE_COLUMN;

        if (side === 'right') {
          // THEN: The content box ends at the strip's edge, not under it or short of it
          expect(content.right, `${view}: <main>'s content`).toBeLessThanOrEqual(strip);
          expect(content.right, `${view}: <main>'s content`).toBeGreaterThanOrEqual(strip - 1);
          expect(content.left, `${view}: <main>'s content, other side`).toBe(0);
          // AND: The view inside it does not escape the padding
          expect(viewBox.right, `${view}: ${viewTestId}`).toBeLessThanOrEqual(strip);
          expect(viewBox.left, `${view}: ${viewTestId}`).toBeGreaterThanOrEqual(0);
          // AND: The dock capsule is inside the strip
          expect(dock.left, `${view}: the dock`).toBeGreaterThanOrEqual(strip);
          expect(dock.right, `${view}: the dock`).toBeLessThanOrEqual(width);
        } else {
          expect(content.left, `${view}: <main>'s content`).toBeGreaterThanOrEqual(strip);
          expect(content.left, `${view}: <main>'s content`).toBeLessThanOrEqual(strip + 1);
          expect(content.right, `${view}: <main>'s content, other side`).toBe(width);
          expect(viewBox.left, `${view}: ${viewTestId}`).toBeGreaterThanOrEqual(strip);
          expect(viewBox.right, `${view}: ${viewTestId}`).toBeLessThanOrEqual(width);
          expect(dock.right, `${view}: the dock`).toBeLessThanOrEqual(strip);
          expect(dock.left, `${view}: the dock`).toBeGreaterThanOrEqual(0);
        }
      }
    });
  }

  test('[P0] should go back to Home, not the previous view, from Settings', async ({ page }) => {
    await page.goto('/');
    await navigateTo(page, 'daily');
    await page.waitForURL('**/daily');

    await navigateTo(page, 'settings');
    await page.waitForURL('**/settings');
    await expect(page.getByTestId('settings-view')).toBeVisible();

    // WHEN: Browser back
    await page.goBack();

    // THEN: Home, the bottom of the history: a dock view sits on Home alone
    await page.waitForURL((url) => url.pathname === '/');
    await expect(page.getByTestId('nav-home')).toHaveAttribute('aria-current', 'page');
  });
});
