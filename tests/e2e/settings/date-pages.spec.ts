/**
 * E2E: Settings > Dates > the couple dates' and birthdays' own pages
 *
 * A linked pool account opens the partner's birthday page from the Dates list:
 * the title carries the partner's name, the Date row is read-only, the Footnote
 * says whose it is to set, and on the web there is no Remind me. Your birthday's
 * Date row opens the birthday field. A reload on a page stays on it: the Wedding
 * test waits for the couple-settings read of the first load and of the reload, and
 * for the Date row to be enabled, before it checks the page each time. With the
 * partner read faked unlinked, the Together since page falls back to the Dates
 * list. The save and Clear paths are driven in `couple-start-date.spec.ts` and
 * `birthdays-wedding.spec.ts`.
 *
 * The partner's birthday test seeds that birthday on the worker's own pair through
 * the admin client before sign-in, and teardown puts the column back as it was,
 * pass or fail (`seedPairDates`). The other tests seed nothing and write nothing;
 * the unlinked answer is a route on this browser only. Bottom-dock form on a phone
 * viewport, as `dates-list.spec.ts` runs.
 */
import { test, expect } from '../../support/merged-fixtures';
import { savedByLoadedDocument } from '../../support/helpers/local-copy';
import { seedPairDates } from '../../support/helpers/pair-dates';
import { observeReadAfterNavigation } from '../../support/helpers/read-after-navigation';
import {
  COUPLE_SETTINGS_READ,
  OWN_PROFILE_READ,
  PARTNER_ID_READS,
  partnerRecordRead,
} from '../../support/helpers/reads';
import { openSettingsFromHome } from '../../support/helpers/settings-screen';
import { PHONE_VIEWPORT } from '../../support/helpers/streak-up';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

/** A row the app read as an array of at most one (`maybeSingle`), or `undefined` for none. */
const firstRow = <T>(json: unknown): T | undefined =>
  (Array.isArray(json) ? json[0] : json) as T | undefined;

test.describe('Settings > Dates > date pages', () => {
  test.beforeEach(async ({ page }) => {
    await dismissWelcomeSplash(page);
    await page.setViewportSize(PHONE_VIEWPORT);
  });

  test("[P1] should open the partner's birthday page with a read-only Date row", async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }) => {
    // GIVEN: a linked account whose partner has a birthday stored, and the partner record read
    // armed before the sign-in that sends it
    const { partnerId } = await seedPairDates(supabaseAdmin, cleanup, {
      partnerBirthday: '1996-11-23',
    });
    const partnerRead = interceptNetworkCall({ method: 'GET', url: partnerRecordRead(partnerId) });
    await openSettingsFromHome(page, interceptNetworkCall);
    const partner = firstRow<{ display_name: string | null; birthday: string | null }>(
      (await partnerRead).responseJson
    );
    const partnerName = (partner?.display_name ?? '').trim();
    expect(partnerName).not.toBe('');
    expect(partner?.birthday).toBe('1996-11-23');

    // WHEN: the partner's row on the Dates list is tapped
    await page.getByTestId('settings-dates-row').click();
    await page.getByTestId('settings-dates-birthday-partner').click();

    // THEN: the small-title page opens, titled with the partner's name
    await expect(page).toHaveURL(/\/settings\/dates\/partner-birthday$/);
    await expect(
      page.getByRole('heading', { level: 1, name: `${partnerName}'s birthday` })
    ).toBeVisible();

    // THEN: the Date row is read-only and shows the seeded birthday as the list does
    const row = page.getByTestId('settings-partner-birthday-date');
    await expect(row).toHaveText(/^Date23 Nov$/);
    await expect(row.locator('button, svg')).toHaveCount(0);
    await expect(page.getByTestId('settings-date-row')).toHaveCount(0);

    // THEN: the Footnote says whose it is to set, and the website has no Remind me
    await expect(page.getByTestId('settings-partner-birthday-footnote')).toHaveText(
      `${partnerName} sets this in their Profile.`
    );
    await expect(page.getByTestId('settings-remind-me')).toHaveCount(0);

    // WHEN: back is tapped
    await page.getByRole('button', { name: 'Back' }).click();

    // THEN: the Dates list, one level up
    await expect(page).toHaveURL(/\/settings\/dates$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Dates' })).toBeVisible();
  });

  test("[P1] should open the birthday field from Your birthday's Date row", async ({
    page,
    interceptNetworkCall,
  }) => {
    // GIVEN: Settings open and the own profile read answered, which the Date row waits for
    const profileRead = interceptNetworkCall({ method: 'GET', url: OWN_PROFILE_READ });
    await openSettingsFromHome(page, interceptNetworkCall);
    expect((await profileRead).status).toBe(200);

    // WHEN: Dates, You, then the Date row are tapped
    await page.getByTestId('settings-dates-row').click();
    await page.getByTestId('settings-dates-birthday-self').click();
    await expect(page).toHaveURL(/\/settings\/dates\/birthday$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Your birthday' })).toBeVisible();
    await page.getByTestId('settings-date-row').click();

    // THEN: the one-field Date page opens on the birthday field
    await expect(page).toHaveURL(/\/settings\/dates\/birthday\/date$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Date' })).toBeVisible();
    await expect(page.getByTestId('settings-birthday-field')).toBeVisible();
    await expect(page.getByTestId('settings-birthday-field')).toHaveAttribute('type', 'date');
  });

  test('[P1] should stay on the Wedding page after a reload', async ({
    page,
    interceptNetworkCall,
  }) => {
    // GIVEN: the Wedding page opened by its address, its couple-settings read armed before the
    // load and answered, and the Date row enabled (the page enables it once that answer is in
    // the store, and would leave for the Dates list on an answer with no partner)
    const firstRead = interceptNetworkCall({ method: 'GET', url: COUPLE_SETTINGS_READ });
    await page.goto('/settings/dates/wedding');
    expect((await firstRead).status).toBe(200);
    await expect(page.getByTestId('settings-date-row')).toBeEnabled();
    await expect(page.getByRole('heading', { level: 1, name: 'Wedding' })).toBeVisible();

    // WHEN: the page reloads, and its own read has answered and been saved (the saved copy
    // enables the row at once, so a save by the reloaded document is the sign its store took
    // the answer)
    const reloadRead = observeReadAfterNavigation(page, {
      method: 'GET',
      url: COUPLE_SETTINGS_READ,
    });
    await page.reload();
    expect((await reloadRead).status).toBe(200);
    await expect.poll(() => savedByLoadedDocument(page, 'couple-settings')).toBe(true);

    // THEN: it is still the Wedding page
    await expect(page.getByTestId('settings-date-row')).toBeEnabled();
    await expect(page.getByRole('heading', { level: 1, name: 'Wedding' })).toBeVisible();
    await expect(page).toHaveURL(/\/settings\/dates\/wedding$/);
  });

  test('[P1] should fall back to the Dates list from Together since when unlinked', async ({
    page,
  }) => {
    // GIVEN: this browser only, the partner_id read answers unset (the pool couple stays
    // linked in the database)
    // playwright-utils deviation: the route must be installed before the next navigation and
    // answer every match; interceptNetworkCall registers its route inside a test.step the
    // caller cannot await, so nothing guarantees it is in place first.
    await page.route(PARTNER_ID_READS, (route) =>
      route.fulfill({ json: { partner_id: null, updated_at: '2026-01-01T00:00:00Z' } })
    );

    // WHEN: the Together since page is opened by its address
    await page.goto('/settings/dates/together-since');

    // THEN: the page is not there to show, and the Dates list is
    await expect(page.getByRole('heading', { level: 1, name: 'Dates' })).toBeVisible();
    await expect(page).toHaveURL(/\/settings\/dates$/);
    await expect(page.getByTestId('settings-together-since-page')).toHaveCount(0);
  });
});
