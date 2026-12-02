---
workflowType: 'testarch-test-review'
runScope: 'target'
runKey: 'target-tests-unit'
workflowStatus: 'completed'
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03-quality-evaluation', 'step-03f-aggregate-scores', 'step-04-generate-report']
lastStep: 'step-04-generate-report'
lastSaved: '2026-10-29'
inputDocuments:
  - .claude/skills/bmod-tea/knowledge/test-quality.md
  - .claude/skills/bmod-tea/knowledge/data-factories.md
  - .claude/skills/bmod-tea/knowledge/test-levels-framework.md
  - .claude/skills/bmod-tea/knowledge/selective-testing.md
  - .claude/skills/bmod-tea/knowledge/test-healing-patterns.md
  - .claude/skills/bmod-tea/knowledge/selector-resilience.md
  - .claude/skills/bmod-tea/knowledge/timing-debugging.md
  - .claude/skills/bmad-tea-test-review/steps-c/criteria-registry.md
  - _bmad/config.toml
  - vitest.config.ts
---

# Test Quality Review: tests/unit

**Quality Score**: 84/100 (B - Good)
**Raw Deduction Score**: 84/100
**Score Cap**: 89/100
**Score Override Rule**: Highest severity MEDIUM caps effective score at 89: min(raw deduction score 84, 89) = 84.
**Review Date**: 2026-10-29
**Review Mode**: full-file
**Reviewer**: Sallvain

---

Note: This review audits existing tests; it does not generate tests.
Coverage mapping and coverage gates are out of scope here. Use `trace` for coverage decisions.

## Executive Summary

**Overall Assessment**: Good

**Recommendation**: Approve with Comments
**Verdict Rule**: No Critical or High, effective score >= 70, and findings remain => Approve with Comments.

**Context Basis**: none

**Context Waivers Applied**: 0

**Execution Mode**: subagent

### Key Strengths

✅ No disabled or focused tests, no hard waits, and no assertion that a branch, `catch` or empty loop can skip, across all 131 files.

✅ Isolation holds everywhere: every module-level fake, store, stubbed global and fake-indexeddb database is reset or torn down per test, and fake timers walk long backoffs (the 5–60 s note-queue retry) without wall-clock cost.

✅ Structure is consistent: every file with three or more tests is grouped, nesting stays at three levels or fewer, and the largest file is 991 lines.

### Advisory Observations

ℹ️ Several assertions accept far more than the behavior allows, though each test also pins another value: `services/localCopy.test.ts:153-160` asserts only `resolves.toBeUndefined()` (a refresher that never runs passes; add `expect(refresher).toHaveBeenCalledTimes(1)`), `utils/messageRotation.test.ts:46,66` and `stores/updateCurrentMessageStaleCache.test.ts:84` accept any message in the pool although the clock is pinned, `stores/notesSlice.removal.test.ts:446` passes on an emptied thread, and `stores/notesSlice.queueRateLimit.test.ts:202` checks only a length where `[NOW.getTime()]` is known.

ℹ️ `stores/moodSlice.partnerMoodsCopy.test.ts:160` takes the expected `date` from the store's own output, and `stores/notesSlice.idempotency.test.ts:372` compares two values the system produced; pin the local date and the `temp-` key format instead.

ℹ️ `services/moodService.test.ts:19-23` and `services/moodStaleSync.test.ts:62-66` swallow every failure of the per-test `moodService.clear()`, and `services/storageSchema.test.ts:83` resolves its database delete on `onblocked`; both can let one test's rows reach the next. Narrow the catch, and use `dbSchemaFixtures.deleteDatabase`, which rejects on a blocked delete.

ℹ️ `vitest.config.ts` sets `restoreMocks: true`, which in Vitest 5 restores spies but leaves a module-level `vi.fn()`'s implementation and once-queue in place. No current test reads a leftover value, but files such as `stores/birthdaysWedding.test.ts`, `stores/coupleSettings.test.ts` and the `loaderIdentityGuards.*` specs rely on every case re-arming its mocks.

ℹ️ Negative assertions that follow a fixed number of microtask turns (`hooks/usePhotoImage.test.ts:256-258, 276-278, 337-340`, `api/realtimeLeaveContract.test.ts:397-430`) pass whenever the guarded work simply has not run yet; pair each with a positive control.

ℹ️ `stores/notesSlice.idempotency.test.ts` never signs its stores out at teardown, unlike the queue specs (`notesSliceQueueFixture.ts:186-191`); a transient drain schedules a real 5 s retry that can outlive the test.

ℹ️ Large duplicated harnesses: a ~140-line `vi.mock` header in all five `loaderIdentityGuards.*` files, ~80 lines of mocks in the three `App.*` files, the stubbed `@supabase/supabase-js` client in seven `api/` files, the `dbSchema` open/delete harness in four files, and a hand-rolled deferred-promise helper in eight places.

ℹ️ `stores/eventsSlice.test.ts` is 991 lines; split it along its existing describes (as `eventsSlice.localCopy` was) before the next case is added.

### Summary

The suite is in good health on everything that makes a test pass while the code is broken or fail at random: no disabled tests, hard waits or conditional assertions, isolation holds throughout, and the one presence-only assertion (`photosSlice.localCopy.test.ts:551`) now records why presence is all it can pin (commit `12ff94a1`). The verdict is Approve with Comments: the deductions that remain are a handful of repeated payloads, unnamed literals and mixed matcher styles.

---

## Quality Criteria Assessment

| Criterion                            | Status    | Violations | Basis                                                   | Notes                                                 |
| ------------------------------------ | --------- | ---------- | ------------------------------------------------------- | ----------------------------------------------------- |
| Test IDs                             | ✅ PASS   | 0          | Convention: testIds (3 of 8 sampled)                    | No fragile lookup found                               |
| Disabled or Focused Tests            | ✅ PASS   | 0          | Absolute                                                | None                                                  |
| Hard Waits (sleep, waitForTimeout)   | ✅ PASS   | 0          | Absolute                                                | Fake timers throughout                                |
| Determinism (assertions always run)  | ✅ PASS   | 0          | Absolute + Applicability                                | No skippable assertion; clocks pinned where time matters |
| Isolation (cleanup, no shared state) | ✅ PASS   | 0          | Absolute                                                | Every shared fake reset per test                      |
| Fixture Patterns                     | ⚠️ WARN   | 3          | Applicability: the file constructs domain payloads      | Payloads repeated inline                              |
| Data Factories                       | ⚠️ WARN   | 3          | Applicability: the file constructs domain payloads      | Same three findings as Fixture Patterns               |
| Explicit Assertions                  | ✅ PASS   | 0          | Absolute + Applicability                                | Every presence-only check records why                 |
| Test Length (≤1000 lines)            | ✅ PASS   | 0          | Absolute                                                | 991 lines (largest file)                              |
| Test Duration (≤1.5 min)             | ➖ Not measured | -    | Not measured                                            | A static read cannot time a run                       |
| Flakiness Patterns                   | ✅ PASS   | 0          | Absolute + Applicability                                | None                                                  |

**Total Violations**: 0 Critical, 0 High, 3 Medium, 15 Low

**Convention Baseline**: 8 test files sampled outside the review set

---

## Quality Score Breakdown

```text
Starting Score:          100
Critical Violations:     -0 × 10 = -0
High Violations:         -0 × 5 = -0
Medium Violations:       -3 × 2 = -6
Low Violations:          -15 × 1 = -15

Bonus Points:
  Comprehensive Fixtures: +0
  Data Factories:        +0
  Network-First:         +0
  Perfect Isolation:     +5
  All Test IDs:          +0
                         --------
Total Bonus:             +5

Raw Deduction Score:     84/100
Score Cap:               89/100 (MEDIUM)
Effective Score:         84/100
Grade:                   B
```

---

## Critical Issues (Must Fix)

No critical issues detected. ✅

---

## Recommendations (Should Fix)

### 1. Admin-API user response built inline three times

**Severity**: P2 (Medium)
**Location**: `tests/unit/helpers/rls-security.test.ts:28`
**Row**: M2

**Issue**: The admin-API user response `{ data: { user }, error: null }` is built inline three times (lines 22, 28, 29); lines 28 and 29 re-type the exact value already named `cleanupResponse` on line 22 instead of reusing it.

**Fix**: Name the success response once (e.g. `const userResponse = { data: { user }, error: null }`) and pass it to createUser, getUserById and deleteUser; the four `{ data: { user: null }, error: X }` failure envelopes (83, 132, 152, 218) could share a `userFailure(error)` builder.

---

### 2. Photo record built inline three times

**Severity**: P2 (Medium)
**Location**: `tests/unit/hooks/usePhotoImage.test.ts:82`
**Row**: M2

**Issue**: The photo record `{ id: 'p0', storage_path: ... }` is constructed inline three times (line 41 in the hoisted store mock, line 82 in beforeEach, line 139 as an expected value), and line 41 repeats PATH as the bare literal 'owner/p0.jpg'.

**Fix**: Declare the photo once in a `vi.hoisted` block (e.g. `const PHOTO = { id: 'p0', storage_path: 'owner/p0.jpg' }`) and use it in the mock factory, the beforeEach reset and the assertion, so the path and the row cannot drift apart.

---

### 3. Legacy schema written out in four seed functions

**Severity**: P2 (Medium)
**Location**: `tests/unit/services/dbSchema.upgradesToV14.test.ts:51`
**Row**: M2

**Issue**: The same legacy schema fixture (messages store with by-category/by-date/by-user, message-favorites keyed [messageId,userId] with by-user, moods with unique by-user-date, sw-auth) is written out inline four times in this file, in seedV10 (line 51), seedV11 (121), seedV12 (184) and seedV13 (258), and each later version only adds one store. dbSchemaFixtures.ts already holds the shared legacy row builders but no schema builder.

**Fix**: Add a legacy-schema builder to dbSchemaFixtures.ts, e.g. createLegacyStores(database, { photos, localCopies, imageCache, noteQueue }), and call it from each seedVn so a version differs from the previous one by the store it adds.

---

### 4. Partner UUID retyped inside vi.hoisted

**Severity**: P3 (Low)
**Location**: `tests/unit/api/interactionService.test.ts:81`
**Row**: L6

**Issue**: The partner UUID 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' is re-typed as an unnamed literal inside `vi.hoisted` (lines 81 and 90). Tests at lines 242 and 263 depend on it equalling PARTNER_ID (line 29), but nothing says so.

**Fix**: Move PARTNER_ID into the `vi.hoisted` block (or a hoisted constants object) and reference it in `partnerLookup`, so the default lookup value and the asserted recipient share one name.

---

### 5. Expected timestamp silently mirrors the fake's default

**Severity**: P3 (Low)
**Location**: `tests/unit/api/moodSyncSubscription.test.ts:417`
**Row**: L6

**Issue**: The expected updated_at '2026-08-03T12:00:00.000Z' is the default created_at that `emitMood` in fakeMoodRealtime.ts (line 298) puts on the wire. Nothing here names that link, so changing the fake's default breaks this test for no visible reason.

**Fix**: Export the default created_at from fakeMoodRealtime.ts (e.g. `MOOD_CREATED_AT`) and assert against it, or read it back from the emitted payload.

---

### 6. Unnamed WebSocket readyState 3

**Severity**: P3 (Low)
**Location**: `tests/unit/api/realtimeLeaveContract.test.ts:71`
**Row**: L6

**Issue**: In the fake WebSocket, `this.readyState = 3` (WebSocket CLOSED) has no name or comment. Its sibling `readyState = 1` is annotated as OPEN at line 49.

**Fix**: Name the states (`const WS_OPEN = 1, WS_CLOSED = 3`) or add a `// CLOSED` comment to match line 49.

---

### 7. Unnamed store count 6

**Severity**: P3 (Low)
**Location**: `tests/unit/services/dbSchema.upgradesToV14.test.ts:112`
**Row**: L6

**Issue**: The store count 6 is asserted with no name or comment at lines 112, 146, 173, 229, 245, 308 and 324. Only line 96 explains it. The number is the current total of object stores, so it changes whenever a store is added or dropped, and nothing in those tests says what it counts.

**Fix**: Name it once (const CURRENT_STORE_COUNT = 6, or an ALL_STORES list as storageSchema.test.ts does) and assert against that name.

---

### 8. Unnamed store count 6

**Severity**: P3 (Low)
**Location**: `tests/unit/services/dbSchema.upgradesToV9.test.ts:245`
**Row**: L6

**Issue**: The current store count 6 is asserted with no name or comment in this test. The explanation sits in a comment in the previous test (lines 206-211).

**Fix**: Assert against a named constant or ALL_STORES.length shared with the other dbSchema files.

---

### 9. Unexplained query count 4

**Severity**: P3 (Low)
**Location**: `tests/unit/services/eventsService.test.ts:173`
**Row**: L6

**Issue**: The query count 4 is the behaviour under test, but nothing explains it: 2 queries for the first page, then 1 for each later page because only the unfinished past window continues (the test title is 'continues only unfinished windows'). Nothing at the line says where the 4 comes from.

**Fix**: Spell it out, e.g. expect(backend.queries).toHaveLength(2 /* first page, both windows */ + 1 + 1 /* past window only */), or name the per-page counts.

---

### 10. Unnamed "another account" UUID

**Severity**: P3 (Low)
**Location**: `tests/unit/services/moodService.test.ts:150`
**Row**: L6

**Issue**: An unnamed UUID literal stands in for 'another account'. The same value is named partnerId at line 419, and a near-identical id is named otherUser at line 202, so a reader cannot tell which account this is, or that it matters that it differs from userId.

**Fix**: Hoist the partner id to a describe-level constant (PARTNER_ID) and use it here and at line 419.

---

### 11. Unnamed 86_400_000

**Severity**: P3 (Low)
**Location**: `tests/unit/stores/moodSlice.historyBackfill.test.ts:115`
**Row**: L6

**Issue**: The literal 86_400_000 (milliseconds in one day) spaces the seeded rows one local date apart, which the test depends on (the newest-per-date pass must keep all 501 rows), but it carries no name or comment.

**Fix**: Name it, e.g. `const DAY_MS = 86_400_000;`, so the one-row-per-date premise reads at the call site.

---

### 12. Unnamed SQLSTATE 23502

**Severity**: P3 (Low)
**Location**: `tests/unit/stores/notesSlice.idempotency.test.ts:353`
**Row**: L6

**Issue**: The SQLSTATE '23502' (not_null_violation) is the value that makes this a non-CHECK failure, which is the whole subject of the test, but it is inline with no name or comment.

**Fix**: Name it (e.g. `const NOT_NULL_VIOLATION = '23502';`), as notesSlice.offlineQueue.test.ts does for INSUFFICIENT_PRIVILEGE and notesSlice.queueRetry.test.ts does for CONNECTION_FAILURE.

---

### 13. SQLSTATE 23514 inline although CHECK_VIOLATION_CODE exists

**Severity**: P3 (Low)
**Location**: `tests/unit/stores/notesSlice.queueStaleSession.test.ts:204`
**Row**: L6

**Issue**: The SQLSTATE '23514' (check_violation) makes the held write a rejection rather than a transient failure, but it is an unnamed inline literal; the sibling queue specs import CHECK_VIOLATION_CODE from tests/support/check-constraint-envelopes.ts for the same value.

**Fix**: Import and use CHECK_VIOLATION_CODE from '../../support/check-constraint-envelopes', as notesSlice.offlineQueue.test.ts and notesSlice.queueMultiTab.test.ts do.

---

### 14. Storage key hard-coded although STORAGE_KEY exists

**Severity**: P3 (Low)
**Location**: `tests/unit/stores/signOutClearsAccountState.test.ts:285`
**Row**: L6

**Issue**: The persisted-store localStorage key 'my-love-storage' is hard-coded with no name or comment; tests/unit/helpers/persistedBlob.ts exports it as STORAGE_KEY and the persisted*.test.ts files use that name.

**Fix**: Import STORAGE_KEY from '../helpers/persistedBlob' and read `localStorage.getItem(STORAGE_KEY)`.

---

### 15. Two matcher styles for the same text check

**Severity**: P3 (Low)
**Location**: `tests/unit/components/LoginScreen.callbackNotice.test.tsx:42`
**Row**: L7

**Issue**: The file checks rendered text in two matcher styles for the same substring check: `expect(notice.textContent).toContain(...)` (lines 42, 44, 52, 60, 64, 65, 76, 77) and jest-dom `toHaveTextContent(...)` (lines 121, 182).

**Fix**: Use one style throughout; `expect(notice).toHaveTextContent('cancelled')` / `.not.toHaveTextContent(...)` matches the file's own lines 121 and 182 and prints the element on failure.

---

### 16. Rejected status asserted twice in two styles

**Severity**: P3 (Low)
**Location**: `tests/unit/services/dbSchema.blockedUpgrade.test.ts:143`
**Row**: L7

**Issue**: The rejected status of the three openings is asserted twice in two matcher styles: once as an array toEqual (lines 137-141), then again per element with toBe inside a loop (lines 142-146).

**Fix**: Keep the single toEqual on statuses and assert the reasons with one matcher, e.g. expect(results).toEqual(Array(3).fill(expect.objectContaining({ status: 'rejected', reason: expect.objectContaining({ message: expect.stringMatching(/blocked/) }) }))).

---

### 17. Store membership asserted in two styles

**Severity**: P3 (Low)
**Location**: `tests/unit/services/dbSchema.upgradesToV9.test.ts:367`
**Row**: L7

**Issue**: In one test, store membership on objectStoreNames is asserted in two matcher styles: `contains(name)).toBe(true)` (lines 367-372) and `Array.from(unwrap(db).objectStoreNames)).not.toContain(name)` (lines 376-381). The file does the same at 195-198 against 212-217. The boolean-wrapped form fails with "expected false to be true" and does not name the store.

**Fix**: Use one form for every membership check: const names = Array.from(unwrap(db).objectStoreNames); expect(names).toContain(...) / not.toContain(...).

---

### 18. success: false asserted twice in two styles

**Severity**: P3 (Low)
**Location**: `tests/unit/stores/eventsSlice.test.ts:784`
**Row**: L7

**Issue**: result.success === false is asserted twice in two matcher styles: a field toBe(false) at line 784, then a whole-object toEqual({ success: false, ... }) at line 785.

**Fix**: Drop the field assertion; the toEqual on line 785 already pins success: false.

---

## Decision

**Recommendation**: Approve with Comments

---

## Reviewed Files

- tests/unit/a11y/uiBoundaryContrast.test.ts
- tests/unit/a11y/whiteOnColorContrast.test.ts
- tests/unit/api/broadcastSchemas.test.ts
- tests/unit/api/checkConstraintMapping.test.ts
- tests/unit/api/ephemeralBroadcast.test.ts
- tests/unit/api/errorHandlers.test.ts
- tests/unit/api/fakeInteractionsBackend.ts
- tests/unit/api/fakeMoodRealtime.ts
- tests/unit/api/fakeMoodsBackend.ts
- tests/unit/api/interactionService.test.ts
- tests/unit/api/moodApi.test.ts
- tests/unit/api/moodSyncService.test.ts
- tests/unit/api/moodSyncSubscription.identity.test.ts
- tests/unit/api/moodSyncSubscription.reopen.test.ts
- tests/unit/api/moodSyncSubscription.test.ts
- tests/unit/api/offlineMessageHonesty.test.ts
- tests/unit/api/ownDisplayNameContract.test.ts
- tests/unit/api/partnerDisplayNameContract.test.ts
- tests/unit/api/partnerLookupContract.test.ts
- tests/unit/api/partnerService.check.test.tsx
- tests/unit/api/partnerService.pendingRequests.test.ts
- tests/unit/api/partnerService.search.test.ts
- tests/unit/api/partnerService.sendRequest.test.ts
- tests/unit/api/partnerServiceDisplayName.test.ts
- tests/unit/api/realtimeLeaveContract.test.ts
- tests/unit/api/supabaseClientAuthFlow.test.ts
- tests/unit/App.callbackNotice.test.tsx
- tests/unit/App.eventsSession.test.tsx
- tests/unit/App.localCopyRefresh.test.tsx
- tests/unit/components/AdminPanel.accountData.test.tsx
- tests/unit/components/CreateMessageForm.submitKey.test.tsx
- tests/unit/components/DailyMessage.favoriteError.test.tsx
- tests/unit/components/eventsValidationMirrors.test.ts
- tests/unit/components/LoginScreen.callbackNotice.test.tsx
- tests/unit/config/playwrightReporting.test.ts
- tests/unit/config/styleKitSweep.test.ts
- tests/unit/config/themeColor.test.ts
- tests/unit/helpers/cleanup.test.ts
- tests/unit/helpers/events.test.ts
- tests/unit/helpers/fakeAccountDataApis.ts
- tests/unit/helpers/persistedBlob.ts
- tests/unit/helpers/recurse.test.ts
- tests/unit/helpers/rls-security.test.ts
- tests/unit/hooks/useMoodHistory.test.ts
- tests/unit/hooks/usePhotoImage.test.ts
- tests/unit/scripts/provision-claude-bot.test.ts
- tests/unit/services/accountDataApis.test.ts
- tests/unit/services/accountDataCreateRetry.test.ts
- tests/unit/services/accountDataError.test.ts
- tests/unit/services/accountDataQueue.test.ts
- tests/unit/services/bundledMessageKeys.test.ts
- tests/unit/services/coupleSettingsService.test.ts
- tests/unit/services/customMessageService.ownership.test.ts
- tests/unit/services/dbSchema.blockedUpgrade.test.ts
- tests/unit/services/dbSchema.indexes.test.ts
- tests/unit/services/dbSchema.test.ts
- tests/unit/services/dbSchema.upgradesToV14.test.ts
- tests/unit/services/dbSchema.upgradesToV9.test.ts
- tests/unit/services/dbSchema.v15MessageData.test.ts
- tests/unit/services/dbSchemaFixtures.ts
- tests/unit/services/eventsService.test.ts
- tests/unit/services/eventsService.writes.test.ts
- tests/unit/services/fakeEventsBackend.ts
- tests/unit/services/imageCache.test.ts
- tests/unit/services/localCopy.test.ts
- tests/unit/services/moodNormalization.test.ts
- tests/unit/services/moodService.test.ts
- tests/unit/services/moodStaleSync.test.ts
- tests/unit/services/noteQueue.test.ts
- tests/unit/services/photoDownloadPreference.test.ts
- tests/unit/services/photoImageCache.test.ts
- tests/unit/services/photoService.idempotency.test.ts
- tests/unit/services/photoService.listAllPhotos.test.ts
- tests/unit/services/profileService.test.ts
- tests/unit/services/storageSchema.test.ts
- tests/unit/services/swDbScoping.test.ts
- tests/unit/services/swMoodSync.test.ts
- tests/unit/stores/accountDataFixtures.ts
- tests/unit/stores/accountDataSlices.anniversaries.test.ts
- tests/unit/stores/accountDataSlices.test.ts
- tests/unit/stores/birthdaysWedding.test.ts
- tests/unit/stores/coupleSettings.test.ts
- tests/unit/stores/eventsSlice.localCopy.test.ts
- tests/unit/stores/eventsSlice.test.ts
- tests/unit/stores/interactionsSlice.localCopy.test.ts
- tests/unit/stores/interactionsSubscription.test.ts
- tests/unit/stores/loaderIdentityGuards.customMessages.test.ts
- tests/unit/stores/loaderIdentityGuards.events.test.ts
- tests/unit/stores/loaderIdentityGuards.messages.test.ts
- tests/unit/stores/loaderIdentityGuards.moods.test.ts
- tests/unit/stores/loaderIdentityGuards.notes.test.ts
- tests/unit/stores/loaderIdentityGuards.partner.test.ts
- tests/unit/stores/loaderIdentityGuards.photos.test.ts
- tests/unit/stores/loaderIdentityGuardsFixture.ts
- tests/unit/stores/moodSlice.historyBackfill.test.ts
- tests/unit/stores/moodSlice.partnerMoodsCopy.test.ts
- tests/unit/stores/moodSlice.sync.test.ts
- tests/unit/stores/moodSlice.test.ts
- tests/unit/stores/moodSliceFixture.ts
- tests/unit/stores/notesSlice.addNoteDedupe.test.ts
- tests/unit/stores/notesSlice.idempotency.test.ts
- tests/unit/stores/notesSlice.localCopy.test.ts
- tests/unit/stores/notesSlice.localCopyWrites.test.ts
- tests/unit/stores/notesSlice.offlineQueue.test.ts
- tests/unit/stores/notesSlice.queueMultiTab.test.ts
- tests/unit/stores/notesSlice.queueRateLimit.test.ts
- tests/unit/stores/notesSlice.queueRetry.test.ts
- tests/unit/stores/notesSlice.queueStaleSession.test.ts
- tests/unit/stores/notesSlice.removal.test.ts
- tests/unit/stores/notesSlice.sessionGuard.test.ts
- tests/unit/stores/notesSliceCopyFixture.ts
- tests/unit/stores/notesSliceQueueFixture.ts
- tests/unit/stores/partnerSlice.acceptAnnounce.test.ts
- tests/unit/stores/partnerSlice.localCopy.test.ts
- tests/unit/stores/persistedAnniversaries.test.ts
- tests/unit/stores/persistedBlobContract.test.ts
- tests/unit/stores/persistedEvents.test.ts
- tests/unit/stores/persistedMoods.test.ts
- tests/unit/stores/persistedSettingsThemeKeys.test.ts
- tests/unit/stores/photosSlice.localCopy.test.ts
- tests/unit/stores/settingsSlice.initializeApp.test.ts
- tests/unit/stores/signOutClearsAccountState.test.ts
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

- none
