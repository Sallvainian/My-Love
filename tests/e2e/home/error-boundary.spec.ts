/**
 * P0 E2E: View error boundary
 *
 * Critical path: when a view fails, `ViewErrorBoundary`
 * (src/components/ViewErrorBoundary/ViewErrorBoundary.tsx, wrapping every
 * non-Home view in src/App.tsx) replaces only that view with its fallback. The
 * bottom dock stays visible and Go Home returns to the home view.
 *
 * The failure is real, not simulated in the store: Playwright intercepts the
 * dev server's request for the Mood module, `MoodTracker.tsx`, the one view
 * `React.lazy` still imports (the dock's views and Settings ship in the main
 * chunk, so failing one of them would stop the app booting). No button opens
 * Mood, so the tests open it through the store. Aborting that request is
 * a failed dynamic import, the chunk-load case the fallback words as offline.
 * Answering it with a module that throws while it evaluates is any other
 * render-time error, which the fallback names and prints.
 *
 * Neither test asserts that Try Again recovers: `React.lazy` caches the
 * rejected import, so a retry in the same page fails again by design.
 *
 * Plain navigation between views, with no failure, is covered by
 * home/routing.spec.ts.
 */
import type { Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

/** The Mood view's module as the dev server serves it, with or without a query. */
const MOOD_TRACKER_MODULE = '**/src/components/MoodTracker/MoodTracker.tsx*';

/** Open Mood, which no button opens, through the store. */
const openMood = (page: Page) =>
  page.evaluate(() => window.__APP_STORE__?.getState().setView('mood'));

test.describe('Error Boundary', () => {
  test.beforeEach(async ({ page }) => {
    await dismissWelcomeSplash(page);
  });

  test('[P0] shows the view error and keeps the dock when a view throws while loading', async ({ page }) => {
    // GIVEN: The Mood module evaluates to a thrown error.
    // playwright-utils deviation: stubs an app JS module, not an API call, before the next navigation; interceptNetworkCall registers its route inside a test.step the caller cannot await, so nothing guarantees it is in place first.
    await page.route(MOOD_TRACKER_MODULE, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'text/javascript',
        body: 'throw new Error("E2E forced view failure");',
      })
    );
    await page.goto('/');
    await expect(page.getByTestId('nav-dock')).toBeVisible();

    // WHEN: Mood is opened.
    await openMood(page);

    // THEN: The boundary names the view and shows the error, and the dock stays.
    const boundary = page.getByTestId('view-error-boundary');
    await expect(boundary).toBeVisible();
    await expect(boundary.getByRole('heading')).toHaveText('Error loading mood');
    await expect(boundary).toContainText('E2E forced view failure');
    await expect(page.getByTestId('nav-dock')).toBeVisible();
  });

  test('[P0] shows the offline fallback when a view module fails to load, and Go Home returns home', async ({ page }) => {
    // GIVEN: The request for the Mood module fails, as it does offline.
    // playwright-utils deviation: aborts an app JS module, not an API call, before the next navigation; interceptNetworkCall registers its route inside a test.step the caller cannot await, so nothing guarantees it is in place first.
    await page.route(MOOD_TRACKER_MODULE, (route) => route.abort());
    await page.goto('/');
    await expect(page.getByTestId('nav-dock')).toBeVisible();

    // WHEN: Mood is opened.
    await openMood(page);

    // THEN: The boundary shows the chunk-load fallback, and the dock stays.
    const boundary = page.getByTestId('view-error-boundary');
    await expect(boundary).toBeVisible();
    await expect(boundary.getByRole('heading')).toHaveText("Can't load this page offline");
    await expect(page.getByTestId('nav-dock')).toBeVisible();

    // AND: Go Home leaves the failed view for the home view. Both witnesses
    // render without a server answer: the dock marks Home current, and Home's
    // daily message comes from the bundled rows on the device.
    await page.getByTestId('error-go-home').click();
    await expect(page.getByTestId('nav-home')).toHaveAttribute('aria-current', 'page');
    await expect(page.getByTestId('message-text')).toBeVisible();
    await expect(boundary).toHaveCount(0);
  });
});
