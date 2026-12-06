/**
 * E2E: anniversaries and message favorites on the shared local-copy mechanism.
 *
 * - An anniversary loaded in one online session is shown again when the server
 *   cannot be reached. The persisted blob no longer carries anniversaries, so
 *   what comes back can only be the account's saved local copy.
 * - A favorite added on the server while this device is offline appears after
 *   the connection returns, without a reload (refresh on reconnect).
 * - A favorite and a custom message loaded in one online session are shown
 *   again when the server cannot be reached, from the account's message-data
 *   copy; the shared `messages` store holds no custom row.
 *
 * Every server row touched here belongs to this worker's own account.
 */
import type { Page, Request } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import { savedLocalCopy } from '../../support/helpers/local-copy';
import { goOffline } from '../../support/helpers/offline';
import { readStore } from '../../support/helpers/indexed-db';
import {
  ANNIVERSARIES_READ,
  FAVORITES_READ,
  ANNIVERSARIES_ALL_REQUESTS,
  ANNIVERSARIES_PATH,
  CUSTOM_MESSAGES_ALL_REQUESTS,
  CUSTOM_MESSAGES_PATH,
  FAVORITES_ALL_REQUESTS,
} from '../../support/helpers/reads';
import { recurseUntil } from '../../support/helpers/recurse';

// Tracing corrupts when the context goes offline (see network-status.spec.ts).
test.use({ trace: 'off', video: 'off' });

async function signedInUserId(page: Page): Promise<string> {
  await recurseUntil(
    () => page.evaluate(() => window.__APP_STORE__?.getState().userId ?? null),
    (v) => {
      expect(v).not.toBeNull();
    }
  );
  return (await page.evaluate(() => window.__APP_STORE__!.getState().userId))!;
}

/** Labels in the signed-in account's saved anniversaries copy. */
async function savedAnniversaryLabels(page: Page): Promise<string[]> {
  const anniversaries = await savedLocalCopy<Array<{ label: string }>>(page, 'anniversaries');
  return anniversaries ? anniversaries.map((a) => a.label) : [];
}

/** The Dates list row of the anniversary with this label. */
function anniversaryRow(page: Page, label: string) {
  return page.locator('[data-testid^="settings-dates-anniversary-"]').filter({ hasText: label });
}

/** Custom texts and bundled favorites in the signed-in account's message-data copy. */
async function savedMessageData(
  page: Page
): Promise<{ texts: string[]; bundledFavoriteIds: number[] }> {
  const copy = await savedLocalCopy<{
    custom: Array<{ text: string }>;
    bundledFavoriteIds: number[];
  }>(page, 'message-data');
  return copy
    ? { texts: copy.custom.map((row) => row.text), bundledFavoriteIds: copy.bundledFavoriteIds }
    : { texts: [], bundledFavoriteIds: [] };
}

/** Custom rows left in the shared `messages` store (bundled rows only since v15). */
async function customRowsInMessagesStore(page: Page): Promise<number> {
  const rows = await readStore<Array<{ isCustom?: boolean }>>(page, 'messages', { op: 'getAll' });
  if (!rows) throw new Error('could not read the messages store');
  return rows.filter((row) => row.isCustom).length;
}

test.describe('Account data from the local copy', () => {
  test('[P1] an anniversary from one online session is shown when the server cannot be reached', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    // Awaited here so the cold start's own anniversaries read, sent before the
    // row exists, cannot be the one the Dates list visit below waits on.
    const startRead = interceptNetworkCall({ method: 'GET', url: ANNIVERSARIES_READ });
    await page.goto('/');
    expect((await startRead).status).toBe(200);
    const userId = await signedInUserId(page);
    const label = `Offline anniversary ${testInfo.workerIndex}-${Date.now()}`;
    // Cleared before the test, so it never runs on leftover rows, and at teardown.
    const clear = async () => {
      const { error } = await supabaseAdmin.from('anniversaries').delete().eq('user_id', userId);
      expect(error, 'clearing anniversaries for this worker account').toBeNull();
    };
    await clear();
    cleanup.defer('clear the anniversaries', clear);
    const { error: insertError } = await supabaseAdmin
      .from('anniversaries')
      .insert({ user_id: userId, event_date: '2024-02-14', label });
    expect(insertError).toBeNull();

    // GIVEN: one online session loads the anniversary, which saves the copy.
    // Waits for the read that carries it: Home also re-reads anniversaries when
    // it opens, so a read from before the row existed, or one the navigation
    // cancels, can still be in flight here.
    const settingsRead = page.waitForResponse(
      async (response) =>
        response.request().method() === 'GET' &&
        response.url().includes(ANNIVERSARIES_PATH) &&
        response.status() === 200 &&
        // A body no longer available belongs to the Home document the goto
        // below left, so it cannot be the Dates page's read
        (await response.text().catch(() => '')).includes(label)
    );
    await page.goto('/settings/dates');
    const loaded = await settingsRead;
    expect(loaded.status()).toBe(200);
    // The read holds the partner's anniversaries too; this account's own rows
    // were cleared above, so exactly one of them carries the label.
    const rows = (await loaded.json()) as Array<{ user_id: string; label: string }>;
    expect(rows.filter((row) => row.user_id === userId)).toEqual([expect.objectContaining({ label })]);
    await expect(anniversaryRow(page, label)).toBeVisible();
    await recurseUntil(
      () => savedAnniversaryLabels(page),
      (v) => {
        expect(v).toEqual([label]);
      }
    );

    // WHEN: the app opens again with the server unreachable, then offline.
    // playwright-utils deviation: the route must be installed before the next navigation and abort every match; interceptNetworkCall registers its route inside a test.step the caller cannot await, so nothing guarantees it is in place first.
    await page.route(ANNIVERSARIES_ALL_REQUESTS, (route) => route.abort());
    await page.reload();
    // Settings ships with the app (epic 15 story 3), so going offline needs no
    // module to be loaded first.
    await expect(page.getByRole('heading', { level: 1, name: 'Dates' })).toBeVisible();
    await goOffline(page, true);

    // THEN: the anniversary is still listed — from the copy, since the
    // device-global blob no longer holds any. The page is already the Dates
    // list, and Settings has no gear to tap.
    await expect(anniversaryRow(page, label)).toBeVisible();
    const blob = await page.evaluate(() => localStorage.getItem('my-love-storage') ?? '');
    expect(blob).not.toContain(label);
  });

  test('[P1] a favorite added on the server while offline appears after reconnect', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }) => {
    const favoritesRead = () => interceptNetworkCall({ method: 'GET', url: FAVORITES_READ });
    // Awaited here so the cold start's own favorites read cannot be the one the
    // reload below waits on: the reload cancels it, and its response never comes.
    const startRead = favoritesRead();
    await page.goto('/');
    expect((await startRead).status).toBe(200);
    const userId = await signedInUserId(page);
    // This worker account's own rows only: a custom message could win today's
    // rotation, and a leftover favorite would open on "Remove from favorites".
    // Cleared before the test, so it never runs on leftover rows, and at teardown.
    // Every table is attempted before any failure is reported.
    const clear = async () => {
      const errors = [];
      for (const table of ['message_favorites', 'custom_messages'] as const) {
        errors.push((await supabaseAdmin.from(table).delete().eq('user_id', userId)).error);
      }
      expect(errors, 'clearing favorites and custom messages for this worker account')
        .toEqual([null, null]);
    };
    await clear();
    cleanup.defer('clear the favorites and custom messages', clear);

    // GIVEN: today's bundled message, not a favorite, after a settled refresh.
    const settled = favoritesRead();
    await page.reload();
    expect((await settled).status).toBe(200);
    const favorite = page.getByTestId('message-favorite-button');
    await expect(favorite).toHaveAccessibleName('Add to favorites');
    const messageKey = await page.evaluate(async () => {
      const modulePath = '/src/services/messageFavoritesApi.ts';
      const { bundledMessageKey } = await import(modulePath);
      const current = window.__APP_STORE__!.getState().currentMessage;
      if (!current || current.isCustom) throw new Error('Expected a bundled daily message');
      return bundledMessageKey(current.text) as Promise<string>;
    });

    // WHEN: the device is offline while another device favorites it.
    await goOffline(page, true);
    const { error: insertError } = await supabaseAdmin
      .from('message_favorites')
      .insert({ user_id: userId, message_key: messageKey });
    expect(insertError).toBeNull();
    await expect(favorite).toHaveAccessibleName('Add to favorites');

    // THEN: coming back online refreshes it in, with no reload.
    const refreshed = favoritesRead();
    await goOffline(page, false);
    expect((await refreshed).status).toBe(200);
    await expect(favorite).toHaveAccessibleName('Remove from favorites');
  });

  test('[P1] a favorite and a custom message from one online session are shown when the server cannot be reached', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
    cleanup,
  }, testInfo) => {
    const favoritesRead = () => interceptNetworkCall({ method: 'GET', url: FAVORITES_READ });
    // Awaited here so the cold start's own favorites read cannot be the one the
    // reload below waits on: the reload cancels it, and its response never comes.
    const startRead = favoritesRead();
    await page.goto('/');
    expect((await startRead).status).toBe(200);
    const userId = await signedInUserId(page);
    const custom = `Offline custom ${testInfo.workerIndex}-${Date.now()}`;
    // Cleared before the test, so it never runs on leftover rows, and at teardown.
    // Every table is attempted before any failure is reported.
    const clear = async () => {
      const errors = [];
      for (const table of ['message_favorites', 'custom_messages'] as const) {
        errors.push((await supabaseAdmin.from(table).delete().eq('user_id', userId)).error);
      }
      expect(errors, 'clearing favorites and custom messages for this worker account')
        .toEqual([null, null]);
    };
    await clear();
    cleanup.defer('clear the favorites and custom messages', clear);
    const { error: insertError } = await supabaseAdmin
      .from('custom_messages')
      .insert({ user_id: userId, text: custom, category: 'custom' });
    expect(insertError).toBeNull();

    // GIVEN: one online session loads the custom message and favorites
    // today's bundled message; both are saved in the account's copy.
    const settled = favoritesRead();
    await page.reload();
    expect((await settled).status).toBe(200);
    const favorite = page.getByTestId('message-favorite-button');
    await expect(favorite).toHaveAccessibleName('Add to favorites');
    const todayId = await page.evaluate(() => window.__APP_STORE__!.getState().currentMessage!.id);
    await favorite.click();
    await expect(favorite).toHaveAccessibleName('Remove from favorites');
    await recurseUntil(
      () => savedMessageData(page),
      (v) => {
        expect(v).toEqual({
          texts: [custom],
          bundledFavoriteIds: [todayId],
        });
      }
    );
    expect(await customRowsInMessagesStore(page)).toBe(0);

    // WHEN: the app opens again with the server unreachable, then offline.
    // playwright-utils deviation: the route must be installed before the next navigation and abort every match; interceptNetworkCall registers its route inside a test.step the caller cannot await, so nothing guarantees it is in place first.
    await page.route(CUSTOM_MESSAGES_ALL_REQUESTS, (route) => route.abort());
    // playwright-utils deviation: the route must be installed before the next navigation and abort every match; interceptNetworkCall registers its route inside a test.step the caller cannot await, so nothing guarantees it is in place first.
    await page.route(FAVORITES_ALL_REQUESTS, (route) => route.abort());
    await page.reload();
    await expect(page.getByTestId('daily-message')).toBeVisible();
    await goOffline(page, true);

    // THEN: the favorite is still shown — from the copy.
    await expect(favorite).toHaveAccessibleName('Remove from favorites');

    // …and so is the custom message, in the editor. The read is still
    // aborted, so it cannot be awaited. Counted from just before the goto:
    // the cold start's message-data refresh asked the server for the custom
    // messages and was refused, so the row can only come from the copy.
    await goOffline(page, false);
    let abortedCustomReads = 0;
    const countAbortedCustomRead = (request: Request) => {
      if (request.method() === 'GET' && request.url().includes(CUSTOM_MESSAGES_PATH)) {
        abortedCustomReads += 1;
      }
    };
    // playwright-utils deviation: counts the custom-message reads the route above aborts; interceptNetworkCall's observe mode throws on a request that gets no response, so it cannot observe an aborted one.
    page.on('requestfailed', countAbortedCustomRead);
    await page.goto('/admin');
    await recurseUntil(async () => abortedCustomReads, (v) => { expect(v).toBeGreaterThan(0); });
    page.off('requestfailed', countAbortedCustomRead);
    await expect(page.getByTestId('admin-message-row').filter({ hasText: custom })).toBeVisible();
    await goOffline(page, true);
    await expect(page.getByTestId('admin-message-row').filter({ hasText: custom })).toBeVisible();
  });
});
