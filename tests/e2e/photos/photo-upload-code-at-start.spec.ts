/**
 * E2E: the upload sheet's code arrives with the app, so a connection lost just
 * after the page has loaded cannot replace the app with the error screen
 * (DW-756).
 *
 * `App.tsx` mounts the closed upload sheet once start-up ends. Its code used to
 * be a lazy chunk fetched only then, so offline before it arrived the failed
 * import reached the top error boundary, which replaced the whole app (PR
 * #561's CI). The sheet now ships with the app, as the dock's views do.
 *
 * Every request for the sheet's code made after the document has loaded
 * (`domcontentloaded`, by which every static import has arrived) is answered
 * as a lost connection. Photos must still show, and its upload button must open
 * the sheet.
 *
 * playwright-utils deviation: the request is refused with `page.route`, which
 * is in place before the navigation and can abort a request;
 * `interceptNetworkCall` can do neither.
 */
import { test, expect } from '../../support/merged-fixtures';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

/** The upload sheet's module: `PhotoUpload.tsx` on the dev server, or a built chunk. */
const UPLOAD_SHEET_CODE = /\/PhotoUpload[^/]*\.(tsx|js)(\?|$)/;

test('[P1] the upload sheet opens with no code fetched after the page has loaded', async ({
  page,
}) => {
  await dismissWelcomeSplash(page);
  let loaded = false;
  let refused = 0;
  page.on('domcontentloaded', () => {
    loaded = true;
  });
  // playwright-utils deviation: see the file header.
  await page.route(UPLOAD_SHEET_CODE, (route) => {
    if (!loaded) return route.continue();
    refused += 1;
    return route.abort('internetdisconnected');
  });

  await page.goto('/photos');
  await expect(
    page.getByTestId('photo-gallery-grid').or(page.getByTestId('photo-gallery-empty-state'))
  ).toBeVisible();
  await page
    .getByTestId('photo-gallery-upload-fab')
    .or(page.getByTestId('photo-gallery-empty-upload-button'))
    .click();

  await expect(page.getByTestId('photo-upload-modal')).toBeVisible();
  await expect(page.getByTestId('error-boundary-fallback')).toHaveCount(0);
  expect(refused, 'no code for the sheet is asked for after the page has loaded').toBe(0);
});
