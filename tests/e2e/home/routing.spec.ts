/**
 * P0 E2E: Navigation Routing
 *
 * Tests app-chrome visibility and basic navigation between views.
 * Moved from error-boundary.spec.ts (which now tests actual error recovery).
 *
 * "Navigation stays visible while a view opens" is carried by the bottom dock,
 * so `nav-dock` is the element that has to survive.
 */
import { test, expect } from '../../support/merged-fixtures';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';
import { navigateTo } from '../../support/helpers/navigation';

test.describe('Navigation Routing', () => {
  test.beforeEach(async ({ page }) => {
    await dismissWelcomeSplash(page);
  });

  test('[P0] should keep navigation visible when views load', async ({ page }) => {
    // GIVEN: User is authenticated (via auth fixture)
    await page.goto('/');

    // THEN: Navigation remains visible regardless of view state
    await expect(page.getByTestId('nav-dock')).toBeVisible();

    // WHEN: User navigates to a view that is not Home
    await navigateTo(page, 'photos');

    // THEN: Navigation is still visible
    await expect(page.getByTestId('nav-dock')).toBeVisible();
  });

  test('[P0] should allow navigating home from any view', async ({ page }) => {
    // GIVEN: User is authenticated and on a non-home view
    await page.goto('/');
    await expect(page.getByTestId('nav-dock')).toBeVisible();

    // Navigate to photos view
    await navigateTo(page, 'photos');
    await expect(page.getByTestId('nav-dock')).toBeVisible();

    // WHEN: User navigates back to home via the dock
    await navigateTo(page, 'home');

    // THEN: Home view loads and navigation remains functional. Both Home
    // witnesses render without a server answer: the dock marks Home current,
    // and the daily message comes from the bundled rows on the device.
    await expect(page.getByTestId('nav-dock')).toBeVisible();
    await expect(page.getByTestId('nav-home')).toHaveAttribute('aria-current', 'page');
    await expect(page.getByTestId('message-text')).toBeVisible();
  });
});
