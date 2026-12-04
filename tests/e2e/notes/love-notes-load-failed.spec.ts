/**
 * E2E: Love Notes opened while the thread read fails says so in a sentence
 * written for a person.
 *
 * The banner used to read "Failed to fetch notes", a label written for the
 * code. Now it reads "Couldn't load your notes. Try again.", and the database's
 * own words ("canceling statement due to statement timeout") stay in the
 * console log, as before.
 *
 * The thread read is answered with PostgREST's statement-timeout error, in
 * this browser only, for this worker's pooled account. A new browser holds no
 * saved thread, so the thread is empty and the banner shows. Nothing is
 * written, so there is nothing to delete. Saves a 390x844 screenshot under the
 * test's output folder.
 */
import { test, expect } from '../../support/merged-fixtures';
import { LOVE_NOTES_READ } from '../../support/helpers/reads';
import { PHONE_VIEWPORT } from '../../support/helpers/streak-up';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

/** What the banner reads when a thread load failed for a reason with no sentence of its own. */
const LOAD_FAILED = "Couldn't load your notes. Try again.";
/** What PostgREST answers, with status 500, when Postgres ends a query that ran too long. */
const STATEMENT_TIMEOUT = {
  code: '57014',
  details: null,
  hint: null,
  message: 'canceling statement due to statement timeout',
};

test.use({ viewport: PHONE_VIEWPORT });

test.beforeEach(async ({ page }) => {
  await dismissWelcomeSplash(page);
});

test.describe('Love Notes: the thread read fails', () => {
  test(
    '[P1] a read the server answers with an error shows the load sentence, never the database message',
    // The stubbed 500 is the subject; without this the network monitor fails
    // the test on the very response it was told to inject.
    { annotation: [{ type: 'skipNetworkMonitoring' }] },
    async ({ page }, testInfo) => {
      // GIVEN: the server answers every thread read with an error.
      let answered = 0;
      // playwright-utils deviation: the page starts more than one thread load and each must be answered with the error; interceptNetworkCall answers one call.
      await page.route(LOVE_NOTES_READ, (route) => {
        if (route.request().method() !== 'GET') return route.continue();
        answered += 1;
        return route.fulfill({ status: 500, json: STATEMENT_TIMEOUT });
      });

      // WHEN: Love Notes opens.
      await page.goto('/notes');
      await expect(page.getByTestId('love-notes-view')).toBeVisible();

      // THEN: the banner says the notes could not be loaded, in the app's words.
      const banner = page.getByTestId('notes-error-banner');
      await expect(banner).toBeVisible();
      await expect(banner).toHaveText(LOAD_FAILED);
      expect(answered, 'the thread read was the one answered with the error').toBeGreaterThan(0);
      await expect(page.getByRole('alert')).toHaveCount(1);
      await expect(page.getByRole('main')).not.toContainText(STATEMENT_TIMEOUT.message);
      // The banner fades in; it is pictured once fully drawn.
      await expect(banner.locator('xpath=..')).toHaveCSS('opacity', '1');
      await page.screenshot({ path: testInfo.outputPath('load-answered-error.png') });
    }
  );
});
