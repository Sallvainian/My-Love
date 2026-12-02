/**
 * What a spec needs to make the stored session's access token expired and cut
 * off its renewal: the refresh endpoint's route glob and a past `expires_at`.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 */
import type { Page } from '@playwright/test';

/** The SDK's token refresh, the request a spec holds or aborts. */
export const REFRESH_ROUTE = '**/auth/v1/token?grant_type=refresh_token*';

/** Past `expires_at` by more than the SDK's 90 s expiry margin. */
export const EXPIRED_BY_SECONDS = 120;

/** An `expires_at` (epoch seconds) that is already expired, as the SDK counts it. */
export const pastExpiry = () => Math.floor(Date.now() / 1000) - EXPIRED_BY_SECONDS;

/**
 * Make the stored access token expired, as the SDK counts it. The SDK drops a
 * session when the server refuses its refresh token only once the access token
 * has run out; while it still works, a refusal counts as a failed proactive
 * refresh and the session stays.
 */
export async function expireStoredAccessToken(page: Page): Promise<void> {
  await page.evaluate((expiresAt) => {
    const key = Object.keys(localStorage).find((k) => /^sb-.*-auth-token$/.test(k));
    if (!key) throw new Error('no stored session');
    const stored = JSON.parse(localStorage.getItem(key)!);
    stored.expires_at = expiresAt;
    localStorage.setItem(key, JSON.stringify(stored));
  }, pastExpiry());
}
