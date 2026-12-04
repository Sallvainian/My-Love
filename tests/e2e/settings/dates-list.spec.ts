/**
 * E2E: Settings > Dates
 *
 * A linked pool account opens the Dates list from the top page's Dates row and
 * sees Together, Birthdays (`You` and the partner by name), Events and Past,
 * each row with its date. An account the server says is unlinked sees no
 * Together group, no partner birthday row and only its own events. With more
 * past events than a page holds, `Load more` appends the older ones on the same
 * page, and Back returns to the top page.
 *
 * Seeds its own rows through the admin client and deletes only those by id, so
 * the pair's other rows are left alone. The linked-account test also seeds the
 * start date, the wedding date and both birthdays on the worker's own pair before
 * sign-in, and teardown puts those columns back as they were, pass or fail
 * (`seedPairDates`). Bottom-dock form on a phone viewport, as
 * `partner-page.spec.ts` runs.
 */
import { test, expect } from '../../support/merged-fixtures';
import { eventDateFrom, seedEvents, type EventSpec } from '../../support/factories/events';
import { listDate } from '../../support/helpers/dates-list-format';
import { EVENTS_PAGE_SIZE, localDateFromIso, resolveOwnPair } from '../../support/helpers/events';
import { seedPairDates } from '../../support/helpers/pair-dates';
import {
  COUPLE_SETTINGS_READ,
  HISTORY_PAGE_READ,
  OWN_PROFILE_READ,
  PARTNER_ID_READS,
  partnerRecordRead,
  UPCOMING_EVENTS_READ,
} from '../../support/helpers/reads';
import { recurseUntil } from '../../support/helpers/recurse';
import { openSettingsFromHome } from '../../support/helpers/settings-screen';
import { PHONE_VIEWPORT } from '../../support/helpers/streak-up';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

/** A row the app read as an array of at most one (`maybeSingle`), or `undefined` for none. */
const firstRow = <T>(json: unknown): T | undefined => (Array.isArray(json) ? json[0] : json) as T | undefined;

test.describe('Settings > Dates', () => {
  let seededIds: string[] = [];

  test.beforeEach(async ({ page }) => {
    seededIds = [];
    await dismissWelcomeSplash(page);
    await page.setViewportSize(PHONE_VIEWPORT);
  });

  test.afterEach(async ({ supabaseAdmin }) => {
    if (seededIds.length === 0) return;
    const { error } = await supabaseAdmin.from('events').delete().in('id', seededIds);
    if (error) throw new Error(`Failed to delete the rows this spec seeded: ${error.message}`);
  });

  async function seed(
    supabaseAdmin: Parameters<typeof resolveOwnPair>[0],
    anchor: Date,
    specs: EventSpec[]
  ) {
    const pair = await resolveOwnPair(supabaseAdmin);
    const rows = await seedEvents(supabaseAdmin, pair, specs, anchor);
    seededIds.push(...rows.map((row) => row.id));
    return rows;
  }

  test('[P1] should list Together, Birthdays, Events and Past with their dates for a linked account, and go back to the top page', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }) => {
    // GIVEN: a linked account with a start date, a wedding date and both birthdays stored, in
    // fixed past years so the list writes each couple date with its year. The start date is an
    // instant, which the list shows as a date on the browser's clock: noon on 15 June on the
    // host's clock, which is the browser's, so the date reads 15 June in every time zone (noon
    // UTC is already 16 June at UTC+12 and later)
    const relationshipStart = new Date(2019, 5, 15, 12).toISOString();
    const { partnerId } = await seedPairDates(supabaseAdmin, cleanup, {
      ownBirthday: '1994-04-04',
      partnerBirthday: '1996-11-23',
      relationshipStart,
      weddingDate: '2021-09-18',
    });
    // GIVEN: one upcoming and one past event of its own
    const anchor = new Date();
    const [upcoming, past] = await seed(supabaseAdmin, anchor, [
      { dayOffset: 3, label: 'Dates list upcoming' },
      { dayOffset: -3, label: 'Dates list past' },
    ]);
    // The reads whose answers the list shows, armed before the sign-in that sends them
    const partnerRead = interceptNetworkCall({ method: 'GET', url: partnerRecordRead(partnerId) });
    const profileRead = interceptNetworkCall({ method: 'GET', url: OWN_PROFILE_READ });
    const coupleRead = interceptNetworkCall({ method: 'GET', url: COUPLE_SETTINGS_READ });
    await openSettingsFromHome(page, interceptNetworkCall);
    const partner = firstRow<{ display_name: string | null; birthday: string | null }>(
      (await partnerRead).responseJson
    );
    const own = firstRow<{ birthday: string | null }>((await profileRead).responseJson);
    const couple = firstRow<{ relationship_start: string | null; wedding_date: string | null }>(
      (await coupleRead).responseJson
    );
    const partnerName = (partner?.display_name ?? '').trim();
    expect(partnerName).not.toBe('');
    // The reads answered the seeded dates; the start date is an instant, whatever offset it is
    // written with
    expect(partner?.birthday).toBe('1996-11-23');
    expect(own?.birthday).toBe('1994-04-04');
    expect(Date.parse(couple?.relationship_start ?? '')).toBe(Date.parse(relationshipStart));
    expect(couple?.wedding_date).toBe('2021-09-18');

    // WHEN: the Dates row is tapped
    await expect(page.getByTestId('settings-dates-row')).toHaveText('Dates');
    await page.getByTestId('settings-dates-row').click();

    // THEN: the large-title list opens under /settings/dates
    await expect(page).toHaveURL(/\/settings\/dates$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Dates' })).toBeVisible();

    // THEN: each couple date is the seeded one, written with its year
    const now = new Date();
    await expect(page.getByRole('heading', { level: 2 }).first()).toHaveText('Together');
    await expect(page.getByTestId('settings-dates-together-since')).toHaveAccessibleName(
      'Together since, 15 Jun 2019'
    );
    await expect(page.getByTestId('settings-dates-wedding')).toHaveAccessibleName(
      'Wedding, 18 Sep 2021'
    );

    // THEN: Birthdays holds You, then the partner by name, each with its seeded birthday
    const birthdays = page.getByTestId('settings-dates-birthdays').getByRole('button');
    await expect(birthdays).toHaveCount(2);
    await expect(birthdays.nth(0)).toHaveAccessibleName('You, 4 Apr');
    await expect(birthdays.nth(1)).toHaveAccessibleName(`${partnerName}, 23 Nov`);

    // THEN: Events and Past show the seeded rows with their dates on the right
    const upcomingRow = page
      .getByTestId('settings-dates-events')
      .getByTestId(`settings-dates-event-${upcoming.id}`);
    await expect(upcomingRow).toContainText('Dates list upcoming');
    await expect(upcomingRow).toContainText(listDate(localDateFromIso(upcoming.eventDate), now));
    const pastRow = page.getByTestId('settings-dates-past').getByTestId(`settings-dates-event-${past.id}`);
    await expect(pastRow).toContainText('Dates list past');
    await expect(pastRow).toContainText(listDate(localDateFromIso(past.eventDate), now));

    // WHEN: back is tapped
    await page.getByRole('button', { name: 'Back' }).click();

    // THEN: the top page, one level up
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  });

  test('[P1] should show no Together group, no partner birthday and only own events when the server says unlinked', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
  }) => {
    // GIVEN: this browser only, the partner_id read answers unset (the pool
    // couple stays linked in the database), and both halves own an upcoming event
    const anchor = new Date();
    const [own, partners] = await seed(supabaseAdmin, anchor, [
      { dayOffset: 4, label: 'Dates unlinked own' },
      { dayOffset: 5, label: 'Dates unlinked partner', owner: 'partner' },
    ]);
    // playwright-utils deviation: the route must be installed before the next navigation and answer every match; interceptNetworkCall registers its route inside a test.step the caller cannot await, so nothing guarantees it is in place first.
    await page.route(PARTNER_ID_READS, (route) =>
      route.fulfill({ json: { partner_id: null, updated_at: '2026-01-01T00:00:00Z' } })
    );
    await openSettingsFromHome(page, interceptNetworkCall);
    await expect(page.getByTestId('settings-partner-row')).toContainText('Not linked');

    // WHEN: the Dates list opens
    await page.getByTestId('settings-dates-row').click();
    await expect(page).toHaveURL(/\/settings\/dates$/);

    // THEN: no Together group, no partner birthday row, only the account's own event
    await expect(page.getByTestId('settings-dates-birthday-self')).toBeVisible();
    await expect(page.getByTestId(`settings-dates-event-${own.id}`)).toBeVisible();
    await expect(page.getByTestId('settings-dates-together')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 2, name: 'Together' })).toHaveCount(0);
    await expect(page.getByTestId('settings-dates-birthday-partner')).toHaveCount(0);
    await expect(page.getByTestId(`settings-dates-event-${partners.id}`)).toHaveCount(0);
  });

  test('[P1] should append older past events on Load more without leaving the Dates list', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
  }) => {
    // GIVEN: one past event more than the first page holds, so the oldest is
    // reached only through Load more
    const anchor = new Date();
    const rows = await seed(
      supabaseAdmin,
      anchor,
      Array.from({ length: EVENTS_PAGE_SIZE + 1 }, (_, index) => ({
        dayOffset: -(index + 1),
        label: `Dates paged past ${String(index + 1).padStart(2, '0')}`,
      }))
    );
    const oldest = rows[EVENTS_PAGE_SIZE];
    expect(oldest.eventDate).toBe(eventDateFrom(anchor, -(EVENTS_PAGE_SIZE + 1)));
    await openSettingsFromHome(page, interceptNetworkCall);

    // WHEN: the Dates list opens and its own events load settles
    const datesRead = interceptNetworkCall({ method: 'GET', url: UPCOMING_EVENTS_READ });
    await page.getByTestId('settings-dates-row').click();
    await expect(page).toHaveURL(/\/settings\/dates$/);
    expect((await datesRead).status).toBe(200);
    await recurseUntil(
      () => page.evaluate(() => window.__APP_STORE__!.getState().eventsIsLoading),
      (loading) => {
        expect(loading).toBe(false);
      }
    );

    // THEN: the newest page is listed, the oldest row is not, and Load more ends Past
    const past = page.getByTestId('settings-dates-past');
    const loadMore = page.getByTestId('settings-dates-load-more');
    await expect(past.getByTestId(`settings-dates-event-${rows[0].id}`)).toBeVisible();
    await expect(page.getByTestId(`settings-dates-event-${oldest.id}`)).toHaveCount(0);
    await expect(loadMore).toBeVisible();

    // WHEN: Load more is tapped
    const pageRead = interceptNetworkCall({ method: 'GET', url: HISTORY_PAGE_READ });
    await loadMore.click();
    expect((await pageRead).status).toBe(200);

    // THEN: the oldest event is appended in place, Load more is gone and the URL is unchanged
    await expect(past.getByTestId(`settings-dates-event-${oldest.id}`)).toBeVisible();
    await expect(past.getByTestId(`settings-dates-event-${oldest.id}`)).toContainText(
      listDate(localDateFromIso(oldest.eventDate), new Date())
    );
    await expect(loadMore).toHaveCount(0);
    await expect(page).toHaveURL(/\/settings\/dates$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Dates' })).toBeVisible();
  });
});
