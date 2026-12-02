---
workflowType: 'testarch-test-review'
runScope: 'target'
runKey: 'target-tests-e2e'
workflowStatus: 'completed'
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03-quality-evaluation', 'step-03f-aggregate-scores', 'step-04-generate-report']
lastStep: 'step-04-generate-report'
lastSaved: '2026-12-02'
inputDocuments:
  - '_bmad/config.toml'
  - '.claude/skills/bmad-tea-test-review/steps-c/criteria-registry.md'
  - '.claude/skills/bmod-tea/knowledge/test-quality.md'
  - '.claude/skills/bmod-tea/knowledge/data-factories.md'
  - '.claude/skills/bmod-tea/knowledge/test-levels-framework.md'
  - '.claude/skills/bmod-tea/knowledge/selective-testing.md'
  - '.claude/skills/bmod-tea/knowledge/test-healing-patterns.md'
  - '.claude/skills/bmod-tea/knowledge/selector-resilience.md'
  - '.claude/skills/bmod-tea/knowledge/timing-debugging.md'
  - '.claude/skills/bmod-tea/knowledge/playwright-utils-mandate.md'
  - '.claude/skills/bmod-tea/knowledge/overview.md'
  - '.claude/skills/bmod-tea/knowledge/api-request.md'
  - '.claude/skills/bmod-tea/knowledge/network-recorder.md'
  - '.claude/skills/bmod-tea/knowledge/auth-session.md'
  - '.claude/skills/bmod-tea/knowledge/intercept-network-call.md'
  - '.claude/skills/bmod-tea/knowledge/recurse.md'
  - '.claude/skills/bmod-tea/knowledge/log.md'
  - '.claude/skills/bmod-tea/knowledge/file-utils.md'
  - '.claude/skills/bmod-tea/knowledge/burn-in.md'
  - '.claude/skills/bmod-tea/knowledge/network-error-monitor.md'
  - '.claude/skills/bmod-tea/knowledge/fixtures-composition.md'
  - '.claude/skills/bmod-tea/knowledge/playwright-cli.md'
---

# Test Quality Review: tests/e2e

**Quality Score**: 0/100 (F - Critical Issues)
**Raw Deduction Score**: 0/100
**Score Cap**: 79/100
**Score Override Rule**: Highest severity HIGH caps effective score at 79: min(raw deduction score 0, 79) = 0.
**Review Date**: 2026-12-02
**Review Mode**: full-file
**Reviewer**: Sallvain

---

Note: This review audits existing tests; it does not generate tests.
Coverage mapping and coverage gates are out of scope here. Use `trace` for coverage decisions.

## Executive Summary

**Overall Assessment**: Critical Issues

**Recommendation**: Request Changes
**Verdict Rule**: Critical = 0 and High > 0 => Request Changes (22 High).

**Context Basis**: none

**Context Waivers Applied**: 0

**Execution Mode**: subagent

### Key Strengths

✅ No disabled or focused test, no fixed-time wait, no unawaited promise and no file over 1,000 lines in any of the 105 files (largest: `tests/e2e/offline/needs-a-connection.spec.ts`, 820 lines).
✅ Isolation is clean across all 105 files: every suite-level variable a test writes is reset, and rows written to the shared worker accounts are cleared by a teardown, the `cleanup` fixture or a seeding fixture.
✅ Every test carries a `[P#]` priority marker and every spec imports `test` from `tests/support/merged-fixtures.ts`.

### Advisory Observations

ℹ️ `tests/support/factories/daily-question.ts:153` reads the clock once per seeded day instead of taking one anchor, so a long seed that straddles midnight can put two days on one date. Fixing it there, and having `seedPairDays` callers pass one anchor, would also shrink the clock findings below.
ℹ️ Three specs use `waitForLoadState('networkidle')` as the only signal before an absence check (`tests/e2e/notes/love-notes-read-marker.spec.ts:85`, `tests/e2e/notes/notification-bell.spec.ts:147`, `tests/e2e/notes/notification-bell-kinds.spec.ts:184`), and `tests/e2e/offline/web-update-no-reload.spec.ts:307` (also 343, 394) waits on a 2.5 s quiet window; awaiting the read or reply itself would give those checks a real signal.
ℹ️ Some checks pass when a read or delete fails: `tests/e2e/settings/event-pages.spec.ts:145` and `:201` (`toBeUndefined()` on a row helper that never checks the query error), `tests/e2e/photos/photos-saved-tiles.spec.ts:255` (also 292, 305; a failed IndexedDB read answers false), `tests/e2e/settings/events-write-failures.spec.ts:270` (admin delete error unchecked), and three teardowns that discard a delete's error (`love-notes-read-marker.spec.ts:36`, `notification-bell.spec.ts:92`, `notification-bell-kinds.spec.ts:125`).
ℹ️ Teardown leaves rows on the shared worker accounts: bell rows in `notifications` survive the day, photo and anniversary cleanups (cited at `tests/e2e/daily/daily-dock-flame.spec.ts:96`, `tests/e2e/photos/photos-saved-tiles.spec.ts:67`, `tests/e2e/account-data/cross-device.spec.ts:214`, `tests/e2e/partner/partner-streak.spec.ts:198`), and `tests/e2e/settings/push-switches-daily.spec.ts:101` restores a preference in an in-body `finally` rather than `cleanup.defer`. No reviewed test was shown to depend on the residue.
ℹ️ A one-shot `isVisible()` or a value read from the database decides which steps run in `tests/e2e/notes/love-notes-kept-draft.spec.ts:145`, `tests/e2e/notes/love-notes-reply-open.spec.ts:176`, `tests/e2e/notes/love-notes-first-frame.spec.ts:353`, `tests/e2e/daily/daily-streak-milestone.spec.ts:238` and `tests/e2e/daily/daily-streak-up.spec.ts:213`; `tests/e2e/daily/daily-dock-flame.spec.ts:186` (also 311) checks the flame classes on Monday to Saturday only.
ℹ️ `tests/e2e/home/home-kit.spec.ts:168` asserts "Date TBD" without nulling the pair's wedding date itself, and the three tests in `tests/e2e/photos/photo-upload.spec.ts` (line 40) neither seed nor stub the photo list and click whichever upload button is shown.
ℹ️ Helpers and constants are copied between sibling specs where `tests/support` already exports them or should (examples: `needs-a-connection.spec.ts:67` and `:403`, `notification-bell-kinds.spec.ts:44` and `:49`, `events-check-constraint.spec.ts:79`, `couple-start-date.spec.ts:30`, `daily-streak-up.spec.ts:101`, `PHONE_VIEWPORT` in eight settings specs), and Supabase URL globs are typed in specs where `tests/support/helpers/reads.ts` exports the same string (examples: `home/events.spec.ts:276`, `notes/love-notes.spec.ts:36`, `notes/love-notes-reply.spec.ts:402`, `settings/birthdays-wedding.spec.ts:228`). AGENTS.md asks for the shared helper in both cases.
ℹ️ Ten `page.route` statements rely on a deviation note in the file header instead of a comment above the statement (`love-notes-back-to-reply.spec.ts:320`, 345, 387, 476; `love-notes-place-keeping.spec.ts:140`, 210; `love-notes-saved-pictures.spec.ts:380`, 414; `love-notes-reply.spec.ts:406`; the two `photos-saved-*` specs), and `tests/e2e/partner/realtime-recovery-after-renewal.spec.ts:177` stubs an auth endpoint through `context.route` with no note.
ℹ️ Three in-app taps open a view and then assert on server data with no wait registered first: `tests/e2e/daily/daily-late-answer.spec.ts:228` and `:383`, `tests/e2e/daily/daily-question-partner-linked.spec.ts:110`. The network-first findings below cover `goto` and `reload` navigations only.
ℹ️ `eslint.config.js` has no floating-promise rule covering tests (it extends the non-type-aware `tseslint.configs.recommended`); enabling `@typescript-eslint/no-floating-promises` for `tests/**` would keep the current zero unawaited promises from regressing.

### Summary

Request Changes, on 22 High findings and no Critical one. The High findings are of two kinds: tests that take "today" or an elapsed time from the real clock with no pinned clock and no guard against a day turn, so they can fail when a run crosses midnight, and assertions that can be skipped or that take their expected value from the app's own answer, so they can pass while the behaviour is wrong. The 157 Medium findings are mostly two house patterns repeated many times (a bare `expect.poll` where the installed playwright-utils `recurse` is the mandated form, and a `goto` or `reload` followed by a read of server data with nothing registered first); the 34 Low findings are selectors and unexplained numbers. The score is a per-finding ledger that is not divided by the number of files, so 105 files and 213 findings take it to zero; read the result by the High count, not the number. Findings sit in 54 of the 105 files; 51 files have none. The review ran with no story or plan as context, each of the four checks ran as three subagents over a third of the files each, and coverage is out of scope here.

---

## Quality Criteria Assessment

| Criterion                            | Status          | Violations | Basis                                          | Notes                                                                 |
| ------------------------------------ | --------------- | ---------- | ---------------------------------------------- | --------------------------------------------------------------------- |
| Test IDs                             | ⚠️ WARN         | 20         | Convention: testIds (1 of 8 sampled)            | Lookups by CSS class; the convention is not yet house-wide            |
| Priority Markers (P0/P1/P2/P3)       | ✅ PASS         | 0          | Convention: priorityMarkers (7 of 8 sampled)    | Every test carries `[P#]` in its name                                 |
| Disabled or Focused Tests            | ✅ PASS         | 0          | Absolute                                       | No skip, only, fixme or todo                                          |
| Hard Waits (sleep, waitForTimeout)   | ✅ PASS         | 0          | Absolute                                       | No timer orders steps                                                 |
| Determinism (assertions always run)  | ❌ FAIL         | 22         | Absolute + Applicability                       | 12 live-clock fixtures, 10 conditional assertions                    |
| Isolation (cleanup, no shared state) | ✅ PASS         | 0          | Absolute                                       | Suite-level state is reset in every file                              |
| Fixture Patterns                     | ⚠️ WARN         | 11         | Applicability: the file constructs domain payloads | Inline rows where a factory exists                                |
| Data Factories                       | ⚠️ WARN         | 11         | Applicability: the file constructs domain payloads | Inline `love_notes`, `events` and account payloads                  |
| Network-First Pattern                | ⚠️ WARN         | 56         | Applicability: the file navigates and then reads data-dependent content | goto or reload with no read registered first |
| Playwright Utils Adoption            | ⚠️ WARN         | 82         | Convention: playwrightUtils (4 of 8 sampled)    | 65 bare `expect.poll`, 17 unannotated `page.route` or `waitForResponse`; 105 of 105 specs use merged fixtures |
| Explicit Assertions                  | ✅ PASS         | 0          | Absolute                                       | Every test asserts; no tautology, no shape-only check                 |
| Test Length (≤1000 lines)            | ✅ PASS         | 0          | Absolute                                       | Largest file 820 lines                                               |
| Test Duration (≤1.5 min)             | ➖ Not measured | -          | Not measured                                   | A static read cannot time a run                                       |
| Flakiness Patterns                   | ❌ FAIL         | 78         | Absolute + Applicability                       | The determinism and network-first findings above                      |

**Total Violations**: 0 Critical, 22 High, 157 Medium, 34 Low

**Convention Baseline**: 8 test files sampled outside the review set

---

## Quality Score Breakdown

```text
Starting Score:          100
Critical Violations:     -0 × 10 = -0
High Violations:         -22 × 5 = -110
Medium Violations:       -157 × 2 = -314
Low Violations:          -34 × 1 = -34

Bonus Points:
  Comprehensive Fixtures: +0
  Data Factories:        +0
  Network-First:         +0
  Perfect Isolation:     +5
  All Test IDs:          +0
                         --------
Total Bonus:             +5

Raw Deduction Score:     0/100
Score Cap:               79/100 (High)
Effective Score:         0/100
Grade:                   F
```

---

## Critical Issues (Must Fix)

No critical issues detected. ✅

---

## Recommendations (Should Fix)

### 1. Wall-clock fixture: auth/sign-in-first-frame.spec.ts:114

**Severity**: P1 (High)
**Location**: `tests/e2e/auth/sign-in-first-frame.spec.ts:114`
**Row**: H2

**Issue**: Case found: governs a time boundary. `tokenAt` is read from the page's live clock (`performance.now()`), no page clock is installed anywhere in this file, and lines 238-240 assert the app's 1.5 s sign-in cap against real elapsed time (`wait` between capMs - 500 and capMs + 1500). The result depends on how fast the runner draws frames and answers the token request, so a loaded CI runner can fail it with the cap logic correct.

**Fix**: Install a page clock before the tap (`page.clock.install()` at the current instant, never ahead) and step it across SIGN_IN_WAIT_MS with `page.clock.runFor`/`fastForward`: assert the login screen is still up just before the cap and Home is up just after, instead of bounding real elapsed milliseconds.

---

### 2. Wall-clock fixture: daily/daily-late-answer.spec.ts:81

**Severity**: P1 (High)
**Location**: `tests/e2e/daily/daily-late-answer.spec.ts:81`
**Row**: H2

**Issue**: Case found: governs a time boundary. `zoneDay()` builds the seeded dates (D, D-1, the worker's own day) from the live clock in Pacific/Kiritimati and Pacific/Pago_Pago, with no page clock and no turn guard in the file (it never calls `waitClearOfDailyTurns`, whose only non-host zone is UTC). The three tests seed those dates and assert on them up to 150 s later; a run that crosses either zone's midnight (10:00 or 11:00 UTC) makes the partner answer a different date than the one seeded, and the test fails with the feature correct.

**Fix**: Before the first `zoneDay()` call, wait out the two zone midnights for the test's timeout window (extend `msUntilClearOfDailyTurns`/`waitClearOfDailyTurns` in tests/support/helpers/events.ts to take these zones), or compute the dates once after such a guard.

---

### 3. Wall-clock fixture: daily/daily-streak-milestone.spec.ts:155

**Severity**: P1 (High)
**Location**: `tests/e2e/daily/daily-streak-milestone.spec.ts:155`
**Row**: H2

**Issue**: Case found: governs a time boundary. Today's date is read from the live clock to find today's `couple_days` row, after `seedPairDays` dated 24 past days from the same host clock; the file installs no page clock and never calls `waitClearOfDailyTurns`. A run that crosses local midnight inside the 150 s window shifts every seeded day by one (the streak no longer reaches 25) or finds no row for the new date, so all four tests can fail at random near midnight.

**Fix**: Call `await waitClearOfDailyTurns(testInfo)` (tests/support/helpers/events.ts) in the `setup` fixture before `clearPairDays`/`seedPairDays`, as daily-question-after-pick-nudge.spec.ts does, and take one `const anchor = new Date()` after it for the date read.

---

### 4. Wall-clock fixture: daily/daily-streak-up.spec.ts:151

**Severity**: P1 (High)
**Location**: `tests/e2e/daily/daily-streak-up.spec.ts:151`
**Row**: H2

**Issue**: Case found: governs a time boundary. Today's date is read from the live clock to find today's `couple_days` row, after `seedPairDays` dated yesterday's done day from the same host clock; the file installs no page clock and never calls `waitClearOfDailyTurns`. A run that crosses local midnight inside the 120 s window leaves a missed day between the seed and today (held stays 1 instead of going to 2) or finds no row for the new date, so the five tests can fail at random near midnight.

**Fix**: Call `await waitClearOfDailyTurns(testInfo)` in the `setup` fixture before `clearPairDays`/`seedPairDays`, and take one `const anchor = new Date()` after it for the date read.

---

### 5. Wall-clock fixture: daily/daily-streak.spec.ts:64

**Severity**: P1 (High)
**Location**: `tests/e2e/daily/daily-streak.spec.ts:64`
**Row**: H2

**Issue**: Case found: governs a time boundary. `expectWeek()` takes today's weekday slot from the live Node clock and uses it to pick the expected state of each of the seven week slots, for days `seedPairDays` dated from the host clock earlier in the test; the file installs no page clock and never calls `waitClearOfDailyTurns`. A local midnight between the seed and this read moves every expected slot by one, so the three tests that call it can fail at random near midnight.

**Fix**: Call `await waitClearOfDailyTurns(testInfo)` first in each test (before `clearPairDays`/`seedPairDays`), so the seed, the page and this read share one calendar day.

---

### 6. Wall-clock fixture: daily/daily-streak.spec.ts:165

**Severity**: P1 (High)
**Location**: `tests/e2e/daily/daily-streak.spec.ts:165`
**Row**: H2

**Issue**: Case found: governs a time boundary. Today's date is read from the live clock to find today's `couple_days` row, with no page clock and no turn guard in the file. The row was assigned when the pages opened Daily earlier in the test; a local midnight in between makes `readPairDayWriter` look for a date that has no row (it throws), and the seeded two-day streak is then one day stale.

**Fix**: Call `await waitClearOfDailyTurns(testInfo)` at the start of the test and take one `const anchor = new Date()` after it for this read.

---

### 7. Wall-clock fixture: notes/love-notes-reply-open.spec.ts:89

**Severity**: P1 (High)
**Location**: `tests/e2e/notes/love-notes-reply-open.spec.ts:89`
**Row**: H2

**Issue**: Case found: governs a time boundary. The `thread` fixture seeds days 0-35 by the host's date (`seedPairDays`, line 83, which reads `new Date()` at tests/support/factories/daily-question.ts:153) and then names the day ids by a second live-clock reading (this line, used at line 92). Which `couple_days` row counts as today turns at local midnight, and the tests depend on it (today's box opens Daily, an earlier day's box opens Past questions). No page clock is installed and the fixture never calls `waitClearOfDailyTurns`, unlike the sibling fixtures (love-notes-kept-draft.spec.ts:66, love-notes-back-to-reply.spec.ts:96). A run that crosses local midnight inside the 120 s window fails the `premise: day N is seeded` check or opens Past questions where the test expects Daily.

**Fix**: Take `testInfo` as the fixture's third argument and call `await waitClearOfDailyTurns(testInfo)` before `clearPairDays`/`seedPairDays`, as the sibling Love Notes fixtures do; it sleeps until no 00:00 or 08:00 turn falls inside the test's timeout window.

---

### 8. Wall-clock fixture: notes/love-notes-reply.spec.ts:188

**Severity**: P1 (High)
**Location**: `tests/e2e/notes/love-notes-reply.spec.ts:188`
**Row**: H2

**Issue**: Case found: governs a time boundary. The `setup` fixture seeds yesterday by the host's date (line 139), lets both pages create today's day on the browser's real clock, then reads today's row by two more live-clock readings: this line (the day's writer) and line 206 (`.eq('day', isoDateDaysFromNow(0, new Date()))`). Today's `couple_days` row turns at local midnight. No page clock is installed and `waitClearOfDailyTurns` is never called. A run that crosses local midnight inside the 180 s window makes `readPairDayWriter` throw `expected one day for the pair, found 0` or fails `expect(todays?.id).toBeTruthy()` at line 209.

**Fix**: Take `testInfo` in the fixture and call `await waitClearOfDailyTurns(testInfo)` before the first seed, and build both `isoDateDaysFromNow(0, ...)` calls from one captured anchor instead of two fresh `new Date()` readings.

---

### 9. Wall-clock fixture: notes/notification-bell-kinds.spec.ts:121

**Severity**: P1 (High)
**Location**: `tests/e2e/notes/notification-bell-kinds.spec.ts:121`
**Row**: H2

**Issue**: Case found: governs a time boundary. Same fixture as notification-bell.spec.ts: `beforeEach` seeds today's Daily day as answered by both so the bell's dot starts off, with today read from the live host clock inside `seedPairDays` (tests/support/factories/daily-question.ts:153). The app shows the dot again once the device's date passes the shown day (src/stores/dailyUnanswered.ts:36), so the fixture expires at local midnight. No page clock, no `waitClearOfDailyTurns`. A run in which midnight falls between this seed and a `toBeHidden()` check on the dot (lines 185, 246) fails.

**Fix**: Call `await waitClearOfDailyTurns(testInfo)` first in `beforeEach` (add `testInfo` as its second argument), before `clearPairDays` and `seedPairDays`.

---

### 10. Wall-clock fixture: notes/notification-bell.spec.ts:88

**Severity**: P1 (High)
**Location**: `tests/e2e/notes/notification-bell.spec.ts:88`
**Row**: H2

**Issue**: Case found: governs a time boundary. `beforeEach` seeds today's Daily day as answered by both so the bell's dot starts off; `seedPairDays` takes today from the live host clock (`const now = new Date()`, tests/support/factories/daily-question.ts:153). The app turns the dot back on the moment the device's date passes the shown day (src/stores/dailyUnanswered.ts:36, read at src/components/Navigation/NotificationsBell.tsx:263-264), so the fixture is valid only until local midnight. No page clock is installed and `waitClearOfDailyTurns` is never called. A run in which midnight falls between this seed and a `toBeHidden()` check on the dot (lines 149, 220, 248) fails.

**Fix**: Call `await waitClearOfDailyTurns(testInfo)` first in `beforeEach` (add `testInfo` as its second argument), before `clearPairDays` and `seedPairDays`.

---

### 11. Wall-clock fixture: partner/partner-past-questions.spec.ts:76

**Severity**: P1 (High)
**Location**: `tests/e2e/partner/partner-past-questions.spec.ts:76`
**Row**: H2

**Issue**: Case found: governs a time boundary. `today` is read from the host's live clock with no page clock installed, and it decides which `couple_days` row is 'today's question' (`readPairDayWriter(..., today)` on line 77, `questions.find((q) => q.day === today)` on line 88, `finished = questions.filter((q) => q.day !== today)` with `toHaveLength(4)` on lines 90-91). The Daily day turns at 00:00 on the host clock, the test has a 120 s budget and two browsers that each read the day, and unlike the sibling first-frame spec it never calls `waitClearOfDailyTurns`. A run that straddles midnight reads a different day on each side of the turn and fails at random.

**Fix**: Take `testInfo` and call `await waitClearOfDailyTurns(testInfo)` (tests/support/helpers/events.ts) before `clearPairDays`/`seedPairDays`, as partner-past-questions-first-frame.spec.ts does, so no 00:00 or 08:00 turn can fall inside the test; keep one `today` reading taken after that wait.

---

### 12. Wall-clock fixture: partner/partner-streak.spec.ts:278

**Severity**: P1 (High)
**Location**: `tests/e2e/partner/partner-streak.spec.ts:278`
**Row**: H2

**Issue**: Case found: governs a time boundary. The weekday slot that must read `data-state="done"` and `data-today="true"` (lines 279-280) is chosen from the host's live clock, read again on each pass of the loop, after both partners picked 'today' earlier in a test with a 120 s budget. No page clock is installed and `waitClearOfDailyTurns` is never called, so a run that crosses 00:00 between the picks and this read asserts the wrong day's slot (and the server's 'today' is then an open day), failing at random.

**Fix**: Call `await waitClearOfDailyTurns(testInfo)` before `clearPairDays` so the whole test sits clear of the 00:00 turn, and read the weekday once (before the loop) from the same instant the picks were made on.

---

### 13. Conditional assertion: daily/daily-dock-flame.spec.ts:317

**Severity**: P1 (High)
**Location**: `tests/e2e/daily/daily-dock-flame.spec.ts:317`
**Row**: H3

**Issue**: The branch is decided by the system's own data (`ownIsWriter`, read from `couple_days.writer`, which depends on the date). The write-card dismissal and its `toBeHidden` check run only on days when the worker is the writer; on other days this path asserts nothing about the card, so which steps and checks run changes from day to day.

**Fix**: Make the writer known instead of branching on it: set today's `couple_days.writer` in the seed (psql, next to `seedPairDays`) so the card always shows for the worker, then dismiss it and assert unconditionally; or assert the card's absence on the other path as well.

---

### 14. Conditional assertion: daily/daily-question-offline-pick.spec.ts:80

**Severity**: P1 (High)
**Location**: `tests/e2e/daily/daily-question-offline-pick.spec.ts:80`
**Row**: H3

**Issue**: `queuedPicks()` swallows a failed IndexedDB read (`.catch(() => null)`, then `rows ?? []`) and a missing signed-in user (line 75) into an empty list, and line 236 asserts the queue is empty with `expect(rows).toEqual([])`. `readStore` rejects on a broken read precisely so a spec cannot mistake it for an empty store; with the catch, 'the queue empties after the send' passes at once when the read fails.

**Fix**: Let a failed read throw (drop the `.catch`, throw when `userId` is missing), or return `null` for a failed read so the empty-queue check only passes on a real `[]`; keep the retry for the non-empty checks by catching inside the `recurseUntil` read only there.

---

### 15. Conditional assertion: daily/streak-week-today.spec.ts:134

**Severity**: P1 (High)
**Location**: `tests/e2e/daily/streak-week-today.spec.ts:134`
**Row**: H3

**Issue**: A parameter guard with no `else`: the dock flame is asserted (`data-flame` = orange) only for the `done` cases. In the two `open` cases nothing is asserted about the dock's flame, so a wrong flame there passes.

**Fix**: Assert both cases: `done` is a test parameter, so `done ? toHaveAttribute('data-flame', 'orange') : not.toHaveAttribute('data-flame')` checks the expected value on every path.

---

### 16. Conditional assertion: daily/streak-week-today.spec.ts:142

**Severity**: P1 (High)
**Location**: `tests/e2e/daily/streak-week-today.spec.ts:142`
**Row**: H3

**Issue**: The branch is decided partly by the system's own data (`ownIsWriter`, read from `couple_days.writer`, which depends on the date). The write-card dismissal and its `toBeHidden` check run only when the worker is today's writer; otherwise this path asserts nothing about the card, so which steps and checks run changes from day to day.

**Fix**: Set today's `couple_days.writer` in the seed so the card's presence is known, then dismiss and assert unconditionally in the `daily` + `done` case; or assert the card's absence on the other path as well.

---

### 17. Conditional assertion: partner/partner-past-questions-first-frame.spec.ts:266

**Severity**: P1 (High)
**Location**: `tests/e2e/partner/partner-past-questions-first-frame.spec.ts:266`
**Row**: H3

**Issue**: The premise assertion on line 267 (`newIds[date]` differs from `oldIds[date]`) sits in a loop over `Object.keys(oldIds)`, a database read that may be empty, behind an `if (...) continue` decided by a second database read (`newIds`). If either read comes back empty or keyed differently, the loop asserts nothing and the 'every date has a new day_id' premise passes unchecked.

**Fix**: Loop over the three dates the test's own fixture seeded (days 1, 2 and 3 ago, built once from one clock reading) and assert, with no guard, that each has an old id, a new id, and that the two differ.

---

### 18. Conditional assertion: partner/partner-past-questions-first-frame.spec.ts:288

**Severity**: P1 (High)
**Location**: `tests/e2e/partner/partner-past-questions-first-frame.spec.ts:288`
**Row**: H3

**Issue**: The assertion that the saved copy dropped each old `day_id` (line 289) is skipped by `if (!(date in newIds)) continue` inside a loop over `Object.entries(oldIds)`; both come from database reads. With `oldIds` empty, or no shared dates, the 're-seeded dates replace the saved rows' half of the test name is never asserted, while the unguarded check on line 285 still passes.

**Fix**: Assert against the test's own three seeded dates with no guard: `for (const date of firstSeededDates) expect(ids).not.toContain(oldIds[date])`, after asserting `oldIds` has exactly those three keys.

---

### 19. Conditional assertion: settings/date-pages.spec.ts:62

**Severity**: P1 (High)
**Location**: `tests/e2e/settings/date-pages.spec.ts:62`
**Row**: H3

**Issue**: The expected text of the partner's Date row is picked by a ternary on the app's own partner-record response (`partner?.birthday`): a formatted date when the server returned one, 'Not set' when it did not. The spec seeds nothing, so which branch runs depends on what other specs left on the pool pair, and a read that wrongly returned no birthday would make the test expect 'Not set' and pass.

**Fix**: Seed the partner's birthday through `supabaseAdmin` (and reset it at teardown, as birthdays-wedding.spec.ts does) and assert the literal `dayMonth(...)` of the seeded date; cover 'Not set' in its own test with the birthday cleared.

---

### 20. Conditional assertion: settings/dates-list.spec.ts:98

**Severity**: P1 (High)
**Location**: `tests/e2e/settings/dates-list.spec.ts:98`
**Row**: H3

**Issue**: The expected 'Together since' value is picked by a ternary on the couple-settings response the app itself received (`couple?.relationship_start`): a formatted date or 'Not set'. The test never seeds the couple row, so the branch taken depends on leftover state, and a response that wrongly lacked the start date would be agreed with rather than caught.

**Fix**: Seed `couple_settings.relationship_start` for this worker's pair before opening Settings (delete it at teardown) and assert the literal formatted date; cover the 'Not set' row in a separate test with the row cleared.

---

### 21. Conditional assertion: settings/dates-list.spec.ts:99

**Severity**: P1 (High)
**Location**: `tests/e2e/settings/dates-list.spec.ts:99`
**Row**: H3

**Issue**: The expected 'Wedding' value is picked by a ternary on the couple-settings response the app itself received (`couple?.wedding_date`): a formatted date or 'Not set'. Nothing seeds the wedding date, so the expectation follows whatever the server returned.

**Fix**: Seed `couple_settings.wedding_date` from the test's anchor and assert `Wedding, ${listDate(...)}` for that literal date; keep 'Not set' for a test that clears it.

---

### 22. Conditional assertion: settings/dates-list.spec.ts:101

**Severity**: P1 (High)
**Location**: `tests/e2e/settings/dates-list.spec.ts:101`
**Row**: H3

**Issue**: The `birthday` helper picks the expected text of both Birthdays rows (lines 111 and 112) by a ternary on values taken from the app's own profile and partner-record responses: a formatted date or 'Not set'. Neither birthday is seeded, so both expectations follow the server's answer and the branch that runs varies with leftover state.

**Fix**: Seed both `users.birthday` values through `supabaseAdmin` (reset at teardown) and assert the two literal `dayMonth(...)` strings; cover 'Not set' separately.

---

### 23. Network-first violated: auth/implicit-fragment-rejection.spec.ts:140

**Severity**: P2 (Medium)
**Location**: `tests/e2e/auth/implicit-fragment-rejection.spec.ts:140`
**Row**: M1

**Issue**: The reload (the document navigation after the fragment goto on line 139) is followed by `display-name-setup` toHaveCount(0) on line 148, an absence that depends on the display-name gate's `users?select=display_name` read, with no intercept, route stub or readiness signal registered before the navigation. App draws `app-container` before that read answers (`needsDisplayName` starts false at src/App.tsx:155 and is set at :403), so the wait on line 147 does not prove the gate has decided.

**Fix**: Arm `interceptNetworkCall({ method: 'GET', url: gateNameRead(workerUserId) })` before the reload and await it before the absence assertions, as display-name-setup.spec.ts does at lines 132-138.

---

### 24. Network-first violated: daily/daily-late-answer.spec.ts:198

**Severity**: P2 (Medium)
**Location**: `tests/e2e/daily/daily-late-answer.spec.ts:198`
**Row**: M1

**Issue**: Navigates the partner page to /daily and then asserts `daily-partner-status` contains 'has picked' (line 199), text that comes from the `get_daily_day` read, with no intercept or readiness signal registered on `partnerPage` before the goto.

**Fix**: Arm `observeOn({ page: partnerPage, method: 'POST', url: DAILY_DAY_READ, timeout: SECOND_CONTEXT_READ_TIMEOUT })` before the goto and await it before the assertion, as daily-dock-flame.spec.ts does at lines 117-124.

---

### 25. Network-first violated: daily/daily-late-answer.spec.ts:308

**Severity**: P2 (Medium)
**Location**: `tests/e2e/daily/daily-late-answer.spec.ts:308`
**Row**: M1

**Issue**: Navigates the partner page to /daily and then asserts `daily-partner-status` contains 'has picked' (line 309), text that comes from the `get_daily_day` read, with no intercept or readiness signal registered on `partnerPage` before the goto.

**Fix**: Arm `observeOn({ page: partnerPage, method: 'POST', url: DAILY_DAY_READ, timeout: SECOND_CONTEXT_READ_TIMEOUT })` before the goto and await it before the assertion.

---

### 26. Network-first violated: daily/daily-late-answer.spec.ts:375

**Severity**: P2 (Medium)
**Location**: `tests/e2e/daily/daily-late-answer.spec.ts:375`
**Row**: M1

**Issue**: Navigates to Home, opens the bell and asserts the both-answered line's text and unread state (lines 379-380), which come from the `get_notification_lines` read; nothing is registered before the goto (tests 001 and 002 in this file at least arm the channel-join log).

**Fix**: Arm `interceptNetworkCall({ method: 'POST', url: NOTIFICATION_LINES_READ })` (the constant this file already declares) before the goto and await a 200 before opening the bell.

---

### 27. Network-first violated: daily/daily-pinned-line.spec.ts:91

**Severity**: P2 (Medium)
**Location**: `tests/e2e/daily/daily-pinned-line.spec.ts:91`
**Row**: M1

**Issue**: Navigates to Home and then asserts the bell dot and the pinned line (lines 92-103), both derived from the day the `get_daily_day` read answers, with no intercept or readiness signal registered before the goto.

**Fix**: Arm `interceptNetworkCall({ method: 'POST', url: DAILY_DAY_READ })` before the goto and await a 200 first, as tests 002 and 003 in this file do (lines 203-205, 270-277).

---

### 28. Network-first violated: daily/daily-pinned-line.spec.ts:127

**Severity**: P2 (Medium)
**Location**: `tests/e2e/daily/daily-pinned-line.spec.ts:127`
**Row**: M1

**Issue**: Reloads and then asserts the bell dot and the pinned line again (lines 128-130), with no intercept or readiness signal registered before the reload, so the check can pass before the reloaded page's own `get_daily_day` read has answered.

**Fix**: Arm the `DAILY_DAY_READ` observer before the reload and await a 200 before the assertions, as line 167-174 of this file does for the second session.

---

### 29. Network-first violated: daily/daily-pinned-line.spec.ts:141

**Severity**: P2 (Medium)
**Location**: `tests/e2e/daily/daily-pinned-line.spec.ts:141`
**Row**: M1

**Issue**: Navigates the second session's page to Home and then asserts its bell dot and pinned line (lines 142-144), derived from the `get_daily_day` read, with no intercept or readiness signal registered on `second` before the goto.

**Fix**: Arm `observeOn({ page: second, method: 'POST', url: DAILY_DAY_READ, timeout: SECOND_CONTEXT_READ_TIMEOUT })` before the goto and await it before the assertions.

---

### 30. Network-first violated: daily/daily-streak-milestone.spec.ts:288

**Severity**: P2 (Medium)
**Location**: `tests/e2e/daily/daily-streak-milestone.spec.ts:288`
**Row**: M1

**Issue**: A bare reload is followed by `expectMilestone` (line 289), which asserts the held total, the message and the badge states that come from the reloaded page's day and streak reads; no intercept or readiness signal is registered before the reload. Every other reload in this file goes through `openDailySeeded`, which arms `DAILY_DAY_READ` first.

**Fix**: Arm the `DAILY_DAY_READ` observer before `partner.reload()` and await a 200 before `expectMilestone` (the first half of `openDailySeeded`, without its `daily-celebrated` wait).

---

### 31. Network-first violated: home/events-empty-first-frame.spec.ts:81

**Severity**: P2 (Medium)
**Location**: `tests/e2e/home/events-empty-first-frame.spec.ts:81`
**Row**: M1

**Issue**: saveEmptyCopy (the first step of five tests, called at lines 190 and 261) loads Home and then asserts the events empty line and polls the saved `events` copy. Both exist only once the upcoming-events read has answered, and no intercept, route or response wait is registered before the goto; homeShown() after it only waits for the dock and the start-up screen.

**Fix**: Arm interceptNetworkCall({ method: 'GET', url: UPCOMING_EVENTS_READ }) before page.goto('/') in saveEmptyCopy and assert status 200 before the placeholder and saved-copy checks.

---

### 32. Network-first violated: home/events-empty-first-frame.spec.ts:297

**Severity**: P2 (Medium)
**Location**: `tests/e2e/home/events-empty-first-frame.spec.ts:297`
**Row**: M1

**Issue**: The past-event test seeds a row, loads Home and then asserts the empty line and polls the saved `events` copy for one row. Those depend on the events reads of this load, and nothing is registered before the goto (holdReads is installed only at line 307, for the later reload).

**Fix**: Arm the past and upcoming events reads (PAST_EVENTS_READ, UPCOMING_EVENTS_READ) with interceptNetworkCall before this goto and await them before the placeholder and copy checks.

---

### 33. Network-first violated: home/home-date-entry-points.spec.ts:142

**Severity**: P2 (Medium)
**Location**: `tests/e2e/home/home-date-entry-points.spec.ts:142`
**Row**: M1

**Issue**: The page is reloaded on the event's page and the test then asserts the heading carrying the seeded event's label, which comes from the events data the reloaded document loads. No read is registered before the reload; openHome's intercepts were consumed by the first load.

**Fix**: Arm the events read the event page sends on mount before page.reload() and await it before asserting the heading, as reloadDatesList in tests/support/helpers/settings-screen.ts does for the Dates list.

---

### 34. Network-first violated: navigation/settings-navigation-rules.spec.ts:125

**Severity**: P2 (Medium)
**Location**: `tests/e2e/navigation/settings-navigation-rules.spec.ts:125`
**Row**: M1

**Issue**: The date page is reloaded and the test then asserts the heading carrying the seeded event's label, which comes from the events data the reloaded document loads. Nothing is registered before this reload (reloadDatesList, used three lines earlier, arms its own read; this bare reload does not).

**Fix**: Arm the events read the event page sends on mount before page.reload() and await it before the heading assertion, or add a reload helper beside reloadDatesList that does.

---

### 35. Network-first violated: navigation/settings-navigation-rules.spec.ts:202

**Severity**: P2 (Medium)
**Location**: `tests/e2e/navigation/settings-navigation-rules.spec.ts:202`
**Row**: M1

**Issue**: The pasted-link test opens /settings/dates/event/<id> as the session's first load and then asserts the heading carrying the seeded event's label. That label comes from the events read of this load, and the test registers no intercept, route or response wait before the goto (it does not take interceptNetworkCall at all).

**Fix**: Take interceptNetworkCall in this test, arm the events read the event page sends on mount before page.goto, and assert its status before the heading.

---

### 36. Network-first violated: navigation/views-first-frame.spec.ts:202

**Severity**: P2 (Medium)
**Location**: `tests/e2e/navigation/views-first-frame.spec.ts:202`
**Row**: M1

**Issue**: For the reload way the spec loads the screen and then polls the device's saved copies (copiesSaved: daily-days, photos, partner, daily-streak). A copy is written only after its server read answers, and no read is registered before the goto; the dock and loading-screen checks in between are generic start-up waits.

**Fix**: Arm the server read behind each of screen.copies (for example DAILY_DAY_READ for daily-days and PHOTOS_LIST_READ for photos) before page.goto(screen.path) and await them before copiesSaved.

---

### 37. Network-first violated: navigation/views-first-frame.spec.ts:209

**Severity**: P2 (Medium)
**Location**: `tests/e2e/navigation/views-first-frame.spec.ts:209`
**Row**: M1

**Issue**: For the two tap ways the spec loads Home and then polls the device's saved copies (copiesSaved). A copy is written only after its server read answers, and no read is registered before the goto; homeShown() is a generic start-up wait.

**Fix**: Arm the read behind each of screen.copies before page.goto('/') and await them before copiesSaved.

---

### 38. Network-first violated: notes/love-notes-back-to-reply.spec.ts:147

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-back-to-reply.spec.ts:147`
**Row**: M1

**Issue**: openThread calls the support helper openAt, which runs page.goto('/notes') and then waits for the seeded newest note's text. In five of the seven tests (lines 248, 266, 284, 447, 525) no intercept, route or response wait for the thread read is registered before it; only the tests at 325 and 393 install a LOVE_NOTES_READ route first.

**Fix**: Arm the thread read before the navigation: interceptNetworkCall({ method: 'GET', url: LOVE_NOTES_READ }) (the standalone form with { page } for a second page), then assert its status before the first note assertion. Doing it inside openAt (tests/support/helpers/love-notes-thread.ts:76) covers every caller.

---

### 39. Network-first violated: notes/love-notes-first-frame.spec.ts:93

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-first-frame.spec.ts:93`
**Row**: M1

**Issue**: saveThread (the first step of every test in the file) loads /notes and then asserts the seeded newest note, both reply boxes and the saved `love-notes` copy. All of it depends on the thread read of this load, and nothing is registered before the goto.

**Fix**: Arm the thread read before the navigation: interceptNetworkCall({ method: 'GET', url: LOVE_NOTES_READ }) (the standalone form with { page } for a second page), then assert its status before the first note assertion.

---

### 40. Network-first violated: notes/love-notes-kept-draft.spec.ts:138

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-kept-draft.spec.ts:138`
**Row**: M1

**Issue**: The support helper openNotes runs page.goto('/notes') and then waits for the box on the seeded note. The test registers no intercept, route or response wait for the thread read before it.

**Fix**: Arm the thread read before the navigation: interceptNetworkCall({ method: 'GET', url: LOVE_NOTES_READ }) (the standalone form with { page } for a second page), then assert its status before the first note assertion. Doing it inside openNotes (tests/support/helpers/love-notes.ts:216) covers every caller.

---

### 41. Network-first violated: notes/love-notes-kept-draft.spec.ts:160

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-kept-draft.spec.ts:160`
**Row**: M1

**Issue**: The support helper openNotes runs page.goto('/notes') and then waits for the box on the seeded note. The test registers no intercept, route or response wait for the thread read before it.

**Fix**: Arm the thread read before the navigation: interceptNetworkCall({ method: 'GET', url: LOVE_NOTES_READ }) (the standalone form with { page } for a second page), then assert its status before the first note assertion. Doing it inside openNotes (tests/support/helpers/love-notes.ts:216) covers every caller.

---

### 42. Network-first violated: notes/love-notes-kept-draft.spec.ts:177

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-kept-draft.spec.ts:177`
**Row**: M1

**Issue**: The support helper openNotes runs page.goto('/notes') and then waits for the box on the seeded note. The test registers no intercept, route or response wait for the thread read before it.

**Fix**: Arm the thread read before the navigation: interceptNetworkCall({ method: 'GET', url: LOVE_NOTES_READ }) (the standalone form with { page } for a second page), then assert its status before the first note assertion. Doing it inside openNotes (tests/support/helpers/love-notes.ts:216) covers every caller.

---

### 43. Network-first violated: notes/love-notes-kept-draft.spec.ts:208

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-kept-draft.spec.ts:208`
**Row**: M1

**Issue**: The support helper openNotes runs page.goto('/notes') and then waits for the box on the seeded note. The only route in place is fakeUpload's stub for the upload function (line 206), which says nothing about the thread read the box depends on.

**Fix**: Arm the thread read before the navigation: interceptNetworkCall({ method: 'GET', url: LOVE_NOTES_READ }) (the standalone form with { page } for a second page), then assert its status before the first note assertion. Doing it inside openNotes (tests/support/helpers/love-notes.ts:216) covers every caller.

---

### 44. Network-first violated: notes/love-notes-kept-draft.spec.ts:266

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-kept-draft.spec.ts:266`
**Row**: M1

**Issue**: The partner's page loads /notes and the test then asserts that the sent note shows exactly once, with its reply box. Those rows come from the partner page's thread read, and nothing is registered on partnerPage before the goto.

**Fix**: Arm the standalone interceptNetworkCall({ page: partnerPage, method: 'GET', url: LOVE_NOTES_READ, timeout: SECOND_CONTEXT_READ_TIMEOUT }) before partnerPage.goto('/notes') and assert its status before the count assertion.

---

### 45. Network-first violated: notes/love-notes-reply-open.spec.ts:169

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-reply-open.spec.ts:169`
**Row**: M1

**Issue**: The support helper openNotes runs page.goto('/notes') and then waits for the box on the seeded note. The test registers no intercept, route or response wait for the thread read before it.

**Fix**: Arm the thread read before the navigation: interceptNetworkCall({ method: 'GET', url: LOVE_NOTES_READ }) (the standalone form with { page } for a second page), then assert its status before the first note assertion. Doing it inside openNotes (tests/support/helpers/love-notes.ts:216) covers every caller.

---

### 46. Network-first violated: notes/love-notes-reply-open.spec.ts:192

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-reply-open.spec.ts:192`
**Row**: M1

**Issue**: The support helper openNotes runs page.goto('/notes') and then waits for the box on the seeded note. The test registers no intercept, route or response wait for the thread read before it.

**Fix**: Arm the thread read before the navigation: interceptNetworkCall({ method: 'GET', url: LOVE_NOTES_READ }) (the standalone form with { page } for a second page), then assert its status before the first note assertion. Doing it inside openNotes (tests/support/helpers/love-notes.ts:216) covers every caller.

---

### 47. Network-first violated: notes/love-notes-reply-open.spec.ts:211

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-reply-open.spec.ts:211`
**Row**: M1

**Issue**: The support helper openNotes runs page.goto('/notes') and then waits for the box on the seeded note. The test registers no intercept, route or response wait for the thread read before it.

**Fix**: Arm the thread read before the navigation: interceptNetworkCall({ method: 'GET', url: LOVE_NOTES_READ }) (the standalone form with { page } for a second page), then assert its status before the first note assertion. Doing it inside openNotes (tests/support/helpers/love-notes.ts:216) covers every caller.

---

### 48. Network-first violated: notes/love-notes-reply-open.spec.ts:230

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-reply-open.spec.ts:230`
**Row**: M1

**Issue**: The test loads /partner/history and then asserts the seeded day's row and polls the saved `daily-days` copy. Both depend on the past-questions read of this load, and nothing is registered before the goto.

**Fix**: Arm interceptNetworkCall({ method: 'POST', url: DAILY_HISTORY_READ }) before page.goto('/partner/history') and assert its status before the row assertion.

---

### 49. Network-first violated: notes/love-notes-reply-open.spec.ts:275

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-reply-open.spec.ts:275`
**Row**: M1

**Issue**: The support helper openNotes runs page.goto('/notes') and then waits for the box on the seeded note. The test registers no intercept, route or response wait for the thread read before it (the abortReads routes are installed only later, in reloadFromCopyThenOffline).

**Fix**: Arm the thread read before the navigation: interceptNetworkCall({ method: 'GET', url: LOVE_NOTES_READ }) (the standalone form with { page } for a second page), then assert its status before the first note assertion. Doing it inside openNotes (tests/support/helpers/love-notes.ts:216) covers every caller.

---

### 50. Network-first violated: notes/love-notes-reply-open.spec.ts:308

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-reply-open.spec.ts:308`
**Row**: M1

**Issue**: The test loads /partner, taps See all and then asserts the first history row and a count of 30 rows. The rows come from the past-questions read, and nothing is registered before the goto or the tap.

**Fix**: Arm interceptNetworkCall({ method: 'POST', url: DAILY_HISTORY_READ }) before the navigation (or before the See all tap, whichever sends the read) and assert its status before the row assertions.

---

### 51. Network-first violated: notes/love-notes-reply.spec.ts:360

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-reply.spec.ts:360`
**Row**: M1

**Issue**: The sender's page is reloaded and the test then asserts both replies' question boxes and the plain note on it. Those notes come from the thread data the reloaded document loads, and nothing is registered on `own` before the reload.

**Fix**: Arm the standalone interceptNetworkCall({ page: own, method: 'GET', url: LOVE_NOTES_READ, timeout: SECOND_CONTEXT_READ_TIMEOUT }) before own.reload() and assert its status before the box assertions, as love-notes-picture-only.spec.ts:186 does.

---

### 52. Network-first violated: notes/love-notes-reply.spec.ts:361

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-reply.spec.ts:361`
**Row**: M1

**Issue**: The partner's page is reloaded and the test then asserts both replies' question boxes and the plain note on it. Those notes come from the thread data the reloaded document loads, and nothing is registered on `partner` before the reload.

**Fix**: Arm the standalone interceptNetworkCall({ page: partner, method: 'GET', url: LOVE_NOTES_READ, timeout: SECOND_CONTEXT_READ_TIMEOUT }) before partner.reload() and assert its status before the box assertions.

---

### 53. Network-first violated: notes/love-notes-reply.spec.ts:553

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-reply.spec.ts:553`
**Row**: M1

**Issue**: The sender's page is reloaded and the test then asserts the picture reply, its box and the next note on it. Those come from the thread data the reloaded document loads; the only route on `own` is fakeUpload's stub for the upload function, which says nothing about the thread read.

**Fix**: Arm the standalone interceptNetworkCall({ page: own, method: 'GET', url: LOVE_NOTES_READ, timeout: SECOND_CONTEXT_READ_TIMEOUT }) before own.reload() and assert its status before the note assertions.

---

### 54. Network-first violated: notes/love-notes-reply.spec.ts:554

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-reply.spec.ts:554`
**Row**: M1

**Issue**: The partner's page is reloaded and the test then asserts the picture reply, its box and the next note on it. Those come from the thread data the reloaded document loads, and nothing is registered on `partner` before the reload.

**Fix**: Arm the standalone interceptNetworkCall({ page: partner, method: 'GET', url: LOVE_NOTES_READ, timeout: SECOND_CONTEXT_READ_TIMEOUT }) before partner.reload() and assert its status before the note assertions.

---

### 55. Network-first violated: notes/love-notes-reply.spec.ts:589

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-reply.spec.ts:589`
**Row**: M1

**Issue**: The sender's page is reloaded and the test then asserts the picture-only reply's box on it. That note comes from the thread data the reloaded document loads; the only route on `own` is fakeUpload's stub for the upload function.

**Fix**: Arm the standalone interceptNetworkCall({ page: own, method: 'GET', url: LOVE_NOTES_READ, timeout: SECOND_CONTEXT_READ_TIMEOUT }) before own.reload() and assert its status before expectBox.

---

### 56. Network-first violated: notes/love-notes-reply.spec.ts:590

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-reply.spec.ts:590`
**Row**: M1

**Issue**: The partner's page is reloaded and the test then asserts a count of one picture reply and its box on it. That note comes from the thread data the reloaded document loads, and nothing is registered on `partner` before the reload.

**Fix**: Arm the standalone interceptNetworkCall({ page: partner, method: 'GET', url: LOVE_NOTES_READ, timeout: SECOND_CONTEXT_READ_TIMEOUT }) before partner.reload() and assert its status before the count assertion.

---

### 57. Network-first violated: notes/love-notes-row-heights.spec.ts:64

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-row-heights.spec.ts:64`
**Row**: M1

**Issue**: The support helper openAt runs page.goto('/notes') and then waits for the seeded newest note's text, which the layout measurements below read. No intercept, route or response wait for the thread read is registered before it (installFakeKeyboard is an init script, not a readiness signal).

**Fix**: Arm the thread read before the navigation: interceptNetworkCall({ method: 'GET', url: LOVE_NOTES_READ }) (the standalone form with { page } for a second page), then assert its status before the first note assertion. Doing it inside openAt (tests/support/helpers/love-notes-thread.ts:76) covers every caller.

---

### 58. Network-first violated: notes/love-notes-row-heights.spec.ts:117

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-row-heights.spec.ts:117`
**Row**: M1

**Issue**: The support helper openAt runs page.goto('/notes') and then waits for the seeded reply note, whose question box and row layout the test measures. No intercept, route or response wait for the thread read is registered before it.

**Fix**: Arm the thread read before the navigation: interceptNetworkCall({ method: 'GET', url: LOVE_NOTES_READ }) (the standalone form with { page } for a second page), then assert its status before the first note assertion. Doing it inside openAt (tests/support/helpers/love-notes-thread.ts:76) covers every caller.

---

### 59. Network-first violated: notes/love-notes-row-heights.spec.ts:150

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-row-heights.spec.ts:150`
**Row**: M1

**Issue**: The support helper openAt runs page.goto('/notes') and then waits for the seeded newest note; the test then reads the long note's box once (line 154) and measures the gaps around it. No intercept, route or response wait for the thread read is registered before it.

**Fix**: Arm the thread read before the navigation: interceptNetworkCall({ method: 'GET', url: LOVE_NOTES_READ }) (the standalone form with { page } for a second page), then assert its status before the first note assertion. Doing it inside openAt (tests/support/helpers/love-notes-thread.ts:76) covers every caller.

---

### 60. Network-first violated: notes/love-notes-saved-pictures.spec.ts:116

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-saved-pictures.spec.ts:116`
**Row**: M1

**Issue**: prime (the first step of every test in the file) loads /notes and then asserts the seeded newest note and both reply boxes, scrolls the thread and polls the image cache and the saved `love-notes` copy. All of it depends on the thread read of this load, and nothing is registered before the goto.

**Fix**: Arm the thread read before the navigation: interceptNetworkCall({ method: 'GET', url: LOVE_NOTES_READ }) (the standalone form with { page } for a second page), then assert its status before the first note assertion.

---

### 61. Network-first violated: notes/love-notes-saved-pictures.spec.ts:334

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-saved-pictures.spec.ts:334`
**Row**: M1

**Issue**: The saved thread copy is forgotten on purpose so that this reload opens on the page the server gives, and the test then waits for the newest note and reads the store once for the older page. The notes now depend on the reload's own thread read, and nothing is registered before the reload.

**Fix**: Arm the thread read before the navigation: interceptNetworkCall({ method: 'GET', url: LOVE_NOTES_READ }) (the standalone form with { page } for a second page), then assert its status before the first note assertion.

---

### 62. Network-first violated: notes/notification-bell-kinds.spec.ts:293

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/notification-bell-kinds.spec.ts:293`
**Row**: M1

**Issue**: The test loads Home and then asserts the bell's dot, a count of two lines and their texts. The lines come from the bell's read (the get_notification_lines RPC) of this load, and nothing is registered before the goto.

**Fix**: Arm interceptNetworkCall({ method: 'POST', url: '**/rest/v1/rpc/get_notification_lines' }) before page.goto('/') and assert its status before the dot and line assertions; add the glob to tests/support/helpers/reads.ts.

---

### 63. Network-first violated: notes/notification-bell-kinds.spec.ts:374

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/notification-bell-kinds.spec.ts:374`
**Row**: M1

**Issue**: The test loads Home and then asserts the bell's dot and the reminder's line. The lines come from the bell's read of this load, and nothing is registered before the goto; the dot assertion carries a 30 s timeout instead.

**Fix**: Arm the bell's read (POST **/rest/v1/rpc/get_notification_lines) with interceptNetworkCall before page.goto('/') and assert its status before the dot assertion.

---

### 64. Network-first violated: notes/notification-bell-kinds.spec.ts:384

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/notification-bell-kinds.spec.ts:384`
**Row**: M1

**Issue**: The page is reloaded and the test then asserts the bell's dot and a count of one reminder line. The lines come from the bell data the reloaded document loads, and nothing is registered before the reload.

**Fix**: Arm the bell's read (POST **/rest/v1/rpc/get_notification_lines) with interceptNetworkCall before page.reload() and assert its status before the dot and count assertions.

---

### 65. Network-first violated: notes/notification-bell.spec.ts:182

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/notification-bell.spec.ts:182`
**Row**: M1

**Issue**: The page is reloaded and the test then asserts the bell's dot and the line's text. The lines come from the bell data the reloaded document loads, and nothing is registered before the reload (the console wait at line 141 served the first load only).

**Fix**: Arm the bell's read (POST **/rest/v1/rpc/get_notification_lines) with interceptNetworkCall before page.reload() and assert its status before the dot assertion.

---

### 66. Network-first violated: notes/notification-bell.spec.ts:206

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/notification-bell.spec.ts:206`
**Row**: M1

**Issue**: The second session loads Home and the test then asserts its bell dot. The dot comes from that page's bell read, and nothing is registered on `second` before the goto.

**Fix**: Arm the standalone interceptNetworkCall({ page: second, method: 'POST', url: '**/rest/v1/rpc/get_notification_lines', timeout: SECOND_CONTEXT_READ_TIMEOUT }) before second.goto('/') and assert its status before the dot assertion.

---

### 67. Network-first violated: notes/notification-bell.spec.ts:209

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/notification-bell.spec.ts:209`
**Row**: M1

**Issue**: The test loads Home and then asserts the bell's dot and the grouped line's text. The lines come from the bell's read of this load, and nothing is registered before the goto.

**Fix**: Arm the bell's read (POST **/rest/v1/rpc/get_notification_lines) with interceptNetworkCall before page.goto('/') and assert its status before the dot assertion.

---

### 68. Network-first violated: notes/notification-bell.spec.ts:231

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/notification-bell.spec.ts:231`
**Row**: M1

**Issue**: The second session is reloaded and the next line asserts that its bell dot is hidden, an absence check on content that depends on the reloaded page's bell read. Nothing is registered on `second` before the reload, so the check can pass before that read has answered.

**Fix**: Arm the standalone interceptNetworkCall({ page: second, method: 'POST', url: '**/rest/v1/rpc/get_notification_lines', timeout: SECOND_CONTEXT_READ_TIMEOUT }) before second.reload() and await it before asserting the dot is hidden.

---

### 69. Network-first violated: notes/notification-bell.spec.ts:243

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/notification-bell.spec.ts:243`
**Row**: M1

**Issue**: The test loads Home and then asserts the bell's dot for the seeded note. The dot comes from the bell's read of this load, and nothing is registered before the goto.

**Fix**: Arm the bell's read (POST **/rest/v1/rpc/get_notification_lines) with interceptNetworkCall before page.goto('/') and assert its status before the dot assertion.

---

### 70. Network-first violated: notes/notification-bell.spec.ts:356

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/notification-bell.spec.ts:356`
**Row**: M1

**Issue**: The test loads Home, opens the bell and then asserts a count of one line in New and 50 in Old. The lines come from the bell's read of this load, and nothing is registered before the goto.

**Fix**: Arm the bell's read (POST **/rest/v1/rpc/get_notification_lines) with interceptNetworkCall before page.goto('/') and assert its status before the count assertions.

---

### 71. Network-first violated: notes/notification-bell.spec.ts:375

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/notification-bell.spec.ts:375`
**Row**: M1

**Issue**: The test loads Home and then asserts the bell's dot and polls the saved `bell-lines` copy. Both depend on the bell's read of this load; the only intercept in place is the stub for the sign-out call (line 369), which says nothing about that read.

**Fix**: Arm the bell's read (POST **/rest/v1/rpc/get_notification_lines) with interceptNetworkCall before page.goto('/') and assert its status before the dot and copy checks.

---

### 72. Network-first violated: partner/partner-past-questions-first-frame.spec.ts:172

**Severity**: P2 (Medium)
**Location**: `tests/e2e/partner/partner-past-questions-first-frame.spec.ts:172`
**Row**: M1

**Issue**: The auto fixture `seeded` navigates to /partner and the next line (173) counts the three past-question rows, with no intercept, route stub or readiness signal registered before the goto. Nothing ties the rows to the get_daily_history read that fills them; only the assertion's own retry waits for it.

**Fix**: Arm interceptNetworkCall({ method: 'POST', url: DAILY_HISTORY_READ }) before page.goto('/partner') and await its 200 before the toHaveCount(3), as partner-past-questions-offline.spec.ts lines 101-106 do for the same screen.

---

### 73. Network-first violated: photos/photos-saved-names.spec.ts:121

**Severity**: P2 (Medium)
**Location**: `tests/e2e/photos/photos-saved-names.spec.ts:121`
**Row**: M1

**Issue**: `prime` navigates to /photos and then asserts each seeded photo's tile (line 122), which comes from the photos list read, with no intercept or readiness signal registered before the goto. All three tests call it.

**Fix**: Arm `interceptNetworkCall({ method: 'GET', url: PHOTOS_LIST_READ })` before the goto and await a 200 before the tile assertions, as `openGallery` in photo-upload.spec.ts does (lines 23-25).

---

### 74. Network-first violated: photos/photos-saved-tiles.spec.ts:88

**Severity**: P2 (Medium)
**Location**: `tests/e2e/photos/photos-saved-tiles.spec.ts:88`
**Row**: M1

**Issue**: `prime` navigates to /photos and then asserts the newest seeded photo's tile (line 89), which comes from the photos list read, with no intercept or readiness signal registered before the goto. All eight tests call it.

**Fix**: Arm the `PHOTOS_LIST_READ` observer (already imported in this file) before the goto and await a 200 before the tile assertion, as `openGallery` in photo-upload.spec.ts does (lines 23-25).

---

### 75. Network-first violated: settings/anniversary-pages.spec.ts:142

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/anniversary-pages.spec.ts:142`
**Row**: M1

**Issue**: Reloads on the anniversary's own page and then asserts the URL and the heading carrying the saved name (lines 145-146) with nothing registered before the reload. The page draws the saved copy first and goes back to the Dates list if its own load answers without the row (AnniversaryPages.tsx lines 116-117, useFallBackToDates), so 'it is still the anniversary's page' can pass before the reload's own anniversaries read has answered.

**Fix**: Register the reload's own anniversaries read before page.reload() (observeReadAfterNavigation(page, { method: 'GET', url: ANNIVERSARIES_READ }) or interceptNetworkCall on ANNIVERSARIES_READ) and await its 200 before asserting the URL and heading.

---

### 76. Network-first violated: settings/date-pages.spec.ts:106

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/date-pages.spec.ts:106`
**Row**: M1

**Issue**: Opens /settings/dates/wedding by address and asserts the Wedding page is shown (line 107) with no intercept, route stub or readiness signal registered before the goto. Whether that page stays is decided by the couple-settings and partner reads: WeddingPage goes back to the Dates list once the store confirms no partner (DatePages.tsx lines 61-66 and 167), as this file's own unlinked test shows for Together since. The assertion passes on the first frame, before either read has answered.

**Fix**: Arm interceptNetworkCall({ method: 'GET', url: COUPLE_SETTINGS_READ }) before the goto and await its 200 before asserting the heading, as couple-start-date.spec.ts lines 146-148 do for /settings/dates/together-since.

---

### 77. Network-first violated: settings/date-pages.spec.ts:110

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/date-pages.spec.ts:110`
**Row**: M1

**Issue**: The reload this test is about ('should stay on the Wedding page after a reload') is followed at once by the heading and URL assertions (lines 113-114), with nothing registered before it. The fallback to the Dates list runs only after the couple-settings or partner read answers (DatePages.tsx lines 61-66 and 167), so a page that left after that answer would still pass: the assertions are satisfied on the first frame.

**Fix**: Arm interceptNetworkCall({ method: 'GET', url: COUPLE_SETTINGS_READ }) before page.reload(), await its 200, then assert the heading and URL, so 'still the Wedding page' is checked after the read that could move it.

---

### 78. Network-first violated: settings/event-pages.spec.ts:121

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/event-pages.spec.ts:121`
**Row**: M1

**Issue**: Reloads on the event's own page and then asserts the URL and the heading carrying the saved name (lines 124-125) with nothing registered before the reload. The page draws the saved copy first and goes back to the Dates list if its load answers without the event (EventPages.tsx line 221, useFallBackToDates), so 'it is still the event's page' can pass before the reload's own events read has answered.

**Fix**: Arm interceptNetworkCall({ method: 'GET', url: UPCOMING_EVENTS_READ }) before page.reload() and await its 200 before asserting, as events-history-pagination.spec.ts lines 491-493 do with EVENT_BY_ID_READ for a reload on an event page.

---

### 79. Repeated literal payload: auth/display-name-setup.spec.ts:52

**Severity**: P2 (Medium)
**Location**: `tests/e2e/auth/display-name-setup.spec.ts:52`
**Row**: M2

**Issue**: The local `createNamelessAccount` (lines 47-72) builds the throwaway-account payload inline (`{ email: '<prefix>-<unique>@test.example.com', password: TEST_USER_PASSWORD, email_confirm: true }`, no `user_metadata`) and its own delete. A helper for exactly that shape already exists and is bypassed: `createOutsiderClient` in tests/support/helpers/rls-security.ts sends the same three fields with no metadata, and `deleteOutsider` beside it is the `cleanup.defer` body; the sibling tests/e2e/auth/implicit-fragment-rejection.spec.ts:43-44 uses both.

**Fix**: Create the account with `createOutsiderClient(supabaseAdmin, 'nameless-shows')` and `cleanup.defer('delete the dedicated account', () => deleteOutsider(outsider))`, reading the email from `outsider.client.auth.getUser()` as `createThrowaway` (tests/support/helpers/throwaway-account.ts) does; keep the comment that the missing `user_metadata` is the fixture. If the helper's extra sign-in is unwanted here, give rls-security.ts an account-only export and call that from both places.

---

### 80. Repeated literal payload: notes/love-notes-back-to-reply.spec.ts:455

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-back-to-reply.spec.ts:455`
**Row**: M2

**Issue**: Inline `love_notes` insert (`from_user_id`, `to_user_id`, `content`, `idempotency_key`) plus a hand-written deferred delete (lines 462-468). M2 fires on its second clause: a factory for the `love_notes` row already exists (`seedThread(supabaseAdmin, cleanup, seeds)` with the `Seed` shape `{ content, mine, dayId?, imagePath? }` in tests/support/helpers/love-notes-thread.ts builds `from_user_id`/`to_user_id`/`content`/`couple_day_id`/`idempotency_key` for the worker pair and defers the delete) and this file builds the row by hand. The file already imports `seedThread` (line 66).

**Fix**: Replace lines 455-468 with `await seedThread(supabaseAdmin, cleanup, [{ content: arrived, mine: false }]);`, which inserts the partner's note and registers its delete.

---

### 81. Repeated literal payload: notes/love-notes-first-frame.spec.ts:333

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-first-frame.spec.ts:333`
**Row**: M2

**Issue**: Inline `love_notes` insert (`from_user_id`, `to_user_id`, `content`, `idempotency_key`) for the note that arrives. M2 fires on its second clause: a factory for the `love_notes` row already exists (`seedThread(supabaseAdmin, cleanup, seeds)` with the `Seed` shape `{ content, mine, dayId?, imagePath? }` in tests/support/helpers/love-notes-thread.ts builds `from_user_id`/`to_user_id`/`content`/`couple_day_id`/`idempotency_key` for the worker pair and defers the delete) and this file builds the row by hand. The same hand-built row also sits in love-notes-read-marker, notification-bell and notification-bell-kinds.

**Fix**: Seed the note through the factory. `seedThread` returns nothing today and this test needs the inserted row to broadcast, so have the factory return the inserted rows (or add one shared `seedPartnerNote` to tests/support/helpers/love-notes.ts that returns the row) and call that here.

---

### 82. Repeated literal payload: notes/love-notes-kept-draft.spec.ts:99

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-kept-draft.spec.ts:99`
**Row**: M2

**Issue**: Inline `love_notes` insert (`from_user_id`, `to_user_id`, `content`, `couple_day_id`, `idempotency_key`) in the `thread` fixture's loop. M2 fires on its second clause: a factory for the `love_notes` row already exists (`seedThread(supabaseAdmin, cleanup, seeds)` with the `Seed` shape `{ content, mine, dayId?, imagePath? }` in tests/support/helpers/love-notes-thread.ts builds `from_user_id`/`to_user_id`/`content`/`couple_day_id`/`idempotency_key` for the worker pair and defers the delete) and this file builds the row by hand. Sibling specs (love-notes-row-heights, love-notes-place-keeping) seed their reply notes through it with `dayId`.

**Fix**: Replace the loop at lines 98-107 with `await seedThread(supabaseAdmin, cleanup, [{ content: thread.yesterday.content, mine: false, dayId: thread.yesterday.dayId }, { content: thread.today.content, mine: false, dayId: thread.today.dayId }]);`.

---

### 83. Repeated literal payload: notes/love-notes-read-marker.spec.ts:47

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-read-marker.spec.ts:47`
**Row**: M2

**Issue**: Inline `love_notes` insert in the local `insertPartnerNote` helper. M2 fires on its second clause: a factory for the `love_notes` row already exists (`seedThread(supabaseAdmin, cleanup, seeds)` with the `Seed` shape `{ content, mine, dayId?, imagePath? }` in tests/support/helpers/love-notes-thread.ts builds `from_user_id`/`to_user_id`/`content`/`couple_day_id`/`idempotency_key` for the worker pair and defers the delete) and this file builds the row by hand. The same local helper is written again as `seedPartnerNote` in notification-bell.spec.ts and notification-bell-kinds.spec.ts.

**Fix**: Move one partner-note seeder into tests/support/helpers/love-notes.ts that returns the inserted row (this test reads `created_at`; `seedThread` returns nothing and back-dates `created_at`, so it needs that option) and import it here and in the two bell specs.

---

### 84. Repeated literal payload: notes/love-notes-reply-open.spec.ts:110

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-reply-open.spec.ts:110`
**Row**: M2

**Issue**: Inline `love_notes` insert (`from_user_id`, `to_user_id`, `content`, `couple_day_id`, `idempotency_key`) in the `thread` fixture's loop. M2 fires on its second clause: a factory for the `love_notes` row already exists (`seedThread(supabaseAdmin, cleanup, seeds)` with the `Seed` shape `{ content, mine, dayId?, imagePath? }` in tests/support/helpers/love-notes-thread.ts builds `from_user_id`/`to_user_id`/`content`/`couple_day_id`/`idempotency_key` for the worker pair and defers the delete) and this file builds the row by hand. `seedThread` also keeps the oldest-first order the comment on line 103 asks for.

**Fix**: Replace lines 104-118 with `await seedThread(supabaseAdmin, cleanup, [{ content: thread.far.content, mine: false, dayId: thread.far.dayId }, { content: thread.near.content, mine: false, dayId: thread.near.dayId }, { content: thread.today.content, mine: true, dayId: thread.today.dayId }]);`.

---

### 85. Repeated literal payload: notes/notification-bell-kinds.spec.ts:137

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/notification-bell-kinds.spec.ts:137`
**Row**: M2

**Issue**: Inline `love_notes` insert in the local `seedPartnerNote` helper, the same function notification-bell.spec.ts defines at lines 102-115 (only the `select` differs). M2 fires on its second clause: a factory for the `love_notes` row already exists (`seedThread(supabaseAdmin, cleanup, seeds)` with the `Seed` shape `{ content, mine, dayId?, imagePath? }` in tests/support/helpers/love-notes-thread.ts builds `from_user_id`/`to_user_id`/`content`/`couple_day_id`/`idempotency_key` for the worker pair and defers the delete) and this file builds the row by hand.

**Fix**: Move one partner-note seeder that returns the inserted row into tests/support/helpers/love-notes.ts (built on the `seedThread` row) and import it in both bell specs and love-notes-read-marker.spec.ts.

---

### 86. Repeated literal payload: notes/notification-bell-kinds.spec.ts:347

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/notification-bell-kinds.spec.ts:347`
**Row**: M2

**Issue**: Inline `events` insert (`user_id`, `label`, `event_date`, `created_at`, `updated_at`). M2 fires on its second clause: factories for this row already exist (`seedEvent(supabaseAdmin, { userId, label, eventDate })` in tests/support/helpers/events.ts, which this file imports helpers from, and `seedEvents` in tests/support/factories/events.ts, whose `EventSpec` already carries `createdAt`) and the file builds the row by hand.

**Fix**: Call `seedEvent(supabaseAdmin, { userId, label, eventDate: addDays(dueDay, 1), createdAt: added })`, adding an optional `createdAt` (and `updatedAt` if the reminder job reads it) to `SeedEventOverrides` the way `EventSpec.createdAt` already does.

---

### 87. Repeated literal payload: notes/notification-bell.spec.ts:105

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/notification-bell.spec.ts:105`
**Row**: M2

**Issue**: Inline `love_notes` insert in the local `seedPartnerNote` helper, the same function notification-bell-kinds.spec.ts defines at lines 134-147 (only the `select` differs). M2 fires on its second clause: a factory for the `love_notes` row already exists (`seedThread(supabaseAdmin, cleanup, seeds)` with the `Seed` shape `{ content, mine, dayId?, imagePath? }` in tests/support/helpers/love-notes-thread.ts builds `from_user_id`/`to_user_id`/`content`/`couple_day_id`/`idempotency_key` for the worker pair and defers the delete) and this file builds the row by hand.

**Fix**: Move one partner-note seeder that returns the inserted row (`id`, `created_at`) into tests/support/helpers/love-notes.ts (built on the `seedThread` row) and import it in both bell specs and love-notes-read-marker.spec.ts.

---

### 88. Repeated literal payload: settings/anniversary-pages.spec.ts:54

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/anniversary-pages.spec.ts:54`
**Row**: M2

**Issue**: The `anniversaries` insert payload (`{ user_id, event_date, label, description? }`) is built inline three times in this file (lines 54, 62 and 178), each followed by the same `.select('id').single()` + error check + `seededIds.push`. No factory for the shape exists under tests/support (account-data-offline-copy.spec.ts:88-90 builds it inline as well).

**Fix**: Add a `seedAnniversary(supabaseAdmin, cleanup, { userId, label, eventDate?, description? })` helper beside `seedEvent` in tests/support/helpers/events.ts (defaults for the date, delete-by-id deferred through `cleanup`) and call it at the three sites; the afterEach id list then goes away.

---

### 89. Repeated literal payload: settings/birthdays-wedding.spec.ts:139

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/birthdays-wedding.spec.ts:139`
**Row**: M2

**Issue**: The throwaway-account payload (`auth.admin.createUser({ email, password, email_confirm, user_metadata })`, its deferred delete, and the two `users.update({ partner_id })` writes at 159-165) is built inline in `createThrowawayCouple`, bypassing the repo's factory for exactly this shape: `createThrowaway` and `linkThrowaways` in tests/support/helpers/throwaway-account.ts, which partner-connect.spec.ts and the partner-past-questions specs use.

**Fix**: Replace `createThrowawayCouple` with `const self = await createThrowaway(supabaseAdmin, cleanup, 'self'); const partner = await createThrowaway(supabaseAdmin, cleanup, 'partner'); await linkThrowaways(supabaseAdmin, self.userId, partner.userId);` (both return `userId` and `email`).

---

### 90. Multi-concern test: notes/love-notes-back-to-reply.spec.ts:440

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-back-to-reply.spec.ts:440`
**Row**: M3

**Issue**: One test asserts three unrelated subjects: the New message button and the arrived note in the store (lines 490-499), the tapped reply's scroll position (line 500), and the notes' entrance animation from the frame recording, which is backlog bug 9 and is not in the title (lines 502-518: no note shown on Back fades in, the arrived note plays its entrance, no other note does). A failure in the animation half reports under a title about the button and the reply's place.

**Fix**: Keep this test to the title's two outcomes and move lines 501-518 into a test of its own (for example '[P1] a note that arrived while away plays its entrance and no other note fades in'), sharing the set-up through a helper.

---

### 91. Multi-concern test: notes/notification-bell-kinds.spec.ts:160

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/notification-bell-kinds.spec.ts:160`
**Row**: M3

**Issue**: One test asserts three unrelated subjects, which its own title lists: live delivery of the partner's event line (lines 208-214), the text-wrapping layout at 360px read from DOM geometry (lines 217-230), and the read rules (opening Home leaves the item unread, lines 233-239; a tap reads it on the server and moves it to Old, lines 242-255). A layout failure and a read-state failure both report as 12.2-E2E-001.

**Fix**: Split into '[P0] the partner adds an event: the line arrives live', '[P1] a long event title wraps whole at 360px' (the line can be seeded through the service client, with no second context) and '[P0] opening Home leaves the event line unread and a tap moves it to Old'.

---

### 92. Multi-concern test: partner/partner-streak.spec.ts:294

**Severity**: P2 (Medium)
**Location**: `tests/e2e/partner/partner-streak.spec.ts:294`
**Row**: M3

**Issue**: One test (run in light and dark) asserts six unrelated subjects: the title's text and Playfair Display font (303-307), the page's kit background colour (310), the streak card's stubbed numbers (311-312), no horizontal overflow (314), the old mood view's absence (315) and no emoji in the view's text (316). Its name covers only the first two, so a failure of any other prints under a title about the heading font.

**Fix**: Split by subject as settings-kit.spec.ts does for the Settings page (one test each for the card colour, the quiet button and the sideways scroll), sharing `openStubbedPartner`.

---

### 93. Multi-concern test: partner/partner-streak.spec.ts:339

**Severity**: P2 (Medium)
**Location**: `tests/e2e/partner/partner-streak.spec.ts:339`
**Row**: M3

**Issue**: One test asserts five unrelated subjects of the unlinked Partner page: the Connect UI's email field (366), the kit page and card colours (367-371), the streak card's absence (372), no horizontal overflow (373) and no emoji in the view's text (374).

**Fix**: Split by subject as settings-kit.spec.ts does (colours, overflow and copy each in their own test), sharing the two stubs through a helper.

---

### 94. Multi-concern test: settings/anniversary-pages.spec.ts:41

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/anniversary-pages.spec.ts:41`
**Row**: M3

**Issue**: One 127-line test drives six independent behaviours of the anniversary page on one seeded row: the Name save (103-115), the Date save (117-128), the Note save (130-139), staying on the page across a reload (141-146), Cancel on the delete dialog (148-156) and the confirmed delete (158-166). A failure in any of them reports as 'should edit each field ... then delete it after a Cancel'.

**Fix**: Seed the row per test and give each behaviour its own test (edit Name, edit Date, edit Note, reload stays, Cancel keeps, Delete removes); a `seedAnniversary` helper (see the M2 finding at line 54) makes the per-test setup one line.

---

### 95. Multi-concern test: settings/event-pages.spec.ts:44

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/event-pages.spec.ts:44`
**Row**: M3

**Issue**: One 103-line test drives seven independent behaviours of the event page on one seeded row: the Name save (77-87), the Date save (89-100), the Note save (102-109), the Icon save (111-118), staying on the page across a reload (120-125), Cancel on the delete dialog (127-135) and the confirmed delete (137-145). A failure in any of them reports as 'should edit each field ... then delete it after a Cancel'.

**Fix**: Give each behaviour its own test over a row seeded with `seedEvent` (already imported): edit Name, edit Date, edit Note, edit Icon, reload stays, Cancel keeps, Delete removes.

---

### 96. Multi-concern test: settings/settings-stack.spec.ts:43

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/settings-stack.spec.ts:43`
**Row**: M3

**Issue**: One test asserts five unrelated subjects: Settings' own bar replacing the app header (52-55), the push as one history entry with the h1 focused (64-70), the offline banner's count and position under the bar (78-81), the offline choice saved to localStorage with no request sent (86-90), and Back restoring the row's value and focus without growing history (97-102). The title itself joins three of them with 'and'.

**Fix**: Split into a push test (history entry, focus, own bar), an offline-choice test (banner placement, saved value, no requests) and a back test (row value, focus, history length); `reportConnectionType` and `openSettingsFromHome` already make the shared setup two lines.

---

### 97. Excessive nesting: settings/settings-touch-floor.spec.ts:265

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/settings-touch-floor.spec.ts:265`
**Row**: M7

**Issue**: The test body nests four blocks deep here: the `measure` closure (254) > `for (const scheme of SCHEMES)` (255) > `for (const v of axe.violations)` (264) > `for (const node of v.nodes)` (265).

**Fix**: Hoist `measure` (with `settled`) to a module-level helper that takes `page`, `palette` and `findings`, and flatten the axe loop with `axe.violations.flatMap((v) => v.nodes)`, so the test body holds only the walk.

---

### 98. Configured utility bypassed: auth/logout.spec.ts:159

**Severity**: P2 (Medium)
**Location**: `tests/e2e/auth/logout.spec.ts:159`
**Row**: M9

**Issue**: `page.route` stubs the auth token-refresh call (REFRESH_ROUTE is '**/auth/v1/token?grant_type=refresh_token*', an application API endpoint) with a 400, and no `// playwright-utils deviation: <reason>` comment sits on the line or directly above it (line 158 is an ordinary comment). Mandate REQUIRED row: "Observe or stub an HTTP call in a UI test | `page.route()`, `page.waitForResponse()`, manual `JSON.parse` | `interceptNetworkCall({ url, fulfillResponse? })`". Convention playwrightUtils is established (4 of 8 sampled files outside the review set), so the row keeps MEDIUM.

**Fix**: Replace with `interceptNetworkCall({ method: 'POST', url: REFRESH_ROUTE, fulfillResponse: { status: 400, body: { code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token: Refresh Token Not Found' } } })`. If the stub has to be in place before the refresh is triggered and the utility cannot guarantee that, keep `page.route` and put the `// playwright-utils deviation: <reason>` line above it, as lines 416, 421 and 426 of this file do.

---

### 99. Configured utility bypassed: auth/logout.spec.ts:194

**Severity**: P2 (Medium)
**Location**: `tests/e2e/auth/logout.spec.ts:194`
**Row**: M9

**Issue**: `page.route` aborts the auth token-refresh call (REFRESH_ROUTE, an application API endpoint) with no `// playwright-utils deviation: <reason>` comment on the line or directly above it. Mandate REQUIRED row: "Observe or stub an HTTP call in a UI test | `page.route()`, `page.waitForResponse()`, manual `JSON.parse` | `interceptNetworkCall({ url, fulfillResponse? })`". Convention playwrightUtils is established (4 of 8 sampled files outside the review set), so the row keeps MEDIUM.

**Fix**: Replace with `interceptNetworkCall({ url: REFRESH_ROUTE, handler: (route) => route.abort('internetdisconnected') })`, or call the shared `abortReads(page, REFRESH_ROUTE)` from tests/support/helpers/abort-reads.ts, whose `page.route` already carries the deviation comment; if the error code must stay 'internetdisconnected', keep `page.route` and add the deviation comment above it.

---

### 100. Configured utility bypassed: auth/sign-in-first-frame.spec.ts:110

**Severity**: P2 (Medium)
**Location**: `tests/e2e/auth/sign-in-first-frame.spec.ts:110`
**Row**: M9

**Issue**: `page.waitForResponse` observes the sign-in token call ('**/auth/v1/token**', an application API endpoint the URL glob matches) with no `// playwright-utils deviation: <reason>` comment. Mandate REQUIRED row: "Observe or stub an HTTP call in a UI test | `page.route()`, `page.waitForResponse()`, manual `JSON.parse` | `interceptNetworkCall({ url, fulfillResponse? })`". Convention playwrightUtils is established (4 of 8 sampled files outside the review set), so the row keeps MEDIUM.

**Fix**: Replace with the standalone utility, as tests/e2e/auth/google-oauth.spec.ts:52 does: `const tokenResponse = interceptNetworkCall({ page, method: 'POST', url: '**/auth/v1/token**' })`, armed before the click and awaited where `await tokenResponse` is now.

---

### 101. Configured utility bypassed: daily/daily-pinned-line.spec.ts:69

**Severity**: P2 (Medium)
**Location**: `tests/e2e/daily/daily-pinned-line.spec.ts:69`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the store's `dailyDay.status` to be set (the `expect` on line 68 and this `.poll(` are one call), with no `// playwright-utils deviation: <reason>` comment. Mandate REQUIRED row: "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`". Convention playwrightUtils is established (4 of 8 sampled files outside the review set), so the row keeps MEDIUM.

**Fix**: Replace with the repo's wrapper over the utility, `recurseUntil` from tests/support/helpers/recurse.ts (its header gives the mapping: `await expect.poll(read, { message }).toX(y)` becomes `await recurseUntil(read, (v) => { expect(v, message).toX(y); })`): `await recurseUntil(() => page.evaluate(() => window.__APP_STORE__?.getState().dailyDay?.status ?? null), (v) => { expect(v).not.toBeNull(); });`

---

### 102. Configured utility bypassed: daily/daily-pinned-line.spec.ts:177

**Severity**: P2 (Medium)
**Location**: `tests/e2e/daily/daily-pinned-line.spec.ts:177`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the second session's store to hold an answered day (the `expect` on line 176 and this `.poll(` are one call), with no `// playwright-utils deviation: <reason>` comment. Mandate REQUIRED row: "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`". Convention playwrightUtils is established (4 of 8 sampled files outside the review set), so the row keeps MEDIUM.

**Fix**: Replace with the repo's wrapper over the utility, `recurseUntil` from tests/support/helpers/recurse.ts (its header gives the mapping: `await expect.poll(read, { message }).toX(y)` becomes `await recurseUntil(read, (v) => { expect(v, message).toX(y); })`): `await recurseUntil(() => second.evaluate(...), (v) => { expect(v).toMatch(/^(me|both)$/); });` with the same reader function.

---

### 103. Configured utility bypassed: daily/daily-pinned-line.spec.ts:283

**Severity**: P2 (Medium)
**Location**: `tests/e2e/daily/daily-pinned-line.spec.ts:283`
**Row**: M9

**Issue**: Bare `expect.poll` waits for no `get_daily_day` read to be in flight, with no `// playwright-utils deviation: <reason>` comment. Mandate REQUIRED row: "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`". Convention playwrightUtils is established (4 of 8 sampled files outside the review set), so the row keeps MEDIUM.

**Fix**: Replace with the repo's wrapper over the utility, `recurseUntil` from tests/support/helpers/recurse.ts (its header gives the mapping: `await expect.poll(read, { message }).toX(y)` becomes `await recurseUntil(read, (v) => { expect(v, message).toX(y); })`): `await recurseUntil(async () => dayReads.inFlight(), (v) => { expect(v).toBe(0); });`

---

### 104. Configured utility bypassed: daily/daily-pinned-line.spec.ts:292

**Severity**: P2 (Medium)
**Location**: `tests/e2e/daily/daily-pinned-line.spec.ts:292`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the midnight re-read to start, with no `// playwright-utils deviation: <reason>` comment. Mandate REQUIRED row: "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`". Convention playwrightUtils is established (4 of 8 sampled files outside the review set), so the row keeps MEDIUM.

**Fix**: Replace with the repo's wrapper over the utility, `recurseUntil` from tests/support/helpers/recurse.ts (its header gives the mapping: `await expect.poll(read, { message }).toX(y)` becomes `await recurseUntil(read, (v) => { expect(v, message).toX(y); })`): `await recurseUntil(async () => dayReads.started(), (v) => { expect(v).toBeGreaterThan(readsBefore); });`

---

### 105. Configured utility bypassed: daily/daily-pinned-line.spec.ts:326

**Severity**: P2 (Medium)
**Location**: `tests/e2e/daily/daily-pinned-line.spec.ts:326`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the store's `dailyDay` to equal `{ status: 'unlinked' }` (the `expect` on line 325 and this `.poll(` are one call), with no `// playwright-utils deviation: <reason>` comment. Mandate REQUIRED row: "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`". Convention playwrightUtils is established (4 of 8 sampled files outside the review set), so the row keeps MEDIUM.

**Fix**: Replace with the repo's wrapper over the utility, `recurseUntil` from tests/support/helpers/recurse.ts (its header gives the mapping: `await expect.poll(read, { message }).toX(y)` becomes `await recurseUntil(read, (v) => { expect(v, message).toX(y); })`): `await recurseUntil(() => page.evaluate(() => window.__APP_STORE__?.getState().dailyDay), (v) => { expect(v).toEqual({ status: 'unlinked' }); });`

---

### 106. Configured utility bypassed: home/events-empty-first-frame.spec.ts:85

**Severity**: P2 (Medium)
**Location**: `tests/e2e/home/events-empty-first-frame.spec.ts:85`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the saved `events` copy to be `[]`. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(() => savedLocalCopy<unknown[]>(page, 'events'), (copy) => { expect(copy, 'premise: the copy is saved empty').toEqual([]); });`

---

### 107. Configured utility bypassed: home/events-empty-first-frame.spec.ts:301

**Severity**: P2 (Medium)
**Location**: `tests/e2e/home/events-empty-first-frame.spec.ts:301`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the saved `events` copy to hold one row. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(async () => (await savedLocalCopy<unknown[]>(page, 'events'))?.length, (length) => { expect(length, 'premise: the copy holds the one past event').toBe(1); });`

---

### 108. Configured utility bypassed: navigation/dock.spec.ts:137

**Severity**: P2 (Medium)
**Location**: `tests/e2e/navigation/dock.spec.ts:137`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the page to have scrolled. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(() => page.evaluate(() => window.scrollY), (y) => { expect(y).toBeGreaterThan(0); });`

---

### 109. Configured utility bypassed: navigation/dock.spec.ts:142

**Severity**: P2 (Medium)
**Location**: `tests/e2e/navigation/dock.spec.ts:142`
**Row**: M9

**Issue**: Bare `expect.poll` waits for Home to be taller than the viewport. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(() => page.evaluate(() => document.documentElement.scrollHeight - innerHeight), (overflow) => { expect(overflow).toBeGreaterThan(0); });`

---

### 110. Configured utility bypassed: navigation/views-first-frame.spec.ts:132

**Severity**: P2 (Medium)
**Location**: `tests/e2e/navigation/views-first-frame.spec.ts:132`
**Row**: M9

**Issue**: Bare `expect.poll` waits for each of the screen's saved copies to exist. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(() => savedLocalCopy<unknown>(page, kind), (copy) => { expect(copy, `premise: the ${kind} copy is saved`).not.toBeNull(); });`

---

### 111. Configured utility bypassed: notes/love-notes-back-to-reply.spec.ts:291

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-back-to-reply.spec.ts:291`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the older reply's box to reach the store. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(() => page.evaluate((content) => window.__APP_STORE__?.getState().notes.find((note) => note.content === content)?.replyDay !== undefined, fixture.older), (has) => { expect(has).toBe(true); });`

---

### 112. Configured utility bypassed: notes/love-notes-back-to-reply.spec.ts:358

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-back-to-reply.spec.ts:358`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the store to report `notesIsLoading`. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(() => page.evaluate(() => window.__APP_STORE__?.getState().notesIsLoading), (loading) => { expect(loading).toBe(true); });`

---

### 113. Configured utility bypassed: notes/love-notes-back-to-reply.spec.ts:364

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-back-to-reply.spec.ts:364`
**Row**: M9

**Issue**: `page.waitForResponse` observes the app's older-page read of `love_notes_visible` (an application API endpoint). playwright-utils-mandate.md REQUIRED row "Observe or stub an HTTP call in a UI test | `page.route()`, `page.waitForResponse()`, manual `JSON.parse` | `interceptNetworkCall({ url, fulfillResponse? })`"; the URL is pattern-matchable, so the "cannot pattern-match by URL" exception does not apply, and no `// playwright-utils deviation:` comment is on or above the statement (the repo writes one above such calls elsewhere, e.g. tests/e2e/settings/events-load-recovery.spec.ts:175). Convention playwrightUtils is established (4 of 8 sampled files). The file header's deviation note (lines 34-36) names only `page.route`.

**Fix**: `page.waitForResponse((response) => isOlderNotesRead(response.url()))` becomes `interceptNetworkCall({ method: 'GET', url: '**/rest/v1/love_notes_visible?*created_at=lt.*' })` (the glob form of `isOlderNotesRead`; add a constant beside `OLDER_NOTES_FILTER` in tests/support/helpers/reads.ts) and `expect((await olderRead).status).toBe(200)`. If the `page.route` still held on `LOVE_NOTES_READ` (line 345) rules that out, record it with a `// playwright-utils deviation: <reason>` comment above this line.

---

### 114. Configured utility bypassed: notes/love-notes-back-to-reply.spec.ts:367

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-back-to-reply.spec.ts:367`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the store to hold all notes. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(notesInPage, (count) => { expect(count).toBe(TOTAL); });`

---

### 115. Configured utility bypassed: notes/love-notes-back-to-reply.spec.ts:414

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-back-to-reply.spec.ts:414`
**Row**: M9

**Issue**: `page.waitForResponse` observes the app's older-page read of `love_notes_visible` (an application API endpoint). playwright-utils-mandate.md REQUIRED row "Observe or stub an HTTP call in a UI test | `page.route()`, `page.waitForResponse()`, manual `JSON.parse` | `interceptNetworkCall({ url, fulfillResponse? })`"; the URL is pattern-matchable, so the "cannot pattern-match by URL" exception does not apply, and no `// playwright-utils deviation:` comment is on or above the statement (the repo writes one above such calls elsewhere, e.g. tests/e2e/settings/events-load-recovery.spec.ts:175). Convention playwrightUtils is established (4 of 8 sampled files). The file header's deviation note (lines 34-36) names only `page.route`.

**Fix**: `page.waitForResponse((response) => isOlderNotesRead(response.url()))` becomes `interceptNetworkCall({ method: 'GET', url: '**/rest/v1/love_notes_visible?*created_at=lt.*' })` and `expect((await olderRead).status).toBe(200)`. If the `page.route` held on `LOVE_NOTES_READ` (line 387) rules that out, record it with a `// playwright-utils deviation: <reason>` comment above this line.

---

### 116. Configured utility bypassed: notes/love-notes-back-to-reply.spec.ts:419

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-back-to-reply.spec.ts:419`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the older load to settle. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(() => page.evaluate(() => window.__APP_STORE__?.getState().notesIsLoading), (loading) => { expect(loading, 'the older load settled before Back').toBe(false); });`

---

### 117. Configured utility bypassed: notes/love-notes-back-to-reply.spec.ts:434

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-back-to-reply.spec.ts:434`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the store to hold all notes. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(notesInPage, (count) => { expect(count).toBe(TOTAL); });`

---

### 118. Configured utility bypassed: notes/love-notes-back-to-reply.spec.ts:492

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-back-to-reply.spec.ts:492`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the arrived note to reach the store. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(() => page.evaluate((content) => window.__APP_STORE__?.getState().notes.some((note) => note.content === content), arrived), (has) => { expect(has).toBe(true); });`

---

### 119. Configured utility bypassed: notes/love-notes-back-to-reply.spec.ts:539

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-back-to-reply.spec.ts:539`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the kept thread place to be dropped. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(() => page.evaluate(() => window.__APP_STORE__?.getState().noteThreadPlace), (place) => { expect(place).toBeNull(); });`

---

### 120. Configured utility bypassed: notes/love-notes-first-frame.spec.ts:98

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-first-frame.spec.ts:98`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the saved `love-notes` copy to hold the newest note and both replies. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(async () => { /* same reading */ }, (saved) => { expect(saved).toBe(true); });`

---

### 121. Configured utility bypassed: notes/love-notes-first-frame.spec.ts:148

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-first-frame.spec.ts:148`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the aborted thread read to be counted. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await readsPast(reads, 0);` (tests/support/helpers/abort-reads.ts, built on `recurseUntil`), as events-empty-first-frame.spec.ts does

---

### 122. Configured utility bypassed: notes/love-notes-first-frame.spec.ts:268

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-first-frame.spec.ts:268`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the refused send to be counted. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(async () => sendsAborted, (count) => { expect(count, 'premise: the send was refused').toBeGreaterThan(0); });`

---

### 123. Configured utility bypassed: notes/love-notes-first-frame.spec.ts:297

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-first-frame.spec.ts:297`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the aborted thread read to be counted. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await readsPast(reads, 0);` (tests/support/helpers/abort-reads.ts, built on `recurseUntil`)

---

### 124. Configured utility bypassed: notes/love-notes-first-frame.spec.ts:300

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-first-frame.spec.ts:300`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the failed read to settle. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(() => page.evaluate(() => window.__APP_STORE__?.getState().notesIsLoading), (loading) => { expect(loading).toBe(false); });`

---

### 125. Configured utility bypassed: notes/love-notes-first-frame.spec.ts:365

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-first-frame.spec.ts:365`
**Row**: M9

**Issue**: `page.waitForResponse` observes the note's POST to `/rest/v1/love_notes` (an application API endpoint) with a hand-written URL-and-method predicate. playwright-utils-mandate.md REQUIRED row "Observe or stub an HTTP call in a UI test | `page.route()`, `page.waitForResponse()`, manual `JSON.parse` | `interceptNetworkCall({ url, fulfillResponse? })`"; the URL is pattern-matchable, so the "cannot pattern-match by URL" exception does not apply, and no `// playwright-utils deviation:` comment is on or above the statement (the repo writes one above such calls elsewhere, e.g. tests/e2e/settings/events-load-recovery.spec.ts:175). Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: `page.waitForResponse((response) => response.url().includes('/rest/v1/love_notes') && response.request().method() === 'POST')` becomes `const posted = interceptNetworkCall({ method: 'POST', url: LOVE_NOTE_SEND })` (the glob in tests/support/helpers/reads.ts), with the assertion on `(await posted).status`.

---

### 126. Configured utility bypassed: notes/love-notes-place-keeping.spec.ts:226

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-place-keeping.spec.ts:226`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the held question-box reads to be counted. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(async () => held, (count) => { expect(count, 'the page asks for its boxes').toBeGreaterThan(0); });`

---

### 127. Configured utility bypassed: notes/love-notes-place-keeping.spec.ts:241

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-place-keeping.spec.ts:241`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the older page to land in the store. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(() => notesInStore(page), (count) => { expect(count).toBeGreaterThanOrEqual(seeds.length); });`

---

### 128. Configured utility bypassed: notes/love-notes-reply-open.spec.ts:301

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-reply-open.spec.ts:301`
**Row**: M9

**Issue**: Bare `expect.poll` waits for `partnerHistoryTarget` to clear. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(() => page.evaluate(() => window.__APP_STORE__?.getState().partnerHistoryTarget), (target) => { expect(target).toBeNull(); });`

---

### 129. Configured utility bypassed: notes/love-notes-saved-pictures.spec.ts:128

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-saved-pictures.spec.ts:128`
**Row**: M9

**Issue**: Bare `expect.poll` waits for each picture to be in the image cache. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(() => imageCached(page, picture.path), (cached) => { expect(cached, `premise: ${picture.path} is cached`).toBe(true); });`

---

### 130. Configured utility bypassed: notes/love-notes-saved-pictures.spec.ts:132

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-saved-pictures.spec.ts:132`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the saved `love-notes` copy to hold the older page and both replies. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(async () => { /* same reading */ }, (saved) => { expect(saved).toBe(true); });`

---

### 131. Configured utility bypassed: notes/love-notes-saved-pictures.spec.ts:311

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-saved-pictures.spec.ts:311`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the aborted thread read to be counted. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await readsPast(reads, 0);` (tests/support/helpers/abort-reads.ts, built on `recurseUntil`)

---

### 132. Configured utility bypassed: notes/love-notes-saved-pictures.spec.ts:313

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-saved-pictures.spec.ts:313`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the failed read to settle. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(() => page.evaluate(() => window.__APP_STORE__?.getState().notesIsLoading), (loading) => { expect(loading).toBe(false); });`

---

### 133. Configured utility bypassed: notes/love-notes-saved-pictures.spec.ts:391

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-saved-pictures.spec.ts:391`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the held download to be counted. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(async () => held, (count) => { expect(count, 'premise: the download was asked for').toBeGreaterThan(0); });`

---

### 134. Configured utility bypassed: notes/love-notes-saved-pictures.spec.ts:398

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/love-notes-saved-pictures.spec.ts:398`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the picture to reach the image cache. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(() => imageCached(page, late.path), (cached) => { expect(cached).toBe(true); });`

---

### 135. Configured utility bypassed: notes/notification-bell-kinds.spec.ts:200

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/notification-bell-kinds.spec.ts:200`
**Row**: M9

**Issue**: `partnerPage.waitForResponse` observes the partner's POST to `/rest/v1/events` (an application API endpoint) with a hand-written URL-and-method predicate. playwright-utils-mandate.md REQUIRED row "Observe or stub an HTTP call in a UI test | `page.route()`, `page.waitForResponse()`, manual `JSON.parse` | `interceptNetworkCall({ url, fulfillResponse? })`"; the URL is pattern-matchable, so the "cannot pattern-match by URL" exception does not apply, and no `// playwright-utils deviation:` comment is on or above the statement (the repo writes one above such calls elsewhere, e.g. tests/e2e/settings/events-load-recovery.spec.ts:175). Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: `partnerPage.waitForResponse((response) => response.url().includes('/rest/v1/events') && response.request().method() === 'POST')` becomes the standalone `interceptNetworkCall({ page: partnerPage, method: 'POST', url: EVENTS_WRITE, timeout: SECOND_CONTEXT_READ_TIMEOUT })` from '@seontechnologies/playwright-utils/intercept-network-call' (the form love-notes-reply.spec.ts uses for a second-context page), then `expect((await created).status).toBe(201)`.

---

### 136. Configured utility bypassed: notes/notification-bell.spec.ts:273

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/notification-bell.spec.ts:273`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the `bell-lines` copy to be saved. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(() => savedLocalCopy(page, BELL_LINES_KIND), (copy) => { expect(copy).not.toBeNull(); });`

---

### 137. Configured utility bypassed: notes/notification-bell.spec.ts:280

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/notification-bell.spec.ts:280`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the offline visit to be kept. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(() => savedLocalCopy(page, BELL_PENDING_KIND), (copy) => { expect(copy, 'the visit is kept').not.toBeNull(); });`

---

### 138. Configured utility bypassed: notes/notification-bell.spec.ts:306

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/notification-bell.spec.ts:306`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the kept visit to be sent and cleared. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(() => savedLocalCopy(page, BELL_PENDING_KIND), (copy) => { expect(copy).toBeNull(); });`

---

### 139. Configured utility bypassed: notes/notification-bell.spec.ts:377

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/notification-bell.spec.ts:377`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the `bell-lines` copy to be saved. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(() => savedLocalCopy(page, BELL_LINES_KIND), (copy) => { expect(copy).not.toBeNull(); });`

---

### 140. Configured utility bypassed: notes/notification-bell.spec.ts:387

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/notification-bell.spec.ts:387`
**Row**: M9

**Issue**: Bare `expect.poll` waits for sign-out to delete the account's `bell-lines` copy. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(() => savedLocalCopy(page, BELL_LINES_KIND, userId), (copy) => { expect(copy, 'the lines copy').toBeNull(); });`

---

### 141. Configured utility bypassed: notes/notification-bell.spec.ts:390

**Severity**: P2 (Medium)
**Location**: `tests/e2e/notes/notification-bell.spec.ts:390`
**Row**: M9

**Issue**: Bare `expect.poll` waits for sign-out to delete the account's kept visit. playwright-utils-mandate.md REQUIRED row "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`"; no `// playwright-utils deviation:` comment on or above the statement. Convention playwrightUtils is established (4 of 8 sampled files).

**Fix**: Replace with the repo's `recurse` wrapper from tests/support/helpers/recurse.ts (its header gives the mapping): `await recurseUntil(() => savedLocalCopy(page, BELL_PENDING_KIND, userId), (copy) => { expect(copy, 'the kept visit').toBeNull(); });`

---

### 142. Configured utility bypassed: offline/account-data-offline-copy.spec.ts:97

**Severity**: P2 (Medium)
**Location**: `tests/e2e/offline/account-data-offline-copy.spec.ts:97`
**Row**: M9

**Issue**: page.waitForResponse on the application's /rest/v1/anniversaries read (and a manual `await loaded.json()` parse at line 111) with no `// playwright-utils deviation:` comment; lines 94-96 explain the wait in prose but not in the protocol form the same construct carries in love-notes-offline-copy.spec.ts:165 and :176. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Observe or stub an HTTP call in a UI test': `page.waitForResponse(...)` + `await loaded.json()` becomes `const settingsRead = interceptNetworkCall({ method: 'GET', url: ANNIVERSARIES_READ })` then `const { status, responseJson } = await settingsRead`. If the body predicate (the read that carries `label`) is the part the utility cannot express, record it above line 97 as `// playwright-utils deviation: <reason>`.

---

### 143. Configured utility bypassed: offline/love-notes-offline-copy.spec.ts:123

**Severity**: P2 (Medium)
**Location**: `tests/e2e/offline/love-notes-offline-copy.spec.ts:123`
**Row**: M9

**Issue**: page.route aborts the app's Supabase Storage endpoint (`**/storage/v1/object/**`, which carries the signed-URL API calls as well as the image bytes) with no `// playwright-utils deviation:` comment on or directly above the statement; the deviation comment at line 118 sits above the previous statement (lines 119-122), and this file's sibling account-data-offline-copy.spec.ts:248-251 repeats the comment for each route. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Observe or stub an HTTP call in a UI test': `page.route(STORAGE, (route) => route.abort())` becomes `interceptNetworkCall({ url: STORAGE, handler: (route) => route.abort() })`; if the route must be awaited before the reload, add its own `// playwright-utils deviation: <reason>` line directly above line 123.

---

### 144. Configured utility bypassed: offline/web-update-no-reload.spec.ts:199

**Severity**: P2 (Medium)
**Location**: `tests/e2e/offline/web-update-no-reload.spec.ts:199`
**Row**: M9

**Issue**: Bare `expect.poll` waits on an eventually-true condition (service-worker state read through page.evaluate) with no `// playwright-utils deviation:` comment; every other spec in this folder polls through `recurseUntil` (tests/support/helpers/recurse.ts), the repo's wrapper over playwright-utils `recurse`. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Wait for an async or eventually consistent condition': bare `expect.poll` becomes `recurse(fn, predicate, { timeout })`. Here: `expect.poll(() => controlChanges(page)).toBeGreaterThan(0)` becomes `recurseUntil(<same read>, (v) => { expect(v)<same matcher>; })` imported from '../../support/helpers/recurse'.

---

### 145. Configured utility bypassed: offline/web-update-no-reload.spec.ts:297

**Severity**: P2 (Medium)
**Location**: `tests/e2e/offline/web-update-no-reload.spec.ts:297`
**Row**: M9

**Issue**: Bare `expect.poll` waits on an eventually-true condition (service-worker state read through page.evaluate) with no `// playwright-utils deviation:` comment; every other spec in this folder polls through `recurseUntil` (tests/support/helpers/recurse.ts), the repo's wrapper over playwright-utils `recurse`. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Wait for an async or eventually consistent condition': bare `expect.poll` becomes `recurse(fn, predicate, { timeout })`. Here: `expect.poll(() => hasWaitingWorker(page)).toBe(true)` becomes `recurseUntil(<same read>, (v) => { expect(v)<same matcher>; })` imported from '../../support/helpers/recurse'.

---

### 146. Configured utility bypassed: offline/web-update-no-reload.spec.ts:306

**Severity**: P2 (Medium)
**Location**: `tests/e2e/offline/web-update-no-reload.spec.ts:306`
**Row**: M9

**Issue**: Bare `expect.poll` waits on an eventually-true condition (service-worker state read through page.evaluate) with no `// playwright-utils deviation:` comment; every other spec in this folder polls through `recurseUntil` (tests/support/helpers/recurse.ts), the repo's wrapper over playwright-utils `recurse`. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Wait for an async or eventually consistent condition': bare `expect.poll` becomes `recurse(fn, predicate, { timeout })`. Here: `expect.poll(() => takeOverAsks(page)).toBeGreaterThan(0)` becomes `recurseUntil(<same read>, (v) => { expect(v)<same matcher>; })` imported from '../../support/helpers/recurse'.

---

### 147. Configured utility bypassed: offline/web-update-no-reload.spec.ts:326

**Severity**: P2 (Medium)
**Location**: `tests/e2e/offline/web-update-no-reload.spec.ts:326`
**Row**: M9

**Issue**: Bare `expect.poll` waits on an eventually-true condition (service-worker state read through page.evaluate) with no `// playwright-utils deviation:` comment; every other spec in this folder polls through `recurseUntil` (tests/support/helpers/recurse.ts), the repo's wrapper over playwright-utils `recurse`. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Wait for an async or eventually consistent condition': bare `expect.poll` becomes `recurse(fn, predicate, { timeout })`. Here: `expect.poll(() => hasWaitingWorker(page)).toBe(true)` becomes `recurseUntil(<same read>, (v) => { expect(v)<same matcher>; })` imported from '../../support/helpers/recurse'.

---

### 148. Configured utility bypassed: offline/web-update-no-reload.spec.ts:337

**Severity**: P2 (Medium)
**Location**: `tests/e2e/offline/web-update-no-reload.spec.ts:337`
**Row**: M9

**Issue**: Bare `expect.poll` waits on an eventually-true condition (service-worker state read through page.evaluate) with no `// playwright-utils deviation:` comment; every other spec in this folder polls through `recurseUntil` (tests/support/helpers/recurse.ts), the repo's wrapper over playwright-utils `recurse`. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Wait for an async or eventually consistent condition': bare `expect.poll` becomes `recurse(fn, predicate, { timeout })`. Here: `expect.poll(() => hasWaitingWorker(page)).toBe(false)` becomes `recurseUntil(<same read>, (v) => { expect(v)<same matcher>; })` imported from '../../support/helpers/recurse'.

---

### 149. Configured utility bypassed: offline/web-update-no-reload.spec.ts:360

**Severity**: P2 (Medium)
**Location**: `tests/e2e/offline/web-update-no-reload.spec.ts:360`
**Row**: M9

**Issue**: Bare `expect.poll` waits on an eventually-true condition (service-worker state read through page.evaluate) with no `// playwright-utils deviation:` comment; every other spec in this folder polls through `recurseUntil` (tests/support/helpers/recurse.ts), the repo's wrapper over playwright-utils `recurse`. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Wait for an async or eventually consistent condition': bare `expect.poll` becomes `recurse(fn, predicate, { timeout })`. Here: `expect.poll(() => hasWaitingWorker(page)).toBe(true)` becomes `recurseUntil(<same read>, (v) => { expect(v)<same matcher>; })` imported from '../../support/helpers/recurse'.

---

### 150. Configured utility bypassed: offline/web-update-no-reload.spec.ts:371

**Severity**: P2 (Medium)
**Location**: `tests/e2e/offline/web-update-no-reload.spec.ts:371`
**Row**: M9

**Issue**: Bare `expect.poll` waits on an eventually-true condition (service-worker state read through page.evaluate) with no `// playwright-utils deviation:` comment; every other spec in this folder polls through `recurseUntil` (tests/support/helpers/recurse.ts), the repo's wrapper over playwright-utils `recurse`. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Wait for an async or eventually consistent condition': bare `expect.poll` becomes `recurse(fn, predicate, { timeout })`. Here: `expect.poll(() => hasWaitingWorker(next)).toBe(false)` becomes `recurseUntil(<same read>, (v) => { expect(v)<same matcher>; })` imported from '../../support/helpers/recurse'.

---

### 151. Configured utility bypassed: offline/web-update-no-reload.spec.ts:387

**Severity**: P2 (Medium)
**Location**: `tests/e2e/offline/web-update-no-reload.spec.ts:387`
**Row**: M9

**Issue**: Bare `expect.poll` waits on an eventually-true condition (service-worker state read through page.evaluate) with no `// playwright-utils deviation:` comment; every other spec in this folder polls through `recurseUntil` (tests/support/helpers/recurse.ts), the repo's wrapper over playwright-utils `recurse`. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Wait for an async or eventually consistent condition': bare `expect.poll` becomes `recurse(fn, predicate, { timeout })`. Here: `expect.poll(() => hasWaitingWorker(first)).toBe(true)` becomes `recurseUntil(<same read>, (v) => { expect(v)<same matcher>; })` imported from '../../support/helpers/recurse'.

---

### 152. Configured utility bypassed: offline/web-update-no-reload.spec.ts:393

**Severity**: P2 (Medium)
**Location**: `tests/e2e/offline/web-update-no-reload.spec.ts:393`
**Row**: M9

**Issue**: Bare `expect.poll` waits on an eventually-true condition (service-worker state read through page.evaluate) with no `// playwright-utils deviation:` comment; every other spec in this folder polls through `recurseUntil` (tests/support/helpers/recurse.ts), the repo's wrapper over playwright-utils `recurse`. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Wait for an async or eventually consistent condition': bare `expect.poll` becomes `recurse(fn, predicate, { timeout })`. Here: `expect.poll(() => takeOverAsks(second)).toBeGreaterThan(0)` becomes `recurseUntil(<same read>, (v) => { expect(v)<same matcher>; })` imported from '../../support/helpers/recurse'.

---

### 153. Configured utility bypassed: offline/web-update-no-reload.spec.ts:427

**Severity**: P2 (Medium)
**Location**: `tests/e2e/offline/web-update-no-reload.spec.ts:427`
**Row**: M9

**Issue**: Bare `expect.poll` waits on an eventually-true condition (service-worker state read through page.evaluate) with no `// playwright-utils deviation:` comment; every other spec in this folder polls through `recurseUntil` (tests/support/helpers/recurse.ts), the repo's wrapper over playwright-utils `recurse`. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Wait for an async or eventually consistent condition': bare `expect.poll` becomes `recurse(fn, predicate, { timeout })`. Here: `expect.poll(() => controlChanges(page)).toBeGreaterThan(0)` becomes `recurseUntil(<same read>, (v) => { expect(v)<same matcher>; })` imported from '../../support/helpers/recurse'.

---

### 154. Configured utility bypassed: offline/web-update-no-reload.spec.ts:428

**Severity**: P2 (Medium)
**Location**: `tests/e2e/offline/web-update-no-reload.spec.ts:428`
**Row**: M9

**Issue**: Bare `expect.poll` waits on an eventually-true condition (service-worker state read through page.evaluate) with no `// playwright-utils deviation:` comment; every other spec in this folder polls through `recurseUntil` (tests/support/helpers/recurse.ts), the repo's wrapper over playwright-utils `recurse`. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Wait for an async or eventually consistent condition': bare `expect.poll` becomes `recurse(fn, predicate, { timeout })`. Here: `expect.poll(() => hasWaitingWorker(page)).toBe(false)` becomes `recurseUntil(<same read>, (v) => { expect(v)<same matcher>; })` imported from '../../support/helpers/recurse'.

---

### 155. Configured utility bypassed: partner/realtime-recovery-after-renewal.spec.ts:156

**Severity**: P2 (Medium)
**Location**: `tests/e2e/partner/realtime-recovery-after-renewal.spec.ts:156`
**Row**: M9

**Issue**: page.waitForResponse on the app's auth endpoint (`/auth/v1/token?grant_type=refresh_token`, predicate `isRefreshResponse`) with no `// playwright-utils deviation:` comment; the response object is not used (the test only awaits `renewals`), and the URL is pattern-matchable, so the mandate's waitForResponse exception does not apply. This file already imports the standalone `interceptNetworkCall` (line 46). playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Observe or stub an HTTP call in a UI test': `page.waitForResponse(isRefreshResponse, { timeout: RENEWAL_TIMEOUT_MS })` becomes `interceptNetworkCall({ page, method: 'POST', url: '**/auth/v1/token?grant_type=refresh_token*', timeout: RENEWAL_TIMEOUT_MS })`; if the wait must skip refresh attempts that fail before the route is lifted, keep it and record `// playwright-utils deviation: <reason>` above line 156.

---

### 156. Configured utility bypassed: photos/photo-gallery.spec.ts:77

**Severity**: P2 (Medium)
**Location**: `tests/e2e/photos/photo-gallery.spec.ts:77`
**Row**: M9

**Issue**: `page.route` stubs '**/storage/v1/object/**' with no `// playwright-utils deviation: <reason>` comment. The gallery loads each photo through `supabase.storage.from(...).download()` (src/services/photoService.ts:239), an authenticated call to the app's own Storage API, so this is not the mandate's "non-API traffic" exception for third-party images. Mandate REQUIRED row: "Observe or stub an HTTP call in a UI test | `page.route()`, `page.waitForResponse()`, manual `JSON.parse` | `interceptNetworkCall({ url, fulfillResponse? })`". Convention playwrightUtils is established (4 of 8 sampled files outside the review set), so the row keeps MEDIUM.

**Fix**: Replace with `interceptNetworkCall({ url: '**/storage/v1/object/**', handler: (route) => route.fulfill({ status: 200, contentType: 'image/jpeg', body: Buffer.from('fake-image') }) })` (the `handler` form, because `fulfillResponse` JSON-stringifies a Buffer). If the stub must be installed before `page.goto`, keep `page.route` and add the `// playwright-utils deviation: <reason>` line above it, as tests/e2e/auth/login.spec.ts:85 does.

---

### 157. Configured utility bypassed: photos/photos-saved-names.spec.ts:124

**Severity**: P2 (Medium)
**Location**: `tests/e2e/photos/photos-saved-names.spec.ts:124`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the saved `profile` copy to hold the own name (the `expect` on line 123 and this `.poll(` are one call). The file-header deviation (lines 29-30) names only `page.route`, with no `// playwright-utils deviation: <reason>` comment. Mandate REQUIRED row: "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`". Convention playwrightUtils is established (4 of 8 sampled files outside the review set), so the row keeps MEDIUM.

**Fix**: Replace with the repo's wrapper over the utility, `recurseUntil` from tests/support/helpers/recurse.ts (its header gives the mapping: `await expect.poll(read, { message }).toX(y)` becomes `await recurseUntil(read, (v) => { expect(v, message).toX(y); })`): `await recurseUntil(async () => (await savedLocalCopy<{ displayName: string | null }>(page, 'profile'))?.displayName, (v) => { expect(v, 'premise: the profile copy holds the own name').toBe(f.ownName); });`

---

### 158. Configured utility bypassed: photos/photos-saved-names.spec.ts:131

**Severity**: P2 (Medium)
**Location**: `tests/e2e/photos/photos-saved-names.spec.ts:131`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the saved `partner` copy to hold the partner's name (the `expect` on line 130 and this `.poll(` are one call). The file-header deviation names only `page.route`, with no `// playwright-utils deviation: <reason>` comment. Mandate REQUIRED row: "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`". Convention playwrightUtils is established (4 of 8 sampled files outside the review set), so the row keeps MEDIUM.

**Fix**: Replace with the repo's wrapper over the utility, `recurseUntil` from tests/support/helpers/recurse.ts (its header gives the mapping: `await expect.poll(read, { message }).toX(y)` becomes `await recurseUntil(read, (v) => { expect(v, message).toX(y); })`): the same shape as line 124, reading the `partner` copy and asserting `expect(v, 'premise: the partner copy holds the partner name').toBe(f.partnerName)`.

---

### 159. Configured utility bypassed: photos/photos-saved-names.spec.ts:220

**Severity**: P2 (Medium)
**Location**: `tests/e2e/photos/photos-saved-names.spec.ts:220`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the aborted-request counter to pass 0 (the `expect` on line 219 and this `.poll(` are one call). The file-header deviation names only `page.route`, with no `// playwright-utils deviation: <reason>` comment. Mandate REQUIRED row: "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`". Convention playwrightUtils is established (4 of 8 sampled files outside the review set), so the row keeps MEDIUM.

**Fix**: Replace with the repo's wrapper over the utility, `recurseUntil` from tests/support/helpers/recurse.ts (its header gives the mapping: `await expect.poll(read, { message }).toX(y)` becomes `await recurseUntil(read, (v) => { expect(v, message).toX(y); })`): `await recurseUntil(async () => aborted, (v) => { expect(v, 'premise: the start read users and was refused').toBeGreaterThan(0); });`, or `readsPast(read, 0)` from tests/support/helpers/abort-reads.ts once the route comes from `abortReads`.

---

### 160. Configured utility bypassed: photos/photos-saved-tiles.spec.ts:92

**Severity**: P2 (Medium)
**Location**: `tests/e2e/photos/photos-saved-tiles.spec.ts:92`
**Row**: M9

**Issue**: Bare `expect.poll` waits for each photo's image to reach the image cache (the `expect` on line 91 and this `.poll(` are one call). The file-header deviation (lines 29-30) names only `page.route`, with no `// playwright-utils deviation: <reason>` comment. Mandate REQUIRED row: "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`". Convention playwrightUtils is established (4 of 8 sampled files outside the review set), so the row keeps MEDIUM.

**Fix**: Replace with the repo's wrapper over the utility, `recurseUntil` from tests/support/helpers/recurse.ts (its header gives the mapping: `await expect.poll(read, { message }).toX(y)` becomes `await recurseUntil(read, (v) => { expect(v, message).toX(y); })`): `await recurseUntil(() => imageCached(page, photo.path), (v) => { expect(v, `premise: ${photo.path} is cached`).toBe(true); });`

---

### 161. Configured utility bypassed: photos/photos-saved-tiles.spec.ts:96

**Severity**: P2 (Medium)
**Location**: `tests/e2e/photos/photos-saved-tiles.spec.ts:96`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the saved `photos` copy to hold the whole album (the `expect` on line 95 and this `.poll(` are one call). The file-header deviation names only `page.route`, with no `// playwright-utils deviation: <reason>` comment. Mandate REQUIRED row: "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`". Convention playwrightUtils is established (4 of 8 sampled files outside the review set), so the row keeps MEDIUM.

**Fix**: Replace with the repo's wrapper over the utility, `recurseUntil` from tests/support/helpers/recurse.ts (its header gives the mapping: `await expect.poll(read, { message }).toX(y)` becomes `await recurseUntil(read, (v) => { expect(v, message).toX(y); })`): `await recurseUntil(async () => (await savedPhotoIds(page)) ?? [], (ids) => { expect(album.every((photo) => ids.includes(photo.id)), 'premise: the photos copy holds the whole album').toBe(true); });`

---

### 162. Configured utility bypassed: photos/photos-saved-tiles.spec.ts:127

**Severity**: P2 (Medium)
**Location**: `tests/e2e/photos/photos-saved-tiles.spec.ts:127`
**Row**: M9

**Issue**: `page.waitForResponse` observes the gallery's list read (PHOTOS_LIST_READ, '**/rest/v1/photos?*order=created_at.desc*', an application API endpoint). The file-header deviation (lines 29-30) names only the held and aborted `page.route` requests, so nothing covers this statement. Mandate REQUIRED row: "Observe or stub an HTTP call in a UI test | `page.route()`, `page.waitForResponse()`, manual `JSON.parse` | `interceptNetworkCall({ url, fulfillResponse? })`". Convention playwrightUtils is established (4 of 8 sampled files outside the review set), so the row keeps MEDIUM.

**Fix**: Replace with the fixture, as tests/e2e/photos/photo-upload.spec.ts:23 does: add `interceptNetworkCall` to the test's fixtures and write `const listRead = interceptNetworkCall({ method: 'GET', url: PHOTOS_LIST_READ });` before `startFrames(page)`.

---

### 163. Configured utility bypassed: photos/photos-saved-tiles.spec.ts:253

**Severity**: P2 (Medium)
**Location**: `tests/e2e/photos/photos-saved-tiles.spec.ts:253`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the held-download counter to pass 0. The file-header deviation names only `page.route`, with no `// playwright-utils deviation: <reason>` comment. Mandate REQUIRED row: "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`". Convention playwrightUtils is established (4 of 8 sampled files outside the review set), so the row keeps MEDIUM.

**Fix**: Replace with the repo's wrapper over the utility, `recurseUntil` from tests/support/helpers/recurse.ts (its header gives the mapping: `await expect.poll(read, { message }).toX(y)` becomes `await recurseUntil(read, (v) => { expect(v, message).toX(y); })`): `await recurseUntil(async () => held, (v) => { expect(v, 'premise: the download was asked for').toBeGreaterThan(0); });`

---

### 164. Configured utility bypassed: photos/photos-saved-tiles.spec.ts:260

**Severity**: P2 (Medium)
**Location**: `tests/e2e/photos/photos-saved-tiles.spec.ts:260`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the late photo's image to reach the image cache. The file-header deviation names only `page.route`, with no `// playwright-utils deviation: <reason>` comment. Mandate REQUIRED row: "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`". Convention playwrightUtils is established (4 of 8 sampled files outside the review set), so the row keeps MEDIUM.

**Fix**: Replace with the repo's wrapper over the utility, `recurseUntil` from tests/support/helpers/recurse.ts (its header gives the mapping: `await expect.poll(read, { message }).toX(y)` becomes `await recurseUntil(read, (v) => { expect(v, message).toX(y); })`): `await recurseUntil(() => imageCached(page, late.path), (v) => { expect(v).toBe(true); });`

---

### 165. Configured utility bypassed: photos/photos-saved-tiles.spec.ts:287

**Severity**: P2 (Medium)
**Location**: `tests/e2e/photos/photos-saved-tiles.spec.ts:287`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the refused-download counter to pass 0 (the `expect` on line 286 and this `.poll(` are one call). The file-header deviation names only `page.route`, with no `// playwright-utils deviation: <reason>` comment. Mandate REQUIRED row: "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`". Convention playwrightUtils is established (4 of 8 sampled files outside the review set), so the row keeps MEDIUM.

**Fix**: Replace with the repo's wrapper over the utility, `recurseUntil` from tests/support/helpers/recurse.ts (its header gives the mapping: `await expect.poll(read, { message }).toX(y)` becomes `await recurseUntil(read, (v) => { expect(v, message).toX(y); })`): `await recurseUntil(async () => refused, (v) => { expect(v, 'premise: Storage was asked and refused').toBeGreaterThan(0); });`

---

### 166. Configured utility bypassed: photos/photos-saved-tiles.spec.ts:290

**Severity**: P2 (Medium)
**Location**: `tests/e2e/photos/photos-saved-tiles.spec.ts:290`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the saved `photos` copy to list the late photo (the `expect` on line 289 and this `.poll(` are one call). The file-header deviation names only `page.route`, with no `// playwright-utils deviation: <reason>` comment. Mandate REQUIRED row: "Wait for an async or eventually consistent condition | `page.waitForTimeout()`, `while` + `sleep`, bare `expect.poll` | `recurse(fn, predicate, { timeout })`". Convention playwrightUtils is established (4 of 8 sampled files outside the review set), so the row keeps MEDIUM.

**Fix**: Replace with the repo's wrapper over the utility, `recurseUntil` from tests/support/helpers/recurse.ts (its header gives the mapping: `await expect.poll(read, { message }).toX(y)` becomes `await recurseUntil(read, (v) => { expect(v, message).toX(y); })`): `await recurseUntil(async () => ((await savedPhotoIds(page)) ?? []).includes(late.id), (v) => { expect(v, 'premise: listed').toBe(true); });`

---

### 167. Configured utility bypassed: settings/events-crud.spec.ts:386

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/events-crud.spec.ts:386`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the store's `eventsIsLoading` to clear, with no `// playwright-utils deviation:` comment (lines 383-385 explain the signal, not a deviation); the sibling events specs poll the same store flag through `recurseUntil` (dates-list.spec.ts:189-194). playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Wait for an async or eventually consistent condition': bare `expect.poll` becomes `recurse(fn, predicate, { timeout })`. Here: `expect.poll(eventsLoading).toBe(false)` becomes `recurseUntil(eventsLoading, (loading) => { expect(loading).toBe(false); })` imported from '../../support/helpers/recurse'.

---

### 168. Configured utility bypassed: settings/events-write-failures.spec.ts:128

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/events-write-failures.spec.ts:128`
**Row**: M9

**Issue**: page.route aborts the app's events PATCH (`**/rest/v1/events*`) with no `// playwright-utils deviation:` comment; lines 121-125 explain the stub in prose but not in the protocol form the same construct carries in events-load-recovery.spec.ts:124 and events-crud.spec.ts:335. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Observe or stub an HTTP call in a UI test': `page.route('**/rest/v1/events*', ...)` + the hand-made `editAborted` promise becomes `interceptNetworkCall({ method: 'PATCH', url: EVENTS_WRITE, handler: (route) => route.abort('failed') })`; if the route must be awaited before the row is tapped, record `// playwright-utils deviation: <reason>` directly above line 128.

---

### 169. Configured utility bypassed: settings/events-write-failures.spec.ts:188

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/events-write-failures.spec.ts:188`
**Row**: M9

**Issue**: page.route aborts the app's events DELETE (`**/rest/v1/events*`) with no `// playwright-utils deviation:` comment (line 185 says only 'The same in-flight failure, on the DELETE this time'). playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Observe or stub an HTTP call in a UI test': `page.route('**/rest/v1/events*', ...)` + the hand-made `deleteAborted` promise becomes `interceptNetworkCall({ method: 'DELETE', url: EVENTS_WRITE, handler: (route) => route.abort('failed') })`; if the route must be awaited before the row is tapped, record `// playwright-utils deviation: <reason>` directly above line 188.

---

### 170. Configured utility bypassed: settings/partner-page.spec.ts:118

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/partner-page.spec.ts:118`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the page's pathname to become `/partner`, with no `// playwright-utils deviation:` comment. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Wait for an async or eventually consistent condition': bare `expect.poll` becomes `recurse(fn, predicate, { timeout })`. Here: `recurseUntil(async () => new URL(page.url()).pathname, (v) => { expect(v).toBe('/partner'); })` from '../../support/helpers/recurse' — or drop the poll for the web-first `await expect(page).toHaveURL(/\/partner$/)` the rest of the file uses.

---

### 171. Configured utility bypassed: settings/profile-email-first-frame.spec.ts:112

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/profile-email-first-frame.spec.ts:112`
**Row**: M9

**Issue**: page.route holds the app's auth refresh endpoint (`REFRESH_ROUTE`) with no `// playwright-utils deviation:` comment; the doc comment above `holdSessionRead` (lines 104-109) explains the hold but not why the utility is bypassed. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Observe or stub an HTTP call in a UI test': `page.route(REFRESH_ROUTE, (route) => { held.push(...) })` becomes `interceptNetworkCall({ url: REFRESH_ROUTE, handler: (route) => { held.push(() => route.abort().catch(() => {})); } })`; if the route must be in place before `expireStoredAccessToken`, record `// playwright-utils deviation: <reason>` directly above line 112.

---

### 172. Configured utility bypassed: settings/push-switches-daily.spec.ts:63

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/push-switches-daily.spec.ts:63`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the harness store to hold the account's switches, with no `// playwright-utils deviation:` comment. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Wait for an async or eventually consistent condition': bare `expect.poll` becomes `recurse(fn, predicate, { timeout })`. Here: `recurseUntil(() => page.evaluate(() => window.__notificationsPage?.preferences() !== null), (loaded) => { expect(loaded).toBe(true); })` from '../../support/helpers/recurse'.

---

### 173. Configured utility bypassed: settings/push-switches-daily.spec.ts:88

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/push-switches-daily.spec.ts:88`
**Row**: M9

**Issue**: page.waitForResponse on the app's `/rest/v1/push_preferences` save with no `// playwright-utils deviation:` comment; the response object is never read (`await saved`), and the predicate's body check is what `interceptNetworkCall` returns as `requestJson`. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Observe or stub an HTTP call in a UI test': `page.waitForResponse(...)` becomes `const saved = interceptNetworkCall({ method: 'POST', url: '**/rest/v1/push_preferences*' })` armed before `row.click()`, then `const { status, requestJson } = await saved` with `expect(status).toBeLessThan(300)` and `expect(requestJson).toMatchObject({ [column]: next })`.

---

### 174. Configured utility bypassed: settings/push-switches-daily.spec.ts:97

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/push-switches-daily.spec.ts:97`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the harness store to take the saved switch, with no `// playwright-utils deviation:` comment. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Wait for an async or eventually consistent condition': bare `expect.poll` becomes `recurse(fn, predicate, { timeout })`. Here: `recurseUntil(() => storedSwitch(page, key), (stored) => { expect(stored).toBe(next); })` from '../../support/helpers/recurse'.

---

### 175. Configured utility bypassed: settings/push-switches-daily.spec.ts:105

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/push-switches-daily.spec.ts:105`
**Row**: M9

**Issue**: page.waitForResponse on the app's `/rest/v1/push_preferences` endpoint in the restore path, with no `// playwright-utils deviation:` comment; the response object is not used. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Observe or stub an HTTP call in a UI test': arm `interceptNetworkCall({ method: 'POST', url: '**/rest/v1/push_preferences*' })` before the restoring `row.click()` and await it (still under `.catch(() => undefined)`), instead of `page.waitForResponse(...)` after the click.

---

### 176. Configured utility bypassed: settings/settings-stack.spec.ts:149

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/settings-stack.spec.ts:149`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the page container's computed `transform` to settle to `none`, with no `// playwright-utils deviation:` comment. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Wait for an async or eventually consistent condition': bare `expect.poll` becomes `recurse(fn, predicate, { timeout })`. Here: `expect.poll(transform).toBe('none')` becomes `recurseUntil(transform, (value) => { expect(value).toBe('none'); })` imported from '../../support/helpers/recurse'.

---

### 177. Configured utility bypassed: settings/settings-stack.spec.ts:158

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/settings-stack.spec.ts:158`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the page container's computed `transform` to settle to `none`, with no `// playwright-utils deviation:` comment. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Wait for an async or eventually consistent condition': bare `expect.poll` becomes `recurse(fn, predicate, { timeout })`. Here: `expect.poll(transform).toBe('none')` becomes `recurseUntil(transform, (value) => { expect(value).toBe('none'); })` imported from '../../support/helpers/recurse'.

---

### 178. Configured utility bypassed: settings/settings-stack.spec.ts:167

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/settings-stack.spec.ts:167`
**Row**: M9

**Issue**: Bare `expect.poll` waits for the page container's computed `transform` to settle to `none`, with no `// playwright-utils deviation:` comment. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Wait for an async or eventually consistent condition': bare `expect.poll` becomes `recurse(fn, predicate, { timeout })`. Here: `expect.poll(transform).toBe('none')` becomes `recurseUntil(transform, (value) => { expect(value).toBe('none'); })` imported from '../../support/helpers/recurse'.

---

### 179. Configured utility bypassed: settings/settings-touch-floor.spec.ts:250

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/settings-touch-floor.spec.ts:250`
**Row**: M9

**Issue**: Bare `expect.poll` (the `settled` helper, lines 249-251) waits for running animations to reach zero, with no `// playwright-utils deviation:` comment. playwrightUtils convention: established (4 of 8 sampled files outside the review set).

**Fix**: Mandate row 'Wait for an async or eventually consistent condition': bare `expect.poll` becomes `recurse(fn, predicate, { timeout })`. Here: `recurseUntil(() => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length), (running) => { expect(running).toBe(0); })` from '../../support/helpers/recurse'.

---

### 180. Fragile selector: daily/daily-pinned-line.spec.ts:107

**Severity**: P3 (Low)
**Location**: `tests/e2e/daily/daily-pinned-line.spec.ts:107`
**Row**: L1

**Issue**: The Old tab's empty state is located by its copy, `getByText('No earlier notifications')`, although a test-id locator for the same element is available: `data-testid="notifications-empty"` (src/components/Navigation/NotificationsBell.tsx:515), which this same file uses on line 161.

**Fix**: Write it as line 161 does: `await expect(page.getByTestId('notifications-empty')).toHaveText('No earlier notifications');`, which keeps both the visibility and the text check.

---

### 181. Fragile selector: notes/notification-bell-kinds.spec.ts:252

**Severity**: P3 (Low)
**Location**: `tests/e2e/notes/notification-bell-kinds.spec.ts:252`
**Row**: L1

**Issue**: `page.getByText('No new notifications')` locates the bell's empty line by its presentation copy, unscoped to the list. A test-id locator is available: the element carries `data-testid="notifications-empty"` (src/components/Navigation/NotificationsBell.tsx).

**Fix**: `await expect(page.getByTestId('notifications-empty')).toHaveText('No new notifications');` keeps the copy as the assertion and the test id as the locator.

---

### 182. Fragile selector: notes/notification-bell.spec.ts:173

**Severity**: P3 (Low)
**Location**: `tests/e2e/notes/notification-bell.spec.ts:173`
**Row**: L1

**Issue**: `page.getByText('No earlier notifications')` locates the bell's empty line by its presentation copy, unscoped to the list. A test-id locator is available: the element carries `data-testid="notifications-empty"` (src/components/Navigation/NotificationsBell.tsx).

**Fix**: `await expect(page.getByTestId('notifications-empty')).toHaveText('No earlier notifications');` keeps the copy as the assertion and the test id as the locator.

---

### 183. Fragile selector: notes/notification-bell.spec.ts:223

**Severity**: P3 (Low)
**Location**: `tests/e2e/notes/notification-bell.spec.ts:223`
**Row**: L1

**Issue**: `page.getByText('No new notifications')` locates the bell's empty line by its presentation copy, unscoped to the list. A test-id locator is available: the element carries `data-testid="notifications-empty"` (src/components/Navigation/NotificationsBell.tsx).

**Fix**: `await expect(page.getByTestId('notifications-empty')).toHaveText('No new notifications');` keeps the copy as the assertion and the test id as the locator.

---

### 184. Fragile selector: settings/settings-stack.spec.ts:80

**Severity**: P3 (Low)
**Location**: `tests/e2e/settings/settings-stack.spec.ts:80`
**Row**: L1

**Issue**: The offline indicator is located by XPath (`xpath=following-sibling::*[1]` from the Settings bar) although it has a test id (`network-status-indicator`, asserted on the next line as an attribute).

**Fix**: Locate it by test id and assert the position from there, e.g. `expect(await page.getByTestId('network-status-indicator').evaluate((el) => el.previousElementSibling?.getAttribute('data-testid'))).toBe('settings-bar')`.

---

### 185. Missing stable test id: daily/daily-dock-flame.spec.ts:181

**Severity**: P3 (Low)
**Location**: `tests/e2e/daily/daily-dock-flame.spec.ts:181`
**Row**: L3

**Issue**: The chip's flame icon is located by the CSS class `svg.lucide-flame`. The icons are rendered as bare lucide components with `aria-hidden="true"` and no test id (src/components/shared/StreakWeek.tsx, src/components/DailyQuestion/DailyQuestion.tsx:183, src/components/PartnerView/StreakCard.tsx:61), so no role-, label- or test-id-based locator exists for them and the lookup rests on the icon library's class name. Convention testIds is emerging (1 of 8 sampled files outside the review set; not yet house-wide), so the row sits at its LOW floor.

**Fix**: Give the icon a stable hook in the component (for example `data-testid` or `data-icon="flame"` on the rendered icon) and locate it with that instead of `svg.lucide-*`.

---

### 186. Missing stable test id: daily/daily-dock-flame.spec.ts:184

**Severity**: P3 (Low)
**Location**: `tests/e2e/daily/daily-dock-flame.spec.ts:184`
**Row**: L3

**Issue**: The missed date's flame icon is located by the CSS class `svg.lucide-flame`. The icons are rendered as bare lucide components with `aria-hidden="true"` and no test id (src/components/shared/StreakWeek.tsx, src/components/DailyQuestion/DailyQuestion.tsx:183, src/components/PartnerView/StreakCard.tsx:61), so no role-, label- or test-id-based locator exists for them and the lookup rests on the icon library's class name. Convention testIds is emerging (1 of 8 sampled files outside the review set; not yet house-wide), so the row sits at its LOW floor.

**Fix**: Give the icon a stable hook in the component (for example `data-testid` or `data-icon="flame"` on the rendered icon) and locate it with that instead of `svg.lucide-*`.

---

### 187. Missing stable test id: daily/daily-dock-flame.spec.ts:185

**Severity**: P3 (Low)
**Location**: `tests/e2e/daily/daily-dock-flame.spec.ts:185`
**Row**: L3

**Issue**: The "never a snowflake" check locates by the page-wide CSS class `svg.lucide-snowflake` and expects none, so a renamed class would leave it passing without checking anything. The icons are rendered as bare lucide components with `aria-hidden="true"` and no test id (src/components/shared/StreakWeek.tsx, src/components/DailyQuestion/DailyQuestion.tsx:183, src/components/PartnerView/StreakCard.tsx:61), so no role-, label- or test-id-based locator exists for them and the lookup rests on the icon library's class name. Convention testIds is emerging (1 of 8 sampled files outside the review set; not yet house-wide), so the row sits at its LOW floor.

**Fix**: Assert the absence on a stable hook the component owns (the `data-state` of `daily-streak-day`/`daily-streak-chip`, or a `data-icon` attribute on the rendered icon) rather than on the icon library's class.

---

### 188. Missing stable test id: daily/daily-dock-flame.spec.ts:202

**Severity**: P3 (Low)
**Location**: `tests/e2e/daily/daily-dock-flame.spec.ts:202`
**Row**: L3

**Issue**: The Partner card tile's flame icon is located by the CSS class `svg.lucide-flame` under `partner-streak-icon`. The icons are rendered as bare lucide components with `aria-hidden="true"` and no test id (src/components/shared/StreakWeek.tsx, src/components/DailyQuestion/DailyQuestion.tsx:183, src/components/PartnerView/StreakCard.tsx:61), so no role-, label- or test-id-based locator exists for them and the lookup rests on the icon library's class name. Convention testIds is emerging (1 of 8 sampled files outside the review set; not yet house-wide), so the row sits at its LOW floor.

**Fix**: Give the icon a stable hook in the component (for example `data-testid` or `data-icon="flame"` on the rendered icon) and locate it with that instead of `svg.lucide-*`.

---

### 189. Missing stable test id: daily/daily-dock-flame.spec.ts:206

**Severity**: P3 (Low)
**Location**: `tests/e2e/daily/daily-dock-flame.spec.ts:206`
**Row**: L3

**Issue**: The Partner strip's missed-date flame is located by the CSS class `svg.lucide-flame` appended to the `partner-streak-day` selector. The icons are rendered as bare lucide components with `aria-hidden="true"` and no test id (src/components/shared/StreakWeek.tsx, src/components/DailyQuestion/DailyQuestion.tsx:183, src/components/PartnerView/StreakCard.tsx:61), so no role-, label- or test-id-based locator exists for them and the lookup rests on the icon library's class name. Convention testIds is emerging (1 of 8 sampled files outside the review set; not yet house-wide), so the row sits at its LOW floor.

**Fix**: Give the icon a stable hook in the component (for example `data-testid` or `data-icon="flame"` on the rendered icon) and locate it with that instead of `svg.lucide-*`.

---

### 190. Missing stable test id: daily/daily-dock-flame.spec.ts:208

**Severity**: P3 (Low)
**Location**: `tests/e2e/daily/daily-dock-flame.spec.ts:208`
**Row**: L3

**Issue**: The Partner page's "never a snowflake" check locates by the page-wide CSS class `svg.lucide-snowflake` and expects none, so a renamed class would leave it passing without checking anything. The icons are rendered as bare lucide components with `aria-hidden="true"` and no test id (src/components/shared/StreakWeek.tsx, src/components/DailyQuestion/DailyQuestion.tsx:183, src/components/PartnerView/StreakCard.tsx:61), so no role-, label- or test-id-based locator exists for them and the lookup rests on the icon library's class name. Convention testIds is emerging (1 of 8 sampled files outside the review set; not yet house-wide), so the row sits at its LOW floor.

**Fix**: Assert the absence on a stable hook the component owns (`data-state` on `partner-streak-card`/`partner-streak-day`, or a `data-icon` attribute on the rendered icon) rather than on the icon library's class.

---

### 191. Missing stable test id: daily/daily-dock-flame.spec.ts:316

**Severity**: P3 (Low)
**Location**: `tests/e2e/daily/daily-dock-flame.spec.ts:316`
**Row**: L3

**Issue**: The "no check marks in the week strip" check locates by the CSS class `svg.lucide-check` and expects none, so a renamed class would leave it passing without checking anything. The icons are rendered as bare lucide components with `aria-hidden="true"` and no test id (src/components/shared/StreakWeek.tsx, src/components/DailyQuestion/DailyQuestion.tsx:183, src/components/PartnerView/StreakCard.tsx:61), so no role-, label- or test-id-based locator exists for them and the lookup rests on the icon library's class name. Convention testIds is emerging (1 of 8 sampled files outside the review set; not yet house-wide), so the row sits at its LOW floor.

**Fix**: Assert on a stable hook the component owns (a `data-icon` attribute or test id on the strip's icons) rather than on the icon library's class.

---

### 192. Missing stable test id: daily/streak-week-today.spec.ts:52

**Severity**: P3 (Low)
**Location**: `tests/e2e/daily/streak-week-today.spec.ts:52`
**Row**: L3

**Issue**: Inside `evaluateAll`, each slot's flame is found with `slot.querySelector('svg.lucide-flame')`, a CSS-class lookup. The icons are rendered as bare lucide components with `aria-hidden="true"` and no test id (src/components/shared/StreakWeek.tsx, src/components/DailyQuestion/DailyQuestion.tsx:183, src/components/PartnerView/StreakCard.tsx:61), so no role-, label- or test-id-based locator exists for them and the lookup rests on the icon library's class name. Convention testIds is emerging (1 of 8 sampled files outside the review set; not yet house-wide), so the row sits at its LOW floor.

**Fix**: Give the icon a stable hook in the component (for example `data-testid` or `data-icon="flame"` on the rendered icon) and locate it with that instead of `svg.lucide-*`. Inside the page callback that becomes `slot.querySelector('[data-icon="flame"]')` or the test-id equivalent.

---

### 193. Missing stable test id: notes/love-notes-kept-draft.spec.ts:165

**Severity**: P3 (Low)
**Location**: `tests/e2e/notes/love-notes-kept-draft.spec.ts:165`
**Row**: L3

**Issue**: The Past questions row is looked up by a bare `[data-day-id="…"]` attribute selector: neither a test id nor a role/label locator. The row carries `data-testid="partner-history-row"` (src/components/PartnerView/PastQuestionsPage.tsx:290). Convention testIds is emerging (1 of 8 sampled files), so it is not yet house-wide and the row stays at its LOW floor.

**Fix**: Anchor on the test id: `page.locator(`[data-testid="partner-history-row"][data-day-id="${thread.yesterday.dayId}"]`)`, ideally through one shared `rowOf` helper with love-notes-reply-open.spec.ts.

---

### 194. Missing stable test id: notes/love-notes-place-keeping.spec.ts:178

**Severity**: P3 (Low)
**Location**: `tests/e2e/notes/love-notes-place-keeping.spec.ts:178`
**Row**: L3

**Issue**: The newest note is looked up page-wide by its seeded text: neither a test id nor a role/label locator. The same file reaches a note's text through its test id at line 106. Convention testIds is emerging (1 of 8 sampled files), so it is not yet house-wide and the row stays at its LOW floor.

**Fix**: `await expect(page.getByTestId('love-note-text').filter({ hasText: caption })).toBeInViewport();`

---

### 195. Missing stable test id: notes/love-notes-reply-open.spec.ts:125

**Severity**: P3 (Low)
**Location**: `tests/e2e/notes/love-notes-reply-open.spec.ts:125`
**Row**: L3

**Issue**: The `rowOf` helper looks the Past questions row up by a bare `[data-day-id="…"]` attribute selector: neither a test id nor a role/label locator. The row carries `data-testid="partner-history-row"` (src/components/PartnerView/PastQuestionsPage.tsx:290), which line 220 of this file already uses. Convention testIds is emerging (1 of 8 sampled files), so it is not yet house-wide and the row stays at its LOW floor.

**Fix**: Anchor on the test id: `page.locator(`[data-testid="partner-history-row"][data-day-id="${dayId}"]`)`.

---

### 196. Missing stable test id: notes/love-notes-row-heights.spec.ts:87

**Severity**: P3 (Low)
**Location**: `tests/e2e/notes/love-notes-row-heights.spec.ts:87`
**Row**: L3

**Issue**: The newest note is looked up page-wide by its seeded text: neither a test id nor a role/label locator. The same file reaches a note's text through its test id at line 153. Convention testIds is emerging (1 of 8 sampled files), so it is not yet house-wide and the row stays at its LOW floor.

**Fix**: `await expect(page.getByTestId('love-note-text').filter({ hasText: lastFour[3] })).toBeInViewport();`

---

### 197. Missing stable test id: notes/notification-bell-kinds.spec.ts:219

**Severity**: P3 (Low)
**Location**: `tests/e2e/notes/notification-bell-kinds.spec.ts:219`
**Row**: L3

**Issue**: The line's text is found by position, `row.querySelector('span:nth-of-type(2)')`: neither a test id nor a role/label lookup. It depends on the icon tile staying the first `<span>` in the row (src/components/Navigation/NotificationsBell.tsx:340-347); the text span has no test id today. Convention testIds is emerging (1 of 8 sampled files), so it is not yet house-wide and the row stays at its LOW floor.

**Fix**: Give the text span a test id (for example `notification-line-text`) and read it with `row.querySelector('[data-testid="notification-line-text"]')`.

---

### 198. Missing stable test id: notes/notification-bell-kinds.spec.ts:297

**Severity**: P3 (Low)
**Location**: `tests/e2e/notes/notification-bell-kinds.spec.ts:297`
**Row**: L3

**Issue**: The bell line is looked up by a bare, page-wide `[data-kind="photo"]` attribute selector: neither a test id nor a role/label locator. The line carries `data-testid="notification-line"` (the file's own `lines(page)`), and tests/e2e/daily/daily-late-answer.spec.ts:65 already uses the anchored form. Convention testIds is emerging (1 of 8 sampled files), so it is not yet house-wide and the row stays at its LOW floor.

**Fix**: `page.locator('[data-testid="notification-line"][data-kind="photo"]')`.

---

### 199. Missing stable test id: notes/notification-bell-kinds.spec.ts:298

**Severity**: P3 (Low)
**Location**: `tests/e2e/notes/notification-bell-kinds.spec.ts:298`
**Row**: L3

**Issue**: The bell line is looked up by a bare, page-wide `[data-kind="love_note"]` attribute selector: neither a test id nor a role/label locator. The line carries `data-testid="notification-line"` (the file's own `lines(page)`), and tests/e2e/daily/daily-late-answer.spec.ts:65 already uses the anchored form. Convention testIds is emerging (1 of 8 sampled files), so it is not yet house-wide and the row stays at its LOW floor.

**Fix**: `page.locator('[data-testid="notification-line"][data-kind="love_note"]')`.

---

### 200. Missing stable test id: notes/notification-bell-kinds.spec.ts:378

**Severity**: P3 (Low)
**Location**: `tests/e2e/notes/notification-bell-kinds.spec.ts:378`
**Row**: L3

**Issue**: The bell line is looked up by a bare, page-wide `[data-kind="date_reminder"]` attribute selector: neither a test id nor a role/label locator. The line carries `data-testid="notification-line"` (the file's own `lines(page)`), and tests/e2e/daily/daily-late-answer.spec.ts:65 already uses the anchored form. Convention testIds is emerging (1 of 8 sampled files), so it is not yet house-wide and the row stays at its LOW floor.

**Fix**: `page.locator('[data-testid="notification-line"][data-kind="date_reminder"]')`.

---

### 201. Missing stable test id: offline/web-update-no-reload.spec.ts:302

**Severity**: P3 (Low)
**Location**: `tests/e2e/offline/web-update-no-reload.spec.ts:302`
**Row**: L3

**Issue**: Element lookup by a copy regex (`getByText(/new version|update available|reloading/i)`) uses neither a test id nor a role/label locator; the absence check passes on any update wording the regex does not list. testIds convention is emerging (1 of 8 sampled files outside the review set), not yet house-wide.

**Fix**: Keep the two test-id absence checks above it (`update-toast`, `update-confirm-layer`) as the contract, or give any other update surface a data-testid and assert that id has count 0.

---

### 202. Missing stable test id: settings/anniversary-pages.spec.ts:100

**Severity**: P3 (Low)
**Location**: `tests/e2e/settings/anniversary-pages.spec.ts:100`
**Row**: L3

**Issue**: Element lookup by copy text (`getByText('Icon', { exact: true })`) uses neither a test id nor a role/label locator; the absence check stops meaning anything if the row's label changes. testIds convention is emerging (1 of 8 sampled files outside the review set), not yet house-wide.

**Fix**: Assert the absence on the row's test id instead, as the next line does for Remind me (`settings-remind-me`): the event page's Icon row id with count 0.

---

### 203. Missing stable test id: settings/new-date-forms.spec.ts:174

**Severity**: P3 (Low)
**Location**: `tests/e2e/settings/new-date-forms.spec.ts:174`
**Row**: L3

**Issue**: Page-wide lookup by text (`page.getByText(eventLabel)`) uses neither a test id nor a role/label locator, though the row has a test-id locator this file's imports already provide (`eventRowFor` in tests/support/helpers/new-date-forms.ts). testIds convention is emerging (1 of 8 sampled files outside the review set), not yet house-wide.

**Fix**: Assert the absence on the row locator: `await expect(eventRowFor(page, eventLabel)).toHaveCount(0)`.

---

### 204. Missing stable test id: settings/new-date-forms.spec.ts:184

**Severity**: P3 (Low)
**Location**: `tests/e2e/settings/new-date-forms.spec.ts:184`
**Row**: L3

**Issue**: Page-wide lookup by text (`page.getByText(anniversaryLabel)`) uses neither a test id nor a role/label locator, though lines 91-94 of this file locate the same kind of row by its test-id prefix. testIds convention is emerging (1 of 8 sampled files outside the review set), not yet house-wide.

**Fix**: Assert the absence on the row locator: `page.locator('[data-testid^="settings-dates-anniversary-"]').filter({ hasText: anniversaryLabel })` with count 0.

---

### 205. Magic value: auth/sign-in-first-frame.spec.ts:239

**Severity**: P3 (Low)
**Location**: `tests/e2e/auth/sign-in-first-frame.spec.ts:239`
**Row**: L6

**Issue**: The lower bound of the open-after-cap window is `capMs - 500` with no name or comment: nothing says why the app may open up to 500 ms before the app's own `SIGN_IN_WAIT_MS`.

**Fix**: Name it beside the assertion, with the reason, for example `const EARLY_TOLERANCE_MS = 500; // <why the open may land before the cap>` and assert `capMs - EARLY_TOLERANCE_MS`.

---

### 206. Magic value: auth/sign-in-first-frame.spec.ts:240

**Severity**: P3 (Low)
**Location**: `tests/e2e/auth/sign-in-first-frame.spec.ts:240`
**Row**: L6

**Issue**: The upper bound of the open-after-cap window is `capMs + 1500` with no name or comment: nothing says why 1500 ms after the cap is still "about 1.5 s", or why it differs from the 500 ms allowed on the early side.

**Fix**: Name it beside the assertion, with the reason, for example `const LATE_TOLERANCE_MS = 1500; // <what the extra time covers>` and assert `capMs + LATE_TOLERANCE_MS`.

---

### 207. Magic value: notes/love-notes-reply.spec.ts:294

**Severity**: P3 (Low)
**Location**: `tests/e2e/notes/love-notes-reply.spec.ts:294`
**Row**: L6

**Issue**: The literal `44` is the app's minimum touch-target size and appears with no name or comment; nothing on the line or in the step above says why the stop button must be at least 44 wide.

**Fix**: Name it beside the test, for example `const MIN_TOUCH_TARGET_PX = 44; // the touch floor every control keeps`, and assert against the name.

---

### 208. Magic value: notes/notification-bell-kinds.spec.ts:173

**Severity**: P3 (Low)
**Location**: `tests/e2e/notes/notification-bell-kinds.spec.ts:173`
**Row**: L6

**Issue**: The literal `100` is the `events.label` length limit (`check (char_length(label) <= 100)`, supabase/migrations/20260818000002_create_events_table.sql:19) and appears with no name or comment, so the premise check reads as an arbitrary bound.

**Fix**: Name it, for example `const EVENT_LABEL_MAX = 100; // events.label check constraint`, and use the name in the premise.

---

### 209. Magic value: partner/partner-past-questions-offline.spec.ts:165

**Severity**: P3 (Low)
**Location**: `tests/e2e/partner/partner-past-questions-offline.spec.ts:165`
**Row**: L6

**Issue**: The literal 30 is the Past questions page size (the first page See all loads) and appears here with no name or comment; the test's own steps mention only the 35 seeded days. The sibling partner-history.spec.ts:27 names the same value `FIRST_PAGE = 30`. (Lines 214, 223 and 261 repeat the literal, there beside step text that says 'first 30 days'.)

**Fix**: Name it at the point of use, e.g. `const FIRST_PAGE = 30;` as partner-history.spec.ts does, and assert `toHaveCount(FIRST_PAGE)`.

---

### 210. Magic value: partner/partner-streak.spec.ts:359

**Severity**: P3 (Low)
**Location**: `tests/e2e/partner/partner-streak.spec.ts:359`
**Row**: L6

**Issue**: The viewport literal `{ width: 390, height: 844 }` (the phone size the app's layout rules target) appears with no name or comment in this test; the same literal at line 170 is explained only by openStubbedPartner's doc comment, and tests/support/helpers/streak-up.ts already exports it as `PHONE_VIEWPORT`.

**Fix**: Import `PHONE_VIEWPORT` from '../../support/helpers/streak-up' (this file already imports `dismissStreakUp` from it) and call `page.setViewportSize(PHONE_VIEWPORT)` at lines 170 and 359.

---

### 211. Magic value: partner/realtime-recovery-after-renewal.spec.ts:138

**Severity**: P3 (Low)
**Location**: `tests/e2e/partner/realtime-recovery-after-renewal.spec.ts:138`
**Row**: L6

**Issue**: The string 'lastWelcomeView' is the localStorage key the welcome splash reads; it is typed here with no name or comment, while tests/support/helpers/welcome-splash.ts exports it as `WELCOME_SPLASH_KEY` (partner-connect.spec.ts:85 uses the constant for the same storage-state seeding).

**Fix**: Import `WELCOME_SPLASH_KEY` from '../../support/helpers/welcome-splash' (the file already imports `dismissWelcomeSplash` from it) and write `{ name: WELCOME_SPLASH_KEY, value: Date.now().toString() }`.

---

### 212. Inconsistent assertion style: home/home-kit.spec.ts:208

**Severity**: P3 (Low)
**Location**: `tests/e2e/home/home-kit.spec.ts:208`
**Row**: L7

**Issue**: The file checks computed font size and weight two ways: web-first `await expect(value).toHaveCSS('font-size' / 'font-weight', …)` at lines 120-121, and a one-shot `evaluate(getComputedStyle)` followed by `expect(type.weight).toBe(…)` / `expect(type.size).toBe(…)` at lines 207-209, with no stated reason for the second form. Baseline assertionStyle is established (8 of 8 sampled files use Playwright `expect` matchers).

**Fix**: Assert on the locator: `const message = page.getByTestId('message-text'); await expect(message).toHaveCSS('font-style', DAILY_MESSAGE_TYPE.style); await expect(message).toHaveCSS('font-weight', DAILY_MESSAGE_TYPE.weight); await expect(message).toHaveCSS('font-size', DAILY_MESSAGE_TYPE.size); await expect(message).toHaveCSS('font-family', /^"?Lora"?/);`

---

### 213. Inconsistent assertion style: notes/notes-kit.spec.ts:117

**Severity**: P3 (Low)
**Location**: `tests/e2e/notes/notes-kit.spec.ts:117`
**Row**: L7

**Issue**: The file checks a computed background colour two ways: web-first `await expect(locator).toHaveCSS('background-color', …)` at lines 106 and 113, and a one-shot `expect(await background(locator)).toBe(…)` at lines 117, 119, 120 and 204, with no stated reason for the second form. Baseline assertionStyle is established (8 of 8 sampled files use Playwright `expect` matchers).

**Fix**: Use the web-first matcher throughout: `await expect(input).toHaveCSS('background-color', KIT_CARD[colorScheme]);` and the same for the attach and send buttons and the bubble, then drop the `background` helper.

---

## Decision

**Recommendation**: Request Changes

---

## Reviewed Files

- tests/e2e/account-data/account-data.spec.ts
- tests/e2e/account-data/cross-device.spec.ts
- tests/e2e/auth/bootstrap-notification-order.spec.ts
- tests/e2e/auth/callback-messages.spec.ts
- tests/e2e/auth/display-name-setup.spec.ts
- tests/e2e/auth/google-oauth.spec.ts
- tests/e2e/auth/implicit-fragment-rejection.spec.ts
- tests/e2e/auth/login-kit.spec.ts
- tests/e2e/auth/login.spec.ts
- tests/e2e/auth/logout-everywhere.spec.ts
- tests/e2e/auth/logout.spec.ts
- tests/e2e/auth/sign-in-first-frame.spec.ts
- tests/e2e/auth/token-persistence-overlap.spec.ts
- tests/e2e/daily/daily-dock-flame.spec.ts
- tests/e2e/daily/daily-late-answer.spec.ts
- tests/e2e/daily/daily-pinned-line.spec.ts
- tests/e2e/daily/daily-question-after-pick-nudge.spec.ts
- tests/e2e/daily/daily-question-live-pick.spec.ts
- tests/e2e/daily/daily-question-nudge.spec.ts
- tests/e2e/daily/daily-question-offline-and-invite.spec.ts
- tests/e2e/daily/daily-question-offline-pick.spec.ts
- tests/e2e/daily/daily-question-partner-linked.spec.ts
- tests/e2e/daily/daily-question-pick-and-reveal.spec.ts
- tests/e2e/daily/daily-question-write-tomorrow.spec.ts
- tests/e2e/daily/daily-streak-milestone.spec.ts
- tests/e2e/daily/daily-streak-up.spec.ts
- tests/e2e/daily/daily-streak.spec.ts
- tests/e2e/daily/streak-week-today.spec.ts
- tests/e2e/errors/check-error-path-consistency.spec.ts
- tests/e2e/errors/empty-database-error-fallback.spec.ts
- tests/e2e/home/error-boundary.spec.ts
- tests/e2e/home/events-empty-first-frame.spec.ts
- tests/e2e/home/events-read-window.spec.ts
- tests/e2e/home/events.spec.ts
- tests/e2e/home/home-date-entry-points.spec.ts
- tests/e2e/home/home-kit.spec.ts
- tests/e2e/home/persisted-events-strip.spec.ts
- tests/e2e/home/routing.spec.ts
- tests/e2e/home/welcome-splash.spec.ts
- tests/e2e/navigation/dock-walk.spec.ts
- tests/e2e/navigation/dock.spec.ts
- tests/e2e/navigation/kit-chrome.spec.ts
- tests/e2e/navigation/routing.spec.ts
- tests/e2e/navigation/settings-navigation-rules.spec.ts
- tests/e2e/navigation/theme-sweep.spec.ts
- tests/e2e/navigation/views-first-frame.spec.ts
- tests/e2e/notes/date-reminder-parity.spec.ts
- tests/e2e/notes/love-notes-back-to-reply.spec.ts
- tests/e2e/notes/love-notes-first-frame.spec.ts
- tests/e2e/notes/love-notes-kept-draft.spec.ts
- tests/e2e/notes/love-notes-picture-only.spec.ts
- tests/e2e/notes/love-notes-place-keeping.spec.ts
- tests/e2e/notes/love-notes-read-marker.spec.ts
- tests/e2e/notes/love-notes-realtime.spec.ts
- tests/e2e/notes/love-notes-reply-open.spec.ts
- tests/e2e/notes/love-notes-reply.spec.ts
- tests/e2e/notes/love-notes-row-heights.spec.ts
- tests/e2e/notes/love-notes-saved-pictures.spec.ts
- tests/e2e/notes/love-notes.spec.ts
- tests/e2e/notes/notes-kit.spec.ts
- tests/e2e/notes/notification-bell-kinds.spec.ts
- tests/e2e/notes/notification-bell.spec.ts
- tests/e2e/offline/account-data-offline-copy.spec.ts
- tests/e2e/offline/birthdays-wedding-offline.spec.ts
- tests/e2e/offline/couple-settings-offline.spec.ts
- tests/e2e/offline/events-offline-copy.spec.ts
- tests/e2e/offline/love-notes-offline-copy.spec.ts
- tests/e2e/offline/love-notes-offline-send.spec.ts
- tests/e2e/offline/needs-a-connection.spec.ts
- tests/e2e/offline/network-status.spec.ts
- tests/e2e/offline/partner-offline-copy.spec.ts
- tests/e2e/offline/photos-offline.spec.ts
- tests/e2e/offline/web-update-no-reload.spec.ts
- tests/e2e/partner/partner-connect.spec.ts
- tests/e2e/partner/partner-history.spec.ts
- tests/e2e/partner/partner-past-questions-first-frame.spec.ts
- tests/e2e/partner/partner-past-questions-offline.spec.ts
- tests/e2e/partner/partner-past-questions.spec.ts
- tests/e2e/partner/partner-streak-offline.spec.ts
- tests/e2e/partner/partner-streak.spec.ts
- tests/e2e/partner/realtime-recovery-after-renewal.spec.ts
- tests/e2e/photos/photo-gallery.spec.ts
- tests/e2e/photos/photo-upload.spec.ts
- tests/e2e/photos/photos-saved-names.spec.ts
- tests/e2e/photos/photos-saved-tiles.spec.ts
- tests/e2e/settings/anniversary-pages.spec.ts
- tests/e2e/settings/birthdays-wedding.spec.ts
- tests/e2e/settings/couple-start-date.spec.ts
- tests/e2e/settings/date-pages.spec.ts
- tests/e2e/settings/dates-list.spec.ts
- tests/e2e/settings/event-pages.spec.ts
- tests/e2e/settings/events-check-constraint.spec.ts
- tests/e2e/settings/events-crud.spec.ts
- tests/e2e/settings/events-history-pagination.spec.ts
- tests/e2e/settings/events-load-recovery.spec.ts
- tests/e2e/settings/events-persistence.spec.ts
- tests/e2e/settings/events-write-failures.spec.ts
- tests/e2e/settings/new-date-forms.spec.ts
- tests/e2e/settings/partner-page.spec.ts
- tests/e2e/settings/profile-email-first-frame.spec.ts
- tests/e2e/settings/push-switches-daily.spec.ts
- tests/e2e/settings/push-switches-web.spec.ts
- tests/e2e/settings/settings-kit.spec.ts
- tests/e2e/settings/settings-stack.spec.ts
- tests/e2e/settings/settings-touch-floor.spec.ts

## Review Context

none
