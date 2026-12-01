/**
 * What a spec needs to make the stored session's access token expired and cut
 * off its renewal: the refresh endpoint's route glob and a past `expires_at`.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 */

/** The SDK's token refresh, the request a spec holds or aborts. */
export const REFRESH_ROUTE = '**/auth/v1/token?grant_type=refresh_token*';

/** Past `expires_at` by more than the SDK's 90 s expiry margin. */
export const EXPIRED_BY_SECONDS = 120;

/** An `expires_at` (epoch seconds) that is already expired, as the SDK counts it. */
export const pastExpiry = () => Math.floor(Date.now() / 1000) - EXPIRED_BY_SECONDS;
