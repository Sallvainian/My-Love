---
title: 'Component and Daily API unit tests hold at any hour and pin what they name'
type: chore
ticket: 6
created: '2026-12-03'
status: done
baseline_revision: '147075c109b365ee4b41506b244b9c609d49f3c1'
route: oneshot
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - _bmad-output/test-artifacts/test-review/verified-findings-2026-12-02.md
warnings: []
deferred:
  - summary: >-
      Three checks in Settings.eventPages.test.tsx recompute daysFromToday() after the fixture was built, so they fail on a working app when a run crosses local midnight.
    evidence: |-
      src/components/Settings/__tests__/Settings.eventPages.test.tsx. The file's beforeEach seeds `events: [makeEvent()]`, whose date is `daysFromToday(10)` read at that moment (settingsPageKit.tsx:46). Line 229 ("opens from its Dates row titled with the event...") later asserts the Date row against `formatListDate(daysFromToday(10), new Date())`, and line 747 ("is a date field holding the saved date...") asserts the field's value against `formatDateISO(daysFromToday(10))`; in the same test line 758 recomputes `daysFromToday(-30)` after reading it at line 750 for the save. When local midnight falls between the first read and the later one, the test expects a day later than the page shows and fails with the app right. This is the same defect as section F item 4's old line 312 (verified-findings-2026-12-02.md), which story 17.6 showed failing under a faked clock; these three lines were read, not run under one. The window is the time from beforeEach to the assertion, once a day. Not fixed in story 17.6: the story names seven findings and their narrowest fixes, and item 5 pins only "counts today as upcoming" in this file. Found by the story's review, present before it. Fix: pin `Date` in the file's beforeEach (`vi.useFakeTimers({ toFake: ['Date'] })` and `vi.setSystemTime`), as Settings.dates.test.tsx now does; the file's afterEach already restores real timers. The file is 983 lines, so the fix has room for two or three lines. No open ledger entry names this file (searched deferred-work.md for "eventPages" and "daysFromToday").
    location: >-
      src/components/Settings/__tests__/Settings.eventPages.test.tsx:229
    severity: low
---

<intent-contract>

## Intent

**Traces:** E17-REQ-14, E17-REQ-15, E17-REQ-16, E17-REQ-17, INV-1, INV-2, INV-3, INV-4, INV-5, INV-6

**Problem:** Seven findings of section F of the checked findings hold in six unit test files under `src`. Five component tests (items 1 to 5) read the real clock twice, once for the fixture or the expected value and once inside the app, and fail on a working app when local midnight or a minute change falls between the two reads. Seven Daily API "bounds the request" sites (item 8) accept any `AbortSignal`, so they pass with a signal that never aborts, and the `fetchDailyDay` and `fetchCoupleStreak` error tests (item 9) accept any `AccountDataError`, so they pass with `if (error) throw error` removed.

**Approach:** In the six test files only: fake only `Date` at a fixed moment in each test of items 1 to 5, assert literal dates in items 1 to 4, and restore real timers when each test ends; at each of the seven item 8 sites assert that the request carries the very signal `AbortSignal.timeout` gave for `REQUEST_TIMEOUT_MS`; in the two item 9 tests assert the error's class, its name and its code `transport`. Prove items 1 to 5 by the old test failing under a faked clock moved across the finding's boundary with app code untouched (no demonstration test kept), and items 8 and 9 by breaking the app once per site (red) and restoring it (green); record every run here. `setTimeout` stays real in every file, the three item 9 sites the source lists as already guarded (272, 327, 762) stay as they are, and no changed file passes 1,000 lines.

</intent-contract>

## Implementation Notes

Oneshot: about 50 changed lines in six test files, each a mechanical edit the source names (a clock pin, a literal, a stricter assertion). The work is in the proofs, not the code.

Findings read against the code at `147075c109b365ee4b41506b244b9c609d49f3c1`; all seven still hold, so E17-REQ-17 records nothing:

- Item 1, `src/components/love-notes/__tests__/NoteReply.test.tsx:125`: the fixture reads `formatDateISO(new Date())`, and `NoteReplyBox.tsx:99` reads the clock again on the click. No clock is pinned in the file.
- Item 2, `src/components/love-notes/__tests__/NoteReplyBox.keepPlace.test.tsx:41`: the same two reads; `afterEach` is `reset` only.
- Item 3, `src/components/Settings/__tests__/Settings.datePages.test.tsx:364`: the test's own `new Date()` against `DatePages.tsx:148`'s `max`, cut to the minute. The test sits outside the pinned block at 467; `afterEach` (185) already restores real timers.
- Item 4, `src/components/Settings/__tests__/Settings.dates.test.tsx`: `daysFromToday()` fixtures (253 to 256, 503) against `DatesPage.tsx:198`'s `new Date()` on every render, and line 312 recomputes `daysFromToday(3)` after the fixture. No clock pinned; `afterEach` (169) does not restore timers. `pagination()` already names `todayISO: '2026-11-03'`.
- Item 5, `src/components/Settings/__tests__/Settings.eventPages.test.tsx:309`: `daysFromToday(0)` against `EventPages.tsx:238`; `afterEach` (200) already restores real timers.
- Item 8, `src/api/__tests__/dailyQuestionApi.test.ts`: seven sites assert `toHaveBeenCalledWith(expect.any(AbortSignal))` (97, 149, 244, 311, 462, 698, 854), one for each `.abortSignal(requestTimeout())` in `dailyQuestionApi.ts` (187, 205, 231, 255, 334, 382, 423). `REQUEST_TIMEOUT_MS` and `requestTimeout` are in `src/services/accountDataError.ts:101-105`. `vitest.config.ts` sets `restoreMocks: true`, so a spy made inside a test is gone before the next.
- Item 9, same file, 116 and 168: `rejects.toBeInstanceOf(AccountDataError)` only. `AccountDataError` sets `name` (`accountDataError.ts:38`).

Decisions:

- Item 8 compares the signal by identity (`toBe`), as `tests/unit/services/accountDataApis.test.ts:141-145` does. `toHaveBeenCalledWith` compares by structure, and two different `AbortSignal` objects have no own fields to tell them apart.
- Item 8 uses one helper in the file for the two assertions, called at the seven sites, so the seven cannot drift and the file grows by about 12 lines, not 14 (it starts at 980).
- Item 9 keeps the old class check and adds the name and code (INV-5).
- Item 4 pins the clock for the whole file at 2026-11-03 12:00, as the source names; the fixtures keep `daysFromToday()`, which the pin makes fixed, and line 312 becomes a literal.

### Built 2026-12-03

Files changed, all test files (INV-1); no app change was needed (INV-2):

| File | Change | Lines before | Lines after |
| --- | --- | --- | --- |
| `src/components/love-notes/__tests__/NoteReply.test.tsx` | Item 1: `Date` pinned at 2026-11-05 12:00 inside the one test, the day is the literal `'2026-11-05'`, `vi.useRealTimers()` in the `tapped` block's `afterEach`; the unused `formatDateISO` import is gone | 226 | 229 |
| `src/components/love-notes/__tests__/NoteReplyBox.keepPlace.test.tsx` | Item 2: `Date` pinned at 2026-11-06 12:00 inside the one test, the day is the literal `'2026-11-06'`, `vi.useRealTimers()` in `afterEach` before `reset()`; the unused `formatDateISO` import is gone | 80 | 85 |
| `src/components/Settings/__tests__/Settings.datePages.test.tsx` | Item 3: `Date` pinned at 2026-09-25 12:00 at the top of the one test, `max` asserted as the literal `'2026-09-25T12:00'`; the unused `toLocalDateTime` import is gone. The file's `afterEach` already restored real timers | 981 | 984 |
| `src/components/Settings/__tests__/Settings.dates.test.tsx` | Item 4: `Date` pinned at 2026-11-03 12:00 in the file's `beforeEach`, `vi.useRealTimers()` in its `afterEach`, the Dinner row asserted as the literal `'Dinner, Fri 6 Nov'` | 849 | 854 |
| `src/components/Settings/__tests__/Settings.eventPages.test.tsx` | Item 5: `Date` pinned at 2026-09-25 12:00 at the top of the one test. The file's `afterEach` already restored real timers | 980 | 983 |
| `src/api/__tests__/dailyQuestionApi.test.ts` | Item 8: a pass-through spy on `AbortSignal.timeout` in the file's `beforeEach` and one helper, `expectBounded()`, called at the seven sites in place of `toHaveBeenCalledWith(expect.any(AbortSignal))`. Item 9: the two error tests keep `toBeInstanceOf(AccountDataError)` and add `toMatchObject({ name: 'AccountDataError', code: 'transport' })` | 980 | 994 |

Counts are from `wc -l`. No file passes 1,000 lines, none was split, and none waits on a fixed `setTimeout` pause (INV-6). Every pin is `vi.useFakeTimers({ toFake: ['Date'] })`, so `setTimeout` stays real in all six files. The three item 9 sites the source lists as already guarded (`fetchDailyHistory`, `fetchDailyDayById` and `submitDailyPick`'s `toBeInstanceOf` lines) are untouched.

What each rewritten assertion keeps (INV-5):

- Item 3: the old line asserted `max` equals the current minute in local time; the new one asserts the same attribute against the pinned minute.
- Item 4: the old line asserted the row's accessible name is `Dinner, ` plus the list format of the day three days out; the new one asserts the same name for the pinned day (3 November plus three days, same year, so weekday, day and month).
- Item 8: `expectBounded()` still asserts the request was given an `AbortSignal` (`toHaveBeenCalledExactlyOnceWith(expect.any(AbortSignal))`), and adds that `AbortSignal.timeout` was called exactly once with `REQUEST_TIMEOUT_MS` and that the request's signal is that very object (`toBe`). The two shared sites keep their `rpc` assertion.
- Item 9: the class check stays; the name and the code are added.
- Items 1, 2 and 5 change no assertion, only the fixture's day and the clock.

Change from the plan's first decision on item 8: the spy is made once in the file's `beforeEach`, not in each of the seven tests. With a spy line in each test the file reached exactly 1,000 lines; in `beforeEach` it is 994. The spy passes calls through and `restoreMocks: true` removes it after each test, so the other tests are unaffected (121 of 121 pass).

#### Items 1 to 5: the old test under a faked clock that crosses the boundary (INV-4)

Run before any fix, with app code untouched. Each old test got two temporary lines pinning `Date` 100 ms before the boundary ahead of the fixture read, and one moving it 100 ms past the boundary at the place the finding names. The edits were removed with `git checkout -- src/components` before the fixes were written; no demonstration test is kept. Each run is `npx vitest run <file> -t "<test name>"`.

| Item | Old test | Clock before, then moved to | Where the clock moved | Result of the old test |
| --- | --- | --- | --- | --- |
| 1 | `NoteReply.test.tsx`, "opens Daily on top of Love Notes when the day is the device's date" | 2026-11-05 23:59:59.900, then 2026-11-06 00:00:00.100 | after the render, before the click | Failed: `expected '/partner/history' to be '/daily'` |
| 2 | `NoteReplyBox.keepPlace.test.tsx`, "keeps the place before opening Daily for the device's date" | 2026-11-06 23:59:59.900, then 2026-11-07 00:00:00.100 | after the render, before the click | Failed: `expected '/partner/history' to be '/daily'` |
| 3 | `Settings.datePages.test.tsx`, "opens from the Date row with one datetime-local field, in local time" | 2026-09-25 12:00:59.900, then 12:01:00.100 | after the Date page's last render, before the test's own `new Date()` | Failed: expected `max="2026-09-25T12:01"`, received `max="2026-09-25T12:00"` |
| 4 | `Settings.dates.test.tsx`, "counts an event dated today as upcoming, not past" | 2026-11-03 23:59:59.900, then 2026-11-04 00:00:00.100 | after the fixture is built, before the page renders | Failed: `Unable to find an element by: [data-testid="settings-dates-events"]` (the event moved to Past) |
| 4 | `Settings.dates.test.tsx`, "lists upcoming events soonest first, each with its date, tile and event page" | the same | after `openFull`'s fixture is built, before the page renders | Failed: expected accessible name `Dinner, Sat 7 Nov`, received `Dinner, Fri 6 Nov` |
| 5 | `Settings.eventPages.test.tsx`, "counts today as upcoming" | 2026-09-25 23:59:59.900, then 2026-09-26 00:00:00.100 | after the fixture is built, before the event page renders | Failed: `expect(received).toBeInTheDocument()`, received `null` (no Remind me group) |

The fixed tests: the story's Verify command (below) passes, 6 files and 291 tests, the same 291 tests the six files held before.

#### Items 8 and 9: red with the app broken, green restored (INV-3)

Each break was made in `src/api/dailyQuestionApi.ts`, one site at a time, the file run (`npx vitest run src/api/__tests__/dailyQuestionApi.test.ts`), and the break removed with `git checkout -- src/api/dailyQuestionApi.ts` before the next. Nothing of a break is committed.

Item 8, `.abortSignal(requestTimeout())` replaced with `.abortSignal(new AbortController().signal)`, a signal that never aborts. Each run: 1 failed, 120 passed.

| Site in `dailyQuestionApi.ts` | Test that failed | Error |
| --- | --- | --- |
| 187, `fetchDailyDay` | fetchDailyDay > bounds the request with a timeout signal | `expected "timeout" to be called once with arguments: [ 30000 ]`, number of calls 0 |
| 205, `fetchCoupleStreak` | fetchCoupleStreak > calls get_couple_streak with no arguments and bounds the request | the same |
| 231, `fetchDailyHistory` | fetchDailyHistory > calls get_daily_history with no arguments by default and bounds the request | the same |
| 255, `fetchDailyDayById` | fetchDailyDayById > bounds the request with a timeout signal | the same |
| 334, `sendDailyNudge` | sendDailyNudge > bounds the request with a timeout signal | the same |
| 382, `submitDailyPick` | submitDailyPick > bounds the request with a timeout signal | the same |
| 423, `submitWrittenQuestion` | submitWrittenQuestion > bounds the request with a timeout signal | the same |

Two more breaks, beyond what the story asks, for the two other ways the bound can be lost:

- A ten-minute timeout, `.abortSignal(AbortSignal.timeout(600_000))`, at each of the seven sites in turn: the same seven tests failed, one per run (1 failed, 120 passed), with `expected "timeout" to be called once with arguments: [ 30000 ]`, number of calls 1.
- The timeout asked for but another signal sent, `.abortSignal((requestTimeout(), new AbortController().signal))`, at line 187: "fetchDailyDay > bounds the request with a timeout signal" failed on the identity line, `expected AbortSignal{…} to be AbortSignal{…} // Object.is equality` (1 failed, 120 passed).

Item 9, `if (error) throw error;` removed:

| Site in `dailyQuestionApi.ts` | Test that failed | Error |
| --- | --- | --- |
| 188, `fetchDailyDay` | fetchDailyDay > throws on an RPC error instead of answering unlinked | expected code `transport`, received `invalid-response` ("The daily question answ…") |
| 206, `fetchCoupleStreak` | fetchCoupleStreak > throws on a PostgREST error instead of answering unlinked | expected code `transport`, received `invalid-response` ("The streak answer was n…") |

Restored: `git status` shows no change under `src/api` outside `__tests__`, and the file passes, 121 of 121.

#### Verification runs

- The story's Verify command (the six files): 6 files passed, 291 tests passed.
- `npm run typecheck`: exit 0.
- `npm run lint`: exit 0 (its first run flagged `toLocalDateTime` as unused in `Settings.datePages.test.tsx`, left by the item 3 literal; the import was removed).
- `npm run test:unit`: exit 0, 337 files and 6,488 tests passed.
- `git diff --name-only 147075c109b365ee4b41506b244b9c609d49f3c1`: the six test files and this plan.

#### Review patch, 2026-12-03

The first form of the two item 9 tests read the error with `fetchDailyDay().catch((error) => error)` and then checked its class and code. That dropped one thing the old line checked: that the call rejects (a function that answered with the error object instead of throwing it would have passed). Both tests now hold the call and assert `rejects.toBeInstanceOf(AccountDataError)` and `rejects.toMatchObject({ name: 'AccountDataError', code: 'transport' })`, so the rejection, the class, the name and the code are all checked (INV-5). The file stays at 994 lines.

Both item 9 breaks were run again on the patched tests, one at a time, each undone with `git checkout -- src/api/dailyQuestionApi.ts`:

| Site in `dailyQuestionApi.ts` | Test that failed | Run |
| --- | --- | --- |
| 188, `if (error) throw error;` removed | fetchDailyDay > throws on an RPC error instead of answering unlinked | expected code `transport`, received `invalid-response`; 1 failed, 120 passed |
| 206, `if (error) throw error;` removed | fetchCoupleStreak > throws on a PostgREST error instead of answering unlinked | expected code `transport`, received `invalid-response`; 1 failed, 120 passed |

Restored and run again after the patch: the six files, 291 of 291 passed; `npm run typecheck` exit 0; `npm run lint` exit 0; `npm run test:unit` exit 0, 337 files and 6,488 tests.

## Plan Change Log

## Review Triage Log

### 2026-12-03 — Review pass

- verdicts: 2 findings — high 0, medium 0, low 2, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` The two item 9 error tests (`dailyQuestionApi.test.ts`, `fetchDailyDay` and `fetchCoupleStreak`) no longer checked that the call rejects: `.catch((error) => error)` passes a resolved value through, so a function that answered with the error object would pass — real, read at the two tests: the old `rejects.toBeInstanceOf` did check the rejection and the rewrite did not, which INV-5 and AGENTS.md's rewritten-assertion rule forbid. Low: the named break (the throw removed) was still caught, and `npm run typecheck` rejects an error returned as the answer. Patched: both tests hold the call and assert `rejects.toBeInstanceOf(AccountDataError)` and `rejects.toMatchObject({ name: 'AccountDataError', code: 'transport' })`; both breaks re-run red, then green (Implementation Notes, Review patch).
  - `[low]` `[defer]` `Settings.eventPages.test.tsx` lines 229, 747 and 758 recompute `daysFromToday()` after the fixture was built, the same two-clock-reads defect as item 4's old line 312 — real, read at the three lines and at `settingsPageKit.tsx:46`; present before this change and outside the seven findings the story names. No open ledger entry describes it. Added to `deferred` with the fix (pin `Date` in the file's `beforeEach`).

Checks this build's rules add to every review:

- `eslint-disable` comments the diff adds: none.
- Test assertions and setup the diff rewrites or removes, each against "keep everything the old one checked": item 3's `max` line (same attribute, literal minute); item 4's Dinner row name (same name, literal day); the seven item 8 `toHaveBeenCalledWith(expect.any(AbortSignal))` lines (kept inside `expectBounded()` as exactly-once, plus the timeout value and the signal's identity); the two item 9 `rejects.toBeInstanceOf` lines (kept, after the patch above, plus name and code); the fixture day in items 1 and 2 (a literal in place of the clock's date, under a clock pinned to that date). Nothing is narrowed.
- Exposures the plan names: none, and the review patch changes no timing.

## Verification

**Commands:**
- `npx vitest run src/components/love-notes/__tests__/NoteReply.test.tsx src/components/love-notes/__tests__/NoteReplyBox.keepPlace.test.tsx src/components/Settings/__tests__/Settings.datePages.test.tsx src/components/Settings/__tests__/Settings.dates.test.tsx src/components/Settings/__tests__/Settings.eventPages.test.tsx src/api/__tests__/dailyQuestionApi.test.ts` -- expected: all six files pass
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: exit 0
- `wc -l` on the six changed files -- expected: none over 1,000
- `git diff --name-only <baseline>` -- expected: the six test files and this plan only (INV-1)

## Auto Run Result

Status: built

**Summary:** The seven findings of section F (items 1, 2, 3, 4, 5, 8 and 9) are fixed in six unit test files, and all seven still held in the current code, so none is recorded as no longer true (E17-REQ-17). Items 1 to 5: each test fakes only `Date` at a fixed moment, items 1 to 4 assert literal dates, and each file restores real timers when a test ends. Item 8: each of the seven "bounds the request" sites asserts that `AbortSignal.timeout` was called exactly once with `REQUEST_TIMEOUT_MS` and that the request carries that very signal. Item 9: the `fetchDailyDay` and `fetchCoupleStreak` error tests assert the rejection, the class, the name `AccountDataError` and the code `transport`. Proofs are under Implementation Notes: for items 1 to 5 the old test failing under a faked clock moved across the finding's boundary with app code untouched (six tests, no demonstration test kept), and for items 8 and 9 a failing run for each of the nine app sites broken once, then the passing run with the code restored.

**Files changed:**
- `src/components/love-notes/__tests__/NoteReply.test.tsx` -- item 1: clock pinned in the one test, literal day, real timers restored.
- `src/components/love-notes/__tests__/NoteReplyBox.keepPlace.test.tsx` -- item 2: the same.
- `src/components/Settings/__tests__/Settings.datePages.test.tsx` -- item 3: clock pinned in the one test, `max` asserted as a literal minute.
- `src/components/Settings/__tests__/Settings.dates.test.tsx` -- item 4: clock pinned for the file, real timers restored, the Dinner row asserted as a literal date.
- `src/components/Settings/__tests__/Settings.eventPages.test.tsx` -- item 5: clock pinned in the one test.
- `src/api/__tests__/dailyQuestionApi.test.ts` -- items 8 and 9: the exact timeout signal at seven sites, the name and code at two.
- this plan.

**Line counts (`wc -l`, INV-6):** 229, 85, 984, 854, 983 and 994, in the order above. None passes 1,000 and none was split.

**Review (quick, one lens):** 2 findings. Patched: 1 low (the two item 9 tests had stopped checking that the call rejects). Deferred: 1 low (three more clock re-reads in `Settings.eventPages.test.tsx`, present before this change and outside the seven findings; in `deferred` for the ledger). Rejected: 0. Patched counts by verdict: high 0, medium 0, low 1. Follow-up review recommended: false.

**Verification (after the review patch, every break undone):**
- The story's Verify command, `npx vitest run` on the six files -- 6 files, 291 tests passed.
- `npm run typecheck` -- exit 0. `npm run lint` -- exit 0. `npm run test:unit` -- exit 0, 337 files and 6,488 tests passed.
- `git diff --name-only 147075c109b365ee4b41506b244b9c609d49f3c1` -- the six test files and this plan (INV-1); no app file changed (INV-2).

**Residual risks:** one that names a defect, filed in `deferred`: three checks in `Settings.eventPages.test.tsx` (lines 229, 747, 758) can still fail on a working app when a run crosses local midnight. No other.
