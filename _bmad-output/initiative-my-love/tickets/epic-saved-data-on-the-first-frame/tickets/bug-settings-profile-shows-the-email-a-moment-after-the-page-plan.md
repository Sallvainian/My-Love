---
title: 'Settings › Profile shows the email on its first frame'
type: bugfix
ticket: '8'
created: '2026-12-01'
status: done
baseline_revision: '510e7cc9e55779a6824dc0ebc0c09a9ef7560bc1'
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
deferred:
  - summary: >-
      Four first-frame checks still copy the first-counted-frame block that story 15.8 moved into firstCountedFrame in first-frames.ts.
    evidence: |-
      The same eight lines (reload: first frame with the dock; otherwise the first frame after actionAt, with the two premise checks) are copied in tests/e2e/home/events-empty-first-frame.spec.ts expectLineAtOnce, tests/e2e/navigation/views-first-frame.spec.ts expectOpenedAtOnce, tests/e2e/partner/partner-past-questions-first-frame.spec.ts expectSavedDaysAtOnce and tests/support/helpers/first-frames.ts expectNotesShownAtOnce. AGENTS.md's shared-helper rule asks for one copy; a change to what counts as the first frame would have to be made five times and the copies would diverge. Pre-existing: story 15.8 only stopped adding a fifth copy.
    location: >-
      tests/support/helpers/first-frames.ts
    severity: low
---

<intent-contract>

## Intent

**Problem:** Settings › Profile reads the account's email with `authService.getSession()` in an effect after its first draw (`useSessionEmail`, `src/components/Settings/ProfilePage.tsx:50-65`), so the header draws without the email and gains it a moment later; when the session read is slow (an expired access token whose refresh hangs makes `getSession` wait `STORED_SESSION_WAIT_MS`, 1.5 s) the gap is long.

**Approach:** Read the email from the store's `userEmail` (`authSlice`), which `App.tsx` sets from the same session through `setAuthUser` before any view renders and follows on `USER_UPDATED`; delete `useSessionEmail` and the `authService` import. Prove it with a Playwright first-frame spec on every way in, and update the unit tests.

## Boundaries & Constraints

**Always:** The header shows exactly what it shows today once settled: the email line (`settings-email`) when the account has an email and none when it has none; the avatar letter from the display name, else the email. Every way in records frames with `tests/support/helpers/first-frames.ts` (`installFirstFrames` with `watch`, `startFrames`, `startFramesOnNextLoad`, `letFramesPass`, `stopRecording`) and saves a screenshot with `page.screenshot({ path: testInfo.outputPath('first-frame-<way>.png') })`. Import `{ test, expect }` from `tests/support/merged-fixtures.ts`. No fixed `setTimeout` waits; file under 1,000 lines.

**Never:** Change the Name or Birthday rows, their pages, the top page's Profile row, the start-up screen or the sign-in wait. Add a new store field, cache or localStorage key. Let a held token refresh through to the server (it would rotate the worker's shared refresh token): abort it at the end instead. Change the page clock.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Tap, online, slow session read | Settings open; stored session's `expires_at` set 120 s in the past; `**/auth/v1/token?grant_type=refresh_token*` held | Every frame after the tap with `settings-profile-header` drawn also has `settings-email` drawn | Held refresh aborted at the end |
| Tap, offline | Settings open; `goOffline(page, true)` | Same | No error expected |
| Reload on `/settings/profile`, online | Profile visited once | From the first frame with the dock, every frame with the header has the email | No error expected |
| Reload on `/settings/profile`, offline | `navigator.onLine` false through `addInitScript` before the reload | Same | No error expected |
| No email on the account (unit) | store `userEmail` null | No `settings-email` line; avatar letter from the name | No error expected |
| First render (unit) | store `userEmail` set, `authService.getSession` never resolves | `settings-email` holds the email on the first render | No error expected |

</intent-contract>

## Code Map

- `src/components/Settings/ProfilePage.tsx:50-70` -- `useSessionEmail` and its use in `ProfilePage`; replace with `useAppStore((s) => s.userEmail)`. Update the file docblock if it mentions the session read.
- `src/stores/slices/authSlice.ts:309,495-516` -- `userEmail`, set by `setAuthUser(userId, email)`; read only, do not change.
- `src/App.tsx:302,405` -- `setAuthUser(session.user.id, session.user.email)` on boot and on every auth notification; read only.
- `src/components/Settings/__tests__/Settings.profile.test.tsx` -- header tests (lines ~334-388) take the email from `backend.getSession`; `beforeEach`/`afterEach` (~158-195) set store state.
- `tests/e2e/home/events-empty-first-frame.spec.ts` -- sibling first-frame spec (ticket 15.7): frame checks from the action, screenshots, offline reload via `navigator.onLine` init script.
- `tests/e2e/partner/realtime-recovery-after-renewal.spec.ts:64-140` -- the refresh route glob and the expired-`expires_at` pattern (`EXPIRED_BY_SECONDS = 120`, storage key `sb-<host>-auth-token`).
- `tests/support/helpers/offline.ts` (`goOffline`), `navigation.ts` (`navigateTo`), `welcome-splash.ts` (`dismissWelcomeSplash`), `auth/worker-pool.ts` (`getWorkerPairEmails`, for the account's email).

## Tasks & Acceptance

**Execution:**
- [x] `src/components/Settings/ProfilePage.tsx` -- read the email from `userEmail` in the store; remove `useSessionEmail`, `useEffect`/`useState` and `authService` imports if now unused -- the app already holds the email before Profile can render.
- [x] `src/components/Settings/__tests__/Settings.profile.test.tsx` -- set `userEmail: EMAIL` in `beforeEach` and reset it in `afterEach`; the "no email" case sets `userEmail: null` instead of a session without an email; drop `backend.getSession` if nothing else uses it; add a case that renders Profile (reload path `/settings/profile` or the tap) with `authService.getSession` never resolving and asserts `settings-email` with `getByTestId` (not `findBy`) right after it appears -- keep every old assertion's checks.
- [x] `tests/e2e/settings/profile-email-first-frame.spec.ts` -- new spec, one `[P0]` test per matrix way (four), `trace: 'off'`: record frames, wait for `settings-email` to have the worker user's email, take the screenshot, `letFramesPass(page, 60)`, then assert no frame from the action on draws the header without the email, and that at least one frame drew the header (premise).

**Acceptance Criteria:**
- Given a signed-in account, when Profile is opened by a tap or a reload, online or offline, then every recorded frame with Profile's header shows the email, and the email text equals the account's email.
- Given `ProfilePage.tsx` reverted to the baseline, when the spec runs, then the tap-online (slow session read) and both reload ways fail; the unit first-render case fails too.

## Implementation Notes

- Investigation probe (step 2, baseline `510e7cc9`, removed before planning ended): with no slowdown, recorded frames with the header but no email were 1 on each reload (online and offline) and 0 on a tap (online and offline), over 3 to 4 runs each. A tap flushes the effect at once and the session answers before the next frame; offline, `getSession` answers from `readStoredSession()` with no wait (`src/api/auth/sessionService.ts:37-44`), so the tap-offline way cannot fail on the current code in a browser and is kept as a guard; its red is the unit first-render case. Online, a slow session read is real: with an expired token and the refresh unanswered `getSession` waits 1.5 s, so the tap-online way holds the refresh.
- Supabase auth-js here is lockless (`GoTrueClient.js:2412-2425`); there is no `navigator.locks` to hold.
- Revert check (`ProfilePage.tsx` at baseline `510e7cc9`, restored after): the spec failed tap-online (slow session read) 3 of 3 runs, reload-online 1 of 3 and reload-offline 1 of 3 (6 of 16 over eight more reload runs, the frame between Profile's draw and the session answer being a race), tap-offline passed as the guard; the three unit cases (no email line from the store, first render with `getSession` unanswered, first render on a reload) failed. With the fix: spec 12 of 12 over three repeats, unit suite and typecheck and lint clean. The tap-online way asserts no refresh count: with the fix nothing reads the session on the tap, so no refresh goes out.
- Follow-up: the reload-online way is renamed "reload, online, slow session read" and holds the refresh of an expired stored session before the reload, as tap-online does (one local function, `holdSessionRead`, for both; start-up's own 1.5 s wait is not under test). Revert check against `510e7cc9`'s `ProfilePage.tsx`, three runs per way: tap-online slow 3 of 3 failed, reload-online slow 3 of 3 failed, tap-offline 0 of 3 failed (guard), reload-offline 1 of 3 failed (nothing can be held offline; its reliable red is the unit reload first-render case). With the fix: 12 of 12 passed.
- Back way: a fifth `[P0]` way, "back from Name, online, slow session read", opens Profile, opens the Name page, holds the refresh of an expired stored session, starts the recording and presses the bar's Back (Profile remounts under `SettingsStack`'s `key={path}`). Against `510e7cc9`'s `ProfilePage.tsx` it failed 3 of 3 runs; with the fix it passed 3 of 3 (15 of 15 for the whole spec). `REFRESH_ROUTE`, `EXPIRED_BY_SECONDS` and `pastExpiry()` moved to `tests/support/helpers/stored-session.ts`, imported by this spec and `realtime-recovery-after-renewal.spec.ts`.

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npx vitest run src/components/Settings/__tests__/Settings.profile.test.tsx` -- expected: all pass
- `npm run test:unit` -- expected: all pass
- `npx playwright test tests/e2e/settings/profile-email-first-frame.spec.ts --project=chromium --repeat-each=3` -- expected: all pass
- With `git stash`-free revert of `ProfilePage.tsx` only (`git show <baseline>:src/components/Settings/ProfilePage.tsx > src/components/Settings/ProfilePage.tsx`, then restore): the same spec fails on tap-online and both reloads, and the unit first-render case fails -- record the result in Implementation Notes.
- `npx playwright test tests/e2e/settings/settings-stack.spec.ts tests/e2e/settings/settings-touch-floor.spec.ts --project=chromium` -- expected: all pass

## Review Triage Log

### 2026-12-01 — Review pass
- verdicts: 5 findings — high 0, medium 2, low 2, false 1, maybe-false 0 (four from the quick lens, one from the build's own check of the screenshots against the ticket's criterion 2)
- findings:
  - `[medium]` `[patch]` Back onto Profile untested, though `SettingsStack.tsx:242` remounts each page under `key={path}` and AGENTS.md's first-frame rule names Back — added the fifth way "back from Name, online, slow session read"; it failed 3 of 3 on the baseline `ProfilePage.tsx` ("the header is drawn without the email", frames 23 to 27, seen by the orchestrator too) and passes on the fix.
  - `[low]` `[patch]` `REFRESH_ROUTE`, `EXPIRED_BY_SECONDS` and the past-expiry computation copied from `realtime-recovery-after-renewal.spec.ts`, against AGENTS.md's shared-helper rule — moved to `tests/support/helpers/stored-session.ts`, imported by both specs; the realtime spec passed after the move.
  - `[low]` `[reject]` The per-frame check sees the email line's presence, not its text — no code path draws another address there (the store's `userEmail` comes only from `setAuthUser` with the session's email), the settled text is checked against the account's address, and the check already fails without the fix; matching text per frame needs a change to the shared recorder in `first-frames.ts`, more than a direct correction.
  - `[false]` `[reject]` The fixture reads the slot through `getWorkerPairEmails()` (`TEST_PARALLEL_INDEX`) rather than `workerInfo.parallelIndex` — the rule forbids two different keys picking different pairs; here only the email is read, from the same parallel index `fixtures/auth.ts` signs in with, so auth and this read name the same account (the screenshots show each worker's own address).
  - `[medium]` `[patch]` The tap and Back screenshots were taken mid-slide: in tap-offline Profile was still off-screen (`settings-email` at x≈1269 of 1280), so the shot could not be checked against criterion 1 — the screenshot now waits for `toBeInViewport({ ratio: 1 })` on the header; all five shots re-opened and each shows the header with the account's email.
- Rule checks: the diff adds no `eslint-disable`. Rewritten tests: the unit "renders no email line when the session has none" now sets the store's `userEmail` to null, because the page no longer reads the session (no session branch is left to drive); the `findByTestId` to `getByTestId` swaps are stricter; the realtime spec only swaps three local definitions for imports.

### 2026-12-01 — Review pass (follow-up)
- verdicts: 4 findings — high 0, medium 0, low 4, false 0, maybe-false 0
- findings:
  - `[low]` `[reject]` The reload-offline way fails only 1 run in 3 on the baseline `ProfilePage.tsx`, against the rule that a new test fails with its fix reverted — real, but offline `getSession` answers from the stored session at once (`src/api/auth/sessionService.ts:37-43`), so no browser state holds the old session read; faking a slow `localStorage` would mock something the browser never does. The same code is reliably red in the unit case "shows the email on the first render of a reload at /settings/profile", which fails on the baseline.
  - `[low]` `[reject]` The tap-offline way never fails on the baseline — same cause: offline, the old effect's session read settles in microtasks before the next paint, so on screen the old code already showed the email on a tap offline and no state separates fix from no-op; kept as a guard, and its code is red in the unit first-render tap case. No fix short of a fake the browser cannot produce.
  - `[low]` `[patch]` The new unit reload case copies `renderAt` from `src/components/Settings/__tests__/settingsPageKit.tsx:18-30` (replaceState, store path, render) — now calls `renderAt('profile')`; the two older copies in the file (Name, Birthday reloads) predate this change and are left.
  - `[low]` `[patch]` `expectEmailAtOnce` adds a fifth copy of the first-counted-frame block (`events-empty-first-frame.spec.ts:119-128` and three more) — moved into `firstCountedFrame(recording, reload)` in `tests/support/helpers/first-frames.ts`, used by the new spec; the four older copies are pre-existing and deferred.
- Rule checks: the patches add no `eslint-disable` and rewrite no assertion (the moved block keeps both premise checks with the same messages).

## Auto Run Result

Status: built

- **Change:** Settings › Profile reads the account's email from the store's `userEmail`, which `App.tsx` sets from the session before any view renders, in place of a session read after the first draw; the header has the email on every frame on a tap, a reload and Back, online and offline.
- **Files:**
  - `src/components/Settings/ProfilePage.tsx` -- email from `useAppStore((s) => s.userEmail)`; `useSessionEmail` removed.
  - `src/components/Settings/__tests__/Settings.profile.test.tsx` -- store carries `userEmail`; no-email case from the store; two first-render cases with the session read unanswered (tap, reload via `renderAt`).
  - `tests/e2e/settings/profile-email-first-frame.spec.ts` -- new: five first-frame ways with screenshots.
  - `tests/support/helpers/first-frames.ts` -- new `firstCountedFrame(recording, reload)`, used by the new spec.
  - `tests/support/helpers/stored-session.ts` -- new: refresh route glob and past expiry, shared.
  - `tests/e2e/partner/realtime-recovery-after-renewal.spec.ts` -- imports the shared constants.
- **Review (first pass):** 3 patches (2 medium, 1 low), 0 deferred, 2 rejected (one low: per-frame text needs a recorder change and no code path shows another address; one false: the fixture reads the same parallel slot auth uses).
- **Review (follow-up pass, quick lens):** 4 findings, all low. Patched 2 (unit reload case uses `renderAt`; first-counted-frame block moved to `firstCountedFrame`). Deferred 1 (the four pre-existing copies of that block). Rejected 2: reload-offline red only 1 in 3 and tap-offline never red on the baseline, because offline `getSession` answers at once and nothing in a browser can hold it; the unit first-render cases are their reliable red.
- **Follow-up review:** `false` -- this follow-up pass patched no `high` (patched: 2 low).
- **Verification (follow-up pass):** `npm run typecheck` exit 0; `npm run lint` exit 0; `Settings.profile.test.tsx` 42 passed; `npm run test:unit` 321 files, 6216 tests passed; `profile-email-first-frame.spec.ts` 15 of 15 over `--repeat-each=3`, then 5 of 5 on a single run; `settings-stack.spec.ts` and `settings-touch-floor.spec.ts` 11 passed. All five screenshots of the last run opened: each shows Profile's header with the worker account's email (the tap-online and Back shots are a few pixels into the slide, header wholly on screen). First pass's revert check stands (tap-online, reload-online and Back fail 3 of 3 against baseline `ProfilePage.tsx`; the three unit cases fail).
- **Residual risks:** the two offline Playwright ways cannot be made reliably red on the baseline (see the rejected rows); the unit first-render cases carry that. The four older first-counted-frame copies are filed in `deferred`.
