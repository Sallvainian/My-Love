/**
 * E2E: Home's "Together for" card counts calendar years (story 17.10)
 *
 * The worker pair's start is seeded five anniversaries, three days and twelve
 * hours before the page's clock, so the card reads exactly "5 years 3 days".
 * Any five years hold a 29 February: a card that counts a year as 365 days
 * reads "5 years 4 days" or more. The card's screenshot is saved for the
 * story's plan.
 *
 * The page clock is `clockAnchor()` (noon of the live day, at or behind real
 * time), and the start is built from it, so the count holds whenever the run
 * happens. `playwright.config.ts` sets no `timezoneId`, so the page counts
 * its years in the same zone this file builds the start in.
 *
 * Accounts: this worker's pooled pair. `seedPairDates` puts the pair's start
 * back as it was at teardown.
 */
import { test, expect } from '../../support/merged-fixtures';
import { clockAnchor } from '../../support/helpers/events';
import { openHome } from '../../support/helpers/home-screen';
import { seedPairDates } from '../../support/helpers/pair-dates';
import { PHONE_VIEWPORT } from '../../support/helpers/streak-up';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

/**
 * A start whose fifth anniversary is three days and twelve hours before
 * `anchor` (a local noon), from calendar parts. The twelve hours keep
 * "3 days" true across a daylight-saving change and however long the test runs.
 *
 * The anniversary is built first and moved back five years, not the other way
 * round: taking three days off in the start's year crosses the end of a
 * February of another length on 1 to 3 March of some years, and the card then
 * reads 2 or 4 days. A fifth anniversary on 29 February has no date five years
 * back, so there the start is 28 February at 18:00, whose anniversary is three
 * days and eighteen hours before the anchor.
 */
function startFiveYearsThreeDaysBefore(anchor: Date): Date {
  const fifth = new Date(
    anchor.getFullYear(),
    anchor.getMonth(),
    anchor.getDate() - 3,
    anchor.getHours() - 12
  );
  const start = new Date(
    fifth.getFullYear() - 5,
    fifth.getMonth(),
    fifth.getDate(),
    fifth.getHours()
  );
  if (start.getMonth() !== fifth.getMonth()) return new Date(fifth.getFullYear() - 5, 1, 28, 18);
  return start;
}

test.describe('Home\'s "Together for" card', () => {
  test.beforeEach(async ({ page }) => {
    await dismissWelcomeSplash(page);
    await page.setViewportSize(PHONE_VIEWPORT);
  });

  test('[P1] should read "5 years 3 days" for a start five anniversaries and three days back', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    // GIVEN: the pair's start five anniversaries, three days and twelve hours before the
    // page's clock
    const anchor = clockAnchor();
    const start = startFiveYearsThreeDaysBefore(anchor);
    await seedPairDates(supabaseAdmin, cleanup, { relationshipStart: start.toISOString() });
    await page.clock.install({ time: anchor });

    // WHEN: Home opens and the reads behind its cards answer
    const { couple } = await openHome(page, interceptNetworkCall);
    const [row] = couple.responseJson as { relationship_start: string | null }[];
    expect(Date.parse(row?.relationship_start ?? '')).toBe(start.getTime());

    // THEN: the card counts five calendar years and three days, over a padded clock
    const card = page.getByTestId('time-together');
    await expect(card).toBeVisible();
    await expect(card.getByRole('heading', { level: 3 })).toHaveText('Together for');
    await expect(card.getByTestId('countdown-value')).toHaveText('5 years 3 days');
    await expect(card.getByTestId('countdown-clock')).toHaveText(/^\d{2}h \d{2}m \d{2}s$/);
    await card.screenshot({ path: testInfo.outputPath('together-card.png') });
  });
});
