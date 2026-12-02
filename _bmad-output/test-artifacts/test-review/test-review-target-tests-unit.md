---
workflowType: 'testarch-test-review'
runScope: 'target'
runKey: 'target-tests-unit'
workflowStatus: 'completed'
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03-quality-evaluation', 'step-03f-aggregate-scores', 'step-04-generate-report']
lastStep: 'step-04-generate-report'
lastSaved: '2026-12-02'
inputDocuments:
  - .claude/skills/bmod-tea/knowledge/test-quality.md
  - .claude/skills/bmod-tea/knowledge/data-factories.md
  - .claude/skills/bmod-tea/knowledge/test-levels-framework.md
  - .claude/skills/bmod-tea/knowledge/selective-testing.md
  - .claude/skills/bmod-tea/knowledge/test-healing-patterns.md
  - .claude/skills/bmod-tea/knowledge/timing-debugging.md
  - .claude/skills/bmod-tea/knowledge/maestro-flows.md
  - .claude/skills/bmod-tea/knowledge/mobile-test-strategy.md
  - .claude/skills/bmad-tea-test-review/steps-c/criteria-registry.md
  - _bmad/config.toml
  - package.json
---

# Test Quality Review: tests/unit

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
**Verdict Rule**: Critical = 0 and High > 0 => Request Changes (11 High).

**Context Basis**: none

**Context Waivers Applied**: 0

**Execution Mode**: subagent

### Key Strengths

✅ No disabled or focused test, no self-comparing assertion and no test without an assertion in any of the 189 files.

✅ No test's result depends on the order tests run in: every module-level fake, store, stubbed global and IndexedDB database a test writes is reset or torn down per test.

✅ Every file with three or more tests is grouped, nesting stays at three levels or fewer, and no promise-returning call is left unawaited before an assertion.

### Advisory Observations

ℹ️ `stores/dailyQuestionSlice.submit.test.ts:346` ("discards the re-read when the session changes while it is open") passes with every session check removed: the re-read has not issued its request when the session changes, and the wait on the loading flag is already true. Wait for `fetchDailyDay` to have been called before changing the session, then wait for the read to end before asserting.

ℹ️ `stores/coupleStreakSlice.test.ts:824` and `stores/dailyQuestionSlice.partner.test.ts:320` ("a change while signed out starts no read") cannot fail: a signed-out load settles with no read whatever the caller does, and the only assertion is that no read was called. The sibling tests at `:805` and `:303` add the loading flag, which is the signal that would catch a started read.

ℹ️ `stores/dailyQuestionSlice.submit.test.ts:318`, `:333` and `:354` assert `fetchDailyDay` was not called in the same turn as the rejection, but a re-read reaches that call only after an IndexedDB read. Assert `dailyDayLoading` is false, or wait for the started read to end first.

ℹ️ `services/swTakeOver.test.ts:75` asserts `skipWaiting` was not called after `beforeEach` has already cleared the mock, so a `self.skipWaiting()` added at the top of `src/sw.ts` is wiped before the check reads it.

ℹ️ `components/AdminPanel.accountData.test.tsx:333` asserts `onConfirm` was not called after one `act` turn, while the delete it guards awaits two IndexedDB reads first. Hold the promise the store action returns and await it before the absence check.

ℹ️ Bare `rejects.toThrow()` or `rejects.toThrow(Error)` accepts any error, so removing one guard lets the next guard (or a TypeError) keep the test green: `stores/dailyQuestionSlice.submit.test.ts:220,227`, `stores/dailyQuestionSlice.nudge.test.ts:296,303,310`, `stores/dailyQuestionSlice.writeQuestion.test.ts:160,167,174`. Assert the message each guard throws.

ℹ️ `stores/notificationsSlice.bell.reads.test.ts:504` builds its fake server's read cutoff from the live `Date.now()` and the app's live `performance.now()`, so real elapsed time decides the outcome. Pin both, as the same file does at `:117` and `:208-211`.

ℹ️ `helpers/events.test.ts:80` gives each child process 10 seconds while the test keeps Vitest's 5-second default, so a child that takes 5 to 10 seconds fails as a test timeout under load. Pass an explicit test timeout at least as long as the child's.

ℹ️ `services/moodService.test.ts:19` and `services/moodStaleSync.test.ts:62` swallow every failure of the per-test `moodService.clear()`, and `services/storageSchema.test.ts:75` resolves its database delete when it is blocked; each can let one test's rows reach the next with nothing reported. Drop the catch, and import `deleteDatabase` from `dbSchemaFixtures.ts`, which rejects on a blocked delete.

ℹ️ Helpers a shared module already exports are re-declared file by file: `deferred()` (at least nine local copies), `clearCopies()` (`stores/birthdaysWedding.test.ts:68`, `stores/coupleSettings.test.ts:88`, `stores/countdownMarks.test.ts:66`), `deleteDatabase` (`services/dbSchema.indexes.test.ts:23`), and the five `App.*.test.tsx` suites each carry a copy of the same harness. Two test names promise a check the body does not make: `stores/accountDataSlices.test.ts:654` (export) and `stores/interactionsSubscription.test.ts:447` (unlinked account).

### Summary

The verdict is Request Changes because eleven findings are High: three tests order their steps with a zero-millisecond timer before checking that nothing was written, two tests assert only inside a loop that can run zero times, five tests accept any error or any non-null value where the value is the behaviour under test, and one file has grown past 1000 lines. Nothing is Critical. The score is a sum of per-finding deductions over 189 files and 63,159 lines with no adjustment for size, and 40 Medium findings (repeated payloads and tests that assert several subjects) take it to the floor; compare the findings with an earlier review, not the two scores.

---

## Quality Criteria Assessment

| Criterion                            | Status          | Violations | Basis                                              | Notes                                                    |
| ------------------------------------ | --------------- | ---------- | -------------------------------------------------- | -------------------------------------------------------- |
| Test IDs                             | ✅ PASS         | 0          | Convention: testIds (1 of 8 sampled)               | No fragile lookup found                                  |
| Disabled or Focused Tests            | ✅ PASS         | 0          | Absolute                                           | None                                                     |
| Hard Waits (sleep, waitForTimeout)   | ❌ FAIL         | 3          | Absolute                                           | Zero-millisecond timers before absence checks            |
| Determinism (assertions always run)  | ❌ FAIL         | 2          | Absolute + Applicability                           | Assertions inside loops that can run zero times          |
| Isolation (cleanup, no shared state) | ✅ PASS         | 0          | Absolute                                           | Every shared fake reset per test                         |
| Fixture Patterns                     | ⚠️ WARN         | 21         | Applicability: the file constructs domain payloads | Payloads repeated inline or shared builders bypassed     |
| Data Factories                       | ⚠️ WARN         | 21         | Applicability: the file constructs domain payloads | Same 21 findings as Fixture Patterns                    |
| Explicit Assertions                  | ❌ FAIL         | 5          | Absolute + Applicability                           | Type-only or presence-only checks                        |
| Test Length (≤1000 lines)            | ❌ FAIL         | 1          | Absolute                                           | 1173 lines (largest file)                                |
| Test Duration (≤1.5 min)             | ➖ Not measured | -          | Not measured                                       | A static read cannot time a run                          |
| Flakiness Patterns                   | ❌ FAIL         | 5          | Absolute + Applicability                           | The Hard Waits and Determinism findings                  |

**Total Violations**: 0 Critical, 11 High, 40 Medium, 8 Low

**Convention Baseline**: 8 test files sampled outside the review set

---

## Quality Score Breakdown

```text
Starting Score:          100
Critical Violations:     -0 × 10 = -0
High Violations:         -11 × 5 = -55
Medium Violations:       -40 × 2 = -80
Low Violations:          -8 × 1 = -8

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

### 1. Hard wait orders the steps: moodSyncSubscription.identity.test.ts

**Severity**: P1 (High)
**Location**: `tests/unit/api/moodSyncSubscription.identity.test.ts:680`
**Row**: H1

**Issue**: A bare `setTimeout(resolve, 0)` pause orders the steps of 'stops holding once the newer refresh has settled, however slow the older one is': after `first.settle(null)` (line 679) the test waits one timer turn and then asserts the stale unlink wrote nothing (`daily_pick` called 3 times, line 682). Nothing ties the pause to the older refresh having acted on its answer (`refreshChannelIdentity` in src/api/moodSyncService.ts:602-603 resumes after `resolvePartnerLookupForDelivery()` and checks `refreshGen`). If that continuation ever takes more than one task turn (a retry, a backoff or one more async hop in the lookup path), line 681-682 run before the stale answer lands, so a regression where the superseded refresh writes `partnerId = null` and mutes the channel would still pass.

**Fix**: Wait on the lookup itself instead of a timer. In `overlappingRefreshes` (lines 647-660) arm `const firstAsked = nextLookupHandled('partner')` before the first `emitStatus(channel, 'SUBSCRIBED')` (line 651) and return it; then replace line 680 with `await firstAsked;`. `nextLookupHandled` (tests/unit/api/fakeMoodRealtime.ts:79-84) resolves on the same promise the service awaits, after the service has acted on the answer.

---

### 2. Hard wait orders the steps: moodSyncSubscription.identity.test.ts

**Severity**: P1 (High)
**Location**: `tests/unit/api/moodSyncSubscription.identity.test.ts:701`
**Row**: H1

**Issue**: A bare `setTimeout(resolve, 0)` pause orders the steps of 'restores the last settled partner, not the null the first refresh left, when the newer lookup is inconclusive': after `first.fail(new Error('network down'))` (line 700) the test waits one timer turn and then asserts the late failure changed nothing (`daily_pick` called 3 times, line 703). The pause is not tied to the older refresh having handled its rejected lookup, so if that continuation takes more than one task turn the assertion runs before the stale answer is acted on and a regression in the superseded refresh's handling would still pass.

**Fix**: Same fix as line 680: have `overlappingRefreshes` arm and return `nextLookupHandled('partner')` for the first re-join's lookup, and replace line 701 with `await firstAsked;` so the test resumes only after the service has acted on the failed lookup.

---

### 3. Hard wait orders the steps: notesSlice.reply.test.ts

**Severity**: P1 (High)
**Location**: `tests/unit/stores/notesSlice.reply.test.ts:697`
**Row**: H1

**Issue**: The test 'a read answered after sign-out writes nothing' releases the held `fetchDailyDayById` read and then waits on a bare 0 ms `setTimeout` before asserting that nothing was written (lines 699-701: the notes list is unchanged, no `replyDay`, no saved love-notes copy). The timer orders the steps; no signal says the released read's continuation in `resolveReplyDays` (src/stores/slices/notesSlice.ts:682-708) has finished. The three assertions are all absence checks, so a late write passes them: a write that needs more than one event-loop turn, such as the copy write `saveNotesCopy` makes through IndexedDB, can land after the assertions have already run and the test stays green.

**Fix**: Replace the timer with a signal that the continuation ended: keep the promise handed to `fetchDailyDayById.mockReturnValue(...)`, await it after `release(...)`, and wait for any copy write the slice started before reading the copy back, the way `notesSlice.queueStaleSession.test.ts` records `writeLocalCopy` promises in `copyWrites` and awaits `Promise.allSettled(copyWrites)`. Then run the absence assertions.

---

### 4. Assertion checks only the type or presence: eventsService.test.ts

**Severity**: P1 (High)
**Location**: `tests/unit/services/eventsService.test.ts:369`
**Row**: H10

**Issue**: The test's single assertion is a bare rejects.toThrow(), which constrains only that getEvent rejects, never which error it rejects with. The error is the value under test ('throws any other PostgREST error, as getEventsPage does'): getEvent has two throw branches (the mapped PostgREST error and the connection-failure wrapper) and either one, or any unrelated crash, passes. A permission error reported to the user as a connection failure would go unnoticed.

**Fix**: Assert the mapped message, as the getEvents test at line 780 does: await expect(eventsService.getEvent('a')).rejects.toThrow(/Permission denied - check Row Level Security policies/);

---

### 5. Assertion checks only the type or presence: photoImageCache.test.ts

**Severity**: P1 (High)
**Location**: `tests/unit/services/photoImageCache.test.ts:817`
**Row**: H10

**Issue**: 'holds what the fill caches' has one assertion form, heldImageUrl(...) not.toBeNull(), for each photo: presence only. The held URL's content is never constrained (the beforeEach at line 772 makes URL.createObjectURL return a random string), so a fill that holds the wrong blob under a path, for example every path holding the first photo's image, passes. No line records why presence is all there is to assert.

**Fix**: Make the createObjectURL mock record which Blob each URL was made from (a Map of url to blob), then assert that the blob behind heldImageUrl(A, photo.storage_path) is the one the download fake returned for that path (its text is `IMAGE ${path}`).

---

### 6. Assertion checks only the type or presence: pushPreferencesService.test.ts

**Severity**: P1 (High)
**Location**: `tests/unit/services/pushPreferencesService.test.ts:155`
**Row**: H10

**Issue**: 'throws on a failed read' asserts only rejects.toBeInstanceOf(AccountDataError): the class of the error, not its value. toAccountDataError gives a failed PostgREST read the code 'transport' and the mapped message; an AccountDataError with the wrong code (for example 'offline', which the UI words differently) or the wrong message passes unchanged.

**Fix**: Constrain the value, as profileService.test.ts line 119 does: .rejects.toMatchObject({ name: 'AccountDataError', code: 'transport', message: <the mapped message> }).

---

### 7. Assertion checks only the type or presence: pushPreferencesService.test.ts

**Severity**: P1 (High)
**Location**: `tests/unit/services/pushPreferencesService.test.ts:219`
**Row**: H10

**Issue**: 'throws when the write is refused' asserts only rejects.toBeInstanceOf(AccountDataError) for a 42501 refusal. Any AccountDataError passes, whatever its code or message, so a refused write reported as 'offline' or as 'invalid-response' ('Your push setting was not saved') is not told apart from the permission error the test seeds.

**Fix**: Assert the code and message: .rejects.toMatchObject({ code: 'transport', message: expect.stringMatching(/Permission denied/) }) (use the exact mapped text handleSupabaseError returns for 42501).

---

### 8. Assertion checks only the type or presence: offlineErrorHandler.test.ts

**Severity**: P1 (High)
**Location**: `tests/unit/utils/offlineErrorHandler.test.ts:35`
**Row**: H10

**Issue**: The test 'is an instance of Error' has one assertion, a bare `toBeInstanceOf(Error)` on the `OfflineError` it constructed. It constrains the class only and never constrains a value: `name`, `operation`, `isRetryable` and `message` are all unchecked here, and it does not even require an `OfflineError`. Any `Error` passes, so a constructor that returned a plain `Error`, or one that lost every field, keeps this test green. No value assertion stands beside it in the same test and no comment records why the class is all there is to assert.

**Fix**: Move the class check into 'creates an error with default message' (lines 15-23), where `toMatchObject` already pins `name`, `operation`, `isRetryable` and `message`, and assert `toBeInstanceOf(OfflineError)` as well as `toBeInstanceOf(Error)` there; then delete this test, or give it the same value assertions.

---

### 9. Assertion can be skipped: eventsService.test.ts

**Severity**: P1 (High)
**Location**: `tests/unit/services/eventsService.test.ts:316`
**Row**: H3

**Issue**: The only assertion of the parametrized test 'reads %s pages as %i per window' sits inside a loop over backend.queries, the list of queries the service itself issued, and nothing asserts that the list is non-empty (the sibling tests at lines 150 and 281 assert toHaveLength(2) first). If getEventsPage issued no query at all, for example a regression that treats pages = 0, a negative or a NaN page count as 'read nothing', the loop runs zero times and every case passes with no assertion executed.

**Fix**: Assert the count before the loop: expect(backend.queries).toHaveLength(2); then keep the per-query range assertion.

---

### 10. Assertion can be skipped: eventsService.test.ts

**Severity**: P1 (High)
**Location**: `tests/unit/services/eventsService.test.ts:323`
**Row**: H3

**Issue**: The only assertion of 'never asks one request for more rows than PostgREST returns' sits inside a loop over backend.queries, the queries the service itself issued, with no assertion that any query ran. A getEventsPage(undefined, 500) that issues no query leaves the loop empty and the test green, so the row cap it exists to protect is never checked.

**Fix**: Add expect(backend.queries).toHaveLength(2); before the loop, as the tests at lines 150 and 281 do.

---

### 11. Test file over 1000 lines: signOutClearsAccountState.test.ts

**Severity**: P1 (High)
**Location**: `tests/unit/stores/signOutClearsAccountState.test.ts:1`
**Row**: H5

**Issue**: File is 1173 lines (wc -l), over the 1000-line threshold. tests/unit/stores/signOutReleasesHeldImages.test.ts:6 still describes it as 'at the 1,000-line limit', so the split that header records has been outgrown. A file this long hides which sign-out guarantee a test covers and makes a missing case hard to see.

**Fix**: Split by subject: the on-disk deletes (seedDevice, expectOnlyOutgoingDataDeleted and the tests from line 931 to 1134, about 330 lines with their helpers) move to their own file, e.g. signOutDeletesAccountData.test.ts, sharing SECRETS and seedSignedInSession through a fixture module; the in-memory reset tests stay.

---

### 12. Domain payload repeated or shared builder bypassed: errorHandlers.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/api/errorHandlers.test.ts:92`
**Row**: M2

**Issue**: The file hand-builds the CHECK-violation PostgREST envelope in a local `checkViolation()` (code, message, details, hint written out at lines 93-98) although the repo already has a factory for exactly that shape: `checkViolation(overrides)` in tests/support/check-constraint-envelopes.ts:173, whose literals were measured against the running PostgREST and which the sibling tests/unit/api/checkConstraintMapping.test.ts imports. The local copy also re-declares `CHECK_VIOLATION_MESSAGE` (line 46), which that module exports (line 107). Two hand-kept copies can drift: if the measured envelope or the mapped sentence changes, this suite keeps passing against a wire shape and a message the shared source no longer describes.

**Fix**: Import `checkViolation` and `CHECK_VIOLATION_MESSAGE` from '../../support/check-constraint-envelopes' and build the fixture as `asPostgrestError(checkViolation({ details: 'Failing row contains (…).' }))`; delete the local `checkViolation`, `RAW_CHECK_MESSAGE` use inside it and the local `CHECK_VIOLATION_MESSAGE`. The shared default already carries code 23514, hint null and the same events_label_check message.

---

### 13. Domain payload repeated or shared builder bypassed: moodSyncService.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/api/moodSyncService.test.ts:60`
**Row**: M2

**Issue**: The file writes its own `pendingMood(overrides: Partial<MoodEntry> = {}): MoodEntry` factory, listing all eight MoodEntry fields by hand (lines 61-70), although a factory for that shape already exists in the repo: `makeMoodEntry(overrides: Partial<MoodEntry> = {}): MoodEntry` at tests/unit/stores/moodSliceFixture.ts:38, imported by seven other test files. A third hand-written copy sits in tests/unit/services/swMoodSync.test.ts:75. When MoodEntry gains or changes a required field, each copy must be edited separately, and a copy that is missed keeps feeding the sync an entry shape the app no longer produces.

**Fix**: Derive the local factory from the shared one: `import { makeMoodEntry } from '../stores/moodSliceFixture'` and `const pendingMood = (overrides: Partial<MoodEntry> = {}) => makeMoodEntry({ userId: USER_ID, note: 'original', date: '2026-01-26', timestamp: new Date(LOG_TIME), ...overrides })`. moodSliceFixture.ts imports the mood slice at module scope; if that import is unwanted in an api test, move `makeMoodEntry` into a module with no store import and have both files import it from there.

---

### 14. Domain payload repeated or shared builder bypassed: moodService.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/services/moodService.test.ts:410`
**Row**: M2

**Issue**: `seedSynced` retypes the synced server MoodEntry (`mood: 'grateful'`, `moods: ['grateful']`, `note: 'from the server'`, `synced: true`, a noon-UTC timestamp, a supabaseId) that the `serverEntry()` factory at line 204 of this same file already builds. `serverEntry` is declared inside the `mergeServerMoods` describe, so the `deleteSyncedForUser` describe cannot reach it and builds the shape again. A new required MoodEntry field must be added in both places, and the two can drift apart.

**Fix**: Move `serverEntry` up to the outer `describe('moodService')` scope and build the row with `serverEntry({ userId: owner, date, timestamp: new Date(`${date}T12:00:00.000Z`), supabaseId })`.

---

### 15. Domain payload repeated or shared builder bypassed: nativeUpdates.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/services/nativeUpdates.test.ts:63`
**Row**: M2

**Issue**: The updater's bundle descriptor `{ id, version: LATEST.version, status }` is typed out inline five times in this file (lines 63, 124, 136, 183, 206). A change to the bundle shape the updater plugin returns has to be made at all five, and a missed one leaves a test handing the service a shape the plugin no longer produces while still passing.

**Fix**: Add one builder beside LATEST, e.g. `const bundle = (id: string, status = 'success') => ({ id, version: LATEST.version, status });`, and use `bundle('dl-1')`, `bundle('dl-0')` and `bundle('dl-0', 'error')` at the five lines.

---

### 16. Domain payload repeated or shared builder bypassed: storageSchema.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/services/storageSchema.test.ts:228`
**Row**: M2

**Issue**: The service worker's `sw-auth` token row is typed inline (lines 228-234: `{ id: 'current', accessToken: 'a', refreshToken: 'r', expiresAt: 1, userId: 'owner-a' }`) although `swAuthRow(accessToken, userId)` in tests/unit/services/dbSchemaFixtures.ts:81 builds exactly that row, and this file already imports `ALL_STORES` from that module (line 24). A change to the stored token shape made in the fixture is missed here, and the v8 migration cases keep seeding the old shape.

**Fix**: Import `swAuthRow` from './dbSchemaFixtures' and write `await legacy.put('sw-auth', swAuthRow('a', 'owner-a'));`.

---

### 17. Domain payload repeated or shared builder bypassed: coupleStreakSlice.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/coupleStreakSlice.test.ts:85`
**Row**: M2

**Issue**: The partner store state ({ partner: { id, email, displayName, linkedSince, birthday }, partnerKnown: true }) is typed out by hand in the local withPartner helper (lines 83-93) and again inline at lines 762-772. tests/unit/stores/dailyQuestionFixture.ts already exports knownPartnerState(id), which returns this shape, and this file already imports coupleStreak from that module (line 57). Every hand-written copy has to be edited when the partner shape changes.

**Fix**: Import knownPartnerState from './dailyQuestionFixture'; make withPartner `(id) => useAppStore.setState(knownPartnerState(id))`, and at line 762 write `useAppStore.setState({ ...knownPartnerState(PARTNER_C), coupleStreak: okStreak({ held: 2 }) })`.

---

### 18. Domain payload repeated or shared builder bypassed: dailyHistorySlice.copy.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/dailyHistorySlice.copy.test.ts:63`
**Row**: M2

**Issue**: The partner object is typed out by hand in the local withPartner helper (lines 61-65) and again at line 227 for the saved partner copy. knownPartnerState(id) in tests/unit/stores/dailyQuestionFixture.ts builds the same { partner, partnerKnown: true } state, and this file already imports coupleStreak from that module (line 47).

**Fix**: Import knownPartnerState; make withPartner `(id) => useAppStore.setState(knownPartnerState(id))`, and at line 225 write `{ status: 'linked', partner: knownPartnerState(PARTNER_C).partner }`.

---

### 19. Domain payload repeated or shared builder bypassed: dailyHistorySlice.partner.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/dailyHistorySlice.partner.test.ts:57`
**Row**: M2

**Issue**: The local withPartner helper (lines 55-65) types out the partner store state that knownPartnerState(id) in tests/unit/stores/dailyQuestionFixture.ts already builds. The same helper is copied into dailyHistorySlice.copy.test.ts, coupleStreakSlice.test.ts, dailyQuestionSlice.celebration.test.ts and dailyQuestionSlice.partner.test.ts.

**Fix**: Import knownPartnerState from './dailyQuestionFixture' and make withPartner `(id) => useAppStore.setState(knownPartnerState(id))`.

---

### 20. Domain payload repeated or shared builder bypassed: dailyQuestionSlice.celebration.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/dailyQuestionSlice.celebration.test.ts:34`
**Row**: M2

**Issue**: The local withPartner helper (lines 32-36) types out the partner store state that knownPartnerState(id) in tests/unit/stores/dailyQuestionFixture.ts already builds; this file already imports coupleStreak from that module (line 25).

**Fix**: Import knownPartnerState and make withPartner `(id) => useAppStore.setState(knownPartnerState(id))`.

---

### 21. Domain payload repeated or shared builder bypassed: dailyQuestionSlice.celebration.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/dailyQuestionSlice.celebration.test.ts:75`
**Row**: M2

**Issue**: The daily-celebrated record ({ held, milestones }, with or without partner_id) is typed inline for six seeds (lines 75, 95, 109, 122, 146, 157), for the `owed` and `old` values (179, 205), and again in the expected values (61, 67-71, 81-85, 101-105, 114-118, 126, 131, 153, 189, 197-201). There is no builder, so a change to the record means editing each literal.

**Fix**: Add a small builder beside the tests, e.g. `const celebrated = (held: number, milestones = 0, partner?: string) => ({ held, milestones, ...(partner ? { partner_id: partner } : {}) })`, and use it for the seeds and the expected values.

---

### 22. Domain payload repeated or shared builder bypassed: dailyQuestionSlice.partner.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/dailyQuestionSlice.partner.test.ts:78`
**Row**: M2

**Issue**: The partner object is typed out three times in this file: in the first describe's withPartner (line 78), inline for the saved partner copy (line 130) and in a second, identical withPartner in the next describe (line 241). knownPartnerState(id) in ./dailyQuestionFixture, which this file already imports from (line 34), builds the same state.

**Fix**: Import knownPartnerState; declare one file-level `const withPartner = (id: string) => useAppStore.setState(knownPartnerState(id))` for both describes, and at line 128 write `{ status: 'linked', partner: knownPartnerState(PARTNER_C).partner }`.

---

### 23. Domain payload repeated or shared builder bypassed: dailyUnanswered.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/dailyUnanswered.test.ts:11`
**Row**: M2

**Issue**: PARTNER (lines 11-17) re-types the partner object, and stateOf() pairs it with partnerKnown: true by hand (lines 23-24). That pair is what knownPartnerState() in ./dailyQuestionFixture returns, the module this file already imports its snapshots from (line 8); the sibling dockDailyFlame.test.ts builds the same state with `...knownPartnerState()`.

**Fix**: In stateOf(), spread `...knownPartnerState()` in place of `partner: PARTNER, partnerKnown: true` and delete PARTNER.

---

### 24. Domain payload repeated or shared builder bypassed: eventsSlice.localCopy.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/eventsSlice.localCopy.test.ts:67`
**Row**: M2

**Issue**: The file declares its own event() (lines 67-80), eventInput() (83-85) and pagination() (89-95) builders, and its own createTestStore() (61-65) and deferred() (101-109), while tests/unit/stores/eventsSliceFixture.ts exports builders with the same names for the same shapes and this file already imports `saved` from it (line 48). The local event() differs from the shared one only in createdAt and an added createdAtRaw, the local eventInput() adds icon, and the local pagination() has no past cursor. A change to CoupleEvent, the form input or EventsPagination has to be made in both sets.

**Fix**: Import createTestStore, event, eventInput, pagination and deferred from './eventsSliceFixture'. Keep only what differs as overrides, e.g. a one-line wrapper `const event = (id, date, o = {}) => sharedEvent(id, date, { createdAt: new Date('2026-01-01T00:00:00.123Z'), createdAtRaw: '2026-01-01T00:00:00.123456+00:00', ...o })`, and spread the shared pagination(false) with `past: { cursor: null, hasMore: false }` where a test needs no cursor.

---

### 25. Domain payload repeated or shared builder bypassed: eventsSlice.paging.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/eventsSlice.paging.test.ts:117`
**Row**: M2

**Issue**: The events form input ({ label, eventDate }) is typed inline five times (lines 117, 171, 218, 228, 242). eventInput(label, eventDate) in ./eventsSliceFixture builds it, and this file already imports four other builders from that module (line 51) but not this one.

**Fix**: Add eventInput to the import on line 51 and call it: `addEvent(eventInput('deep', '1900-01-01'))`, `addEvent(eventInput(replaySaved.label, '1900-01-01'))`, and so on.

---

### 26. Domain payload repeated or shared builder bypassed: eventsSlice.paging.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/eventsSlice.paging.test.ts:123`
**Row**: M2

**Issue**: The service's page answer ({ events, pagination }) is built inline ten times in the tests and their local helpers (lines 79-87, 123, 144, 188, 204, 208, 229, 252, 298, 368) and twice more in the defaults (63-66, 265-268). There is no shared builder for it; eventsSlice.localCopy.test.ts keeps a local page(events) for the same shape.

**Fix**: Add `export const page = (events: CoupleEvent[] = [], hasMore = true) => ({ events, pagination: pagination(hasMore) })` to tests/unit/stores/eventsSliceFixture.ts and use it here: `pending.resolve(page([], false))`, `getEventsPage.mockResolvedValueOnce(page(serverRows))`.

---

### 27. Domain payload repeated or shared builder bypassed: eventsSlice.savedEmpty.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/eventsSlice.savedEmpty.test.ts:48`
**Row**: M2

**Issue**: The service's page answer ({ events, pagination: pagination(false) }) is built inline five times (lines 48, 182, 196, 211, 223), and its type is spelled out four more times for the deferred (173, 188, 204, 216). There is no builder for it.

**Fix**: Use a shared page(events, hasMore) builder from eventsSliceFixture.ts (see eventsSlice.paging.test.ts) and type the deferred as `deferred<ReturnType<typeof page>>()`.

---

### 28. Domain payload repeated or shared builder bypassed: loaderIdentityGuards.events.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/loaderIdentityGuards.events.test.ts:226`
**Row**: M2

**Issue**: The EventsPagination payload built here (todayISO '2026-09-12', the past cursor { event_date: '2026-08-01', created_at: '2026-01-01T00:00:00.123456+00:00', id: 'edge' }, hasMore true) is a field-for-field copy of the existing factory `pagination()` in tests/unit/stores/eventsSliceFixture.ts:45. The file bypasses that factory, so a change to the pagination shape has to be made in two places and this copy can drift from what the events slice tests use.

**Fix**: Import the factory under another name and build the object once for the describe: `import { pagination as eventsPagination } from './eventsSliceFixture';` then `const pagination = eventsPagination();`. One shared object is still what the tests need, because they compare it by identity with `toBe(pagination)`.

---

### 29. Domain payload repeated or shared builder bypassed: loaderIdentityGuards.events.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/loaderIdentityGuards.events.test.ts:485`
**Row**: M2

**Issue**: The add-event form input `{ label: 'x', eventDate: '2026-10-31' }` is built inline here, and again at lines 468-471 with a different label. A factory for this shape already exists: `eventInput(label = 'x', eventDate = '2026-10-31')` in tests/unit/stores/eventsSliceFixture.ts:41, whose defaults are exactly this literal. The file bypasses it.

**Fix**: Import `eventInput` from './eventsSliceFixture'; use `addEvent(eventInput())` here and `addEvent(eventInput('A-PRIVATE-EVENT-LABEL'))` at line 468.

---

### 30. Domain payload repeated or shared builder bypassed: loaderIdentityGuards.partner.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/loaderIdentityGuards.partner.test.ts:317`
**Row**: M2

**Issue**: A pending partner request is written inline as `{ id, toEmail }` four times in this file (lines 317, 345, 351, 367). The shape matches nothing the app produces: PartnerRequest (src/api/partnerService.ts:82) has `other_email`, not `toEmail`. A typed factory for the real row exists, `createPartnerRequestRow` in tests/support/factories/partner-requests.ts, and the file bypasses it, so a rename of a PartnerRequest field cannot fail these guard tests and they keep seeding a shape production never returns.

**Fix**: Build the stubs with the factory and carry the sentinel in a real field: `createPartnerRequestRow({ id: 'req-1', other_email: 'THIRD-PARTY-EMAIL' })` (plus `status: 'pending'` where the slice type needs it), in all four places.

---

### 31. Domain payload repeated or shared builder bypassed: notesSlice.reply.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/notesSlice.reply.test.ts:211`
**Row**: M2

**Issue**: The upload result `{ storagePath: `${A}/uploaded.jpg`, compressedSize: 3 }` is written inline four times (lines 211, 221, 377, 415), three of them inside an identical four-line 'hold the upload' mockImplementation (:219-222, :375-378, :413-416), and the same path is restated in two assertions (:238, :265). A change to what uploadCompressedBlob returns has to be repeated at each site.

**Fix**: Name it once in the describe (`const UPLOADED = { storagePath: `${A}/uploaded.jpg`, compressedSize: 3 };`) and add a `holdTheUpload()` helper that returns the deferred and installs the held mockImplementation, then assert against `UPLOADED.storagePath`.

---

### 32. Domain payload repeated or shared builder bypassed: partnerSlice.localCopy.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/partnerSlice.localCopy.test.ts:166`
**Row**: M2

**Issue**: The unlinked envelope `{ status: 'unlinked' }` is built inline 18 times in the file (lines 166, 172, 176, 241, 288, 305, 343, 369, 391, 411, 418, 432, 442, 470, 477, 490, 501, 548): 16 times as getPartner's answer or the saved partner copy and twice as the couple-settings value. The file names the other two envelopes (`linked()` at :48, `READ_FAILED` at :50) but not this one, so a change to the unlinked answer's shape means 18 edits and a missed one leaves a test mocking an answer the server no longer gives.

**Fix**: Declare `const UNLINKED = { status: 'unlinked' as const };` beside `linked` and `READ_FAILED` (lines 47-50) and use it at every site.

---

### 33. One test asserts several unrelated subjects: dailyQuestionSlice.nudge.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/dailyQuestionSlice.nudge.test.ts:103`
**Row**: M3

**Issue**: One parametrised test checks five separate things about one send: the request the store sent (lines 110-111), the shown day in the store (112), the saved daily-days copy in IndexedDB (113-114), the broadcast to the partner (115-116) and that no re-read started (117). Its title names three of them. A failure is reported under 'sends the shown day..., merges the answer..., and announces once' and does not say whether the request, the merge or the broadcast broke.

**Fix**: Split it by subject, as dailyQuestionSlice.submit.test.ts does for a pick (lines 58, 88, 124): 'sends the shown day from the %s' (request), 'merges the answer into the shown day and the copy' (store and copy), 'announces once and starts no re-read' (broadcast).

---

### 34. One test asserts several unrelated subjects: dailyQuestionSlice.pickQueue.retry.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/dailyQuestionSlice.pickQueue.retry.test.ts:219`
**Row**: M3

**Issue**: One test asserts against six subjects across two passes: the broadcast to the partner (lines 229, 238), the store's queued rows (230), the retry timer (231), the request count (236), the pick-queue rows in IndexedDB (237) and the shown day (239). The title itself lists four outcomes ('retries; the next pass removes, announces and shows'), so a failure does not say which one broke.

**Fix**: Keep one test for what the failed removal leaves behind (row kept, one retry timer, nothing announced) and one test per outcome of the next pass (row removed from the queue; announced once; shown day updated), sharing the arrange in a helper.

---

### 35. One test asserts several unrelated subjects: dailyQuestionSlice.pickQueue.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:290`
**Row**: M3

**Issue**: One test asserts against five subjects after one drain: the queued pick (its IndexedDB row, line 298, and the store's rows, 299), the streak re-read (300), the broadcast to the partner (301), the saved daily-days copy (302-304) and the shown day (305). The title lists four outcomes ('removes the row, announces the day, merges the copy and shows the reveal'), so a failure does not say which one broke.

**Fix**: Split by subject with a shared arrange: 'removes the confirmed row' (queue and store rows), 'announces the day', 'merges the answer into the copy and shows the reveal', 're-reads the streak once'. The file already has single-subject tests of this kind at lines 308 and 455.

---

### 36. One test asserts several unrelated subjects: dailyQuestionSlice.pickQueue.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:509`
**Row**: M3

**Issue**: One test asserts against four subjects: how many requests went out (line 517), the console log (518), the pick-queue rows in IndexedDB (519-522) and the store's queued rows (523). The title lists three outcomes ('keeps the row pending, logs, and stops the pass'), so a failure does not say which one broke.

**Fix**: Split into 'a transient failure keeps both rows pending' (queue and store rows), 'logs the failure' (console) and 'stops the pass before the next row' (one request).

---

### 37. One test asserts several unrelated subjects: dailyQuestionSlice.submit.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/dailyQuestionSlice.submit.test.ts:366`
**Row**: M3

**Issue**: One test walks two phases and asserts against three subjects in each: the pick-queue row in IndexedDB (lines 381, 393), the store's queued rows and shown day (382-385, 391-392) and the resent request (386-387), plus the sent signal (390). The title lists three outcomes ('queues the pick..., shows it waiting and sends it from the queue'), so a failure does not say which one broke.

**Fix**: Split into 'queues the pick with the instant and zone it was made in' (queue row), 'shows it waiting and leaves the shown day' (store) and 'sends it from the queue and shows the answer' (request, then store and queue), sharing the arrange in a helper.

---

### 38. One test asserts several unrelated subjects: interactionsSlice.localCopy.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/interactionsSlice.localCopy.test.ts:180`
**Row**: M3

**Issue**: One test asserts three separate subjects: the arguments the history service was called with (line 194), the store's list and badge (lines 187-188, 195-196) and the saved copy write (line 197). A failure reports only 'shows the copy first, then the server list replaces and is saved', not which of the three broke. The same file's 'refresher' block already splits exactly these three subjects into three tests.

**Fix**: Split it the way lines 433-447 do: one test for 'the copy shows before the server answers, then the server list replaces it' (store), one for 'the server list is saved as the copy' (copy), and move the call-argument check into its own test.

---

### 39. One test asserts several unrelated subjects: interactionsSlice.localCopy.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/interactionsSlice.localCopy.test.ts:278`
**Row**: M3

**Issue**: The test name lists three behaviours and the body asserts three subjects: the console.error message (lines 289-291), the store's list before and after the server answers (lines 293, 297) and the saved copy (line 298). A failure does not say whether the log line, the ignore, or the server read and save broke.

**Fix**: Split into 'ignores a malformed copy whole' (store stays empty), 'logs the malformed copy' (console message) and 'still reads the server and saves its answer' (store and copy after the answer), sharing the arrangement in a local helper.

---

### 40. One test asserts several unrelated subjects: interactionsSlice.localCopy.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/interactionsSlice.localCopy.test.ts:535`
**Row**: M3

**Issue**: One test asserts the call to the mark-as-viewed service (line 541), the store's row and unviewed badge (lines 542-543) and the saved copy (lines 544-547). Three subjects fail under one name, so a red run does not say whether the request, the state update or the copy rewrite regressed.

**Fix**: Keep 'shows viewed: true in state' and 'saves viewed: true in the copy' as two tests behind a shared helper that marks note 'a' viewed, and assert the service call in a third, as the 'refresher' block in this file does.

---

### 41. One test asserts several unrelated subjects: interactionsSubscription.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/interactionsSubscription.test.ts:683`
**Row**: M3

**Issue**: The test asserts three unrelated subjects: the arguments passed to the send service (line 690), the value the action returns to its caller (line 691) and the store's interaction list (line 692). Its name covers only the first, so a regression in what sendPoke returns or in the feed update fails a test called 'sends as the signed-in user and passes no recipient'.

**Fix**: Keep this test for the service arguments and add two small tests, 'returns the stored record to the caller' and 'adds the sent poke to the feed', using the same three-line arrangement.

---

### 42. One test asserts several unrelated subjects: navigationSlice.dockWalk.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/navigationSlice.dockWalk.test.ts:98`
**Row**: M3

**Issue**: The test asserts three subjects: the browser history (history.go calls, the URL and history.state, lines 107-108, 112-113, 119), the console warning (line 114) and the number of pending timers (line 115). The warning and the timer cleanup are not in the test's name, so losing either fails a test called 'lands the last pick in place ... then walks again on the next tap'.

**Fix**: Keep this test for the history outcome and add 'warns with the landed view when the timer lands the pick' and 'leaves no timer pending after it lands', each repeating the five-line arrangement or sharing it through a helper.

---

### 43. One test asserts several unrelated subjects: notesSlice.idempotency.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/notesSlice.idempotency.test.ts:574`
**Row**: M3

**Issue**: One 41-line test asserts the error thrown by removeFailedMessage (lines 603-605), the note's state in the store before, during and after (lines 596-599, 606, 612-613) and the rows the fake server holds (line 611). Two behaviours, 'the delete is refused while a retry is in flight' and 'the resend then lands once', share one name, so a failure does not localize.

**Fix**: Move the held-lookup arrangement (lines 578-595) into a helper that returns { store, tempId, answerLookup, retry }, then write 'refuses the delete while the retry is in flight' (throw and note kept) and 'the resend lands once after the refused delete' (server rows and store) as two tests.

---

### 44. One test asserts several unrelated subjects: notesSlice.localCopyWrites.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/notesSlice.localCopyWrites.test.ts:231`
**Row**: M3

**Issue**: The test asserts five subjects: the rejection type (lines 237-239), the thread and banner in the store (lines 242-243), the revoked preview URL (line 244), the deleted uploaded image (line 246) and the saved copy (line 247). The preview and the image cleanup are not in the test's name at all, so a regression in either fails a test called 'takes the note out, shows the reason and rejects'.

**Fix**: Put the refused send in a helper and split by subject: 'rejects with NoteRefusedError and shows the reason', 'takes the note out of the thread and leaves the copy unchanged', 'revokes the preview', and 'deletes the uploaded image nothing references'.

---

### 45. One test asserts several unrelated subjects: notesSlice.offlineQueue.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/notesSlice.offlineQueue.test.ts:267`
**Row**: M3

**Issue**: The test asserts three subjects after one failed drain: the server's rows and request count (lines 275, 277), the waiting notes in the store (lines 279-281) and the rows left in the IndexedDB queue (line 282); it then runs a second drain and asserts the server again (line 286). The 'reconnect:' block above (lines 145-204) gives each of these subjects its own test; this one puts them back under one name.

**Fix**: Follow the 'reconnect:' block: a helper that queues three notes and drains once with outcomes ['ok', 'network'], then 'sends only the notes before the failure', 'leaves the rest waiting in state', 'leaves the rest in the queue' and 'the next drain sends them'.

---

### 46. One test asserts several unrelated subjects: notesSlice.offlineQueue.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/notesSlice.offlineQueue.test.ts:411`
**Row**: M3

**Issue**: After one Retry the test asserts the server's rows and key (lines 416-417), the store's banner, order and flags (lines 418-420) and the emptied queue (line 421). The sibling 'server rejection:' tests each assert one subject; this one asserts three, so a failure does not say whether the resend, the state update or the queue cleanup broke.

**Fix**: Add a `retryRejectedFirst()` helper beside `rejectFirstOfThree()` and split into 'Retry resends under the same key' (server), 'Retry clears the failure in state' (store) and 'Retry leaves nothing in the queue' (queue).

---

### 47. One test asserts several unrelated subjects: notesSlice.offlineQueue.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/notesSlice.offlineQueue.test.ts:459`
**Row**: M3

**Issue**: The test asserts the fake server's rows under the retried key (lines 472-473), the emptied queue (line 474) and the confirmed note in the store (lines 475-478). Three subjects fail under one name, 'queues it again under the same key'.

**Fix**: Share the arrangement (lines 460-470) in a helper and assert the server row, the queue and the store note in three tests.

---

### 48. One test asserts several unrelated subjects: notesSlice.offlineQueue.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/notesSlice.offlineQueue.test.ts:493`
**Row**: M3

**Issue**: The test asserts the note's sending state in the store before and after the drain (lines 497, 501), the row on the fake server (line 500) and the emptied queue (line 502). The name covers the first only; a note that is sent but never leaves the queue fails a test called 'showing as sending rather than waiting'.

**Fix**: Keep this test for the store state ('shows as sending, then confirmed') and move the server row and the empty queue into 'online: the note is sent once' and 'online: the sent note leaves the queue'.

---

### 49. One test asserts several unrelated subjects: notesSlice.offlineQueue.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/notesSlice.offlineQueue.test.ts:543`
**Row**: M3

**Issue**: Nine assertions cover the rejection's message and type (lines 551, 553), the wording of the exported constant IMAGE_NOTE_NEEDS_CONNECTION (lines 555-557), the banner in the store (line 558), and that nothing was requested, shown, previewed, uploaded or queued (lines 559-563). The constant's wording has nothing to do with the action under test, and a failure in any of these reports only 'an image note is refused'.

**Fix**: Move the wording check into its own test ('the offline picture sentence reads ...'), keep 'rejects with NoteRefusedOfflineError and shows the banner' as one test, and put the five nothing-happened checks in 'shows, uploads and queues nothing'.

---

### 50. One test asserts several unrelated subjects: signOutClearsAccountState.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/signOutClearsAccountState.test.ts:623`
**Row**: M3

**Issue**: One test asserts five unrelated subjects after clearAuth: anniversaries in settings (:655), couple settings (:657), own profile and its failed flag (:659-660), push preferences and their failed flag (:662-663), and the date-reminder opt-outs (:665). The name mentions three of them, so a push-preferences or remindersOff regression fails under a title about anniversaries, shared dates and own profile.

**Fix**: Split into one test per subject, as the file already does for clearAuth elsewhere ('clears both mood arrays', 'clears the love-notes chat', 'clears photos and interactions'): anniversaries, couple settings, own profile, push preferences, remindersOff.

---

### 51. One test asserts several unrelated subjects: signOutClearsAccountState.test.ts

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/signOutClearsAccountState.test.ts:746`
**Row**: M3

**Issue**: One test asserts six unrelated subjects on the account-switch path: the blob URL revocation (:769), the identity (:772), notes (:773), moods (:774), photos (:775), partner (:776), plus the pending-removal list and a store-wide secret scan (:777-778). It is the only switch-path coverage of those slices, so a leak in any one of them fails under the same generic title and does not say which slice leaked.

**Fix**: Keep the revocation in its own test and assert each slice in its own test (or an it.each over ['notes', 'moods', 'photos', 'partner', 'notesPendingRemoval'] with the field name in the title), mirroring the per-subject clearAuth tests at :453-494.

---

### 52. Unexplained literal: App.pushRegistration.test.tsx

**Severity**: P3 (Low)
**Location**: `tests/unit/App.pushRegistration.test.tsx:274`
**Row**: L6

**Issue**: `61 * 60 * 1000` (61 minutes) is the test's boundary value and nothing in the file says why: it is one minute past the welcome splash's re-show interval, `WELCOME_DISPLAY_INTERVAL = 3600000` in src/App.tsx:98. The variable is named `stale`, but the 60-minute rule the number depends on has no name or comment here, so a reader cannot tell a requirement from an arbitrary offset, and a change to the interval breaks this test with no hint of the cause.

**Fix**: Name the interval beside the test and derive the stamp from it, as tests/unit/api/ephemeralBroadcast.test.ts:31 does for a module-private constant: `const WELCOME_DISPLAY_INTERVAL_MS = 60 * 60 * 1000; // src/App.tsx WELCOME_DISPLAY_INTERVAL (module-private)` then `const stale = String(NOW.getTime() - WELCOME_DISPLAY_INTERVAL_MS - 60_000);`.

---

### 53. Unexplained literal: moodService.test.ts

**Severity**: P3 (Low)
**Location**: `tests/unit/services/moodService.test.ts:150`
**Row**: L6

**Issue**: The second account's id is typed as a bare UUID with no name or comment, in a test named 'returns moods within date range'. The same value is named `partnerId` at line 483, inside another describe. Nothing at line 150 says the row belongs to another account and is there to prove the range read is scoped to the caller.

**Fix**: Declare the other account's id once beside `userId` at the top of `describe('moodService')` (the file also declares `otherUser` twice, at lines 202 and 406) and use that name here.

---

### 54. Unexplained literal: accountDataSlices.test.ts

**Severity**: P3 (Low)
**Location**: `tests/unit/stores/accountDataSlices.test.ts:684`
**Row**: L6

**Issue**: The regex `/^i:/` is the only place the `i:` prefix exists: no file under src/ contains it, and the comment at lines 674-675 says why a text-derived key is wrong but not that `i:` marks one. A reader cannot tell which key form the assertion rules out, and a text-derived key under any other prefix passes it.

**Fix**: Name the literal where it is used, e.g. `const TEXT_DERIVED_KEY = /^i:/; // the removed `i:<text hash>` import key`, or replace the check with one that does not depend on a prefix (for example: re-import the same file and assert the second run's keys differ from the first run's).

---

### 55. Unexplained literal: dailyQuestionSlice.nudge.test.ts

**Severity**: P3 (Low)
**Location**: `tests/unit/stores/dailyQuestionSlice.nudge.test.ts:157`
**Row**: L6

**Issue**: Five server error codes are listed with no name or comment. Each is a different refusal of send_daily_nudge (src/api/dailyQuestionApi.ts:94-100: DQ007 before the viewer's own pick, DQ008 the partner has picked, DQ009 the day has ended on the partner's clock, P0002 day not found, 22023 unknown source), and the reader cannot tell from the test why these five are the list or which requirement each one stands for.

**Fix**: Name the list and say what each code is, e.g. `const NUDGE_REFUSALS = [['DQ007', 'before the viewer picked'], ['DQ008', 'the partner has picked'], ...] as const` and print the reason in the test title.

---

### 56. Unexplained literal: dailyQuestionSlice.pickQueue.test.ts

**Severity**: P3 (Low)
**Location**: `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:427`
**Row**: L6

**Issue**: Four server error codes are listed with no name or comment. They are the refusals submit_daily_pick raises for good (src/api/dailyQuestionApi.ts:110-115: DQ001 date mismatch, DQ002 outside the window, P0002 day not found, 22023 invalid choice or time); the test does not say that, so a reader cannot tell why these four are the list.

**Fix**: Name the list and say what each code is, e.g. `const PICK_REFUSALS = [['DQ002', 'outside the window'], ['P0002', 'day not found'], ['DQ001', 'date mismatch'], ['22023', 'invalid choice or time']] as const`.

---

### 57. Unexplained literal: dailyQuestionSlice.pickQueue.test.ts

**Severity**: P3 (Low)
**Location**: `tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts:742`
**Row**: L6

**Issue**: 5_000 is the first step of the drain's retry backoff (PICK_RETRY_DELAYS_MS[0] in src/stores/slices/dailyDaySlice.ts:278), written here with no name or comment. Nothing in this file says the retry is due after 5 s; only the sibling dailyQuestionSlice.pickQueue.retry.test.ts states it in a test title.

**Fix**: Name it at the point of use: `const FIRST_RETRY_MS = 5_000; // the backoff's first step` and advance by FIRST_RETRY_MS.

---

### 58. Unexplained literal: interactionsCatchUp.test.ts

**Severity**: P3 (Low)
**Location**: `tests/unit/stores/interactionsCatchUp.test.ts:155`
**Row**: L6

**Issue**: The expected limit of the catch-up read is the bare number 100, with no name or comment. It is the slice's private HISTORY_LIMIT (src/stores/slices/interactionsSlice.ts:73); nothing here says so, so a reader cannot tell a requirement from an arbitrary argument, and a change to the limit fails this test with no hint why.

**Fix**: Name it beside the test, the way tests/unit/services/fakeEventsBackend.ts names its page size: `const HISTORY_LIMIT = 100; // interactionsSlice.ts HISTORY_LIMIT (module-private)`, then assert `toHaveBeenCalledWith(USER_A, HISTORY_LIMIT)`.

---

### 59. Unexplained literal: interactionsSlice.localCopy.test.ts

**Severity**: P3 (Low)
**Location**: `tests/unit/stores/interactionsSlice.localCopy.test.ts:186`
**Row**: L6

**Issue**: The test passes the bare number 100 as the history limit and asserts at line 194 that the service received 100. Nothing says that 100 is also the slice's default (HISTORY_LIMIT, interactionsSlice.ts:73), so the reader cannot see that the pass-through check would still pass if the slice ignored its argument.

**Fix**: Pass a named limit that differs from the default, as moodSlice.test.ts does with NON_DEFAULT_LIMIT (`const NON_DEFAULT_LIMIT = 25;` with a one-line comment), and assert `toHaveBeenCalledWith(USER_A, NON_DEFAULT_LIMIT)`.

---

## Decision

**Recommendation**: Request Changes

---

## Reviewed Files

- tests/unit/App.callbackNotice.test.tsx
- tests/unit/App.eventsSession.test.tsx
- tests/unit/App.localCopyRefresh.test.tsx
- tests/unit/App.pushRegistration.test.tsx
- tests/unit/App.signInWait.test.tsx
- tests/unit/a11y/uiBoundaryContrast.test.ts
- tests/unit/a11y/whiteOnColorContrast.test.ts
- tests/unit/api/broadcastSchemas.test.ts
- tests/unit/api/checkConstraintMapping.test.ts
- tests/unit/api/coupleStreakSchema.oldBuild.test.ts
- tests/unit/api/dailyQuestionSchemas.oldBuild.test.ts
- tests/unit/api/ephemeralBroadcast.test.ts
- tests/unit/api/errorHandlers.test.ts
- tests/unit/api/interactionService.test.ts
- tests/unit/api/listenToPartnerEvents.test.ts
- tests/unit/api/moodApi.test.ts
- tests/unit/api/moodSyncService.test.ts
- tests/unit/api/moodSyncSubscription.identity.test.ts
- tests/unit/api/moodSyncSubscription.reopen.test.ts
- tests/unit/api/moodSyncSubscription.test.ts
- tests/unit/api/offlineMessageHonesty.test.ts
- tests/unit/api/ownDisplayNameContract.test.ts
- tests/unit/api/partnerDisplayNameContract.test.ts
- tests/unit/api/partnerEvents.test.ts
- tests/unit/api/partnerLookupContract.test.ts
- tests/unit/api/partnerService.check.test.tsx
- tests/unit/api/partnerService.pendingRequests.test.ts
- tests/unit/api/partnerService.search.test.ts
- tests/unit/api/partnerService.sendRequest.test.ts
- tests/unit/api/partnerServiceDisplayName.test.ts
- tests/unit/api/realtimeLeaveContract.test.ts
- tests/unit/api/supabaseClientAuthFlow.test.ts
- tests/unit/components/AdminPanel.accountData.test.tsx
- tests/unit/components/CreateMessageForm.submitKey.test.tsx
- tests/unit/components/DailyMessage.favoriteError.test.tsx
- tests/unit/components/LoginScreen.callbackNotice.test.tsx
- tests/unit/components/eventsValidationMirrors.test.ts
- tests/unit/config/playwrightReporting.test.ts
- tests/unit/config/styleKitSweep.test.ts
- tests/unit/config/themeColor.test.ts
- tests/unit/helpers/calendar-week.test.ts
- tests/unit/helpers/cleanup.test.ts
- tests/unit/helpers/events.test.ts
- tests/unit/helpers/indexed-db.test.ts
- tests/unit/helpers/migration-replay.test.ts
- tests/unit/helpers/read-after-navigation.test.ts
- tests/unit/helpers/recurse.test.ts
- tests/unit/helpers/rls-security.test.ts
- tests/unit/helpers/row-audit.test.ts
- tests/unit/hooks/useMoodHistory.test.ts
- tests/unit/hooks/usePhotoImage.test.ts
- tests/unit/scripts/provision-claude-bot.test.ts
- tests/unit/scripts/provision-push-fixtures.test.ts
- tests/unit/services/accountDataApis.test.ts
- tests/unit/services/accountDataCreateRetry.test.ts
- tests/unit/services/accountDataError.test.ts
- tests/unit/services/accountDataQueue.test.ts
- tests/unit/services/bundledMessageKeys.test.ts
- tests/unit/services/coupleSettingsService.test.ts
- tests/unit/services/customMessageService.ownership.test.ts
- tests/unit/services/dailyCelebrated.test.ts
- tests/unit/services/dailyDaysCopy.test.ts
- tests/unit/services/dailyNudges.test.ts
- tests/unit/services/dailyStreakCopy.test.ts
- tests/unit/services/dailyWriteDeclined.test.ts
- tests/unit/services/dbSchema.blockedUpgrade.test.ts
- tests/unit/services/dbSchema.indexes.test.ts
- tests/unit/services/dbSchema.test.ts
- tests/unit/services/dbSchema.upgradesToV14.test.ts
- tests/unit/services/dbSchema.upgradesToV16.test.ts
- tests/unit/services/dbSchema.upgradesToV9.test.ts
- tests/unit/services/dbSchema.v15MessageData.test.ts
- tests/unit/services/eventsService.test.ts
- tests/unit/services/eventsService.writes.test.ts
- tests/unit/services/imageCache.test.ts
- tests/unit/services/localCopy.test.ts
- tests/unit/services/moodNormalization.test.ts
- tests/unit/services/moodService.test.ts
- tests/unit/services/moodStaleSync.test.ts
- tests/unit/services/nativeUpdates.test.ts
- tests/unit/services/noteQueue.test.ts
- tests/unit/services/noteReply.test.ts
- tests/unit/services/notificationHistoryService.test.ts
- tests/unit/services/photoDownloadPreference.test.ts
- tests/unit/services/photoImageCache.test.ts
- tests/unit/services/photoService.idempotency.test.ts
- tests/unit/services/photoService.listAllPhotos.test.ts
- tests/unit/services/pickQueue.test.ts
- tests/unit/services/profileService.test.ts
- tests/unit/services/pushPreferencesService.test.ts
- tests/unit/services/storageSchema.test.ts
- tests/unit/services/swDbScoping.test.ts
- tests/unit/services/swMoodSync.test.ts
- tests/unit/services/swNavigation.test.ts
- tests/unit/services/swTakeOver.test.ts
- tests/unit/services/webUpdates.test.ts
- tests/unit/stores/accountDataSlices.anniversaries.test.ts
- tests/unit/stores/accountDataSlices.test.ts
- tests/unit/stores/birthdaysWedding.test.ts
- tests/unit/stores/countdownMarks.test.ts
- tests/unit/stores/coupleSettings.test.ts
- tests/unit/stores/coupleStreakSlice.test.ts
- tests/unit/stores/dailyHistorySlice.connection.test.ts
- tests/unit/stores/dailyHistorySlice.copy.test.ts
- tests/unit/stores/dailyHistorySlice.partner.test.ts
- tests/unit/stores/dailyHistorySlice.test.ts
- tests/unit/stores/dailyQuestionSlice.celebration.test.ts
- tests/unit/stores/dailyQuestionSlice.nudge.test.ts
- tests/unit/stores/dailyQuestionSlice.overlap.test.ts
- tests/unit/stores/dailyQuestionSlice.partner.test.ts
- tests/unit/stores/dailyQuestionSlice.pickQueue.retry.test.ts
- tests/unit/stores/dailyQuestionSlice.pickQueue.test.ts
- tests/unit/stores/dailyQuestionSlice.refresh.test.ts
- tests/unit/stores/dailyQuestionSlice.submit.test.ts
- tests/unit/stores/dailyQuestionSlice.test.ts
- tests/unit/stores/dailyQuestionSlice.writeQuestion.test.ts
- tests/unit/stores/dailyUnanswered.test.ts
- tests/unit/stores/dateRemindersAtLaunch.test.ts
- tests/unit/stores/dateRemindersAtLaunch.triggers.test.ts
- tests/unit/stores/dockDailyFlame.test.ts
- tests/unit/stores/eventsSlice.localCopy.test.ts
- tests/unit/stores/eventsSlice.paging.test.ts
- tests/unit/stores/eventsSlice.savedEmpty.test.ts
- tests/unit/stores/eventsSlice.test.ts
- tests/unit/stores/eventsSlice.writes.test.ts
- tests/unit/stores/firstScreenReady.test.ts
- tests/unit/stores/interactionsCatchUp.test.ts
- tests/unit/stores/interactionsSlice.localCopy.test.ts
- tests/unit/stores/interactionsSubscription.test.ts
- tests/unit/stores/loaderIdentityGuards.customMessages.test.ts
- tests/unit/stores/loaderIdentityGuards.events.test.ts
- tests/unit/stores/loaderIdentityGuards.messages.test.ts
- tests/unit/stores/loaderIdentityGuards.moods.test.ts
- tests/unit/stores/loaderIdentityGuards.notes.test.ts
- tests/unit/stores/loaderIdentityGuards.partner.test.ts
- tests/unit/stores/loaderIdentityGuards.photos.test.ts
- tests/unit/stores/moodSlice.historyBackfill.test.ts
- tests/unit/stores/moodSlice.partnerMoodsCopy.test.ts
- tests/unit/stores/moodSlice.sync.test.ts
- tests/unit/stores/moodSlice.test.ts
- tests/unit/stores/navigationSlice.dockWalk.test.ts
- tests/unit/stores/navigationSlice.partnerPage.test.ts
- tests/unit/stores/navigationSlice.settingsStack.test.ts
- tests/unit/stores/notesSlice.addNoteDedupe.test.ts
- tests/unit/stores/notesSlice.heldImages.test.ts
- tests/unit/stores/notesSlice.idempotency.test.ts
- tests/unit/stores/notesSlice.localCopy.test.ts
- tests/unit/stores/notesSlice.localCopyWrites.test.ts
- tests/unit/stores/notesSlice.offlineQueue.test.ts
- tests/unit/stores/notesSlice.olderPageReplies.test.ts
- tests/unit/stores/notesSlice.queueMultiTab.test.ts
- tests/unit/stores/notesSlice.queueRateLimit.test.ts
- tests/unit/stores/notesSlice.queueRetry.test.ts
- tests/unit/stores/notesSlice.queueStaleSession.test.ts
- tests/unit/stores/notesSlice.removal.test.ts
- tests/unit/stores/notesSlice.reply.test.ts
- tests/unit/stores/notesSlice.sessionGuard.test.ts
- tests/unit/stores/notesSlice.threadPlace.test.ts
- tests/unit/stores/notificationsSlice.bell.reads.test.ts
- tests/unit/stores/notificationsSlice.bell.test.ts
- tests/unit/stores/notificationsSlice.pendingReadsTabs.test.ts
- tests/unit/stores/partnerSlice.acceptAnnounce.test.ts
- tests/unit/stores/partnerSlice.localCopy.test.ts
- tests/unit/stores/persistedAnniversaries.test.ts
- tests/unit/stores/persistedBlobContract.test.ts
- tests/unit/stores/persistedEvents.test.ts
- tests/unit/stores/persistedMoods.test.ts
- tests/unit/stores/persistedSettingsThemeKeys.test.ts
- tests/unit/stores/photosSlice.heldImages.test.ts
- tests/unit/stores/photosSlice.localCopy.test.ts
- tests/unit/stores/pushPreferences.test.ts
- tests/unit/stores/pushPreferencesCopy.test.ts
- tests/unit/stores/savedDailyDayAndStreak.test.ts
- tests/unit/stores/savedDailyHistory.test.ts
- tests/unit/stores/settingsSlice.initializeApp.test.ts
- tests/unit/stores/signOutCancelsDateReminders.test.ts
- tests/unit/stores/signOutClearsAccountState.test.ts
- tests/unit/stores/signOutReleasesHeldImages.test.ts
- tests/unit/stores/signOutStopsDevicePushes.test.ts
- tests/unit/stores/trailingRead.test.ts
- tests/unit/stores/updateCurrentMessageStaleCache.test.ts
- tests/unit/supabase/no-committed-bot-secret.test.ts
- tests/unit/utils/basePath.test.ts
- tests/unit/utils/dateFormat.test.ts
- tests/unit/utils/interactionValidation.test.ts
- tests/unit/utils/messageRotation.test.ts
- tests/unit/utils/messageValidation.test.ts
- tests/unit/utils/moodGrouping.test.ts
- tests/unit/utils/offlineErrorHandler.test.ts

## Review Context

none
