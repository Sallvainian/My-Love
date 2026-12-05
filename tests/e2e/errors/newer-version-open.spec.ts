/**
 * E2E: a newer version open in another window (DW-610).
 *
 * An open website window stays on its build (services/webUpdates.ts), so with
 * two windows open, a newer build that raises `DB_VERSION` upgrades the device's
 * database under the older window. The older window lets go of its handle and
 * every later open there is refused, so it can no longer read or save anything
 * on the device. It now says so, with Refresh, and does not reload by itself.
 *
 * The newer window here is a second page of the same browser on a static file
 * of the same origin that opens `my-love-db` one version above the app's, which
 * is what a newer build's first open does to the database. (A real second build
 * would add only a service worker and a build step, the subject of
 * `tests/e2e/offline/web-update-no-reload.spec.ts`.) The dev server keeps
 * serving the older build, so after Refresh the window starts that build again
 * and its opens are refused: the second way the message is reached.
 *
 * Test data: this worker's own signed-in user. Nothing is written to the
 * server; the typed note is never sent. The browser context, and the bumped
 * database with it, ends with the test.
 */
import type { Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import { composerInput } from '../../support/helpers/love-notes';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

const DB_NAME = 'my-love-db';
const MESSAGE = 'A newer version of the app is open in another window.';
const NOTE = 'A half-typed note that must survive a newer window';

const toast = (page: Page) => page.getByTestId('newer-version-toast');

/** The version of `my-love-db` the browser holds, or null before the app has created it. */
function storedVersion(page: Page): Promise<number | null> {
  return page.evaluate(async (name) => {
    const found = (await indexedDB.databases()).find((db) => db.name === name);
    return found?.version ?? null;
  }, DB_NAME);
}

/**
 * Opens `my-love-db` at `version` from `page`, as a newer build would, and
 * closes it again. Answers 'upgraded' once the upgrade has run, or 'blocked'
 * when another window keeps its handle (then the open waits, so it is closed
 * as soon as it lands).
 */
function openNewerVersion(page: Page, version: number): Promise<'upgraded' | 'blocked'> {
  return page.evaluate(
    ({ name, next }) =>
      new Promise<'upgraded' | 'blocked'>((resolve, reject) => {
        const open = indexedDB.open(name, next);
        let blocked = false;
        open.onblocked = () => {
          blocked = true;
          resolve('blocked');
        };
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          open.result.close();
          if (!blocked) resolve('upgraded');
        };
      }),
    { name: DB_NAME, next: version }
  );
}

test.describe('a newer version open in another window', () => {
  test('[P1] the older window says so and offers Refresh, and keeps its typed note', async ({
    page,
    context,
  }) => {
    await dismissWelcomeSplash(page);
    let loads = 0;
    // Only a document load counts: opening a view pushes history without loading.
    page.on('load', () => {
      loads += 1;
    });

    // GIVEN: the app is open on Love Notes with a half-typed note, and has
    // created the database at its own version.
    await page.goto('/notes');
    await expect(composerInput(page)).toBeVisible();
    await expect.poll(() => storedVersion(page)).not.toBeNull();
    const current = (await storedVersion(page)) as number;
    await composerInput(page).fill(NOTE);
    await page.evaluate(() => {
      (window as unknown as { __marker: string }).__marker = 'same-window';
    });
    const loadsBefore = loads;
    expect(loadsBefore).toBe(1);
    await expect(toast(page)).toHaveCount(0);

    // WHEN: a second window, on a newer build, opens the database one version up.
    const newer = await context.newPage();
    await newer.goto('/vite.svg');
    expect(await openNewerVersion(newer, current + 1)).toBe('upgraded');
    expect(await storedVersion(newer)).toBe(current + 1);

    // THEN: the older window says a newer version is open, with Refresh.
    await expect(toast(page)).toBeVisible();
    await expect(toast(page)).toHaveAttribute('role', 'status');
    await expect(toast(page).getByText(MESSAGE, { exact: true })).toBeVisible();
    await expect(toast(page).getByRole('button', { name: 'Refresh' })).toBeVisible();
    // The newer window shows nothing: it is not the one left behind.
    await expect(newer.getByTestId('newer-version-toast')).toHaveCount(0);

    // AND: nothing reloaded by itself, so the typed note is still there.
    await expect(composerInput(page)).toHaveValue(NOTE);
    expect(loads).toBe(loadsBefore);
    expect(await page.evaluate(() => (window as unknown as { __marker?: string }).__marker)).toBe(
      'same-window'
    );

    // WHEN: the person taps Refresh.
    await toast(page).getByRole('button', { name: 'Refresh' }).click();

    // THEN: the window reloads once. The dev server still serves the older
    // build, whose opens the newer database refuses, so it says so again.
    await expect.poll(() => loads).toBe(loadsBefore + 1);
    expect(await page.evaluate(() => (window as unknown as { __marker?: string }).__marker)).toBe(
      undefined
    );
    await expect(toast(page)).toBeVisible();
    await expect(toast(page).getByText(MESSAGE, { exact: true })).toBeVisible();
    expect(await storedVersion(page)).toBe(current + 1);
  });
});
