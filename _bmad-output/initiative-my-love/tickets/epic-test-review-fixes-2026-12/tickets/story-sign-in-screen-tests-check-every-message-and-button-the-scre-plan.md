---
title: 'Sign-in screen tests check every message and button the screen has'
type: chore
ticket: '13'
created: '2026-12-03'
status: done
baseline_revision: 'd7683ce621764c5c7379146f1243b6a80babafac'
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
deferred:
  - summary: >-
      A typed password under 6 characters never shows the sign-in screen's own message: the field's minimum-length rule stops the form first, so the trace's AUTH-02 line stays open.
    evidence: |-
      Measured on 2026-12-03 at `d7683ce6` with Playwright's Chromium and WebKit against `npx vite --mode test` at 390x844: with a valid email and the password `12345` typed key by key, "Sign in" is enabled, a click sends no request to `/auth/v1/token`, and `login-error` never appears (count 0). The password field reports `validity.tooShort = true` and the browser shows its own bubble (Chromium: "Please lengthen this text to 6 characters or more (you are currently using 5 characters)."; WebKit: "Use at least 6 characters").
      Cause: `src/components/LoginScreen/LoginScreen.tsx:359` gives the password field `minLength={6}`, so the browser refuses the submit before `handleSubmit` runs and the branch at lines 170-173 (`setError('Password must be at least 6 characters')`) is not reached by typing. It is reached only when the value was put in by a script (a browser counts a field as too short only after a person's own edit), which is UNVERIFIED for password managers.
      The trace's AUTH-02 says a password under 6 characters "shows 'Password must be at least 6 characters'". The app differs: a person sees the browser's bubble instead. "Nothing is sent" holds. Under E17-REQ-32 story 17.13 adds no test for this line and leaves it open; a component test could reach the branch only through a raw form submit, a state a typing person cannot produce.
      Not fixed here: INV-1 keeps this story to test files. A fix is an app choice: drop `minLength` (and `noValidate` or not) so the app's own message shows, or delete the unreachable branch and reword the trace line. DW-290 (done 2026-09-26, archived) named the same branch as "probably unreachable for typed input"; the code was left as it is.
    location: >-
      src/components/LoginScreen/LoginScreen.tsx:359
    severity: low
---

<intent-contract>

## Intent

**Traces:** E17-REQ-18, E17-REQ-31, E17-REQ-32, INV-1, INV-2, INV-5, INV-6, INV-7

**Problem:** The whole-app trace lists 7 "Missing" lines for the sign-in screen (AUTH-01: 1, AUTH-02: 5, AUTH-04: 1): messages and one state the screen can show that no test reads, and nothing proves the screen has no reset-password control.

**Approach:** Add one component test file that pins 6 of the 7 lines against the real `LoginScreen` with the sign-in service mocked, and prove each test red with its behaviour broken. The seventh line (the short-password message) is not tested: the app differs from the trace there, so it goes to the ledger and stays open (E17-REQ-32).

## Boundaries & Constraints

**Always:**
- INV-1: change only test files and this plan. `src/components/LoginScreen/LoginScreen.tsx` is edited only for a proof's temporary break and is byte-identical to the baseline when the work ends.
- INV-2: a needed change outside test files is recorded in this plan's `deferred` list, never made.
- INV-5: no existing assertion is rewritten or removed.
- INV-6: no changed test file passes 1,000 lines or waits on a fixed `setTimeout` pause.
- INV-7: every added test fails while the behaviour it names is broken; the red run and the green run after restoring are both recorded in Implementation Notes.
- An absence, disabled or "enabled again" check runs only after a positive signal that the action finished (the error box found).
- A console spy is asserted with `toHaveBeenCalledWith` and the logged message, never a bare `toHaveBeenCalled()`.

**Never:**
- No test for the short-password message, and no raw `fireEvent.submit` to reach it.
- No change to any other test file's assertions, to app code, or to the trace file.
- No `prettier --write`; match the surrounding style by hand at 100 columns.
- Sign-out and account-change tests belong to story 17.14, Partner linking to 17.16.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E17-REQ-18 (AUTH-01) | No reset control | Screen rendered signed out; then again with a sign-in error showing | The buttons are exactly "Sign in" and "Continue with Google", there is no link, and no text matches forgot/reset password | No error expected |
| E17-REQ-18 (AUTH-02 disabled) | Disabled until filled | Both fields empty; email only; password only; both filled | "Sign in" disabled in the first three, enabled in the fourth | No error expected |
| E17-REQ-18 (AUTH-02 unconfirmed) | Unconfirmed email | `signIn` resolves `{ error: { message: 'Email not confirmed' } }` | The error box reads exactly "Please confirm your email before signing in." | Shown in `login-error` |
| E17-REQ-18 (AUTH-02 own message) | Any other service failure | `signIn` resolves an error with another message (for example "Request rate limit reached") | The error box reads exactly that message | Shown in `login-error` |
| E17-REQ-18 (AUTH-02 thrown) | Sign-in call throws | `signIn` rejects with an `Error` | The error box reads exactly "An unexpected error occurred. Please try again."; `console.error` was called with `'[LoginScreen] Unexpected error:'` and that error; "Sign in" is enabled again | Shown in `login-error` |
| E17-REQ-18 (AUTH-04) | Google redirect cannot start | `signInWithGoogle` resolves an error whose `code` is not `native_auth_unavailable` | The error box reads exactly "Failed to initiate Google sign-in. Please try again."; the Google button reads "Continue with Google" and is enabled | Shown in `login-error` |
| E17-REQ-32 (AUTH-02 short password) | App differs from the trace | A typed 5-character password | No test added; the `deferred` entry above is the record and the line stays open | n/a |

</intent-contract>

## Code Map

- `src/components/LoginScreen/LoginScreen.tsx` -- the screen under test; READ-ONLY except for temporary proof breaks. Submit button `disabled` at line 367 (`isLoading || isGoogleLoading || !email || !password`); message mapping at 182-188 (`Invalid login credentials`, `Email not confirmed`, else the service's own `message`); thrown-failure catch at 210-212; Google branch at 228-238 (`'cancelled'`, `NATIVE_AUTH_UNAVAILABLE`, else "Failed to initiate…", each followed by `setIsGoogleLoading(false)`). Test ids: `login-error` (role `alert`), `submit-button`, `google-signin-button`, `password-input`. The screen has two `<button>`s and no `<a>`.
- `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx` -- the pattern to copy: `vi.hoisted` `actions` with `signIn` and `signInWithGoogle`, `vi.mock('../../../api/auth/actionService', …)`, `afterEach` with `cleanup()`, `clearSignOutNotice()` and `vi.clearAllMocks()`, fields found by `getByRole('textbox', { name: 'Email' })` and `getByLabelText('Password')`, `userEvent.setup()`. Do not edit it.
- `src/components/LoginScreen/__tests__/LoginScreen.signingIn.test.tsx`, `tests/unit/components/LoginScreen.callbackNotice.test.tsx` -- the screen's other tests; neither covers a line of this story. Do not edit them.
- `src/api/auth/actionService.ts:11-48` -- the real `signIn` catches every failure and returns it as `error`, so a rejecting `signIn` is the component's own guard, tested at the component's boundary as `LoginScreen.callbackNotice.test.tsx:102` does for the no-session, no-error answer. Lines 208-235: the real `signInWithGoogle` returns the caught error object.
- `vitest.config.ts` -- environment `happy-dom`; `src/**/*.test.tsx` is included.

Existing coverage check (E17-REQ-31), read on 2026-12-03: none of the 7 Missing lines has a test. The three files above assert the email-shape message, the wrong-credentials message, the Google pending label, the closed-sheet return, the update message and the `signingIn` state only.

## Tasks & Acceptance

**Execution:**
- [x] `src/components/LoginScreen/__tests__/LoginScreen.messages.test.tsx` -- create it with one test per matrix row 1 to 6 (six tests), mocking `actionService` as the kit test does -- the kit file is about the style kit; these are the screen's messages and controls, a separate subject
- [x] `src/components/LoginScreen/LoginScreen.tsx` -- for each break in Design Notes: make it, run `npx vitest run src/components/LoginScreen`, record the failing test and its message, restore with `git checkout -- src/components/LoginScreen/LoginScreen.tsx`, run again green -- INV-7; never commit a break
- [x] this plan, `## Implementation Notes` -- write the table of the 7 Missing lines: each with its test name, its break, its red run and its green run, or (short password) its ledger record -- the story's Verify asks for exactly this list

**Acceptance Criteria:**
- E17-REQ-18: WHEN `npx vitest run src/components/LoginScreen` runs on the finished tree, the run shall pass with the six new tests among its results.
- INV-7: WHEN a break of Design Notes is in place, the test named for it shall fail, and the plan shall hold that red run and the green run after the restore.
- INV-1: WHEN the work ends, `git status --short` shall list only the new test file and this plan.
- E17-REQ-31: The plan shall state, for each of the 7 Missing lines, the new test that covers it or why none was added.
- E17-REQ-32: The plan's `deferred` list shall hold the short-password entry, and no test shall assert "Password must be at least 6 characters".

## Implementation Notes

### Built 2026-12-03

Files touched: `src/components/LoginScreen/__tests__/LoginScreen.messages.test.tsx` (new, 162 lines, six tests, no fixed pause) and this plan. Nothing else changed: `git status --short` lists those two, and `git diff --quiet HEAD -- src/components/LoginScreen/LoginScreen.tsx` reports no difference from the baseline `d7683ce6` (INV-1, INV-6). No existing test file was edited (INV-5).

Context read: the trace file is 7,212 lines (797 KB), so it was read in part: the header and Coverage Summary (lines 192-245) and the whole Detailed Mapping of AUTH-01, AUTH-02 and AUTH-04 (lines 557-627 and 663-694). The other 166 items were not read.

All six tests are in `describe('LoginScreen messages and controls')`. Every run below is `npx vitest run src/components/LoginScreen` (3 files, 29 tests: 20 kit, 3 signingIn, 6 new).

**The 7 Missing lines**

| Missing line (trace) | Test | Break in `LoginScreen.tsx` (temporary, never committed) | Red run | Green run |
| --- | --- | --- | --- | --- |
| AUTH-01: no forgot/reset password control | "offers Sign in and Continue with Google and no way to reset a password" | `<button type="button">Forgot password?</button>` added in the card, after the form | 1 failed, 28 passed: "expected [ 'Sign in', 'Forgot password?', …(1) ] to deeply equal [ 'Sign in', 'Continue with Google' ]" | 29 passed |
| AUTH-01 (same line) | the same test | `<a href="/reset-password">Reset password</a>` added in the card, after the form | 1 failed, 28 passed: "expected [ <a href="/reset-password"></a> ] to deeply equal []" | 29 passed |
| AUTH-02: "Sign in" disabled while either field is empty | "keeps Sign in disabled until both fields are filled" | Line 367: `\|\| !email \|\| !password` dropped | 1 failed, 28 passed: "Received element is not disabled", at the both-fields-empty check (test file line 85) | 29 passed |
| AUTH-02: under-6-characters password message | none (E17-REQ-32) | n/a | n/a | n/a |
| AUTH-02: unconfirmed-email message | "tells an unconfirmed address to confirm its email" | Line 185 reworded to "Check your inbox to confirm your email." | 1 failed, 28 passed: "expected 'Check your inbox to confirm your emai…' to be 'Please confirm your email before sign…'" | 29 passed |
| AUTH-02 (same line) | the same test | The `Email not confirmed` branch (lines 184-185) deleted | 1 failed, 28 passed: "expected 'Email not confirmed' to be 'Please confirm your email before sign…'" | 29 passed |
| AUTH-02: the sign-in service's own message | "shows the sign-in service's own message for any other failure" | Line 187: `result.error.message` replaced with `'Sign-in failed. Please try again.'` | 1 failed, 28 passed: "expected 'Sign-in failed. Please try again.' to be 'Request rate limit reached'" | 29 passed |
| AUTH-02: "An unexpected error occurred. Please try again." | "shows the unexpected-error message and frees Sign in when sign-in throws" | Line 212 reworded to "Something went wrong. Please try again." | 1 failed, 28 passed: "expected 'Something went wrong. Please try agai…' to be 'An unexpected error occurred. Please …'" | 29 passed |
| AUTH-04: "Failed to initiate Google sign-in. Please try again." | "says the Google sign-in could not start and frees the Google button" | Line 235 reworded to "Google sign-in is not working right now." | 1 failed, 28 passed: "expected 'Google sign-in is not working right n…' to be 'Failed to initiate Google sign-in. Pl…'" | 29 passed |
| AUTH-04 (same line) | the same test | The `setIsGoogleLoading(false)` at line 237 deleted | 2 failed, 27 passed: the new test, "Expected element to have text content: Continue with Google" (test file line 159), and the existing kit test "tells an app without the Google sign-in sheet to update" (`LoginScreen.kit.test.tsx:255`, `toBeEnabled`) | 29 passed |

The short-password line: no test was added and none asserts "Password must be at least 6 characters" (`grep -c` in the new file: 0). The app differs from the trace there (the field's `minLength={6}` stops a typed short password before the screen's own check), so the record is this plan's `deferred` entry and the trace line stays open (E17-REQ-32).

Existing coverage (E17-REQ-31): none of the 7 lines had a test before this story, as the Code Map's check says, so no line is recorded as already covered. One overlap showed up in the red runs: line 237 serves both Google failure branches, so the kit test for the app-needs-an-update message already failed when that line was deleted. It does not read the "Failed to initiate…" sentence or the button's label, which the new test does.

**Where a break turned more than the named test red.** Design Notes expected each break to fail only its own test. Two did more, both for a reason in the code, not a fault in a test: deleting line 237 (above), and the extra "stays loading" break below.

**Extra breaks, beyond Design Notes,** each proving one assertion the table's breaks do not reach on their own:

| Assertion proved | Break | Red run |
| --- | --- | --- |
| AUTH-01, the second pass, once an error shows | `{error && <a href="/reset-password">Reset password</a>}` after the form | 1 failed, 28 passed: the AUTH-01 test, "expected [ <a href="/reset-password"></a> ] to deeply equal []" |
| AUTH-01, the forgot/reset wording check | `<p>Forgot your password? Ask your partner.</p>` after the form (text, not a control) | 1 failed, 28 passed: the AUTH-01 test, "expected 'My LoveWelcome back — sign in to cont…' not to match /forgot\|reset/i" |
| Disabled with the email filled and the password empty | Line 367: only `\|\| !password` dropped | 1 failed, 28 passed: the disabled test, "Received element is not disabled" at test file line 89 |
| Disabled with the password filled and the email empty | Line 367: only `\|\| !email` dropped | 1 failed, 28 passed: the disabled test, "Received element is not disabled" at test file line 95 |
| Thrown failure, the logged message | Line 211 reworded to `'[LoginScreen] Sign-in threw:'` | 1 failed, 28 passed: the thrown test, "expected "error" to be called with arguments: [ …(2) ]" |
| Thrown failure, the button reads "Sign in" again | `setSubmitting(false)` removed from the `finally` | 2 failed, 27 passed: the thrown test ("Expected element to have text content: Sign in"), and the AUTH-01 test, whose second pass then lists the button as 'Signing in...' |
| Thrown failure, the button is enabled again | `setPassword('')` added to the `catch` | 1 failed, 28 passed: the thrown test, "Received element is not enabled" at test file line 145 |
| Google failure, the button is enabled again | `setSubmitting(true)` added after line 237 | 2 failed, 27 passed: the new test ("Received element is not enabled", test file line 160) and the same kit test as above (`LoginScreen.kit.test.tsx:255`) |

How the runs went: 17 breaks, one at a time. After each, `git checkout -- src/components/LoginScreen/LoginScreen.tsx` restored the file and `git diff --quiet` confirmed it matched the baseline before the next break. The green run (3 files, 29 passed) was taken before the first break, after the last one, and again after the one late edit below; it was not repeated between breaks, where the tree was identical to the one already seen green.

One late edit: the thrown-failure test's title was shortened from "…when the sign-in call throws" to "…when sign-in throws" to keep its line within 100 columns. Its four breaks were run again under the new title, with the same results as above.

Choices made while building:

- The answers mocked are ones the real service can give: "Email not confirmed" and "Request rate limit reached" are the sign-in server's own messages. For the Google row, `src/api/auth/actionService.ts:231-234` returns whatever starting the redirect threw, so the test resolves an `Error` with no `code`.
- Each error message is compared whole (`textContent` with `toBe`), so a longer or reworded sentence fails, where `toHaveTextContent` would accept any sentence containing it.
- The disabled test checks each field's value before each `toBeDisabled`, and the two "enabled again" checks run after the error box is found, so no absence or disabled check runs before the action has finished.
- `console.error` is silenced only in the thrown-failure test and asserted with `toHaveBeenCalledWith`; `vitest.config.ts` (`restoreMocks: true`) puts the spy back before the next test.

Whole-suite checks: `npm run typecheck` exit 0, `npm run lint` exit 0, `npm run test:unit` exit 0 (341 files, 6,531 tests passed). These three ran before the title was shortened; after it, `npx eslint` on the new file exited 0, `npx tsc -p tsconfig.test.json --noEmit` printed no error, and the `LoginScreen` run was green.

Not done here, on purpose: AGENTS.md asks for a deferred finding to go into `_bmad-output/initiative-my-love/deferred-work.md` in the same change, and this plan's INV-1 and its acceptance check (`git status --short` lists only the test file and this plan) keep the builder out of that file. The short-password finding is in this plan's `deferred` list only, for the loop to carry to the ledger.

## Plan Change Log

## Review Triage Log

### 2026-12-03 — Review pass
- verdicts: 4 findings — high 0, medium 0, low 3, false 1, maybe-false 0
- findings:
  - `[false]` `[reject]` The thrown-failure test (`LoginScreen.messages.test.tsx:130-146`) makes `signIn` reject, which the real `signIn` cannot do, so it breaks "mock only answers the server can return" and E17-REQ-32 should leave the line open — the facts are right (`src/api/auth/actionService.ts:12-47` returns every failure as `error`), but no requirement is unmet and no rule broken. E17-REQ-18's line asks for exactly this stimulus ("a sign-in call that throws"), and the screen does show the stated sentence for it, so the app does not differ from the trace item and E17-REQ-32 does not apply; the short-password line is different, because there the stated input (a typed short password) gives a different result on screen. `signIn` is the screen's own in-app boundary, not a server answer, and the test's comment says the rejection is the screen's guard, as `tests/unit/components/LoginScreen.callbackNotice.test.tsx:102` does for the no-session, no-error answer. Nothing changed.
  - `[low]` `[reject]` The `deferred` entry's last paragraph misreports DW-290 and offers "delete the unreachable branch", which DW-290 already settled against — true: `deferred-work-archive.md` records DW-290 as "kept, not dead … a value set by script (as a password manager or autofill can) skips it and reaches the branch, which then shows the message. The branch stays." The fix edits this plan, so it is rejected as a patch and the wrong statement is corrected under `## Corrections` (the plan-corrections rule). The ledger keeps about the first 1,000 characters of an entry's evidence (measured on DW-670 to DW-674: 1,002 to 1,011), which end before the wrong paragraph, so the filed entry does not carry it.
  - `[low]` `[reject]` The table's "Green run" column reads "29 passed" for every break, but the builder ran green only before the first break, after the last and after the title edit — true, as "How the runs went" itself says. No defect in the code or the tests. The record is corrected under `## Corrections`, and the main session then ran all 17 breaks again, each followed by a restore and its own green run: every break red on the test named, every restore `29 passed`.
  - `[low]` `[reject]` "Where a break turned more than the named test red" says two breaks did, and the tables record three with "2 failed, 27 passed" — true (line 237 deleted; `setSubmitting(false)` removed; `setSubmitting(true)` added after line 237). A wrong count in the plan's record; corrected under `## Corrections`.
- lists the persistent facts ask for: the diff adds no `eslint-disable` comment (`grep -c` on the diff: 0) and rewrites or removes no test assertion or set-up (the diff has no removed line; its two files are new).

## Design Notes

Breaks for the INV-7 proofs, one at a time, each expected to turn red only the test named:

| Break in `LoginScreen.tsx` | Test that must fail |
| --- | --- |
| Add `<button type="button">Forgot password?</button>` inside the card | AUTH-01 |
| Add `<a href="/reset-password">Reset password</a>` inside the card (an `<a>` needs `href` to be a link) | AUTH-01 |
| Line 367: drop `\|\| !email \|\| !password` | disabled until filled |
| Line 185: reword the unconfirmed message; then, separately, delete the `Email not confirmed` branch | unconfirmed email |
| Line 187: replace `result.error.message` with a fixed sentence | service's own message |
| Line 212: reword the thrown-failure message | thrown failure |
| Line 235: reword "Failed to initiate…"; then, separately, delete the `setIsGoogleLoading(false)` at line 237 | Google redirect cannot start |

AUTH-01 lists controls by role (`getAllByRole('button')` names, `queryAllByRole('link')`), so any new control fails it, whatever it is called; the forgot/reset text check names the trace's words. It runs on the idle screen and again once a wrong-credentials error shows, the usual place for a reset link.

Keep repeating the three-line `actions` mock rather than sharing it: `vi.mock` is hoisted per file, and the two existing files already each carry their own.

## Verification

**Commands:**
- `npx vitest run src/components/LoginScreen` -- expected: 3 files pass, the six new tests included
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: exit 0
- `git status --short` -- expected: only `LoginScreen.messages.test.tsx` (new) and this plan
- `wc -l src/components/LoginScreen/__tests__/LoginScreen.messages.test.tsx` -- expected: under 1,000

## Corrections

- 2026-12-03: the `deferred` entry's last paragraph says of DW-290 only that "the code was left as it is", and offers "delete the unreachable branch and reword the trace line" as a fix. Wrong on both: DW-290's resolution (`deferred-work-archive.md`) is "kept, not dead": a Playwright check then showed typed, pasted and `fill()` values are stopped by the field's minimum-length rule, but a value put in by a script (as a password manager or autofill can) skips it and reaches the branch, which shows the message, so the branch stays. The branch is unreachable for a typing person only, and the fixes are to reword the trace line (a typed short password gets the browser's own bubble; the app's sentence shows only for a value a script put in) or, as an app choice, to drop `minLength` so the app's sentence shows for typed input too.
- 2026-12-03: the "Green run" column of "The 7 Missing lines" reads "29 passed" on every row, but the builder ran green only before the first break, after the last and after the title edit. Right: the main session ran all 17 breaks again after the review (the 9 of Design Notes and the builder's 8 extras), each as break, `npx vitest run src/components/LoginScreen`, restore, the same command again. Every break: exit 1 with the test named in the tables failing (14 breaks `1 failed | 28 passed`, 3 breaks `2 failed | 27 passed`); every restore: exit 0, `29 passed (29)`. `git diff --quiet HEAD -- src/components/LoginScreen/LoginScreen.tsx` reported no difference at the end.
- 2026-12-03: "Where a break turned more than the named test red" says two breaks did. Right: three. Deleting `setIsGoogleLoading(false)` at line 237 and adding `setSubmitting(true)` after it each also fail the kit test "tells an app without the Google sign-in sheet to update"; removing `setSubmitting(false)` from the `finally` (the break the paragraph calls "stays loading") also fails the AUTH-01 test.

## Auto Run Result

Status: built

**Summary.** Tests only. Six of the 7 Missing lines of AUTH-01, AUTH-02 and AUTH-04 each have a component test that passes and was seen to fail with its behaviour broken: the screen's only controls are "Sign in" and "Continue with Google" with no reset wording; "Sign in" is disabled until both fields are filled; the unconfirmed-email sentence; the sign-in service's own message; the unexpected-error sentence for a call that throws; and the Google "Failed to initiate…" sentence with the button free again. The seventh line stays open by E17-REQ-32: a typed password under 6 characters never shows the app's sentence, because the browser's own minimum-length bubble stops the form first (measured in Chromium and WebKit); it is in `deferred` for the ledger and has no test.

**Files changed.**
- `src/components/LoginScreen/__tests__/LoginScreen.messages.test.tsx` -- new, 162 lines, six tests of the sign-in screen's controls and failure sentences.
- this plan.

**Review.** Quick lens, 4 findings: 0 patched, 0 deferred, 4 rejected. Rejected: the thrown-failure test mocks a rejection the real `signIn` never gives (false: the ticket asks for exactly that stimulus and the screen shows the stated sentence, so nothing is unmet); and three true findings about this plan's own record, which name no defect in the code and are corrected under `## Corrections` (the DW-290 misreport, the per-break green runs, the count of breaks that failed a second test). Patched counts by verdict: high 0, medium 0, low 0. Follow-up review recommended: false.

**Deferred (1 item in `deferred`).** The short-password line of AUTH-02 (low, E17-REQ-32), written at planning from the browser measurement.

**Verification, run by the main session.**
- `npx vitest run src/components/LoginScreen`: 3 files, `29 passed (29)` (20 kit, 3 signingIn, 6 new).
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:unit`: exit 0 (341 files).
- All 17 breaks re-run after the review, each red on its named test and green after the restore (see Corrections).
- `git status --short`: the new test file and this plan only (INV-1). `LoginScreen.tsx` is identical to the baseline.
- `wc -l`: the new file is 162 lines; no line passes 100 columns; no fixed pause (INV-6). No existing assertion changed (INV-5).

**Residual risks.**
- The short-password line stays open until the trace line is reworded or the app drops `minLength`; filed through `deferred`.
