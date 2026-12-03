/**
 * P0 E2E: Authentication - Logout Flow
 *
 * Critical path: Users must be able to log out securely.
 * Covers sign-out and session cleanup.
 *
 * The nav-level logout is gone; Settings holds the only sign-out. Both controls
 * always called the same `signOut` (api/authService.ts:10 re-exports the very
 * function App.tsx used to import), so the logout interceptions below still fire
 * on exactly the request they always did.
 */
import type { Page, Route } from '@playwright/test';
import { getWorkerPairEmails } from '../../support/auth/worker-pool';
import { test, expect } from '../../support/merged-fixtures';
import { createAuthBootstrapEvent } from '../../support/factories/auth-bootstrap-notification-order';
import { readStore } from '../../support/helpers/indexed-db';
import { homeShown } from '../../support/helpers/love-notes-first-frame';
import { navigateTo } from '../../support/helpers/navigation';
import { LOVE_NOTES_READ, UPCOMING_EVENTS_READ } from '../../support/helpers/reads';
import { recurseUntil } from '../../support/helpers/recurse';
import { signedInEmail, userSignedOutInStore } from '../../support/helpers/signed-in-store';
import { watchFailedRequests } from '../../support/helpers/failed-requests';
import { REFRESH_ROUTE, expireStoredAccessToken } from '../../support/helpers/stored-session';
import { PHONE_VIEWPORT } from '../../support/helpers/streak-up';
import { TEST_USER_PASSWORD } from '../../support/test-credentials';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

/**
 * What one account has saved on the device — its local copies, and the custom
 * messages and favorites inside its message-data copy — and whether the seeded
 * anniversary and custom message are among them. `strayCustom` counts custom
 * rows in the shared `messages` store, which holds bundled rows only.
 */
async function ownedRowCounts(page: Page, owner: string, seed: { label: string; custom: string }) {
  const all = async (store: string) => {
    const rows = await readStore<Array<Record<string, unknown>>>(page, store, { op: 'getAll' });
    if (!rows) throw new Error(`could not read the ${store} store`);
    return rows;
  };
  const copies = (await all('local-copies')).filter((row) => row.userId === owner);
  const messageData = copies.find((row) => row.kind === 'message-data')?.value as
    | { custom: Array<{ text: string; isFavorite?: boolean }>; bundledFavoriteIds: number[] }
    | undefined;
  const customRows = messageData?.custom ?? [];
  return {
    copies: copies.length,
    custom: customRows.length,
    favorites:
      customRows.filter((row) => row.isFavorite).length +
      (messageData?.bundledFavoriteIds.length ?? 0),
    seeded:
      JSON.stringify(copies).includes(seed.label) &&
      customRows.some((row) => row.text === seed.custom),
    strayCustom: (await all('messages')).filter((row) => row.isCustom).length,
  };
}

/** Fill the login form with a pool account and wait for the app to open. */
async function signInAgain(page: Page, email: string) {
  await expect(page.getByTestId('login-screen')).toBeVisible({ timeout: 5000 });
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByTestId('password-input').fill(TEST_USER_PASSWORD);
  await page.getByTestId('submit-button').click();
  await expect(page.getByTestId('app-container')).toBeVisible();
  await expect(page.getByTestId('login-screen')).toHaveCount(0);
}

/** Home is what shows, at `/`: in the store first, then in the view. */
async function expectHomeAfterSignIn(page: Page) {
  await recurseUntil(
    () =>
      page.evaluate(() => {
        const state = window.__APP_STORE__?.getState();
        return { currentView: state?.currentView, signedIn: state?.userId != null };
      }),
    (v) => {
      expect(v).toEqual({ currentView: 'home', signedIn: true });
    }
  );
  await expect(page.getByTestId('home-view')).toBeVisible();
  await homeShown(page);
}

/**
 * End the session as the server does after a log-out elsewhere: it no longer
 * knows the refresh token, and the access token has run out.
 */
async function endSessionFromServer(page: Page) {
  await page.route(REFRESH_ROUTE, (route) =>
    route.fulfill({
      status: 400,
      contentType: 'application/json',
      body: JSON.stringify({
        code: 400,
        error_code: 'refresh_token_not_found',
        msg: 'Invalid Refresh Token: Refresh Token Not Found',
      }),
    })
  );
  await expireStoredAccessToken(page);
  await page.evaluate(async () => {
    const path = '/src/api/supabaseClient.ts';
    const { supabase } = await import(/* @vite-ignore */ path);
    await supabase.auth.refreshSession();
  });
}

test.describe('Signing in again after the session ends', () => {
  test.use({ viewport: PHONE_VIEWPORT });

  test('[P0] Log out from Settings, then sign in: Home opens at /', async ({
    page,
    interceptNetworkCall,
  }, testInfo) => {
    const signOutCall = interceptNetworkCall({
      url: '**/auth/v1/logout**',
      method: 'POST',
      fulfillResponse: { status: 204, body: {} },
    });
    await page.goto('/');
    await expect(page.getByTestId('nav-dock')).toBeVisible();
    const email = await signedInEmail(page);

    await navigateTo(page, 'settings');
    await expect(page.getByTestId('settings-view')).toBeVisible();
    await expect(page).toHaveURL(/\/settings$/);
    await page.getByTestId('settings-sign-out').click();
    await signOutCall;
    await userSignedOutInStore(page);
    await expect(page.getByTestId('login-screen')).toBeVisible({ timeout: 5000 });
    await expect(page).toHaveURL(/\/$/);

    await signInAgain(page, email);

    await expectHomeAfterSignIn(page);
    await page.screenshot({ path: testInfo.outputPath('home-after-sign-in.png') });
  });

  test('[P0] Log out of all devices from Settings, then sign in: Home opens at /', async ({
    page,
    interceptNetworkCall,
  }) => {
    const signOutCall = interceptNetworkCall({
      url: '**/auth/v1/logout**',
      method: 'POST',
      fulfillResponse: { status: 204, body: {} },
    });
    // No real push registration is deleted.
    const unregisterCall = interceptNetworkCall({
      url: '**/rest/v1/rpc/unregister_all_push_devices*',
      method: 'POST',
      fulfillResponse: { status: 200, body: {} },
    });
    await page.goto('/');
    await expect(page.getByTestId('nav-dock')).toBeVisible();
    const email = await signedInEmail(page);

    await navigateTo(page, 'settings');
    await expect(page.getByTestId('settings-view')).toBeVisible();
    await page.getByTestId('settings-sign-out-everywhere').click();
    await page
      .getByTestId('settings-sign-out-everywhere-confirmation')
      .getByRole('button', { name: 'Log out everywhere' })
      .click();
    await signOutCall;
    await unregisterCall;
    await userSignedOutInStore(page);
    await expect(page.getByTestId('login-screen')).toBeVisible({ timeout: 5000 });
    await expect(page).toHaveURL(/\/$/);

    await signInAgain(page, email);

    await expectHomeAfterSignIn(page);
  });

  // A read that starts after the session ends gets a 401 the app discards, at a
  // moment set by timing; `watchFailedRequests` replaces the monitor here and
  // still fails on every other error response (see its header).
  test(
    '[P0] the server ending the session elsewhere, then sign in: Home opens at /',
    { annotation: [{ type: 'skipNetworkMonitoring' }] },
    async ({ page }) => {
      const failedRequests = watchFailedRequests(page);
      await page.goto('/');
      await navigateTo(page, 'daily');
      await expect(page).toHaveURL(/\/daily$/);
      const email = await signedInEmail(page);

      await endSessionFromServer(page);
      await userSignedOutInStore(page);
      await expect(page.getByTestId('login-screen')).toBeVisible({ timeout: 5000 });
      await expect(page).toHaveURL(/\/$/);

      await signInAgain(page, email);

      await expectHomeAfterSignIn(page);
      expect(failedRequests()).toEqual([]);
    }
  );

  // The admin panel has no log-out of its own, so the session ends there as it
  // does in the test above. It is a switch in App, not a view, so going Home
  // does not close it.
  test(
    '[P1] the session ending on the admin panel, then sign in: Home opens at /, not the panel',
    { annotation: [{ type: 'skipNetworkMonitoring' }] },
    async ({ page }) => {
      const failedRequests = watchFailedRequests(page);
      await page.goto('/admin');
      await expect(page.getByTestId('admin-title')).toBeVisible();
      await expect(page).toHaveURL(/\/admin$/);
      const email = await signedInEmail(page);

      await endSessionFromServer(page);
      await userSignedOutInStore(page);
      await expect(page.getByTestId('login-screen')).toBeVisible({ timeout: 5000 });
      await expect(page).toHaveURL(/\/$/);

      await signInAgain(page, email);

      await expectHomeAfterSignIn(page);
      await expect(page.getByTestId('admin-title')).toHaveCount(0);
      expect(failedRequests()).toEqual([]);
    }
  );

  test('[P1] an unreachable server signs nobody out and leaves the screen alone', async ({
    page,
  }) => {
    await page.goto('/');
    await navigateTo(page, 'daily');
    await expect(page).toHaveURL(/\/daily$/);
    const userId = await page.evaluate(() => window.__APP_STORE__?.getState().userId);
    expect(userId).toBeTruthy();

    await page.route(REFRESH_ROUTE, (route) => route.abort('internetdisconnected'));
    await expireStoredAccessToken(page);
    // The refresh has failed once the call returns its error: the positive signal.
    const refreshError = await page.evaluate(async () => {
      const path = '/src/api/supabaseClient.ts';
      const { supabase } = await import(/* @vite-ignore */ path);
      const { error } = await supabase.auth.refreshSession();
      return error?.name ?? null;
    });
    expect(refreshError).toBe('AuthRetryableFetchError');

    await expect(page.getByTestId('login-screen')).toHaveCount(0);
    await expect(page).toHaveURL(/\/daily$/);
    expect(await page.evaluate(() => window.__APP_STORE__?.getState().currentView)).toBe('daily');
    await expect(page.getByTestId('nav-dock')).toBeVisible();
    expect(await page.evaluate(() => window.__APP_STORE__?.getState().userId)).toBe(userId);
  });
});

test.describe('Signing in from a link opened while signed out', () => {
  test.use({ authSessionEnabled: false });

  test('[P1] /settings/profile keeps its page through sign-in', async ({ page }) => {
    const pair = getWorkerPairEmails();
    if (!pair) throw new Error('This test requires its worker-owned account pair');
    await dismissWelcomeSplash(page);

    await page.goto('/settings/profile');
    await signInAgain(page, pair.user1Email);

    await expect(page.getByTestId('settings-profile-header')).toBeVisible();
    await expect(page).toHaveURL(/\/settings\/profile$/);
  });
});

test.describe('Logout Flow', () => {
  // These tests need authenticated sessions (default behavior)

  test('[P0] should sign out and show login screen', async ({ page, interceptNetworkCall }) => {
    // Intercept the sign-out API call
    const signOutCall = interceptNetworkCall({
      url: '**/auth/v1/logout**',
      method: 'POST',
      fulfillResponse: {
        status: 204,
        body: {},
      },
    });

    // GIVEN: User is authenticated (via auth fixture)
    await page.goto('/');

    // WHEN: User taps the gear, enters Settings and logs out there
    await navigateTo(page, 'settings');
    await expect(page.getByTestId('settings-view')).toBeVisible();
    await expect(page.getByTestId('settings-sign-out')).toHaveText('Log out');
    await page.getByTestId('settings-sign-out').click();

    await signOutCall;

    // THEN: Login screen is displayed; only "Sign out" became "Log out"
    await expect(page.getByTestId('login-screen')).toBeVisible({ timeout: 5000 });
    await expect(page.getByTestId('submit-button')).toHaveText('Sign in');
  });

  test('[P0] should clear session data on logout', async ({ page, interceptNetworkCall }) => {
    const signOutCall = interceptNetworkCall({
      url: '**/auth/v1/logout**',
      method: 'POST',
      fulfillResponse: {
        status: 204,
        body: {},
      },
    });

    // GIVEN: User is authenticated with active session
    await page.goto('/');

    // WHEN: User logs out from Settings
    await navigateTo(page, 'settings');
    await expect(page.getByTestId('settings-view')).toBeVisible();
    await page.getByTestId('settings-sign-out').click();
    await signOutCall;

    // THEN: Session tokens are cleared, reloading shows login screen
    await page.reload();
    await expect(page.getByTestId('login-screen')).toBeVisible({ timeout: 5000 });
  });

  test("[P0] signing out empties the account's notes, photos, moods, events and partner from the store", async ({
    page,
    interceptNetworkCall,
  }) => {
    const signOutCall = interceptNetworkCall({
      url: '**/auth/v1/logout**',
      method: 'POST',
      fulfillResponse: {
        status: 204,
        body: {},
      },
    });

    // GIVEN: User is authenticated, with account-scoped data in the store.
    // A freshly provisioned worker account loads nothing, so seeding is what
    // makes this test capable of failing: without it every collection is
    // already empty and the assertion below passes even when the reset is
    // removed entirely. These are the shapes the loaders themselves produce.
    //
    // The seed goes in only once Home's events load and the signed-in start's
    // notes load have answered: either, landing later, would replace the seeded
    // collection and turn the all-zero assertion below back into a vacuous pass.
    const startReads = [UPCOMING_EVENTS_READ, LOVE_NOTES_READ].map((url) =>
      interceptNetworkCall({ method: 'GET', url })
    );
    await page.goto('/');
    await expect(page.getByTestId('nav-dock')).toBeVisible();
    for (const { status } of await Promise.all(startReads)) expect(status).toBe(200);

    const seededEvent = createAuthBootstrapEvent({
      id: 'seed-event',
      userId: 'seed-sender',
      label: 'Seeded anniversary',
    });
    await page.evaluate((event) => {
      window.__APP_STORE__?.setState({
        notes: [
          {
            id: 'seed-note',
            from_user_id: 'seed-sender',
            to_user_id: 'seed-recipient',
            content: 'seeded love note',
            created_at: new Date().toISOString(),
          },
        ],
        events: [event],
      });
    }, seededEvent);

    // The seed has to have landed, or the assertion is vacuous again.
    await recurseUntil(
      () =>
        page.evaluate(() => {
          const state = window.__APP_STORE__?.getState();
          return state ? state.notes.length + state.events.length : 0;
        }),
      (v) => {
        expect(v).toBeGreaterThan(0);
      }
    );

    // WHEN: User signs out from Settings — the app's only sign-out since the
    // nav-level one was retired
    await navigateTo(page, 'settings');
    await expect(page.getByTestId('settings-view')).toBeVisible();
    // Settings loads the events again on its own, which may replace the seeded
    // event; nothing on it reloads the notes. So the seeded note is what has to
    // be in the store when sign-out runs, or the reset has nothing to empty.
    expect(
      await page.evaluate(
        () => window.__APP_STORE__?.getState().notes.some((note) => note.id === 'seed-note') ?? false
      )
    ).toBe(true);
    await page.getByTestId('settings-sign-out').click();
    await signOutCall;
    await expect(page.getByTestId('login-screen')).toBeVisible({ timeout: 5000 });

    // THEN: The store itself is emptied, not merely the session. The store
    // survives sign-out, so a partial reset would leak one couple's notes,
    // photos and countdown dates to the next account on a shared device.
    // Consolidating sign-out into Settings must not change that, and only a
    // reading of the live store proves it did not.
    await recurseUntil(
      () =>
        page.evaluate(() => {
          const state = window.__APP_STORE__?.getState();
          if (!state) return null;
          return {
            userId: state.userId,
            isAuthenticated: state.isAuthenticated,
            notes: state.notes.length,
            photos: state.photos.length,
            moods: state.moods.length,
            events: state.events.length,
            partner: state.partner,
          };
        }),
      (v) => {
        expect(v).toEqual({
          userId: null,
          isAuthenticated: false,
          notes: 0,
          photos: 0,
          moods: 0,
          events: 0,
          partner: null,
        });
      }
    );
  });

  test("[P1] deletes the outgoing account's saved anniversaries, custom messages and favorites from the device", async ({
    page,
    interceptNetworkCall,
  }) => {
    const signOutCall = interceptNetworkCall({
      url: '**/auth/v1/logout**',
      method: 'POST',
      fulfillResponse: { status: 204, body: {} },
    });
    const LABEL = 'DEVICE-ANNIVERSARY-LABEL';
    const CUSTOM = 'DEVICE-CUSTOM-MESSAGE-TEXT';
    const seed = { label: LABEL, custom: CUSTOM };

    // GIVEN: the account's saved data on the device, written by the app's own
    // refreshes. The server reads are answered with the seed on every call, so
    // no later refresh can replace or delete it before sign-out — the zero
    // counts below can only come from sign-out's delete.
    const at = new Date().toISOString();
    const serve = (rows: unknown[]) => (route: Route) =>
      route.request().method() === 'GET'
        ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rows) })
        : route.fallback();
    // playwright-utils deviation: the route must be installed before the next navigation and answer every match; interceptNetworkCall registers its route inside a test.step the caller cannot await, so nothing guarantees it is in place first.
    await page.route('**/rest/v1/anniversaries?*', serve([
      { id: 'srv-device', user_id: 'seed', event_date: '2024-02-14', label: LABEL, description: null,
        client_key: 'seed', created_at: at, updated_at: at },
    ]));
    // playwright-utils deviation: the route must be installed before the next navigation and answer every match; interceptNetworkCall registers its route inside a test.step the caller cannot await, so nothing guarantees it is in place first.
    await page.route('**/rest/v1/custom_messages?*', serve([
      { id: 'srv-device-custom', user_id: 'seed', text: CUSTOM, category: 'custom', active: true,
        is_favorite: true, tags: [], client_key: 'seed', created_at: at, updated_at: at },
    ]));
    // playwright-utils deviation: the route must be installed before the next navigation and answer every match; interceptNetworkCall registers its route inside a test.step the caller cannot await, so nothing guarantees it is in place first.
    await page.route('**/rest/v1/message_favorites?*', serve([]));
    await page.goto('/');
    await expect(page.getByTestId('nav-dock')).toBeVisible();
    const userId = await page.evaluate(() => window.__APP_STORE__!.getState().userId!);

    await recurseUntil(
      async () => {
        const counts = await ownedRowCounts(page, userId, seed);
        return counts.seeded && counts.favorites > 0;
      },
      (v) => {
        expect(v).toBe(true);
      }
    );

    // WHEN: the user signs out.
    await navigateTo(page, 'settings');
    await page.getByTestId('settings-sign-out').click();
    await signOutCall;
    await expect(page.getByTestId('login-screen')).toBeVisible({ timeout: 5000 });

    // THEN: none of it is readable from IndexedDB or localStorage any more.
    await recurseUntil(
      () => ownedRowCounts(page, userId, seed),
      (v) => {
        expect(v).toEqual({ copies: 0, custom: 0, favorites: 0, seeded: false, strayCustom: 0 });
      }
    );
    const storage = await page.evaluate(() => JSON.stringify({ ...localStorage }));
    expect(storage).not.toContain(LABEL);
    expect(storage).not.toContain(CUSTOM);
  });
});
