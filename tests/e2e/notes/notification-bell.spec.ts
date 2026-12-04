/**
 * Epic 12, story 12.1: the header bell on the website, and a partner's love
 * note as its first kind of line.
 *
 * The server keeps one item per love note received (`public.notifications`,
 * added by a trigger in the note's own insert) and groups them into lines. The
 * receiver is this worker's own user, the partner its pooled partner identity.
 *
 * - The live line is sent through the partner's real UI so the note's broadcast
 *   and the `notifications_changed` poke run; every other test seeds the note
 *   with the service client, which fires the same trigger and sends no poke.
 * - The trim test reads and writes through `supabaseAsUser`, the app's own
 *   identity for the RPC.
 *
 * Identities are this worker's pair; nothing here links, unlinks or resets an
 * account. Setup and teardown clear only the pair's own `notifications` rows
 * and delete only the notes carrying this test's own text.
 */
import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { getStorageStatePath } from '@seontechnologies/playwright-utils/auth-session';
import { test, expect } from '../../support/merged-fixtures';
import { closeContext } from '../../support/fixtures/cleanup';
import type { TypedSupabaseClient } from '../../support/factories';
import { clearPairDays, seedPairDays } from '../../support/factories/daily-question';
import { abortReads, readsPast } from '../../support/helpers/abort-reads';
import { resolveOwnPair, waitClearOfDailyTurns } from '../../support/helpers/events';
import {
  firstCountedFrame,
  installFirstFrames,
  letFramesPass,
  startFramesOnNextLoad,
  stopRecording,
} from '../../support/helpers/first-frames';
import {
  BELL_LINES_KIND,
  savedByLoadedDocument,
  savedLocalCopy,
  slowedCopyReads,
  slowLocalCopyRead,
} from '../../support/helpers/local-copy';
import { navigateTo } from '../../support/helpers/navigation';
import { goOffline, startUpCodeLoaded } from '../../support/helpers/offline';
import {
  countAtNextDocument,
  observeReadAfterNavigation,
} from '../../support/helpers/read-after-navigation';
import { NOTIFICATION_LINES_READ } from '../../support/helpers/reads';
import { recurseUntil } from '../../support/helpers/recurse';
import { MOOD_SUBSCRIBED_LOG } from '../../support/helpers/request-tracker';

/** `notificationsSlice`'s local-copy kind for the reads not yet sent. */
const BELL_PENDING_KIND = 'bell-pending-reads';

const BELL_DOT = 'nav-notifications-dot';
/**
 * How late the device answers the saved lines in the first-frame test: long
 * enough that a start-up screen which did not wait for them would end first
 * (the read takes a few milliseconds otherwise, DW-683).
 */
const SAVED_LINES_DELAY_MS = 300;
/** Frames recorded after the dot shows, so a dot that goes again is caught. */
const FRAMES_AFTER_DOT = 30;

const bellDot = (page: Page) => page.getByTestId(BELL_DOT);
const bell = (page: Page) => page.getByTestId('nav-notifications');
const lines = (page: Page) => page.getByTestId('notification-line');

async function openBell(page: Page) {
  await bell(page).click();
  await expect(page.getByTestId('notifications-list')).toBeVisible();
}

async function closeBell(page: Page) {
  await page.getByTestId('notifications-catcher').click();
  await expect(page.getByTestId('notifications-list')).toBeHidden();
}

async function showOldTab(page: Page) {
  await page.getByTestId('notifications-tab-old').click();
  await expect(page.getByTestId('notifications-tab-old')).toHaveAttribute('aria-selected', 'true');
}

test.describe('Notification bell', () => {
  let userId: string;
  let partnerId: string;
  let partnerName: string;
  let prefix: string;

  const sentOne = () => `${partnerName} sent you a love note`;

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
    prefix = `12.1 bell ${randomUUID()}`;

    const clearPair = async () => {
      const { error: itemsError } = await supabaseAdmin
        .from('notifications')
        .delete()
        .in('user_id', [userId, partnerId]);
      expect(itemsError).toBeNull();
    };
    // Cleared first: a failed earlier run leaves unread items on this worker's pair.
    // Story 12.3: an unanswered today's question pins a line and keeps the bell's
    // dot on, so the pair's today is answered by both. Seeded before the clear
    // because a `both` seed can add a `daily_both_answered` item.
    await clearPairDays(supabaseAdmin, pair);
    await seedPairDays(supabaseAdmin, pair, [{ daysAgo: 0, picks: 'both' }]);
    await clearPair();
    cleanup.defer("remove this test's notes and the pair's bell items", async () => {
      await clearPairDays(supabaseAdmin, pair);
      await supabaseAdmin
        .from('love_notes')
        .delete()
        .like('content', `${prefix}%`)
        .in('from_user_id', [userId, partnerId]);
      await clearPair();
    });
  });

  /** A note from the partner to the user, through the service client: the trigger adds the item. */
  async function seedPartnerNote(supabaseAdmin: TypedSupabaseClient, label: string) {
    const { data, error } = await supabaseAdmin
      .from('love_notes')
      .insert({
        from_user_id: partnerId,
        to_user_id: userId,
        content: `${prefix} ${label}`,
        idempotency_key: randomUUID(),
      })
      .select('id, created_at')
      .single();
    expect(error).toBeNull();
    return data!;
  }

  async function itemFor(supabaseAdmin: TypedSupabaseClient, noteId: string) {
    const { data, error } = await supabaseAdmin
      .from('notifications')
      .select('read_at, read_batch')
      .eq('user_id', userId)
      .eq('love_note_id', noteId)
      .maybeSingle();
    expect(error).toBeNull();
    return data;
  }

  test('[P0] 12.1-E2E-001 the partner sends a note and the line and both dots arrive live, and survive opening the list and a reload', async ({
    page,
    browser,
    baseURL,
    authOptions,
    partnerUserIdentifier,
    partnerAuthToken,
    cleanup,
  }) => {
    expect(partnerAuthToken).not.toBe('');
    const text = `${prefix} live`;

    // GIVEN: the user is on Home with the partner channel joined, no line yet.
    const joined = page.waitForEvent('console', {
      predicate: (message) => MOOD_SUBSCRIBED_LOG.test(message.text()),
      timeout: 30_000,
    });
    await page.goto('/');
    await joined;
    await page.waitForLoadState('networkidle');
    await expect(bell(page)).toBeVisible();
    await expect(bellDot(page)).toBeHidden();

    // WHEN: the partner sends a love note through the real UI.
    const partnerContext = await browser.newContext({
      storageState: getStorageStatePath({ ...authOptions, userIdentifier: partnerUserIdentifier }),
      baseURL,
    });
    cleanup.defer('close the partner context', () => closeContext(partnerContext));
    const partnerPage = await partnerContext.newPage();
    await partnerPage.goto('/notes');
    await partnerPage.getByLabel('Love note message input').fill(text);
    await partnerPage.getByLabel(/send message/i).click();
    await expect(partnerPage.getByTestId('love-note-message').getByText(text)).toBeVisible();

    // THEN: no reload, and the bell carries its dot.
    await expect(bellDot(page)).toBeVisible();
    await openBell(page);
    await expect(page.getByTestId('notifications-tab-new')).toHaveAttribute('aria-selected', 'true');
    await expect(lines(page)).toHaveCount(1);
    await expect(lines(page)).toHaveText(sentOne());
    await expect(page.getByTestId('notification-line-dot')).toBeVisible();

    // AND: opening the list, switching tabs and closing it reads nothing.
    await showOldTab(page);
    await expect(page.getByText('No earlier notifications')).toBeVisible();
    await page.getByTestId('notifications-tab-new').click();
    await closeBell(page);
    await expect(bellDot(page)).toBeVisible();
    await openBell(page);
    await expect(page.getByTestId('notification-line-dot')).toBeVisible();
    await closeBell(page);

    // AND: both are there after a reload. The read is armed before it: the saved
    // lines draw the bell at once, so it is checked only once the reloaded page's
    // own answer is in the store and saved (the slice has no loading flag). The
    // bell re-reads on every channel join and every 30 seconds, so the read and
    // the save are the loaded document's own, never the page's that was left.
    const linesRead = observeReadAfterNavigation(page, {
      method: 'POST',
      url: NOTIFICATION_LINES_READ,
    });
    await page.reload();
    expect((await linesRead).status).toBe(200);
    await expect.poll(() => savedByLoadedDocument(page, BELL_LINES_KIND)).toBe(true);
    await expect(bellDot(page)).toBeVisible();
    await openBell(page);
    await expect(lines(page)).toHaveText(sentOne());
    await expect(page.getByTestId('notification-line-dot')).toBeVisible();
  });

  test('[P0] 12.1-E2E-002 a tap on the line opens Love Notes, moves it to Old and clears both dots, and another session shows it read after a reload', async ({
    page,
    browser,
    baseURL,
    authOptions,
    supabaseAdmin,
    cleanup,
  }) => {
    // GIVEN: two unread notes, shown on this device and on a second session of the same account.
    await seedPartnerNote(supabaseAdmin, 'tap one');
    await seedPartnerNote(supabaseAdmin, 'tap two');
    const secondContext = await browser.newContext({
      storageState: getStorageStatePath(authOptions),
      baseURL,
    });
    cleanup.defer('close the second session', () => closeContext(secondContext));
    const second = await secondContext.newPage();
    await second.goto('/');
    await expect(bellDot(second)).toBeVisible();

    await page.goto('/');
    await expect(bellDot(page)).toBeVisible();
    await openBell(page);
    await expect(lines(page)).toHaveText(`${partnerName} sent you 2 love notes`);

    // WHEN: the user taps the line.
    await lines(page).click();

    // THEN: the list closes, Love Notes opens, the dot is gone and the line is in Old, read.
    await expect(page.getByTestId('notifications-list')).toBeHidden();
    await expect(page.getByLabel('Love note message input')).toBeVisible();
    await expect(bellDot(page)).toBeHidden();
    await navigateTo(page, 'home');
    await openBell(page);
    await expect(page.getByText('No new notifications')).toBeVisible();
    await showOldTab(page);
    await expect(lines(page)).toHaveCount(1);
    await expect(lines(page)).toHaveText(`${partnerName} sent you 2 love notes`);
    await expect(page.getByTestId('notification-line-dot')).toBeHidden();

    // AND: the second session shows it read once its page is refreshed, and need not before.
    await expect(bellDot(second)).toBeVisible();
    // Armed before the reload, on the page that reloads: its loaded document's own read.
    const secondRead = observeReadAfterNavigation(second, {
      method: 'POST',
      url: NOTIFICATION_LINES_READ,
    });
    await second.reload();
    expect((await secondRead).status).toBe(200);
    await openBell(second);
    await showOldTab(second);
    await expect(lines(second)).toHaveText(`${partnerName} sent you 2 love notes`);
    // The dot is checked last: hidden is also true of a page with no bell drawn
    // yet, and the line under Old shows the reloaded page has its own answer.
    await closeBell(second);
    await expect(bellDot(second)).toBeHidden();
  });

  test('[P0] 12.1-E2E-003 opening Love Notes from the dock reads every love-note line', async ({
    page,
    supabaseAdmin,
  }) => {
    const note = await seedPartnerNote(supabaseAdmin, 'dock');
    await page.goto('/');
    await expect(bellDot(page)).toBeVisible();

    await navigateTo(page, 'notes');

    await expect(bellDot(page)).toBeHidden();
    await recurseUntil(
      () => itemFor(supabaseAdmin, note.id),
      (item) => expect(item?.read_at, 'the visit read the item on the server').not.toBeNull()
    );
    await navigateTo(page, 'home');
    await openBell(page);
    await showOldTab(page);
    await expect(lines(page)).toHaveText(sentOne());
    await expect(page.getByTestId('notification-line-dot')).toBeHidden();
  });

  test('[P1] 12.1-E2E-004 a visit made offline counts when it happened: the note before it is read, the one after stays unread', async ({
    page,
    supabaseAdmin,
  }) => {
    // GIVEN: Love Notes' code already loaded (a lazy view cannot load offline),
    // then one unread note, shown on Home.
    await page.goto('/');
    await navigateTo(page, 'notes');
    await expect(page.getByLabel('Love note message input')).toBeVisible();
    await navigateTo(page, 'home');
    const before = await seedPartnerNote(supabaseAdmin, 'before the visit');
    await page.evaluate(() => window.__APP_STORE__?.getState().loadBellLines());
    await expect(bellDot(page)).toBeVisible();
    await expect.poll(() => savedLocalCopy(page, BELL_LINES_KIND)).not.toBeNull();

    // WHEN: the user opens Love Notes with no connection and leaves.
    await goOffline(page, true);
    await navigateTo(page, 'notes');
    await expect(page.getByLabel('Love note message input')).toBeVisible();
    await expect
      .poll(() => savedLocalCopy(page, BELL_PENDING_KIND), { message: 'the visit is kept' })
      .not.toBeNull();
    await navigateTo(page, 'home');

    // AND: the partner sends another note, then the connection returns.
    const after = await seedPartnerNote(supabaseAdmin, 'after the visit');
    await goOffline(page, false);

    // THEN: the first is read on the server and the second is not.
    await recurseUntil(
      async () => ({
        before: await itemFor(supabaseAdmin, before.id),
        after: await itemFor(supabaseAdmin, after.id),
      }),
      ({ before: readBefore, after: readAfter }) => {
        expect(readBefore?.read_at, 'the note before the visit').not.toBeNull();
        expect(readAfter?.read_at, 'the note after the visit').toBeNull();
      }
    );
    await expect(bellDot(page)).toBeVisible();
    await openBell(page);
    await expect(lines(page)).toHaveText(sentOne());
    await expect(page.getByTestId('notification-line-dot')).toBeVisible();
    await showOldTab(page);
    await expect(lines(page)).toHaveText(sentOne());
    await expect(page.getByTestId('notification-line-dot')).toBeHidden();
    await expect.poll(() => savedLocalCopy(page, BELL_PENDING_KIND)).toBeNull();
  });

  test('[P1] 12.1-E2E-005 a 51st read line drops the oldest and an unread line survives', async ({
    page,
    supabaseAdmin,
    supabaseAsUser,
  }) => {
    // 51 batches, each read at its own note's moment, so each is its own line.
    const first = await seedPartnerNote(supabaseAdmin, 'batch 1');
    const marks = async (note: { created_at: string }) => {
      const { error } = await supabaseAsUser.rpc('mark_notifications_read', {
        p_kind: 'love_note',
        p_seen_at: note.created_at,
      });
      expect(error).toBeNull();
    };
    await marks(first);
    for (let index = 2; index <= 50; index += 1) {
      await marks(await seedPartnerNote(supabaseAdmin, `batch ${index}`));
    }

    // An unread item, dated in the future so no mark reaches it.
    const unread = await seedPartnerNote(supabaseAdmin, 'unread');
    const { error: futureError } = await supabaseAdmin
      .from('notifications')
      .update({ created_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() })
      .eq('love_note_id', unread.id);
    expect(futureError).toBeNull();

    const batches = async () => {
      const { data, error } = await supabaseAdmin
        .from('notifications')
        .select('read_batch')
        .eq('user_id', userId)
        .not('read_batch', 'is', null);
      expect(error).toBeNull();
      return new Set((data ?? []).map((row) => row.read_batch)).size;
    };
    expect(await batches()).toBe(50);
    expect(await itemFor(supabaseAdmin, first.id)).not.toBeNull();

    // WHEN: one more line is read.
    await marks(await seedPartnerNote(supabaseAdmin, 'batch 51'));

    // THEN: the oldest is dropped, 50 remain, and the unread item is still there.
    expect(await batches()).toBe(50);
    expect(await itemFor(supabaseAdmin, first.id)).toBeNull();
    expect((await itemFor(supabaseAdmin, unread.id))?.read_at).toBeNull();

    await page.goto('/');
    await openBell(page);
    await expect(lines(page)).toHaveCount(1);
    await showOldTab(page);
    await expect(lines(page)).toHaveCount(50);
  });

  test('[P1] 12.1-E2E-006 signing out leaves no line and no kept visit on the device', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
  }) => {
    // The server's sign-out is answered here, so the worker's shared session stays valid.
    const signOut = interceptNetworkCall({
      url: '**/auth/v1/logout**',
      method: 'POST',
      fulfillResponse: { status: 204, body: {} },
    });
    await seedPartnerNote(supabaseAdmin, 'sign-out');
    await page.goto('/');
    await expect(bellDot(page)).toBeVisible();
    await expect.poll(() => savedLocalCopy(page, BELL_LINES_KIND)).not.toBeNull();
    const owner = await page.evaluate(() => window.__APP_STORE__?.getState().userId ?? null);
    expect(owner).toBe(userId);

    await navigateTo(page, 'settings');
    await page.getByTestId('settings-sign-out').click();
    await signOut;
    await expect(page.getByTestId('login-screen')).toBeVisible();

    await expect
      .poll(() => savedLocalCopy(page, BELL_LINES_KIND, userId), { message: 'the lines copy' })
      .toBeNull();
    await expect
      .poll(() => savedLocalCopy(page, BELL_PENDING_KIND, userId), { message: 'the kept visit' })
      .toBeNull();
    expect(await page.evaluate(() => window.__APP_STORE__?.getState().bellLines)).toEqual([]);
  });

  test('[P1] SHELL-18 after a reload whose read of the lines gets no answer, and then offline, the saved line and both dots show', async ({
    page,
    supabaseAdmin,
  }) => {
    await installFirstFrames(page, { watch: [BELL_DOT] });
    // GIVEN: one unread line, shown on Home and saved on the device.
    await seedPartnerNote(supabaseAdmin, 'saved first');
    await page.goto('/');
    await expect(bellDot(page)).toBeVisible();
    await expect
      .poll(async () => await savedLocalCopy<{ isRead: boolean }[]>(page, BELL_LINES_KIND), {
        message: 'premise: the unread line is saved on the device',
      })
      .toEqual([expect.objectContaining({ isRead: false })]);

    // WHEN: the page reloads, its read of the lines gets no answer, and the device
    // answers the saved lines late.
    const aborted = await abortReads(page, NOTIFICATION_LINES_READ);
    const atReload = countAtNextDocument(page, aborted);
    const codeLoaded = startUpCodeLoaded(page);
    await slowLocalCopyRead(page, BELL_LINES_KIND, SAVED_LINES_DELAY_MS);
    await startFramesOnNextLoad(page);
    await page.reload();

    // THEN: the bell carries its dot, from the saved copy alone.
    await expect(bellDot(page)).toBeVisible();
    // The reloaded page's own read was tried and aborted: no answer drew the dot.
    await readsPast(aborted, await atReload);

    // AND: the dot is on every frame from the first one with the dock: the start-up
    // screen waited for the saved lines (DW-683).
    await letFramesPass(page, FRAMES_AFTER_DOT);
    const recording = await stopRecording(page);
    expect(
      await slowedCopyReads(page, BELL_LINES_KIND),
      'premise: the reloaded page read the saved lines, late'
    ).toBeGreaterThan(0);
    const first = firstCountedFrame(recording, true);
    const counted = recording.frames.slice(first);
    const withoutDot = counted
      .map((frame, index) => ({ index: first + index, dot: frame.present.includes(BELL_DOT) }))
      .filter((frame) => !frame.dot)
      .map((frame) => frame.index);
    expect(
      withoutDot,
      `the bell's dot is on every frame from the first with the dock (${counted.length} counted)`
    ).toEqual([]);
    expect(counted.length, 'frames with the dock were recorded').toBeGreaterThanOrEqual(
      FRAMES_AFTER_DOT
    );

    // AND: the device goes offline, and the dot, the line and its dot are still there.
    await codeLoaded;
    await goOffline(page, true);
    await expect(page.getByTestId('network-status-label')).toHaveText('Offline');
    await expect(bellDot(page)).toBeVisible();
    await openBell(page);
    await expect(lines(page)).toHaveCount(1);
    await expect(lines(page)).toHaveText(sentOne());
    await expect(page.getByTestId('notification-line-dot')).toBeVisible();
    await expect(bellDot(page)).toBeVisible();
  });

  test('[P1] SHELL-18 a failed read of the lines keeps the line and both dots on screen', async ({
    page,
    supabaseAdmin,
  }) => {
    // GIVEN: one unread line, shown in the open list.
    await seedPartnerNote(supabaseAdmin, 'failed refresh');
    await page.goto('/');
    await expect(bellDot(page)).toBeVisible();
    await openBell(page);
    await expect(lines(page)).toHaveCount(1);
    await expect(lines(page)).toHaveText(sentOne());
    await expect(page.getByTestId('notification-line-dot')).toBeVisible();

    // WHEN: the next read of the lines fails (a dropped connection, not a server error).
    const aborted = await abortReads(page, NOTIFICATION_LINES_READ);
    const before = aborted.count();
    const failureLogged = page.waitForEvent('console', {
      predicate: (message) =>
        message.text().includes('[Notifications] Failed to load the bell lines:'),
    });
    // Resolves once the read was tried and its failure caught.
    await page.evaluate(() => window.__APP_STORE__!.getState().loadBellLines());
    expect(aborted.count(), 'the read was tried').toBeGreaterThan(before);
    await failureLogged;

    // THEN: the line, its dot and the bell's dot stay.
    await expect(lines(page)).toHaveCount(1);
    await expect(lines(page)).toHaveText(sentOne());
    await expect(page.getByTestId('notification-line-dot')).toBeVisible();
    await expect(bellDot(page)).toBeVisible();
    expect(
      await page.evaluate(() => window.__APP_STORE__!.getState().bellLines.length),
      'the store still holds the line'
    ).toBe(1);
  });
});
