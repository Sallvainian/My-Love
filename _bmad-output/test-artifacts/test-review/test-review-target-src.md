---
workflowType: 'testarch-test-review'
runScope: 'target'
runKey: 'target-src'
workflowStatus: 'completed'
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03-quality-evaluation', 'step-03f-aggregate-scores', 'step-04-generate-report']
lastStep: 'step-04-generate-report'
lastSaved: '2026-12-02'
inputDocuments:
  - '.claude/skills/bmod-tea/knowledge/test-quality.md'
  - '.claude/skills/bmod-tea/knowledge/data-factories.md'
  - '.claude/skills/bmod-tea/knowledge/test-levels-framework.md'
  - '.claude/skills/bmod-tea/knowledge/selective-testing.md'
  - '.claude/skills/bmod-tea/knowledge/test-healing-patterns.md'
  - '.claude/skills/bmod-tea/knowledge/selector-resilience.md'
  - '.claude/skills/bmod-tea/knowledge/timing-debugging.md'
  - 'vitest.config.ts'
  - 'tests/setup.ts'
---

# Test Quality Review: src/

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
**Verdict Rule**: Critical = 0 and High > 0 => Request Changes (12 High).

**Context Basis**: none

**Context Waivers Applied**: 0

**Execution Mode**: subagent

### Key Strengths

✅ No test in the 136 files is skipped or focused, none orders its steps with a fixed wait, and no promise is left unawaited.

✅ No file passes 1000 lines (the largest is 981), and no test asserts only on a mock it configured itself.

✅ 68 of the 136 files carry no finding at all.

### Advisory Observations

ℹ️ Three assertions check the test's own constants, so nothing the app renders can fail them: `src/components/Settings/__tests__/NotificationsPage.test.tsx:217` (`ROWS` labels against `/^Notify me/`), `src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx:155` (the table's expected string against `'!'`, repeated at 307 and 443), and `NotificationsPage.test.tsx:198` (a length check on a list the line above already pinned). Each test also has an assertion on the rendered page, so delete the dead lines.

ℹ️ `npm run typecheck` checks no test under `src/`: `tsconfig.test.json` extends `tsconfig.app.json` and sets `include` but not `exclude`, so it inherits the exclusion of `src/**/*.test.ts(x)` and `src/**/__tests__/**` (`tsc -p tsconfig.test.json --listFilesOnly` lists 0 such files). One consequence: `src/services/__tests__/dateReminders.test.ts:527` uses the type `PlanInput`, which `dateRemindersKit.ts:19` declares without exporting, and nothing reports it. Give `tsconfig.test.json` its own `exclude`.

ℹ️ `waitFor` wraps a negative assertion, which passes on its first poll and waits for nothing: `src/hooks/__tests__/useDailyPickListener.test.ts:160`, `usePartnerLinkListener.test.ts:148`, `usePartnerStreakListener.test.ts:107`.

ℹ️ Console-spy assertions check only a call count, not the message, so any unrelated `console.error` satisfies them: `src/services/__tests__/loveNotesReadService.test.ts:77` and `87`; `pushNotifications.delivered.test.ts:334`, `386`, `597`, `612`; `pushNotifications.remove.test.ts:109`, `211`, `335`; `pushNotifications.test.ts:402`. Assert the logged message with `toHaveBeenCalledWith`, as sibling tests in the same files do.

ℹ️ `src/services/__tests__/pushNotifications.test.ts:256-259` ("renews at most once every 12 hours") checks that `rpc` was not called again after one microtask, but a renewal reaches `rpc` only after two awaited plugin calls, so by a read of the source the check passes with the 12-hour guard removed (not run). Assert on `push.checkPermissions`, as lines 284-286 do.

ℹ️ Absence checks with no positive signal first: `src/components/Settings/__tests__/Settings.eventPages.test.tsx:581` and `611-612` never assert that `loadEvents` was called and settled; `Settings.dates.test.tsx:527-542` never asserts the page-open read its title names; `src/services/__tests__/dateReminders.test.ts:373-383` holds for an empty plan.

ℹ️ Four files sit just under the 1000-line limit: `Settings.datePages.test.tsx` (981), `dailyQuestionApi.test.ts` (980), `Settings.eventPages.test.tsx` (980), `DailyQuestion.celebration.test.tsx` (971). The next case added to any of them passes it.

ℹ️ Whole harnesses are copied between sibling files instead of living in a shared kit: the DailyQuestion suites (`afterPick`, `celebration`, `nudge`, `WriteQuestionSheet`) repeat what `tests/unit/stores/dailyQuestionViewMocks.ts` and `dailyQuestionViewFixture.ts` already provide; five MoodTracker suites repeat one store state and mock block; the three NotificationsBell suites repeat about 100 lines each; five Settings suites each define `renderSettings`.

ℹ️ The "retries a subscribe that rejects once" test, about 35 lines, is near-identical in five hook files: `useBellListener.test.ts:136`, `useDailyPickListener.test.ts:260`, `useDatesChangedListener.test.ts:172`, `usePartnerLinkListener.test.ts:200`, `usePartnerStreakListener.test.ts:195`.

ℹ️ Globals are replaced by direct assignment and never put back, with no effect on any result today: `URL.createObjectURL` and `URL.revokeObjectURL` in the three `PhotoUpload` suites, and `global.window` in `src/utils/__tests__/backgroundSync.test.ts:88`.

### Summary

The verdict is Request Changes, driven by twelve tests that can pass while the behaviour is broken or fail at random: five accept any value of the right kind, five read the live clock at a day or minute boundary, one takes its expected result from the component's own output, and one leaves a saved token behind for its neighbour. The rest is upkeep: payloads rebuilt inline where a factory exists, raw event dispatches, lookups by CSS class or position, and unexplained numbers. The score is a fixed deduction per finding and is not scaled to the number of files, so it reaches the floor on a set this size; compare runs by findings per file and by the count of High findings, not by the score.

---

## Quality Criteria Assessment

| Criterion                            | Status          | Violations | Basis                                                                     | Notes                                                        |
| ------------------------------------ | --------------- | ---------- | ------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Test IDs                             | ⚠️ WARN         | 28         | Convention: testIds (1 of 8 sampled)                                      | Emerging convention; icons and wrappers found by class, tag or position |
| Disabled or Focused Tests            | ✅ PASS         | 0          | Absolute                                                                  | No `.skip`, `.only`, `.todo`, `xit` or `fit`                 |
| Hard Waits (sleep, waitForTimeout)   | ✅ PASS         | 0          | Absolute                                                                  | Delays use fake timers or condition waits                    |
| Determinism (assertions always run)  | ❌ FAIL         | 6          | Absolute + Applicability: the file builds or asserts a time-bounded value | 5 live-clock boundaries, 1 expectation taken from the output |
| Isolation (cleanup, no shared state) | ❌ FAIL         | 1          | Absolute                                                                  | A saved push token outlives its test                         |
| Fixture Patterns                     | ⚠️ WARN         | 40         | Applicability: the file constructs domain payloads; `user-event` is a dependency | 29 repeated payloads, 11 raw dispatches |
| Data Factories                       | ⚠️ WARN         | 29         | Applicability: the file constructs domain payloads                        | Several bypass `makeMoodEntry` and `setPartner`              |
| Explicit Assertions                  | ❌ FAIL         | 5          | Absolute                                                                  | Class- or presence-only checks on a produced value           |
| Test Length (≤1000 lines)            | ✅ PASS         | 0          | Absolute                                                                  | 981 lines (largest file)                                  |
| Test Duration (≤1.5 min)             | ➖ Not measured | -          | Not measured                                                              | A static read cannot time a run                              |
| Flakiness Patterns                   | ❌ FAIL         | 7          | Absolute + Applicability                                                  | Midnight and minute-turn races, one order dependence         |

**Total Violations**: 0 Critical, 12 High, 47 Medium, 50 Low

**Convention Baseline**: 8 test files sampled outside the review set

---

## Quality Score Breakdown

```text
Starting Score:          100
Critical Violations:     -0 × 10 = -0
High Violations:         -12 × 5 = -60
Medium Violations:       -47 × 2 = -94
Low Violations:          -50 × 1 = -50

Bonus Points:
  Comprehensive Fixtures: +0
  Data Factories:        +0
  Network-First:         +0
  Perfect Isolation:     +0
  All Test IDs:          +0
                         --------
Total Bonus:             +0

Raw Deduction Score:     0/100
Score Cap:               79/100 (HIGH)
Effective Score:         0/100
Grade:                   F
```

---

## Critical Issues (Must Fix)

No critical issues detected. ✅

---

## Recommendations (Should Fix)

### 1. Date read from the live clock at a day or minute boundary: NoteReply

**Severity**: P1 (High)
**Location**: `src/components/love-notes/__tests__/NoteReply.test.tsx:125`
**Row**: H2

**Issue**: Boundary case, not opaque test data. The test "opens Daily on top of Love Notes when the day is the device's date" builds its fixture day from the live clock (`formatDateISO(new Date())`) with no fake timers, and the code under test reads the live clock again at the click (`src/components/love-notes/NoteReplyBox.tsx:99`, `replyDay.day === formatDateISO(new Date())`) to decide between Daily and Past questions. The value governs the day-turn boundary (local midnight, TZ pinned to America/New_York in vitest.config.ts): when midnight falls between the fixture read and the click, the box opens `/partner/history` and the assertions on `/daily` (lines 139-142) fail. The window is the few milliseconds between the two reads, but the outcome depends on when the suite runs, and neither side of the boundary is pinned.

**Fix**: Freeze the clock for this test (`vi.useFakeTimers({ toFake: ['Date'] })` plus `vi.setSystemTime(new Date(2026, 10, 5, 12))`, restored in afterEach) and use the literal '2026-11-05' as the day; with time frozen, add the two boundary cases (23:59:59 on the day opens Daily, the day before opens Past questions).

### 2. Date read from the live clock at a day or minute boundary: NoteReplyBox.keepPlace

**Severity**: P1 (High)
**Location**: `src/components/love-notes/__tests__/NoteReplyBox.keepPlace.test.tsx:41`
**Row**: H2

**Issue**: Boundary case, not opaque test data. "keeps the place before opening Daily for the device's date" passes `day: formatDateISO(new Date())` from the live clock with no fake timers, and `NoteReplyBox.tsx:99` compares that day with a second live-clock read at the click to choose Daily or Past questions. The value governs the day-turn boundary: if local midnight falls between render and click, the box opens `/partner/history` and `expect(window.location.pathname).toBe('/daily')` (line 52) fails. Same defect as NoteReply.test.tsx:125, in a second file.

**Fix**: Freeze the clock in this describe (`vi.useFakeTimers({ toFake: ['Date'] })` and `vi.setSystemTime(...)` in beforeEach, `vi.useRealTimers()` in the existing afterEach) and pass a literal day equal to the frozen date.

### 3. Date read from the live clock at a day or minute boundary: Settings.datePages

**Severity**: P1 (High)
**Location**: `src/components/Settings/__tests__/Settings.datePages.test.tsx:364`
**Row**: H2

**Issue**: Case found: a time boundary, not opaque data. The expected `max` of the Together since field is read from the live clock in the test (`new Date()`), and the component reads the live clock on its own at render (src/components/Settings/DatePages.tsx:148, `max={toLocalDateTime(new Date().toISOString())}`), both cut to the minute. `max` is the latest instant the past-only rule allows. This test sits outside the file's pinned-clock block (lines 467-507), so no fake timers apply: when the wall clock passes a minute boundary between the field's last render and line 364, the two strings differ and the test fails with the code unchanged.

**Fix**: Move the case into the '"in the past", against a pinned clock' block (or call vi.useFakeTimers({ toFake: ['Date'] }) and vi.setSystemTime(new Date(2026, 8, 25, 12, 0)) in it) and assert the literal: toHaveAttribute('max', '2026-09-25T12:00').

### 4. Date read from the live clock at a day or minute boundary: Settings.dates

**Severity**: P1 (High)
**Location**: `src/components/Settings/__tests__/Settings.dates.test.tsx:253`
**Row**: H2

**Issue**: Case found: a scheduling boundary, not opaque data. Event dates are built with `daysFromToday()` (settingsPageKit.tsx:33-36, `new Date()` with no argument) and the file never fakes the clock, while the Dates list decides Upcoming or Past by reading the live clock again at render (src/components/Settings/DatesPage.tsx:198, 207-208). The tests assert which group each event lands in, so the fixture governs the local-midnight boundary. Two places fail on a run that crosses midnight between building the fixture and the assertion: line 503 ('counts an event dated today as upcoming, not past' — the event becomes yesterday's and moves to Past), and line 312, where the expected text is recomputed with a second `daysFromToday(3)` and names a day later than the row shows. Same helper, same file: lines 254, 255, 256, 312, 417, 418, 503, 515, 624, 703, 748, and every `makeEvent` call that takes the kit's default date (`daysFromToday(10)`). The sibling EventCountdown.test.tsx:50-56 pins the clock for this exact reason.

**Fix**: Pin the date for the file: in beforeEach call vi.useFakeTimers({ toFake: ['Date'] }) and vi.setSystemTime(new Date(2026, 10, 3, 12, 0)) (the day `pagination()` already names as todayISO), restore with vi.useRealTimers() in afterEach, and assert line 312 against a literal date string.

### 5. Date read from the live clock at a day or minute boundary: Settings.eventPages

**Severity**: P1 (High)
**Location**: `src/components/Settings/__tests__/Settings.eventPages.test.tsx:309`
**Row**: H2

**Issue**: Test 'counts today as upcoming' (lines 307-314) seeds the event with `daysFromToday(0)`, which settingsPageKit.tsx:33-36 builds from `new Date()` with no argument, and the file never fakes the clock (no vi.useFakeTimers / vi.setSystemTime anywhere in it; afterEach only calls vi.useRealTimers). The value governs a scheduling boundary: EventPages.tsx:238-239 reads `new Date()` again on every render and shows the Remind me group only while `getCalendarDaysDiff(event.date, now) >= 0`. The fixture sits exactly on that edge, so a run that crosses local midnight (TZ is pinned to America/New_York in vitest.config.ts) between line 309 and the last render turns 'today' into 'yesterday' and the assertion on line 313 fails. Case found: boundary-governing, not opaque test data. The same unpinned helper seeds the past side on lines 320 (`daysFromToday(-1)`) and 422 (`daysFromToday(-2)`); those are a full day clear of the edge and cannot flip, so they are listed here rather than recorded separately.

**Fix**: Pin the clock before the fixture is built, as Settings.profile.test.tsx:742-744 and settingsFields.test.ts:116-117 already do: `vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 8, 25, 12, 0, 0));` in a beforeEach for the upcoming/past cases (the existing afterEach already restores real timers), then seed today, yesterday and tomorrow as explicit edge cases.

### 6. Expected result chosen from the component's own output: StreakRow

**Severity**: P1 (High)
**Location**: `src/components/shared/__tests__/StreakRow.test.tsx:79`
**Row**: H3

**Issue**: The expected classes are chosen from the component's own output. `today` (line 76) is whichever grey slot the rendered DOM marks `data-today="true"` (`StreakWeek.tsx:128`), and the `if (flame === today)` / `else` at lines 79-84 then expects the outline classes on that flame and the filled classes on the rest. The test input already fixes today as slot 4 (`streakOn(4)`), but the branch follows the DOM instead: a regression that marks and outlines the wrong date passes both arms, and with no slot marked `today` is `undefined` and every flame takes the filled arm. So this test does not itself constrain "today as a grey outline" to the viewer's date; only the sibling `it.each` at lines 47-66 does.

**Fix**: Take today from the test input, not the DOM: assert `slots()[4]`'s flame has `text-ash-ink` and not `fill-current`, and assert the other four grey slots by index (0, 3, 5, 6) have `fill-current` and `text-ash-ink/30`, with no branch.

### 7. Saved token left behind for the next test: pushNotifications

**Severity**: P1 (High)
**Location**: `src/services/__tests__/pushNotifications.test.ts:173`
**Row**: H4

**Issue**: The 'logs and carries on when the server refuses the device' test fires the registration listener with 'abc123', and the code under test saves that token to localStorage ('my-love-push-token') synchronously (rememberToken in src/services/pushNotifications.ts, called before the RPC answers). Nothing removes it: the 'startPushRegistration' describe has no afterEach, and its beforeEach (lines 60-67) only resets mocks. The sibling test 'records the token with the build environment' asserts at line 163 that localStorage holds 'abc123'; when this test has run first (CI runs the unit suite shuffled), that assertion passes on the leftover value even if the code stopped saving the token. The same describe's only cleanup is an inline localStorage.removeItem at line 164, which is skipped when an earlier assertion in that test throws.

**Fix**: Add an afterEach to the 'startPushRegistration' describe that removes TOKEN_KEY (as the 'startPushRenewalOnForeground' describe does at lines 220-225) and drop the inline removeItem at line 164.

### 8. Check accepts any value of the right kind: dailyQuestionApi

**Severity**: P1 (High)
**Location**: `src/api/__tests__/dailyQuestionApi.test.ts:97`
**Row**: H10

**Issue**: The test 'bounds the request with a timeout signal' has one assertion, and it constrains only the class of the value the system produced: any AbortSignal passes, including one that never aborts or one with the wrong duration. The value never constrained is the timeout itself (the source passes requestTimeout(), which is AbortSignal.timeout(REQUEST_TIMEOUT_MS = 30_000), src/services/accountDataError.ts:101-105). No reason is recorded on the line. The identical sole assertion repeats at lines 311, 462, 698 and 854 (fetchDailyDayById, sendDailyNudge, submitDailyPick, submitWrittenQuestion). Lines 149 and 244 use the same matcher but stand beside a value assertion on the RPC arguments, so they are not counted.

**Fix**: Spy on AbortSignal.timeout (vi.spyOn(AbortSignal, 'timeout')) and assert it was called with REQUEST_TIMEOUT_MS and that its return value is the signal handed to abortSignal, so a signal with no bound, or the wrong bound, fails.

### 9. Check accepts any value of the right kind: dailyQuestionApi

**Severity**: P1 (High)
**Location**: `src/api/__tests__/dailyQuestionApi.test.ts:116`
**Row**: H10

**Issue**: The test 'throws on an RPC error instead of answering unlinked' asserts the rejection with a bare toBeInstanceOf(AccountDataError) and nothing else. Every AccountDataError passes, whatever its code ('offline', 'invalid-response', 'refused') or message; the value never constrained is the error's code (the mapping under test, toAccountDataError, gives 'transport' for this input) and its message. The same sole assertion repeats at lines 168 (fetchCoupleStreak), 272 (fetchDailyHistory), 327 (fetchDailyDayById) and 762 (submitDailyPick). For fetchDailyDay, fetchCoupleStreak and fetchDailyHistory no other test in the file constrains the code of an RPC-error rejection.

**Fix**: Assert the value: await expect(fetchDailyDay()).rejects.toMatchObject({ name: 'AccountDataError', code: 'transport' }), as the sibling tests at lines 345 and 815 already do for the same server error.

### 10. Check accepts any value of the right kind: nativeGoogleSignIn

**Severity**: P1 (High)
**Location**: `src/api/auth/__tests__/nativeGoogleSignIn.test.ts:100`
**Row**: H10

**Issue**: The test 'fails when the sheet itself fails' constrains the value signInWithGoogle() returns only by class (a bare resolves.toBeInstanceOf(AuthError)); its other assertion is about a mock not being called, not about the returned value. Any AuthError passes, including the 'needs the latest version of the app' error or the 'returned no code' error from other branches. The value never constrained is the message the source returns for this branch, 'The Google sign-in sheet failed.' (src/api/auth/nativeGoogleSignIn.ts:65).

**Fix**: Assert the message: await expect(signInWithGoogle()).resolves.toMatchObject({ name: 'AuthError', message: 'The Google sign-in sheet failed.' }), keeping the class check beside it.

### 11. Check accepts any value of the right kind: Settings.datePages

**Severity**: P1 (High)
**Location**: `src/components/Settings/__tests__/Settings.datePages.test.tsx:771`
**Row**: H10

**Issue**: The test is named '... a past-only date field prefilled', and its only assertion about the past-only limit is that a `max` attribute exists. The value never constrained is the `max` date itself (the component sets it to yesterday, `latestBirthday()` in src/components/Settings/ProfilePage.tsx:168): a field with max="2999-12-31", which would accept any future birthday, still passes. No value assertion on `max` stands beside it in this test and the line records no reason the value cannot be asserted. (Settings.profile.test.tsx:767, outside this shard, pins the same attribute to '2026-09-24' under a pinned clock, which shows the value is predictable.)

**Fix**: Pin the clock as the Wedding case at lines 652-653 does (vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 8, 25, 12, 0))) and assert toHaveAttribute('max', '2026-09-24').

### 12. Check accepts any value of the right kind: settingsFields

**Severity**: P1 (High)
**Location**: `src/components/Settings/__tests__/settingsFields.test.ts:105`
**Row**: H10

**Issue**: Test 'checks the date parts only, so a time a clock change skips still reads as an instant' (lines 101-107) makes two assertions about the string `fromLocalDateTime('2025-03-09T02:30')` returns, and both constrain only its presence and shape: `expect(iso).not.toBeNull()` (line 105) and `expect(Number.isNaN(new Date(iso!).getTime())).toBe(false)` (line 106). The value is never constrained, so any parseable instant passes - the wrong day, the wrong hour, or the epoch. The comment on lines 102-103 says the time is zone-dependent and that 'the date part is unchanged', but the date part is not asserted, and the value is predictable: vitest.config.ts pins TZ to America/New_York, and the sibling test on line 86 already predicts the result zone-independently with `new Date(2025, 9, 4, 18, 5).toISOString()`. So the row's 'cannot predict, and the line records why the type is all there is to assert' exception does not apply. First of C4/C3/H10 to fire: assertions exist and can fail (a null return fails), but they cannot tell a correct instant from a wrong one.

**Fix**: Assert the value: `expect(iso).toBe(new Date(2025, 2, 9, 2, 30).toISOString())`, or at least the date parts the comment claims are unchanged (`const d = new Date(iso!); expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2025, 2, 9])`).

### 13. Payload rebuilt inline or existing factory bypassed: dailyQuestionApi

**Severity**: P2 (Medium)
**Location**: `src/api/__tests__/dailyQuestionApi.test.ts:114`
**Row**: M2

**Issue**: The PostgREST error payload { message, code, details, hint } is typed out inline 13 times in this file. Five copies are identical ({ message: 'boom', code: 'XX000', details: '', hint: '' } at lines 114, 166, 270, 760, 813); the same shape is built again at 324, 333, 342, 530, 766, 795, 949 and 957. The file already holds two builders for exactly this shape, failure(code) at line 435 and refusal(code, message) at line 830, but each is declared inside one describe block, so the other blocks cannot use them.

**Fix**: Move one builder to the top of the file (for example rpcError(code = 'XX000', message = 'boom') returning { data: null, error: { message, code, details: '', hint: '' } }) and use it at every site; delete the two describe-local copies.

### 14. Payload rebuilt inline or existing factory bypassed: DailyQuestion.afterPick

**Severity**: P2 (Medium)
**Location**: `src/components/DailyQuestion/__tests__/DailyQuestion.afterPick.test.tsx:94`
**Row**: M2

**Issue**: The partner payload { id: 'USER-B-ID', displayName, email: 'b@example.com' } is built inline here although tests/unit/stores/dailyQuestionViewFixture.ts already exports setPartner(displayName), which builds the identical object (and sets partnerKnown with it). The file also re-declares two more things the same fixture exports: ok (line 73) and SAME_DAY (line 68). Unlike setPartner, this inline copy leaves partnerKnown false, a store state the fixture's own comment says the app never reaches.

**Fix**: Import setPartner, ok and SAME_DAY from tests/unit/stores/dailyQuestionViewFixture.ts and call setPartner('Jessie') in beforeEach, as DailyQuestion.test.tsx does.

### 15. Payload rebuilt inline or existing factory bypassed: DailyQuestion.celebration

**Severity**: P2 (Medium)
**Location**: `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:109`
**Row**: M2

**Issue**: The partner payload { id: 'USER-B-ID', displayName, email: 'b@example.com' } is built inline here although tests/unit/stores/dailyQuestionViewFixture.ts already exports setPartner(displayName), which builds the identical object (and sets partnerKnown with it). The same shape is built inline three times in this file (lines 109, 206 and 303), each with the same 'as unknown as Parameters<typeof useAppStore.setState>[0]' cast. The file also re-declares ok (line 85) and SAME_DAY (line 82), which the same fixture exports.

**Fix**: Import setPartner, ok and SAME_DAY from tests/unit/stores/dailyQuestionViewFixture.ts; line 109 becomes setPartner('Jessie') and line 206 becomes setPartner(''). Line 303 names a different partner (USER-C-ID), which setPartner cannot build today: give setPartner an optional id, or keep that one inline.

### 16. Payload rebuilt inline or existing factory bypassed: DailyQuestion.nudge

**Severity**: P2 (Medium)
**Location**: `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx:88`
**Row**: M2

**Issue**: The partner payload { id: 'USER-B-ID', displayName, email: 'b@example.com' } is built inline here although tests/unit/stores/dailyQuestionViewFixture.ts already exports setPartner(displayName), which builds the identical object (and sets partnerKnown with it). The file also re-declares ok (line 65) and SAME_DAY (line 54), which the same fixture exports. Unlike setPartner, this inline copy leaves partnerKnown false, a store state the fixture's own comment says the app never reaches.

**Fix**: Import setPartner, ok and SAME_DAY from tests/unit/stores/dailyQuestionViewFixture.ts and call setPartner('Jessie') in beforeEach.

### 17. Payload rebuilt inline or existing factory bypassed: DailyQuestion

**Severity**: P2 (Medium)
**Location**: `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:448`
**Row**: M2

**Issue**: The eight-field pick-queue row passed to enqueuePick is built inline 7 times in this file (lines 448, 471, 492, 520, 540, 563, 582); the copies differ only in user_id, day_id, failed and failure. No shared factory exists: the only one, queued(dayId, overrides), is local to tests/unit/services/pickQueue.test.ts line 22.

**Fix**: Move queued(dayId, overrides) from tests/unit/services/pickQueue.test.ts into a shared fixture (for example tests/unit/stores/dailyQuestionFixture.ts) and call it here with only the fields each test changes, e.g. enqueuePick(queuedPick({ failed: true, failure: CLOCK_REFUSAL })). WriteQuestionSheet.test.tsx (210, 227), DailyQuestion.dayChanged.test.tsx (231) and DailyQuestion.afterPick.test.tsx (544) build the same row and can import it too.

### 18. Payload rebuilt inline or existing factory bypassed: WriteQuestionSheet

**Severity**: P2 (Medium)
**Location**: `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:85`
**Row**: M2

**Issue**: The partner payload { id: 'USER-B-ID', displayName, email: 'b@example.com' } is built inline here although tests/unit/stores/dailyQuestionViewFixture.ts already exports setPartner(displayName), which builds the identical object (and sets partnerKnown with it). The file also re-declares ok (line 67) and SAME_DAY (line 65), which the same fixture exports.

**Fix**: Import setPartner, ok and SAME_DAY from tests/unit/stores/dailyQuestionViewFixture.ts and call setPartner('Jessie') in beforeEach.

### 19. Payload rebuilt inline or existing factory bypassed: NoteReply

**Severity**: P2 (Medium)
**Location**: `src/components/love-notes/__tests__/NoteReply.test.tsx:69`
**Row**: M2

**Issue**: The reply-note payload `{ ...NOTE, couple_day_id: 'day-1', replyDay: REPLY_DAY }` is built inline four times (lines 69, 110, 150, 204), with near-copies at 129 (a different `replyDay`), 174-180 (a picture note) and 218-219 (the `it.each` table). A change to how a note carries its reply day has to be made at every site.

**Fix**: Name it once beside NOTE, for example `const REPLY_NOTE: LoveNote = { ...NOTE, couple_day_id: 'day-1', replyDay: REPLY_DAY }`, and spread it for the variants (`{ ...REPLY_NOTE, replyDay: today }`).

### 20. Payload rebuilt inline or existing factory bypassed: OwnDisplayName

**Severity**: P2 (Medium)
**Location**: `src/components/love-notes/__tests__/OwnDisplayName.test.tsx:113`
**Row**: M2

**Issue**: The auth-user payload `{ id: 'user-a', email: 'person@example.com' }` is built inline five times (lines 113, 130, 138, 214, 233), plus two variants (148 with `email: null`, 158-162 with `user_metadata`). Lines 130, 138 and 214 repeat what the `beforeEach` at 113 already set.

**Fix**: Declare `const USER = { id: 'user-a', email: 'person@example.com' }` once, drop the three in-test repeats that the `beforeEach` covers, and write the variants as `{ ...USER, email: null }` and `{ ...USER, user_metadata: { display_name: 'Stale Metadata Name' } }`.

### 21. Payload rebuilt inline or existing factory bypassed: MoodDetailModal.focus

**Severity**: P2 (Medium)
**Location**: `src/components/MoodHistory/__tests__/MoodDetailModal.focus.test.tsx:29`
**Row**: M2

**Issue**: A complete MoodEntry is built inline (lines 29-37) although a factory for that shape already exists in the repo: tests/unit/stores/moodSliceFixture.ts exports makeMoodEntry(overrides: Partial<MoodEntry>). The file bypasses it, so a new required MoodEntry field has to be added here by hand.

**Fix**: Build the fixture with makeMoodEntry({ userId: 'USER-A', note: 'a good day', date: '2026-08-17', timestamp: new Date('2026-08-17T15:42:00.000Z'), synced: true }). The fixture module also imports the mood slice; if a component test should not load the slice, move makeMoodEntry into a store-free fixture file and import it from both places.

### 22. Payload rebuilt inline or existing factory bypassed: MoodHistoryCalendar.storeReload

**Severity**: P2 (Medium)
**Location**: `src/components/MoodHistory/__tests__/MoodHistoryCalendar.storeReload.test.tsx:39`
**Row**: M2

**Issue**: The local mood() function (lines 39-50) is a second MoodEntry factory; tests/unit/stores/moodSliceFixture.ts exports makeMoodEntry(overrides: Partial<MoodEntry>) and the file bypasses it.

**Fix**: Replace the local function with makeMoodEntry({ userId: 'user-1', date: TODAY, timestamp: NOW, synced: true, supabaseId: 'server-1' }), passing this file's own TODAY and NOW (the fixture already defaults id, mood and moods to the same values and adds an empty note).

### 23. Payload rebuilt inline or existing factory bypassed: moodArrayGuards

**Severity**: P2 (Medium)
**Location**: `src/components/MoodTracker/__tests__/moodArrayGuards.test.tsx:207`
**Row**: M2

**Issue**: The usePartnerMood result { partnerMood, isLoading: false, error } is constructed inline five times with the same double cast (lines 207-211, 251-255, 264-268, 279-283 and 580), two of them inside helpers that differ only in the partnerMood value.

**Fix**: Add one builder, e.g. const partnerMoodResult = (partnerMood: SupabaseMood | null, error: string | null = null) => ({ partnerMood, isLoading: false, error }) as unknown as ReturnType<typeof usePartnerMood>, and call it from renderWith, renderCard, display and the two no-mood/error tests.

### 24. Payload rebuilt inline or existing factory bypassed: moodArrayGuards

**Severity**: P2 (Medium)
**Location**: `src/components/MoodTracker/__tests__/moodArrayGuards.test.tsx:337`
**Row**: M2

**Issue**: The local moodEntry() function (lines 337-348) is a second MoodEntry factory; tests/unit/stores/moodSliceFixture.ts exports makeMoodEntry(overrides: Partial<MoodEntry>) and the file bypasses it. The same file also re-types createTestStore (lines 493-510) from that same fixture module, which its own comment at lines 488-492 names as the original.

**Fix**: Import both from tests/unit/stores/moodSliceFixture.ts: const moodEntry = (moods: unknown) => makeMoodEntry({ userId: 'USER-A-ID', moods: moods as MoodEntry['moods'], note: undefined, date: DATE_KEY, timestamp: new Date('2026-09-12T10:00:00.000Z'), synced: true }), and delete the local createTestStore in favour of the exported one.

### 25. Payload rebuilt inline or existing factory bypassed: MoodTracker.draftPreservation

**Severity**: P2 (Medium)
**Location**: `src/components/MoodTracker/__tests__/MoodTracker.draftPreservation.test.tsx:163`
**Row**: M2

**Issue**: A complete MoodEntry is built inline (lines 163-172) although a factory for that shape already exists: tests/unit/stores/moodSliceFixture.ts exports makeMoodEntry(overrides: Partial<MoodEntry>). The file bypasses it.

**Fix**: Use makeMoodEntry({ userId: 'USER-A-ID', mood: 'sad', moods: ['sad', 'tired'], note: 'A-SAVED-NOTE', date: todayISO(), timestamp: new Date() }).

### 26. Payload rebuilt inline or existing factory bypassed: MoodTracker.partnerLink

**Severity**: P2 (Medium)
**Location**: `src/components/MoodTracker/__tests__/MoodTracker.partnerLink.test.tsx:102`
**Row**: M2

**Issue**: The partner-lookup answer is constructed inline again and again: { status: 'linked', partnerId: 'PARTNER' } six times (lines 102, 110, 128, 136, 148, 217), { status: 'error', reason } three times (lines 114, 123, 140) and { status: 'unlinked' } six times (lines 97, 152, 159, 170, 190, 213). The same payload shape appears well over three times in the file, with the 'PARTNER' id retyped in every copy and in eight assertions.

**Fix**: Name the answers once at the top of the file, typed as PartnerLookup from src/api/supabaseClient.ts: const PARTNER_ID = 'PARTNER'; const LINKED = { status: 'linked', partnerId: PARTNER_ID }; const UNLINKED = { status: 'unlinked' }; const failed = (reason: string) => ({ status: 'error', reason }); then pass those to mockResolvedValue and assert toHaveTextContent(PARTNER_ID).

### 27. Payload rebuilt inline or existing factory bypassed: NotificationsBell.pinned

**Severity**: P2 (Medium)
**Location**: `src/components/Navigation/__tests__/NotificationsBell.pinned.test.tsx:146`
**Row**: M2

**Issue**: The linked-partner store state { partner: { id, displayName, email, linkedSince: null, birthday: null }, partnerKnown: true } is typed out inline twice (lines 146-147 and 305-306). A factory for exactly that shape already exists in the fixture module this file imports dailySnapshot from: knownPartnerState(id) in tests/unit/stores/dailyQuestionFixture.ts. No test here reads the partner's name or email, so nothing needs the hand-written values.

**Fix**: Spread the factory: useAppStore.setState({ ...knownPartnerState(PARTNER), dailyDay: answerOf(dailySnapshot({ day: todayDate })), dailyQueuedPicks: [] }) in both beforeEach blocks.

### 28. Payload rebuilt inline or existing factory bypassed: NotificationsBell

**Severity**: P2 (Medium)
**Location**: `src/components/Navigation/__tests__/NotificationsBell.test.tsx:328`
**Row**: M2

**Issue**: The linked-partner store state is built inline as { partnerKnown: true, partner: { id: PARTNER, displayName: 'Jessie' } as never } (lines 326-329), a partial object forced through `as never`. A factory for that shape already exists: knownPartnerState(id) in tests/unit/stores/dailyQuestionFixture.ts (tests/unit/stores/notificationsBellFixture.ts also exports linkTo(id), which does the whole setState). The file bypasses both.

**Fix**: Replace the literal with act(() => useAppStore.setState(knownPartnerState(PARTNER))), which also removes the `as never` cast.

### 29. Payload rebuilt inline or existing factory bypassed: MoodCard.moodArray

**Severity**: P2 (Medium)
**Location**: `src/components/PartnerMoodView/__tests__/MoodCard.moodArray.test.tsx:18`
**Row**: M2

**Issue**: The local entry() function (lines 18-29) is a second MoodEntry factory; tests/unit/stores/moodSliceFixture.ts exports makeMoodEntry(overrides: Partial<MoodEntry>) and the file bypasses it.

**Fix**: Use makeMoodEntry({ userId: '00000000-0000-4000-8000-000000000002', moods: moods as MoodEntry['moods'], note: 'a note', date: '2026-09-12', timestamp: new Date('2026-09-12T10:00:00.000Z'), synced: true }).

### 30. Payload rebuilt inline or existing factory bypassed: PartnerMoodView.kit

**Severity**: P2 (Medium)
**Location**: `src/components/PartnerMoodView/__tests__/PartnerMoodView.kit.test.tsx:33`
**Row**: M2

**Issue**: The local mood(overrides) function (lines 33-43) has the same signature and purpose as the existing MoodEntry factory: tests/unit/stores/moodSliceFixture.ts exports makeMoodEntry(overrides: Partial<MoodEntry>). The file bypasses it.

**Fix**: Import makeMoodEntry and keep only the defaults this file needs in a thin wrapper: const mood = (overrides: Partial<MoodEntry>) => makeMoodEntry({ userId: '00000000-0000-4000-8000-000000000002', date: '2026-09-12', timestamp: new Date('2026-09-12T10:00:00.000Z'), synced: true, ...overrides }).

### 31. Payload rebuilt inline or existing factory bypassed: PastQuestionsPage

**Severity**: P2 (Medium)
**Location**: `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx:485`
**Row**: M2

**Issue**: The page's default props { partnerName: 'Jessie', history: [day('d1', 'this', 'this')], streak: coupleStreak({ same: 9, done: 13 }) } are constructed four times: in renderPage (lines 101-103) and again inline at lines 485-489, 497-501 and 519-523, because rerender needs an element and renderPage only returns the render result. Nine more rerender calls retype <PastQuestionsPage partnerName="Jessie" history={...} streak={coupleStreak()} /> (lines 466-471, 689, 703-708, 760, 782, 803, 813-818, 837-842, 867-872).

**Fix**: Split renderPage into an element builder and a renderer: const page = (overrides = {}) => <PastQuestionsPage partnerName="Jessie" history={[day('d1', 'this', 'this')]} streak={coupleStreak({ same: 9, done: 13 })} {...overrides} />; const renderPage = (overrides = {}) => render(page(overrides)); then every rerender becomes rerender(page({ history: list(), streak: coupleStreak() })).

### 32. Payload rebuilt inline or existing factory bypassed: CountdownCards

**Severity**: P2 (Medium)
**Location**: `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:119`
**Row**: M2

**Issue**: The Anniversary payload `{ id, date, label }` is built inline three times in this file (lines 119, 230, 248) as the `anniversary` prop of `AnniversaryCountdown`.

**Fix**: Add a local `anniversary(id, date, label = 'First kiss')` builder (or share one `makeAnniversary` with the Settings tests) so a new required field on `Anniversary` is added in one place.

### 33. Payload rebuilt inline or existing factory bypassed: homeDateEntryPoints

**Severity**: P2 (Medium)
**Location**: `src/components/RelationshipTimers/__tests__/homeDateEntryPoints.test.tsx:92`
**Row**: M2

**Issue**: The linked couple-settings payload `{ status: 'linked', partnerId: 'partner', relationshipStart, weddingDate }` is built inline three times in this file (lines 92-97, 108-113, 126-131), differing only in the two date fields.

**Fix**: Name the shape once, as the sibling CountdownCards.test.tsx already does (`const LINKED = { status: 'linked', partnerId: 'partner', relationshipStart: null } as const`), and spread the dates each test needs: `coupleSettings: { ...LINKED, weddingDate: '2999-06-12' }`.

### 34. Payload rebuilt inline or existing factory bypassed: Settings.dates

**Severity**: P2 (Medium)
**Location**: `src/components/Settings/__tests__/Settings.dates.test.tsx:259`
**Row**: M2

**Issue**: Anniversary rows are built as inline object literals seven times in this file (lines 259, 260, 261, 421, 422, 424, 457), while events in the same file go through the `makeEvent` factory. The sibling Settings.anniversaryPages.test.tsx keeps a private `makeAnniversary` that this file cannot reach.

**Fix**: Move `makeAnniversary(overrides)` from Settings.anniversaryPages.test.tsx into `settingsPageKit.tsx` beside `makeEvent`, and build these rows with it (`makeAnniversary({ id: 2, serverId: undefined, date: '2021-01-02', label: 'Moved in' })`).

### 35. Payload rebuilt inline or existing factory bypassed: Settings.newDatePages

**Severity**: P2 (Medium)
**Location**: `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:429`
**Row**: M2

**Issue**: The same valid form input is written inline over and over: `{ name: 'Trip', date: FUTURE }` for the event form at 429, 500, 516, 535 (with a note at 448, 475), and `{ name: 'First date', date: '2022-04-04' }` for the anniversary form at 628, 661, 681, 701 (with a note at 613, 643; a spaced variant at 593). The date '2022-04-04' is typed nine times including the expected payloads at 599 and 618.

**Fix**: Name the two inputs once beside FUTURE (`const VALID_EVENT = { name: 'Trip', date: FUTURE }`, `const VALID_ANNIVERSARY = { name: 'First date', date: '2022-04-04' }`) and write `fill('event', VALID_EVENT)` / `fill('anniversary', { ...VALID_ANNIVERSARY, note: 'The cafe' })`.

### 36. Payload rebuilt inline or existing factory bypassed: Settings.profile

**Severity**: P2 (Medium)
**Location**: `src/components/Settings/__tests__/Settings.profile.test.tsx:309`
**Row**: M2

**Issue**: The profile payload is rebuilt inline throughout the file. The saved copy `{ displayName: 'Jessie', birthday: null }` is written with the same four-line writeLocalCopy call at 309-312, 434-437 and 459-462, and the same shape appears again at 451 and 475; the server row `{ display_name: null, birthday: null }` is repeated at 328, 354 and 484 (and with a name at 28, 160, 369).

**Fix**: Add small helpers beside `serverProfile()`: `const saveCopy = (profile: OwnProfile = { displayName: 'Jessie', birthday: null }) => writeLocalCopy(store().userId!, PROFILE_COPY_KIND, profile)` and `const NO_NAME_ROW: ServerRow = { display_name: null, birthday: null }`, and use them at each site.

### 37. Payload rebuilt inline or existing factory bypassed: photoDialogsA11y

**Severity**: P2 (Medium)
**Location**: `src/components/shared/__tests__/photoDialogsA11y.test.tsx:203`
**Row**: M2

**Issue**: The failed-upload result `{ success: false, error: 'Storage is full' }` is built inline three times (lines 203, 218, 349); line 357 then asserts the same 'Storage is full' string separately.

**Fix**: Name it once, for example `const UPLOAD_FAILED = { success: false, error: 'Storage is full' }`, stub with `uploadPhotoMock.mockResolvedValue(UPLOAD_FAILED)` and assert `toHaveTextContent(UPLOAD_FAILED.error)`.

### 38. Payload rebuilt inline or existing factory bypassed: useBellVisitReads

**Severity**: P2 (Medium)
**Location**: `src/hooks/__tests__/useBellVisitReads.test.ts:18`
**Row**: M2

**Issue**: The file writes its own `line()` builder for a full `BellLine` (lines 18-30) although two factories for that shape already exist: `line(overrides)` in tests/unit/stores/notificationsBellFixture.ts:24 and `bellLine(overrides)` in src/components/Navigation/__tests__/NotificationsBellKit.tsx:36 (the local copy even repeats that kit's partner name, count and `latestAt`). A new required `BellLine` field now has to be added in three places.

**Fix**: Import the existing factory and keep only the positional wrapper: `const line = (kind: NotificationKind, key: string, isRead = false) => bellLine({ kind, key, isRead, readAt: isRead ? '2026-11-29T11:00:00.000Z' : null })`.

### 39. Payload rebuilt inline or existing factory bypassed: useDailyPickListener

**Severity**: P2 (Medium)
**Location**: `src/hooks/__tests__/useDailyPickListener.test.ts:67`
**Row**: M2

**Issue**: The broadcast payload `{ event: 'daily_pick', day_id: DAY_ID }` is built inline six times (lines 67, 86, 104, 113, 173, 190), `{ event: 'daily_nudge', day_id: DAY_ID }` three times (81, 122, 174) and `{ event: 'partner_linked' }` three times (82, 134, 175).

**Fix**: Name the three events once beside DAY_ID (`const PICK = { event: 'daily_pick', day_id: DAY_ID } as const`, `NUDGE`, `LINKED`) and pass those to the handlers.

### 40. Payload rebuilt inline or existing factory bypassed: usePartnerLinkListener

**Severity**: P2 (Medium)
**Location**: `src/hooks/__tests__/usePartnerLinkListener.test.ts:92`
**Row**: M2

**Issue**: The partner-lookup answer `{ status: 'linked', partnerId: 'PARTNER' }` is built inline three times (lines 92, 121, 222).

**Fix**: Name it once, for example `const LINKED = { status: 'linked', partnerId: 'PARTNER' } as const`, and stub with `lookup.mockResolvedValue(LINKED)`.

### 41. Payload rebuilt inline or existing factory bypassed: dateReminders

**Severity**: P2 (Medium)
**Location**: `src/services/__tests__/dateReminders.test.ts:654`
**Row**: M2

**Issue**: This call bypasses the factory the file imports for this shape. `plan()` in src/services/__tests__/dateRemindersKit.ts builds a complete ReminderDates (defaults, the marks Set, remindersOn) and every other planner test in the file goes through it; here the test calls planDateReminders directly and spells the same fields out by hand (`marks: new Set(keys), remindersOn: true`). `plan({ ...dates, marks: keys })` would give the identical input, because the kit keeps an event's explicit id. The literal it passes (lines 630-644) is also the third hand-written copy of the same 'one of every kind of date' fixture: Trip on 2026-12-11, Dinner 2020-11-06 with serverId a1, the 2020-11-06 22:30 relationship start and the Casey/Jessie birthdays 1996-12-24 and 1995-12-26 appear at 527-535, again at 630-644 and again at 676-686. A new required field on ReminderDates has to be added here by hand, as remindersOn already was.

**Fix**: Call `plan({ ...dates, marks: keys })` so the kit absorbs schema changes, and hoist one named fixture (for example `EVERY_KIND_OF_DATE`) beside the kit's NOW for the three tests that need a date of every kind, overriding only the field each test is about.

### 42. One test checks several unrelated things: sessionService

**Severity**: P2 (Medium)
**Location**: `src/api/auth/__tests__/sessionService.test.ts:236`
**Row**: M3

**Issue**: One parametrised test checks three different functions with three separate call-then-assert steps: readStoredSession() (line 239), getSession() (line 242) and the INITIAL_SESSION listener registered through onAuthStateChange (lines 244-246). It runs for 7 corrupt values, and a failure prints only the value's label (for example 'no user reads as null without throwing'), which does not say which of the three readers broke.

**Fix**: Keep the table of corrupt values in one constant and run three it.each blocks over it, one per reader: 'readStoredSession reads $label as null', 'getSession answers null for $label', 'a null INITIAL_SESSION stays null for $label'.

### 43. One test checks several unrelated things: Settings.eventPages

**Severity**: P2 (Medium)
**Location**: `src/components/Settings/__tests__/Settings.eventPages.test.tsx:219`
**Row**: M3

**Issue**: One test asserts five separate subjects: the push into the page (title, URL, no bar title, lines 223-227), the four rows' accessible names and targets (229-242), the Icon row's glyph colour (244-246), the Delete row's text and its card holding it alone (247-249), and Back returning to the Dates list (251-254). A failure in an early subject hides the later ones and the test name does not say which broke.

**Fix**: Split into 'opens from its Dates row titled with the event', 'lists Name, Date, Note and Icon with their targets', 'draws the Icon glyph in accent and Delete alone in its card', and 'Back returns to the Dates list'; each can reuse openFromDates(user).

### 44. One test checks several unrelated things: useSideColumn

**Severity**: P2 (Medium)
**Location**: `src/hooks/__tests__/useSideColumn.test.ts:243`
**Row**: M3

**Issue**: The test 'removes its listeners, observer, frame and probe on unmount' (lines 243-265) asserts five independent teardown effects on five different subjects: the probe element gone from the DOM (254), every ResizeObserver disconnected (255), the visualViewport 'resize' listener removed (256), the screen.orientation 'change' listener removed (257) and the queued animation frame cancelled (258), then a sixth check that a later signal reads no styles (261-264). Each one is its own statement in the hook's cleanup function (src/hooks/useSideColumn.ts), so any of them can break alone, and the failure is reported under one title that names all four resources.

**Fix**: Split into one test per released resource (probe removed; observer disconnected; viewport and orientation listeners removed; queued frame cancelled; no re-read after unmount), sharing a small mount-fire-unmount helper for the arrange step.

### 45. One test checks several unrelated things: loveNoteImageService

**Severity**: P2 (Medium)
**Location**: `src/services/__tests__/loveNoteImageService.test.ts:135`
**Row**: M3

**Issue**: The test 'should compress and upload image via Edge Function successfully' (lines 135-180) asserts three unrelated subjects, which its own comments list as four steps: the compression service's validateImageFile and compressImage calls (157, 160), the fetch request to the Edge Function with its method, Authorization and Content-Type headers and Blob body (163-173), and the returned { storagePath, compressedSize } (176-179). A red run reads 'upload failed' whether validation was skipped, the auth header changed, or the return value lost a field.

**Fix**: Split into 'validates then compresses the file before uploading', 'POSTs the compressed blob to upload-love-note-image with the bearer token' and 'returns the storage path and compressed size', sharing one arrange helper for the successful Edge Function response.

### 46. One test checks several unrelated things: pushNotifications.delivered

**Severity**: P2 (Medium)
**Location**: `src/services/__tests__/pushNotifications.delivered.test.ts:71`
**Row**: M3

**Issue**: The test 'empties Notification Center and clears the badge, keeping the APNs registration and token' (lines 71-82) asserts against five different subjects in one body: the LocalNotifications plugin (77), the AppBadge plugin (78), the PushNotifications plugin's unregister (79), the token in localStorage (80) and the Supabase RPC (81). The title itself lists four separate outcomes, so a failure does not say whether the clear, the badge, or the 'keeps the registration' guarantee (DW-408) broke.

**Fix**: Keep one test for what the call does (removes delivered notifications; clears the badge) and move the DW-408 guarantee into its own test ('keeps the APNs registration, the stored token and the server row'), so the account-switch regression has a title of its own.

### 47. One test checks several unrelated things: pushNotifications.remove

**Severity**: P2 (Medium)
**Location**: `src/services/__tests__/pushNotifications.remove.test.ts:248`
**Row**: M3

**Issue**: The test 'unregisters from APNs, empties Notification Center, clears the badge and forgets the token' (lines 248-260) asserts five different subjects in one body: PushNotifications.unregister (253), LocalNotifications.removeAllDeliveredNotifications (255), AppBadge.clear (256), the localStorage token (257) and the Supabase RPC not being called (259). The same bundle of three or more subjects is asserted again in the degraded-path tests at lines 272-282 (local plugin, unregister, badge, token), 309-324 (console.error, badge, token) and 326-338 (badge, console.error count, token), so four tests in this describe each fail without saying which step of the sign-out teardown was lost.

**Fix**: Give each teardown step its own test under describe('stopDevicePushes') (unregisters from APNs; empties Notification Center; clears the badge; forgets the token; makes no server request), and let each degraded-path test assert only the step its title names plus the one it says still happens.

### 48. Raw event dispatch where user-event is available: MessageList.olderPages

**Severity**: P2 (Medium)
**Location**: `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:335`
**Row**: M5

**Issue**: The tap on the New message button is a raw `element.click()` inside `act`, although `@testing-library/user-event` is a project dependency (package.json line 70) and the sibling MessageList.restore.test.tsx taps with `user.click`. The raw call skips the pointer and focus events a real tap sends.

**Fix**: Use the user-level API: `const user = userEvent.setup(); await user.click(screen.getByTestId('new-message-indicator'));`.

### 49. Raw event dispatch where user-event is available: NotificationsBell.pinned

**Severity**: P2 (Medium)
**Location**: `src/components/Navigation/__tests__/NotificationsBell.pinned.test.tsx:161`
**Row**: M5

**Issue**: fireEvent.click is used for every tap in the outer describe (lines 161, 201, 215, 220, 222) although @testing-library/user-event is a project dependency and the two sibling bell suites drive the same taps with userEvent.click. Only Date is faked there (line 143), which does not block user-event (NotificationsBell.kinds.test.tsx fakes Date the same way and uses userEvent). openList() is declared async but awaits nothing, so every `await openList()` is a leftover. Lines 333 and 362 also use fireEvent, inside the midnight describe where setTimeout is faked (the comment on line 298 says so).

**Fix**: In the outer describe replace fireEvent.click(x) with await userEvent.click(x) (make openList `await userEvent.click(bell())`). For the midnight describe, either keep fireEvent with a `// fake setTimeout: user-event would wait on a timer the faked clock never fires` note on lines 333 and 362, or use userEvent.setup({ advanceTimers: vi.advanceTimersByTime }) as PhotoUpload.autoClose.test.tsx does.

### 50. Raw event dispatch where user-event is available: PartnerView

**Severity**: P2 (Medium)
**Location**: `src/components/PartnerView/__tests__/PartnerView.test.tsx:97`
**Row**: M5

**Issue**: The Retry buttons are pressed with the DOM's own HTMLElement.click() (line 97, and `retry.click()` on line 216): a raw click dispatch outside user-event and outside act, although @testing-library/user-event is a project dependency. It skips the pointer and focus sequence a real tap produces and would still fire the handler on a button a user could not reach.

**Fix**: Make both tests async and use await userEvent.click(screen.getByTestId('partner-load-retry')) and await userEvent.click(retry).

### 51. Raw event dispatch where user-event is available: CountdownCardOpen

**Severity**: P2 (Medium)
**Location**: `src/components/RelationshipTimers/__tests__/CountdownCardOpen.test.tsx:49`
**Row**: M5

**Issue**: `fireEvent.click` taps the card's button although `@testing-library/user-event` (^14.6.13) is a project dependency; no reason is given on the line. The raw dispatch skips pointerdown/mouseup and focus, so an overlay that swallowed pointer events would still pass.

**Fix**: Use `const user = userEvent.setup(); await user.click(screen.getByTestId('card-open'));` and make the test async.

### 52. Raw event dispatch where user-event is available: homeDateEntryPoints

**Severity**: P2 (Medium)
**Location**: `src/components/RelationshipTimers/__tests__/homeDateEntryPoints.test.tsx:101`
**Row**: M5

**Issue**: Every tap in this file is a raw `fireEvent.click` (lines 101, 117, 135, 139, 143, 155, 168, 172, 185) although `@testing-library/user-event` is a project dependency and the file fakes no timers; no reason is given on any line. The cards under test are transparent buttons laid over the card content, exactly the layout where a real pointer sequence can land on the wrong element.

**Fix**: Import `userEvent`, make the tests async, and replace each call with `await user.click(screen.getByTestId('…-open'))`.

### 53. Raw event dispatch where user-event is available: Settings.anniversaryPages

**Severity**: P2 (Medium)
**Location**: `src/components/Settings/__tests__/Settings.anniversaryPages.test.tsx:498`
**Row**: M5

**Issue**: `fireEvent.change` sets the field value on the Name input, the Date input and the Note textarea (lines 498, 501, 503, 571, 589, 610, 628) although the same tests already drive the same fields with `user.clear` / `user.type` (lines 493-495, 511-512); no reason is given on any line. The raw change skips focus, keydown/input per character and the browser's own value handling.

**Fix**: Use `await user.clear(field); await user.type(field, 'Cafe night')` (or `await user.paste('x'.repeat(300))` for the long value). If happy-dom cannot take typed input on the `type="date"` field, say so in a comment on those lines.

### 54. Raw event dispatch where user-event is available: Settings.datePages

**Severity**: P2 (Medium)
**Location**: `src/components/Settings/__tests__/Settings.datePages.test.tsx:391`
**Row**: M5

**Issue**: Every value entered into the `datetime-local` and `date` fields is a raw `fireEvent.change` (lines 391, 415, 419, 431, 455, 486, 488, 497, 664, 684, 687, 709) although `userEvent` is set up in the same tests for the clicks; no reason is given on any line.

**Fix**: Enter the value through the user-level API (`await user.clear(field); await user.type(field, '2025-10-04T18:00')`). If happy-dom's date and datetime-local inputs cannot take typed input, wrap the raw change in one named helper (`setDateField(field, value)`) whose comment says why, so the exception is stated once.

### 55. Raw event dispatch where user-event is available: Settings.eventPages

**Severity**: P2 (Medium)
**Location**: `src/components/Settings/__tests__/Settings.eventPages.test.tsx:670`
**Row**: M5

**Issue**: fireEvent.change sets field values directly although @testing-library/user-event is a project dependency and this file already drives the same fields with user.clear/user.type (lines 664-666, 687-688). Repeats at 672, 675, 677 (name), 748, 764 (date), 787, 789, 792, 807 (note). The change event skips focus, keydown/input per character and the field's own limits. No reason is given on the lines.

**Fix**: Use the user-level API: `await user.clear(field); await user.paste('😀'.repeat(100))` for the long values, `await user.clear(field)` for the empty note at 792, `await user.type(field, '  Pack warm  ')` at 807, and `await user.type(dateField, past)` for the date fields (Settings.profile.test.tsx:727 already types into a date input this way).

### 56. Raw event dispatch where user-event is available: Settings.newDatePages

**Severity**: P2 (Medium)
**Location**: `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:130`
**Row**: M5

**Issue**: The file's `fill` helper sets every form field with fireEvent.change although @testing-library/user-event is a project dependency and each test already holds a `user`. Every `fill(...)` call in the file goes through it (lines 355-384, 391, 415, 429, 448, 475, 500, 516, 525, 535, 582-586, 593, 613, 628, 643, 661, 681, 688, 701), so no case in this file types into the forms the way a person does.

**Fix**: Make `fill` async and take `user`: for each value `await user.clear(el)` then `await user.type(el, value)` (or `await user.paste(value)` for the 100- and 500-character cases); Settings.profile.test.tsx's `typeName` is the same shape.

### 57. Raw event dispatch where user-event is available: Settings.newDatePages

**Severity**: P2 (Medium)
**Location**: `src/components/Settings/__tests__/Settings.newDatePages.test.tsx:431`
**Row**: M5

**Issue**: The double tap on Add is two fireEvent.click calls (also line 432, and 630-631 for the anniversary form) although user-event is a project dependency. fireEvent dispatches the second click even after the button is disabled, which a real second tap would not do, so the test's 'double tap' is not the interaction a person makes. No reason is given on these lines (the comment at 433 covers only the submit).

**Fix**: Use `await user.dblClick(addButton())`, or two `user.click` calls not awaited between; keep the commented fireEvent.submit at 434/632 for the disabled-button bypass.

### 58. Raw event dispatch where user-event is available: Settings.profile

**Severity**: P2 (Medium)
**Location**: `src/components/Settings/__tests__/Settings.profile.test.tsx:553`
**Row**: M5

**Issue**: fireEvent.change sets the Name field to '   ' here and to '  Jessie ' at line 555, values a person can type, although user-event is a project dependency and the file's own `typeName(user, name)` helper types into the same field. (Line 551 is not counted: its comment says the 31-character value is past what the field lets a person type.)

**Fix**: Replace both with `await typeName(user, '   ')` and `await typeName(user, '  Jessie ')`.

### 59. Describe blocks nested four deep: Settings.datePages

**Severity**: P2 (Medium)
**Location**: `src/components/Settings/__tests__/Settings.datePages.test.tsx:467`
**Row**: M7

**Issue**: This `describe` is the fourth nesting level: `Settings > Dates > date pages` (line 146) > `Together since` (254) > `the Date page` (345) > `"in the past", against a pinned clock` (467). The registry limit is three.

**Fix**: Lift the pinned-clock cases one level, e.g. a sibling `describe('Together since: the Date page against a pinned clock')` under `Together since`, or split the Together since Date-page cases into their own file (this file is already 981 lines).

### 60. Element found by its wording although a stable locator exists: DailyQuestion.dayChanged

**Severity**: P3 (Low)
**Location**: `src/components/DailyQuestion/__tests__/DailyQuestion.dayChanged.test.tsx:92`
**Row**: L1

**Issue**: The new question is located by its rendered sentence, findByText('Tea or Coffee?', { exact: false }), 7 times (lines 92, 126, 148, 224, 260; 'Sun or Rain?' at 188 and 281). The ' or ' and the '?' are the component's own wording (DailyQuestion.tsx line 405), so a copy change breaks every lookup. A test id for the same element exists and this file already uses it at lines 72 and 110: getByTestId('daily-question').

**Fix**: Wait on the test id instead, as lines 71-73 do: await waitFor(() => expect(screen.getByTestId('daily-question')).toHaveTextContent('Tea or Coffee?')).

### 61. Element found by its wording although a stable locator exists: MessageInput.keptDraft

**Severity**: P3 (Low)
**Location**: `src/components/love-notes/__tests__/MessageInput.keptDraft.test.tsx:137`
**Row**: L1

**Issue**: The send-failure message is located by its on-screen wording, although the element carries role="alert" (MessageInput.tsx:332). A copy change fails this as 'unable to find an element with the text' rather than as a text mismatch on the alert.

**Fix**: `expect(await screen.findByRole('alert')).toHaveTextContent('Failed to send. Try again.');`

### 62. Element found by its wording although a stable locator exists: moodArrayGuards

**Severity**: P3 (Low)
**Location**: `src/components/MoodTracker/__tests__/moodArrayGuards.test.tsx:598`
**Row**: L1

**Issue**: The tracker's summary line is located by its presentation text, screen.getByText(/^Selected:/), although the element carries a test id: data-testid="mood-selected-summary" (src/components/MoodTracker/MoodTracker.tsx:468). The same line is read through container.textContent on lines 465, 472, 478, 484 and 620 for the same reason.

**Fix**: Use screen.getByTestId('mood-selected-summary') with toHaveTextContent('Selected: Sad, Tired, Sad'), and screen.queryByTestId('mood-selected-summary') for the absence check on line 620.

### 63. Element found by its wording although a stable locator exists: NotificationsBell

**Severity**: P3 (Low)
**Location**: `src/components/Navigation/__tests__/NotificationsBell.test.tsx:178`
**Row**: L1

**Issue**: The empty-state line is located by its copy ('No new notifications' on lines 178, 194 and 207, 'No earlier notifications' on line 224) although it has a test id, data-testid="notifications-empty" (src/components/Navigation/NotificationsBell.tsx:498 and :515), which NotificationsBell.pinned.test.tsx already uses for the same element.

**Fix**: Use screen.getByTestId('notifications-empty') with toHaveTextContent('No new notifications') / toHaveTextContent('No earlier notifications'), and queryByTestId('notifications-empty') for the absence check on line 194.

### 64. Element found by class, tag or position: DailyQuestion.celebration

**Severity**: P3 (Low)
**Location**: `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:925`
**Row**: L3

**Issue**: The heart's animated parts are found by a class substring, heart.querySelectorAll('[class*="animate-"]'), at lines 925 and 936. The three animated nodes inside FlamingHeart.tsx carry no test id, so the check depends on Tailwind class names; an animation done any other way would make the 'toHaveLength(0)' check on line 936 pass without proving the heart is still. testIds baseline is emerging (adopted in 1 of 8 sampled files outside the review set, so not yet house-wide); L3 steps LOW to LOW.

**Fix**: The data-animated attribute asserted on lines 924 and 935 is the stable hook: drop the class-substring counts, or give the three animated nodes a data attribute and count that.

### 65. Element found by class, tag or position: DailyQuestion.dayChanged

**Severity**: P3 (Low)
**Location**: `src/components/DailyQuestion/__tests__/DailyQuestion.dayChanged.test.tsx:95`
**Row**: L3

**Issue**: The card is found by position, getByTestId('daily-question').parentElement, because the card element (DailyQuestion.tsx line 400) has no test id. If the heading is ever wrapped in another element inside the card, parentElement stops being the card and this 'notice sits outside the card' check passes even with the notice inside it. testIds baseline is emerging (adopted in 1 of 8 sampled files outside the review set, so not yet house-wide); L3 steps LOW to LOW.

**Fix**: Give the card a data-testid (for example 'daily-card') and assert expect(screen.getByTestId('daily-card')).not.toContainElement(notice).

### 66. Element found by class, tag or position: DailyQuestion.streak

**Severity**: P3 (Low)
**Location**: `src/components/DailyQuestion/__tests__/DailyQuestion.streak.test.tsx:88`
**Row**: L3

**Issue**: The chip's icon is found by the class names the lucide-react library generates: chip.querySelector('svg.lucide-flame') at lines 88, 89, 105 and 126, and 'svg.lucide-snowflake' at 90 and 127. The icon (DailyQuestion.tsx line 183) has no test id or role, so a lucide-react release that renames its classes breaks the four flame lookups, while the two snowflake absence checks would keep passing whatever the chip shows. testIds baseline is emerging (adopted in 1 of 8 sampled files outside the review set, so not yet house-wide); L3 steps LOW to LOW.

**Fix**: Put a data-testid on the Flame icon (for example 'daily-streak-flame') with a data-filled attribute for the blue state, and assert on those, as the chip itself already exposes data-state.

### 67. Element found by class, tag or position: DailyQuestion

**Severity**: P3 (Low)
**Location**: `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx:200`
**Row**: L3

**Issue**: The Reply button's wrapper is found by position, reply.parentElement, and then checked for the 'flex' class; the wrapper (DailyQuestion.tsx line 487) has no test id or role. Any extra wrapper around the button breaks the lookup. testIds baseline is emerging (adopted in 1 of 8 sampled files outside the review set, so not yet house-wide); L3 steps LOW to LOW.

**Fix**: Give the wrapper a data-testid (for example 'daily-reply-row') and assert on that element.

### 68. Element found by class, tag or position: Milestone

**Severity**: P3 (Low)
**Location**: `src/components/DailyQuestion/__tests__/Milestone.test.tsx:67`
**Row**: L3

**Issue**: The badge's heart is found by tag, badge.querySelector('svg') (line 67), and its animated parts by a class substring, badge.querySelectorAll('[class*="animate-"]') (line 68). Milestone.tsx line 107 renders the badge hearts without the testId that FlamingHeart accepts, so the test has no stable hook. testIds baseline is emerging (adopted in 1 of 8 sampled files outside the review set, so not yet house-wide); L3 steps LOW to LOW.

**Fix**: Pass testId={`daily-milestone-badge-heart-${days}`} to the badge's FlamingHeart and assert its data-animated attribute, as line 65 does for the big heart; the class-substring count on line 68 can then go.

### 69. Element found by class, tag or position: MessageList.olderPages

**Severity**: P3 (Low)
**Location**: `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx:428`
**Row**: L3

**Issue**: The first-load spinner is looked up by the Tailwind class `.animate-spin` (lines 428 and 434). The element (MessageList.tsx line 490) has no test id and no role, unlike the header spinner the same file finds with `getByTestId('loading-spinner')` at line 417. Convention `testIds` is `emerging` (adopted in 1 of 8 sampled files outside the review set), so the convention is not yet house-wide and the row stays at LOW (LOW steps to LOW).

**Fix**: Give the first-load spinner's wrapper a test id (for example `data-testid="thread-loading"`) or `role="status"` in MessageList.tsx, and look it up with `screen.queryByTestId` / `queryByRole`.

### 70. Element found by class, tag or position: MessageList.standIn

**Severity**: P3 (Low)
**Location**: `src/components/love-notes/__tests__/MessageList.standIn.test.tsx:120`
**Row**: L3

**Issue**: The first-load spinner is looked up by the Tailwind class `.animate-spin`; the element (MessageList.tsx line 490) has no test id and no role. Convention `testIds` is `emerging` (adopted in 1 of 8 sampled files outside the review set), so the convention is not yet house-wide and the row stays at LOW (LOW steps to LOW).

**Fix**: Same fix as in MessageList.olderPages.test.tsx: add a test id or `role="status"` to the first-load spinner and query by it.

### 71. Element found by class, tag or position: ThreadStandIn

**Severity**: P3 (Low)
**Location**: `src/components/love-notes/__tests__/ThreadStandIn.test.tsx:69`
**Row**: L3

**Issue**: The stand-in's scroller is looked up by the Tailwind class `.overflow-y-auto`; neither scroller in ThreadStandIn.tsx (lines 139 and 151) has a test id or a role, so a styling change breaks the lookup. Convention `testIds` is `emerging` (adopted in 1 of 8 sampled files outside the review set), so the convention is not yet house-wide and the row stays at LOW (LOW steps to LOW).

**Fix**: Add a test id to both scroller divs in ThreadStandIn.tsx (for example `data-testid="thread-stand-in-scroller"`) and use `shadowRoots[0].querySelector('[data-testid="thread-stand-in-scroller"]')`.

### 72. Element found by class, tag or position: AppNavigation.flame

**Severity**: P3 (Low)
**Location**: `src/components/Navigation/__tests__/AppNavigation.flame.test.tsx:39`
**Row**: L3

**Issue**: The Daily button's icon is located by tag name, getByTestId('nav-daily').querySelector('svg') (line 39, and button.querySelector('svg') on line 135): the icon has neither a test id nor a role or label (src/components/Navigation/AppNavigation.tsx renders <Icon className=... /> with no data-testid), so a second svg in the button, such as a badge glyph, would silently change which element every flame assertion reads. Baseline testIds is emerging (adopted in 1 of 8 sampled files outside the review set), so the convention is not yet house-wide and the row is scored one step lower, floored at LOW.

**Fix**: Give the dock icon a test id in AppNavigation.tsx (for example data-testid={`nav-${view}-icon`}) and read it with screen.getByTestId('nav-daily-icon'), as the mood icons (mood-icon-happy) and the sign-in icons (login-heading-icon) already are.

### 73. Element found by class, tag or position: AppNavigation

**Severity**: P3 (Low)
**Location**: `src/components/Navigation/__tests__/AppNavigation.test.tsx:116`
**Row**: L3

**Issue**: The header's inner row and its right-hand spacer are located by DOM position: header.firstElementChild (lines 116, 131, 148, 410), row.lastElementChild (lines 150, 412) and row.children[1] (line 417). Neither element has a test id, role or label in AppNavigation.tsx (the row is a bare <div>, the spacer a bare aria-hidden <span>), so wrapping the row in one more element breaks seven lookups at once. Baseline testIds is emerging (adopted in 1 of 8 sampled files outside the review set), so the convention is not yet house-wide and the row is scored one step lower, floored at LOW.

**Fix**: Add data-testid="app-header-row" to the row and data-testid="app-header-spacer" to the spacer in AppNavigation.tsx, locate them with getByTestId, and keep the order assertions on the row's children (bell first, wordmark second, spacer last).

### 74. Element found by class, tag or position: NotificationsBell.kinds

**Severity**: P3 (Low)
**Location**: `src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx:175`
**Row**: L3

**Issue**: Each line's tile icon is located by tag name, row.querySelector('svg'): the icon has no test id, role or label (src/components/Navigation/NotificationsBell.tsx:341 renders <Icon className="h-4.5 w-4.5" />), so adding any other svg to a line changes what this test reads. Baseline testIds is emerging (adopted in 1 of 8 sampled files outside the review set), so the convention is not yet house-wide and the row is scored one step lower, floored at LOW.

**Fix**: Add data-testid="notification-line-icon" to the icon in NotificationsBell.tsx and read within(row).getByTestId('notification-line-icon').

### 75. Element found by class, tag or position: NotificationsBell.kinds

**Severity**: P3 (Low)
**Location**: `src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx:184`
**Row**: L3

**Issue**: The line's text span is located by its whole sentence, screen.getByText(`Jessie added an event: ${title}`), only so its classes can be asserted. The span has no test id, role or label (src/components/Navigation/NotificationsBell.tsx:344), so the lookup depends on the exact wording the previous tests check. Baseline testIds is emerging (adopted in 1 of 8 sampled files outside the review set), so the convention is not yet house-wide and the row is scored one step lower, floored at LOW.

**Fix**: Add data-testid="notification-line-text" to the span and assert on within(screen.getByTestId('notification-line')).getByTestId('notification-line-text').

### 76. Element found by class, tag or position: NotificationsBell.pinned

**Severity**: P3 (Low)
**Location**: `src/components/Navigation/__tests__/NotificationsBell.pinned.test.tsx:175`
**Row**: L3

**Issue**: The pinned line's icon is located by tag name, row.querySelector('svg'): the Flame icon has no test id, role or label (NotificationsBell.tsx:464). Baseline testIds is emerging (adopted in 1 of 8 sampled files outside the review set), so the convention is not yet house-wide and the row is scored one step lower, floored at LOW.

**Fix**: Add data-testid="notification-pinned-icon" to the icon and read within(row).getByTestId('notification-pinned-icon').

### 77. Element found by class, tag or position: NotificationsBell.pinned

**Severity**: P3 (Low)
**Location**: `src/components/Navigation/__tests__/NotificationsBell.pinned.test.tsx:176`
**Row**: L3

**Issue**: The pinned line's text is located by a CSS class selector, row.querySelector('.font-semibold'): the span has no test id, role or label (NotificationsBell.tsx:466), and the check passes for any descendant that happens to carry the class. Baseline testIds is emerging (adopted in 1 of 8 sampled files outside the review set), so the convention is not yet house-wide and the row is scored one step lower, floored at LOW.

**Fix**: Add data-testid="notification-pinned-text" to the span and assert expect(within(row).getByTestId('notification-pinned-text')).toHaveClass('font-semibold').

### 78. Element found by class, tag or position: NotificationsBell

**Severity**: P3 (Low)
**Location**: `src/components/Navigation/__tests__/NotificationsBell.test.tsx:271`
**Row**: L3

**Issue**: The love-note line's heart tile is located by a CSS class selector, line.querySelector('svg.lucide-heart'): the icon has no test id, role or label (NotificationsBell.tsx:341). Baseline testIds is emerging (adopted in 1 of 8 sampled files outside the review set), so the convention is not yet house-wide and the row is scored one step lower, floored at LOW.

**Fix**: Add data-testid="notification-line-icon" to the icon and assert expect(within(line).getByTestId('notification-line-icon')).toHaveClass('lucide-heart').

### 79. Element found by class, tag or position: PartnerView

**Severity**: P3 (Low)
**Location**: `src/components/PartnerView/__tests__/PartnerView.test.tsx:525`
**Row**: L3

**Issue**: The streak tile's icon is located by tag name and by class: tile().querySelector('svg') (line 525) and tile().querySelector('svg.lucide-snowflake') (line 527). The Flame has no test id, role or label of its own (src/components/PartnerView/StreakCard.tsx:61); only its wrapper has partner-streak-icon. Baseline testIds is emerging (adopted in 1 of 8 sampled files outside the review set), so the convention is not yet house-wide and the row is scored one step lower, floored at LOW.

**Fix**: Put a test id on the icon itself in StreakCard.tsx (for example data-testid="partner-streak-flame") and assert toHaveClass('lucide-flame', ...) and not.toHaveClass('lucide-snowflake') on it.

### 80. Element found by class, tag or position: PastQuestionsCard

**Severity**: P3 (Low)
**Location**: `src/components/PartnerView/__tests__/PastQuestionsCard.test.tsx:70`
**Row**: L3

**Issue**: The Same mark's check icon is located by tag name, row.querySelector('svg') (lines 70 and 79): the Check has no test id, role or label (src/components/PartnerView/PastQuestionsCard.tsx:78). Baseline testIds is emerging (adopted in 1 of 8 sampled files outside the review set), so the convention is not yet house-wide and the row is scored one step lower, floored at LOW.

**Fix**: Add data-testid="partner-past-question-check" to the Check icon and use within(row).getByTestId(...) on line 70 and within(row).queryByTestId(...) with not.toBeInTheDocument() on line 79.

### 81. Element found by class, tag or position: PastQuestionsPage

**Severity**: P3 (Low)
**Location**: `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx:199`
**Row**: L3

**Issue**: The Same mark's check icon is located by a CSS class selector, querySelector('svg.lucide-check') (lines 199 and 202): the Check has no test id, role or label (src/components/PartnerView/PastQuestionsPage.tsx:327). Baseline testIds is emerging (adopted in 1 of 8 sampled files outside the review set), so the convention is not yet house-wide and the row is scored one step lower, floored at LOW.

**Fix**: Add data-testid="partner-history-check" to the Check icon and use within(same).getByTestId(...) and within(different).queryByTestId(...).

### 82. Element found by class, tag or position: PastQuestionsPage

**Severity**: P3 (Low)
**Location**: `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx:274`
**Row**: L3

**Issue**: The card holding the rows is located by DOM position, screen.getByTestId('partner-history-row').parentElement (lines 274 and 450): the card <div> has no test id, role or label (src/components/PartnerView/PastQuestionsPage.tsx:280-283), so one more wrapper around a row moves the lookup to the wrong element. Baseline testIds is emerging (adopted in 1 of 8 sampled files outside the review set), so the convention is not yet house-wide and the row is scored one step lower, floored at LOW.

**Fix**: Add data-testid="partner-history-list" to the card in PastQuestionsPage.tsx and assert expect(screen.getByTestId('partner-history-list').nextElementSibling).toBe(...).

### 83. Element found by class, tag or position: NotificationsPage

**Severity**: P3 (Low)
**Location**: `src/components/Settings/__tests__/NotificationsPage.test.tsx:161`
**Row**: L3

**Issue**: The Date reminders row's icon is located by tag, `reminders.querySelector('svg')`, which matches any svg the switch ever contains (the icon tile or the switch artwork alike). Convention `testIds` is emerging in the baseline (adopted in 1 of 8 sampled files outside the review set; not yet house-wide), so the row scores at LOW.

**Fix**: Put a test id on the row's icon tile and assert `within(reminders).getByTestId('…-icon')`.

### 84. Element found by class, tag or position: PhotosPage

**Severity**: P3 (Low)
**Location**: `src/components/Settings/__tests__/PhotosPage.test.tsx:58`
**Row**: L3

**Issue**: The check mark is located by the icon library's CSS class, `svg.lucide-check` (lines 58, 59, 78, 79); the `<Check>` in PhotosPage.tsx:58 carries no test id and is aria-hidden, so there is no role or label to use. Convention `testIds` is emerging in the baseline (adopted in 1 of 8 sampled files outside the review set; not yet house-wide), so the row scores at LOW.

**Fix**: Give the check a test id in PhotosPage.tsx (for example `data-testid="settings-photos-check"`) and query `within(screen.getByTestId('settings-photos-wifi')).getByTestId('settings-photos-check')`; a lucide rename or an icon swap then no longer breaks the test.

### 85. Element found by class, tag or position: Settings.anniversaryPages

**Severity**: P3 (Low)
**Location**: `src/components/Settings/__tests__/Settings.anniversaryPages.test.tsx:301`
**Row**: L3

**Issue**: The row's value span is located by a Tailwind class and its position, `span.truncate:last-of-type`; the span (SettingsRows.tsx:123) has no test id. The next line then asserts the same `truncate` class the selector needed. Convention `testIds` is emerging in the baseline (adopted in 1 of 8 sampled files outside the review set; not yet house-wide), so the row scores at LOW.

**Fix**: Give the value span a test id derived from the row's (`${testId}-value`) and assert the classes on `screen.getByTestId('settings-anniversary-name-value')`.

### 86. Element found by class, tag or position: Settings.dates

**Severity**: P3 (Low)
**Location**: `src/components/Settings/__tests__/Settings.dates.test.tsx:198`
**Row**: L3

**Issue**: The Partner group is located by walking up to the nearest `<section>` tag from the Partner row. Convention `testIds` is emerging in the baseline (adopted in 1 of 8 sampled files outside the review set; not yet house-wide), so the row scores at LOW.

**Fix**: Locate the group by its own test id (`SettingsGroup` already takes a `testId` prop, SettingsRows.tsx:30) or by `getByRole('region', { name })` if the group is labelled.

### 87. Element found by class, tag or position: Settings.eventPages

**Severity**: P3 (Low)
**Location**: `src/components/Settings/__tests__/Settings.eventPages.test.tsx:246`
**Row**: L3

**Issue**: The Icon row's glyph is found with the CSS selector 'svg.text-accent': a tag plus a Tailwind class. The svg has no test id, role or label (SettingsRows.tsx:118 renders it aria-hidden with only classes), so a class rename breaks the lookup rather than an assertion. The testIds convention is emerging, not yet house-wide (adopted in 1 of 8 sampled files outside the review set), so this is scored one step down at LOW.

**Fix**: Give the value icon a test id in SettingsRow (for example `${testId}-value-icon`), then `expect(within(iconRow).getByTestId('settings-event-icon-value-icon')).toHaveClass('text-accent')`.

### 88. Element found by class, tag or position: Settings.eventPages

**Severity**: P3 (Low)
**Location**: `src/components/Settings/__tests__/Settings.eventPages.test.tsx:273`
**Row**: L3

**Issue**: A row's value span is found by Tailwind classes ('span.truncate:last-of-type' here, '.shrink-0.whitespace-nowrap' at line 277). The span has no test id, role or label (SettingsRows.tsx:123-125), so when the class changes the lookup returns null and line 274 fails on a null element instead of naming the missing class. The testIds convention is emerging, not yet house-wide (adopted in 1 of 8 sampled files outside the review set), so this is scored one step down at LOW.

**Fix**: Add a test id to the value span in SettingsRow (for example `${testId}-value`) and assert the classes on it: `expect(screen.getByTestId('settings-event-name-value')).toHaveClass('min-w-0', 'truncate', 'max-w-[60%]')`.

### 89. Element found by class, tag or position: Settings.eventPages

**Severity**: P3 (Low)
**Location**: `src/components/Settings/__tests__/Settings.eventPages.test.tsx:639`
**Row**: L3

**Issue**: The absence of a field is checked with an unscoped tag selector on document, using neither a test id nor a role or label locator. The testIds convention is emerging, not yet house-wide (adopted in 1 of 8 sampled files outside the review set), so this is scored one step down at LOW.

**Fix**: Use the role query, scoped to the page: `expect(screen.queryByRole('textbox')).not.toBeInTheDocument()` (or `queryByTestId('settings-event-name-field')`, the id the other cases use).

### 90. Element found by class, tag or position: SettingsStack

**Severity**: P3 (Low)
**Location**: `src/components/Settings/__tests__/SettingsStack.test.tsx:170`
**Row**: L3

**Issue**: The sliding page wrapper is found by its animation class through container.querySelector: '.animate-settings-push' here and at 174 and 391, '.animate-settings-pop' at 219, and '[class*="animate-settings"]' at 403 and 466. The wrapper (SettingsStack.tsx, the div keyed by path inside `settings-view`) has no test id, role or label, so the lookup and the thing asserted are the same class string. The testIds convention is emerging, not yet house-wide (adopted in 1 of 8 sampled files outside the review set), so this is scored one step down at LOW.

**Fix**: Give the wrapper a test id (for example `data-testid="settings-page"`) or a `data-direction` attribute, then assert on it: `expect(screen.getByTestId('settings-page')).toHaveClass('animate-settings-push')` and `expect(screen.getByTestId('settings-page').className).not.toMatch(/animate-settings/)`.

### 91. Element found by class, tag or position: StreakRow

**Severity**: P3 (Low)
**Location**: `src/components/shared/__tests__/StreakRow.test.tsx:60`
**Row**: L3

**Issue**: Each date's icon and ring are looked up by CSS class: `svg.lucide-flame` (lines 60, 75, 97, 99, 114, 121, 171), `svg.lucide-check` (98, 170), `svg.lucide-snowflake` (100), `.rounded-full` (87, 101), `.outline-2` (65), `.bg-fire` / `.bg-cold` (170, 171). The icons in StreakWeek.tsx carry no test id or role (only the slot has `daily-streak-day`), and `lucide-*` is a class name the icon library chooses. Convention `testIds` is `emerging` (adopted in 1 of 8 sampled files outside the review set), so the convention is not yet house-wide and the row stays at LOW (LOW steps to LOW).

**Fix**: Give the icon a test id in StreakWeek.tsx, following the `${testIdPrefix}-day-fill` pattern already there (for example `${testIdPrefix}-day-icon` plus a `data-icon="flame|check"` attribute), and query with `within(slot).getByTestId(...)`.

### 92. Unexplained literal: authStorage

**Severity**: P3 (Low)
**Location**: `src/api/__tests__/authStorage.test.ts:424`
**Row**: L6

**Issue**: The expected expiry is written as '+ 3600 - 2' and '+ 3600 + 2' (lines 424-425) with no name or comment. 3600 repeats the expires_in the fake server answers on line 356, and the 2-second allowance on each side is unexplained.

**Fix**: Name both: const EXPIRES_IN_S = 3600 (used on line 356 too) and const CLOCK_SLACK_S = 2 with a one-line reason for the allowance.

### 93. Unexplained literal: authServices

**Severity**: P3 (Low)
**Location**: `src/api/auth/__tests__/authServices.test.ts:282`
**Row**: L6

**Issue**: The test advances the faked clock by 3_100 ms with no name or comment. The number is the sign-out's 3-second wait for the server (UNREGISTER_TIMEOUT_MS = 3_000 in src/services/pushNotifications.ts line 92) plus 100 ms; if that wait changes, nothing here says why the test stopped passing.

**Fix**: Export UNREGISTER_TIMEOUT_MS and write await vi.advanceTimersByTimeAsync(UNREGISTER_TIMEOUT_MS + 1), as sessionService.test.ts does with STORED_SESSION_WAIT_MS.

### 94. Unexplained literal: DailyQuestion.afterPick

**Severity**: P3 (Low)
**Location**: `src/components/DailyQuestion/__tests__/DailyQuestion.afterPick.test.tsx:647`
**Row**: L6

**Issue**: refusal('DQ009') is a bare server refusal code with no name or comment. Its meaning (the day has ended on the partner's clock) is written only in src/api/dailyQuestionApi.ts lines 96-99, and the test does not say whether it depends on that code or would pass with any refusal.

**Fix**: Use a named constant or a one-line comment saying which refusal DQ009 is and whether the code matters here.

### 95. Unexplained literal: DailyQuestion.nudge

**Severity**: P3 (Low)
**Location**: `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx:222`
**Row**: L6

**Issue**: Server refusal codes are passed as bare strings with no name or comment: refusal('DQ008') at line 222, refusal('DQ009') at 236 and refusal('DQ007') at 421. Their meanings are written down only in a comment in src/api/dailyQuestionApi.ts (lines 96-99: DQ007 before the viewer's own pick, DQ008 the partner has picked, DQ009 the day has ended), so a reader cannot tell whether each test depends on that code or would pass with any refusal.

**Fix**: Name them once, for example const PARTNER_HAS_PICKED = 'DQ008', or add a short comment at each call saying which refusal it is and whether the code matters to the test.

### 96. Unexplained literal: WriteQuestionSheet

**Severity**: P3 (Low)
**Location**: `src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx:480`
**Row**: L6

**Issue**: The test asserts the sheet's class list contains 'z-50' with no name or comment. The value matters only because the dock is fixed at z-40 (AGENTS.md), which this test never states, and its title ('the scrim and the panel clear all four safe-area insets') covers neither this check nor the 'overflow-y-auto' check on line 481.

**Fix**: Add a comment that the sheet must stack above the z-40 dock, and move the stacking and scrolling checks into their own named test.

### 97. Unexplained literal: LoveNotes.realtimeStatus

**Severity**: P3 (Low)
**Location**: `src/components/love-notes/__tests__/LoveNotes.realtimeStatus.test.tsx:132`
**Row**: L6

**Issue**: The expected text /^PPartner$/ reads like a typo. It is the avatar's initial 'P' followed by the fallback name 'Partner', but nothing on or near the line says so.

**Fix**: Assert the two parts by their own test ids, as lines 164-168 do (`notes-partner-avatar` has /^P$/, `notes-partner-name` has /^Partner$/), or add a comment naming the two parts.

### 98. Unexplained literal: LoveNotes.restore

**Severity**: P3 (Low)
**Location**: `src/components/love-notes/__tests__/LoveNotes.restore.test.tsx:80`
**Row**: L6

**Issue**: The 50 in the expected call is the notes page size (the hook passes NOTES_CONFIG.PAGE_SIZE, src/hooks/useLoveNotes.ts:104). The file's header repeats the number but never says what it is, and it has no name. Repeats at line 90.

**Fix**: Name it at the top of the file (`const PAGE_SIZE = 50; // one page of notes`) or import NOTES_CONFIG.PAGE_SIZE, and use it in both assertions.

### 99. Unexplained literal: MessageInput

**Severity**: P3 (Low)
**Location**: `src/components/love-notes/__tests__/MessageInput.test.tsx:251`
**Row**: L6

**Issue**: The haptic durations `30` (line 251, selection) and `50` (lines 504 and 605, success) appear with no name or comment, while the error pattern in the same file is named and explained (`ERROR_HAPTIC`, lines 64-65).

**Fix**: Name them beside ERROR_HAPTIC, for example `const SELECTION_HAPTIC_MS = 30;` and `const SUCCESS_HAPTIC_MS = 50;`, and assert with those.

### 100. Unexplained literal: MessageList.openAtEnd

**Severity**: P3 (Low)
**Location**: `src/components/love-notes/__tests__/MessageList.openAtEnd.test.tsx:99`
**Row**: L6

**Issue**: `THREAD_END_INSET` is pinned to `20` with no comment, in a test whose title promises 40px. The link between the two (40 - 12 note margin - 8 composer pad, MessageList.tsx lines 177-183) is only in the source.

**Fix**: Say where 20 comes from on the line, for example `// 40px above the field = 20 inset + 12 note margin + 8 composer pad`.

### 101. Unexplained literal: NotificationsBell.pinned

**Severity**: P3 (Low)
**Location**: `src/components/Navigation/__tests__/NotificationsBell.pinned.test.tsx:327`
**Row**: L6

**Issue**: advanceTimersByTimeAsync(65_000) appears on lines 327 and 358 with no name or comment. The number only makes sense once the reader combines the clock set on line 300 (23:59:00) with the hook's five-second wait after midnight (MIDNIGHT_SECONDS = 5 in src/hooks/useDailyDayRereads.ts:36): 60 s to midnight plus 5 s. A change to that wait leaves both tests advancing to the wrong instant.

**Fix**: Name it beside the clock: const TO_FIVE_PAST_MIDNIGHT_MS = 65_000; // 23:59:00 -> 00:00:05, when useDailyDayRereads re-reads the day

### 102. Unexplained literal: EventCountdown

**Severity**: P3 (Low)
**Location**: `src/components/RelationshipTimers/__tests__/EventCountdown.test.tsx:365`
**Row**: L6

**Issue**: The card cap is passed to `getUpcomingDateCards` as a bare positional number: `6` here and at line 390, `3` at line 382. The sibling `getUpcomingEventCards` suite names the same argument (`MAX_CARDS`, line 281, with a comment tying it to Home's `HOME_MAX_EVENT_CARDS`); this suite gives it no name or comment.

**Fix**: Name it as the sibling suite does (`const HOME_CAP = 6; const SMALL_CAP = 3;`) or share `MAX_CARDS`.

### 103. Unexplained literal: homeDateEntryPoints

**Severity**: P3 (Low)
**Location**: `src/components/RelationshipTimers/__tests__/homeDateEntryPoints.test.tsx:130`
**Row**: L6

**Issue**: The year 2999 (`'2999-06-12'` here, `new Date(2999, 0, 1)` at lines 180 and 181) is load-bearing and unexplained: this file fakes no clock, and `EventCountdown` renders nothing for a past date, so the `-open` buttons exist only while the date is in the future.

**Fix**: Name the intent, e.g. `const ALWAYS_UPCOMING = new Date(2999, 0, 1); // no faked clock here: a past date renders no card`, and derive the wedding date string from it.

### 104. Unexplained literal: Settings.eventPages

**Severity**: P3 (Low)
**Location**: `src/components/Settings/__tests__/Settings.eventPages.test.tsx:229`
**Row**: L6

**Issue**: The literal 10 in daysFromToday(10) is the default date offset of the shared makeEvent fixture (settingsPageKit.tsx: 'an own upcoming trip ten days out'). It appears here with no name or comment, so the expected date only matches while the kit's default stays 10. Repeats at line 744.

**Fix**: Read the date from the seeded event (`useAppStore.getState().events[0].date`) or export the offset from settingsPageKit as a named constant (for example DEFAULT_EVENT_DAYS_AHEAD) and use it in both places.

### 105. Unexplained literal: Settings.notifications

**Severity**: P3 (Low)
**Location**: `src/components/Settings/__tests__/Settings.notifications.test.tsx:92`
**Row**: L6

**Issue**: `1000 + accountCounter` (and `2000 + accountCounter` at line 238) offsets the session version by an unexplained number. The comment above explains why each case gets a fresh session, not why 1000 or 2000; the sibling Settings tests use `accountCounter` alone.

**Fix**: Use `authSessionVersion: accountCounter` as the sibling files do, or name the offset and say what it keeps apart.

### 106. Unexplained literal: useLoveNotes.keepOlder

**Severity**: P3 (Low)
**Location**: `src/hooks/__tests__/useLoveNotes.keepOlder.test.ts:50`
**Row**: L6

**Issue**: `50` is the notes page size, written as a bare literal with no name or comment; the hook passes `NOTES_CONFIG.PAGE_SIZE` (useLoveNotes.ts line 104, defined in src/config/images.ts line 67).

**Fix**: Import the constant and assert `toHaveBeenCalledWith(NOTES_CONFIG.PAGE_SIZE, { keepOlder: true })`, or add a comment naming it as the page size if the test is meant to pin the number.

### 107. Unexplained literal: useRealtimeMessages.retriedJoin

**Severity**: P3 (Low)
**Location**: `src/hooks/__tests__/useRealtimeMessages.retriedJoin.test.ts:501`
**Row**: L6

**Issue**: 30000 is the hook's longest retry delay (the cap in the module-private RETRY_CONFIG), which is why waiting it out proves no retry is still scheduled, but it appears here with no name and the comment above explains only that nothing should revive the channel. It repeats at line 512. The same file also types the base backoff as a bare 1000 at lines 151, 231, 320, 377 and 452 and uses an unexplained 10 ms at line 391, although it names SECOND_BACKOFF_MS at line 116 and the sibling useRealtimeMessages.closes.test.ts names BASE_BACKOFF_MS, BACKOFF_CAP_MS and TIMER_SLACK_MS for the same values.

**Fix**: Name the values once (for example `const BACKOFF_CAP_MS = 30_000; // the longest retry delay: any scheduled rejoin has fired by then`), ideally exported from realtimeMessagesKit.ts so every useRealtimeMessages suite reads the same constants.

### 108. Unexplained literal: useRealtimeMessages.retry

**Severity**: P3 (Low)
**Location**: `src/hooks/__tests__/useRealtimeMessages.retry.test.ts:643`
**Row**: L6

**Issue**: 1100 is the first retry's backoff (1000 ms) plus 100 ms of slack, with no name or comment at this line. The 100 ms slack is also added unexplained at lines 230, 298, 459, 515, 532 and 595; the file explains the 1000 ms base only once, at line 158. A reader cannot tell from this line that the wait is tied to RETRY_CONFIG in useRealtimeMessages.ts, so a change to the base delay would leave this test waiting the wrong time with no hint why.

**Fix**: Reuse the names the sibling closes.test.ts already defines (`BASE_BACKOFF_MS`, `TIMER_SLACK_MS`, `backoffMs(attempt)`), moved into realtimeMessagesKit.ts, and write this wait as `backoffMs(0) + TIMER_SLACK_MS`.

### 109. Unexplained literal: useSideColumn

**Severity**: P3 (Low)
**Location**: `src/hooks/__tests__/useSideColumn.test.ts:83`
**Row**: L6

**Issue**: The inset table carries four numbers with domain meaning and no name or comment: 84 (the iPhone Duo's side column width), 44 (the minimum inset that counts as a column, MIN_COLUMN_INSET in useSideColumn.ts), 32 (a one-sided cutout below that minimum) and 62/62 (a notched phone in landscape, both sides non-zero). The test title is only 'insets %d/%d give %s', so nothing in the file says which row is the boundary and which are examples. The identical table is repeated at lines 124-130, and 84 is used bare in twelve more places (155-273).

**Fix**: Name the values beside the table (for example `const DUO_COLUMN = 84; const MIN_COLUMN = 44; const NARROW_CUTOUT = 32; const NOTCH_BOTH_SIDES = 62;`) or add a third column with each row's reason, and define the table once for both it.each blocks.

---

## Decision

**Recommendation**: Request Changes

---

## Reviewed Files

- src/api/__tests__/authStorage.test.ts
- src/api/__tests__/dailyQuestionApi.test.ts
- src/api/auth/__tests__/authServices.test.ts
- src/api/auth/__tests__/nativeGoogleSignIn.test.ts
- src/api/auth/__tests__/sessionService.test.ts
- src/components/DailyQuestion/__tests__/DailyQuestion.afterPick.test.tsx
- src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx
- src/components/DailyQuestion/__tests__/DailyQuestion.dayChanged.test.tsx
- src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx
- src/components/DailyQuestion/__tests__/DailyQuestion.streak.test.tsx
- src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx
- src/components/DailyQuestion/__tests__/Milestone.test.tsx
- src/components/DailyQuestion/__tests__/NudgeSheet.test.tsx
- src/components/DailyQuestion/__tests__/WriteQuestionSheet.test.tsx
- src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx
- src/components/InteractionHistory/__tests__/InteractionHistory.test.tsx
- src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx
- src/components/LoginScreen/__tests__/LoginScreen.signingIn.test.tsx
- src/components/MoodHistory/__tests__/MoodDetailModal.focus.test.tsx
- src/components/MoodHistory/__tests__/MoodHistoryCalendar.storeReload.test.tsx
- src/components/MoodTracker/__tests__/MoodHistoryTimeline.firstPaint.test.tsx
- src/components/MoodTracker/__tests__/MoodHistoryTimeline.identity.test.tsx
- src/components/MoodTracker/__tests__/MoodHistoryTimeline.test.tsx
- src/components/MoodTracker/__tests__/MoodTracker.draftPreservation.test.tsx
- src/components/MoodTracker/__tests__/MoodTracker.partnerLink.test.tsx
- src/components/MoodTracker/__tests__/MoodTracker.syncBadge.test.tsx
- src/components/MoodTracker/__tests__/MoodTracker.todayLabel.test.tsx
- src/components/MoodTracker/__tests__/moodArrayGuards.test.tsx
- src/components/Navigation/__tests__/AppNavigation.flame.test.tsx
- src/components/Navigation/__tests__/AppNavigation.test.tsx
- src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx
- src/components/Navigation/__tests__/NotificationsBell.pinned.test.tsx
- src/components/Navigation/__tests__/NotificationsBell.test.tsx
- src/components/PartnerMoodView/__tests__/MoodCard.moodArray.test.tsx
- src/components/PartnerMoodView/__tests__/PartnerMoodView.kit.test.tsx
- src/components/PartnerView/__tests__/PartnerConnect.requests.test.tsx
- src/components/PartnerView/__tests__/PartnerConnect.search.test.tsx
- src/components/PartnerView/__tests__/PartnerView.connectReload.test.tsx
- src/components/PartnerView/__tests__/PartnerView.listener.test.tsx
- src/components/PartnerView/__tests__/PartnerView.test.tsx
- src/components/PartnerView/__tests__/PastQuestionsCard.test.tsx
- src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx
- src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx
- src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx
- src/components/PhotoGallery/__tests__/PhotoGridItem.heldImage.test.tsx
- src/components/PhotoGallery/__tests__/PhotoGridItem.recovery.test.tsx
- src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx
- src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx
- src/components/PhotoUpload/__tests__/PhotoUpload.autoClose.test.tsx
- src/components/PhotoUpload/__tests__/PhotoUpload.offline.test.tsx
- src/components/PhotoUpload/__tests__/PhotoUpload.validation.test.tsx
- src/components/PokeKissInterface/__tests__/PokeKissInterface.test.tsx
- src/components/RelationshipTimers/__tests__/CountdownCardOpen.test.tsx
- src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx
- src/components/RelationshipTimers/__tests__/EventCountdown.test.tsx
- src/components/RelationshipTimers/__tests__/homeDateEntryPoints.test.tsx
- src/components/Settings/__tests__/NotificationsPage.test.tsx
- src/components/Settings/__tests__/PhotosPage.test.tsx
- src/components/Settings/__tests__/Settings.anniversaryPages.test.tsx
- src/components/Settings/__tests__/Settings.datePages.test.tsx
- src/components/Settings/__tests__/Settings.dates.test.tsx
- src/components/Settings/__tests__/Settings.eventPages.test.tsx
- src/components/Settings/__tests__/Settings.kit.test.tsx
- src/components/Settings/__tests__/Settings.mobileDataPhotos.test.tsx
- src/components/Settings/__tests__/Settings.newDatePages.test.tsx
- src/components/Settings/__tests__/Settings.notifications.test.tsx
- src/components/Settings/__tests__/Settings.partner.test.tsx
- src/components/Settings/__tests__/Settings.profile.test.tsx
- src/components/Settings/__tests__/SettingsStack.test.tsx
- src/components/Settings/__tests__/SwitchRow.test.tsx
- src/components/Settings/__tests__/settingsFields.test.ts
- src/components/love-notes/__tests__/FailedNoteRemoval.test.tsx
- src/components/love-notes/__tests__/FullScreenImageViewer.test.tsx
- src/components/love-notes/__tests__/ImagePreview.test.tsx
- src/components/love-notes/__tests__/LoveNoteMessage.heldImage.test.tsx
- src/components/love-notes/__tests__/LoveNoteMessage.test.tsx
- src/components/love-notes/__tests__/LoveNotes.realtimeStatus.test.tsx
- src/components/love-notes/__tests__/LoveNotes.replyBar.test.tsx
- src/components/love-notes/__tests__/LoveNotes.restore.test.tsx
- src/components/love-notes/__tests__/MessageInput.keptDraft.test.tsx
- src/components/love-notes/__tests__/MessageInput.test.tsx
- src/components/love-notes/__tests__/MessageList.entrance.test.tsx
- src/components/love-notes/__tests__/MessageList.offlineLoadMore.test.tsx
- src/components/love-notes/__tests__/MessageList.olderPages.test.tsx
- src/components/love-notes/__tests__/MessageList.openAtEnd.test.tsx
- src/components/love-notes/__tests__/MessageList.restore.test.tsx
- src/components/love-notes/__tests__/MessageList.standIn.test.tsx
- src/components/love-notes/__tests__/NoteRemoval.test.tsx
- src/components/love-notes/__tests__/NoteReply.test.tsx
- src/components/love-notes/__tests__/NoteReplyBox.keepPlace.test.tsx
- src/components/love-notes/__tests__/OwnDisplayName.test.tsx
- src/components/love-notes/__tests__/ThreadStandIn.test.tsx
- src/components/shared/__tests__/StreakRow.test.tsx
- src/components/shared/__tests__/UpdateConfirmDialog.test.tsx
- src/components/shared/__tests__/UpdateToast.test.tsx
- src/components/shared/__tests__/fieldFontSize.test.ts
- src/components/shared/__tests__/kitDialogs.test.tsx
- src/components/shared/__tests__/kitSurfaces.test.tsx
- src/components/shared/__tests__/photoDialogsA11y.test.tsx
- src/constants/__tests__/moodDisplay.test.ts
- src/hooks/__tests__/useBellListener.test.ts
- src/hooks/__tests__/useBellVisitReads.test.ts
- src/hooks/__tests__/useComposerClearance.test.ts
- src/hooks/__tests__/useDailyDayRereads.test.ts
- src/hooks/__tests__/useDailyPickListener.test.ts
- src/hooks/__tests__/useDatesChangedListener.test.ts
- src/hooks/__tests__/useKeyboardInset.test.ts
- src/hooks/__tests__/useLoveNotes.keepOlder.test.ts
- src/hooks/__tests__/useLoveNotes.partnerLink.test.ts
- src/hooks/__tests__/useLoveNotesReadMarker.test.ts
- src/hooks/__tests__/useNetworkStatus.test.ts
- src/hooks/__tests__/usePartnerLinkListener.test.ts
- src/hooks/__tests__/usePartnerMood.test.ts
- src/hooks/__tests__/usePartnerStreakListener.test.ts
- src/hooks/__tests__/useRealtimeMessages.closes.test.ts
- src/hooks/__tests__/useRealtimeMessages.messages.test.ts
- src/hooks/__tests__/useRealtimeMessages.rejoin.test.ts
- src/hooks/__tests__/useRealtimeMessages.retriedJoin.test.ts
- src/hooks/__tests__/useRealtimeMessages.retry.test.ts
- src/hooks/__tests__/useRealtimeMessages.test.ts
- src/hooks/__tests__/useSideColumn.test.ts
- src/services/__tests__/dateReminders.schedule.test.ts
- src/services/__tests__/dateReminders.test.ts
- src/services/__tests__/heldImages.test.ts
- src/services/__tests__/loveNoteImageService.test.ts
- src/services/__tests__/loveNotesReadService.test.ts
- src/services/__tests__/pushNotifications.delivered.test.ts
- src/services/__tests__/pushNotifications.presentation.test.ts
- src/services/__tests__/pushNotifications.remove.test.ts
- src/services/__tests__/pushNotifications.test.ts
- src/services/__tests__/signOutNotice.test.ts
- src/utils/__tests__/backgroundSync.test.ts
- src/utils/__tests__/dateUtils.test.ts
- src/utils/__tests__/haptics.test.ts
- src/utils/__tests__/moodGrouping.test.ts
- src/utils/__tests__/nativeShell.test.ts

## Review Context

- none
