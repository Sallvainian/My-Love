---
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03-quality-evaluation', 'step-03f-aggregate-scores', 'step-04-generate-report']
lastStep: 'step-04-generate-report'
lastSaved: '2026-10-01'
workflowType: 'testarch-test-review'
runScope: 'target'
runKey: 'target-tests-unit'
workflowStatus: 'completed'
inputDocuments:
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/test-levels-framework.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/selective-testing.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/test-healing-patterns.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/selector-resilience.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md
  - .claude/skills/bmad-testarch-test-review/steps-c/criteria-registry.md
  - _bmad/tea/config.yaml
  - package.json
  - vitest.config.ts
---

# Test Quality Review: tests/unit/

**Quality Score**: 36/100 (F - Needs Improvement)
**Raw Deduction Score**: 36/100
**Score Cap**: 79/100
**Score Override Rule**: Highest severity HIGH caps effective score at 79: min(raw deduction score 36, 79) = 36.
**Review Date**: 2026-10-01
**Review Scope**: directory
**Reviewer**: Sallvain (TEA Agent)

---

Note: This review audits existing tests; it does not generate tests.
Coverage mapping and coverage gates are out of scope here. Use `trace` for coverage decisions.

## Executive Summary

**Overall Assessment**: Needs Improvement

**Recommendation**: Request Changes
**Verdict Rule**: Critical = 0 and High > 0 => Request Changes (3 High).

**Context Basis**: none

**Context Waivers Applied**: 0

**Execution Mode**: subagent

### Key Strengths

✅ No test in the 119 files is skipped, focused, tautological, assertion-free, unreachable, conditional, or shape-only (C1-C4, C6, H3, H10 all pass over 1,589 test bodies).
✅ Isolation is clean: every piece of shared state a test writes (module mocks, Zustand store, fake-indexeddb, localStorage, stubbed globals, fake timers) is reset before another test can read it, and no test asserts a mock against itself.
✅ No unawaited promises: a type-aware `no-floating-promises` pass over all 119 files found none, and no file exceeds 1000 lines (largest: `stores/eventsSlice.test.ts`, 974).
✅ Every finding from the 2026-09-25 review, including its 3 Critical placeholder tests, was fixed in c2933427; `utils/dateFormat.test.ts` and `utils/moodGrouping.test.ts` now assert real values under a pinned timezone.

### Key Weaknesses

❌ [H1] `api/realtimeLeaveContract.test.ts:297` orders a negative assertion with a zero-delay `setTimeout` instead of a condition.
❌ [H1] `stores/interactionsSubscription.test.ts:74` uses a zero-delay `setTimeout` helper (`flushMacrotask`) to order three tests' post-rejoin assertions.
❌ [H2] `utils/messageRotation.test.ts:135` builds the history-day boundary input from the live clock in four tests, while its sibling tests pin the clock.
❌ [M2] Ten hand-built domain payloads, six of which bypass factories that already exist in `tests/support/factories/`.
❌ [M3] Seven tests assert three or more unrelated outcomes, so a failure does not say which one broke.

### Advisory Observations

ℹ️ The seven `stores/loaderIdentityGuards.*.test.ts` files repeat an identical ~150-line block of `vi.fn` declarations and `vi.mock` factories; the four `notesSlice.queue*`/`offlineQueue` files do the same. A shared mock module would remove most of it. No registry row covers this.
ℹ️ `services/dbSchema.indexes.test.ts` and `services/storageSchema.test.ts` each re-declare `deleteDatabase()`, which `services/dbSchemaFixtures.ts` already exports. `storageSchema`'s copy resolves on `blocked` where the shared one rejects, so a leaked connection fails one suite and passes the other silently.
ℹ️ `ephemeralBroadcast.test.ts` has a 40 ms disconnect window measured against wall time; `scripts/provision-claude-bot.test.ts` binds a loopback HTTP stub and `helpers/events.test.ts:83` spawns a child Node process with a 10 s timeout. All are bounded but host-dependent. No registry row covers them.
ℹ️ Suites that rely on `vi.clearAllMocks()` alone are order-safe today only because each test configures every mock it reaches. Setting `unstubGlobals: true` and `unstubEnvs: true` in `vitest.config.ts`, or `vi.resetAllMocks()` as the `eventsSlice` and `*.localCopy` suites do, would remove the hand-written undo.
ℹ️ `services/dbSchema.indexes.test.ts:14` calls `vi.stubGlobal('import', ...)` at module scope; it has no effect, because Vite compiles `import.meta.env` and there is no global named `import`.
ℹ️ `api/partnerService.check.test.tsx:115,124,133` wrap `getByText(...)` in `.toBeDefined()`; `getBy*` already throws when absent, so the matcher adds nothing.
ℹ️ Section banners mislabel their blocks: `// getEvents` above `describe('getEventsPage')` in `services/eventsService.test.ts`, and `// loadEvents` above `describe('loadMoreEvents')` in `stores/eventsSlice.test.ts`.
ℹ️ `stores/eventsSlice.test.ts` is 26 lines under the 1000-line threshold; its next test belongs in a sibling file.

### Summary

The suite is in good shape on the properties that make a test trustworthy: nothing is disabled, every test asserts something that can fail on a wrong value, shared state is reset, and promises are awaited. The 40 findings sit in 31 of 119 files; 88 files have none. Per file, the average ledger score is 98/100.

The directory score is 36 because the ledger sums every deduction across all 119 files: 3 HIGH (-15), 17 MEDIUM (-34) and 20 LOW (-20), with +5 for perfect isolation. The verdict is computed, not chosen. Three HIGH findings mean Request Changes. Two are zero-delay macrotask yields that put a negative or post-rejoin assertion one event-loop turn after the trigger. The third is a history-window test fed from the live clock. Each is a small, local fix. The MEDIUM and LOW findings are mostly hand-built rows where a factory already exists, multi-outcome tests, and bare literals that repeat a value the file already names.

---

## Quality Criteria Assessment

| Criterion                            | Status        | Violations | Basis | Notes |
| ------------------------------------ | ------------- | ---------- | ----- | ----- |
| BDD Format (Given-When-Then)         | ⚠️ WARN       | 5          | Convention: bddNaming (8 of 8 sampled) | L5: five names state the mechanism (`returns early`, `keeps one timer at a time`, an ORDER BY clause) rather than the behavior |
| Test IDs                             | ⚠️ WARN       | 3          | Convention: testIds (4 of 8 sampled) | L3: two App tests and AdminPanel find elements by stub text with no test id or role |
| Priority Markers (P0/P1/P2/P3)       | NOT SCORED    | 0          | Convention: priorityMarkers (8 of 8 sampled) | Gate is open, but no worker step owns row L2, so nothing evaluated it. 7 `[P#]` markers in 4 of 119 files. See Context and Integration |
| Disabled or Focused Tests            | ✅ PASS       | 0          | Absolute | No `.skip`, `.todo`, `.only`, `xit`, `fit`, `skipIf` or runtime skip |
| Hard Waits (sleep, waitForTimeout)   | ❌ FAIL       | 2          | Absolute | H1: zero-delay `setTimeout` yields order assertions in two files |
| Determinism (no conditionals)        | ❌ FAIL       | 1          | Absolute + Applicability: the file builds a time-bounded value | H2 ×1; H3 and C6 pass. Every `if` in a test body selects setup, never the expected value |
| Isolation (cleanup, no shared state) | ✅ PASS       | 0          | Absolute | H4 and C5 pass in all 119 files |
| Fixture Patterns                     | ⚠️ WARN       | 10         | Applicability: the file constructs domain payloads | M2 ×10 (shared with Data Factories); M5 passes: no `fireEvent` anywhere, and `userEvent` is installed |
| Data Factories                       | ⚠️ WARN       | 10         | Applicability: the file constructs domain payloads | M2: hand-built rows bypass `createPartnerRequestRow`, `createInteractionRecord`, `createPhotoInsert`, `createAuthBootstrapSession` |
| Network-First Pattern                | ✅ PASS       | 0          | Applicability: the file navigates and then reads data-dependent content | Open only for the 3 `App.*` render tests, where hoisted `vi.mock` stubs precede the navigation; closed for the other 116 |
| Playwright Utils Adoption            | ✅ PASS (n/a) | 0          | Convention: playwrightUtils (7 of 8 sampled) | Precondition met (flag on, package installed), but M9 and L9 gate on Playwright specs and every reviewed file runs on Vitest |
| Pact.js Utils Adoption               | ✅ PASS (n/a) | 0          | Applicability: the reviewed file is a JS/TS Pact artifact | Row does not exist this run: the package is not installed. No Pact artifacts in the repo |
| Explicit Assertions                  | ✅ PASS       | 0          | Absolute | C3, C4, H10, M6 pass. Four tests assert through helpers (`expectQueueDeliveredOnceInOrder`, `expectOnlyOutgoingDataDeleted`) |
| Test Length (≤1000 lines)            | ✅ PASS       | 974        | Absolute | Largest file `stores/eventsSlice.test.ts`; 0 files over 1000 |
| Test Duration (≤1.5 min)             | ✅ PASS       | not measured | Absolute | No execution data; H1 and M1 are the proxies. No hard wait above 0 ms |
| Flakiness Patterns                   | ❌ FAIL       | 3          | Absolute + Applicability | H1 ×2, H2 ×1; H3, H4, M1, M6 pass |

Other rows that fired (no published criterion of their own): M3 Multi-concern test ×7 (MEDIUM), L6 Magic value ×9, L1 Fragile selector ×2, L7 Inconsistent assertion style ×1 (LOW). M4 Ungrouped suite and M7 Excessive nesting pass.

**Total Violations**: 0 Critical, 3 High, 17 Medium, 20 Low

**Convention Baseline**: 8 test files sampled outside the review set

Corpus: 158 test-named tracked files outside `tests/unit/` (`tests/e2e-archive/` excluded as frozen and matched by no runner). The closest 40 by directory distance were kept, and 8 were read at even spacing. All 8 are Playwright specs from `tests/api` and `tests/e2e`. The ranking rule puts them closer to `tests/unit/` than the colocated Vitest tests under `src/`, so the baseline describes the Playwright house style and is applied here to a Vitest suite. Measured: priorityMarkers 8/8 established (`[P#]` in the name), testIds 4/8 established (`getByTestId`), bddNaming 8/8 established, networkFirst 3/8 emerging, playwrightUtils 7/8 established, dataFactories 3/8 emerging, fixtures 8/8 established (`merged-fixtures`), assertionStyle 8/8 established (`expect`).

playwright-utils is installed and `tea_use_playwright_utils` is true; 7 of 8 sampled files outside the review set use it. Its rows (M9, L9) do not apply to Vitest files. `tea_use_pactjs_utils` is true but `@seontechnologies/pactjs-utils` is not installed. Run the `framework` workflow if Pact contract tests are wanted.

---

## Quality Score Breakdown

```text
Starting Score:          100
Critical Violations:     -0 × 10 = -0
High Violations:         -3 × 5 = -15
Medium Violations:       -17 × 2 = -34
Low Violations:          -20 × 1 = -20

Bonus Points:
  Excellent BDD:         +0
  Comprehensive Fixtures: +0
  Data Factories:        +0
  Network-First:         +0
  Perfect Isolation:     +5
  All Test IDs:          +0
                         --------
Total Bonus:             +5

Raw Deduction Score:     36/100
Score Cap:               79/100 (HIGH)
Effective Score:         36/100
Grade:                   F
```

Bonus rationale: Perfect Isolation holds in every file (0 isolation violations). Excellent BDD, Comprehensive Fixtures, Data Factories and All Test IDs each have at least one violation (L5, M2, M2, L1/L3). Network-First is not awarded because 116 of 119 files contain no network interception to credit.

Dimension scores (informational; the ledger above is the score): Determinism 70 (C), Isolation 100 (A), Maintainability 0 (F, its own penalty formula floored at 0 over 37 findings), Performance 100 (A).

---

## Critical Issues (Must Fix)

No critical issues detected. ✅

---

## Recommendations (Should Fix)

### 1. Zero-delay macrotask yields order a negative assertion

**Severity**: P1 (High)
**Location**: `tests/unit/api/realtimeLeaveContract.test.ts:297`
**Row**: H1
**Criterion**: Hard Waits
**Knowledge Base**: [timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md)

**Issue Description**:
After delivering the `'error'` frame, the test yields one macrotask and then asserts that nothing changed. The comment says the yield is there to "wait out whatever the frame set off". A zero-delay timer only waits out microtasks. If phoenix or realtime-js scheduled the effect on a timer with any delay above zero, it would land after the assertions, and this negative assertion would still pass.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
answer(leaveFrame as Frame, 'error');
// A macrotask, not a count of microtask hops: a negative assertion has to
// wait out whatever the frame set off, however many awaits deep.
await new Promise((resolve) => setTimeout(resolve, 0));

await expect(leave).resolves.toBe('ok');
expect(channel.state).toBe('closed');
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended)
vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
answer(leaveFrame as Frame, 'error');
// Prove "nothing happened" past the SDK's longest timer, not one event-loop turn.
await vi.advanceTimersByTimeAsync(SDK_LONGEST_TIMER_MS);

await expect(leave).resolves.toBe('ok');
expect(channel.state).toBe('closed');
```

**Benefits**: The negative assertion then covers every effect the frame could schedule, not just the microtask ones.

**Priority**: P1 because a regression that adds a timer-backed reaction would pass silently.

**Related Violations**: `tests/unit/stores/interactionsSubscription.test.ts:74`, the `flushMacrotask()` helper. Its callers at lines 429, 476 and 541 assert post-rejoin state one macrotask after `reportStatus('SUBSCRIBED')`. For the positive case, wait on the condition: `await vi.waitFor(() => expect(store.getState().interactions...).toEqual(...))`. For the negative cases, await the re-join's captured lookup promise (`partnerLookups`) before asserting.

---

### 2. History-window boundary built from the live clock

**Severity**: P1 (High)
**Location**: `tests/unit/utils/messageRotation.test.ts:135`
**Row**: H2
**Criterion**: Determinism
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
Four `getAvailableHistoryDays` tests (lines 134-164) derive the couple's start date from `new Date()` or `Date.now()`, and the function turns that start date into a capped, floored day window. The first two tests in the same `describe` pin the clock with `vi.setSystemTime`. The margins (two years back, one week ahead) make a real flake unlikely, but the boundary input still depends on wall time.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
it('caps at 30 even if configured higher', () => {
  const twoYearsAgo = new Date();
  twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);
  ...
it('never goes below zero for a start still in the future', () => {
  const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended)
const NOW = new Date(2026, 8, 22, 12, 0, 0);
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});

it('caps at 30 even if configured higher', () => {
  const twoYearsAgo = new Date(2024, 8, 22, 12, 0, 0);
  ...
```

**Benefits**: Every case in the `describe` then measures against the same fixed instant, as its first two tests already do.

**Priority**: P1 because the registry pins a live-clock boundary input at HIGH. The fix takes a few lines.

---

### 3. Hand-built rows bypass existing factories, and payloads repeat inline

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/photosSlice.localCopy.test.ts:71` (and 9 more)
**Row**: M2
**Criterion**: Data Factories
**Knowledge Base**: [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)

**Issue Description**:
Six files hand-build a full row that a factory in `tests/support/factories/` already produces, and four repeat the same literal payload three or more times:

- `createPhotoInsert`: `stores/photosSlice.localCopy.test.ts:71`, `stores/loaderIdentityGuards.photos.test.ts:188`
- `createInteractionRecord`: `stores/interactionsSubscription.test.ts:89`, `utils/interactionValidation.test.ts:138`
- `createPartnerRequestRow`: `api/partnerService.pendingRequests.test.ts:69`
- `createAuthBootstrapSession`: `App.callbackNotice.test.tsx:122` (its siblings `App.eventsSession` and `App.localCopyRefresh` already use it)
- Repeated inline payloads: `api/partnerService.search.test.ts:75` (4×), `api/supabaseClientAuthFlow.test.ts:406` (3×), `services/swMoodSync.test.ts:185` (4×, varying only `expiresAt`), `stores/loaderIdentityGuards.events.test.ts:502` (7× although the file defines `coupleEvent()`)

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
function row(n: number, owner = USER_A): SupabasePhoto {
  return { id: `photo-${n}`, user_id: owner, storage_path: ..., filename: ..., caption: ...,
    mime_type: 'image/jpeg', file_size: 1000 + n, width: 800, height: 600, created_at: ... };
}
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended)
function row(n: number, owner = USER_A): SupabasePhoto {
  return createPhotoInsert({ id: `photo-${n}`, user_id: owner,
    storage_path: `${owner}/photo-${n}.jpg`, file_size: 1000 + n, created_at: ... });
}
```

**Benefits**: A schema change to `photos` or `interactions` is then fixed in one factory, not in every test that copied the row.

**Priority**: P2. The tests are correct today, but the copies will drift.

---

### 4. Tests that assert several unrelated outcomes

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/settingsSlice.initializeApp.test.ts:333` (and 6 more)
**Row**: M3
**Criterion**: Multi-concern test
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
Seven tests each assert three or more separate subjects, so a failure does not say which behavior broke: `settingsSlice.initializeApp.test.ts:333` and `:375`, `dbSchema.v15MessageData.test.ts:124` and `:191`, `eventsService.test.ts:296`, `notesSlice.offlineQueue.test.ts:136`, and `notesSlice.queueMultiTab.test.ts:132`. Several have siblings already split the right way. The seeded path in `settingsSlice.initializeApp.test.ts` (cases at 285, 296, 309) is the model. In `notesSlice.queueMultiTab.test.ts:132`, the second half repeats the dedicated cases at 178 and 262.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
it('still seeds the shared defaults, withholds the re-read, and hands off when the empty-DB branch is stale', ...
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended)
it('still seeds the shared defaults when the empty-DB branch is stale', ...
it('withholds the stale re-read when the empty-DB branch is stale', ...
it('hands off to the new account when the empty-DB branch is stale', ...
// sharing one switchToCDuringEmptyInit() setup helper
```

**Benefits**: The failing test's name then states the broken behavior.

**Priority**: P2. This is about diagnosis, not correctness.

---

### 5. Bare literals, implementation-shaped names, text locators, and one mixed assertion dialect

**Severity**: P3 (Low)
**Location**: see Appendix (20 locations)
**Row**: L6 ×9, L5 ×5, L3 ×3, L1 ×2, L7 ×1
**Criterion**: Magic value, BDD naming, Test IDs, Fragile selector, Assertion style
**Knowledge Base**: [selector-resilience.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/selector-resilience.md), [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)

**Issue Description**:

- **L6**: most of these literals repeat a value the file or its helper already names: `fireReopen(2000)` where `MOOD_REOPEN_DELAYS_MS[1]` exists, `currentIndex).toBe(7)` where `PERSISTED_MESSAGE_HISTORY.currentIndex` exists (three `persisted*` files), `id: 1000, serverId: 'srv-account-a'` where `aId`/`aServerId` exist, `length: 103` where `PAGE_SIZE` is imported, and `seed(1003)`, `fetchPartnerMoods(30)` and `toHaveBeenCalledTimes(4)` with no name or comment.
- **L5**: five names describe the mechanism: `returns early when no partner ID`, `keeps one timer at a time`, `retains duplicate request special handling`, `resolves conflicts on user_id,created_at`, `orders by created_at then id`.
- **L3/L1**: `App.eventsSession`, `App.localCopyRefresh` and `AdminPanel.accountData` find elements by stub or message text. `partnerService.check.test.tsx` and `App.eventsSession.test.tsx` use text where the same file already uses `getByTestId('partner-connection-error')` or `getByRole('button', { name: 'Set your display name' })` for the same element.
- **L7**: `helpers/events.test.ts:91` asserts with `node:assert/strict` inside a child-process script, so a failure surfaces as an opaque `execFileSync` exit rather than an `expect` diff.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
await fireReopen(2000);
expect(useAppStore.getState().messageHistory.currentIndex).toBe(7);
expect(screen.getByText('Sign in')).toBeInTheDocument();
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended)
await fireReopen(MOOD_REOPEN_DELAYS_MS[1]);
expect(useAppStore.getState().messageHistory.currentIndex).toBe(PERSISTED_MESSAGE_HISTORY.currentIndex);
expect(screen.getByTestId('login-screen')).toBeInTheDocument();
```

**Benefits**: A seed or copy change then breaks no unrelated test, and the test names read as specifications.

**Priority**: P3. Cheap to fix, with no effect on the verdict on their own.

---

## Best Practices Found

### 1. Type-guarded conditional that can never skip its assertion

**Location**: `tests/unit/services/dbSchema.blockedUpgrade.test.ts:136-144`
**Pattern**: Assert the precondition before narrowing
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Why This Is Good**: The `if (result.status === 'rejected')` guard at 144 looks like H3, but lines 136 and 143 first assert that every status is `'rejected'`. The guard only narrows the TypeScript type and can never skip the assertion.

**Use as Reference**: When a type narrow is needed inside a test, assert the discriminant first.

### 2. Clock and timezone pinned for every date-boundary test

**Location**: `tests/unit/utils/moodGrouping.test.ts:25-31`, `tests/unit/utils/dateFormat.test.ts`
**Pattern**: Fixed instant under a fixed `TZ`
**Knowledge Base**: [timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md)

**Why This Is Good**: The suite runs under `TZ=America/New_York`. `moodGrouping` fakes only `Date` (`vi.useFakeTimers({ toFake: ['Date'] })`) and pins 25 Sep 12:00. Its fixtures straddle local midnight (`04:30Z` and `03:59:59Z` share a UTC date but fall on different New York days), so a UTC-based implementation fails. `dateFormat` covers both 2026 DST transitions.

**Code Example**:

```typescript
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 8, 25, 12, 0));
});
```

**Use as Reference**: This is the fix for recommendation 2.

### 3. Runner semantics checked, not assumed

**Location**: `vitest.config.ts` (`restoreMocks: true`) with per-test re-arming in `beforeEach`
**Pattern**: Reset what the runner does not
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Why This Is Good**: Vitest 5 clears call history by default but keeps `mockResolvedValue` implementations and unconsumed `*Once` queues. Every suite that uses only `vi.clearAllMocks()` was traced test by test: each test configures every mock it reaches, and every `*Once` queue is consumed by the test that queued it. The `accountDataSlices*` suites partition shared fake-indexeddb by a fresh user id per test.

---

## Test File Analysis

### File Metadata

- **File Path**: `tests/unit/` (119 test files; 12 helper modules beside them are read as context and not scored: 5 `*Fixture(s).ts`, 4 `fake*` backends, `helpers/persistedBlob.ts`, `helpers/fakeAccountDataApis.ts`, `services/dbSchemaFixtures.ts`)
- **File Size**: 37,609 lines, 1,454 KB across the review set; largest `stores/eventsSlice.test.ts` (974 lines)
- **Test Framework**: Vitest 5 (`vitest.config.ts`, setup `tests/setup.ts`), Testing Library and user-event
- **Language**: TypeScript (111 `.ts`, 8 `.tsx`)

### Test Structure

- **Describe Blocks**: 356 (regex count)
- **Test Cases (it/test)**: 1,589 (regex count; the determinism worker's compiler-API parse also reports 1,589 bodies)
- **Average Test Length**: ~24 lines per test (37,609 / 1,589, including imports and helpers)
- **Fixtures Used**: helper modules and `vi.mock` factories; no `test.extend` fixtures
- **Data Factories Used**: `tests/support/factories/*` in some files (`createPhotoInsert`, `createInteractionRecord`, `createAuthBootstrapSession`, …) plus local builders

### Test Scope

- **Test IDs**: none in the `{EPIC}.{STORY}-UNIT-{SEQ}` form
- **Priority Distribution**: 7 `[P#]` markers in 4 files (`utils/dateFormat`, `utils/moodGrouping`, `components/eventsValidationMirrors`, `services/dbSchema.indexes`); 1,582 tests unmarked. Not scored (see Context and Integration)

### Assertions Analysis

- **Total Assertions**: 4,292 `expect` calls (regex count)
- **Assertions per Test**: ~2.7 (avg)
- **Assertion Types**: Vitest `expect` with jest-dom matchers; `.resolves`/`.rejects` (415, all awaited or returned); `vi.waitFor`; `node:assert/strict` in one child-process script

---

## Context and Integration

### What the Context Said

No context was supplied: no story, test design or changed source accompanied this review, so nothing here checked the tests against a requirement. The interactive step to ask for context could not run, because this run was launched as a subagent with no user to answer. It proceeded without context, which the workflow allows.

### Workflow gap: row L2 has no owner

The `priorityMarkers` baseline is `established` (8 of 8 sampled), so row L2 (LOW, one per test without a marker) is open. None of the four worker steps (`step-03a/b/c/e`) lists L2 among its rows, and step 3F forbids the aggregator from evaluating quality itself. L2 therefore produced no violations, and the Priority Markers row reads **NOT SCORED**, not PASS. The 2026-09-25 review recorded the same gap. If L2 were scored as the schedule directs, about 1,582 unmarked tests would add about 1,582 LOW deductions. That is the baseline-sampling caveat at full size: a Playwright house rule applied to a Vitest suite that never adopted it.

### Related Artifacts

- Previous review of this target: 2026-09-25 (replaced by this report); its findings were addressed in c2933427 (`test: fix every finding from the 2026-09-25 test reviews (#375)`).

---

## Knowledge Base References

This review consulted the following knowledge base fragments:

- **[test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)** - Definition of Done for tests (no hard waits, ≤1000 lines, <1.5 min, self-cleaning)
- **[data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)** - Factory functions with overrides; naming domain literals
- **[test-levels-framework.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-levels-framework.md)** - Unit vs integration vs E2E appropriateness
- **[selective-testing.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/selective-testing.md)** - Duplicate coverage detection
- **[test-healing-patterns.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-healing-patterns.md)** - Failure diagnosis patterns
- **[selector-resilience.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/selector-resilience.md)** - Role, label and test-id locators over text
- **[timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md)** - Condition waits over timers
- **[criteria-registry.md](../../../.claude/skills/bmad-testarch-test-review/steps-c/criteria-registry.md)** - Rows, severities and gates

Playwright Utils, network-first, fixture-architecture and Pact fragments were not loaded: the reviewed files run on Vitest, and no contract tests are in scope.

For coverage mapping, consult `trace` workflow outputs.

See [tea-index.csv](../../../.claude/skills/bmad-testarch-test-review/resources/tea-index.csv) for complete knowledge base.

---

## Next Steps

### Immediate Actions (Before Merge)

1. **Replace the two zero-delay yields with condition waits** - `realtimeLeaveContract.test.ts:297`, `interactionsSubscription.test.ts:74` (callers 429, 476, 541)
   - Priority: P1
   - Owner: Sallvain
   - Estimated Effort: under 1 hour

2. **Pin the clock for the four live-clock `getAvailableHistoryDays` tests** - `messageRotation.test.ts:134-164`
   - Priority: P1
   - Owner: Sallvain
   - Estimated Effort: 15 minutes

### Follow-up Actions (Future PRs)

1. **Route hand-built rows through the existing factories, and split the seven multi-concern tests** - M2 ×10, M3 ×7
   - Priority: P2
   - Target: backlog

2. **Name the bare literals, rename the five mechanism-shaped tests, and use the test id or role each file already uses** - L6, L5, L3, L1, L7
   - Priority: P3
   - Target: backlog

3. **Give row L2 an owner in the worker steps, or decide that priority markers do not apply to unit tests** - workflow gap
   - Priority: P3
   - Target: backlog

### Re-Review Needed?

⚠️ Re-review after the three P1 fixes. Request changes, then re-review.

---

## Decision

**Recommendation**: Request Changes

**Rationale**:
The verdict is computed from the deduplicated counts: no Critical and 3 High, so Request Changes. The effective score of 36 would also fail the 70 bar on its own. The three High findings are each a local change: two timer yields become condition waits, and one `describe` gets a pinned clock.

> Test quality needs improvement with 36/100 score. 0 critical violations detected; the 3 high-severity findings (two hard waits, one live-clock boundary) pose flakiness risks and should be fixed before the next merge. The remaining 37 medium and low findings are maintainability work.

---

## Appendix

### Violation Summary by Location

| Location | Severity | Row | Issue | Fix |
| --- | --- | --- | --- | --- |
| `App.callbackNotice.test.tsx:122` | P2 | M2 | session() hand-builds a full Supabase Session (tokens, user, metadata, aud) although tests/support/factories/auth-bootstrap-notification-order.ts… | Return createAuthBootstrapSession({ userId: USER_ID, accessToken: 'callback-notice-token', email: 'notice@example.com',… |
| `App.eventsSession.test.tsx:313` | P3 | L3 | The signed-out screen is identified by the text of the in-file LoginScreen stub (also lines 352, 381, 406, 410, 492). Neither a test id nor a role is… | Render the stub as <p data-testid="login-screen">Sign in</p> and assert getByTestId('login-screen'), as… |
| `App.eventsSession.test.tsx:450` | P3 | L1 | The DisplayNameSetup stub's button is located by text with queryByText/getByText (also lines 457, 460, 680, 703, 747). The same file locates that… | Use the role locator the file already uses: screen.queryByRole('button', { name: 'Set your display name' }). |
| `App.eventsSession.test.tsx:636` | P3 | L6 | The expected load count 4 (and requests[3] on the next line) has no comment saying which four triggers it counts: initial, reauth, and the… | Comment or name the count, e.g. const LOADS_AFTER_RECONNECT = 4; // mount, reauth, and the reconnect's load. |
| `App.localCopyRefresh.test.tsx:208` | P3 | L3 | The signed-out screen is found by the LoginScreen stub's text, with no test id or role (also line 301). testIds is established in the baseline (4 of… | Give the stub data-testid='login-screen' and assert getByTestId('login-screen'). |
| `api/moodApi.test.ts:95` | P3 | L5 | The name states the query option ('resolves conflicts on user_id,created_at'), and the body asserts only the recorded upsert onConflict argument, not… | Name the behaviour the option buys, e.g. 'a re-sent mood with the same owner and timestamp is written as one row', or… |
| `api/moodApi.test.ts:177` | P3 | L5 | The name states the ORDER BY clause rather than the behaviour, and the body asserts only operations[0].orders. bddNaming is established in the… | Rename to the guarantee, e.g. 'pages a created_at tie deterministically'; the next case already asserts the observable… |
| `api/moodSyncSubscription.reopen.test.ts:116` | P3 | L6 | 2000 is the second reopen backoff delay, written as a bare literal although the same describe defines MOOD_REOPEN_DELAYS_MS for exactly this schedule. | await fireReopen(MOOD_REOPEN_DELAYS_MS[1]); |
| `api/partnerService.check.test.tsx:115` | P3 | L1 | The rendered error is located by its copy with getByText (also lines 124 and 133). The same file locates the same banner with… | expect(await screen.findByTestId('partner-connection-error')).toHaveTextContent(friendly). |
| `api/partnerService.check.test.tsx:136` | P3 | L5 | 'retains duplicate request special handling' names an implementation branch, not behaviour; the body asserts that a 23505 becomes 'You already have a… | 'rejects a duplicate request with "You already have a pending request to this user"'. |
| `api/partnerService.pendingRequests.test.ts:69` | P2 | M2 | Both get_my_pending_partner_requests rows (lines 69-84) are hand-built inline in beforeEach although tests/support/factories/partner-requests.ts… | Build them with createPartnerRequestRow({ id: 'received', from_user_id: SENDER, to_user_id: ME, created_at: ...,… |
| `api/partnerService.search.test.ts:75` | P2 | M2 | The find_partner_by_email row { id, display_name, is_taken } is constructed inline four times (lines 75, 92, 103, 142) with no builder. | Add a local rpcRow(overrides) builder defaulting to { id: TARGET_ID, display_name: 'Jessie', is_taken: false } and have… |
| `api/realtimeLeaveContract.test.ts:297` | P1 | H1 | A bare timer (`await new Promise((resolve) => setTimeout(resolve, 0))`) orders the steps: after the 'error' frame is delivered, the test yields one… | Await a signal the delivery path emits (for example the fake socket's frame-processed hook), or advance fake timers… |
| `api/supabaseClientAuthFlow.test.ts:406` | P2 | M2 | The starter-browser Google sign-in payload { provider: 'google', options: { redirectTo: `${origin}${BASE_URL}`, skipBrowserRedirect: true } } is… | Extract one startGoogleFlowInThisBrowser() helper that sets the URL, imports the client, records it in `clients`, and… |
| `components/AdminPanel.accountData.test.tsx:126` | P3 | L3 | List membership is checked with getAllByText/getByText/queryByText on message text (also lines 130, 131, 136, 165, 220), not through the panel's test… | Scope through the list: within(screen.getByTestId('admin-message-list')).queryAllByRole('row', { name: /Account A… |
| `components/AdminPanel.accountData.test.tsx:250` | P3 | L6 | The literals 1000 and 'srv-account-a' repeat values the file already names (aId, aServerId), so changing the seed silently breaks this case. | toMatchObject({ id: aId, text: 'Account A message', serverId: aServerId, userId: A, category: 'custom' }). |
| `helpers/events.test.ts:91` | P3 | L7 | The Nuuk-timezone case asserts with node:assert/strict (assert.equal/assert.deepEqual, lines 91-111) inside the child-process script, while the rest… | Have the child print its computed values as JSON (console.log(JSON.stringify({ tz, anchor, results }))) and assert them… |
| `services/dbSchema.v15MessageData.test.ts:124` | P2 | M3 | One test asserts three separate migration outcomes on three subjects: A's message-data copy (rows, ids, favorites, nextCustomId), the messages store… | Split into 'moves the signed-in account's rows and favorites into its copy', 'leaves only the bundled rows in the… |
| `services/dbSchema.v15MessageData.test.ts:191` | P2 | M3 | Named for the legacy isFavorite flag, but it also asserts that message-favorites and photos stores are dropped and that every custom row is purged… | Keep the flag assertions (lines 216-223) here; the store-drop and custom-row purge for a v8 profile belong in their own… |
| `services/eventsService.test.ts:185` | P3 | L6 | 103 rows (also asserted at 199-200) means two full PAGE_SIZE windows plus three, but it is written bare in a file that imports PAGE_SIZE. | const ROWS = 2 * PAGE_SIZE + 3; // crosses two page boundaries. |
| `services/eventsService.test.ts:296` | P2 | M3 | One case checks result ordering, the exact two-window query shape (bounds, orderings, ranges, query count), the absence of a user_id filter (the… | Move the window-shape assertions (lines 312-334) and the no-user_id-filter assertion (339) into their own named cases;… |
| `services/photoService.listAllPhotos.test.ts:159` | P3 | L6 | seed(1003) (also lines 177, 195, 209, 241) means two full 500-row pages plus a short page of three, but the page size and the derivation are unnamed. | const PAGE = 500; const THREE_PAGES = 2 * PAGE + 3; |
| `services/swMoodSync.test.ts:185` | P2 | M2 | The sw-auth token row { id: 'current', userId, accessToken, refreshToken, expiresAt } is constructed inline four times (lines 185, 274, 289, 304),… | Add authToken(expiresAt = NOW_SEC + 3600) returning the row (or reuse swAuthRow from… |
| `stores/interactionsSubscription.test.ts:74` | P1 | H1 | The `flushMacrotask()` helper is a bare zero-delay timer (`setTimeout(resolve, 0)`) used to order steps. Three tests call it before asserting the… | Wait on the condition instead: `await vi.waitFor(() => expect(store.getState().interactionPartnerId).toBe(...))` for… |
| `stores/interactionsSubscription.test.ts:89` | P2 | M2 | interaction() re-implements the full SupabaseInteractionRecord shape, bypassing createInteractionRecord in… | Return createInteractionRecord({ id, from_user_id: OTHER_USER_ID, to_user_id: USER_ID, created_at:… |
| `stores/loaderIdentityGuards.events.test.ts:502` | P2 | M2 | Partial event stubs { id, label } are written inline seven times (lines 410, 502, 510, 535, 543, 567, 571) even though the file defines cEventStub()… | Use coupleEvent({ id, label }) or extend cEventStub(id) to take an id, so the same-id cases at 502/535 and the… |
| `stores/loaderIdentityGuards.photos.test.ts:188` | P2 | M2 | aPhoto() and cPhoto() hand-build complete photos rows (filename, caption, mime_type, file_size, width, height, created_at) although… | Build both with createPhotoInsert({ id, user_id, storage_path, file_size: 1, caption, created_at }) and add only… |
| `stores/moodSlice.partnerMoodsCopy.test.ts:110` | P3 | L6 | The fetchPartnerMoods limit 30 appears bare in every case (110, 131, 144, 171, 184, 197, 213, 226, 232, 244, 257, 267, 283, 301, 303), with nothing… | const PARTNER_MOOD_LIMIT = 30; or drop the argument where the default suffices. |
| `stores/moodSlice.test.ts:292` | P3 | L5 | 'returns early' describes control flow; the behaviour asserted is that no partner moods are fetched without a partner. bddNaming is established in… | 'fetches no partner moods when there is no partner'. |
| `stores/notesSlice.offlineQueue.test.ts:136` | P2 | M3 | Through expectQueueDeliveredOnceInOrder the test asserts server delivery (each once, in order, under its key), local state/copy/queue cleanup, and… | Keep 'sent in order, each once' here and assert the copy/queue and broadcast outcomes in their own cases after the same… |
| `stores/notesSlice.queueMultiTab.test.ts:132` | P2 | M3 | Two scenarios in one test: concurrent drains inserting each note once (147-149), then a tab that loses the lock showing its note as waiting… | End this case at line 149; the mid-insert half duplicates the dedicated waiting-not-sending and cross-tab-send cases. |
| `stores/notesSlice.queueRetry.test.ts:170` | P3 | L5 | The name states the mechanism (a timer count) rather than the behaviour (repeated failures do not stack retries). bddNaming is established in the… | 'a second transient failure does not schedule a second retry'. |
| `stores/persistedAnniversaries.test.ts:58` | P3 | L6 | 7 is the seeded-blob sentinel from tests/unit/helpers/persistedBlob.ts, asserted bare. The helper exports it as… | expect(...currentIndex).toBe(PERSISTED_MESSAGE_HISTORY.currentIndex); |
| `stores/persistedEvents.test.ts:138` | P3 | L6 | The seeded sentinels 7 and ('2026-07-26' -> 3) are asserted bare (also line 159). The helper exports them as PERSISTED_MESSAGE_HISTORY. | Compare against PERSISTED_MESSAGE_HISTORY.currentIndex and PERSISTED_MESSAGE_HISTORY.shownMessages. |
| `stores/persistedSettingsThemeKeys.test.ts:86` | P3 | L6 | The seeded sentinel 7 is asserted bare (also line 111); the helper exports it as PERSISTED_MESSAGE_HISTORY.currentIndex. | expect(...currentIndex).toBe(PERSISTED_MESSAGE_HISTORY.currentIndex); |
| `stores/photosSlice.localCopy.test.ts:71` | P2 | M2 | row() hand-builds every photos column although tests/support/factories/photos.ts exports createPhotoInsert for the same row. | Implement row(n, owner) as createPhotoInsert({ id: `photo-${n}`, user_id: owner, storage_path:… |
| `stores/settingsSlice.initializeApp.test.ts:333` | P2 | M3 | Bundles three concerns for the empty-DB path: defaults still seeded, stale pool withheld, and the handoff to C publishing C's pool. The seeded path… | Mirror the seeded-path structure: a switchToCDuringEmptyInit() helper plus three cases. |
| `stores/settingsSlice.initializeApp.test.ts:375` | P2 | M3 | The sign-out path asserts the same three concerns in one case: stale pool withheld (396-399), handoff issued with no copy read (400-403), and the… | Split the same way as the seeded path, sharing a signOutDuringInit() helper. |
| `utils/interactionValidation.test.ts:138` | P2 | M2 | incoming() re-implements the SupabaseInteractionRecord shape, bypassing createInteractionRecord in… | Return createInteractionRecord({ id: 'incoming-1', from_user_id: PARTNER, to_user_id: ME, created_at:… |
| `utils/messageRotation.test.ts:135` | P1 | H2 | The value governs a time boundary, so this is not opaque data. Four tests in `describe('getAvailableHistoryDays')` build the couple's start date from… | Call vi.useFakeTimers() and vi.setSystemTime(new Date(2026, 8, 22, 12)) in these four tests (or in a beforeEach for the… |

### Quality Trends

| Review Date | Score  | Grade | Critical Issues | Trend       |
| ----------- | ------ | ----- | --------------- | ----------- |
| 2026-09-25  | 0/100  | F     | 3               | -           |
| 2026-10-01  | 36/100 | F     | 0               | ⬆️ Improved |

### Related Reviews

Per-file ledger scores for the 31 files with findings (no bonus applied). The other 88 files have no findings and score 100/100.

| File | Score | Grade | Critical | High | Medium | Low |
| --- | --- | --- | --- | --- | --- | --- |
| `stores/interactionsSubscription.test.ts` | 79/100 | C | 0 | 1 | 1 | 0 |
| `api/realtimeLeaveContract.test.ts` | 79/100 | C | 0 | 1 | 0 | 0 |
| `utils/messageRotation.test.ts` | 79/100 | C | 0 | 1 | 0 | 0 |
| `services/dbSchema.v15MessageData.test.ts` | 89/100 | B | 0 | 0 | 2 | 0 |
| `stores/settingsSlice.initializeApp.test.ts` | 89/100 | B | 0 | 0 | 2 | 0 |
| `App.eventsSession.test.tsx` | 97/100 | A | 0 | 0 | 0 | 3 |
| `services/eventsService.test.ts` | 89/100 | B | 0 | 0 | 1 | 1 |
| `App.callbackNotice.test.tsx` | 89/100 | B | 0 | 0 | 1 | 0 |
| `api/moodApi.test.ts` | 98/100 | A | 0 | 0 | 0 | 2 |
| `api/partnerService.check.test.tsx` | 98/100 | A | 0 | 0 | 0 | 2 |
| `api/partnerService.pendingRequests.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `api/partnerService.search.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `api/supabaseClientAuthFlow.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `components/AdminPanel.accountData.test.tsx` | 98/100 | A | 0 | 0 | 0 | 2 |
| `services/swMoodSync.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `stores/loaderIdentityGuards.events.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `stores/loaderIdentityGuards.photos.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `stores/notesSlice.offlineQueue.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `stores/notesSlice.queueMultiTab.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `stores/photosSlice.localCopy.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `utils/interactionValidation.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `App.localCopyRefresh.test.tsx` | 99/100 | A | 0 | 0 | 0 | 1 |
| `api/moodSyncSubscription.reopen.test.ts` | 99/100 | A | 0 | 0 | 0 | 1 |
| `helpers/events.test.ts` | 99/100 | A | 0 | 0 | 0 | 1 |
| `services/photoService.listAllPhotos.test.ts` | 99/100 | A | 0 | 0 | 0 | 1 |
| `stores/moodSlice.partnerMoodsCopy.test.ts` | 99/100 | A | 0 | 0 | 0 | 1 |
| `stores/moodSlice.test.ts` | 99/100 | A | 0 | 0 | 0 | 1 |
| `stores/notesSlice.queueRetry.test.ts` | 99/100 | A | 0 | 0 | 0 | 1 |
| `stores/persistedAnniversaries.test.ts` | 99/100 | A | 0 | 0 | 0 | 1 |
| `stores/persistedEvents.test.ts` | 99/100 | A | 0 | 0 | 0 | 1 |
| `stores/persistedSettingsThemeKeys.test.ts` | 99/100 | A | 0 | 0 | 0 | 1 |

**Suite Average**: 98/100 (A) per file; directory ledger 36/100 (F)

---

## Review Metadata

**Generated By**: BMad TEA Agent (Test Architect)
**Workflow**: testarch-test-review v4.0
**Review ID**: test-review-target-tests-unit-20261001
**Timestamp**: 2026-10-01 14:27:14
**Version**: 1.0

---

## Feedback on This Review

If you have questions or feedback on this review:

1. Review patterns in knowledge base: `.claude/skills/bmad-testarch-test-review/resources/knowledge/`
2. Consult tea-index.csv for detailed guidance
3. Request clarification on specific violations
4. Pair with QA engineer to apply patterns

This review applies the rubric consistently. Context can reveal additional findings and clarify impact; it cannot waive a violation, change severity, or alter the score. Formal risk acceptance belongs in trace or the release gate.

---

## Reviewed Files

- tests/unit/a11y/uiBoundaryContrast.test.ts
- tests/unit/a11y/whiteOnColorContrast.test.ts
- tests/unit/api/broadcastSchemas.test.ts
- tests/unit/api/checkConstraintMapping.test.ts
- tests/unit/api/ephemeralBroadcast.test.ts
- tests/unit/api/errorHandlers.test.ts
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
- tests/unit/services/eventsService.test.ts
- tests/unit/services/eventsService.writes.test.ts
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
- tests/unit/stores/moodSlice.historyBackfill.test.ts
- tests/unit/stores/moodSlice.partnerMoodsCopy.test.ts
- tests/unit/stores/moodSlice.sync.test.ts
- tests/unit/stores/moodSlice.test.ts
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
