/**
 * E2E: with no photo list saved on the device, Photos shows grey placeholder
 * tiles while the list read is out, and the error card once it fails (epic 17,
 * story 17.20; E17-REQ-27, trace PHOTO-02).
 *
 * The first-frame specs name the placeholders and the error card only as
 * things that must not appear over a saved list. Here nothing is saved: a new
 * browser context has no `photos` copy, and the list read is held from before
 * the app loads, so no answer can save one. While it is held the nine
 * placeholders stand in for the grid, with no grid, empty state or error card.
 * The read then fails as a dropped connection, and the card headed "Failed to
 * load photos" replaces them, with its "Try Again" button. Pressing the button
 * is the component test's subject (`PhotoGallery.kit.test.tsx`).
 *
 * No photo is seeded and no row is written: every list read is held and then
 * aborted, so the test never sees the worker pair's album.
 *
 * Run:
 *   supabase start
 *   npx playwright test tests/e2e/photos/photo-album-loading-and-error.spec.ts --project=chromium
 */
import { log } from '@seontechnologies/playwright-utils';
import { test, expect } from '../../support/merged-fixtures';
import { holdReadsThenFail, readsPast } from '../../support/helpers/abort-reads';
import { savedPhotoIds } from '../../support/helpers/photos';
import { PHOTOS_LIST_READ } from '../../support/helpers/reads';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

test.describe('Photos with no list saved on the device', () => {
  test('[P1] shows nine grey placeholders while the list read is out, then the error card when it fails', async ({
    page,
  }) => {
    await dismissWelcomeSplash(page);
    // Installed before the app loads and signs in, so no list read is answered.
    const listRead = await holdReadsThenFail(page, PHOTOS_LIST_READ);

    await page.goto('/photos');
    // The signed-in app has asked for the list, and the read is held.
    await readsPast(listRead, 0);

    await log.step('While the read is out: the placeholders, and nothing else');
    await expect(page.getByRole('heading', { level: 1, name: 'Photos' })).toBeVisible();
    const placeholders = page
      .getByTestId('photo-gallery-skeleton-grid')
      .getByTestId('photo-grid-skeleton');
    await expect(placeholders).toHaveCount(9);
    for (const placeholder of await placeholders.all()) {
      await expect(placeholder).toBeVisible();
    }
    await expect(page.getByTestId('photo-gallery-grid')).toHaveCount(0);
    await expect(page.getByTestId('photo-gallery-empty-state')).toHaveCount(0);
    await expect(page.getByTestId('photo-gallery-error-state')).toHaveCount(0);
    expect(await savedPhotoIds(page), 'premise: no photo list is saved on the device').toBeNull();

    await log.step('The read fails as a dropped connection: the error card');
    listRead.fail();
    const errorCard = page.getByTestId('photo-gallery-error-state');
    // postgrest-js retries a failed read (1 s, 2 s, 4 s) before it gives up
    await expect(errorCard).toBeVisible({ timeout: 30_000 });
    await expect(
      errorCard.getByRole('heading', { level: 2, name: 'Failed to load photos', exact: true })
    ).toBeVisible();
    await expect(errorCard.getByRole('button', { name: 'Try Again', exact: true })).toBeVisible();
    await expect(page.getByTestId('photo-gallery-skeleton')).toHaveCount(0);
  });
});
