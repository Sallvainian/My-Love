/**
 * The signed-in account in the app store, read from the page: who is signed in,
 * and when the session has ended. Shared by the log-out and sign-in specs.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 */
import type { Page } from '@playwright/test';
import { expect } from '../merged-fixtures';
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
