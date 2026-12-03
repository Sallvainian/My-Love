---
title: 'The first screen after sign-in already shows the right dock fire and names'
type: feature
ticket: '3'
created: '2026-12-02'
status: done
baseline_revision: 'e077fdacf7247043c641a883994ec76349657aa3'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: [oversized]
deferred:
  - summary: >-
      logout.spec.ts "the server ending the session elsewhere, then sign in" fails now and then with "Network errors detected".
    evidence: |-
      Seen by the story 16.3 build in 1 of 4 runs with src/App.tsx and LoginScreen.tsx reverted to the baseline (e077fdac), so it predates this change; it passes when run alone. Cause UNVERIFIED: which request the network-error monitor caught was not recorded.
    location: >-
      tests/e2e/auth/logout.spec.ts
    severity: low
---

<intent-contract>

## Intent

**Problem:** After a sign-in from the login screen with nothing saved on the device (a new device, or after a log-out, which deletes the saved copies), the app opens at once: the dock draws the plain fire and Settings draws empty Profile and Partner values until the server answers. On a new device the "Loading your data..." screen also flashes between the login screen and Home, because `initializeApp` only starts once the app is shown.

**Approach:** When a session arrives while the login screen is up, App sets the store's user at once (which starts every local-copy refresh, as today) but keeps the login screen up, with its button still reading "Signing in...", until `initializeApp` has finished and the streak, own-profile and partner reads have each answered or failed, or 1.5 s have passed since the session arrived; then it shows the app.

## Boundaries & Constraints

**Always:** The wait applies only to a session that arrives while the login screen is shown and the store has no user (password sign-in, or the shell's native Google sheet). The 1.5 s cap starts when the session notification arrives. A failed read counts as answered (the app opens with what it shows today). Any later auth notification during the wait supersedes it: the wait's end then does nothing, and the button stops saying "Signing in..." if the login screen stays. The reads are the ones the existing `[authUserId, authSessionVersion]` effect starts through `refreshLocalCopies()`; the wait only watches the store, so no read is sent twice. E2E: import `{ test, expect }` from `tests/support/merged-fixtures.ts`; hold reads with `holdReads` (`tests/support/helpers/abort-reads.ts`) and attach every hold and listener before the sign-in tap; call `waitClearOfDailyTurns(testInfo)` before seeding days; no fixed `setTimeout` pauses in tests; new test files stay under 1,000 lines.

**Never:** Change the boot path: a reload with a stored session, an OAuth redirect return (`?code=`), and the `auth-loading-screen` / `app-data-loading-screen` behaviour on a reload stay as they are. A wrong password shows its error at once (no session, so no wait). Never compute the streak on the device or start a second streak, profile or partner read for the wait. Do not reset `initializeApp`'s module guards (`settingsSlice.ts` `isInitialized`) or App's `hasInitialized` ref; see Design Notes. Do not touch `discardAccountState`, `signedOutState` or `deleteAccountData`. Do not change AGENTS.md. Story 16.4 (a new day's saved streak) and 16.5 (pushed streak) are not this ticket.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| New device, both answered today | signed out, nothing saved, reads answer in time | login with "Signing in..." until reads answer, then Home with `data-flame="orange"`; no loading screen between | none |
| Same page after log-out | signed in, Log out from Settings (logout stubbed 204), sign in again | same as above, Home at `/` (story 6) | none |
| Settings right after | either of the above, open Settings | first Settings frame: Profile row value = own display name, Partner row value = partner's name | none |
| Reads never answer | streak, profile, partner reads held | app opens about 1.5 s after the session; plain fire and empty names until the reads are released, then they fill in | none |
| A read fails | e.g. streak read answers 500 | counts as answered; app opens without waiting the full 1.5 s, shows what it shows today | existing error handling |
| Wrong password | invalid credentials | error shows at once, button back to "Sign in" | unchanged |
| Sign-out during the wait | SIGNED_OUT arrives before the wait ends | login screen stays, button reads "Sign in"; the wait's end opens nothing | none |

</intent-contract>

## Code Map

- `src/App.tsx` ~386–443 -- `onAuthStateChange` listener. Signed-in branch: `setAuthUser` then `setSession(newSession)`. Change: when `loginScreenUpRef.current && useAppStore.getState().userId === null` (read before `setAuthUser`), do everything as now except `setSession`; instead set `signingIn` state true and start the wait (below); on its end, if still mounted and no newer notification arrived (a counter every notification bumps), `setSigningIn(false)` and `setSession(newSession)`. Every other notification bumps the counter, clears `signingIn`, and keeps today's immediate `setSession`. `checkAuth` (~285) and the signed-out branch's story-6 `setView('home')` stay as they are.
- `src/App.tsx` ~153 / ~767–799 -- add `const [signingIn, setSigningIn] = useState(false)` and `loginScreenUpRef` (a ref set in an effect to `!authLoading && !session`); pass `signingIn` to `<LoginScreen>`.
- `src/App.tsx` ~455–472 -- the init effect keeps calling `initializeApp()` once `session` is set; after the wait already ran it, the store's own guards make that call a no-op. Leave it.
- `src/stores/slices/settingsSlice.ts` `initializeApp` -- reuse as is; the wait calls `useAppStore.getState().initializeApp()` and awaits it. Its `setLoading(true)` is invisible while the login screen shows (App checks `!session` before `isLoading`).
- New `src/stores/firstScreenReady.ts` -- `firstScreenReady(state)`: a pure predicate, true when the streak read answered (`coupleStreak !== null || coupleStreakError !== null`), the own profile answered (`ownProfile !== null || ownProfileLoadFailed`) and the partner answered (`partner !== null || partnerKnown || partnerLoadError`); and `SIGN_IN_WAIT_MS = 1500` plus `waitForFirstScreen(): Promise<void>` that resolves when `initializeApp()` has settled and the predicate holds (checked at once, then through `useAppStore.subscribe`), or when the timer fires; it clears the timer and unsubscribes either way. Model the file header on `src/stores/dockDailyFlame.ts`.
- Store fields read: `dailyStreakSlice.ts` (`coupleStreak`, `coupleStreakError`), `profileSlice.ts` (`ownProfile`, `ownProfileLoadFailed`), `partnerSlice.ts` (`partner`, `partnerKnown`, `partnerLoadError` boolean). All are reset by `signedOutState()` in `authSlice.ts`, so a sign-in after a log-out starts from "not answered".
- `src/components/LoginScreen/LoginScreen.tsx` -- add optional prop `signingIn?: boolean`; treat `isLoading || signingIn` as busy everywhere `isLoading` is used for the email/password form (button label and spinner ~355–366, `disabled` on fields and both buttons). `handleSubmit`'s `finally { setIsLoading(false) }` stays: auth-js fires `SIGNED_IN` before `signInWithPassword` resolves (`node_modules/@supabase/auth-js/dist/module/GoTrueClient.js` ~966), so `signingIn` is already true when `isLoading` drops.
- Display: dock flame `dockDailyFlame` (`src/stores/dockDailyFlame.ts`, `data-flame` on `nav-daily`); Settings rows `ProfileRow` (`ProfilePage.tsx:35`, `ownProfile.displayName`) and `PartnerRow` (`PartnerPage.tsx:28`); each row's `aria-label` is `"<Label>, <value>"` (`stack/SettingsRows.tsx:106`). Header gear `nav-settings`.
- `tests/support/helpers/first-frames.ts` (662 lines) -- the per-frame `sample()` (~240–290). Add fields to `Frame`: `dockFlame` (`nav-daily`'s `data-flame` or null), `submitText` (`submit-button`'s trimmed `textContent` or null), `profileRow` / `partnerRow` (`settings-profile-row` / `settings-partner-row` `aria-label` or null). Note `spinner` is true on login frames (the button's `submit-button-spinner`).
- Test reuse: `installFirstFrames(page, { watch })`, `startFrames`, `stopRecording`, `firstCountedFrame`, `letFramesPass`; `holdReads` (`abort-reads.ts:30`); read globs `COUPLE_STREAK_READ`, `OWN_PROFILE_READ`, `PARTNER_RECORD_READ` (`tests/support/helpers/reads.ts`; partner id lookup `'**/rest/v1/users?select=partner_id*'` has no constant: add `PARTNER_ID_READ` there rather than typing it in the spec); `clearPairDays` / `seedPairDays` (`tests/support/factories/daily-question.ts`), `resolveWorkerPairIds` (`factories/events.ts:117`), `waitClearOfDailyTurns` (`helpers/events.ts:292`), the pattern in `tests/e2e/daily/daily-dock-flame.spec.ts:266-273`; `getWorkerPairEmails` (`auth/worker-pool.ts:119`), `TEST_USER_PASSWORD`; `dismissWelcomeSplash` (`helpers/welcome-splash.ts`); `test.use({ authSessionEnabled: false })` for a signed-out start; story 6's log-out flow and `signInAgain` / `expectHomeAfterSignIn` in `tests/e2e/auth/logout.spec.ts:73-123` (move a helper both specs need to `tests/support/helpers/` and import it in both). Display names: read `display_name` with `supabaseAdmin` as `daily-streak.spec.ts:168-174` does.
- Unit tests that expect the app right after a sign-in notification while the login screen shows and will now meet the wait: `tests/unit/App.callbackNotice.test.tsx:213`, `tests/unit/App.eventsSession.test.tsx:749`. Keep what each checks; only how long it waits for `app-container` may change (say so in Implementation Notes).

## Tasks & Acceptance

**Execution:**
- [x] `src/stores/firstScreenReady.ts` -- the predicate, `SIGN_IN_WAIT_MS` and `waitForFirstScreen()` as in the Code Map -- the wait's one home, unit-testable apart from App.
- [x] `src/components/LoginScreen/LoginScreen.tsx` -- `signingIn` prop as in the Code Map -- the button keeps "Signing in..." through the wait.
- [x] `src/App.tsx` -- `signingIn` state, `loginScreenUpRef`, the notification counter and the held `setSession` as in the Code Map, with one comment naming R3 and the 1.5 s owner decision -- the fix.
- [x] `tests/unit/stores/firstScreenReady.test.ts` -- predicate cases (nothing answered; each read answered alone; failure flags count; all three) and `waitForFirstScreen` (resolves once the store settles and init resolves; resolves at 1.5 s when the store never settles, with `vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })` and no user-event; unsubscribes after) -- I/O matrix rows "reads never answer", "a read fails".
- [x] `src/components/LoginScreen/__tests__/` (beside `LoginScreen.kit.test.tsx`) -- `signingIn` true shows "Signing in..." with the spinner and disables the form; false shows "Sign in".
- [x] `tests/unit/App.*.test.tsx` -- add an App test: sign-in notification while the login screen shows keeps `login-screen` with "Signing in..." until the three store fields settle, then shows `app-container`; a SIGNED_OUT during the wait leaves the login screen reading "Sign in" and the wait's end shows nothing; a notification on the auth-loading screen (boot) opens the app at once. Update the two tests named in the Code Map.
- [x] `tests/support/helpers/first-frames.ts` -- the four new `Frame` fields.
- [x] `tests/e2e/auth/sign-in-first-frame.spec.ts` (new) -- seed both answered today (`[{ daysAgo: 0, picks: 'both' }]`, cleanup deferred), `dismissWelcomeSplash`, 390x844, `installFirstFrames(page, { watch: ['login-screen', 'home-view', 'app-data-loading-screen'] })`. Hold the streak, own-profile and partner-record reads before the tap; tap; wait for the `**/auth/v1/token**` response; `letFramesPass(page, 5)`; release the holds; wait for `nav-daily` `data-flame="orange"`; stop. Tests: (1) new device (`authSessionEnabled: false`, sign in as the pair's user from `getWorkerPairEmails`): every frame from `firstCountedFrame` is either login present with `submitText` "Signing in..." or `home-view` present with `dockFlame === 'orange'`, never a loading screen; at least one "Signing in..." frame comes after the token response; `page.screenshot({ path: testInfo.outputPath('home-after-sign-in.png') })`. (2) after a log-out on the same page (default signed-in start, Log out from Settings with `**/auth/v1/logout**` stubbed 204 as story 6 does, wait for `userId === null` in the store), the same flow and checks; screenshot `home-after-sign-in-again.png`. (3) Settings' first frame: the flow of (1), plus an in-page script added before the tap that clicks `nav-settings` in the first animation frame where `home-view` is drawn; the first frame where `settings-profile-row` is present has `profileRow === 'Profile, <own name>'` and `partnerRow === 'Partner, <partner name>'`; screenshot `settings-after-sign-in.png`. (4) reads never answer: hold the three reads and release only after the checks; the first `home-view` frame comes at least 1,000 ms and at most 3,000 ms after the token response (`performance.now()` captured in-page at the response, or the frames' `t`), with no loading-screen frame; then release and expect the orange flame and both Settings values.
- [x] Run each e2e test with the App.tsx and LoginScreen changes reverted and record which line fails in Implementation Notes; open every screenshot with Read and record what it shows.

**Acceptance Criteria:**
- Given a linked couple who both answered today and nothing saved, when the person taps sign-in, then every frame from the tap is the login screen reading "Signing in..." or Home with the orange dock fire, and no other screen shows between them.
- Given the same couple after a log-out on the same page with no reload, when the person signs in again, then the previous criterion holds.
- Given either criterion above has run, when the person opens Settings, then its first frame shows the own display name and the partner's name.
- Given the streak, profile or partner read does not answer, when 1.5 s pass after the password is accepted, then the button stops saying "Signing in..." and the app opens, and the fire and names fill in when the reads answer; a failed read opens the app with what it shows today.
- Given a wrong password, when the person taps sign-in, then the error shows at once, as today.
- Given the change reverted, when each e2e test runs, then it fails; and each screenshot, opened with Read, matches criteria 1 to 3.

## Implementation Notes

- Built as planned: `src/stores/firstScreenReady.ts` (predicate, `SIGN_IN_WAIT_MS`, `waitForFirstScreen`), `LoginScreen` `signingIn` prop, and in `src/App.tsx` the `signingIn` state, `loginScreenUpRef`, a per-notification counter and the held `setSession`. A notification that is not a first sign-in from the login screen (any session notification once the store has a user, a boot, an OAuth return, sign-out) clears `signingIn` and calls `setSession` at once, as before.
- `LoginScreen`: the form's busy flag is `submitting || signingIn`; `handleSubmit` is unchanged.
- The wait needed no `PARTNER_ID_READ` constant: the partner answer is held at `PARTNER_RECORD_READ`, and the partner-id lookup stays open so the streak read can answer.
- `tests/unit/App.callbackNotice.test.tsx`: the sign-in step now also sets the three failed-read fields (`FIRST_SCREEN_ANSWERED`) before expecting `app-container`; nothing else it checks changed. `tests/unit/App.eventsSession.test.tsx:749` needed no change: it signs out and in inside one `act`, and the login screen is not up yet when the second notification arrives, so it opens at once.
- `signedInEmail` and `userSignedOutInStore` moved from `logout.spec.ts` to `tests/support/helpers/signed-in-store.ts`; both specs import them.
- `first-frames.ts` `Frame`: `dockFlame`, `submitText`, `profileRow`, `partnerRow` (`''` when the row is drawn with no value, null when absent).
- Reverted `App.tsx` and `LoginScreen.tsx`, all four `sign-in-first-frame.spec.ts` tests fail: (1) and (4) "every frame from the tap" (frames with Home and the plain fire), (2) Settings' first frame reads `Profile, ` empty (`Expected "Profile, Test Worker 0"`, received `""`), (3) the first Home frame came 56 ms after the token response (`>= 1000` fails).
- Screenshots opened with Read: `home-after-sign-in.png` and `home-after-sign-in-again.png` show Home at 390x844 with the orange Daily flame in the dock; `settings-after-sign-in.png` shows Settings with Profile "Test Worker 1" and Partner "Test Worker 1 Partner".
- `logout.spec.ts` "the server ending the session elsewhere" is flaky at baseline too ("Network errors detected", 1 of 4 runs with the source reverted); not caused by this change.

## Plan Change Log

## Review Triage Log

### 2026-12-02 — Review pass
- verdicts: 3 findings — high 0, medium 1, low 2, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` `waitForFirstScreen()` started before `setAuthUser`, so `initializeApp` read `userId` null (settingsSlice.ts:86), skipped the saved reads and opened Home before the daily message loaded on a new device — confirmed in code; the wait now starts right after `setAuthUser` (the hold flag is still computed before it), and a new `App.signInWait.test.tsx` case asserts `initializeApp` sees the signed-in id (red with the old order, green with the fix).
  - `[low]` `[patch]` `FIRST_SCREEN_ANSWERED` defined identically in `App.signInWait.test.tsx` and `App.callbackNotice.test.tsx`, against AGENTS.md's shared-helper rule — moved to `tests/unit/stores/firstScreenFixture.ts`, imported by both.
  - `[low]` `[patch]` `CAP_MS = 1500` in `sign-in-first-frame.spec.ts` copied `SIGN_IN_WAIT_MS`, so a changed cap would leave test 4 checking the old one — test 4 now reads `SIGN_IN_WAIT_MS` in the page by dynamic import of `/src/stores/firstScreenReady.ts`.

## Design Notes

The wait watches the store instead of starting reads: the `[authUserId, authSessionVersion]` effect already runs every refresher the moment `setAuthUser` lands, and the streak's trailing-read rule would turn a second call into a second request. The predicate needs each slice's "answered" signal; failure flags count, so a dead read costs nothing beyond the cap.

`initializeApp` is called inside the wait so a new device never shows "Loading your data...". Its guards stay: after a log-out it has already run on this page, and the device reads it would repeat (`showSaved*`) find nothing, because the log-out deleted the outgoing account's copies and every refresher runs again for the new identity. The Notes' "skips the start-up reads" is therefore met by the refreshers plus the wait.

```ts
if (loginScreenUpRef.current && wasSignedOut) {
  const mine = ++notificationSeq;
  setSigningIn(true);
  void waitForFirstScreen().then(() => {
    if (!isMounted || notificationSeq !== mine) return;
    setSigningIn(false);
    setSession(newSession);
  });
}
```

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: all pass
- `npx playwright test tests/e2e/auth/sign-in-first-frame.spec.ts tests/e2e/auth/logout.spec.ts tests/e2e/auth/login.spec.ts tests/e2e/auth/bootstrap-notification-order.spec.ts tests/e2e/daily/daily-dock-flame.spec.ts` (local Supabase running) -- expected: all pass
- Revert `src/App.tsx` and `LoginScreen.tsx`, run `npx playwright test tests/e2e/auth/sign-in-first-frame.spec.ts` -- expected: every test fails; restore.

**Manual checks (if no CLI):**
- Open `home-after-sign-in.png`, `home-after-sign-in-again.png` and `settings-after-sign-in.png` from `test-results/` with Read: Home with the orange Daily flame in the dock; Settings with the own name on the Profile row and the partner's name on the Partner row.

## Auto Run Result

Status: built

- **Change:** a sign-in from the login screen (store has no user) now sets the store user at once, which starts every saved-copy refresh as before, but keeps the login screen up with its button reading "Signing in..." until `initializeApp` has settled and the streak, own-profile and partner reads have each answered or failed, or 1.5 s after the session arrived; then the app opens. So the first screen shows the right dock fire and Settings both names, and no "Loading your data..." screen flashes on a new device. Boots, OAuth returns, sign-outs and a wrong password behave as before.
- **Files:**
  - `src/stores/firstScreenReady.ts` — new: the "answered" predicate, `SIGN_IN_WAIT_MS` (1500) and `waitForFirstScreen()`, which watches the store and sends no read.
  - `src/App.tsx` — `signingIn` state, `loginScreenUpRef`, a notification counter, and the held `setSession` in the auth listener.
  - `src/components/LoginScreen/LoginScreen.tsx` — `signingIn` prop keeps "Signing in..." and the form disabled.
  - `tests/e2e/auth/sign-in-first-frame.spec.ts` — new, four first-frame tests (new device, after a log-out, Settings' first frame, reads that never answer) with three screenshots.
  - `tests/support/helpers/first-frames.ts` — `Frame` gains `dockFlame`, `submitText`, `profileRow`, `partnerRow`.
  - `tests/support/helpers/signed-in-store.ts` — `signedInEmail` / `userSignedOutInStore` moved out of `logout.spec.ts`; both specs import them.
  - `tests/unit/stores/firstScreenReady.test.ts`, `tests/unit/stores/firstScreenFixture.ts`, `tests/unit/App.signInWait.test.tsx`, `src/components/LoginScreen/__tests__/LoginScreen.signingIn.test.tsx` — new unit tests and the shared fixture.
  - `tests/unit/App.callbackNotice.test.tsx` — the sign-in step settles the three reads before expecting the app; what it checks is unchanged.
- **Review:** quick lens, 3 findings, all patched: 1 medium (the wait started before the store had the user, so `initializeApp` ran for no one), 2 low (a duplicated test constant; a hard-coded cap in the e2e spec). Nothing rejected. Deferred: 1 pre-existing flake in `logout.spec.ts`, found during the build, not by review.
- **Follow-up review recommended:** false (patched: high 0, medium 1, low 2).
- **Verification:** `npm run typecheck` exit 0; `npm run lint` exit 0; `npm run test:unit` 325 files / 6247 tests passed; `npx playwright test tests/e2e/auth/sign-in-first-frame.spec.ts tests/e2e/auth/logout.spec.ts tests/e2e/auth/login.spec.ts tests/e2e/auth/bootstrap-notification-order.spec.ts tests/e2e/daily/daily-dock-flame.spec.ts` 28 passed after the patches. With `App.tsx` and `LoginScreen.tsx` reverted to the baseline, all 4 new e2e tests failed. Screenshots opened with Read: `home-after-sign-in.png` and `home-after-sign-in-again.png` show Home at 390x844 with the orange Daily flame in the dock; `settings-after-sign-in.png` shows Settings with the Profile name and the Partner name filled in.
- **Deviation:** the plan's optional `PARTNER_ID_READ` constant was not added; the spec holds the partner at the partner-record read and needs no partner-id glob.
- **Residual risks:** the `logout.spec.ts` "session ended elsewhere" flake, filed in `deferred`. AGENTS.md still calls the sign-in wait a "Loading..." wait; the screen now keeps "Signing in..." (owner decision), and AGENTS.md is outside this ticket.
