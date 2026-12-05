/**
 * The signed-in account in the app store, read from the page: who is signed in,
 * and when the session has ended; the log-out from Settings and the sign-in
 * form's fields. Shared by the log-out and sign-in specs.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 */
import type { Page } from '@playwright/test';
import type { InterceptNetworkCallFn } from '@seontechnologies/playwright-utils/intercept-network-call';
import { expect } from '../merged-fixtures';
import { TEST_USER_PASSWORD } from '../test-credentials';
import { recurseUntil } from './recurse';

/** The signed-in account's email, read from the store before the session ends. */
export async function signedInEmail(page: Page): Promise<string> {
  const email = await page.evaluate(() => window.__APP_STORE__?.getState().userEmail ?? null);
  if (!email) throw new Error('the store has no signed-in email');
  return email;
}

/** The session has ended in the store: no signed-in user is left. */
export async function userSignedOutInStore(page: Page) {
  await recurseUntil(
    () => page.evaluate(() => window.__APP_STORE__?.getState().userId ?? null),
    (v) => {
      expect(v).toBeNull();
    }
  );
}

/**
 * Answer the server's log-out call with a 204, so a log-out ends the session on
 * the page alone and the sign-in every test of this worker shares stays valid.
 * Call it before Settings is opened, so the answer is in place well before the
 * tap, and before the page is opened where nothing has to happen first; the
 * promise resolves once a log-out call has been answered.
 */
export function answerLogOut(interceptNetworkCall: InterceptNetworkCallFn) {
  return interceptNetworkCall({
    url: '**/auth/v1/logout**',
    method: 'POST',
    fulfillResponse: { status: 204, body: {} },
  });
}

/**
 * Log out from Settings, which `page` already shows: tap "Log out", wait for
 * the log-out call `answered` ({@link answerLogOut}'s promise), then for the
 * session to have ended in the store.
 */
export async function logOutFromSettings(page: Page, answered: Promise<unknown>): Promise<void> {
  await page.getByTestId('settings-sign-out').click();
  await answered;
  await userSignedOutInStore(page);
}

/**
 * Fill the sign-in form on the login screen `page` shows with `email` and the
 * test accounts' password. The caller taps `submit-button`, after whatever it
 * has to put in place first.
 */
export async function fillSignInForm(page: Page, email: string): Promise<void> {
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByTestId('password-input').fill(TEST_USER_PASSWORD);
}
