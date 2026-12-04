---
title: 'Partner linking tests read the request rows and their messages'
type: chore
ticket: '16'
created: '2026-12-03'
status: done
baseline_revision: '9b97d425fe0b07b75081ca5a0db6758e14f32e4e'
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

**Traces:** E17-REQ-23, E17-REQ-31, E17-REQ-32, INV-1, INV-2, INV-5, INV-6, INV-7

**Problem:** The whole-app trace lists 6 "Missing" lines for partner linking (AUTH-21: 1, AUTH-22: 1, AUTH-23: 3, AUTH-26: 1): the Partner tab's offline load-error card, the whole search-failure sentence, what a sent request's row shows, the emptied email box, the absence of a withdraw control, and Decline taking a row away. No test reads any of them.

**Approach:** Add five component tests and tighten one existing assertion, all in `src/components/PartnerView/__tests__/`, and prove each red with its behaviour broken. The offline card and Decline run on the real store with the partner service faked, because their breaks sit in the tab's wiring and in the store; the other four run on the mocked store the two `PartnerConnect` test files already use.

## Boundaries & Constraints

**Always:**
- INV-1: change only test files and this plan. `PartnerView.tsx`, `PartnerConnect.tsx` and `partnerSlice.ts` are edited only for a proof's temporary break and are byte-identical to the baseline when the work ends.
- INV-2: a needed change outside test files is recorded in this plan's `deferred` list, never made.
- INV-5: the one rewritten assertion (`PartnerConnect.search.test.tsx:149`) keeps what it checked: the `partner-search-error` element is found and its text holds "Couldn't search"; the test's `partner-search-empty` absence check stays.
- INV-6: no changed test file passes 1,000 lines or waits on a fixed `setTimeout` pause.
- INV-7: every added or tightened test fails while the behaviour it names is broken; the red run and the green run after the restore are both recorded in Implementation Notes, one green run per restore.
- An absence check runs only after a positive signal that the action finished (the row found, the decline call seen and the list gone).
- A console spy is asserted with `toHaveBeenCalledWith` and the logged message, never a bare `toHaveBeenCalled()`.
- Mock only answers the partner service can return.

**Never:**
- No change to `tests/e2e/partner/partner-connect.spec.ts` or any browser spec; no linking or unlinking of pool couples.
- No change to app code, to the trace file, or to any other test's assertions.
- No `prettier --write`; match the surrounding style by hand at 100 columns.
- No measuring of the error line's place above the heading: the trace notes it, but it is not one of the 6 Missing lines.
- Home tests belong to story 17.17, date pages to 17.18, the offline strip to 17.22.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E17-REQ-23 (AUTH-21) | Partner tab offline, nothing saved | Real store, device offline before sign-in, no saved partner copy, `PartnerView` rendered | `partner-load-error` reads "Couldn't load your partner" and "You're offline. Connect to load your partner."; no `partner-load-retry`; no `partner-search-card`; the partner service's `getPartner` was not called | No error expected |
| E17-REQ-23 (AUTH-22) | Whole search sentence | Mocked store, `searchResult` `{ status: 'error', reason: 'fetch failed' }`, an email searched | `partner-search-error` text is exactly "Couldn't search just now. Check your connection and try again." | Shown in the search card |
| E17-REQ-23 (AUTH-23 sent row) | Sent row's words | Mocked store, one sent request with `created_at` `2026-09-26T10:00:00Z` | Inside `sent-requests-list`: "Pending", and "Sent " followed by that date as `toLocaleDateString()` gives it | No error expected |
| E17-REQ-23 (AUTH-23 box emptied) | Box after a send | Mocked store, a found account, Send Request tapped, `sendPartnerRequest` resolves | `sendPartnerRequest` called with the account's id; the email box's value becomes `''` | No error expected |
| E17-REQ-23 (AUTH-23 no withdraw) | No control on a sent row | Mocked store, one sent and one received request | `sent-requests-list` holds no button and no link; `received-requests-list` holds exactly "Accept" and "Decline" | No error expected |
| E17-REQ-23 (AUTH-26) | Decline online | Real store, online, the service's pending read answers one received request until it is declined, then none | The service's `declinePartnerRequest` is called once with the request's id; `received-requests-list` leaves the page; then no `partner-connection-error`; the search card is still shown | No error line |
| E17-REQ-31 | Line already covered | Any of the 6 lines found asserted by an existing test | No test added; the plan names the existing test | n/a |
| E17-REQ-32 | App differs from the trace | A new test fails on the untouched app | No test committed for that line; a `deferred` entry records it and the line stays open | n/a |

</intent-contract>

## Code Map

- `src/components/PartnerView/PartnerView.tsx` -- READ-ONLY except for a proof break. Line 54 reads `syncStatus.isOnline`; line 166 renders `<PartnerLoadError isOnline={isOnline} …/>` when `!partner && !isLoadingPartner && partnerLoadError`; lines 78-82 read the pending requests only while online.
- `src/components/PartnerView/PartnerLoadError.tsx` -- the card: `partner-load-error`, the offline sentence at line 36, `partner-load-retry` only when `isOnline`.
- `src/components/PartnerView/PartnerConnect.tsx` -- READ-ONLY except for proof breaks. `handleSendRequest` 72-90 (`setSearchQuery('')` at 77 after the store's send resolves); search-failure sentence 233-240; sent rows 244-266 ("Sent {toLocaleDateString()}" at 256, "Pending" at 259, no control); received rows 269-309 (`accept-request-<id>`, `decline-request-<id>`); `handleDeclineRequest` 110-126; error line `partner-connection-error` 131-138.
- `src/stores/slices/partnerSlice.ts` -- READ-ONLY except for a proof break. `loadPartner` step 2 (line 242): offline with no copy, no partner and nothing known sets `partnerLoadError: true` without calling the service. `declinePartnerRequest` 403-412: the service call, then `await get().loadPendingRequests()` (line 407), which replaces both lists.
- `src/stores/slices/authSlice.ts:165-177` -- `signedOutState()` sets `syncStatus.isOnline` from `navigator.onLine`, so `setOnline(false)` before `store().clearAuth()` makes the real store offline.
- `src/components/PartnerView/__tests__/PartnerView.connectReload.test.tsx` -- the real-store pattern to copy for the new file: `fake-indexeddb/auto`, `vi.mock` of `../../../api/supabaseClient`, of `../../../api/partnerService` (spread `importOriginal`, replace `partnerService`) and of `usePartnerStreakListener`; `beforeEach` with `vi.clearAllMocks()`, the `console.error` spy, `setOnline(true)`, `store().clearAuth()`, `store().setAuthUser(USER)`, `await clearCopies()`, `window.history.replaceState(null, '', '/partner')`; `afterEach` with `cleanup()`, `vi.restoreAllMocks()`, `await clearCopies()` and the history reset. Helpers: `setOnline` from `tests/unit/stores/navigatorFixtures`, `clearCopies` from `tests/unit/stores/dateRemindersAtLaunchFixture`. Do not edit this file.
- `src/components/PartnerView/__tests__/PartnerConnect.requests.test.tsx` (68 lines) -- mocked store, the local `request()` builder and `makeState()`; the two AUTH-23 row tests go here.
- `src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx` (177 lines) -- mocked store, `search(email)` helper, `TARGET_ID`, `EMAIL`, `MISSING`/`TAKEN` constants; line 149 is the assertion to tighten; the box-emptied test goes here beside the "found" test (99-110), whose `sendPartnerRequest` mock already resolves.
- `src/components/PartnerView/__tests__/PartnerView.test.tsx` (610 lines) -- mocked-store tab tests; its load-error test (89-99) checks the online card only. Do not edit it.
- `src/components/Settings/__tests__/Settings.partner.test.tsx:366-367` -- the only place the offline sentence is asserted today (Settings > Partner).
- `vitest.config.ts` -- environment `happy-dom`, `TZ` pinned to `America/New_York`, `restoreMocks: true`.

Existing coverage check (E17-REQ-31), read on 2026-12-03 at `9b97d425`: none of the 6 lines has a test. "Connect to load your partner" appears only in `Settings.partner.test.tsx`; no test file holds the word "Pending" for a request row; no test reads the email box's value after a successful send (`PartnerView.connectReload.test.tsx` reads it after a refused one; `partner-connect.spec.ts:331` checks only that the found answer has gone); `decline-request-` is tapped only offline (`needs-a-connection.spec.ts:378`), and no test in `tests/unit/stores` calls the store's `declinePartnerRequest`.

## Tasks & Acceptance

**Execution:**
- [x] `src/components/PartnerView/__tests__/PartnerView.linking.test.tsx` -- create it on the real store (pattern: `PartnerView.connectReload.test.tsx`) with two tests, matrix rows AUTH-21 and AUTH-26. The partner service fake keeps one `pending` object (`{ sent, received }`) that `getPendingRequests` answers from and `declinePartnerRequest(id)` removes the row from -- the two breaks sit in the tab's wiring and in the store, which a mocked store cannot see
- [x] `src/components/PartnerView/__tests__/PartnerConnect.requests.test.tsx` -- add two tests, matrix rows AUTH-23 sent row and AUTH-23 no withdraw, using the file's `request()` builder -- the file already holds the request lists' tests
- [x] `src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx` -- add a `SEARCH_FAILED` constant beside `MISSING`/`TAKEN` and replace line 149 with an exact comparison of the element's text to it; add one test, matrix row AUTH-23 box emptied -- AUTH-22's whole sentence and the box the search test file owns
- [x] `src/components/PartnerView/PartnerView.tsx`, `PartnerConnect.tsx`, `src/stores/slices/partnerSlice.ts` -- for each break in Design Notes: make it, run `npx vitest run src/components/PartnerView`, record the failing test and its message, restore with `git checkout -- <file>`, confirm `git diff --quiet HEAD -- <file>`, run again and record the green run -- INV-7; never commit a break
- [x] this plan, `## Implementation Notes` -- write the table of the 6 Missing lines: each with its test name and file, its break, its red run and its green run -- the story's Verify asks for exactly this list

**Acceptance Criteria:**
- E17-REQ-23: WHEN `npx vitest run src/components/PartnerView tests/unit/api` runs on the finished tree, the run shall pass with the five new tests and the tightened one among its results.
- INV-7: WHEN a break of Design Notes is in place, the test named for it shall fail, and the plan shall hold that red run and the green run after its restore.
- INV-5: The tightened search-failure test shall still fail when the `partner-search-error` element is absent or its text lacks "Couldn't search".
- INV-1: WHEN the work ends, `git status --short` shall list only the three test files and this plan.
- INV-6: WHEN the work ends, each of the three test files shall be under 1,000 lines and hold no `setTimeout` pause.
- E17-REQ-31: The plan shall state, for each of the 6 Missing lines, the test that covers it.
- E17-REQ-32: IF a new test fails on the untouched app, THEN the plan's `deferred` list shall hold that line and no failing or skipped test shall be committed.

## Implementation Notes

Read at `9b97d425`. No app file is changed: `git diff --quiet HEAD -- src/components/PartnerView/PartnerView.tsx src/components/PartnerView/PartnerConnect.tsx src/stores/slices/partnerSlice.ts` exits 0.

**Existing coverage searched first (E17-REQ-31).** None of the 6 lines had a test, so none was skipped. Checked again before writing: "Connect to load your partner" is in `Settings.partner.test.tsx` only; no test file under `src/components/PartnerView` or `tests/unit/api` holds "Pending"; `decline-request-` is tapped only in `tests/e2e/offline/needs-a-connection.spec.ts:378` (offline); the store's `declinePartnerRequest` is named in tests only as a mocked-store stub and in `tests/unit/api/partnerService.check.test.tsx`, which calls the service, not the store.

**No line differs from the app (E17-REQ-32).** All five new tests and the tightened one pass on the untouched app. `deferred` stays empty.

**Files.**
- `src/components/PartnerView/__tests__/PartnerView.linking.test.tsx` (new, 136 lines, 2 tests): the real store on fake-indexeddb, the partner service faked. One `pending` object is what the fake's pending read answers from, and the fake's decline takes the row out of it.
- `src/components/PartnerView/__tests__/PartnerConnect.requests.test.tsx` (68 to 102 lines, 1 to 3 tests): 2 tests added, nothing else changed.
- `src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx` (177 to 197 lines, 11 to 12 tests): the `SEARCH_FAILED` constant, the one tightened assertion, 1 test added, and `waitFor` added to the import line.

**The 6 Missing lines, each with its test, break, red run and green run (INV-7).** Every run is `npx vitest run src/components/PartnerView` (8 files, 141 tests). Each break was made alone, the run made, the file restored with `git checkout -- <file>`, `git diff --quiet HEAD -- <file>` seen to exit 0, and the run made again. Every red run is `1 failed | 140 passed`, the one failure being the test named; every green run is `8 passed (8)`, `141 passed (141)`.

| Line | Test | Break | Red run | Green run, restored |
| --- | --- | --- | --- | --- |
| AUTH-21, the offline card on the Partner tab | `PartnerView.linking.test.tsx` "offline with nothing saved: the load-error card says so, with no Try again" | `PartnerView.tsx`: `<PartnerLoadError isOnline={isOnline} …>` became `isOnline={true}` | `TestingLibraryElementError: Unable to find an element with the text: You're offline. Connect to load your partner.` | 141 passed |
| AUTH-22, the whole search-failure sentence | `PartnerConnect.search.test.tsx` "error: says the search failed, not that there is no account" (tightened) | `PartnerConnect.tsx`: " Check your connection and try again." dropped from the sentence | `AssertionError: expected 'Couldn't search just now.' to be 'Couldn't search just now. Check your…'` | 141 passed |
| AUTH-23, the sent row reads "Pending" with its date | `PartnerConnect.requests.test.tsx` 'a sent request reads "Pending" with the date it was sent' | (1) `PartnerConnect.tsx`: the word "Pending" removed from the sent row. (2) Separately: the date removed from the sent row, leaving "Sent" | (1) `Unable to find an element with the text: Pending`. (2) `Unable to find an element with the text: Sent 9/26/2026` | 141 passed after each |
| AUTH-23, the box is emptied after a send | `PartnerConnect.search.test.tsx` "found: empties the email box once the request is sent" | `PartnerConnect.tsx`: `setSearchQuery('')` removed from `handleSendRequest` | `expect(element).toHaveValue()`: expected an empty value, received the typed email; the wait gave up after 1 s | 141 passed |
| AUTH-23, no withdraw control | `PartnerConnect.requests.test.tsx` "a sent request has no control to withdraw it" | `PartnerConnect.tsx`: `<button type="button">Withdraw</button>` added to the sent row | `AssertionError: expected [ <button type="button"></button> ] to have a length of +0 but got 1` | 141 passed |
| AUTH-26, Decline takes the row away | `PartnerView.linking.test.tsx` "Decline, online: the request leaves Received Requests and no error line shows" | (1) `partnerSlice.ts`: `await get().loadPendingRequests()` removed from `declinePartnerRequest`. (2) Separately, `PartnerConnect.tsx`: `setPartnerError('Declined')` added after the `await` in `handleDeclineRequest` | (1) `expect(element).not.toBeInTheDocument()` on `received-requests-list`; the wait gave up after 1 s. (2) `expect(element).not.toBeInTheDocument()` at line 133, the `partner-connection-error` check, with the element reading "Declined" in the failure | 141 passed after each |

**INV-5, the tightened assertion keeps what the old one checked.** Two more breaks, same procedure, same test red each time:
- `PartnerConnect.tsx`: the element's `data-testid` renamed, so `partner-search-error` is absent. Red: `Unable to find an element by: [data-testid="partner-search-error"]`. Green after the restore: 141 passed.
- `PartnerConnect.tsx`: "Couldn't search" became "Could not search". Red: `expected 'Could not search just now. Check your…' to be 'Couldn't search just now. Check your…'`. Green after the restore: 141 passed.
The test's `partner-search-empty` absence check is unchanged, on the line after.

**Verification, all with the app files restored.**
- `npx vitest run src/components/PartnerView tests/unit/api`: 33 files, 683 tests passed. The same command with `--sequence.shuffle` (`SEED=7`), the order CI uses: 33 files, 683 passed.
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:unit`: exit 0, 345 files, 6,544 tests passed.
- `git status --short`: `PartnerConnect.requests.test.tsx` and `PartnerConnect.search.test.tsx` modified, `PartnerView.linking.test.tsx` and this plan new; nothing else.
- `wc -l`: `PartnerView.linking.test.tsx` 136, `PartnerConnect.requests.test.tsx` 102, `PartnerConnect.search.test.tsx` 197. `grep -c setTimeout` gives 0 for each.
- `git diff --quiet HEAD -- src/components/PartnerView/PartnerView.tsx src/components/PartnerView/PartnerConnect.tsx src/stores/slices/partnerSlice.ts`: exit 0.

### After the review, 2026-12-03

The review's four findings were fixed in the main session (the builder could not be re-engaged in the same turn). Files touched: `PartnerView.linking.test.tsx` (136 to 207 lines, 2 to 3 tests) and the header comment of `PartnerConnect.requests.test.tsx` (102 to 105 lines). No app file changed.

- **A third test in `PartnerView.linking.test.tsx`,** "Decline, online: only the declined request leaves; another one stays listed": two received requests (Jessie, Harper), Decline tapped on Jessie's; the decline call is seen with her request's id, her row and its Decline button leave, and Harper's row with its Accept and Decline stays. The one-request test could not tell "the declined row left" from "the whole list was emptied". The one-request test stays as the matrix row states it.
- **`signIn` waits for sign-out's deletes.** `clearAuth()` on a signed-in account starts that account's deletes without waiting for them (AGENTS.md, Known pitfalls). The file now wraps `deleteAccountCopies`, `deleteAccountImages` and `cancelDateReminders` in call-through spies and spies on `moodService.deleteSyncedForUser`, as `tests/unit/stores/coupleStreakSlice.test.ts` does, and `signIn` awaits `accountDeletesSettled(…)` between `clearAuth()` and `setAuthUser(USER)`, so no delete runs beside the tab's load or after the file ends.
- **Shared ids imported.** `USER` and the sender's id are `A` and `B` from `tests/unit/stores/dateRemindersAtLaunchFixture.ts`, no longer typed again.
- **The header comment of `PartnerConnect.requests.test.tsx`** now names what its two new tests cover.

Proofs after these fixes, each run `npx vitest run src/components/PartnerView` (8 files, 142 tests), each break made alone, restored with `git checkout -- <file>`, `git diff --quiet HEAD -- <file>` seen to exit 0, and followed by its own green run (`142 passed`):

| Test | Break | Red run |
| --- | --- | --- |
| AUTH-21, the offline card | `PartnerView.tsx`: `isOnline={true}` passed to the card | `1 failed \| 141 passed`: `Unable to find an element with the text: You're offline. Connect to load your partner.` |
| AUTH-26, both Decline tests | `partnerSlice.ts`: `await get().loadPendingRequests()` removed from `declinePartnerRequest` | `2 failed \| 140 passed`: the one-request test (`received-requests-list` still in the document) and the two-request test (`decline-request-<id>` still in the document) |
| AUTH-26, the two-request test alone | `partnerSlice.ts`: that reload replaced with `set({ receivedRequests: [] })` | `1 failed \| 141 passed`: `Unable to find an element by: [data-testid="received-requests-list"]`; the one-request test passes, which is the gap the new test closes |
| AUTH-26, the no-error-line check | `PartnerConnect.tsx`: `setPartnerError("Declined")` after the `await` in `handleDeclineRequest` | `1 failed \| 141 passed`: the one-request test, `partner-connection-error` found |

The four mocked-store tests (AUTH-22 and the three of AUTH-23) were not changed after the builder's proofs above, apart from a comment.

Verification after the fixes: `npx vitest run src/components/PartnerView tests/unit/api` 33 files, 684 tests passed; the new file alone with `--sequence.shuffle --sequence.seed=3`, 3 passed; `npm run typecheck` exit 0; `npm run lint` exit 0; `npm run test:unit` exit 0, 345 files, 6,545 tests passed; `wc -l` 207, 105 and 197; `grep -c setTimeout` 0 in each; the three app files identical to `HEAD`.

The six Missing lines are covered by six tests (one tightened, five new); the seventh test is the second Decline case above.

## Plan Change Log

- **Line numbers in the Code Map and Design Notes are a few lines off the files at `9b97d425`.** The code they name is as described. In `PartnerView.tsx` the card is rendered at line 172 (not 166) and the pending read is at 78-82. In `PartnerConnect.tsx` the search-failure sentence is at line 244 (not 239), the sent row's date at 261 (not 256) and "Pending" at 265 (not 259); `handleSendRequest` (72-88, `setSearchQuery('')` at 77) and the slice's lines (242, 407) are as given. Each break was made at the code the plan names, found by its text.
- **The Decline test holds the fake's decline open and lets it answer inside `act`.** The plan's order is kept (the row found, the tap, the decline call seen with the id, the list gone, then the error-line check). Added: the fake's decline waits on a `deferred` promise (`tests/unit/stores/accountDataFixtures.ts`, as `PartnerView.connectReload.test.tsx` does for its partner read), settled inside `await act(async () => …)`. Reason: the handler's own step after the store's decline settles (where break 2 puts its error line) is drawn by React later than the list's removal, so "the list is gone" alone does not prove that step has been drawn; `act` returns only once everything the answer set off is on screen, which makes the absence check that follows safe.
- **Each test signs in itself, through a local `signIn(online)`.** The plan asks for `setOnline(false)` before `clearAuth()` and `setAuthUser(USER)` in the offline test; with the sign-in in `beforeEach` the offline test would sign out and in twice. `beforeEach` still resets `setOnline(true)`.
- **The new file has no `console.error` spy.** The pattern file silences `console.error` because its tests cause errors on purpose. Neither new test expects one, so nothing is silenced, and an error the app logs would show in the run's output.
- **The Decline test waits for the partner copy's save before it taps.** The mount load shows "unlinked" before it saves that answer on the device; without the wait a late save could outlive the clean-up and give the offline test a saved answer, which shows the Connect screen instead of the card. `PartnerView.connectReload.test.tsx:116` waits the same way.
- **The no-withdraw test also checks the received list holds no link.** One line more than the matrix row, in the same render.

## Review Triage Log

### 2026-12-03 — Review pass
- verdicts: 4 findings — high 0, medium 0, low 4, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` The Decline test (`PartnerView.linking.test.tsx`) holds one received request and checks only that the list is gone, so it cannot tell "the declined row left" from "every received request was dropped" — true: with the slice's reload replaced by `set({ receivedRequests: [] })` the test still passed. Fixed by adding a second test with two received requests, in which the declined one leaves and the other stays with its buttons; that break now fails it (`1 failed | 141 passed`). The one-request test is kept, as the matrix row states it.
  - `[low]` `[patch]` `signIn()` calls `clearAuth()` in the test body and nothing waits for the deletes it starts for a signed-in account — true: `discardAccountState` (`authSlice.ts`) calls `deleteAccountData` for the outgoing account whenever one is signed in, which is every test after the first, and AGENTS.md asks a test that starts this work to wait for it. Fixed: call-through spies on the three deletes and the reminder cancel, and `signIn` awaits `accountDeletesSettled(…)` before it signs the account in, which also takes the deletes out of the tab's load.
  - `[low]` `[patch]` `USER-A-ID` and `USER-B-ID` are typed again instead of imported — true: `tests/unit/stores/dateRemindersAtLaunchFixture.ts:25-26` exports them as `A` and `B`, and the file already imported `clearCopies` from there. Fixed: imported as `USER` and `SENDER`.
  - `[low]` `[patch]` The header comment of `PartnerConnect.requests.test.tsx` describes only the names on each list — true after the two added tests. Fixed: two lines added naming the "Pending" word, the date and the controls.
- lists the persistent facts ask for: the diff adds no `eslint-disable` comment (`grep -c` on the diff: 0). It rewrites one test assertion and removes none: `PartnerConnect.search.test.tsx`, the search-failure test, from `toHaveTextContent("Couldn't search")` to an exact comparison of the element's text with the whole sentence. Nothing is narrowed: the element is still found by `getByTestId('partner-search-error')`, the whole sentence opens with the old words, and the `partner-search-empty` absence check on the next line is unchanged; two breaks in Implementation Notes (the element absent, the opening words changed) show the old checks still fail it. The reason is recorded here because a loop commit's message is fixed.

## Design Notes

Breaks for the INV-7 proofs, one at a time, each expected to turn red the test named:

| Break (temporary, never committed) | Test that must fail |
| --- | --- |
| `PartnerView.tsx:166`: `isOnline={isOnline}` becomes `isOnline={true}` | AUTH-21 |
| `PartnerConnect.tsx:239`: drop " Check your connection and try again." | AUTH-22 |
| `PartnerConnect.tsx:259`: remove the word "Pending"; then, separately, line 256: remove the `Sent {…}` date | AUTH-23 sent row (once per break) |
| `PartnerConnect.tsx:77`: remove `setSearchQuery('')` | AUTH-23 box emptied |
| `PartnerConnect.tsx`: add `<button type="button">Withdraw</button>` to the sent row | AUTH-23 no withdraw |
| `partnerSlice.ts:407`: remove `await get().loadPendingRequests()` from `declinePartnerRequest` | AUTH-26 |
| `PartnerConnect.tsx`: `setPartnerError('Declined')` after the `await` in `handleDeclineRequest` | AUTH-26, at the no-error-line check |

AUTH-21 on the real store: call `setOnline(false)` before `store().clearAuth()` and `store().setAuthUser(USER)`, so the store's `syncStatus.isOnline` and the slice's own online check agree, with `clearCopies()` leaving nothing saved. Reset to `setOnline(true)` in `beforeEach`, as the fixture's comment asks.

AUTH-23's date: the app formats it in the device's locale, so the expected text is built from the fixture's own `created_at` (`new Date(created_at).toLocaleDateString()`), as `InteractionHistory.test.tsx:126` does. The fixture's date is not today, so today's date or no date fails.

AUTH-23 no withdraw lists controls by role inside the sent list, so any button or link fails it whatever it is called; the received list in the same render must give exactly Accept and Decline, which shows the query can see a row's buttons.

AUTH-26's order: find the received row, tap `decline-request-<id>`, wait for the service's decline call with that id, wait for `received-requests-list` to leave, and only then check that `partner-connection-error` is absent.

Whole sentences are compared exactly (`textContent` with `toBe`), so a shortened or longer sentence fails where `toHaveTextContent` would accept any text containing it.

Keep the per-file `makeState()` and service mocks rather than sharing them: `vi.mock` is hoisted per file and each existing file already carries its own. The new file needs one literal received request, not a second builder.

## Verification

**Commands:**
- `npx vitest run src/components/PartnerView tests/unit/api` -- expected: every file passes, the five new tests and the tightened one included
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: exit 0
- `git status --short` -- expected: only `PartnerView.linking.test.tsx` (new), `PartnerConnect.requests.test.tsx`, `PartnerConnect.search.test.tsx` and this plan
- `wc -l src/components/PartnerView/__tests__/PartnerView.linking.test.tsx src/components/PartnerView/__tests__/PartnerConnect.requests.test.tsx src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx` -- expected: each under 1,000
- `git diff --quiet HEAD -- src/components/PartnerView/PartnerView.tsx src/components/PartnerView/PartnerConnect.tsx src/stores/slices/partnerSlice.ts` -- expected: exit 0 (no break left behind)

## Auto Run Result

Status: built

**Summary.** The six "Missing" lines of the trace's partner-linking items (AUTH-21, AUTH-22, AUTH-23 x3, AUTH-26) each have a test now: five new component tests and one tightened assertion, plus a second Decline test the review asked for. Every one passes on the untouched app and fails with its behaviour broken; both runs are in Implementation Notes. No existing test already covered a line (E17-REQ-31), and the app matches the trace on all six, so nothing went to the ledger (E17-REQ-32). No app file changed (INV-1).

**Files changed.**
- `src/components/PartnerView/__tests__/PartnerView.linking.test.tsx` (new, 207 lines, 3 tests) -- the Partner tab on the real store: the offline load-error card with nothing saved, Decline taking the row away with no error line, and Decline leaving another request listed.
- `src/components/PartnerView/__tests__/PartnerConnect.requests.test.tsx` (68 to 105 lines) -- two tests: a sent row reads "Pending" with its date; a sent row has no button or link.
- `src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx` (177 to 197 lines) -- the search-failure sentence compared whole, and one test: the email box is empty after a send.
- this plan.

**Review findings.** One quick review pass, 4 findings, all low, all patched (patched counts: high 0, medium 0, low 4): the second Decline test, the wait for sign-out's deletes, the two imported ids, the file header comment. None deferred, none rejected.

**Follow-up review recommendation:** false. No high and no medium entry was patched.

**Verification performed (after the patches).**
- `npx vitest run src/components/PartnerView tests/unit/api` -- 33 files, 684 tests passed.
- `npm run typecheck` -- exit 0. `npm run lint` -- exit 0.
- `npm run test:unit` -- exit 0, 345 files, 6,545 tests passed.
- `wc -l` -- 207, 105 and 197 lines; `grep -c setTimeout` 0 in each.
- `git diff --quiet HEAD -- src/components/PartnerView/PartnerView.tsx src/components/PartnerView/PartnerConnect.tsx src/stores/slices/partnerSlice.ts` -- exit 0.
- The Playwright command of the story was not run: `tests/e2e/partner/partner-connect.spec.ts` is unchanged, and the story runs it only if the spec changes.
- Matrix test audit: each of the six E17-REQ-23 rows has a covering test that ran and passed in the runs above.

**Residual risks.** None that names a defect. Every execution task is ticked.
