/**
 * Steps the first-frame specs share whatever screen they open: waiting until
 * the app has started on Home, and the screenshot each way in saves for the
 * review.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel. The frame
 * recorder is `first-frames.ts`; Love Notes' own steps (its thread fixture, its
 * opening, its screenshot) are in `love-notes-first-frame.ts`.
 */
import type { Locator, Page, TestInfo } from '@playwright/test';
import { expect } from '../merged-fixtures';

/** The app has finished starting and shows Home. */
export async function homeShown(page: Page) {
  await expect(page.getByTestId('nav-dock')).toBeVisible();
  await expect(page.getByTestId('app-data-loading-screen')).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
}

/** What a review screenshot waits for before it is taken. */
export interface ShotWaits {
  /** Every one of these is visible */
  shows?: Locator[];
  /** None of these is drawn any more (the screen the way in left) */
  gone?: Locator[];
  /** Scrolled to the middle of the view first: near the top of a page an
   * element can sit under the dock, which is fixed over the content */
  centre?: Locator;
}

/**
 * A screenshot of a screen as it first shows, for the review: once every
 * `shows` locator is visible and every `gone` one has left, and `centre` is
 * scrolled to the middle, saves `<file>.png` in the test's output folder.
 */
export async function reviewShot(
  page: Page,
  testInfo: TestInfo,
  file: string,
  waits: ShotWaits
): Promise<void> {
  for (const locator of waits.shows ?? []) await expect(locator).toBeVisible();
  for (const locator of waits.gone ?? []) await expect(locator).toHaveCount(0);
  if (waits.centre) {
    await waits.centre.evaluate((element) => element.scrollIntoView({ block: 'center' }));
  }
  await page.screenshot({ path: testInfo.outputPath(`${file}.png`) });
}
