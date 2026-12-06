/**
 * P0 E2E: Authentication - Login Flow
 *
 * Critical path: Users must be able to log in to access the app.
 * Covers email/password login, error handling, and session persistence.
 */
import type { Page, Route } from '@playwright/test';
import { getWorkerPairEmails } from '../../support/auth/worker-pool';
import { resolveWorkerPairIds } from '../../support/factories/events';
import {
  NOTIFICATION_LINES_READ,
  PARTNER_ID_READS,
  AUTH_TOKEN_PATH,
  AUTH_TOKEN_REQUESTS,
  AUTH_USER_REQUESTS,
  COUPLE_STREAK_READ,
  DAILY_DAY_READ,
  EVENTS_ALL_REQUESTS,
  USERS_DISPLAY_NAME_REQUESTS,
  tableQueryAllRequests,
} from '../../support/helpers/reads';
import { recurseUntil } from '../../support/helpers/recurse';
import { PHONE_VIEWPORT } from '../../support/helpers/viewports';
import { test, expect } from '../../support/merged-fixtures';
import { createAuthBootstrapSession } from '../../support/factories/auth-bootstrap-notification-order';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';
import { fillSignInForm } from '../../support/helpers/signed-in-store';

// `.env.test` points the dev server at http://127.0.0.1:54321, and the SDK
// derives its storage key as `sb-${hostname.split('.')[0]}-auth-token`.
const STORAGE_KEY = 'sb-127-auth-token';

test.describe('Login Flow', () => {
  // Auth tests must run WITHOUT the shared authenticated storage state
  // so they can see the login screen (unauthenticated).
  test.use({ authSessionEnabled: false });

  test('[P0] should display login screen when not authenticated', async ({ page }) => {
    // GIVEN: User is not authenticated
    await page.goto('/');

    // WHEN: Page loads

    // THEN: Login screen is visible
    await expect(page.getByTestId('login-screen')).toBeVisible();
  });

  test('[P0] should show error message for invalid credentials', async ({
    page,
    interceptNetworkCall,
  }) => {
    // Intercept auth API BEFORE navigation (network-first pattern)
    const authCall = interceptNetworkCall({
      url: AUTH_TOKEN_REQUESTS,
      method: 'POST',
      fulfillResponse: {
        status: 400,
        body: { error: 'invalid_grant', error_description: 'Invalid login credentials' },
      },
    });

    // GIVEN: User is on login screen
    await page.goto('/');
    await expect(page.getByTestId('login-screen')).toBeVisible();

    // WHEN: User submits invalid credentials
    const invalidCredentials = { email: 'nonexistent@example.com', password: 'wrong-password' };
    await page.getByRole('textbox', { name: 'Email' }).fill(invalidCredentials.email);
    await page.getByTestId('password-input').fill(invalidCredentials.password);
    await page.getByTestId('submit-button').click();

    await authCall; // Deterministic wait for API response

    // THEN: Error message is displayed
    await expect(page.getByTestId('login-error')).toBeVisible();
  });

  // DW-675: the screen's own sentence, not the browser's minimum-length bubble,
  // whose wording differs in every browser. A picture of the red box is saved
  // under the test's output folder, for the review to open.
  test('[P1] should show its own message for a typed password under 6 characters and send nothing', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize(PHONE_VIEWPORT);
    // Counted from before the page loads, so no sign-in request can be missed.
    const tokenRequests: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes(AUTH_TOKEN_PATH)) tokenRequests.push(request.method());
    });

    // GIVEN: User is on login screen
    await page.goto('/');
    await expect(page.getByTestId('login-screen')).toBeVisible();

    // WHEN: User types a 5-character password key by key, as a person does (a
    // browser applies a field's minimum length only to a person's own edit)
    await page.getByRole('textbox', { name: 'Email' }).fill('person@example.com');
    await page.getByTestId('password-input').pressSequentially('12345');
    await expect(page.getByTestId('password-input')).toHaveValue('12345');
    await page.getByTestId('submit-button').click();

    // THEN: The red box shows the screen's sentence
    const error = page.getByTestId('login-error');
    await expect(error).toBeVisible();
    await expect(error).toHaveText('Password must be at least 6 characters');
    await page.screenshot({ path: testInfo.outputPath('short-password-message.png') });

    // AND: Nothing was sent, checked only now that the click has been answered
    expect(tokenRequests).toEqual([]);
    await expect(page.getByTestId('submit-button')).toHaveText('Sign in');
    await expect(page.getByTestId('submit-button')).toBeEnabled();
  });

  // DW-715: the screen's own sentence, not the browser's email-format bubble,
  // whose wording differs in every browser. A picture of the red box is saved
  // under the test's output folder, for the review to open.
  test('[P1] should show its own message for a typed email with no @ and send nothing', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize(PHONE_VIEWPORT);
    // Counted from before the page loads, so no sign-in request can be missed.
    const tokenRequests: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes(AUTH_TOKEN_PATH)) tokenRequests.push(request.method());
    });

    // GIVEN: User is on login screen
    await page.goto('/');
    await expect(page.getByTestId('login-screen')).toBeVisible();

    // WHEN: User types an email with no @ key by key, and a long-enough password
    const email = page.getByRole('textbox', { name: 'Email' });
    await email.pressSequentially('person.example.com');
    await expect(email).toHaveValue('person.example.com');
    await page.getByTestId('password-input').fill('secret-pass');
    await page.getByTestId('submit-button').click();

    // THEN: The red box shows the screen's sentence
    const error = page.getByTestId('login-error');
    await expect(error).toBeVisible();
    await expect(error).toHaveText('Please enter a valid email address');
    await page.screenshot({ path: testInfo.outputPath('email-without-at-message.png') });

    // AND: Nothing was sent, checked only now that the click has been answered
    expect(tokenRequests).toEqual([]);
    await expect(page.getByTestId('submit-button')).toHaveText('Sign in');
    await expect(page.getByTestId('submit-button')).toBeEnabled();
  });

  test('[P0] should redirect to home after successful login', async ({
    page,
    interceptNetworkCall,
  }) => {
    // Intercept token endpoint for successful login
    const session = createAuthBootstrapSession({ email: 'test@example.com' });
    const authCall = interceptNetworkCall({
      url: AUTH_TOKEN_REQUESTS,
      method: 'POST',
      fulfillResponse: { status: 200, body: session },
    });

    // The reads below are defensive stubs: each may fire zero times or many,
    // so none is awaited. Every GET is answered; anything else falls through.
    const serve = (body: unknown) => (route: Route) =>
      route.request().method() === 'GET'
        ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
        : route.fallback();

    // The user endpoint (called after auth state change).
    // playwright-utils deviation: the route must be installed before the next navigation and answer every match; interceptNetworkCall registers its route inside a test.step the caller cannot await, so nothing guarantees it is in place first.
    await page.route(AUTH_USER_REQUESTS, serve(session.user));

    // The events fetch Home fires once auth settles — against the real API the
    // fake access token above earns it a 401, which the network-error monitor
    // turns into a test failure.
    // playwright-utils deviation: the route must be installed before the next navigation and answer every match; interceptNetworkCall registers its route inside a test.step the caller cannot await, so nothing guarantees it is in place first.
    await page.route(EVENTS_ALL_REQUESTS, serve([]));

    // Same reason, for the profile read App fires to decide whether this
    // account still needs the display-name setup screen. A chosen name keeps
    // that modal shut, which is what "redirected to the app" means here.
    // playwright-utils deviation: the route must be installed before the next navigation and answer every match; interceptNetworkCall registers its route inside a test.step the caller cannot await, so nothing guarantees it is in place first.
    await page.route(USERS_DISPLAY_NAME_REQUESTS, serve([{ display_name: 'Test User' }]));

    // Same reason, for the partner lookups: loadPartner's own-row read and the
    // couple-settings refresher's lookupPartnerId both select partner_id. No
    // row reads as unlinked.
    // playwright-utils deviation: the route must be installed before the next navigation and answer every match; interceptNetworkCall registers its route inside a test.step the caller cannot await, so nothing guarantees it is in place first.
    await page.route(PARTNER_ID_READS, serve([]));

    // Same reason, for the mirror refresh App runs after sign-in: the
    // anniversary and message mirrors, the mood history, the poke/kiss
    // history, the love-notes thread, the photo list, the countdown marks and
    // the push switches are read from the server.
    for (const table of [
      'anniversaries',
      'custom_messages',
      'message_favorites',
      'moods',
      'interactions',
      'love_notes_visible',
      'photos',
      'countdown_marks',
      'push_preferences',
    ]) {
      // playwright-utils deviation: the route must be installed before the next navigation and answer every match; interceptNetworkCall registers its route inside a test.step the caller cannot await, so nothing guarantees it is in place first.
      await page.route(tableQueryAllRequests(table), serve([]));
    }

    // Same reason, for the Daily days refresher: its get_daily_day RPC is a POST,
    // which `serve` leaves alone. An unlinked answer needs no further reads.
    // playwright-utils deviation: the route must be installed before the next navigation and answer every match; interceptNetworkCall registers its route inside a test.step the caller cannot await, so nothing guarantees it is in place first.
    await page.route(DAILY_DAY_READ, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'unlinked' }),
      })
    );

    // Same reason, for the streak refresher: get_couple_streak is a POST too.
    // playwright-utils deviation: the route must be installed before the next navigation and answer every match; interceptNetworkCall registers its route inside a test.step the caller cannot await, so nothing guarantees it is in place first.
    await page.route(COUPLE_STREAK_READ, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'unlinked' }),
      })
    );

    // Same reason, for the bell's lines refresher (a POST too): this start signs
    // in with a fake token.
    // playwright-utils deviation: the route must be installed before the next navigation and answer every match; interceptNetworkCall registers its route inside a test.step the caller cannot await, so nothing guarantees it is in place first.
    await page.route(NOTIFICATION_LINES_READ, (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) })
    );

    // GIVEN: User is on login screen
    await page.goto('/');
    await expect(page.getByTestId('login-screen')).toBeVisible();

    // WHEN: User submits valid credentials
    await page.getByRole('textbox', { name: 'Email' }).fill('test@example.com');
    await page.getByTestId('password-input').fill('valid-password-123');
    await page.getByTestId('submit-button').click();

    await authCall;

    // THEN: The login screen is gone (the app unmounts it once signed in)
    await expect(page.getByTestId('login-screen')).toHaveCount(0);
  });

  test('[P0] should persist session across page reloads', async ({ page, supabaseAdmin }) => {
    // GIVEN: This worker's own pool account, signed in through the real form
    // against local Supabase, with the welcome splash already dismissed.
    const pair = getWorkerPairEmails();
    if (!pair) throw new Error('This test requires its worker-owned account pair');
    const { userId } = await resolveWorkerPairIds(supabaseAdmin);
    await dismissWelcomeSplash(page);

    await page.goto('/');
    await expect(page.getByTestId('login-screen')).toBeVisible();
    await fillSignInForm(page, pair.user1Email);
    await page.getByTestId('submit-button').click();

    // THEN: The app is open and the SDK has persisted this account's session.
    await expect(page.getByTestId('app-container')).toBeVisible();
    await expect(page.getByTestId('login-screen')).toHaveCount(0);
    await recurseUntil(() => storedSessionUserId(page), (v) => { expect(v).toBe(userId); });

    // WHEN: The page is reloaded
    await page.reload();

    // THEN: The same session is restored without signing in again.
    await expect(page.getByTestId('app-container')).toBeVisible();
    await expect(page.getByTestId('login-screen')).toHaveCount(0);
    await recurseUntil(() => storedSessionUserId(page), (v) => { expect(v).toBe(userId); });
  });
});

/** The user id of the session the SDK has persisted, or null when there is none. */
async function storedSessionUserId(page: Page): Promise<string | null> {
  return await page.evaluate((key) => {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    try {
      return (JSON.parse(raw) as { user?: { id?: string } }).user?.id ?? null;
    } catch {
      return null;
    }
  }, STORAGE_KEY);
}
