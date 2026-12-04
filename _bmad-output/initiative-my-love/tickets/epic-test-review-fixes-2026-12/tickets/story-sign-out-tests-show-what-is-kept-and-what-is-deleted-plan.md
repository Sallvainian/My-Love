---
title: 'Sign-out tests show what is kept and what is deleted'
type: chore
ticket: '14'
created: '2026-12-03'
status: done
baseline_revision: 'a481a49915ea7a6f1bc76b2e4f491486080cada2'
route: 'full'
route_source: 'auto'
risk: 'low'
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: ['_bmad-output/test-artifacts/trace/traceability-matrix-system.md']
warnings: ['oversized']
deferred: []
---

<intent-contract>

## Intent

**Traces:** E17-REQ-19, E17-REQ-31, E17-REQ-32, INV-1, INV-2, INV-5, INV-6, INV-7

**Problem:** The whole-app trace lists 8 "Missing" lines for sign-out and account change (AUTH-11: 1, AUTH-13: 1, AUTH-16: 2, AUTH-17: 1, HOME-07: 1, NOTES-23: 2). What sign-out keeps and deletes is proven mostly as store values: no test runs the real sign-out with an unsent note waiting, draws Home after an account change, or logs out in a browser with no server or with saved data on the device.

**Approach:** Add one unit test file on the real store (unsent note kept and sent once later; the welcome screen's saved time kept), one component test file that draws Home's message card across an account change and across a sign-out and next sign-in, and three browser tests in `tests/e2e/auth/logout.spec.ts` (saved data stays with an expired sign-in; "Log out" offline and with the request aborted; saved thread, photo list and picture gone after a log out). Prove each test red with its behaviour broken.

## Boundaries & Constraints

**Always:**
- INV-1: change only test files, test support files and this plan. App files are edited only for a proof's temporary break and are byte-identical to the baseline when the work ends (`git diff --stat a481a499 -- src` prints nothing).
- INV-2: a needed change outside test files is recorded in this plan's `deferred` list, never made.
- INV-5: no existing assertion or test setup is rewritten or removed; the work only adds.
- INV-6: no changed test file passes 1,000 lines or waits on a fixed `setTimeout` pause. `tests/unit/stores/signOutClearsAccountState.test.ts` (1,173 lines) is not touched.
- INV-7: every added test fails while the behaviour it names is broken; the red run and the green run after restoring are both recorded in Implementation Notes, one pair per Missing line.
- E17-REQ-31: before writing each test, search for an existing test that already covers the line; when one does, record it in Implementation Notes and add none.
- E17-REQ-32: when the app differs from a trace line, add no test for it, add the line to `deferred` in the step 04 shape and leave it open.
- A unit or component test that runs sign-out or an account change waits for sign-out's deletes and the message pool reload to finish before it ends.
- An absence check (a text not shown, a row gone, no "Failed to log out") runs only after a positive signal that the action finished.
- A console spy is asserted with `toHaveBeenCalledWith` and the logged message, never a bare `toHaveBeenCalled()`.
- Browser tests import `{ test, expect }` from `tests/support/merged-fixtures.ts`, read globs from `tests/support/helpers/reads.ts`, and attach routes and counters before the action they watch.

**Never:**
- Link or unlink partners, reset a password, or null a shared row in a browser spec.
- Let a real sign-in renewal or a real log-out request reach the local server: the worker's stored sign-in is shared by every test of the run. The renewal is aborted and the log-out request is aborted, offline or answered 204 by the test.
- Export or move helpers out of `signOutClearsAccountState.test.ts` (it would change a file over the INV-6 limit); file-length findings stay with DW-599 and DW-603.
- `prettier --write`; match the surrounding style by hand at 100 columns.
- A test for a "theme" setting: the app has none (see Design Notes).
- The iPhone sign-out lines (AUTH-15, SHELL-25) belong to story 17.23; Home's other gaps to 17.17; Love Notes' to 17.19.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E17-REQ-19 AUTH-11 | Saved data stays | Signed in, a saved Love Notes thread on the device, stored sign-in expired, renewal aborted, page reloaded | The saved note's text shows in Love Notes; no sign-in screen; same account | The aborted renewal is seen at least once before the checks |
| E17-REQ-19 AUTH-13 | Log out with no server | On Settings, (a) device offline, (b) log-out request aborted; "Log out" tapped | Sign-in screen shows each time; no "Failed to log out. Please try again."; store signed out; a reload (online again) still shows the sign-in screen | No error expected |
| E17-REQ-19 AUTH-16 a, NOTES-23 a | Unsent note kept, sent later | Real store signed in as A, one note in `note-queue`, a saved thread copy; `clearAuth()` and its deletes finished; then A signs in again and the queue drains | Note still queued for A after sign-out (and the thread copy is gone, the positive signal); after the drain the server holds the note once, one upsert, queue empty | No error expected |
| E17-REQ-19 AUTH-16 b | Device setting kept | `lastWelcomeView` saved in localStorage; `clearAuth()` and its deletes finished | `lastWelcomeView` unchanged | No error expected |
| E17-REQ-19 AUTH-17 | Home after an account change | Home's message card drawn showing account A's custom message; account B signs in over it | A's custom text is not on screen at once and after the pool reload; a bundled message shows | No error expected |
| E17-REQ-19 HOME-07 | Home after sign-out and next sign-in | Same card showing A's custom message; `clearAuth()`, then B signs in | A's custom text is not on screen after sign-out, at B's sign-in, and after the pool reload | No error expected |
| E17-REQ-19 NOTES-23 b | Saved thread and pictures gone | Signed in; saved `love-notes` copy, `photos` copy and one `image-cache` row seeded for the account and read back; "Log out" tapped (request answered 204) | Sign-in screen shows; all three are gone from the device database | No error expected |
| INV-7 | Red on break | Each behaviour above broken once in app code | The matching test fails; passes again when restored | Break reverted in the same step |

</intent-contract>

## Code Map

- `src/stores/slices/authSlice.ts:75-91` -- `deleteAccountData`: the fire-and-forget deletes (copies, images, synced moods, reminders, pushed streak). Queues are deliberately left. Break site for AUTH-16 a/b and NOTES-23 a/b.
- `src/stores/slices/authSlice.ts:386-490` -- `discardAccountState`: strips custom rows from `messages`, nulls a custom `currentMessage` (line 449-450), resets `customMessages`. Break site for AUTH-17 and HOME-07.
- `src/stores/slices/authSlice.ts:355-374, 521-564` -- `reloadRotationPool` (skipped while `messages` is empty), `setAuthUser` (switch branch and fresh sign-in branch), `clearAuth`.
- `src/services/noteQueue.ts` -- `enqueueNote`, `listQueuedNotes`; `src/stores/slices/notesSlice.ts:2425` -- `drainQueuedNotes`.
- `src/App.tsx:99, 180, 913` -- `lastWelcomeView`, the welcome screen's last-shown time, in localStorage; test constant `WELCOME_SPLASH_KEY` in `tests/support/helpers/welcome-splash.ts:15`.
- `src/components/DailyMessage/DailyMessage.tsx:302-304` -- Home's message card draws `currentMessage.text` in `data-testid="message-text"`.
- `src/api/auth/actionService.ts:101-175` -- `signOut`: the unreachable-server branch (lines 134-153) signs out on the device. `src/components/Settings/Settings.tsx:322` -- "Failed to log out. Please try again.". Break site for AUTH-13.
- `tests/unit/stores/notesSliceQueueFixture.ts` -- reuse: `server`, `fakeFrom`, `queued`, `queuedIds`, `A`, `PARTNER`, `sendEphemeralBroadcast`, `setOnline`, `stubOnline`, `clearStores`. `tests/unit/stores/notesSlice.offlineQueue.test.ts:50-90` shows the `vi.mock`s it needs (`supabaseClient` with `fakeFrom` and `lookupPartnerId`, `ephemeralBroadcast`, `loveNoteImageService`).
- `tests/unit/stores/signOutClearsAccountState.test.ts:22-38, 358-388, 802-929` -- read only: the mock shape the composed store needs, the pending-reload wait, and the device seed and clear. Its helpers are local and not exported.
- `tests/unit/components/DailyMessage.favoriteError.test.tsx:10-57` -- reuse the pattern: `supabaseClient` and `motion/react` mocks, real `useAppStore`, `render(<DailyMessage />)`.
- `tests/e2e/auth/logout.spec.ts` (501 lines) -- add the three browser tests here; lines 227-252 already put the stored sign-in into the cannot-be-renewed state (`REFRESH_ROUTE` aborted, `expireStoredAccessToken`); lines 436-500 show a seed, log out, read-the-device test.
- `tests/support/helpers/local-copy.ts` (`writeSavedCopy`, `savedLocalCopy`), `indexed-db.ts` (`readStore`), `offline.ts` (`goOffline`, `startUpCodeLoaded`), `signed-in-store.ts` (`userSignedOutInStore`), `failed-requests.ts` (`watchFailedRequests`), `navigation.ts` (`navigateTo`), `reads.ts` (`LOVE_NOTES_READ`, `PHOTOS_LIST_READ`).
- Device database: `local-copies` keyed `[userId, kind]` (kinds `love-notes`, `photos`), `image-cache` keyed `[userId, path]` with `{ userId, path, blob, savedAt }`, `note-queue` keyed `id`.

## Tasks & Acceptance

**Execution:**
- [x] `tests/unit/stores/signOutKeepsUnsentAndDevice.test.ts` -- new file, real `useAppStore` on fake-indexeddb. Test 1: A signed in, one queued note and a saved thread copy; `clearAuth()`; wait until the thread copy is gone; assert the note is still queued; `setAuthUser(A)`, online, `drainQueuedNotes()`; assert one server row with the note's text and key, one upsert, queue empty. Test 2: `lastWelcomeView` set; `clearAuth()`; wait for the deletes; assert unchanged. Wait for pending reloads and deletes in `afterEach` -- AUTH-16 a and b, NOTES-23 a and "sent later".
- [x] `tests/unit/components/DailyMessage.accountChange.test.tsx` -- new file. Draw `<DailyMessage />` on the real store with a bundled row and A's custom row in `messages` and A's custom row as `currentMessage`; premise: A's text shows. Test 1: `setAuthUser(B)`; assert A's text absent at once (store's `userId` is B) and after the reload settles. Test 2: `clearAuth()`, then `setAuthUser(B)`; same checks at each step -- AUTH-17, HOME-07.
- [x] `tests/e2e/auth/logout.spec.ts` -- add "saved data stays while the sign-in cannot be renewed": after the start-up notes read answers, write a `love-notes` copy holding one note with a unique text, abort `REFRESH_ROUTE`, expire the stored token, reload, open Love Notes, assert the text shows, no sign-in screen, same `userId` -- AUTH-11.
- [x] `tests/e2e/auth/logout.spec.ts` -- add "Log out with no server", two cases: offline (`goOffline`), and the log-out request aborted (`route.abort('internetdisconnected')` on `**/auth/v1/logout**`, with a counter read after the tap); assert sign-in screen, no "Failed to log out" text, store signed out, and a reload still on the sign-in screen -- AUTH-13.
- [x] `tests/e2e/auth/logout.spec.ts` -- add "log out deletes the saved thread, photo list and a saved picture": seed the two copies and one `image-cache` row after the start-up reads answer, read all three back, log out with the request answered 204, then read all three as gone -- NOTES-23 b.
- [x] Proofs -- for each of the 8 lines, break the app once at the site the Code Map names, run the test red, restore, run green; record both runs (command, failing assertion, result) in Implementation Notes; confirm `git diff --stat a481a499 -- src` is empty.
- [x] This plan -- list the 8 Missing lines with test, red run and green run in Implementation Notes; record any line found covered (E17-REQ-31) or differing (E17-REQ-32, also in `deferred`).

**Acceptance Criteria:**
- E17-REQ-19, INV-7: WHEN the app is made to empty Love Notes or show the sign-in screen while its sign-in cannot be renewed, the AUTH-11 test shall fail.
- E17-REQ-19, INV-7: WHEN log out is made to fail while the server cannot be reached, each AUTH-13 case shall fail.
- E17-REQ-19, INV-7: WHEN sign-out's deletes are made to empty the note queue, the unsent-note test shall fail; WHEN they are made to remove `lastWelcomeView`, the device-setting test shall fail, each on its own break.
- E17-REQ-19, INV-7: WHEN the first account's custom message is left in the store on an account change, the AUTH-17 test shall fail; WHEN it is left on sign-out, the HOME-07 test shall fail.
- E17-REQ-19, INV-7: WHEN the saved thread, photo list and pictures are left on the device at log out, the NOTES-23 browser test shall fail.
- INV-1: WHEN the work ends, the diff against `a481a499` shall touch only files under `tests/` and this plan.
- INV-6: WHEN the work ends, `wc -l` of each changed test file shall be 1,000 or less, and no added test shall wait on a fixed pause.
- E17-REQ-31, E17-REQ-32: The plan shall list all 8 Missing lines, each with its test and red and green runs, an existing test, or a `deferred` entry.

## Implementation Notes

Read at `a481a499`: the Code Map's files are as it says. No app file is changed: `git diff --stat a481a499 -- src supabase scripts` prints nothing.

**Existing coverage searched first (E17-REQ-31).** None of the 8 lines had a test, so none was skipped:
- AUTH-11: three specs cut the renewal off (`REFRESH_ROUTE`): `logout.spec.ts:227` checks nobody is signed out, `settings/profile-email-first-frame.spec.ts` holds the renewal to check the email's first frame, and `partner/realtime-recovery-after-renewal.spec.ts` checks live updates come back. None puts a saved copy on a screen and checks it after the renewal has failed.
- AUTH-13: the four specs that route `**/auth/v1/logout**` (`logout`, `sign-in-first-frame`, `streak-pushed`, `notification-bell`) answer it 204, and `logout-everywhere.spec.ts` goes offline only for "Log out of all devices", which refuses. Nothing taps "Log out" with the server out of reach.
- AUTH-16 a, NOTES-23 a: `notesSlice.sessionGuard.test.ts` runs `clearAuth()` but with an empty queue; `notesSlice.queueStaleSession.test.ts:132` changes the account by setting a notes-only store.
- AUTH-16 b: `lastWelcomeView` appears in unit tests only as App set-up, never across `clearAuth()`.
- AUTH-17, HOME-07: the only unit or component test file that names `DailyMessage` and calls `setAuthUser` or `clearAuth` is `App.eventsSession.test.tsx`, which replaces `DailyMessage` with nothing.
- NOTES-23 b: four other specs read the saved pictures (`love-notes-saved-pictures`, `love-notes-offline-copy`, `photos-offline`, `photos-saved-tiles`); none of them logs out.

**No line differs from the app (E17-REQ-32).** `deferred` stays empty.

**Files.**
- `tests/unit/stores/signOutKeepsUnsentAndDevice.test.ts` (new, 197 lines, 2 tests): the composed store on fake-indexeddb, Supabase faked by `notesSliceQueueFixture.ts`. Sign-out's deletes are waited for with `accountDeletesSettled` from `accountDataFixtures.ts` (the shared helper eight store test files already use), over call-through spies; each test then reads the saved thread as gone before it reads what must be left.
- `tests/unit/components/DailyMessage.accountChange.test.tsx` (new, 261 lines, 2 tests): the real `<DailyMessage />` on the composed store. The bundled row is in the device's `messages` store and A's custom message in A's saved `message-data` copy, so the pool reload reads a real device. `aCustomMessage()` and `aCopy()` come from `loaderIdentityGuardsFixture.ts`.
- `tests/e2e/auth/logout.spec.ts` (501 to 799 lines, 10 to 14 tests): 4 tests and 4 small local helpers added. The only lines replaced are two import lines, rewrapped to add names.

**The 8 Missing lines, each with its test, red run and green run (INV-7).** Every break was made in the app file named, the test run, and the file restored with `git checkout -- src` before the next.

| Line | Test | Break | Red run | Green run, restored |
| --- | --- | --- | --- | --- |
| AUTH-16 a and NOTES-23 a (one behaviour, two lines) | `signOutKeepsUnsentAndDevice.test.ts` "keeps the note through the deletes, and its owner sends it once at the next sign-in" | `deleteAccountData` (`authSlice.ts`) also removed the account's `note-queue` rows | `npx vitest run tests/unit/stores/signOutKeepsUnsentAndDevice.test.ts`: `1 failed, 1 passed`. `AssertionError: expected [] to deeply equal [ { …(6) } ]` at line 166, `expect(await listQueuedNotes(A)).toEqual([note])` | same command: 2 passed |
| AUTH-16 b | same file, "keeps the welcome screen's last-shown time" | `deleteAccountData` also ran `localStorage.removeItem('lastWelcomeView')` | same command: `1 failed, 1 passed`. `AssertionError: expected null to be '1796310000000'` at line 195 | same command: 2 passed |
| AUTH-17 | `DailyMessage.accountChange.test.tsx` "a different account signing in over the first takes the first account's custom message off the card" | `discardAccountState` kept a custom `currentMessage` when another account takes over (`identity.userId !== null`) | `npx vitest run tests/unit/components/DailyMessage.accountChange.test.tsx`: `1 failed, 1 passed`. `expect(element).not.toHaveTextContent()` at line 223, the check made at once, before the reload answers | same command: 2 passed |
| HOME-07 | same file, "sign-out takes the account's custom message off the card, and the next account's sign-in does not bring it back" | `discardAccountState` kept a custom `currentMessage` on sign-out (`identity.userId === null`) | same command: `1 failed, 1 passed`. `expect(element).not.toHaveTextContent()` at line 239, the check made at once after `clearAuth()` | same command: 2 passed |
| AUTH-11 | `logout.spec.ts` "[P0] the saved Love Notes thread stays on screen, and nobody is signed out" | (1) `fetchNotes`' failed-read path (`notesSlice.ts`) also set `notes: []`. (2) `getSession` (`sessionService.ts`) answered `null` for a stored sign-in past its expiry | `npx playwright test tests/e2e/auth/logout.spec.ts --project=chromium -g "saved Love Notes thread stays on screen"`. (1) `1 failed`: `expect(locator).toBeVisible() failed`, the saved note's bubble, `element(s) not found`, line 729. (2) `1 failed`: `getByTestId('nav-dock')` not found at line 708; the page showed "Loading..." for the 15 s the check waits | same command: `1 passed (29.3s)` |
| AUTH-13, offline | `logout.spec.ts` '[P0] "Log out" offline ends on the sign-in screen, and a reload stays there' | `signOut` (`actionService.ts`): the plain log out sent with `scope: 'global'`, and the unreachable-server branch left to "everywhere" only | `npx playwright test tests/e2e/auth/logout.spec.ts --project=chromium -g "ends on the sign-in screen, and a reload"`: `2 failed`. This case: `expect(received).toBeNull()` in `userSignedOutInStore`, received the account's id: still signed in | same command: `2 passed (7.1s)` |
| AUTH-13, request aborted | `logout.spec.ts` '[P0] "Log out" with the log-out request aborted ends on the sign-in screen, and a reload stays there' | the same break | the same run: `expect(received).toBeNull()` in `userSignedOutInStore`, received the account's id | the same run |
| NOTES-23 b | `logout.spec.ts` "[P0] log out deletes the saved Love Notes thread, the saved photo list and a saved picture from the device" | `deleteAccountData` no longer called `deleteAccountCopies` and `deleteAccountImages` | `npx playwright test tests/e2e/auth/logout.spec.ts --project=chromium -g "log out deletes the saved Love Notes"`: `1 failed`. `expect(received).toEqual(expected)` at line 660: the thread, the photo list and the picture row were all still read, where `null` was expected for each | same command: passed (3 passed in 7.0s with the two AUTH-13 cases) |

**Verification, all with the app files restored.**
- `npx vitest run tests/unit/stores`: 89 files, 1,807 tests passed.
- `npx vitest run tests/unit/components/DailyMessage.accountChange.test.tsx`: 2 passed. Both new files also pass with `--sequence.shuffle`.
- `npx playwright test tests/e2e/auth/logout.spec.ts tests/e2e/account-data --project=chromium`: `21 passed (44.0s)` (14 in `logout.spec.ts`, 7 in `account-data`), first run; the row audit found no leftover rows.
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:unit`: exit 0, 343 files, 6,535 tests passed, no unhandled errors.
- `git diff --stat a481a49915ea7a6f1bc76b2e4f491486080cada2 -- src supabase scripts`: no output.
- `wc -l`: `logout.spec.ts` 799, `signOutKeepsUnsentAndDevice.test.ts` 197, `DailyMessage.accountChange.test.tsx` 261. No added test waits on a fixed pause.

**Seen, not changed.**
- Turning off only the unreachable-server branch of `signOut` (`actionService.ts:140`) leaves both AUTH-13 tests green (`2 passed`, run once to check). The installed sign-in library (`@supabase/auth-js` 2.120.0) removes the stored sign-in before it sends a `scope: 'local'` log-out request, so the sign-in screen shows whether or not that branch runs. With the branch off, what changes is below the screen: `signOut` throws after the sign-in screen is already up, and its `clearAuthToken()` step is skipped. Nothing on a screen can show that, and the browser tests' accounts have no `sw-auth` row to check, so the AUTH-13 break had to change both the scope and the branch. The branch itself is covered by the unit tests the trace lists.
- The AUTH-11 test takes about 29 s. The sign-in library retries a renewal that cannot reach the server for about 25 s, and a thread read waits on it; the test waits for that read to fail before it checks the screen, because only then could the app have emptied the thread.

**After review, round 1 (appended; the text above is as first written, and where it differs from this section, this section is the current state).**

Files now: `logout.spec.ts` 845 lines, `signOutKeepsUnsentAndDevice.test.ts` 181, `DailyMessage.accountChange.test.tsx` 257. `git diff --stat a481a49915ea7a6f1bc76b2e4f491486080cada2 -- src supabase scripts` still prints nothing.

- **AUTH-13, both cases, now fail with only the unreachable-server branch off.** Each case records what the app logs as the log out ends and, after the sign-in screen is up, expects exactly the one line Settings logs last when a log out went through (`[Settings] User signed out successfully`), and neither failure line (`[AuthService] Sign-out failed:`, `[Settings] Logout failed:`). This replaces "Seen, not changed", first bullet: a browser test can tell the two apart, by the app's log.
  - Break: in `signOut` (`actionService.ts`), only the branch `if (error && isAuthRetryableFetchError(error))` turned off; the `scope` was left as it is.
  - Red: `npx playwright test tests/e2e/auth/logout.spec.ts --project=chromium -g "ends on the sign-in screen, and a reload"`: `2 failed`. Both cases: `expect(received).toEqual(expected)` at line 833, expected `["[Settings] User signed out successfully"]`, received `["[AuthService] Sign-out failed:", "[Settings] Logout failed:"]`.
  - Green, after `git checkout -- src`: same command, `2 passed (4.7s)`.
- **AUTH-11, a red run with the sign-in screen really on screen.**
  - Break: `onAuthStateChange` (`sessionService.ts`) handed a failed renewal on to the app as "signed out" (`callback(null)` where it hands on the stored sign-in). The app opened as usual after the reload, and about 25 s later, when the renewal gave up, put the person on the sign-in screen.
  - Red: `npx playwright test tests/e2e/auth/logout.spec.ts --project=chromium -g "saved Love Notes thread stays on screen"`: `1 failed`. `expect(locator).toBeVisible() failed` at line 749, the saved note's bubble, `element(s) not found`. The failure screenshot (`test-results/auth-logout-Saved-data-whi-4c77d-en-and-nobody-is-signed-out-chromium/test-failed-1.png`, opened with the Read tool; gitignored) shows the sign-in screen: "Welcome back — sign in to continue", Email, Password, "Sign in", "Continue with Google".
  - The assertion that fails is the saved note's, the line before the `login-screen` and same-account checks: on the sign-in screen the note is gone too, so the test stops there. Those two later checks can be the first to fail only if the sign-in screen showed with the note still on it, which this break does not produce. No test change was made for it.
  - Green, after `git checkout -- src`: same command with the NOTES-23 b test, `2 passed (31.9s)`.
- **The renewal is cut off with the shared helper.** The AUTH-11 test uses `abortReads(page, REFRESH_ROUTE)` and `readsPast` from `tests/support/helpers/abort-reads.ts` in place of its own counting route. The helper's plain `route.abort()` is enough: the test passes with it.
- **The seeded thread cannot be replaced by a second save.** Both browser tests that seed a `love-notes` copy now answer the start-up thread read with an empty thread (`serveEmptyThread`, local to the spec). The app saves a thread a second time only for a reply note's question box (`resolveReplyDays`), and an empty thread has none. In the AUTH-11 test the answering route is removed before the reload, so the test answers no thread read after it. `startUpCopySaved`'s comment now says only what it checks. This replaces the Plan Change Log entry "The browser seeds wait for the app's own save", which was not enough on its own.
- **The log-out request listener** (`requestfailed`) carries its `// playwright-utils deviation:` line.
- **`signOutKeepsUnsentAndDevice.test.ts`**: the `loadMessages` wrapper, `realLoadMessages`, `pendingReloads` and their `afterEach` wait are deleted. The file keeps the pool empty, so no reload ever started.
- **`DailyMessage.accountChange.test.tsx`**: the bundled row and its text are `cRotationPool()[0]` from `loaderIdentityGuardsFixture.ts`, not a second copy.
- Runs after these changes, app files restored: `npx vitest run tests/unit/stores/signOutKeepsUnsentAndDevice.test.ts tests/unit/components/DailyMessage.accountChange.test.tsx`: 2 files, 4 tests passed, no unhandled errors. The four changed browser tests together: `4 passed (32.0s)`, no leftover rows. `npx tsc -p tsconfig.test.json --noEmit` and `npx eslint` on the three files: no output, exit 0. Nothing wider was run.

## Plan Change Log

### 2026-12-03 — Build
- **The AUTH-13 break changes two lines of `signOut`, not only the branch at lines 134-153.** The Code Map names that branch as the break site, but breaking it alone does not change what the screen shows (see "Seen, not changed"): both tests stayed green. The break that makes log out fail with no server is the plain log out asking the server first (`scope: 'global'`) with the branch off; both cases go red on it.
- **The AUTH-11 test waits for a failed thread read, not only for an aborted renewal.** The saved thread is drawn at once after the reload, about 25 s before the read behind it fails, so a check made after the aborted renewal alone would pass on an app that empties the thread when the read fails. The test listens for the app's own `[NotesSlice] Error fetching notes:` console line, waits until `notesIsLoading` is false, and only then checks the note; its describe sets a 120 s test timeout.
- **AUTH-11 has two red runs.** The acceptance criterion names two ways to break it (empty the thread, or stop treating the person as signed in); each was run once. The second left the page on "Loading..." for the length of the check, not on the sign-in screen, and is recorded as that.
- **The browser seeds wait for the app's own save, not only for the read's answer.** The app saves a start-up answer a moment after it arrives, which would replace a copy written in between. `startUpCopySaved` (local to the spec) waits on `savedByLoadedDocument` for `love-notes` and `photos` before a test writes its own copy.
- **The two AUTH-13 cases keep tracing on.** Playwright refuses `test.use({ trace })` inside a describe, and turning it off for the whole file would change the set-up of the 10 existing tests (INV-5). Three specs already go offline with tracing on (`settings-stack`, `notification-bell`, `daily-streak-up`), and both cases pass with it.
- **Both AUTH-13 cases count log-out requests that failed to reach the server** (`requestfailed`), and expect exactly one, before any check that something is absent. The task asked for a counter in the aborted case only; offline the same count shows the app did try the server.
- **The unit file waits for sign-out's deletes through `accountDeletesSettled`**, the exported helper in `accountDataFixtures.ts`, which Design Notes did not name. It asserts `deleteAccountCopies` was called once for the account and the saved thread reads as gone, then reads the queue and the welcome time.
- **The card tests count pool reloads started and settled**, so "at once" is asserted as "the reload has started and has not answered", and "after the reload" as "it has settled". The HOME-07 test also reads A's saved `message-data` copy as deleted before B signs in.
- **The NOTES-23 b test reads the three saved things back after Settings opens**, right before the tap, so nothing Settings loads on opening can have removed them unseen.

## Review Triage Log

### 2026-12-03 — Review pass
- verdicts: 5 findings — high 0, medium 1, low 4, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` Both "Log out with no server" tests stayed green with the app's own unreachable-server handling (`src/api/auth/actionService.ts:134-153`) turned off — verified: for a `scope: 'local'` log out the sign-in library removes the stored sign-in before it sends the request (`node_modules/@supabase/auth-js/dist/main/GoTrueClient.js:3476-3487`), so the sign-in screen showed either way, and with the branch off the app logs `[AuthService] Sign-out failed:` and `[Settings] Logout failed:`. Fixed: each case records the app's log-out outcome lines and expects exactly `[Settings] User signed out successfully`; red with only that branch off (`2 failed` at line 833), green restored (Implementation Notes, "After review, round 1").
  - `[low]` `[patch]` The AUTH-11 test's second recorded red run never showed the sign-in screen (it stopped on "Loading...") — verified against the first Implementation Notes row. Fixed by one more proof run: a failed renewal handed on as "signed out" puts the sign-in screen up and the test fails at the saved-note check, line 749 (screenshot opened by the builder). No test change: the `login-screen` and same-account checks sit after the note check and cannot be the first to fail, because a signed-out app shows no note; the test as a whole goes red.
  - `[low]` `[patch]` New test code re-created shared helpers — verified: `abortReads`/`readsPast` exist in `tests/support/helpers/abort-reads.ts`; the `loadMessages` wrapper in `signOutKeepsUnsentAndDevice.test.ts` could never record anything (`reloadRotationPool` returns early on an empty pool, `src/stores/slices/authSlice.ts:356`); `cRotationPool()[0]` in `loaderIdentityGuardsFixture.ts` is the bundled row. Fixed: the AUTH-11 test uses `abortReads` and `readsPast`, the dead wrapper is deleted, the card test uses the fixture's row. Kept as they are: the card test's own `loadMessages` wrapper (it counts reloads settled, which no other copy does) and its `clearDevice()` (the only other copy is local to `signOutClearsAccountState.test.ts`, a file this story must not change; `clearStores` in `notesSliceQueueFixture.ts` clears other stores).
  - `[low]` `[patch]` The new `requestfailed` listener lacked the `// playwright-utils deviation:` line — verified: the four other listeners in `tests/e2e` carry one. Fixed: the line is added.
  - `[low]` `[patch]` `startUpCopySaved`'s comment promised more than it checked: `fetchNotes` starts `resolveReplyDays` un-awaited (`src/stores/slices/notesSlice.ts:1387`), which saves the `love-notes` copy again (`notesSlice.ts:713`) when the thread holds an unresolved reply note, and that save could replace a seeded copy (a red test, never a false pass) — verified in the code. Fixed: both tests that seed a `love-notes` copy answer the start-up thread read with an empty thread (`serveEmptyThread`), so no second save happens; the AUTH-11 test removes that route before its reload; the comment says only what the helper checks.
- Lint suppressions the diff adds: none (`grep eslint-disable` on the three test files' added lines finds nothing).
- Test assertions or set-up the diff rewrites or removes: none. The only removed lines are two import lines in `logout.spec.ts`, rewrapped to add names.
- Exposures: the plan names none, and no patch widens one. The patches add no wait on a fixed time.

## Design Notes

- The ticket's Notes say the new unit tests "import its helpers" from `signOutClearsAccountState.test.ts`. They cannot: those helpers are local functions of a test file, and exporting them would change a 1,173-line file (INV-6) and importing a test file would run its tests twice. The new unit file reuses the exported `notesSliceQueueFixture.ts` and carries only the small seeds it needs.
- AUTH-16's second Missing line gives the theme as its example of a device setting. The app has no theme setting (`themeName` is a removed key, `src/stores/useAppStore.ts:92-97`); the mobile-data photo choice is already tested (`signOutClearsAccountState.test.ts:1053`), so the test uses the welcome screen's last-shown time.
- AUTH-16's first Missing line and NOTES-23's first are one behaviour and one test, listed under each.
- AUTH-17 and HOME-07 are component tests, not browser tests: getting one account's custom message picked as the message Home shows needs the day's rotation to choose it, which a store seed does directly. The check that must go red is the one made right after the account change, before the pool reload settles: the reload rebuilds the pool from the device and could hide a row left behind.
- AUTH-11 uses Love Notes as the screen with saved data, as the trace recommends.
- The offline AUTH-13 case goes back online before its reload: the dev server has no offline copy of the code.

## Verification

**Commands:**
- `npx vitest run tests/unit/stores` -- expected: all pass, the new file included
- `npx vitest run tests/unit/components/DailyMessage.accountChange.test.tsx` -- expected: all pass
- `npx playwright test tests/e2e/auth/logout.spec.ts tests/e2e/account-data --project=chromium` -- expected: all pass (local stack running)
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: all pass, no unhandled errors
- `git diff --stat a481a49915ea7a6f1bc76b2e4f491486080cada2 -- src supabase scripts` -- expected: no output
- `wc -l tests/e2e/auth/logout.spec.ts tests/unit/stores/signOutKeepsUnsentAndDevice.test.ts tests/unit/components/DailyMessage.accountChange.test.tsx` -- expected: each 1,000 or less

## Auto Run Result

Status: built

**Summary.** Tests only. All 8 Missing lines of AUTH-11, AUTH-13, AUTH-16, AUTH-17, HOME-07 and NOTES-23 have a test that passes and was seen to fail with its behaviour broken: the saved Love Notes thread stays on screen while the sign-in cannot be renewed; "Log out" works offline and with its request aborted; a love note still waiting to be sent survives the real sign-out and is sent once at its owner's next sign-in; the welcome screen's last-shown time survives sign-out; Home's message card drops the first account's custom message on an account change, and on sign-out through the next sign-in; a log out deletes the saved thread, the saved photo list and a saved picture. No existing test covered a line (E17-REQ-31) and no line differs from the app (E17-REQ-32).

**Files changed.**
- `tests/unit/stores/signOutKeepsUnsentAndDevice.test.ts` -- new, 181 lines, 2 tests on the real store: unsent note kept and sent once later (AUTH-16 a, NOTES-23 a); welcome screen's saved time kept (AUTH-16 b).
- `tests/unit/components/DailyMessage.accountChange.test.tsx` -- new, 257 lines, 2 tests that draw Home's message card across an account change (AUTH-17) and a sign-out and next sign-in (HOME-07).
- `tests/e2e/auth/logout.spec.ts` -- 501 to 845 lines, 4 browser tests added (AUTH-11; AUTH-13 offline and request aborted; NOTES-23 b) with their local helpers; two import lines rewrapped, nothing else replaced.
- this plan.

**Review.** Quick lens, 5 findings: 5 patched (1 medium, 4 low), 0 deferred, 0 rejected. Patched: the two "Log out with no server" tests now fail with only the app's unreachable-server handling turned off (medium); one more red proof run for AUTH-11 with the sign-in screen really on screen; shared helpers used in place of re-created ones, and a dead wrapper deleted; the missing `playwright-utils deviation` line added; the seeded thread made safe from the app's second save. Follow-up review recommendation: false (patched: high 0, medium 1, low 4).

**Verification, run by the main session after the review patches.**
- `npx vitest run tests/unit/stores`: 89 files, 1,807 tests passed.
- `npx vitest run tests/unit/components/DailyMessage.accountChange.test.tsx`: 2 passed.
- `npx playwright test tests/e2e/auth/logout.spec.ts tests/e2e/account-data --project=chromium`: `21 passed (43.9s)`; the row audit found no leftover rows.
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:unit`: exit 0, 343 files, 6,535 tests passed, no unhandled errors.
- `git diff --stat a481a49915ea7a6f1bc76b2e4f491486080cada2 -- src supabase scripts`: no output (INV-1).
- `wc -l`: `logout.spec.ts` 845, `signOutKeepsUnsentAndDevice.test.ts` 181, `DailyMessage.accountChange.test.tsx` 257; no added test waits on a fixed pause (INV-6). No existing assertion changed (INV-5).
- The red and green runs of INV-7 were run by the builder and are recorded in Implementation Notes; the main session read the diff and re-ran the green side only.

**Residual risks.**
- None that names a defect. The AUTH-11 browser test takes about 30 s, because the sign-in library retries an unreachable renewal for about 25 s before the thread read fails; its describe has a 120 s timeout.
- The two "Log out with no server" tests tell a finished log out from a failed one by the app's own log lines (`[Settings] User signed out successfully`, `[AuthService] Sign-out failed:`, `[Settings] Logout failed:`); rewording one of those lines turns the tests red until they are updated.
