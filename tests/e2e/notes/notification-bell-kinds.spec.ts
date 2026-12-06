/**
 * Epic 12, story 12.2: every other kind of line in the header bell.
 *
 * Story 12.1 built the bell's history with the partner's love note. This spec
 * covers what 12.2 added, through the real app and the real triggers:
 *
 * - the partner adds an event through the Dates list: the receiver on Home gets
 *   the line live (the partner's `dates_changed` poke), a long title wraps whole
 *   at 360px, opening Home leaves it unread and a tap moves it to Old;
 * - partner photos are one counted line, and opening Photos from the dock reads
 *   it while an unread love-note line stays unread;
 * - the partner's nudge is one line, the dock carries no dot or count while it
 *   is unread, and opening Daily from the dock reads it (the nudge row is
 *   seeded, as the server writes one that is not held);
 * - an account with no partner gets a partner request live with no reload (the
 *   30 second re-read; nothing can poke an unlinked account), the Partner visit
 *   reads it, and after the accept the requester gets the acceptance line;
 * - the server's date-reminder-lines job writes "Tomorrow: {label}" for an
 *   event dated the day after the latest 9:00 in the person's zone, with no page
 *   open, once however often it runs, and the bell shows that one line.
 *
 * The pool tests use this worker's own pair; nothing here
 * links, unlinks or resets a pool account. The request test makes throwaway
 * accounts (deleted at teardown, which cascades their items). Setup and teardown
 * clear only the pair's own `notifications`, `events`, daily days (their picks
 * and nudges go with them) and seeded `photos` rows and the notes carrying this
 * test's own text.
 */
import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { getStorageStatePath } from '@seontechnologies/playwright-utils/auth-session';
import { test, expect } from '../../support/merged-fixtures';
import { closeContext } from '../../support/fixtures/cleanup';
import type { TypedSupabaseClient } from '../../support/factories';
import {
  clearPairDays,
  readPairDayIds,
  seedPairDays,
} from '../../support/factories/daily-question';
import { createPhotoInsert } from '../../support/factories/photos';
import {
  isoDateDaysFromNow,
  resolveOwnPair,
  waitClearOfDailyTurns,
  waitClearOfReminderTicks,
} from '../../support/helpers/events';
import { BELL_LINES_KIND, savedByLoadedDocument } from '../../support/helpers/local-copy';
import { PNG_BYTES } from '../../support/helpers/love-notes';
import { navigateTo } from '../../support/helpers/navigation';
import { fillNewEventForm, openNewEventForm } from '../../support/helpers/new-date-forms';
import { acceptFromPartnerTab, seedRequest } from '../../support/helpers/partner-requests';
import { observeReadAfterNavigation } from '../../support/helpers/read-after-navigation';
import { DAILY_PICK_SEND, NOTIFICATION_LINES_READ, EVENTS_PATH } from '../../support/helpers/reads';
import { recurseUntil } from '../../support/helpers/recurse';
import { MOOD_SUBSCRIBED_LOG } from '../../support/helpers/request-tracker';
import { deleteRowById } from '../../support/helpers/teardown';
import { createThrowaway, signIn } from '../../support/helpers/throwaway-account';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

const bellDot = (page: Page) => page.getByTestId('nav-notifications-dot');
const bell = (page: Page) => page.getByTestId('nav-notifications');
const lines = (page: Page) => page.getByTestId('notification-line');

/** The calendar date (`YYYY-MM-DD`) and hour (0-23) of `at` in `zone`. */
function localDateAndHour(at: Date, zone: string): { date: string; hour: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return { date: `${part('year')}-${part('month')}-${part('day')}`, hour: Number(part('hour')) };
}

/** `YYYY-MM-DD` moved by `days` calendar days. */
function addDays(isoDate: string, days: number): string {
  const day = new Date(`${isoDate}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

async function openBell(page: Page) {
  await bell(page).click();
  await expect(page.getByTestId('notifications-list')).toBeVisible();
}

async function showOldTab(page: Page) {
  await page.getByTestId('notifications-tab-old').click();
  await expect(page.getByTestId('notifications-tab-old')).toHaveAttribute('aria-selected', 'true');
}

async function showNewTab(page: Page) {
  await page.getByTestId('notifications-tab-new').click();
  await expect(page.getByTestId('notifications-tab-new')).toHaveAttribute('aria-selected', 'true');
}

test.describe('Notification bell: every kind of line', () => {
  let userId: string;
  let partnerId: string;
  let partnerName: string;
  let prefix: string;

  test.beforeEach(async ({ supabaseAdmin, cleanup }, testInfo) => {
    await waitClearOfDailyTurns(testInfo);
    const pair = await resolveOwnPair(supabaseAdmin);
    ({ userId, partnerId } = pair);
    const { data, error } = await supabaseAdmin
      .from('users')
      .select('display_name')
      .eq('id', partnerId)
      .single();
    expect(error).toBeNull();
    partnerName = data?.display_name?.trim() || 'Your partner';
    prefix = `12.2 bell ${randomUUID()}`;

    const clearPair = async () => {
      const items = await supabaseAdmin
        .from('notifications')
        .delete()
        .in('user_id', [userId, partnerId]);
      expect(items.error).toBeNull();
      const events = await supabaseAdmin.from('events').delete().in('user_id', [userId, partnerId]);
      expect(events.error).toBeNull();
    };
    // Cleared first: a failed earlier run leaves rows on this worker's pair.
    // Story 12.3: an unanswered today's question pins a line and keeps the bell's
    // dot on, so the pair's today is answered by both. Seeded before the clear
    // because a `both` seed can add a `daily_both_answered` item.
    await clearPairDays(supabaseAdmin, pair);
    await seedPairDays(supabaseAdmin, pair, [{ daysAgo: 0, picks: 'both' }]);
    await clearPair();
    cleanup.defer("remove this test's notes and the pair's bell items and events", async () => {
      await clearPairDays(supabaseAdmin, pair);
      await supabaseAdmin
        .from('love_notes')
        .delete()
        .like('content', `${prefix}%`)
        .in('from_user_id', [userId, partnerId]);
      await clearPair();
    });
  });

  async function seedPartnerNote(supabaseAdmin: TypedSupabaseClient, label: string) {
    const { data, error } = await supabaseAdmin
      .from('love_notes')
      .insert({
        from_user_id: partnerId,
        to_user_id: userId,
        content: `${prefix} ${label}`,
        idempotency_key: randomUUID(),
      })
      .select('id')
      .single();
    expect(error).toBeNull();
    return data!;
  }

  /** The caller's items of a kind, as the server holds them. */
  async function itemsOf(supabaseAdmin: TypedSupabaseClient, kind: string) {
    const { data, error } = await supabaseAdmin
      .from('notifications')
      .select('id, read_at, detail, created_at')
      .eq('user_id', userId)
      .eq('kind', kind);
    expect(error).toBeNull();
    return data ?? [];
  }

  test('[P0] 12.2-E2E-001 the partner adds an event: the line arrives live, wraps whole at 360px, opening Home leaves it unread and a tap moves it to Old', async ({
    page,
    browser,
    baseURL,
    authOptions,
    partnerUserIdentifier,
    partnerAuthToken,
    supabaseAdmin,
    cleanup,
  }) => {
    // The partner's own session is provisioned by this fixture.
    expect(partnerAuthToken).not.toBe('');
    const title = `${prefix.slice(0, 8)} Long weekend at the lakeside cabin with the whole family and the dog`;
    expect(title.length).toBeLessThanOrEqual(100);
    const sentence = `${partnerName} added an event: ${title}`;

    // GIVEN: the user is on Home at 360px wide with the partner channel joined.
    await page.setViewportSize({ width: 360, height: 780 });
    const joined = page.waitForEvent('console', {
      predicate: (message) => MOOD_SUBSCRIBED_LOG.test(message.text()),
      timeout: 30_000,
    });
    await page.goto('/');
    await joined;
    await page.waitForLoadState('networkidle');
    await expect(bellDot(page)).toBeHidden();

    // WHEN: the partner adds the event through the Dates list.
    const partnerContext = await browser.newContext({
      storageState: getStorageStatePath({ ...authOptions, userIdentifier: partnerUserIdentifier }),
      baseURL,
    });
    cleanup.defer('close the partner context', () => closeContext(partnerContext));
    const partnerPage = await partnerContext.newPage();
    await dismissWelcomeSplash(partnerPage);
    await partnerPage.goto('/settings');
    await partnerPage.getByTestId('settings-dates-row').click();
    await expect(partnerPage).toHaveURL(/\/settings\/dates$/);
    await openNewEventForm(partnerPage);
    await fillNewEventForm(partnerPage, { label: title, date: isoDateDaysFromNow(10, new Date()) });
    const created = partnerPage.waitForResponse(
      (response) =>
        response.url().includes(EVENTS_PATH) && response.request().method() === 'POST'
    );
    await partnerPage.getByTestId('settings-form-add').click();
    expect((await created).status()).toBe(201);

    // THEN: no reload, and the bell carries its dot and the line, whole.
    await expect(bellDot(page)).toBeVisible();
    await openBell(page);
    await expect(lines(page)).toHaveCount(1);
    await expect(lines(page)).toHaveText(sentence);
    await expect(lines(page)).toHaveAttribute('data-unread', 'true');
    await expect(lines(page)).toHaveAttribute('data-kind', 'event');
    await expect(page.getByTestId('notification-line-dot')).toBeVisible();

    // AND: at 360px the title wraps onto more lines and nothing is cut or overflows.
    const fit = await page.evaluate(() => {
      const row = document.querySelector('[data-testid="notification-line"]') as HTMLElement;
      const text = row.querySelector('span:nth-of-type(2)') as HTMLElement;
      const list = document.querySelector('[data-testid="notifications-list"]') as HTMLElement;
      return {
        rowHeight: row.getBoundingClientRect().height,
        textOverflows: text.scrollWidth > text.clientWidth,
        listRight: list.getBoundingClientRect().right,
        viewport: window.innerWidth,
      };
    });
    expect(fit.rowHeight, 'the line wraps onto a second line').toBeGreaterThan(56);
    expect(fit.textOverflows, 'the text is not cut short').toBe(false);
    expect(fit.listRight).toBeLessThanOrEqual(fit.viewport);

    // AND: opening Home from the dock (after another view) leaves it unread.
    await page.getByTestId('notifications-catcher').click();
    await navigateTo(page, 'photos');
    await navigateTo(page, 'home');
    await expect(bellDot(page)).toBeVisible();
    await openBell(page);
    await expect(lines(page)).toHaveAttribute('data-unread', 'true');
    expect((await itemsOf(supabaseAdmin, 'event'))[0]?.read_at).toBeNull();

    // WHEN: the user taps the line.
    await lines(page).click();

    // THEN: Home stays, the line is in Old, the dot is gone, and the server has it read.
    await expect(page.getByTestId('notifications-list')).toBeHidden();
    await expect(bellDot(page)).toBeHidden();
    await recurseUntil(
      () => itemsOf(supabaseAdmin, 'event'),
      (items) => expect(items[0]?.read_at, 'the tap read the item').not.toBeNull()
    );
    await openBell(page);
    await expect(page.getByText('No new notifications')).toBeVisible();
    await showOldTab(page);
    await expect(lines(page)).toHaveText(sentence);
    await expect(page.getByTestId('notification-line-dot')).toBeHidden();
  });

  test('[P0] 12.2-E2E-002 partner photos are one counted line, and opening Photos from the dock reads it while an unread love note stays', async ({
    page,
    supabaseAdmin,
    cleanup,
  }) => {
    // GIVEN: two photos from the partner (real objects, so the gallery can open) and one love note.
    const stamp = Date.now();
    for (let index = 0; index < 2; index += 1) {
      const path = `${partnerId}/e2e-bell-${stamp}-${index}.png`;
      cleanup.defer(`remove photo object ${index}`, async () => {
        const { error } = await supabaseAdmin.storage.from('photos').remove([path]);
        if (error) throw error;
      });
      const upload = await supabaseAdmin.storage
        .from('photos')
        .upload(path, PNG_BYTES, { contentType: 'image/png', upsert: true });
      expect(upload.error).toBeNull();
      const { data, error } = await supabaseAdmin
        .from('photos')
        .insert(
          createPhotoInsert({
            user_id: partnerId,
            storage_path: path,
            file_size: PNG_BYTES.length,
            caption: `${prefix} photo ${index}`,
          })
        )
        .select('id')
        .single();
      expect(error).toBeNull();
      const photoId = data!.id;
      cleanup.defer(`delete photo row ${index}`, () => deleteRowById(supabaseAdmin, 'photos', photoId));
    }
    await seedPartnerNote(supabaseAdmin, 'with the photos');

    await page.goto('/');
    await expect(bellDot(page)).toBeVisible();
    await openBell(page);
    await expect(lines(page)).toHaveCount(2);
    await expect(page.locator('[data-kind="photo"]')).toHaveText(`${partnerName} added 2 photos`);
    await expect(page.locator('[data-kind="love_note"]')).toHaveText(`${partnerName} sent you a love note`);
    await page.getByTestId('notifications-catcher').click();

    // WHEN: the user opens Photos from the dock.
    await navigateTo(page, 'photos');

    // THEN: the photo items are read on the server and the love note is not.
    await recurseUntil(
      () => itemsOf(supabaseAdmin, 'photo'),
      (items) => {
        expect(items).toHaveLength(2);
        expect(items.every((item) => item.read_at !== null), 'the visit read the photos').toBe(true);
      }
    );
    expect((await itemsOf(supabaseAdmin, 'love_note'))[0]?.read_at).toBeNull();

    // AND: the photo line is in Old, the love-note line still in New with the bell's dot.
    await navigateTo(page, 'home');
    await expect(bellDot(page)).toBeVisible();
    await openBell(page);
    await expect(lines(page)).toHaveCount(1);
    await expect(lines(page)).toHaveAttribute('data-kind', 'love_note');
    await expect(lines(page)).toHaveAttribute('data-unread', 'true');
    await showOldTab(page);
    await expect(lines(page)).toHaveCount(1);
    await expect(lines(page)).toHaveText(`${partnerName} added 2 photos`);
    await showNewTab(page);
  });

  test("[P1] 12.2-E2E-005 the partner's nudge is one line in New, the dock carries no dot or count while it is unread, and opening Daily from the dock reads it", async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
  }, testInfo) => {
    // The day seeded below leaves the user unanswered, the state in which the
    // local stack's 8 PM reminder job writes the user a row.
    await waitClearOfReminderTicks(testInfo);
    const pair = { userId, partnerId };
    const sentence = `${partnerName} nudged you`;

    // GIVEN: the partner has answered today's question and the user has not, the
    // one state the server takes a nudge in, and the partner's nudge from the
    // waiting card's button. The row is seeded not held, as the server writes one
    // from 08:00 on the user's clock, so the hour this runs at decides nothing.
    await clearPairDays(supabaseAdmin, pair);
    await seedPairDays(supabaseAdmin, pair, [{ daysAgo: 0, picks: 'partner' }]);
    const dayIds = await readPairDayIds(supabaseAdmin, pair);
    expect(dayIds, 'the pair has exactly one day').toHaveLength(1);
    const nudge = await supabaseAdmin.from('daily_nudges').insert({
      from_user: partnerId,
      to_user: userId,
      day_id: dayIds[0],
      source: 'button',
      held: false,
    });
    expect(nudge.error).toBeNull();
    // Premise: the insert's own trigger wrote the user's item, unread.
    const written = await itemsOf(supabaseAdmin, 'daily_nudge');
    expect(written).toHaveLength(1);
    expect(written[0].read_at).toBeNull();

    // WHEN: the user opens Home and the bell.
    await page.goto('/');
    await expect(bellDot(page)).toBeVisible();
    await openBell(page);

    // THEN: New holds the nudge as one unread line, with the pinned line the
    // unanswered question keeps there.
    await expect(page.getByTestId('notification-pinned-line')).toBeVisible();
    await expect(lines(page)).toHaveCount(1);
    await expect(lines(page)).toHaveText(sentence);
    await expect(lines(page)).toHaveAttribute('data-kind', 'daily_nudge');
    await expect(lines(page)).toHaveAttribute('data-unread', 'true');
    await expect(page.getByTestId('notification-line-dot')).toBeVisible();
    await page.getByTestId('notifications-catcher').click();

    // AND: while the line is unread, the dock's five buttons carry no dot and no count.
    const dock = page.getByTestId('nav-dock');
    await expect(dock.getByRole('button')).toHaveCount(5);
    await expect(dock.locator('[data-testid$="-badge"]')).toHaveCount(0);

    // WHEN: the user opens Daily from the dock.
    await navigateTo(page, 'daily');

    // THEN: the visit read the nudge on the server.
    await recurseUntil(
      () => itemsOf(supabaseAdmin, 'daily_nudge'),
      (items) => {
        expect(items).toHaveLength(1);
        expect(items[0].read_at, 'the visit read the nudge').not.toBeNull();
      }
    );

    // AND: the line has left New, where the pinned line stays, and is in Old with no dot.
    await openBell(page);
    await expect(page.getByTestId('notification-pinned-line')).toBeVisible();
    await expect(lines(page)).toHaveCount(0);
    await showOldTab(page);
    await expect(lines(page)).toHaveCount(1);
    await expect(lines(page)).toHaveText(sentence);
    await expect(page.getByTestId('notification-line-dot')).toBeHidden();
    await page.getByTestId('notifications-catcher').click();

    // WHEN: the user answers the question, which takes the pinned line away.
    const pick = interceptNetworkCall({ method: 'POST', url: DAILY_PICK_SEND });
    await page.getByTestId('daily-option-this').click();
    await page.getByTestId('daily-send-pick').click();
    expect((await pick).status).toBe(200);

    // THEN: nothing holds the bell's dot any more: the read nudge does not.
    await expect(bellDot(page)).toBeHidden();
  });

  test('[P1] 12.2-E2E-004 the server writes "Tomorrow: {label}" for an event dated the day after the latest 9:00, with no device open, and the bell shows it once', async ({
    page,
    supabaseAdmin,
  }) => {
    // GIVEN: the person's zone as the server reads it (UTC with none stored),
    // the latest 9:00 there at or before now, and an event dated the day after
    // that 9:00's day, added days before it. Its "Tomorrow" reminder fell due at
    // that 9:00. No page is open yet.
    const { data: zoneRow, error: zoneError } = await supabaseAdmin
      .from('user_time_zones')
      .select('effective_zone')
      .eq('user_id', userId)
      .maybeSingle();
    expect(zoneError).toBeNull();
    const zone = zoneRow?.effective_zone ?? 'UTC';
    const now = new Date();
    const local = localDateAndHour(now, zone);
    const dueDay = local.hour >= 9 ? local.date : addDays(local.date, -1);
    const label = `Bell reminder ${randomUUID().slice(0, 8)}`;
    const added = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString();
    const { error } = await supabaseAdmin.from('events').insert({
      user_id: userId,
      label,
      event_date: addDays(dueDay, 1),
      created_at: added,
      updated_at: added,
    });
    expect(error).toBeNull();

    // WHEN: the server's job runs, twice (the date-reminder-lines job also runs
    // it every 5 minutes on this stack).
    for (let run = 0; run < 2; run += 1) {
      const { error: runError } = await supabaseAdmin.rpc('write_date_reminder_lines', { at: now.toISOString() });
      expect(runError).toBeNull();
    }

    // THEN: one row, at 9:00 on the due day in the person's zone.
    const rows = () =>
      itemsOf(supabaseAdmin, 'date_reminder').then((items) =>
        items.filter((item) => item.detail === `Tomorrow: ${label}`)
      );
    const written = await rows();
    expect(written).toHaveLength(1);
    expect(localDateAndHour(new Date(written[0].created_at), zone)).toEqual({ date: dueDay, hour: 9 });

    // AND: the page shows it, in New, with the reminder's own text.
    await dismissWelcomeSplash(page);
    await page.goto('/');
    await expect(bellDot(page)).toBeVisible({ timeout: 30_000 });
    await openBell(page);
    await expect(lines(page).filter({ hasText: `Tomorrow: ${label}` })).toHaveCount(1);
    await expect(page.locator('[data-kind="date_reminder"]').filter({ hasText: label })).toHaveAttribute(
      'data-unread',
      'true'
    );

    // AND: a second start of the page writes nothing (no device writes a line).
    // The read is armed before the reload: the saved lines draw the bell at
    // once, so it is checked only once the reloaded page's own answer is in the
    // store and saved (the bell's slice has no loading flag to wait on). The bell
    // re-reads on every channel join and every 30 seconds, so the read and the
    // save are the loaded document's own, never the page's that was left.
    const linesRead = observeReadAfterNavigation(page, {
      method: 'POST',
      url: NOTIFICATION_LINES_READ,
    });
    await page.reload();
    expect((await linesRead).status).toBe(200);
    await expect.poll(() => savedByLoadedDocument(page, BELL_LINES_KIND)).toBe(true);
    await expect(bellDot(page)).toBeVisible({ timeout: 30_000 });
    await openBell(page);
    await expect(lines(page).filter({ hasText: `Tomorrow: ${label}` })).toHaveCount(1);
    expect(await rows()).toHaveLength(1);
  });
});

test.describe('Notification bell: a partner request', () => {
  // Signs in as its own throwaway accounts, not the worker's pool account.
  test.use({ authSessionEnabled: false });
  test.setTimeout(150_000);

  test('[P0] 12.2-E2E-003 an unlinked account gets the request live, the Partner visit reads it, and after the accept the requester gets the acceptance line', async ({
    page,
    browser,
    baseURL,
    supabaseAdmin,
    cleanup,
  }) => {
    const requester = await createThrowaway(supabaseAdmin, cleanup, 'a');
    const receiver = await createThrowaway(supabaseAdmin, cleanup, 'b');

    // GIVEN: both signed in and unlinked, each on Home.
    await dismissWelcomeSplash(page);
    await signIn(page, receiver);
    await expect(bell(page)).toBeVisible();
    await expect(bellDot(page)).toBeHidden();

    const requesterContext = await browser.newContext({ baseURL });
    cleanup.defer('close the requester context', () => closeContext(requesterContext));
    const requesterPage = await requesterContext.newPage();
    await dismissWelcomeSplash(requesterPage);
    await signIn(requesterPage, requester);
    await expect(bellDot(requesterPage)).toBeHidden();

    // WHEN: the requester sends the receiver a partner request.
    const requestId = await seedRequest(requester, receiver);

    // THEN: with no reload and no partner channel, the line shows within the
    // bell's 30 second re-read.
    await expect(bellDot(page)).toBeVisible({ timeout: 60_000 });
    await openBell(page);
    await expect(lines(page)).toHaveCount(1);
    await expect(lines(page)).toHaveText(`${requester.name} sent you a partner request`);
    await expect(lines(page)).toHaveAttribute('data-kind', 'partner_request');
    await page.getByTestId('notifications-catcher').click();

    // AND: opening Partner reads it, and the line is in Old.
    await navigateTo(page, 'partner');
    await expect(bellDot(page)).toBeHidden();
    await recurseUntil(
      async () => {
        const { data, error } = await supabaseAdmin
          .from('notifications')
          .select('read_at')
          .eq('user_id', receiver.userId)
          .eq('kind', 'partner_request');
        expect(error).toBeNull();
        return data ?? [];
      },
      (items) => {
        expect(items).toHaveLength(1);
        expect(items[0].read_at, 'the visit read the request').not.toBeNull();
      }
    );
    await openBell(page);
    await showOldTab(page);
    await expect(lines(page)).toHaveText(`${requester.name} sent you a partner request`);
    await page.getByTestId('notifications-catcher').click();

    // WHEN: the receiver accepts from the Partner tab.
    await acceptFromPartnerTab(page, requestId);

    // THEN: the requester, with no reload, gets the acceptance line.
    await expect(bellDot(requesterPage)).toBeVisible({ timeout: 60_000 });
    await openBell(requesterPage);
    await expect(lines(requesterPage)).toHaveCount(1);
    await expect(lines(requesterPage)).toHaveText(`${receiver.name} accepted your partner request`);
    await expect(lines(requesterPage)).toHaveAttribute('data-kind', 'partner_accept');
  });
});
