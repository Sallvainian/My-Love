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
import { randomUUID } from 'node:crypto';
import type { Page, Route } from '@playwright/test';
import { getWorkerPairEmails } from '../../support/auth/worker-pool';
import { test, expect } from '../../support/merged-fixtures';
import { createAuthBootstrapEvent } from '../../support/factories/auth-bootstrap-notification-order';
import { abortReads, readsPast } from '../../support/helpers/abort-reads';
import { resolveOwnPair } from '../../support/helpers/events';
import { readStore, signedInUserId } from '../../support/helpers/indexed-db';
import {
  savedByLoadedDocument,
  savedLocalCopy,
  writeSavedCopy,
} from '../../support/helpers/local-copy';
import { homeShown } from '../../support/helpers/love-notes-first-frame';
import { navigateTo } from '../../support/helpers/navigation';
import { goOffline, startUpCodeLoaded } from '../../support/helpers/offline';
import {
  LOVE_NOTES_READ,
  PHOTOS_LIST_READ,
  UPCOMING_EVENTS_READ,
} from '../../support/helpers/reads';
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

/** A note from the partner as the `love-notes` copy holds one (`toSavedNote` in notesSlice.ts). */
function savedNoteFromPartner(userId: string, partnerId: string, content: string) {
  return {
    id: randomUUID(),
    from_user_id: partnerId,
    to_user_id: userId,
    content,
    created_at: new Date().toISOString(),
    image_url: null,
  };
}

/** The saved thread's note that reads `content`, in Love Notes. */
function noteBubble(page: Page, content: string) {
  return page.getByTestId('love-note-message').filter({ hasText: content });
}

/**
 * Answer every read of the Love Notes thread with an empty thread until
 * `stop()`, and count the reads answered. Install it before the navigation it
 * serves.
 *
 * With no notes in the thread the app saves its `love-notes` copy once for the
 * start-up answer and not again: its later save, for a reply note's question
 * box (`resolveReplyDays` in notesSlice.ts), runs only when the thread holds a
 * reply. So a copy a test writes after that one save is not replaced.
 */
async function serveEmptyThread(
  page: Page
): Promise<{ answered: () => number; stop: () => Promise<void> }> {
  let answered = 0;
  const answerEmpty = (route: Route) => {
    answered += 1;
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  };
  // playwright-utils deviation: the route must be installed before the navigation it serves, answer every match and be removable; interceptNetworkCall registers its route inside a test.step the caller cannot await and leaves it in place to the end of the test.
  await page.route(LOVE_NOTES_READ, answerEmpty);
  return { answered: () => answered, stop: () => page.unroute(LOVE_NOTES_READ, answerEmpty) };
}

/** The page now shown has itself saved the account's `kind` copy, after a server answer. */
async function startUpCopySaved(page: Page, kind: string) {
  await recurseUntil(
    () => savedByLoadedDocument(page, kind),
    (v) => {
      expect(v, `the app saved its own ${kind} copy`).toBe(true);
    }
  );
}

/** Put one saved picture in the account's image cache, as `services/imageCache.ts` stores a row. */
async function seedSavedPicture(page: Page, userId: string, path: string) {
  await page.evaluate(
    ({ owner, storagePath }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('my-love-db');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          try {
            const tx = db.transaction('image-cache', 'readwrite');
            tx.objectStore('image-cache').put({
              userId: owner,
              path: storagePath,
              blob: new Blob(['a saved picture'], { type: 'image/png' }),
              savedAt: Date.now(),
            });
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onerror = () => {
              db.close();
              reject(tx.error);
            };
          } catch (error) {
            db.close();
            reject(error);
          }
        };
      }),
    { owner: userId, storagePath: path }
  );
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

  test('[P0] log out deletes the saved Love Notes thread, the saved photo list and a saved picture from the device', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
  }) => {
    await dismissWelcomeSplash(page);
    const signOutCall = interceptNetworkCall({
      url: '**/auth/v1/logout**',
      method: 'POST',
      fulfillResponse: { status: 204, body: {} },
    });

    // GIVEN: the start-up reads of the thread (answered empty, so the app saves
    // it once: see `serveEmptyThread`) and of the photo list have answered and
    // the app has saved both, before the copies below are put in their place.
    const emptyThread = await serveEmptyThread(page);
    const startPhotosRead = interceptNetworkCall({ method: 'GET', url: PHOTOS_LIST_READ });
    await page.goto('/');
    await expect(page.getByTestId('nav-dock')).toBeVisible();
    expect((await startPhotosRead).status).toBe(200);
    await startUpCopySaved(page, 'love-notes');
    expect(emptyThread.answered()).toBeGreaterThan(0);
    await startUpCopySaved(page, 'photos');
    const { userId, partnerId } = await resolveOwnPair(supabaseAdmin);
    expect(await signedInUserId(page)).toBe(userId);

    // A saved thread, a saved photo list and that photo's saved picture, each
    // one this test put on the device, so each is there for log out to delete.
    const stamp = randomUUID().slice(0, 8);
    const picturePath = `${userId}/saved-before-log-out-${stamp}.png`;
    const savedThread = [savedNoteFromPartner(userId, partnerId, `SAVED-THREAD-NOTE ${stamp}`)];
    const savedPhotos = [
      {
        id: randomUUID(),
        user_id: userId,
        storage_path: picturePath,
        filename: `saved-before-log-out-${stamp}.png`,
        caption: `SAVED-PHOTO-CAPTION ${stamp}`,
        mime_type: 'image/png',
        file_size: 15,
        width: 1,
        height: 1,
        created_at: new Date().toISOString(),
        signedUrl: null,
        isOwn: true,
      },
    ];
    await writeSavedCopy(page, 'love-notes', savedThread);
    await writeSavedCopy(page, 'photos', savedPhotos);
    await seedSavedPicture(page, userId, picturePath);
    const savedOnDevice = async () => ({
      thread: await savedLocalCopy<unknown>(page, 'love-notes', userId),
      photos: await savedLocalCopy<unknown>(page, 'photos', userId),
      picture: await readStore<{ userId: string; path: string; blob: { blobSize: number } }>(
        page,
        'image-cache',
        { op: 'get', key: [userId, picturePath] }
      ),
    });

    await navigateTo(page, 'settings');
    await expect(page.getByTestId('settings-view')).toBeVisible();
    // All three are on the device when log out runs, or it has nothing to delete.
    expect(await savedOnDevice()).toEqual({
      thread: savedThread,
      photos: savedPhotos,
      picture: expect.objectContaining({
        userId,
        path: picturePath,
        blob: { blobSize: 15 },
      }),
    });

    // WHEN: the user logs out.
    await page.getByTestId('settings-sign-out').click();
    await signOutCall;
    await userSignedOutInStore(page);
    await expect(page.getByTestId('login-screen')).toBeVisible({ timeout: 5000 });

    // THEN: none of the three can be read from the device any more.
    await recurseUntil(savedOnDevice, (v) => {
      expect(v).toEqual({ thread: null, photos: null, picture: null });
    });
  });
});

test.describe('Saved data while the sign-in cannot be renewed', () => {
  // The SDK retries a renewal that cannot reach the server for about 25 s
  // before a read waiting on it fails, and the checks wait for that failure.
  test.setTimeout(120_000);

  test('[P0] the saved Love Notes thread stays on screen, and nobody is signed out', async ({
    page,
    supabaseAdmin,
  }) => {
    await dismissWelcomeSplash(page);

    // GIVEN: a thread saved on the device that the server does not have, put in
    // place once the page's own start-up read (answered empty, so the app saves
    // it once: see `serveEmptyThread`) has been saved. From then on the test
    // answers no thread read.
    const emptyThread = await serveEmptyThread(page);
    await page.goto('/');
    await expect(page.getByTestId('nav-dock')).toBeVisible();
    await startUpCopySaved(page, 'love-notes');
    expect(emptyThread.answered()).toBeGreaterThan(0);
    await emptyThread.stop();
    const { userId, partnerId } = await resolveOwnPair(supabaseAdmin);
    expect(await signedInUserId(page)).toBe(userId);
    const savedText = `SAVED-ON-THIS-DEVICE ${randomUUID().slice(0, 8)}`;
    const savedThread = [savedNoteFromPartner(userId, partnerId, savedText)];
    await writeSavedCopy(page, 'love-notes', savedThread);
    expect(await savedLocalCopy<unknown>(page, 'love-notes', userId)).toEqual(savedThread);

    // WHEN: the stored sign-in has run out and its renewal cannot reach the
    // server, and the app is reloaded and Love Notes opened.
    // Every renewal is aborted for the rest of the test: one that reached the
    // server would replace the sign-in every test of this worker shares.
    const renewals = await abortReads(page, REFRESH_ROUTE);
    const failedThreadReads: string[] = [];
    page.on('console', (message) => {
      if (message.type() !== 'error') return;
      if (message.text().startsWith('[NotesSlice] Error fetching notes:')) {
        failedThreadReads.push(message.text());
      }
    });
    await expireStoredAccessToken(page);
    await page.reload();
    await expect(page.getByTestId('nav-dock')).toBeVisible();
    await navigateTo(page, 'notes');
    await expect(page.getByTestId('love-notes-view')).toBeVisible();

    // The renewal was tried and aborted, and a read of the thread has failed
    // since the reload: only now can the app have emptied the thread over it.
    await readsPast(renewals, 0);
    await recurseUntil(
      async () => ({
        threadReadFailed: failedThreadReads.length > 0,
        threadLoading: await page.evaluate(
          () => window.__APP_STORE__?.getState().notesIsLoading ?? null
        ),
      }),
      (v) => {
        expect(v).toEqual({ threadReadFailed: true, threadLoading: false });
      },
      { timeout: 60_000 }
    );

    // THEN: the saved note still shows, with the same account signed in.
    await expect(noteBubble(page, savedText)).toBeVisible();
    await expect(page.getByTestId('login-screen')).toHaveCount(0);
    expect(await signedInUserId(page)).toBe(userId);
  });
});

test.describe('Log out with no server', () => {
  /** Settings' last line of a log out that went through (`handleLogout` in Settings.tsx). */
  const LOG_OUT_WENT_THROUGH = '[Settings] User signed out successfully';
  /** That line, and the lines of a failed one (`signOut` in actionService.ts, then Settings). */
  const LOG_OUT_OUTCOME_LINES = [
    LOG_OUT_WENT_THROUGH,
    '[AuthService] Sign-out failed:',
    '[Settings] Logout failed:',
  ];

  const WAYS_TO_LOSE_THE_SERVER = [
    {
      name: 'offline',
      loseServer: (page: Page) => goOffline(page, true),
      // The dev server has no offline copy of the code, so the reload needs the network.
      beforeReload: (page: Page) => goOffline(page, false),
    },
    {
      name: 'with the log-out request aborted',
      // playwright-utils deviation: every log-out request must be aborted, so that none reaches the server and ends the sign-in every test of this worker shares; interceptNetworkCall answers one match and cannot abort.
      loseServer: (page: Page) =>
        page.route('**/auth/v1/logout**', (route) => route.abort('internetdisconnected')),
      beforeReload: async () => {},
    },
  ];

  for (const { name, loseServer, beforeReload } of WAYS_TO_LOSE_THE_SERVER) {
    test(`[P0] "Log out" ${name} ends on the sign-in screen, and a reload stays there`, async ({
      page,
    }) => {
      await dismissWelcomeSplash(page);
      // Every log-out request that never reached the server.
      const unansweredLogOuts: string[] = [];
      // playwright-utils deviation: counts the log-out requests that fail with no response; interceptNetworkCall's observe mode throws on a request that gets no response, so it cannot observe one that fails.
      page.on('requestfailed', (request) => {
        if (new URL(request.url()).pathname.endsWith('/auth/v1/logout')) {
          unansweredLogOuts.push(`${request.method()} ${request.failure()?.errorText ?? ''}`);
        }
      });

      // What the app logs as a log out ends: the line Settings logs last when
      // it went through, or the lines the app logs when it failed.
      const logOutOutcome: string[] = [];
      page.on('console', (message) => {
        const line = LOG_OUT_OUTCOME_LINES.find((start) => message.text().startsWith(start));
        if (line) logOutOutcome.push(line);
      });

      // GIVEN: a signed-in person on Settings, with all start-up code loaded.
      const codeLoaded = startUpCodeLoaded(page);
      await page.goto('/');
      await codeLoaded;
      await navigateTo(page, 'settings');
      await expect(page.getByTestId('settings-view')).toBeVisible();
      await expect(page.getByTestId('settings-sign-out')).toHaveText('Log out');
      expect(await signedInUserId(page)).toBeTruthy();

      // WHEN: the server cannot be reached and "Log out" is tapped.
      await loseServer(page);
      await page.getByTestId('settings-sign-out').click();

      // THEN: the one log-out request went unanswered, and the device is signed
      // out all the same: the sign-in screen, with no failure message.
      await recurseUntil(
        async () => unansweredLogOuts.length,
        (v) => {
          expect(v).toBe(1);
        }
      );
      await userSignedOutInStore(page);
      await expect(page.getByTestId('login-screen')).toBeVisible({ timeout: 5000 });
      await expect(page.getByText('Failed to log out. Please try again.')).toHaveCount(0);
      await expect(page.getByTestId('settings-view')).toHaveCount(0);
      // The app took the unreachable server as a finished log out, not a failed
      // one: the sign-in screen is up either way, so only its log tells them apart.
      await recurseUntil(
        async () => [...logOutOutcome],
        (v) => {
          expect(v).toEqual([LOG_OUT_WENT_THROUGH]);
        }
      );

      // The stored sign-in is gone, not only hidden: a reload stays signed out.
      await beforeReload(page);
      await page.reload();
      await expect(page.getByTestId('login-screen')).toBeVisible({ timeout: 5000 });
      expect(await signedInUserId(page)).toBeNull();
      expect(unansweredLogOuts).toHaveLength(1);
    });
  }
});
