---
title: 'Signing in again after a log-out opens Home, not the screen you left'
type: bugfix
ticket: '6'
created: '2026-12-02'
status: done
baseline_revision: 'a56e49a2e6f3eebcffea0751433c87ee7eb1b4ec'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Problem:** When a signed-in session ends on the page (Log out, Log out of all devices, or the server refusing the session because it was ended elsewhere), the store keeps `currentView` and the address bar keeps the old path, so the next sign-in on the same page opens that screen (usually Settings) instead of Home.

**Approach:** In `App.tsx`'s auth listener, when a null session arrives and the store still names a signed-in user (`userId !== null`), send the app to Home with `setView('home')` after `clearStoreAuth()`. A signed-out boot never has a `userId`, so a `/settings/...` link opened while signed out keeps its page through sign-in.

## Boundaries & Constraints

**Always:** Reset only on the signed-in → signed-out transition, never at sign-in and never on a boot that finds no session. Use the existing `setView('home')` (it walks history down to the first entry and makes it Home at `/`); never call `pushState`/`replaceState` yourself. E2E tests intercept `**/auth/v1/logout**` (204) and, for Log out of all devices, `**/rest/v1/rpc/unregister_all_push_devices*` (200), so no real worker session or push row is revoked or deleted. Import `{ test, expect }` from `tests/support/merged-fixtures.ts`.

**Never:** Change what a log-out deletes from the device (`discardAccountState`, `signedOutState`, `deleteAccountData`), the login screen's notices, or the rule that an unreachable server never signs anyone out (`getSession`, `sessionService.onAuthStateChange`). Do not put the reset in `authSlice.clearAuth` (many unit tests build the auth slice without the navigation slice). Do not touch an in-place account switch (`setAuthUser` with a different user). Story 16.3 (sign-in first frame) is not this ticket.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Log out from Settings | signed in at `/settings` | login screen at `/`; sign-in opens Home at `/` | none |
| Log out of all devices | signed in at `/settings`, confirm dialog | login screen at `/`; sign-in opens Home at `/` | push RPC stubbed 200 |
| Session ended elsewhere | signed in at `/daily`; refresh answered 400 `refresh_token_not_found` | SDK emits SIGNED_OUT; login at `/`; sign-in opens Home at `/` | none |
| Signed-out link | no session, opens `/settings/profile` | after sign-in, Profile page shows at `/settings/profile` | none |
| Unreachable server | stored session, network down | stays signed in, screen unchanged (no change from today) | none |

</intent-contract>

## Code Map

- `src/App.tsx` ~393–443 -- `onAuthStateChange` listener; the `else` branch (no `newSession.user`) calls `clearStoreAuth()`. Read `useAppStore.getState().userId` BEFORE `clearStoreAuth()`; if non-null, call `useAppStore.getState().setView('home')` after it. Leave `checkAuth` (~285–305) alone: it is the boot read.
- `src/stores/slices/navigationSlice.ts` `setView` -- reuse as is: resets `settingsPath`, `partnerPath`, `noteThreadPlace`, walks `history.go(-depth)` and lands Home at `/` (App's `popstate` handler runs first, then the slice's).
- `src/api/auth/actionService.ts` `signOut` -- `scope: 'local'` or `'global'`, both POST `/auth/v1/logout`; everywhere also calls `removeAllPushRegistrations` (`src/services/pushNotifications.ts`, RPC `unregister_all_push_devices`).
- `src/components/Settings/Settings.tsx` -- testids `settings-sign-out`, `settings-sign-out-everywhere`, confirm dialog `settings-sign-out-everywhere-confirmation` (confirm label "Log out everywhere").
- `tests/e2e/auth/logout.spec.ts` -- extend (owner's choice). Existing tests intercept logout with `interceptNetworkCall`.
- Reuse: `homeShown` (`tests/support/helpers/love-notes-first-frame.ts`), `navigateTo` (`tests/support/helpers/navigation.ts`), `REFRESH_ROUTE` (`tests/support/helpers/stored-session.ts`), `TEST_USER_PASSWORD` (`tests/support/test-credentials.ts`), `getWorkerPairEmails` (`tests/support/auth/worker-pool.ts`) for the signed-out test, `test.use({ authSessionEnabled: false })` as `tests/e2e/auth/login.spec.ts` does. Sign-in form: `getByLabel('Email', { exact: true })`, `password-input`, `submit-button`; Home is `home-view`; Profile's header is `settings-profile-header`.
- In-page module access (for the forced refresh): `const p = '/src/api/supabaseClient.ts'; const { supabase } = await import(p);` as `tests/e2e/account-data/account-data.spec.ts` does for the store.

## Tasks & Acceptance

**Execution:**
- [x] `src/App.tsx` -- in the listener's signed-out branch, capture `wasSignedIn` before `clearStoreAuth()` and call `setView('home')` after it when true; one short comment saying why (R6, and that a signed-out boot keeps its link) -- the fix.
- [x] `tests/e2e/auth/logout.spec.ts` -- add a local `signInAgain(page, email)` helper (fill form, submit, wait `app-container`) and tests: (a) Log out from Settings → login at `/` → sign in → `home-view` visible, `homeShown`, store `currentView === 'home'`, screenshot `page.screenshot({ path: testInfo.outputPath('home-after-sign-in.png') })` at 390×844; (b) Log out of all devices from Settings (RPC stubbed) → same checks; (c) session ended elsewhere on `/daily`: `page.route(REFRESH_ROUTE)` → 400 `{ code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token: Refresh Token Not Found' }`, call `supabase.auth.refreshSession()` in the page → login → sign in → Home at `/`; (d) in a `describe` with `authSessionEnabled: false`: `goto('/settings/profile')` → login → sign in with `user1Email` → `settings-profile-header` visible and URL ends `/settings/profile`; (e) unreachable server on `/daily`: `page.route(REFRESH_ROUTE, (r) => r.abort('internetdisconnected'))`, await `supabase.auth.refreshSession()` in the page until it returns its error (the positive signal), then `daily` view still shows at `/daily`, no `login-screen`, store `userId` unchanged. Capture the email for (a)–(c) from `window.__APP_STORE__.getState().userEmail` before logging out -- AC 1–4.

**Acceptance Criteria:**
- Given a person signed in on Settings, when they tap Log out and sign in again on the same page, then Home shows and the address is `/`.
- Given a person signed in on a screen other than Home, when the session ends by Log out of all devices or by the server refusing its refresh, and they sign in again, then Home shows at `/`.
- Given a signed-out person who opens `/settings/profile`, when they sign in, then Profile shows at `/settings/profile`.
- Given the fix reverted, when test (a) runs, then it fails (record the failing line in Implementation Notes).
- Given test (a), when it runs, then `home-after-sign-in.png` exists under `test-results/` and, opened with Read, shows Home.

## Implementation Notes

- With the `App.tsx` hunk reverted, test (a) and (b) fail at `logout.spec.ts:121` / `:158`, `expect(page).toHaveURL(/\/$/)` right after the login screen shows (received `http://localhost:5173/settings`); with the fix both pass. Test (d), the signed-out link, passes either way (it guards the `wasSignedIn` condition).
- Test (c): the SDK drops the session on a refused refresh token only when the stored access token is already expired (a refusal while it still works counts as a failed proactive refresh and keeps the session), so the test first sets the stored `expires_at` to `pastExpiry()`, as `profile-email-first-frame.spec.ts` does. Test (e) takes about 26 s because the SDK retries the aborted refresh with backoff before returning its error.
- Daily has no `data-testid` view root, so (e) checks the URL, `currentView === 'daily'` and the dock.
- Screenshot `test-results/auth-logout-Signing-in-aga-428d6-then-sign-in-Home-opens-at--chromium/home-after-sign-in.png` (390x844) opened with Read: Home (Together for card, dock with Home lit).

## Plan Change Log

## Review Triage Log

### 2026-12-02 — Review pass
- verdicts: 6 findings — high 0, medium 1, low 3, false 2, maybe-false 0
- findings:
  - `[low]` `[patch]` `home-after-sign-in.png` missing from `test-results/`; the last run was the reverted-fix run — the revert run had replaced the passing run's output. Re-ran the specs with the fix in place (18 passed) and opened the new screenshot with Read: Home at 390x844, Home lit in the dock.
  - `[false]` `[reject]` Implementation Notes cite the wrong line (158) for test (b)'s failure — at the time of that note, `logout.spec.ts:158` was `await expect(page).toHaveURL(/\/$/);` (checked with `sed -n 155,160p`), so the cited line was right.
  - `[medium]` `[patch]` `expireStoredAccessToken` copies the expires_at rewrite in `holdSessionRead` (`profile-email-first-frame.spec.ts`), against AGENTS.md's shared-helper rule — moved to `tests/support/helpers/stored-session.ts` as an export; both specs import it; `holdSessionRead` keeps its route and abort.
  - `[low]` `[patch]` test (d) was never watched failing without the `wasSignedIn` condition — ran it with the line changed to an unconditional `setView('home')`: it failed at `logout.spec.ts:240` (Profile header never visible); fix restored and green.
  - `[low]` `[patch]` new tests skip the store layer between the session-ending response and the login-screen check, and `expectHomeAfterSignIn` checks UI before store — added a `recurseUntil` wait for `userId === null` after each session end in (a), (b), (c), and `expectHomeAfterSignIn` now waits on the store (`currentView === 'home'`, `userId` set) before `home-view` and `homeShown`; no assertion dropped.
  - `[false]` `[reject]` the browser's Forward button on the login screen returns to `/settings`, so the next sign-in opens Settings — that is the person navigating to an address on purpose; the app then honours the page the address names, as criterion 3 requires for a link opened while signed out. The ticket's defect is a stale screen the person did not choose, which no longer happens.

## Design Notes

The reset lives in App.tsx, not in `authSlice`: view and address are navigation, not account data, `discardAccountState` must stay the one account-data path, and `clearAuth` also runs on the boot read and in partial-store unit tests that lack `setView`. `userId` is the "signed in on this page" signal because `authSlice` is not persisted: a boot with no session reaches the listener with `userId === null`. A boot whose stored session the server then refuses does have a `userId` and so goes Home too; that is a session ending on the page, as R6 says.

```ts
} else {
  const wasSignedIn = useAppStore.getState().userId !== null;
  clearStoreAuth();
  if (wasSignedIn) useAppStore.getState().setView('home');
  ...
```

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: all pass
- `npx playwright test tests/e2e/auth/logout.spec.ts tests/e2e/auth/login.spec.ts` (local Supabase running) -- expected: all pass
- Revert the `App.tsx` hunk, run `npx playwright test tests/e2e/auth/logout.spec.ts -g "Settings"` -- expected: test (a) fails; restore.

**Manual checks (if no CLI):**
- Open `home-after-sign-in.png` from `test-results/` with Read: Home (time together card, dock with Home lit), not Settings.

## Auto Run Result

Status: built

- **Change:** when a signed-in session ends on the page (Log out, Log out of all devices, or the server refusing the session), App.tsx's auth listener sends the app to Home at `/` after clearing account state. A boot with no session is untouched, so a `/settings/...` link opened while signed out keeps its page through sign-in.
- **Files:**
  - `src/App.tsx` — the signed-out branch of the auth listener records whether a user was signed in and, if so, calls `setView('home')` after `clearStoreAuth()`.
  - `tests/e2e/auth/logout.spec.ts` — five new tests: Log out from Settings (with the screenshot), Log out of all devices, session refused by the server, an unreachable server leaving the screen alone, and a signed-out `/settings/profile` link keeping its page.
  - `tests/support/helpers/stored-session.ts` — new shared `expireStoredAccessToken(page)`.
  - `tests/e2e/settings/profile-email-first-frame.spec.ts` — `holdSessionRead` uses the shared helper.
- **Review:** quick lens, 6 findings. Patched: 1 medium (shared helper), 3 low (store waits; screenshot re-run; red run of test (d)). Rejected as false: the line-number claim (line 158 was right) and the Forward-button claim (a deliberate navigation to an address, honoured as criterion 3 requires). Nothing deferred.
- **Follow-up review recommended:** false (patched: high 0, medium 1, low 3).
- **Verification:** `npm run typecheck` exit 0; `npm run lint` exit 0; `npm run test:unit` 322 files / 6225 tests passed; `npx playwright test tests/e2e/auth/logout.spec.ts tests/e2e/auth/login.spec.ts tests/e2e/settings/profile-email-first-frame.spec.ts` 18 passed. With the App.tsx hunk reverted, the Log out from Settings test failed (`toHaveURL(/\/$/)` got `/settings`). With the condition removed, the signed-out link test failed. Screenshot `home-after-sign-in.png` (390x844) opened with Read: Home, with Home lit in the dock.
- **Residual risks:** none known. A boot whose stored session the server then refuses also goes Home: a session that ended on the page, as the Design Notes say.

## Corrections

- 2026-12-02: Implementation Notes say test (d) "passes either way"; it passes with the fix reverted, but fails at `logout.spec.ts:240` when only the `wasSignedIn` condition is removed (always going Home).
- 2026-12-02: Implementation Notes describe the screenshot as showing a "Together for card"; it shows Home's birthday cards, Upcoming and the daily message, with Home lit in the dock.
