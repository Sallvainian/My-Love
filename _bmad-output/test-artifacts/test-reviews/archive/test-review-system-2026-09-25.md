---
workflowType: 'testarch-test-review'
runScope: 'system'
runKey: 'system'
workflowStatus: 'completed'
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03-quality-evaluation', 'step-03f-aggregate-scores', 'step-04-generate-report']
lastStep: 'step-04-generate-report'
lastSaved: '2026-09-25'
inputDocuments:
  - _bmad/tea/config.yaml
  - .claude/skills/bmad-testarch-test-review/steps-c/criteria-registry.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/test-levels-framework.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/selective-testing.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/test-healing-patterns.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/selector-resilience.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/playwright-utils-mandate.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/overview.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/api-request.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/network-recorder.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/auth-session.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/intercept-network-call.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/recurse.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/log.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/file-utils.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/burn-in.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/network-error-monitor.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/fixtures-composition.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/playwright-cli.md
  - playwright.config.ts
  - package.json
---

# Test Quality Review: whole suite (234 files)

**Quality Score**: 0/100 (F - Critical Issues)
**Raw Deduction Score**: 0/100
**Score Cap**: 69/100
**Score Override Rule**: Highest severity CRITICAL caps effective score at 69: min(raw deduction score 0, 69) = 0.
**Review Date**: 2026-09-25
**Review Scope**: suite
**Reviewer**: Sallvain (TEA Agent)

---

Note: This review audits existing tests; it does not generate tests.
Coverage mapping and coverage gates are out of scope here. Use `trace` for coverage decisions.

## Executive Summary

**Overall Assessment**: Critical Issues

**Recommendation**: Block
**Verdict Rule**: Critical > 0 => Block (5 Critical).

**Context Basis**: none

**Context Waivers Applied**: 0

**Execution Mode**: subagent

### How to read this score

The ledger deducts per finding with no per-file normalization, so a 234-file, 70,401-line suite reaches 0 on volume alone: 653 findings deduct 1,568 points. A 0 here does not mean the suite is broken. Of the 653 findings, 250 are one pattern (`fireEvent` where `userEvent` is installed, M5), 84 are selectors (L1), and 75 are network-first gaps in E2E specs (M1). The 5 CRITICAL findings are what forces `Block`, and they sit in 3 files: two placeholder files that assert nothing, plus one constant comparison.

### Key Strengths

✅ Isolation is strong where it matters most. Specs on shared worker-pool accounts scope their teardown to their own rows and prove the teardown is scoped (`tests/api/events-wire-contract.spec.ts:189`, `tests/e2e/notes/love-notes-realtime.spec.ts:211`). Only 13 H4 findings came up in 234 files.
✅ Time boundaries are usually pinned with fake clocks rather than left to chance: `page.clock` across local midnight (`tests/e2e/home/events-read-window.spec.ts:188`), `setSystemTime` at 23:59:59 and 00:00:01 (`tests/unit/helpers/events.test.ts:9`), and exact backoff boundaries (`tests/unit/stores/notesSlice.offlineQueue.test.ts:1262`).
✅ Negative assertions come with positive controls. For example, `tests/api/events-wire-contract.spec.ts:278` seeds a matching row to prove its "nothing was written" query can find one.
✅ No skipped, focused, assertion-free or unreachable-assertion tests (C1, C2, C4, C6 = 0) anywhere in 2,476 test declarations.

### Key Weaknesses

❌ [C3] tests/unit/utils/dateFormat.test.ts and tests/unit/utils/moodGrouping.test.ts are placeholder files: 4 `[P0]` tests whose only assertion is `expect(true).toBe(true)`
❌ [C3] src/utils/__tests__/haptics.test.ts:156 compares two local constants (50 > 15), an assertion that cannot fail
❌ [H3] 56 tests choose what to assert with an `if` or ternary, mostly on an `it.each`/`describe.each` parameter (29 files; 7 in EventsSettings.test.tsx)
❌ [H4] 13 tests leave state behind: `vi.clearAllMocks()` keeps a mock implementation a later test depends on, cleanup runs only after the assertions, or an E2E note is left in a shared thread
❌ [H5] 10 files exceed 1000 lines, the largest being tests/unit/stores/loaderIdentityGuards.test.ts (2325) and src/components/Settings/__tests__/EventsSettings.test.tsx (2063)

### Advisory Observations

ℹ️ The three "Memory Leak Prevention" tests in `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` (assertions at 755, 812, 851) filter `console.error` for "Can't perform a React state update". React 18 removed that warning and the project runs React 19, so these assertions cannot fail. No registry row covers it, so it is unscored, but it is the same defect class as the critical findings.
ℹ️ `tests/e2e/auth/login.spec.ts:143`: the test named "should persist session across page reloads" never creates a session. It checks that an unauthenticated reload still shows the login screen.
ℹ️ `tests/e2e/home/error-boundary.spec.ts` is byte-identical to `tests/e2e/home/routing.spec.ts` and never triggers a render error.
ℹ️ `tests/unit/utils/offlineErrorHandler.test.ts:56`: the `afterEach` restore of `navigator.onLine` never runs. happy-dom defines `onLine` on the prototype, so `getOwnPropertyDescriptor(navigator, 'onLine')` is `undefined`.
ℹ️ Cross-file harness duplication has no registry row: the EventsSettings store double is copied into 5 files, the App `vi.mock` harness (~100 lines) into 3, `goOffline()` into 10 E2E specs, and hand-rolled `indexedDB.open('my-love-db')` readers into 13.
ℹ️ Live-clock "today" fixtures (moodGrouping, MoodHistoryTimeline, moodService, the birthdays-wedding specs and others) can flip if a run crosses local midnight. They were excluded from H2 (see Normalization), but `vi.useFakeTimers({ toFake: ['Date'] })`, as `MoodTracker.todayLabel.test.tsx:104` does, would remove the risk.
ℹ️ `tests/api/upload-love-note-image-limits.spec.ts:81` uses raw `request.post` with no `// playwright-utils deviation:` comment. M9 could not score it because the convention baseline is unavailable (see below).
ℹ️ Run-level line for the mandate-backed convention: playwright-utils is installed and `tea_use_playwright_utils` is true. The corpus outside the review set was too small to measure adoption, so M9 and L9 passed as n/a without being measured.

### Summary

The suite is large, deliberate and mostly well engineered. Many files record in comments why they assert what they assert, isolation on shared accounts is careful, and time is usually controlled. The score is 0 because the ledger sums 653 per-instance deductions over 234 files. Three patterns account for 409 of those 653 findings: `fireEvent` (M5), selectors (L1) and E2E navigation without a registered readiness wait (M1).

The recommendation is `Block` because of 5 CRITICAL findings, and 4 of them are one leftover: two Sprint-0 placeholder files (`tests/unit/utils/dateFormat.test.ts`, `tests/unit/utils/moodGrouping.test.ts`, added in 48c2c3f0) that label themselves `[P0]` and assert `expect(true).toBe(true)`. Real tests for those utilities live in `src/utils/__tests__/`. Deleting the two placeholders and the one constant comparison in `haptics.test.ts:156` clears every CRITICAL. The 112 HIGH findings would still leave the recommendation at `Request Changes`, led by conditional assertions in parameterized tests (H3) and 10 oversized files (H5).

---

## Quality Criteria Assessment

| Criterion                            | Status          | Violations | Basis                                     | Notes |
| ------------------------------------ | --------------- | ---------- | ----------------------------------------- | ----- |
| BDD Format (Given-When-Then)         | ✅ PASS (n/a)   | 0          | Convention: bddNaming (0 of 0 sampled)    | Baseline unavailable at suite scope; a few implementation-shaped names noted as advisory |
| Test IDs                             | ✅ PASS (n/a)   | 0          | Convention: testIds (0 of 0 sampled)      | Baseline unavailable; 111 of 234 files use `getByTestId`/`data-testid` |
| Priority Markers (P0/P1/P2/P3)       | ✅ PASS (n/a)   | 0          | Convention: priorityMarkers (0 of 0 sampled) | Baseline unavailable; 71 of 234 files carry `[P#]` markers |
| Disabled or Focused Tests            | ✅ PASS         | 0          | Absolute                                  | One conditional skip (`pkce-code-exchange.spec.ts:113`) has a documented, still-true reason |
| Hard Waits (sleep, waitForTimeout)   | ❌ FAIL         | 14         | Absolute                                  | Real-clock sleeps of 10 ms to 3 s before negative assertions; 0 ms flushes not counted |
| Determinism (no conditionals)        | ❌ FAIL         | 61         | Absolute + Applicability                  | H3 56, H2 5, C6 0 |
| Isolation (cleanup, no shared state) | ❌ FAIL         | 13         | Absolute                                  | H4 13, C5 0 |
| Fixture Patterns                     | ⚠️ WARN         | 297        | Applicability: file builds payloads or dispatches UI events | M5 250 (capped at 10 per file), M2 47 |
| Data Factories                       | ⚠️ WARN         | 47         | Applicability: file constructs domain payloads | M2 47 across 40 files |
| Network-First Pattern                | ⚠️ WARN         | 75         | Applicability: file navigates then reads data-dependent content | 29 of 59 E2E specs |
| Playwright Utils Adoption            | ✅ PASS (n/a)   | 0          | Convention: playwrightUtils (0 of 0 sampled) | Baseline unavailable; run-level line under Advisory Observations |
| Pact.js Utils Adoption               | ✅ PASS (n/a)   | 0          | Applicability: JS/TS Pact artifact        | Precondition false: `@seontechnologies/pactjs-utils` is not installed; no contract tests exist |
| Explicit Assertions                  | ❌ FAIL         | 37         | Absolute                                  | C3 5, H10 14, M6 18, C4 0, C7 n/a (no Maestro flows) |
| Test Length (≤1000 lines)            | ❌ FAIL         | 10 files   | Absolute                                  | Largest: 2325 lines |
| Test Duration (≤1.5 min)             | ❌ FAIL         | 89         | Absolute                                  | Row maps H1 14 + M1 75; durations were not measured |
| Flakiness Patterns                   | ❌ FAIL         | 181        | Absolute + Applicability                  | H1 14, H2 5, H3 56, H4 13, M1 75, M6 18 |

Rows fired that the published mapping does not route to a criterion line: M3 28, M4 3, M7 1, L1 84, L6 30. They are counted in the totals and the ledger.

**Total Violations**: 5 Critical, 112 High, 422 Medium, 114 Low

**Convention Baseline**: unavailable: suite scope puts every test-named file in the review set; the only test-named files outside it are 5 frozen specs in tests/e2e-archive that no Playwright project runs

---

## Quality Score Breakdown

```text
Starting Score:          100
Critical Violations:     -5 × 10 = -50
High Violations:         -112 × 5 = -560
Medium Violations:       -422 × 2 = -844
Low Violations:          -114 × 1 = -114

Bonus Points:
  Excellent BDD:         +0
  Comprehensive Fixtures: +0
  Data Factories:        +0
  Network-First:         +0
  Perfect Isolation:     +0
  All Test IDs:          +0
                         --------
Total Bonus:             +0

Raw Deduction Score:     0/100
Score Cap:               69/100 (CRITICAL)
Effective Score:         0/100
Grade:                   F
```

Deductions total 1568. 100 − 1568 + 0 clamps to 0. None of the six bonuses held across every file. Counter-examples:
- perfectIsolation: src/hooks/__tests__/useRealtimeMessages.test.ts:162 — supabase.channel's factory default is replaced with mockReturnValue and never restored (clearAllMocks keeps implementations), so the test at line 129 passes only when it runs before this one
- excellentBdd: src/utils/__tests__/backgroundSync.test.ts:191 — 'should setup message listener and call callback on BACKGROUND_SYNC_COMPLETED' names the listener mechanism, not the behaviour (also FullScreenImageViewer.test.tsx:168 'should remove keydown listener when closed').
- comprehensiveFixtures: src/components/Settings/__tests__/EventsSettings.errorIsolation.test.tsx:43 — the store double/setStore harness is duplicated inline from EventsSettings.test.tsx:20-180 into five files instead of living in a shared fixture.
- dataFactories: src/utils/__tests__/moodGrouping.test.ts:11 — nine full SupabaseMood literals written inline; tests/api/interaction-authorization.spec.ts:71 hand-builds bodies although createInteractionRecord exists.
- allTestIds: src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:87 — card.querySelector('h3 + div') structural CSS lookup; many files also locate by role/label or text rather than test id.
- networkFirst: tests/e2e/account-data/account-data.spec.ts:118 — navigates, reads the favorite's accessible name and clicks it with no wait on the start-up message_favorites GET, which the sibling cross-device.spec.ts:74 arms before its goto; 74 more instances in 28 other files

### Dimension scores (informational; the ledger above is authoritative)

| Dimension       | Score | Grade | Findings (after normalization) |
| --------------- | ----- | ----- | ------------------------------ |
| determinism | 0/100 | F | 94 |
| isolation | 0/100 | F | 16 |
| maintainability | 0/100 | F | 453 |
| performance | 0/100 | F | 103 |

### Normalization applied at aggregation

The three determinism workers read two predicates differently. So that no batch was scored more harshly than another, one reading was applied to all three batches, and the removed findings are listed in the appendix:

- **H1: zero-delay flushes are not hard waits.** A `setTimeout(resolve, 0)` flush waits one event-loop turn, not a duration, so it behaves the same on every run. This removed 15 findings (12 from tests/unit/stores and services, 3 from tests/unit/api and helpers). Real-duration sleeps (10 ms to 3 s) still count.
- **H2: only a value that governs an expiry, TTL, cooldown or rate window fires.** A live-clock "today" date used as a calendar-day key or label does not. This removed 14 findings. They are kept as an advisory observation, because a run across local midnight can still flip them.

13 findings detected by two workers (H5 by maintainability and performance, M4 by isolation and maintainability) were deduplicated on (file, location, row): 666 raw findings became 653.

---

## Critical Issues (Must Fix)

### 1. Placeholder P0 tests in dateFormat.test.ts assert a constant

**Severity**: P0 (Critical)
**Location**: `tests/unit/utils/dateFormat.test.ts:15`
**Row**: C3
**Criterion**: Explicit Assertions
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
Both tests in the file (`[P0] should format dates consistently`, `[P0] should handle edge case dates (midnight, DST transitions)`) have only a GIVEN/WHEN/THEN comment and `expect(true).toBe(true); // Placeholder`. The file was added in 48c2c3f0 (Sprint 0) with a `TODO ... (Sprint 1)` that was never done. The suite counts 2 passing P0 tests for date formatting that exercise no code.

**Current Code**:

```typescript
// ❌ Bad (current implementation)
it('[P0] should format dates consistently', () => {
  // TODO: Import and test actual dateFormat utility (Sprint 1)
  expect(true).toBe(true); // Placeholder
});
```

**Recommended Fix**:

```typescript
// ✅ Good: delete the file. Date formatting is already exercised in
// src/utils/__tests__/dateUtils.test.ts; if a gap exists, add the case there.
```

**Why This Matters**:
A test that cannot fail reports green coverage for behaviour nobody checks, which is worse than no test.

**Related Violations**:
`tests/unit/utils/dateFormat.test.ts:22` (same pattern).

---

### 2. Placeholder P0 tests in moodGrouping.test.ts assert a constant

**Severity**: P0 (Critical)
**Location**: `tests/unit/utils/moodGrouping.test.ts:15`
**Row**: C3
**Criterion**: Explicit Assertions
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
Same Sprint-0 placeholder as issue 1. Real grouping tests exist in `src/utils/__tests__/moodGrouping.test.ts`, so this file duplicates a subject name while testing nothing.

**Current Code**:

```typescript
// ❌ Bad
it('[P0] should group moods by date', () => {
  // TODO: Import and test actual moodGrouping utility (Sprint 1)
  expect(true).toBe(true); // Placeholder
});
```

**Recommended Fix**:

```typescript
// ✅ Good: delete tests/unit/utils/moodGrouping.test.ts; the real suite is
// src/utils/__tests__/moodGrouping.test.ts.
```

**Why This Matters**:
Same as issue 1. Two `[P0]` labels claim a critical path is covered when it is not covered by these files.

**Related Violations**:
`tests/unit/utils/moodGrouping.test.ts:22`.

---

### 3. Constant comparison in the haptics pattern test

**Severity**: P0 (Critical)
**Location**: `src/utils/__tests__/haptics.test.ts:156`
**Row**: C3
**Criterion**: Explicit Assertions
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
`saveDuration` and `selectionDuration` are local literals (50, 15), so `expect(saveDuration).toBeGreaterThan(selectionDuration)` compares two constants and cannot fail. The two `toHaveBeenCalledWith` assertions above it do test the code. Only this last line is tautological.

**Current Code**:

```typescript
// ❌ Bad
const saveDuration = 50;
const selectionDuration = 15;
// ...
expect(saveDuration).toBeGreaterThan(selectionDuration);
```

**Recommended Fix**:

```typescript
// ✅ Good: compare what the code actually sent
triggerMoodSaveHaptic();
const sent = vibrateMock.mock.calls[0][0];
vibrateMock.mockClear();
triggerSelectionHaptic();
expect(sent).toBeGreaterThan(vibrateMock.mock.calls[0][0]);
```

**Why This Matters**:
The test's name claims an ordering between two production values, but the line meant to check it can never catch a regression.

**Related Violations**:
`src/utils/__tests__/haptics.test.ts:169` (H10, `typeof` check on a predictable value).

---

## Recommendations (Should Fix)

Findings are grouped by registry row. Every instance, with its file and line, is in the appendix.

### 1. Conditional assertions in parameterized tests (56 findings)

**Severity**: P1 (High)
**Location**: `src/components/Settings/__tests__/EventsSettings.test.tsx:829`
**Row**: H3
**Criterion**: Conditional assertion
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
An `if`/ternary on the `describe.each`/`it.each` parameter decides which assertion runs or what value is expected. In some cases (for example `EventsSettings.test.tsx:1493`) one branch asserts nothing at that step. Each table row is deterministic, but a wrong branch condition silently checks the wrong thing.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
if (mode === 'Edit') {
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (sketch; adapt to the file)
describe.each([
  { mode: 'Add', write: () => addEvent },
  { mode: 'Edit', write: () => editEvent },
])('saves a whitespace-padded $mode', ({ write }) => {
  // ...
  expect(write()).toHaveBeenCalled();
});
```

**Benefits**:
Put the expected value or target in the table row, so every row runs the same assertions.

**Priority**:
P1: the registry pins H3 at HIGH.

---

### 2. State that survives a test (13 findings)

**Severity**: P1 (High)
**Location**: `src/hooks/__tests__/useRealtimeMessages.test.ts:162`
**Row**: H4
**Criterion**: Unreset shared state
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
`beforeEach` calls `vi.clearAllMocks()`, which clears calls but keeps implementations. `vi.mocked(supabase.channel).mockReturnValue(parkedChannel)` at 162 therefore persists, and the test at 129 passes only because it runs first. The same shape appears in `loveNoteImageService.test.ts:165/185`. In `signOutClearsAccountState.test.ts` (6) and `moodSlice.test.ts:543`, cleanup runs only after the test's assertions, so a failure leaks state into the next test. Three E2E specs leave a love note in the shared worker-pair thread (`love-notes.spec.ts:70`, `notes-kit.spec.ts:142`, `display-name-setup.spec.ts:343`).

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
vi.mocked(supabase.channel).mockReturnValue(mockChannel as unknown as RealtimeChannel);
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (sketch; adapt to the file)
afterEach(() => {
  vi.mocked(supabase.channel).mockReset(); // or vi.resetAllMocks() and re-arm defaults
});
// and: try { ... } finally { clearDevice(); }
```

**Benefits**:
`moodArrayGuards.test.tsx:432` already uses `mockReset` with a comment explaining why.

**Priority**:
P1: the registry pins H4 at HIGH.

---

### 3. Test files over 1000 lines (10 findings)

**Severity**: P1 (High)
**Location**: `tests/unit/stores/loaderIdentityGuards.test.ts:1`
**Row**: H5
**Criterion**: Oversize test file
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
10 files exceed the 1000-line limit: loaderIdentityGuards (2325), EventsSettings.test (2063), useRealtimeMessages (1522), notesSlice.offlineQueue (1494), eventsService (1297), dbSchema (1293), moodSyncSubscription (1134), moodSlice (1118), notesSlice.localCopy (1074), accountDataSlices (1065).

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
// one file, many unrelated describes
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (sketch; adapt to the file)
// split by subject, e.g. loaderIdentityGuards.<slice>.test.ts, sharing a seed helper from tests/support
```

**Benefits**:
Large files hide duplication (for example `dbSchema.test.ts` defines `withinTimeout()` twice) and slow down review.

**Priority**:
P1: the registry pins H5 at HIGH.

---

### 4. Assertions that check only type or presence (14 findings)

**Severity**: P1 (High)
**Location**: `tests/unit/utils/offlineErrorHandler.test.ts:31`
**Row**: H10
**Criterion**: Shape-only assertion
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
14 tests assert only `toBeDefined`/`toBeTruthy`/`typeof` on a value the test could predict exactly (for example `DisplayNameSetup.test.tsx:123`, `haptics.test.ts:169`).

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
expect(err).toBeInstanceOf(Error);
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (sketch; adapt to the file)
expect(err).toBeInstanceOf(Error);
expect(err.message).toBe(expectedMessage); // the exact text the handler builds
```

**Benefits**:
A wrong value of the right type still passes.

**Priority**:
P1: the registry pins H10 at HIGH.

---

### 5. Real-clock sleeps before negative assertions (14 findings)

**Severity**: P1 (High)
**Location**: `tests/api/couple-broadcast-authorization.spec.ts:303`
**Row**: H1
**Criterion**: Hard wait
**Knowledge Base**: [timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md)

**Issue Description**:
Sleeps of 10 ms to 3 s order steps: `LoveNoteMessage.test.tsx` (6, including a `settle()` helper of 10 ms), `couple-broadcast-authorization.spec.ts` (three 3-second `NON_DELIVERY_GRACE_MS` waits), `useRealtimeMessages.test.ts` (2 × 50 ms), `usePartnerMood.test.ts:161`, `backgroundSync.test.ts:354` and `signOutClearsAccountState.test.ts:832`.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
await new Promise((resolve) => setTimeout(resolve, NON_DELIVERY_GRACE_MS));
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (sketch; adapt to the file)
// unit: vi.useFakeTimers() + advanceTimersByTimeAsync
// API non-delivery: a named, documented grace window is the only way to prove absence;
// keep it, but add a positive control that proves a permitted send arrives within the same window
```

**Benefits**:
For proving that something did not arrive, a bounded wait is the correct tool. The fix is to document it and add a positive control, not to remove it.

**Priority**:
P1: the registry pins H1 at HIGH.

---

### 6. Live-clock values governing a time window (5 findings)

**Severity**: P1 (High)
**Location**: `tests/unit/services/swMoodSync.test.ts:188`
**Row**: H2
**Criterion**: Wall-clock fixture
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
Token expiries (`swMoodSync.test.ts:188`, `:253`), the offline-queue rate window (`notesSlice.offlineQueue.test.ts:1086`), the poke cooldown (`PokeKissInterface.test.tsx:395`) and the 5-minute "just now" window (`dateUtils.test.ts:53`) are built from `Date.now()` with no fake timers.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
expiresAt: Math.floor(Date.now() / 1000) + 3600,
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (sketch; adapt to the file)
vi.useFakeTimers({ toFake: ['Date'] });
vi.setSystemTime(new Date('2026-01-15T12:00:00Z'));
expiresAt: Math.floor(Date.now() / 1000) + 3600,
```

**Benefits**:
`moodService.test.ts:100` shows the Date-only fake that keeps fake-indexeddb working.

**Priority**:
P1: the registry pins H2 at HIGH.

---

### 7. fireEvent where userEvent is installed (250 findings)

**Severity**: P2 (Medium)
**Location**: `src/components/Settings/__tests__/EventsSettings.test.tsx:209`
**Row**: M5
**Criterion**: Low-level event dispatch
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
250 recorded instances in 42 component-test files (capped at 10 per file, so the true count is higher; `AdminPanel.accountData.test.tsx` alone has 26). `@testing-library/user-event` 14.6.7 is a dependency.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
fireEvent.click(screen.getByTestId('events-settings-add'));
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (sketch; adapt to the file)
const user = userEvent.setup();
await user.click(screen.getByRole('button', { name: 'Save' }));
```

**Benefits**:
userEvent runs the real pointer, focus and keyboard sequence, which matters for the focus-management tests this suite has many of.

**Priority**:
P2: the registry pins M5 at MEDIUM.

---

### 8. Navigation without a registered readiness wait (75 findings)

**Severity**: P2 (Medium)
**Location**: `tests/e2e/account-data/account-data.spec.ts:118`
**Row**: M1
**Criterion**: Network-first violated
**Knowledge Base**: [intercept-network-call.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/intercept-network-call.md)

**Issue Description**:
29 of 59 E2E specs call `page.goto`/`reload` and then read or click server-loaded content with no intercept or readiness signal registered first. For example, `account-data.spec.ts:118` reads the favourite state with no wait on the `message_favorites` GET, while its sibling `cross-device.spec.ts:74` registers `favoritesRefreshed` before `goto` for the same flow.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
await page.goto('/');
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (sketch; adapt to the file)
const refreshed = favoritesRefreshed(page);
await page.goto('/');
await refreshed;
await expect(heart).toHaveAccessibleName('Add to favorites');
```

**Benefits**:
Web-first assertions retry, so most of these pass today, but a slow read that is not reflected in the DOM yet is a race.

**Priority**:
P2: the registry pins M1 at MEDIUM.

---

### 9. Repeated inline payloads (47 findings)

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/persistedEvents.test.ts:79`
**Row**: M2
**Criterion**: Repeated literal payload
**Knowledge Base**: [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)

**Issue Description**:
47 findings in 40 files. Five persisted-blob unit files re-declare builders already exported from `tests/support/helpers/persisted-blob.ts`.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
function persistedBlob(extra: Record<string, unknown> = {}): string {
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (sketch; adapt to the file)
import { persistedBlob } from '../../support/helpers/persisted-blob';
```

**Benefits**:
A shared builder keeps the stored-shape contract in one place.

**Priority**:
P2: the registry pins M2 at MEDIUM.

---

### 10. Multi-concern tests (28 findings)

**Severity**: P2 (Medium)
**Location**: `src/hooks/__tests__/useRealtimeMessages.test.ts:815`
**Row**: M3
**Criterion**: Multi-concern test
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
28 tests assert three or more unrelated subjects (for example UI text, store state and a network call in one test).

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
it('re-installs the Realtime token before every retry', async () => {
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (sketch; adapt to the file)
it('re-installs the Realtime token before every retry', ...);
it('keeps the channel subscribed after the retry', ...);
// one subject per test, sharing the setup through a helper
```

**Benefits**:
A failure does not point at a single cause.

**Priority**:
P2: the registry pins M3 at MEDIUM.

---

### 11. Unawaited promises (18 findings)

**Severity**: P2 (Medium)
**Location**: `tests/e2e/partner/partner-kit.spec.ts:91`
**Row**: M6
**Criterion**: Unawaited async
**Knowledge Base**: [timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md)

**Issue Description**:
14 `interceptNetworkCall({...fulfillResponse})` stubs in `login.spec.ts`, `partner-kit.spec.ts` and `partner-mood.spec.ts` are neither awaited nor stored. The library registers the route inside an async `test.step` (`intercept-network-call.js:45`), so registration can race the navigation, and a timeout rejection goes unobserved. There are also 3 unawaited `log.info` calls in `couple-broadcast-authorization.spec.ts` and one deliberate case in `backgroundSync.test.ts:351`.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
interceptNetworkCall({
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (sketch; adapt to the file)
const events = interceptNetworkCall({ url: '**/rest/v1/events**', method: 'GET', fulfillResponse: { status: 200, body: [] } });
await page.goto('/');
await events;
```

**Benefits**:
`check-error-path-consistency.spec.ts:13` stores every intercept and awaits it.

**Priority**:
P2: the registry pins M6 at MEDIUM.

---

### 12. Ungrouped suites (3 findings)

**Severity**: P2 (Medium)
**Location**: `supabase/functions/upload-love-note-image/handler.test.ts:196`
**Row**: M4
**Criterion**: Ungrouped suite
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
`handler.test.ts` (26 `Deno.test` calls), `token-persistence-overlap.spec.ts:103` and `events-history-pagination.spec.ts:55` have no describe grouping.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
Deno.test('an over-limit Content-Length is refused with no body present at all', async () => {
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (sketch; adapt to the file)
import { describe, it } from 'jsr:@std/testing/bdd';
describe('upload-love-note-image size limits', () => {
  it('refuses an over-limit Content-Length with no body', async () => { /* ... */ });
});
```

**Benefits**:
Failures print without a subject.

**Priority**:
P2: the registry pins M4 at MEDIUM.

---

### 13. Excessive nesting (1 findings)

**Severity**: P2 (Medium)
**Location**: `tests/e2e/offline/photos-offline.spec.ts:284`
**Row**: M7
**Criterion**: Excessive nesting
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
1 test body is nested more than three blocks deep.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
if (held.size >= CAPACITY) {
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (sketch; adapt to the file)
// extract the inner route handler into a named function outside the test body
```

**Priority**:
P2: the registry pins M7 at MEDIUM.

---

### 14. Fragile selectors (84 findings)

**Severity**: P3 (Low)
**Location**: `src/components/love-notes/__tests__/MessageInput.test.tsx:122`
**Row**: L1
**Criterion**: Fragile selector
**Knowledge Base**: [selector-resilience.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/selector-resilience.md)

**Issue Description**:
84 lookups use CSS/`querySelector`, `xpath=../..` or tag names where a role, label or test id is available (18 files).

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (sketch; adapt to the file)
screen.getByLabelText(/attach/i) // or a data-testid on the input
```

**Priority**:
P3: the registry pins L1 at LOW.

---

### 15. Magic values (30 findings)

**Severity**: P3 (Low)
**Location**: `tests/e2e/settings/events-history-pagination.spec.ts:60`
**Row**: L6
**Criterion**: Magic value
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
30 unexplained domain literals, for example seed counts of 51, 52 and 208 in events-history-pagination. `events-read-window.spec.ts:72` shows the fix: named constants with their rationale.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
...history(51),
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (sketch; adapt to the file)
const PAGE_SIZE = 50; // Settings loads history 50 rows at a time
const ONE_PAST_A_PAGE = PAGE_SIZE + 1;
```

**Priority**:
P3: the registry pins L6 at LOW.

---

## Best Practices Found

### 1. Positive control for a negative check

**Location**: `tests/api/events-wire-contract.spec.ts:278`
**Pattern**: Positive control for a negative check
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Why This Is Good**:
After asserting that a refused POST wrote nothing, the test seeds a matching row and proves the same query finds it. This rules out an always-empty query posing as proof of denial.

**Use as Reference**:
Copy this pattern where the matching findings above occur.

---

### 2. Deterministic midnight crossing with page.clock

**Location**: `tests/e2e/home/events-read-window.spec.ts:188`
**Pattern**: Deterministic midnight crossing with page.clock
**Knowledge Base**: [timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md)

**Why This Is Good**:
Installs the clock five minutes before local midnight, documents why, and fast-forwards across the boundary.

**Use as Reference**:
Copy this pattern where the matching findings above occur.

---

### 3. Independent expected list plus a reverse drift check

**Location**: `tests/unit/stores/signOutClearsAccountState.test.ts:448`
**Pattern**: Independent expected list plus a reverse drift check
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Why This Is Good**:
Avoids testing the source with itself, and fails when a field is added to `signedOutState()` without a test entry.

**Use as Reference**:
Copy this pattern where the matching findings above occur.

---

### 4. Scoped, verified teardown on shared accounts

**Location**: `tests/e2e/notes/love-notes-realtime.spec.ts:211`
**Pattern**: Scoped, verified teardown on shared accounts
**Knowledge Base**: [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)

**Why This Is Good**:
Deletes only rows carrying the test's own uuid within the worker's pair and soft-asserts exactly one deletion, so it is parallel-safe and catches leaks.

**Use as Reference**:
Copy this pattern where the matching findings above occur.

---

### 5. Network-first with stored intercepts

**Location**: `tests/e2e/errors/check-error-path-consistency.spec.ts:13`
**Pattern**: Network-first with stored intercepts
**Knowledge Base**: [intercept-network-call.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/intercept-network-call.md)

**Why This Is Good**:
Every `interceptNetworkCall` is stored before `goto` and awaited after the trigger, and polling uses `recurse`.

**Use as Reference**:
Copy this pattern where the matching findings above occur.

---

### 6. mockReset where clearAllMocks is not enough

**Location**: `src/components/MoodTracker/__tests__/moodArrayGuards.test.tsx:432`
**Pattern**: mockReset where clearAllMocks is not enough
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Why This Is Good**:
Resets the return value explicitly, with a comment on why `clearAllMocks` would leak it. This is the fix for the H4 findings.

**Use as Reference**:
Copy this pattern where the matching findings above occur.

---

## Test File Analysis

### File Metadata

- **File Path**: 234 files across `src/**/__tests__`, `tests/unit`, `tests/api`, `tests/e2e`, `tests/integration`, `supabase/functions`
- **File Size**: 70,401 lines, 3,176 KB on disk
- **Test Framework**: Vitest (155 files), Playwright (79 files; e2e 59, api 17, integration 2, plus 1 unit config test importing Playwright types), Deno test (1 file)
- **Language**: TypeScript

### Test Structure

- **Describe Blocks**: 585 (grep of describe declarations)
- **Test Cases (it/test)**: 2,476 declarations (each `it.each`/`describe.each` table counted once)
- **Average Test Length**: ~28 lines per test declaration (70,401 / 2,476, including setup and helpers)
- **Fixtures Used**: Playwright specs use `tests/support/merged-fixtures.ts` (playwright-utils composition, worker-pool auth)
- **Data Factories Used**: 27 files import from `tests/support/factories`

### Test Scope

- **Test IDs**: 111 of 234 files locate elements by `getByTestId`/`data-testid`
- **Priority Distribution**: 71 of 234 files carry `[P0]`-`[P3]` markers in test names; per-test counts were not tallied

### Assertions Analysis

- **Total Assertions**: 7,859 `expect(` calls
- **Assertions per Test**: ~3.2 (avg)
- **Assertion Types**: Vitest/Jest matchers with jest-dom, Playwright web-first assertions, `expect.poll`, and `recurse` from playwright-utils

---

## Context and Integration

### What the Context Said

No context was supplied: this is a whole-suite review with no story, test design or diff. Nothing here checked the tests against a requirement.

### Related Artifacts

None.

---

## Knowledge Base References

This review consulted the following knowledge base fragments (loaded by the quality workers per their rows):

- **[test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)**
- **[timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md)**
- **[data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)**
- **[selector-resilience.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/selector-resilience.md)**
- **[intercept-network-call.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/intercept-network-call.md)**
- **[network-error-monitor.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/network-error-monitor.md)**
- **[playwright-utils-mandate.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/playwright-utils-mandate.md)**
- **[fixtures-composition.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/fixtures-composition.md)**
- **[test-levels-framework.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-levels-framework.md)**
- **[selective-testing.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/selective-testing.md)**
- **[test-healing-patterns.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-healing-patterns.md)**

For coverage mapping, consult `trace` workflow outputs.

See [tea-index.csv](../../../.claude/skills/bmad-testarch-test-review/resources/tea-index.csv) for the complete knowledge base.

---

## Next Steps

### Immediate Actions (Before Merge)

1. **Delete the two placeholder files** - `tests/unit/utils/dateFormat.test.ts` and `tests/unit/utils/moodGrouping.test.ts` (C3 × 4).
   - Priority: P0
   - Owner: Sallvain
   - Estimated Effort: 5 minutes
2. **Fix the constant comparison** - `src/utils/__tests__/haptics.test.ts:156` should compare the values the code sent (C3 × 1).
   - Priority: P0
   - Owner: Sallvain
   - Estimated Effort: 10 minutes
3. **Remove order dependence from mocks and cleanup** - `mockReset` or `try/finally` in the 7 files with H4 findings; delete love notes left in shared E2E threads.
   - Priority: P1
   - Owner: Sallvain
   - Estimated Effort: 2 hours

### Follow-up Actions (Future PRs)

1. **Move expected values into the table rows** of the 56 H3 cases, EventsSettings first.
   - Priority: P1
   - Target: backlog
2. **Split the 10 files over 1000 lines** and extract the duplicated harnesses (EventsSettings store double, App mock harness, `goOffline`, IndexedDB readers) into `tests/support`.
   - Priority: P1
   - Target: backlog
3. **Replace the LoveNoteMessage "memory leak" assertions**, which cannot fire under React 19 (unscored).
   - Priority: P2
   - Target: backlog
4. **Adopt userEvent in component tests (M5) and register readiness waits before goto in E2E specs (M1).**
   - Priority: P2
   - Target: backlog

### Re-Review Needed?

⚠️ Re-review after critical fixes - request changes, then re-review

---

## Decision

**Recommendation**: Block

**Rationale**:
The recommendation is computed: any CRITICAL finding means Block, and this suite has 5. All 5 come from 3 files and take minutes to fix. With them gone, the 112 HIGH findings would still produce Request Changes, most of them conditional assertions in parameterized tests, 10 oversized files and 14 shape-only assertions.

The score of 0 comes from the ledger's per-instance deduction applied to a 70k-line suite, not from a suite that tests nothing. The strengths listed above are real, and the Advisory Observations name the gaps no registry row scores, the most important being three assertions that cannot fire under React 19.

> Test quality is insufficient with 0/100 score. The 5 critical issues make three files unsuitable as evidence; the rest of the suite needs the HIGH-severity fixes listed above before a re-review would move the verdict past Request Changes.

---

## Appendix

### Findings by Area

| Area | Files | Findings | Critical | High | Medium | Low | Deductions |
| ---- | ----- | -------- | -------- | ---- | ------ | --- | ---------- |
| src | 64 | 379 | 1 | 36 | 250 | 92 | 782 |
| tests/unit | 91 | 131 | 4 | 55 | 60 | 12 | 447 |
| tests/api | 17 | 14 | 0 | 3 | 11 | 0 | 37 |
| tests/e2e | 59 | 126 | 0 | 18 | 99 | 9 | 297 |
| tests/integration | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| supabase/functions | 1 | 3 | 0 | 0 | 2 | 1 | 5 |

### Related Reviews

Per-file ledger score (100 − deductions, capped by the file's highest severity). 97 of 234 files have no findings and score 100. Files with findings, worst first:

| File     | Score       | Grade   | Critical | Status             |
| -------- | ----------- | ------- | -------- | ------------------ |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 36/100 | F | 0 | Changes Requested |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 50/100 | F | 0 | Changes Requested |
| `tests/unit/stores/signOutClearsAccountState.test.ts` | 65/100 | D | 0 | Changes Requested |
| `tests/unit/utils/offlineErrorHandler.test.ts` | 65/100 | D | 0 | Changes Requested |
| `tests/e2e/settings/events-history-pagination.spec.ts` | 67/100 | D | 0 | Changes Requested |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 68/100 | D | 0 | Changes Requested |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 68/100 | D | 0 | Changes Requested |
| `src/components/love-notes/__tests__/NoteRemoval.test.tsx` | 68/100 | D | 0 | Changes Requested |
| `tests/unit/components/AdminPanel.accountData.test.tsx` | 68/100 | D | 0 | Changes Requested |
| `src/utils/__tests__/haptics.test.ts` | 69/100 | D | 1 | Blocked |
| `tests/unit/utils/dateFormat.test.ts` | 69/100 | D | 2 | Blocked |
| `tests/unit/utils/moodGrouping.test.ts` | 69/100 | D | 2 | Blocked |
| `src/components/Settings/__tests__/EventsSettings.focus.test.tsx` | 71/100 | C | 0 | Changes Requested |
| `src/components/Settings/__tests__/EventsSettings.pagination.test.tsx` | 73/100 | C | 0 | Changes Requested |
| `tests/e2e/auth/token-persistence-overlap.spec.ts` | 73/100 | C | 0 | Changes Requested |
| `src/components/PokeKissInterface/__tests__/PokeKissInterface.test.tsx` | 74/100 | C | 0 | Changes Requested |
| `src/components/Settings/__tests__/EventsSettings.lifetime.test.tsx` | 74/100 | C | 0 | Changes Requested |
| `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx` | 75/100 | C | 0 | Changes Requested |
| `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx` | 75/100 | C | 0 | Approved with Comments |
| `src/api/auth/__tests__/authServices.test.ts` | 76/100 | C | 0 | Changes Requested |
| `src/components/Settings/__tests__/AnniversarySettings.writes.test.tsx` | 76/100 | C | 0 | Approved with Comments |
| `src/hooks/__tests__/useRealtimeMessages.test.ts` | 76/100 | C | 0 | Changes Requested |
| `tests/unit/stores/loaderIdentityGuards.test.ts` | 76/100 | C | 0 | Changes Requested |
| `tests/api/couple-broadcast-authorization.spec.ts` | 77/100 | C | 0 | Changes Requested |
| `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx` | 78/100 | C | 0 | Approved with Comments |
| `src/components/Settings/__tests__/Settings.birthdayWedding.test.tsx` | 78/100 | C | 0 | Approved with Comments |
| `src/components/Settings/__tests__/Settings.displayName.test.tsx` | 78/100 | C | 0 | Approved with Comments |
| `tests/unit/App.eventsSession.test.tsx` | 78/100 | C | 0 | Changes Requested |
| `src/components/MoodTracker/__tests__/moodArrayGuards.test.tsx` | 79/100 | C | 0 | Changes Requested |
| `src/components/shared/__tests__/photoDialogsA11y.test.tsx` | 79/100 | C | 0 | Approved with Comments |
| `src/hooks/__tests__/usePartnerMood.test.ts` | 79/100 | C | 0 | Changes Requested |
| `src/services/__tests__/loveNoteImageService.test.ts` | 79/100 | C | 0 | Changes Requested |
| `src/utils/__tests__/backgroundSync.test.ts` | 79/100 | C | 0 | Changes Requested |
| `src/utils/__tests__/dateUtils.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/e2e/auth/display-name-setup.spec.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/e2e/errors/check-error-path-consistency.spec.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/e2e/navigation/theme-sweep.spec.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/e2e/notes/love-notes.spec.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/e2e/notes/notes-kit.spec.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/e2e/settings/events-persistence.spec.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/e2e/settings/events-refresh-unmount.spec.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/a11y/whiteOnColorContrast.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/api/broadcastSchemas.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/api/checkConstraintMapping.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/api/errorHandlers.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/api/moodSyncSubscription.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/config/playwrightReporting.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/services/accountDataApis.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/services/coupleSettingsService.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/services/dbSchema.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/services/eventsService.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/services/moodService.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/services/photoService.idempotency.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/services/profileService.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/services/swMoodSync.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/stores/accountDataSlices.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/stores/eventsSlice.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/stores/interactionsSlice.localCopy.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/stores/interactionsSubscription.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/stores/moodSlice.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/stores/notesSlice.localCopy.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/stores/notesSlice.offlineQueue.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/stores/notesSlice.sessionGuard.test.ts` | 79/100 | C | 0 | Changes Requested |
| `tests/unit/utils/interactionValidation.test.ts` | 79/100 | C | 0 | Changes Requested |
| `src/components/Settings/__tests__/AnniversarySettings.a11y.test.tsx` | 80/100 | B | 0 | Approved with Comments |
| `tests/unit/components/LoginScreen.callbackNotice.test.tsx` | 80/100 | B | 0 | Approved with Comments |
| `src/components/Settings/__tests__/Settings.togetherSince.test.tsx` | 82/100 | B | 0 | Approved with Comments |
| `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` | 84/100 | B | 0 | Approved with Comments |
| `src/components/love-notes/__tests__/FullScreenImageViewer.test.tsx` | 84/100 | B | 0 | Approved with Comments |
| `tests/e2e/home/events.spec.ts` | 86/100 | B | 0 | Approved with Comments |
| `tests/e2e/settings/events-crud.spec.ts` | 86/100 | B | 0 | Approved with Comments |
| `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx` | 87/100 | B | 0 | Approved with Comments |
| `src/components/PartnerMoodView/__tests__/PartnerMoodView.kit.test.tsx` | 88/100 | B | 0 | Approved with Comments |
| `tests/e2e/offline/needs-a-connection.spec.ts` | 88/100 | B | 0 | Approved with Comments |
| `tests/e2e/partner/partner-kit.spec.ts` | 88/100 | B | 0 | Approved with Comments |
| `src/components/MoodHistory/__tests__/MoodDetailModal.focus.test.tsx` | 89/100 | B | 0 | Approved with Comments |
| `src/components/MoodTracker/__tests__/MoodTracker.draftPreservation.test.tsx` | 89/100 | B | 0 | Approved with Comments |
| `src/components/Navigation/__tests__/AppNavigation.test.tsx` | 89/100 | B | 0 | Approved with Comments |
| `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx` | 89/100 | B | 0 | Approved with Comments |
| `src/components/PhotoUpload/__tests__/PhotoUpload.autoClose.test.tsx` | 89/100 | B | 0 | Approved with Comments |
| `src/components/PhotoUpload/__tests__/PhotoUpload.offline.test.tsx` | 89/100 | B | 0 | Approved with Comments |
| `src/components/PhotoUpload/__tests__/PhotoUpload.validation.test.tsx` | 89/100 | B | 0 | Approved with Comments |
| `src/components/Settings/__tests__/EventsSettings.errorIsolation.test.tsx` | 89/100 | B | 0 | Approved with Comments |
| `src/components/Settings/__tests__/Settings.kit.test.tsx` | 89/100 | B | 0 | Approved with Comments |
| `src/components/Settings/__tests__/Settings.mobileDataPhotos.test.tsx` | 89/100 | B | 0 | Approved with Comments |
| `src/components/love-notes/__tests__/FailedNoteRemoval.test.tsx` | 89/100 | B | 0 | Approved with Comments |
| `src/components/love-notes/__tests__/ImagePreview.test.tsx` | 89/100 | B | 0 | Approved with Comments |
| `src/components/shared/__tests__/kitDialogs.test.tsx` | 89/100 | B | 0 | Approved with Comments |
| `src/components/shared/__tests__/kitSurfaces.test.tsx` | 89/100 | B | 0 | Approved with Comments |
| `src/utils/__tests__/moodGrouping.test.ts` | 89/100 | B | 0 | Approved with Comments |
| `supabase/functions/upload-love-note-image/handler.test.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/api/check-constraint-error-mapping.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/api/events-wire-contract.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/api/interaction-authorization.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/account-data/account-data.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/account-data/cross-device.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/auth/login.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/home/events-read-window.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/home/home-kit.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/home/persisted-events-strip.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/offline/account-data-offline-copy.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/offline/birthdays-wedding-offline.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/offline/couple-settings-offline.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/offline/events-offline-copy.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/offline/interactions-offline-copy.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/offline/love-notes-offline-copy.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/offline/love-notes-offline-send.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/offline/mood-offline-copy.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/offline/partner-offline-copy.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/offline/photos-offline.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/partner/partner-mood.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/photos/photo-upload.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/settings/birthdays-wedding.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/settings/couple-start-date.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/settings/events-accessibility.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/settings/events-check-constraint.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/settings/events-write-failures.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/e2e/settings/settings-kit.spec.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/unit/App.localCopyRefresh.test.tsx` | 89/100 | B | 0 | Approved with Comments |
| `tests/unit/api/partnerService.check.test.tsx` | 89/100 | B | 0 | Approved with Comments |
| `tests/unit/api/supabaseClientAuthFlow.test.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/unit/components/CreateMessageForm.submitKey.test.tsx` | 89/100 | B | 0 | Approved with Comments |
| `tests/unit/services/moodNormalization.test.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/unit/services/storageSchema.test.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/unit/stores/coupleSettings.test.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/unit/stores/notesSlice.idempotency.test.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/unit/stores/persistedAnniversaries.test.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/unit/stores/persistedBlobContract.test.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/unit/stores/persistedEvents.test.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/unit/stores/persistedMoods.test.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/unit/stores/persistedSettingsThemeKeys.test.ts` | 89/100 | B | 0 | Approved with Comments |
| `tests/unit/stores/settingsSlice.initializeApp.test.ts` | 89/100 | B | 0 | Approved with Comments |
| `src/components/love-notes/__tests__/LoveNotes.realtimeStatus.test.tsx` | 97/100 | A | 0 | Approved with Comments |
| `tests/unit/api/ephemeralBroadcast.test.ts` | 98/100 | A | 0 | Approved with Comments |
| `src/components/InteractionHistory/__tests__/InteractionHistory.test.tsx` | 99/100 | A | 0 | Approved with Comments |
| `tests/e2e/auth/login-kit.spec.ts` | 99/100 | A | 0 | Approved with Comments |
| `tests/unit/services/customMessageService.ownership.test.ts` | 99/100 | A | 0 | Approved with Comments |

**Suite Average**: 90/100 (A), the mean of the per-file scores. It is informational; the suite ledger above is authoritative.

### Violation Summary by Location

All 653 scored findings, grouped by file and sorted by line.

| File | Line | Severity | Criterion | Issue | Fix |
| ---- | ---- | -------- | --------- | ----- | --- |
| `src/api/auth/__tests__/authServices.test.ts` | 102 | P2 | M2 Repeated literal payload | The Session payload {access_token, refresh_token, expires_at, user} is constructed inline three times (69, 102, 141). | Add a local makeSession(overrides) builder and use it for all three. |
| `src/api/auth/__tests__/authServices.test.ts` | 135 | P2 | M3 Multi-concern test | One test asserts the token store, the token clear, listener delivery order and the subscription's unsubscribe — four separate behaviours of onAuthStateChange. | Split into sign-in persistence, sign-out clearing, listener delivery, and unsubscribe tests. |
| `src/api/auth/__tests__/authServices.test.ts` | 176 | P1 | H3 Conditional assertion | it.each('delivers %s synchronously…') selects both the asserted subject and its expected value by ternary on the case parameter: line 176 picks which mock (`si… | Move the subject and expected value into the it.each table (e.g. [event, sideEffectName, expectedSession]) so… |
| `src/api/auth/__tests__/authServices.test.ts` | 223 | P1 | H3 Conditional assertion | it.each('starts the next token write only after a delayed %s write settles') derives firstEffect/secondEffect, firstSession/secondSession and which deferred to… | Spell the two orderings out as table rows carrying the first/second mocks and sessions explicitly, or split i… |
| `src/api/auth/__tests__/authServices.test.ts` | 290 | P1 | H3 Conditional assertion | it.each('logs a rejected %s token side effect…') selects the expected log message by ternary on the event (lines 290-292), and the asserted mock and session by… | Carry the expected message in the it.each row: ['SIGNED_OUT', '[AuthService] Failed to clear stored auth toke… |
| `src/api/auth/__tests__/authServices.test.ts` | 340 | P1 | H3 Conditional assertion | it.each('rethrows a listener error synchronously and still queues %s token persistence that %s') runs a different assertion per branch: `if (tokenOutcome === '… | Split into a 'resolves' table and a 'rejects' table, each with unconditional assertions, or put the expected … |
| `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx` | 73 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx` | 74 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx` | 87 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx` | 123 | P1 | H10 Shape-only assertion | 'sets updated_at itself, because no trigger does' asserts only that updated_at is a string (line 123) that Date.parse accepts (line 124). The value the compone… | vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(FIXED); then expect(backend.updatePayload?.updated_a… |
| `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx` | 334 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx` | 357 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx` | 372 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx` | 373 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx` | 379 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx` | 388 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx` | 389 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/InteractionHistory/__tests__/InteractionHistory.test.tsx` | 39 | P3 | L6 Magic value | 100 is the history page size the sheet requests; it appears with no name or comment. | Import or name the constant (e.g. INTERACTION_HISTORY_LIMIT) and assert against it. |
| `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx` | 42 | P2 | M3 Multi-concern test | The test asserts the page root, heading, subtitle, card, submit button, Google button, divider, contact link and both fields — the name itself enumerates four … | Split per surface (heading, card, primary, Google pill, fields) or use it.each over a surface table. |
| `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx` | 96 | P2 | M5 Low-level event dispatch | fireEvent.submit dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Submit through the user path (`await user.click(submitButton)` or `await user.keyboard('{Enter}')`); if nativ… |
| `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx` | 103 | P3 | L1 Fragile selector | The kit card is located by the Tailwind class selector '.bg-card'; a restyle renames it and the lookup silently finds another card. | Give the card a data-testid (e.g. 'login-card') and use screen.getByTestId. |
| `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx` | 124 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx` | 127 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx` | 128 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx` | 149 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx` | 152 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx` | 154 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx` | 162 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx` | 173 | P3 | L1 Fragile selector | The kit card is located by the Tailwind class selector '.bg-card'; a restyle renames it and the lookup silently finds another card. | Give the card a data-testid (e.g. 'login-card') and use screen.getByTestId. |
| `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx` | 176 | P2 | M5 Low-level event dispatch | fireEvent.submit dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Submit through the user path (`await user.click(submitButton)` or `await user.keyboard('{Enter}')`); if nativ… |
| `src/components/MoodHistory/__tests__/MoodDetailModal.focus.test.tsx` | 80 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/MoodTracker/__tests__/MoodTracker.draftPreservation.test.tsx` | 134 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/MoodTracker/__tests__/MoodTracker.draftPreservation.test.tsx` | 135 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/MoodTracker/__tests__/MoodTracker.draftPreservation.test.tsx` | 136 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/MoodTracker/__tests__/MoodTracker.draftPreservation.test.tsx` | 137 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/MoodTracker/__tests__/moodArrayGuards.test.tsx` | 274 | P3 | L1 Fragile selector | The avatar is located by the attribute selector '[aria-hidden="true"]' under a testid container, i.e. by an accessibility flag rather than identity. | Add data-testid='partner-mood-avatar' and query it. |
| `src/components/MoodTracker/__tests__/moodArrayGuards.test.tsx` | 573 | P1 | H3 Conditional assertion | it.each(displays)('%s preserves recognized values…') asserts an aria-label for 'calendar' and container text for every other kind: the branch decides what is a… | Give each display its own assertion function in the table (e.g. [kind, render, readLabel]) so the body assert… |
| `src/components/MoodTracker/__tests__/moodArrayGuards.test.tsx` | 582 | P1 | H3 Conditional assertion | it.each(displays)('%s excludes wholly invalid moods…') runs a three-way if / else-if / else chain selecting different assertions per kind, with a further neste… | Table-drive the expected observable per kind, or write one test per display surface. |
| `src/components/MoodTracker/__tests__/moodArrayGuards.test.tsx` | 585 | P3 | L1 Fragile selector | The note field is located with container.querySelector('textarea'); it is a labelled textbox. | Use screen.queryByRole('textbox') or the existing 'mood-note-input' testid. |
| `src/components/Navigation/__tests__/AppNavigation.test.tsx` | 109 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Navigation/__tests__/AppNavigation.test.tsx` | 180 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PartnerMoodView/__tests__/PartnerMoodView.kit.test.tsx` | 93 | P2 | M3 Multi-concern test | Beyond the current card and Recent moods list, the test asserts the page heading, date formats, the PokeKiss tiles' document position and the refresh button st… | Keep the card/list assertions; move heading, tile order and refresh-button state to their own tests. |
| `src/components/PartnerMoodView/__tests__/PartnerMoodView.kit.test.tsx` | 114 | P3 | L1 Fragile selector | Section headings ('Recent moods', 'Feeling right now', 'Connect with Your Partner') are located by presentation text; the markup renders them as h1/h2, so role… | Use screen.getByRole('heading', { name: 'Recent moods' }) and the queryByRole equivalent for absence. |
| `src/components/PartnerMoodView/__tests__/PartnerMoodView.kit.test.tsx` | 133 | P3 | L1 Fragile selector | Section headings ('Recent moods', 'Feeling right now', 'Connect with Your Partner') are located by presentation text; the markup renders them as h1/h2, so role… | Use screen.getByRole('heading', { name: 'Recent moods' }) and the queryByRole equivalent for absence. |
| `src/components/PartnerMoodView/__tests__/PartnerMoodView.kit.test.tsx` | 135 | P3 | L1 Fragile selector | Section headings ('Recent moods', 'Feeling right now', 'Connect with Your Partner') are located by presentation text; the markup renders them as h1/h2, so role… | Use screen.getByRole('heading', { name: 'Recent moods' }) and the queryByRole equivalent for absence. |
| `src/components/PartnerMoodView/__tests__/PartnerMoodView.kit.test.tsx` | 148 | P2 | M3 Multi-concern test | The name enumerates three behaviours (status reads Offline, refresh disabled, offline notice shown) and the test also asserts the empty state. | Split into status text, refresh control and offline notice tests. |
| `src/components/PartnerMoodView/__tests__/PartnerMoodView.kit.test.tsx` | 172 | P3 | L6 Magic value | 30 is the partner-mood read limit; nothing names or explains it. | Reference the production constant or add a named const with a comment. |
| `src/components/PartnerMoodView/__tests__/PartnerMoodView.kit.test.tsx` | 222 | P3 | L1 Fragile selector | Section headings ('Recent moods', 'Feeling right now', 'Connect with Your Partner') are located by presentation text; the markup renders them as h1/h2, so role… | Use screen.getByRole('heading', { name: 'Recent moods' }) and the queryByRole equivalent for absence. |
| `src/components/PartnerMoodView/__tests__/PartnerMoodView.kit.test.tsx` | 230 | P3 | L1 Fragile selector | Section headings ('Recent moods', 'Feeling right now', 'Connect with Your Partner') are located by presentation text; the markup renders them as h1/h2, so role… | Use screen.getByRole('heading', { name: 'Recent moods' }) and the queryByRole equivalent for absence. |
| `src/components/PartnerMoodView/__tests__/PartnerMoodView.kit.test.tsx` | 247 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx` | 70 | P2 | M3 Multi-concern test | One test asserts the heading, the count subtitle, the Upload pill's label/position/click handler and the grid's column classes. | Split into header copy, Upload pill behaviour, and grid layout tests. |
| `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx` | 83 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx` | 155 | P3 | L1 Fragile selector | The badge initial and its sr-only text are located by the attribute selector '[aria-hidden="true"]' and the class '.sr-only'. | Expose testids for the initial/sr-only spans, or assert the badge's accessible text via toHaveAccessibleName/… |
| `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx` | 156 | P3 | L1 Fragile selector | The badge initial and its sr-only text are located by the attribute selector '[aria-hidden="true"]' and the class '.sr-only'. | Expose testids for the initial/sr-only spans, or assert the badge's accessible text via toHaveAccessibleName/… |
| `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx` | 161 | P3 | L1 Fragile selector | The badge initial and its sr-only text are located by the attribute selector '[aria-hidden="true"]' and the class '.sr-only'. | Expose testids for the initial/sr-only spans, or assert the badge's accessible text via toHaveAccessibleName/… |
| `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx` | 162 | P3 | L1 Fragile selector | The badge initial and its sr-only text are located by the attribute selector '[aria-hidden="true"]' and the class '.sr-only'. | Expose testids for the initial/sr-only spans, or assert the badge's accessible text via toHaveAccessibleName/… |
| `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx` | 179 | P3 | L1 Fragile selector | The badge initial and its sr-only text are located by the attribute selector '[aria-hidden="true"]' and the class '.sr-only'. | Expose testids for the initial/sr-only spans, or assert the badge's accessible text via toHaveAccessibleName/… |
| `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx` | 199 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx` | 243 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx` | 107 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx` | 109 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx` | 111 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx` | 172 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx` | 286 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx` | 105 | P3 | L1 Fragile selector | The loading pulse/spinner is located by animation class ('.animate-pulse', '.animate-spin'). | Give the loading element role='status' or a testid and query that. |
| `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx` | 113 | P3 | L1 Fragile selector | The loading pulse/spinner is located by animation class ('.animate-pulse', '.animate-spin'). | Give the loading element role='status' or a testid and query that. |
| `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx` | 137 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx` | 152 | P3 | L1 Fragile selector | The loading pulse/spinner is located by animation class ('.animate-pulse', '.animate-spin'). | Give the loading element role='status' or a testid and query that. |
| `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx` | 192 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx` | 202 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx` | 219 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx` | 220 | P3 | L1 Fragile selector | The delete confirmation is located by its title text 'Delete Photo?'; it is a dialog named by that title (photoDialogsA11y.test.tsx:315 locates it by role). | Use screen.getByRole('dialog', { name: 'Delete Photo?' }). |
| `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx` | 229 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx` | 234 | P3 | L1 Fragile selector | The delete confirmation is located by its title text 'Delete Photo?'; it is a dialog named by that title (photoDialogsA11y.test.tsx:315 locates it by role). | Use screen.getByRole('dialog', { name: 'Delete Photo?' }). |
| `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx` | 274 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx` | 276 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx` | 281 | P3 | L1 Fragile selector | The delete confirmation is located by its title text 'Delete Photo?'; it is a dialog named by that title (photoDialogsA11y.test.tsx:315 locates it by role). | Use screen.getByRole('dialog', { name: 'Delete Photo?' }). |
| `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx` | 289 | P3 | L1 Fragile selector | The delete confirmation is located by its title text 'Delete Photo?'; it is a dialog named by that title (photoDialogsA11y.test.tsx:315 locates it by role). | Use screen.getByRole('dialog', { name: 'Delete Photo?' }). |
| `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx` | 301 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx` | 303 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 98 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 106 | P2 | M2 Repeated literal payload | The two-photo album [photo, {...photo, id: 'photo-2', caption: 'second photo'}] is constructed inline five times (106, 189, 228, 251, 299). | Hoist a const TWO_PHOTOS (or photo(n) factory as PhotoImageStates.test.tsx:39 does). |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 112 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 113 | P3 | L1 Fragile selector | The delete confirmation is located by title text 'Delete Photo?' (12 times; also 359, 365) and the Delete button's spinner by '.animate-spin'; the same file al… | Use getByRole('dialog', { name: 'Delete Photo?' }) throughout and a testid/role for the spinner. |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 115 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 128 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 143 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 144 | P3 | L1 Fragile selector | The delete confirmation is located by title text 'Delete Photo?' (12 times; also 359, 365) and the Delete button's spinner by '.animate-spin'; the same file al… | Use getByRole('dialog', { name: 'Delete Photo?' }) throughout and a testid/role for the spinner. |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 146 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 148 | P3 | L1 Fragile selector | The delete confirmation is located by title text 'Delete Photo?' (12 times; also 359, 365) and the Delete button's spinner by '.animate-spin'; the same file al… | Use getByRole('dialog', { name: 'Delete Photo?' }) throughout and a testid/role for the spinner. |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 153 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 168 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 179 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 195 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 197 | P3 | L1 Fragile selector | The delete confirmation is located by title text 'Delete Photo?' (12 times; also 359, 365) and the Delete button's spinner by '.animate-spin'; the same file al… | Use getByRole('dialog', { name: 'Delete Photo?' }) throughout and a testid/role for the spinner. |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 203 | P3 | L1 Fragile selector | The delete confirmation is located by title text 'Delete Photo?' (12 times; also 359, 365) and the Delete button's spinner by '.animate-spin'; the same file al… | Use getByRole('dialog', { name: 'Delete Photo?' }) throughout and a testid/role for the spinner. |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 215 | P3 | L1 Fragile selector | The delete confirmation is located by title text 'Delete Photo?' (12 times; also 359, 365) and the Delete button's spinner by '.animate-spin'; the same file al… | Use getByRole('dialog', { name: 'Delete Photo?' }) throughout and a testid/role for the spinner. |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 219 | P3 | L1 Fragile selector | The delete confirmation is located by title text 'Delete Photo?' (12 times; also 359, 365) and the Delete button's spinner by '.animate-spin'; the same file al… | Use getByRole('dialog', { name: 'Delete Photo?' }) throughout and a testid/role for the spinner. |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 238 | P3 | L1 Fragile selector | The delete confirmation is located by title text 'Delete Photo?' (12 times; also 359, 365) and the Delete button's spinner by '.animate-spin'; the same file al… | Use getByRole('dialog', { name: 'Delete Photo?' }) throughout and a testid/role for the spinner. |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 258 | P3 | L1 Fragile selector | The delete confirmation is located by title text 'Delete Photo?' (12 times; also 359, 365) and the Delete button's spinner by '.animate-spin'; the same file al… | Use getByRole('dialog', { name: 'Delete Photo?' }) throughout and a testid/role for the spinner. |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 341 | P3 | L1 Fragile selector | The delete confirmation is located by title text 'Delete Photo?' (12 times; also 359, 365) and the Delete button's spinner by '.animate-spin'; the same file al… | Use getByRole('dialog', { name: 'Delete Photo?' }) throughout and a testid/role for the spinner. |
| `src/components/PhotoUpload/__tests__/PhotoUpload.autoClose.test.tsx` | 79 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/PhotoUpload/__tests__/PhotoUpload.autoClose.test.tsx` | 85 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoUpload/__tests__/PhotoUpload.autoClose.test.tsx` | 129 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoUpload/__tests__/PhotoUpload.autoClose.test.tsx` | 132 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoUpload/__tests__/PhotoUpload.offline.test.tsx` | 46 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/PhotoUpload/__tests__/PhotoUpload.offline.test.tsx` | 63 | P2 | M3 Multi-concern test | Besides the offline refusal (error text, no compress/upload), the test also exercises and asserts the Retry flow back to the preview, a separate behaviour not … | Move the Retry-returns-to-preview assertions into their own test. |
| `src/components/PhotoUpload/__tests__/PhotoUpload.offline.test.tsx` | 68 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoUpload/__tests__/PhotoUpload.offline.test.tsx` | 76 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoUpload/__tests__/PhotoUpload.offline.test.tsx` | 101 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PhotoUpload/__tests__/PhotoUpload.validation.test.tsx` | 55 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/PhotoUpload/__tests__/PhotoUpload.validation.test.tsx` | 69 | P2 | M3 Multi-concern test | The name enumerates three behaviours: says why, clears the input for a re-pick, clears the error on a valid file. | One test per behaviour; a shared pick() helper already exists. |
| `src/components/PokeKissInterface/__tests__/PokeKissInterface.test.tsx` | 101 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PokeKissInterface/__tests__/PokeKissInterface.test.tsx` | 151 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PokeKissInterface/__tests__/PokeKissInterface.test.tsx` | 171 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PokeKissInterface/__tests__/PokeKissInterface.test.tsx` | 185 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PokeKissInterface/__tests__/PokeKissInterface.test.tsx` | 203 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PokeKissInterface/__tests__/PokeKissInterface.test.tsx` | 243 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PokeKissInterface/__tests__/PokeKissInterface.test.tsx` | 275 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PokeKissInterface/__tests__/PokeKissInterface.test.tsx` | 277 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PokeKissInterface/__tests__/PokeKissInterface.test.tsx` | 385 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/PokeKissInterface/__tests__/PokeKissInterface.test.tsx` | 395 | P1 | H2 Wall-clock fixture | Wall-clock fixture governing a cooldown (expiry) window: lastPokeTime is derived from the live Date.now() with no fake timers, and the component computes the r… | vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(T); seed lastPokeTime = T - 60_000; assert exactly '… |
| `src/components/PokeKissInterface/__tests__/PokeKissInterface.test.tsx` | 400 | P3 | L6 Magic value | The regex /^2[89]:\d{2}$/ encodes an unstated 30-minute cooldown minus the 60_000 ms offset set at 395. | Name the cooldown (e.g. POKE_COOLDOWN_MS) and derive the expected m:ss from it. |
| `src/components/PokeKissInterface/__tests__/PokeKissInterface.test.tsx` | 412 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` | 87 | P3 | L1 Fragile selector | Card value and clock are located with structural CSS selectors ('h3 + div', 'h3 ~ span', 'h3'); any markup reshuffle breaks every lookup. About 40 such lookups… | Add testids to the value/clock/title elements of CountdownCard (e.g. 'countdown-value', 'countdown-clock') an… |
| `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` | 88 | P3 | L1 Fragile selector | Card value and clock are located with structural CSS selectors ('h3 + div', 'h3 ~ span', 'h3'); any markup reshuffle breaks every lookup. About 40 such lookups… | Add testids to the value/clock/title elements of CountdownCard (e.g. 'countdown-value', 'countdown-clock') an… |
| `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` | 105 | P3 | L1 Fragile selector | Card value and clock are located with structural CSS selectors ('h3 + div', 'h3 ~ span', 'h3'); any markup reshuffle breaks every lookup. About 40 such lookups… | Add testids to the value/clock/title elements of CountdownCard (e.g. 'countdown-value', 'countdown-clock') an… |
| `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` | 134 | P2 | M2 Repeated literal payload | The linked coupleSettings payload {status:'linked', partnerId:'partner', relationshipStart, weddingDate} is built inline at 134 and 279 and again as LINKED at … | Declare LINKED once at file scope and spread it at 134 and 279. |
| `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` | 146 | P3 | L1 Fragile selector | Card value and clock are located with structural CSS selectors ('h3 + div', 'h3 ~ span', 'h3'); any markup reshuffle breaks every lookup. About 40 such lookups… | Add testids to the value/clock/title elements of CountdownCard (e.g. 'countdown-value', 'countdown-clock') an… |
| `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` | 147 | P3 | L1 Fragile selector | Card value and clock are located with structural CSS selectors ('h3 + div', 'h3 ~ span', 'h3'); any markup reshuffle breaks every lookup. About 40 such lookups… | Add testids to the value/clock/title elements of CountdownCard (e.g. 'countdown-value', 'countdown-clock') an… |
| `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` | 162 | P3 | L1 Fragile selector | Card value and clock are located with structural CSS selectors ('h3 + div', 'h3 ~ span', 'h3'); any markup reshuffle breaks every lookup. About 40 such lookups… | Add testids to the value/clock/title elements of CountdownCard (e.g. 'countdown-value', 'countdown-clock') an… |
| `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` | 177 | P3 | L1 Fragile selector | Card value and clock are located with structural CSS selectors ('h3 + div', 'h3 ~ span', 'h3'); any markup reshuffle breaks every lookup. About 40 such lookups… | Add testids to the value/clock/title elements of CountdownCard (e.g. 'countdown-value', 'countdown-clock') an… |
| `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` | 178 | P3 | L1 Fragile selector | Card value and clock are located with structural CSS selectors ('h3 + div', 'h3 ~ span', 'h3'); any markup reshuffle breaks every lookup. About 40 such lookups… | Add testids to the value/clock/title elements of CountdownCard (e.g. 'countdown-value', 'countdown-clock') an… |
| `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` | 188 | P3 | L1 Fragile selector | Card value and clock are located with structural CSS selectors ('h3 + div', 'h3 ~ span', 'h3'); any markup reshuffle breaks every lookup. About 40 such lookups… | Add testids to the value/clock/title elements of CountdownCard (e.g. 'countdown-value', 'countdown-clock') an… |
| `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` | 189 | P3 | L1 Fragile selector | Card value and clock are located with structural CSS selectors ('h3 + div', 'h3 ~ span', 'h3'); any markup reshuffle breaks every lookup. About 40 such lookups… | Add testids to the value/clock/title elements of CountdownCard (e.g. 'countdown-value', 'countdown-clock') an… |
| `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` | 402 | P2 | M3 Multi-concern test | The name enumerates three subjects (side-by-side layout, display-name labels, the wedding card) and each is asserted. | Split layout, labels and wedding countdown into separate tests. |
| `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` | 404 | P2 | M2 Repeated literal payload | The ownProfile payload {displayName, birthday} is constructed inline six times (404, 426, 439, 457, 479, 484). | Add an ownProfile(overrides) builder next to PARTNER/LINKED. |
| `src/components/Settings/__tests__/AnniversarySettings.a11y.test.tsx` | 74 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/AnniversarySettings.a11y.test.tsx` | 113 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/Settings/__tests__/AnniversarySettings.a11y.test.tsx` | 135 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/Settings/__tests__/AnniversarySettings.a11y.test.tsx` | 147 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/Settings/__tests__/AnniversarySettings.a11y.test.tsx` | 168 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/AnniversarySettings.a11y.test.tsx` | 185 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/AnniversarySettings.a11y.test.tsx` | 204 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/AnniversarySettings.a11y.test.tsx` | 207 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/AnniversarySettings.a11y.test.tsx` | 215 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/AnniversarySettings.a11y.test.tsx` | 236 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/AnniversarySettings.writes.test.tsx` | 62 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/AnniversarySettings.writes.test.tsx` | 63 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/AnniversarySettings.writes.test.tsx` | 71 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/AnniversarySettings.writes.test.tsx` | 73 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/AnniversarySettings.writes.test.tsx` | 90 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/AnniversarySettings.writes.test.tsx` | 92 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/AnniversarySettings.writes.test.tsx` | 94 | P3 | L1 Fragile selector | The save error is located by its full message text via findByText(OFFLINE); the error renders as an alert (AnniversarySettings.a11y.test.tsx:240 finds it by ro… | Use await screen.findByRole('alert') and assert toHaveTextContent(OFFLINE). |
| `src/components/Settings/__tests__/AnniversarySettings.writes.test.tsx` | 107 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/AnniversarySettings.writes.test.tsx` | 109 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/AnniversarySettings.writes.test.tsx` | 110 | P3 | L1 Fragile selector | The save error is located by its full message text via findByText(OFFLINE); the error renders as an alert (AnniversarySettings.a11y.test.tsx:240 finds it by ro… | Use await screen.findByRole('alert') and assert toHaveTextContent(OFFLINE). |
| `src/components/Settings/__tests__/AnniversarySettings.writes.test.tsx` | 111 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/AnniversarySettings.writes.test.tsx` | 115 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/AnniversarySettings.writes.test.tsx` | 134 | P3 | L1 Fragile selector | The save error is located by its full message text via findByText(OFFLINE); the error renders as an alert (AnniversarySettings.a11y.test.tsx:240 finds it by ro… | Use await screen.findByRole('alert') and assert toHaveTextContent(OFFLINE). |
| `src/components/Settings/__tests__/AnniversarySettings.writes.test.tsx` | 149 | P3 | L1 Fragile selector | The anniversary row is located by its label text 'First date'; it is a level-4 heading (line 171 locates it by role). | Use screen.getByRole('heading', { level: 4, name: 'First date' }). |
| `src/components/Settings/__tests__/EventsSettings.errorIsolation.test.tsx` | 182 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.errorIsolation.test.tsx` | 183 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/EventsSettings.errorIsolation.test.tsx` | 186 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/EventsSettings.errorIsolation.test.tsx` | 187 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.focus.test.tsx` | 183 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.focus.test.tsx` | 214 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/Settings/__tests__/EventsSettings.focus.test.tsx` | 231 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/Settings/__tests__/EventsSettings.focus.test.tsx` | 234 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/Settings/__tests__/EventsSettings.focus.test.tsx` | 251 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/EventsSettings.focus.test.tsx` | 252 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.focus.test.tsx` | 272 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/EventsSettings.focus.test.tsx` | 273 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/EventsSettings.focus.test.tsx` | 274 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.focus.test.tsx` | 294 | P2 | M2 Repeated literal payload | The EventWriteResult failure payload {success:false, code, error} is written inline five times (294, 322, 379, 495, 519). | Add a writeFailure(code, error) builder, as EventsSettings.lifetime.test.tsx:75 names `missing`. |
| `src/components/Settings/__tests__/EventsSettings.focus.test.tsx` | 307 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/EventsSettings.focus.test.tsx` | 319 | P2 | M3 Multi-concern test | A focus test also asserts the uncertain-save alert copy, Tab wrapping, the loading state, loadEvents call counts, the refreshed row's content and the write cou… | Keep focus assertions here; move alert copy, reload count and row content to EventsSettings.test.tsx reconcil… |
| `src/components/Settings/__tests__/EventsSettings.focus.test.tsx` | 363 | P1 | H3 Conditional assertion | it.each(['add','edit'])('focuses Refresh after an uncertain %s…'): the loading-state assertion runs only for 'add', and lines 362/368 derive the expected value… | Carry expectedLoadingVisible and expectedOpenerConnected in the each-table rows and assert both unconditional… |
| `src/components/Settings/__tests__/EventsSettings.lifetime.test.tsx` | 146 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.lifetime.test.tsx` | 147 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.lifetime.test.tsx` | 150 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.lifetime.test.tsx` | 193 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.lifetime.test.tsx` | 227 | P1 | H3 Conditional assertion | it.each(['edit','delete'])('settles a successful stale-row %s refresh') selects which element must be present by ternary on the case (the setup at 223 is terna… | Put the settled events and the expected testid in the each-table row. |
| `src/components/Settings/__tests__/EventsSettings.lifetime.test.tsx` | 244 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.lifetime.test.tsx` | 252 | P1 | H3 Conditional assertion | 'restores Retry after repeated failures…' loops over [loadFailed, loadFailed, loadOk] and an if/else inside the loop picks which three assertions run per itera… | Unroll the three iterations with their own explicit assertions, or pair each outcome with its expected assert… |
| `src/components/Settings/__tests__/EventsSettings.lifetime.test.tsx` | 288 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.lifetime.test.tsx` | 290 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.lifetime.test.tsx` | 292 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.pagination.test.tsx` | 153 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.pagination.test.tsx` | 175 | P1 | H3 Conditional assertion | it.each('uses raw continuation flags…'): the history-notice text assertion runs only when `more` is true, so the false rows assert strictly less. | Split into 'offers history' and 'offers no history' tables, each with unconditional assertions. |
| `src/components/Settings/__tests__/EventsSettings.pagination.test.tsx` | 199 | P2 | M3 Multi-concern test | The name enumerates three behaviours (keeps rows while busy, blocks duplicates, makes a deep own row editable) plus status-region ARIA and focus assertions. | Split into busy-state, duplicate-blocking and deep-row-edit tests. |
| `src/components/Settings/__tests__/EventsSettings.pagination.test.tsx` | 214 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.pagination.test.tsx` | 232 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.pagination.test.tsx` | 281 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.pagination.test.tsx` | 290 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.pagination.test.tsx` | 301 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.pagination.test.tsx` | 323 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.pagination.test.tsx` | 324 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/EventsSettings.pagination.test.tsx` | 327 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/EventsSettings.pagination.test.tsx` | 344 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 1 | P1 | H5 Oversize test file | File is 2063 lines, over the 1000-line threshold (H5 has one threshold: 1000). | Split by describe block into sibling files (the repo already does this for EventsSettings.focus/.lifetime/.pa… |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 209 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 222 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 225 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 228 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 235 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 358 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 541 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 586 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 626 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 630 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 829 | P1 | H3 Conditional assertion | describe.each(['Add','Edit']) / 'saves a whitespace-padded $name…': an if/else on mode selects whether editEvent or addEvent is asserted called (829-837); line… | Carry { writeAction, otherAction, savedId } in the describe.each row and assert against those unconditionally. |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 903 | P1 | H3 Conditional assertion | 'rejects a $name without either write or changing events': an if/else on mode asserts row text for Edit and list absence for Add. | Move the post-refusal expectation into the describe.each row, or split Add and Edit into separate tests. |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 1039 | P1 | H3 Conditional assertion | it.each('selects refresh from the %s code…') picks the expected error text by ternary on code; the table already has an offersRefresh column that could carry t… | Add an expectedError column to the it.each rows. |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 1169 | P2 | M2 Repeated literal payload | The EventWriteResult failure payload {success:false as const, code:'not-found' as const, error} is written inline six times (1169, 1193, 1235, 1273, 1585, 1655… | Add a writeFailure(code, error) builder at file scope and use it everywhere. |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 1441 | P1 | H3 Conditional assertion | it.each([true,false])('reconciles with a read when the bounded refresh contains the saved row: %s'): an if/else on hasSavedRow selects the list assertion vs th… | Two named tests (row present / row absent), or an expected-view column in the table. |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 1485 | P1 | H3 Conditional assertion | describe.each add/edit, 'keeps the form closed after refresh fails…': if/else on kind selects renderedLabels() vs list-absence assertion. | Put the expected list state in the describe.each row. |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 1493 | P1 | H3 Conditional assertion | Same test: after Retry, the 'Original event' assertion runs only for 'edit'; the 'add' run asserts nothing at this step. | Assert the add-mode state explicitly (e.g. list absent) or split the modes. |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 1522 | P1 | H3 Conditional assertion | it.each('allows a deliberate %s retry…') inside describe.each add/edit selects the expected button name by ternary (1522) and the expected call arguments by te… | Carry submitLabel and expectedArgs in the describe.each row. |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 1803 | P3 | L1 Fragile selector | The focus-parking panel is located with the attribute selector '[tabindex="-1"]'. | Give the panel a data-testid (e.g. 'events-form-panel') and compare document.activeElement to it. |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 1850 | P3 | L1 Fragile selector | The focus-parking panel is located with the attribute selector '[tabindex="-1"]'. | Give the panel a data-testid (e.g. 'events-form-panel') and compare document.activeElement to it. |
| `src/components/Settings/__tests__/Settings.birthdayWedding.test.tsx` | 58 | P2 | M2 Repeated literal payload | The ownProfile payload { displayName: null, birthday: null } is constructed inline four times (58, 75, 90, 106). | Name it (e.g. UNSET_PROFILE) as the file already does for LINKED. |
| `src/components/Settings/__tests__/Settings.birthdayWedding.test.tsx` | 80 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/Settings.birthdayWedding.test.tsx` | 83 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/Settings.birthdayWedding.test.tsx` | 98 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/Settings.birthdayWedding.test.tsx` | 99 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/Settings.birthdayWedding.test.tsx` | 112 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/Settings.birthdayWedding.test.tsx` | 115 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/Settings.birthdayWedding.test.tsx` | 130 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/Settings.birthdayWedding.test.tsx` | 133 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/Settings.birthdayWedding.test.tsx` | 166 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/Settings.birthdayWedding.test.tsx` | 169 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/Settings.displayName.test.tsx` | 134 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/Settings.displayName.test.tsx` | 143 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/Settings.displayName.test.tsx` | 156 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/Settings.displayName.test.tsx` | 165 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/Settings.displayName.test.tsx` | 172 | P2 | M3 Multi-concern test | Besides the row showing the saved name, the test asserts the update payload, the re-read count and Home's profile local-copy refresh (refreshLocalCopy('profile… | Move the refreshLocalCopy assertion to its own test. |
| `src/components/Settings/__tests__/Settings.displayName.test.tsx` | 175 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/Settings.displayName.test.tsx` | 176 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/Settings.displayName.test.tsx` | 182 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/Settings.displayName.test.tsx` | 200 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/Settings.displayName.test.tsx` | 201 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/Settings.displayName.test.tsx` | 211 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/Settings.kit.test.tsx` | 88 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/Settings.kit.test.tsx` | 114 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/Settings.kit.test.tsx` | 129 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/Settings.mobileDataPhotos.test.tsx` | 111 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/Settings.mobileDataPhotos.test.tsx` | 116 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/Settings.togetherSince.test.tsx` | 60 | P2 | M2 Repeated literal payload | The linked coupleSettings payload {status:'linked', partnerId:'p', relationshipStart, weddingDate:null} is written inline five times (60, 70, 80, 100, 127); Se… | Declare LINKED and spread { ...LINKED, relationshipStart }. |
| `src/components/Settings/__tests__/Settings.togetherSince.test.tsx` | 86 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/Settings.togetherSince.test.tsx` | 89 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/Settings.togetherSince.test.tsx` | 92 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/Settings.togetherSince.test.tsx` | 111 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/Settings.togetherSince.test.tsx` | 116 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/Settings.togetherSince.test.tsx` | 118 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/Settings/__tests__/Settings.togetherSince.test.tsx` | 134 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/Settings/__tests__/Settings.togetherSince.test.tsx` | 137 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/FailedNoteRemoval.test.tsx` | 137 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/FailedNoteRemoval.test.tsx` | 167 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/FailedNoteRemoval.test.tsx` | 181 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/FailedNoteRemoval.test.tsx` | 181 | P3 | L1 Fragile selector | The Cancel control is located and clicked by its presentation text; it is a button, so a role locator is available. | Use within(dialog).getByRole('button', { name: 'Cancel' }). |
| `src/components/love-notes/__tests__/FailedNoteRemoval.test.tsx` | 204 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/FailedNoteRemoval.test.tsx` | 220 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/FullScreenImageViewer.test.tsx` | 67 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/FullScreenImageViewer.test.tsx` | 81 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/FullScreenImageViewer.test.tsx` | 91 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/FullScreenImageViewer.test.tsx` | 101 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/love-notes/__tests__/FullScreenImageViewer.test.tsx` | 110 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/love-notes/__tests__/FullScreenImageViewer.test.tsx` | 111 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/love-notes/__tests__/FullScreenImageViewer.test.tsx` | 112 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/love-notes/__tests__/FullScreenImageViewer.test.tsx` | 178 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/love-notes/__tests__/ImagePreview.test.tsx` | 116 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/ImagePreview.test.tsx` | 130 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 100 | P3 | L6 Magic value | 3600000 (one hour in ms, the signed-URL lifetime) appears unnamed in the signed-URL fixtures. | Name it (SIGNED_URL_TTL_MS = 60 * 60 * 1000) once at file scope. |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 155 | P3 | L1 Fragile selector | The bubble is located by the arbitrary-value Tailwind class '.rounded-\\[20px\\]'; any radius change breaks the lookup. | Add a data-testid on the bubble (e.g. 'love-note-bubble') and query it. |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 168 | P3 | L1 Fragile selector | The bubble is located by the arbitrary-value Tailwind class '.rounded-\\[20px\\]'; any radius change breaks the lookup. | Add a data-testid on the bubble (e.g. 'love-note-bubble') and query it. |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 212 | P2 | M2 Repeated literal payload | The same image LoveNote payload {...baseMessage, image_url: 'user-123/image.jpg'} is rebuilt inline in 8 tests (212, 250, 463, 482, 697, 724, 769, 827). | Hoist a messageWithImage(overrides) factory next to baseMessage. |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 259 | P3 | L1 Fragile selector | The loading spinner is located by the animation class '.animate-spin' on the whole document. | Give the spinner role='status'/aria-label or a data-testid and locate it by that. |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 411 | P1 | H1 Hard wait | `settle()` (defined line 322 as `new Promise((resolve) => setTimeout(resolve, 10))`, real timers) is a 10ms wall-clock wait that orders the negative assertions… | Await the continuation deterministically: expose/await the settled download promise inside act(), or use vi.u… |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 427 | P1 | H1 Hard wait | Same 10ms `settle()` timer orders the negative assertions at 429-430 (cache read resolving after a new session). | Await the resolved read inside act() (await act(async () => { read.resolve(...); await read.promise; })) inst… |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 454 | P1 | H1 Hard wait | Same 10ms `settle()` timer before asserting the cache was never read or written for an optimistic preview (456-457); a slower effect would still pass. | Wait on an observable readiness signal (e.g. the preview img src via findByRole) and then assert the negative… |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 476 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 495 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 500 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 539 | P3 | L1 Fragile selector | The bubble is located by the arbitrary-value Tailwind class '.rounded-\\[20px\\]'; any radius change breaks the lookup. | Add a data-testid on the bubble (e.g. 'love-note-bubble') and query it. |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 613 | P3 | L1 Fragile selector | The bubble is located by the arbitrary-value Tailwind class '.rounded-\\[20px\\]'; any radius change breaks the lookup. | Add a data-testid on the bubble (e.g. 'love-note-bubble') and query it. |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 635 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 679 | P3 | L1 Fragile selector | Content paragraphs are found by tagName 'P' plus class 'text-base' after a catch-all queryAllByText(/./). | Put a data-testid on the text bubble and assert its absence with queryByTestId. |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 742 | P3 | L6 Magic value | 3600000 (one hour in ms, the signed-URL lifetime) appears unnamed in the signed-URL fixtures. | Name it (SIGNED_URL_TTL_MS = 60 * 60 * 1000) once at file scope. |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 746 | P1 | H1 Hard wait | 10ms real-timer sleep 'to allow any potential state updates to occur' orders the console-warning assertion at 755. | await act(async () => { resolveSignedUrl!(...); await deferredPromise; }) instead of a timed wait. |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 764 | P3 | L6 Magic value | 3600000 (one hour in ms, the signed-URL lifetime) appears unnamed in the signed-URL fixtures. | Name it (SIGNED_URL_TTL_MS = 60 * 60 * 1000) once at file scope. |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 800 | P3 | L6 Magic value | 3600000 (one hour in ms, the signed-URL lifetime) appears unnamed in the signed-URL fixtures. | Name it (SIGNED_URL_TTL_MS = 60 * 60 * 1000) once at file scope. |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 803 | P1 | H1 Hard wait | 10ms real-timer sleep orders the console-warning assertion at 812 after the retry resolves post-unmount. | Await the retry promise inside act() rather than sleeping. |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 842 | P1 | H1 Hard wait | 10ms real-timer sleep orders the console-warning assertion at 851 after the fetch rejects post-unmount. | await act(async () => { rejectSignedUrl!(err); await deferredPromise.catch(() => {}); }) instead of sleeping. |
| `src/components/love-notes/__tests__/LoveNotes.realtimeStatus.test.tsx` | 127 | P3 | L1 Fragile selector | The status dot is located by its colour class ('.bg-good'/'.bg-muted'/'.bg-danger'); the class is both the locator and the assertion, so a token rename breaks … | Give the dot a data-testid and assert its class separately. |
| `src/components/love-notes/__tests__/LoveNotes.realtimeStatus.test.tsx` | 173 | P3 | L1 Fragile selector | The status dot is located by its colour class ('.bg-good'/'.bg-muted'/'.bg-danger'); the class is both the locator and the assertion, so a token rename breaks … | Give the dot a data-testid and assert its class separately. |
| `src/components/love-notes/__tests__/LoveNotes.realtimeStatus.test.tsx` | 189 | P3 | L1 Fragile selector | The status dot is located by its colour class ('.bg-good'/'.bg-muted'/'.bg-danger'); the class is both the locator and the assertion, so a token rename breaks … | Give the dot a data-testid and assert its class separately. |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 74 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 84 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 94 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 105 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 122 | P3 | L1 Fragile selector | The hidden file input is located with the CSS attribute selector 'input[type="file"]' (and the spinner by '.animate-spin') although the component's picker has … | Add data-testid='message-input-file' (PhotoUpload already uses 'photo-upload-file-input') or a label, and use… |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 134 | P3 | L1 Fragile selector | The hidden file input is located with the CSS attribute selector 'input[type="file"]' (and the spinner by '.animate-spin') although the component's picker has … | Add data-testid='message-input-file' (PhotoUpload already uses 'photo-upload-file-input') or a label, and use… |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 137 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 153 | P3 | L1 Fragile selector | The hidden file input is located with the CSS attribute selector 'input[type="file"]' (and the spinner by '.animate-spin') although the component's picker has … | Add data-testid='message-input-file' (PhotoUpload already uses 'photo-upload-file-input') or a label, and use… |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 156 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 172 | P3 | L1 Fragile selector | The hidden file input is located with the CSS attribute selector 'input[type="file"]' (and the spinner by '.animate-spin') although the component's picker has … | Add data-testid='message-input-file' (PhotoUpload already uses 'photo-upload-file-input') or a label, and use… |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 173 | P2 | M2 Repeated literal payload | The attachment payload new File(['test'], 'photo.jpg', { type: 'image/jpeg' }) is constructed inline 9 times (173, 189, 205, 247, 319, 344, 376, 432, 509). | Add an imageFile() factory (and reuse the existing sendPictureNote-style helper for the select-image sequence… |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 175 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 188 | P3 | L1 Fragile selector | The hidden file input is located with the CSS attribute selector 'input[type="file"]' (and the spinner by '.animate-spin') although the component's picker has … | Add data-testid='message-input-file' (PhotoUpload already uses 'photo-upload-file-input') or a label, and use… |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 191 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 204 | P3 | L1 Fragile selector | The hidden file input is located with the CSS attribute selector 'input[type="file"]' (and the spinner by '.animate-spin') although the component's picker has … | Add data-testid='message-input-file' (PhotoUpload already uses 'photo-upload-file-input') or a label, and use… |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 207 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 214 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 246 | P3 | L1 Fragile selector | The hidden file input is located with the CSS attribute selector 'input[type="file"]' (and the spinner by '.animate-spin') although the component's picker has … | Add data-testid='message-input-file' (PhotoUpload already uses 'photo-upload-file-input') or a label, and use… |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 285 | P3 | L1 Fragile selector | The hidden file input is located with the CSS attribute selector 'input[type="file"]' (and the spinner by '.animate-spin') although the component's picker has … | Add data-testid='message-input-file' (PhotoUpload already uses 'photo-upload-file-input') or a label, and use… |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 292 | P3 | L1 Fragile selector | The hidden file input is located with the CSS attribute selector 'input[type="file"]' (and the spinner by '.animate-spin') although the component's picker has … | Add data-testid='message-input-file' (PhotoUpload already uses 'photo-upload-file-input') or a label, and use… |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 318 | P3 | L1 Fragile selector | The hidden file input is located with the CSS attribute selector 'input[type="file"]' (and the spinner by '.animate-spin') although the component's picker has … | Add data-testid='message-input-file' (PhotoUpload already uses 'photo-upload-file-input') or a label, and use… |
| `src/components/love-notes/__tests__/NoteRemoval.test.tsx` | 79 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/NoteRemoval.test.tsx` | 91 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/NoteRemoval.test.tsx` | 97 | P2 | M2 Repeated literal payload | The unsent-note payload {...committed, id: 'temp-1-abc', tempId: 'temp-1-abc', ...} is built inline four times (97, 103, 109, 153). | Add a tempNote(overrides) builder beside `committed`. |
| `src/components/love-notes/__tests__/NoteRemoval.test.tsx` | 113 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/NoteRemoval.test.tsx` | 180 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/NoteRemoval.test.tsx` | 180 | P3 | L1 Fragile selector | The dialog's Cancel button is located by presentation text 'Cancel' (13 times; also 344, 405, 483, 484), and the panel at 417 by the attribute selector '[tabin… | Use screen.getByRole('button', { name: 'Cancel' }) (or a 'note-remove-cancel' testid) and a testid on the foc… |
| `src/components/love-notes/__tests__/NoteRemoval.test.tsx` | 209 | P3 | L1 Fragile selector | The dialog's Cancel button is located by presentation text 'Cancel' (13 times; also 344, 405, 483, 484), and the panel at 417 by the attribute selector '[tabin… | Use screen.getByRole('button', { name: 'Cancel' }) (or a 'note-remove-cancel' testid) and a testid on the foc… |
| `src/components/love-notes/__tests__/NoteRemoval.test.tsx` | 249 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/NoteRemoval.test.tsx` | 251 | P3 | L1 Fragile selector | The dialog's Cancel button is located by presentation text 'Cancel' (13 times; also 344, 405, 483, 484), and the panel at 417 by the attribute selector '[tabin… | Use screen.getByRole('button', { name: 'Cancel' }) (or a 'note-remove-cancel' testid) and a testid on the foc… |
| `src/components/love-notes/__tests__/NoteRemoval.test.tsx` | 252 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/NoteRemoval.test.tsx` | 302 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/NoteRemoval.test.tsx` | 304 | P3 | L1 Fragile selector | The dialog's Cancel button is located by presentation text 'Cancel' (13 times; also 344, 405, 483, 484), and the panel at 417 by the attribute selector '[tabin… | Use screen.getByRole('button', { name: 'Cancel' }) (or a 'note-remove-cancel' testid) and a testid on the foc… |
| `src/components/love-notes/__tests__/NoteRemoval.test.tsx` | 305 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/NoteRemoval.test.tsx` | 338 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/NoteRemoval.test.tsx` | 340 | P3 | L1 Fragile selector | The dialog's Cancel button is located by presentation text 'Cancel' (13 times; also 344, 405, 483, 484), and the panel at 417 by the attribute selector '[tabin… | Use screen.getByRole('button', { name: 'Cancel' }) (or a 'note-remove-cancel' testid) and a testid on the foc… |
| `src/components/love-notes/__tests__/NoteRemoval.test.tsx` | 341 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/love-notes/__tests__/NoteRemoval.test.tsx` | 341 | P3 | L1 Fragile selector | The dialog's Cancel button is located by presentation text 'Cancel' (13 times; also 344, 405, 483, 484), and the panel at 417 by the attribute selector '[tabin… | Use screen.getByRole('button', { name: 'Cancel' }) (or a 'note-remove-cancel' testid) and a testid on the foc… |
| `src/components/love-notes/__tests__/NoteRemoval.test.tsx` | 360 | P3 | L1 Fragile selector | The dialog's Cancel button is located by presentation text 'Cancel' (13 times; also 344, 405, 483, 484), and the panel at 417 by the attribute selector '[tabin… | Use screen.getByRole('button', { name: 'Cancel' }) (or a 'note-remove-cancel' testid) and a testid on the foc… |
| `src/components/love-notes/__tests__/NoteRemoval.test.tsx` | 364 | P3 | L1 Fragile selector | The dialog's Cancel button is located by presentation text 'Cancel' (13 times; also 344, 405, 483, 484), and the panel at 417 by the attribute selector '[tabin… | Use screen.getByRole('button', { name: 'Cancel' }) (or a 'note-remove-cancel' testid) and a testid on the foc… |
| `src/components/love-notes/__tests__/NoteRemoval.test.tsx` | 378 | P3 | L1 Fragile selector | The dialog's Cancel button is located by presentation text 'Cancel' (13 times; also 344, 405, 483, 484), and the panel at 417 by the attribute selector '[tabin… | Use screen.getByRole('button', { name: 'Cancel' }) (or a 'note-remove-cancel' testid) and a testid on the foc… |
| `src/components/love-notes/__tests__/NoteRemoval.test.tsx` | 417 | P3 | L1 Fragile selector | The dialog's Cancel button is located by presentation text 'Cancel' (13 times; also 344, 405, 483, 484), and the panel at 417 by the attribute selector '[tabin… | Use screen.getByRole('button', { name: 'Cancel' }) (or a 'note-remove-cancel' testid) and a testid on the foc… |
| `src/components/shared/__tests__/kitDialogs.test.tsx` | 107 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/shared/__tests__/kitSurfaces.test.tsx` | 135 | P3 | L1 Fragile selector | The status dot is located as the first 'span' under the banner (tag selector); adding any span before it changes what is asserted. | Give the dot a data-testid and query it. |
| `src/components/shared/__tests__/kitSurfaces.test.tsx` | 150 | P3 | L1 Fragile selector | The status dot is located as the first 'span' under the banner (tag selector); adding any span before it changes what is asserted. | Give the dot a data-testid and query it. |
| `src/components/shared/__tests__/kitSurfaces.test.tsx` | 160 | P3 | L1 Fragile selector | The status dot is located as the first 'span' under the banner (tag selector); adding any span before it changes what is asserted. | Give the dot a data-testid and query it. |
| `src/components/shared/__tests__/kitSurfaces.test.tsx` | 252 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/shared/__tests__/kitSurfaces.test.tsx` | 306 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/shared/__tests__/kitSurfaces.test.tsx` | 342 | P2 | M5 Low-level event dispatch | fireEvent.submit dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Submit through the user path (`await user.click(submitButton)` or `await user.keyboard('{Enter}')`); if nativ… |
| `src/components/shared/__tests__/photoDialogsA11y.test.tsx` | 90 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/shared/__tests__/photoDialogsA11y.test.tsx` | 141 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/shared/__tests__/photoDialogsA11y.test.tsx` | 152 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/shared/__tests__/photoDialogsA11y.test.tsx` | 155 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/shared/__tests__/photoDialogsA11y.test.tsx` | 167 | P2 | M5 Low-level event dispatch | fireEvent.change dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, … | Replace with `await user.type(...)`/`await user.clear(...)` (or `await user.upload(input, file)` for a file i… |
| `src/components/shared/__tests__/photoDialogsA11y.test.tsx` | 182 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/shared/__tests__/photoDialogsA11y.test.tsx` | 189 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/shared/__tests__/photoDialogsA11y.test.tsx` | 202 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/shared/__tests__/photoDialogsA11y.test.tsx` | 208 | P2 | M5 Low-level event dispatch | fireEvent.keyDown dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer,… | Replace with `await user.keyboard('{Escape}')` / `await user.tab()` from `userEvent.setup()`, fired from the … |
| `src/components/shared/__tests__/photoDialogsA11y.test.tsx` | 218 | P2 | M5 Low-level event dispatch | fireEvent.click dispatches a raw event although @testing-library/user-event 14.6.7 is a project dependency, so the real interaction sequence (focus, pointer, i… | Replace with `await user.click(...)` from `userEvent.setup()` so pointer/focus events run in the real order. |
| `src/components/shared/__tests__/photoDialogsA11y.test.tsx` | 327 | P3 | L6 Magic value | Eleven comma-separated tags exceed an unstated tag limit (10); neither the limit nor the reason for 11 is named. | Build the value from a named MAX_TAGS constant, e.g. Array.from({ length: MAX_TAGS + 1 }, ...). |
| `src/hooks/__tests__/usePartnerMood.test.ts` | 28 | P2 | M2 Repeated literal payload | The partner mood record {id, user_id, mood_type, note, created_at, updated_at} is constructed inline five times (28, 76, 85, 121, 130). | Add a moodRecord(overrides) factory (moodArrayGuards.test.tsx:145 has one). |
| `src/hooks/__tests__/usePartnerMood.test.ts` | 161 | P1 | H1 Hard wait | 'does not update mood when broadcast is from different user' sleeps 100ms of real time ('Wait a bit to ensure it doesn't update') before the negative assertion… | Invoke broadcastCallback inside act() and assert immediately, or flush with await act(async () => {}). |
| `src/hooks/__tests__/useRealtimeMessages.test.ts` | 1 | P1 | H5 Oversize test file | File is 1522 lines, over the 1000-line threshold (H5 has one threshold: 1000). | Split by describe block into sibling files (the repo already does this for EventsSettings.focus/.lifetime/.pa… |
| `src/hooks/__tests__/useRealtimeMessages.test.ts` | 162 | P1 | H4 Unreset shared state | The module-level `supabase.channel` mock (from the vi.mock factory at line 42, whose default channel pushes 'subscribe' onto mocks.order and reports SUBSCRIBED… | Reset the factory implementation between tests: call `vi.mocked(supabase.channel).mockReset()` (or `vi.resetA… |
| `src/hooks/__tests__/useRealtimeMessages.test.ts` | 422 | P1 | H1 Hard wait | 'should not subscribe when enabled is false' sleeps 50ms real time before asserting supabase.channel was never called. The same file already uses fake timers a… | vi.useFakeTimers(); await act(async () => { renderHook(...); await vi.runOnlyPendingTimersAsync(); }); then a… |
| `src/hooks/__tests__/useRealtimeMessages.test.ts` | 437 | P1 | H1 Hard wait | 'should not subscribe when user is not authenticated' sleeps 50ms real time before the negative channel assertion. | Drive the hook under fake timers and flush pending timers/microtasks inside act() before asserting. |
| `src/hooks/__tests__/useRealtimeMessages.test.ts` | 815 | P2 | M3 Multi-concern test | Named for re-installing the token before a retry, the test also asserts the status callback is handed back, no partner re-resolve, the snapshot refresh on SUBS… | Split each contract (token order, callback hand-back, snapshot refresh, counter reset) into its own test. |
| `src/hooks/__tests__/useRealtimeMessages.test.ts` | 1048 | P2 | M3 Multi-concern test | Named 'attempts no join when the retry token install rejects', it also asserts the channel is not released, the error is logged, no timer revives it, a later C… | Split no-join/no-release, logging, later recovery and unhandled-rejection checks. |
| `src/services/__tests__/loveNoteImageService.test.ts` | 165 | P1 | H4 Unreset shared state | The module-level `imageCompressionService.validateImageFile` mock (factory default `() => ({ valid: true })`, line 74) is set to `{ valid: false, ... }` in thi… | Restore factory defaults in beforeEach with `vi.resetAllMocks()` (or `mockReset()` on this mock) and drop the… |
| `src/services/__tests__/loveNoteImageService.test.ts` | 185 | P1 | H4 Unreset shared state | The module-level `supabase.auth.getSession` mock (factory default resolves a session with access_token 'mock-token-123', lines 51-59) is set to resolve a null … | Reset getSession to its factory default in beforeEach (`vi.mocked(supabase.auth.getSession).mockReset()` or `… |
| `src/services/__tests__/loveNoteImageService.test.ts` | 199 | P2 | M2 Repeated literal payload | The Edge Function error response {ok:false, status, json: () => Promise.resolve({error, message})} is constructed inline six times (199, 223, 247, 271, 295, 35… | Add an errorResponse(status, body) builder beside createSessionResponse. |
| `src/utils/__tests__/backgroundSync.test.ts` | 205 | P2 | M2 Repeated literal payload | The service-worker message payload {data:{type:'BACKGROUND_SYNC_COMPLETED', successCount, failCount}} is constructed inline three times (205, 284, 368). | Add a syncCompletedEvent(successCount, failCount) builder. |
| `src/utils/__tests__/backgroundSync.test.ts` | 351 | P2 | M6 Unawaited async | registerBackgroundSync (declared `async ... : Promise<void>` in src/utils/backgroundSync.ts:28) is called and its promise is neither awaited nor returned. The … | Keep the promise and assert its state instead of discarding it, e.g. `const pending = registerBackgroundSync(… |
| `src/utils/__tests__/backgroundSync.test.ts` | 354 | P1 | H1 Hard wait | 'should not resolve registerBackgroundSync when service worker never becomes ready' sleeps 50ms real time ('Give microtasks a chance to flush') before assertin… | A microtask flush needs no timer: await Promise.resolve() a few times or await vi.waitFor on a positive signa… |
| `src/utils/__tests__/dateUtils.test.ts` | 40 | P3 | L6 Magic value | 86400000 (ms per day) is an unnamed literal. | Name it DAY_MS (or reuse one from the source) at file scope. |
| `src/utils/__tests__/dateUtils.test.ts` | 53 | P1 | H2 Wall-clock fixture | isJustNow's 5-minute freshness window (a TTL-style boundary) is fed fixtures derived from the live clock with no fake timers or setSystemTime in this describe … | vi.useFakeTimers(); vi.setSystemTime(T); test T-4:59 (true), T-5:00 and T-5:01 (false). |
| `src/utils/__tests__/haptics.test.ts` | 156 | P0 | C3 Tautological assertion | Compares two test-local literals (saveDuration = 50, selectionDuration = 15, lines 145-146): 50 > 15 can never fail and says nothing about the SUT. The test's … | Delete the line, or compare the durations the SUT actually passed: expect(vibrateMock.mock.calls[0][0]).toBeG… |
| `src/utils/__tests__/haptics.test.ts` | 169 | P1 | H10 Shape-only assertion | 'error haptic has distinctive pattern different from success' asserts only typeof saveCall === 'number' (169) and Array.isArray(errorCall) (170). Both values a… | expect(saveCall).toBe(50); expect(errorCall).toEqual([100, 50, 100]); expect(errorCall).not.toEqual(saveCall). |
| `src/utils/__tests__/moodGrouping.test.ts` | 8 | P3 | L6 Magic value | 86400000 (ms per day) is repeated as an unnamed literal. | Name it DAY_MS once at file scope. |
| `src/utils/__tests__/moodGrouping.test.ts` | 11 | P2 | M2 Repeated literal payload | The SupabaseMood payload is written out in full nine times (11, 19, 27, 48, 66, 84, 107, 115, 123). | Add a mood(id, createdAt, overrides) factory, as MoodHistoryTimeline.test.tsx:23 does. |
| `src/utils/__tests__/moodGrouping.test.ts` | 63 | P3 | L6 Magic value | 86400000 (ms per day) is repeated as an unnamed literal. | Name it DAY_MS once at file scope. |
| `src/utils/__tests__/moodGrouping.test.ts` | 81 | P3 | L6 Magic value | 86400000 (ms per day) is repeated as an unnamed literal. | Name it DAY_MS once at file scope. |
| `supabase/functions/upload-love-note-image/handler.test.ts` | 196 | P2 | M4 Ungrouped suite | The file registers 26 `Deno.test` calls at top level (33 cases once the 8-case loop at line 290 is expanded) with no describe/grouping construct. The section s… | Group the cases by section with `describe`/`it` from `jsr:@std/testing/bdd`, or with `Deno.test` plus `t.step… |
| `supabase/functions/upload-love-note-image/handler.test.ts` | 554 | P2 | M3 Multi-concern test | One success test asserts the storage path, size, rate-limit body field and header, the CORS header and the stored content type — rate limiting and CORS are sep… | Move rate-limit and CORS header assertions into their own tests. |
| `supabase/functions/upload-love-note-image/handler.test.ts` | 649 | P3 | L6 Magic value | '60' is the Retry-After window in seconds; unlike RATE_LIMIT_MAX_UPLOADS it is not read from CONFIG or named. | Assert against the CONFIG window value (e.g. String(CONFIG.RATE_LIMIT_WINDOW_SECONDS)) or a named constant. |
| `tests/api/check-constraint-error-mapping.spec.ts` | 167 | P2 | M2 Repeated literal payload | The photos, love_notes and partner_requests insert bodies (167, 183, 199, 210, 221, 232) are hand-built although tests/support/factories/check-write-payloads.t… | Build them with createCheckWritePayload(table, userId, partnerId, { caption: OVER_LONG_CAPTION }) etc. |
| `tests/api/check-constraint-error-mapping.spec.ts` | 294 | P2 | M2 Repeated literal payload | The events insert body {user_id, label, event_date:'2030-01-01'} is constructed inline three times (134, 294, 328) while tests/support/factories/events.ts expo… | Build the rows with eventInsert (or a local eventBody(overrides) helper). |
| `tests/api/couple-broadcast-authorization.spec.ts` | 184 | P2 | M2 Repeated literal payload | The love-note broadcast payload { message: { id, content } } is constructed inline eight times (184, 221, 288, 298, 309, 401, 423, 442). | Add a notePayload(id, content) builder. |
| `tests/api/couple-broadcast-authorization.spec.ts` | 300 | P2 | M6 Unawaited async | log.info from @seontechnologies/playwright-utils returns Promise<void> (dist/types/log/log.d.ts:6) and is called without await or return. The step is fire-and-… | `await log.info(...)`, or use the synchronous `log.infoSync(...)` the package exports for exactly this case. |
| `tests/api/couple-broadcast-authorization.spec.ts` | 303 | P1 | H1 Hard wait | Fixed 3000ms NON_DELIVERY_GRACE_MS sleep (constant documented at line 62) before asserting the forged note was not received (304). The non-delivery rationale i… | Send a legitimate sentinel after the forged send, poll (recurse) until the sentinel arrives, then assert the … |
| `tests/api/couple-broadcast-authorization.spec.ts` | 409 | P1 | H1 Hard wait | Second fixed 3000ms grace before asserting the public eavesdropper received nothing (410). | Use a sentinel sent on the public path after the private one, and assert absence once the sentinel is observe… |
| `tests/api/couple-broadcast-authorization.spec.ts` | 425 | P2 | M6 Unawaited async | Second unawaited log.info (Promise<void>) in the same file, in the public-join test body. | `await log.info(...)` or `log.infoSync(...)`. |
| `tests/api/couple-broadcast-authorization.spec.ts` | 448 | P2 | M6 Unawaited async | Third unawaited log.info (Promise<void>) in the same file, immediately before the 3 s non-delivery grace wait. | `await log.info(...)` or `log.infoSync(...)`. |
| `tests/api/couple-broadcast-authorization.spec.ts` | 450 | P1 | H1 Hard wait | Third fixed 3000ms grace before asserting neither public injection path reached the private listener (455-458). | Follow the injections with a legitimate partner httpSend sentinel, recurse until it lands, then assert the li… |
| `tests/api/events-wire-contract.spec.ts` | 306 | P2 | M3 Multi-concern test | Besides the date round trip and column defaults (the name's two claims), the test self-tests the test-local EventRowSchema's strictness (369-380) — a different… | Move the schema-strictness checks to a unit test of the schema. |
| `tests/api/events-wire-contract.spec.ts` | 426 | P2 | M2 Repeated literal payload | Events rows are inserted as hand-built literals (254, 333, 426-463, 548-549, 701, 722) although this file already imports seedEvent and tests/support/factories… | Seed through seedEvents/eventInsert (or the coupleEvents fixture) and keep literals only for the field under … |
| `tests/api/events-wire-contract.spec.ts` | 535 | P2 | M3 Multi-concern test | Besides the outsider's empty read, the test verifies that clearOwnPairEvents leaves an outsider row alone (617-639) — a test-helper scoping concern unrelated t… | Move the cleanup-helper scoping check into its own test. |
| `tests/api/interaction-authorization.spec.ts` | 71 | P2 | M2 Repeated literal payload | Interaction insert bodies {id, type, from_user_id, to_user_id} are hand-built (71, 182, 250) although tests/support/factories/interaction-record-ownership.ts c… | Build bodies with createInteractionRecord({ from_user_id, to_user_id, type }). |
| `tests/api/interaction-authorization.spec.ts` | 135 | P2 | M3 Multi-concern test | Named for recipient viewed-only access, the test also asserts sender/outsider cannot mark viewed, the recipient cannot delete, the anon key is refused on GET/P… | Split anon access and outsider reads into their own tests; keep column immutability here. |
| `tests/e2e/account-data/account-data.spec.ts` | 118 | P2 | M1 Network-first violated | Navigates, then reads the server-refreshed favorite state (`toHaveAccessibleName('Add to favorites')`) and then clicks the heart, with no wait on the `message_… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/account-data/account-data.spec.ts` | 130 | P2 | M1 Network-first violated | Navigates, then asserts the reloaded favorite name and then reads `snapshot().currentFavorite` non-retrying, with no favorites-refresh wait registered before t… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/account-data/cross-device.spec.ts` | 36 | P2 | M3 Multi-concern test | One test asserts three unrelated subjects backed by three different tables and features: message favorites, custom messages (admin editor) and anniversaries (S… | Split into three tests (favorite / custom message / anniversary each survives into a fresh context), sharing … |
| `tests/e2e/account-data/cross-device.spec.ts` | 103 | P3 | L1 Fragile selector | Located by CSS id although the input has a <label htmlFor="anniversary-label"> (AnniversarySettings.tsx:535), so a label locator is available. | page.getByLabel('Label') |
| `tests/e2e/account-data/cross-device.spec.ts` | 104 | P3 | L1 Fragile selector | Located by CSS id although the input has a <label htmlFor="anniversary-date"> (AnniversarySettings.tsx:566). | page.getByLabel('Date') |
| `tests/e2e/account-data/cross-device.spec.ts` | 125 | P2 | M1 Network-first violated | Navigates, then asserts the custom message row that can only arrive from the server in the fresh context, with no `custom_messages` intercept or readiness sign… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/account-data/cross-device.spec.ts` | 128 | P2 | M1 Network-first violated | Navigates, then asserts the server-loaded anniversary label with no `anniversaries` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/auth/display-name-setup.spec.ts` | 130 | P2 | M1 Network-first violated | Navigates, then asserts the display-name gate, which is decided by a `users?select=display_name` read, with no wait on that read registered before the reload. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/auth/display-name-setup.spec.ts` | 196 | P2 | M1 Network-first violated | Navigates, then asserts `app-container` visible and `display-name-setup` toHaveCount(0) after the reload; the absence assertion can pass before the profile rea… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/auth/display-name-setup.spec.ts` | 295 | P2 | M1 Network-first violated | Navigates, then navigates to Settings and reads the profile-backed name row (`not.toHaveText('Loading...')`, then `field.inputValue()` non-retrying); the only … | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/auth/display-name-setup.spec.ts` | 320 | P1 | H3 Conditional assertion | The prefill assertion runs only when the field is non-empty. A prefill that stopped working entirely (always '') skips it, and the test passes. The comment exp… | Compute the expected prefill from the row's classification (chosen versus seed) and assert it unconditionally… |
| `tests/e2e/auth/display-name-setup.spec.ts` | 343 | P1 | H4 Unreset shared state | The 'Display Name Edit' test sends a real love note from this worker's pool account into the partner-linked thread, and after the reload at line 355 confirms i… | Record uniqueMessage beside `renamed` and delete that love_notes row, scoped to the worker's own pair, in the… |
| `tests/e2e/auth/display-name-setup.spec.ts` | 355 | P2 | M1 Network-first violated | Navigates, then after the reload, navigates to Notes and asserts the persisted note (the comment says only a note re-fetched from `love_notes` proves the row l… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/auth/login-kit.spec.ts` | 53 | P3 | L1 Fragile selector | The wordmark is located by presentation text while the role locator for the same h1 is already used on line 52. | const wordmark = page.getByRole('heading', { level: 1, name: 'My Love' }); |
| `tests/e2e/auth/login.spec.ts` | 78 | P2 | M6 Unawaited async | interceptNetworkCall for /auth/v1/user returns a promise that is neither awaited, stored nor returned. The route is installed by an `await page.route` inside a… | Store the promise (const call = interceptNetworkCall({...})) and await it after the triggering goto, or await… |
| `tests/e2e/auth/login.spec.ts` | 93 | P2 | M6 Unawaited async | interceptNetworkCall for /rest/v1/events returns a promise that is neither awaited, stored nor returned. The route is installed by an `await page.route` inside… | Store the promise (const call = interceptNetworkCall({...})) and await it after the triggering goto, or await… |
| `tests/e2e/auth/login.spec.ts` | 102 | P2 | M6 Unawaited async | interceptNetworkCall for /rest/v1/users?select=display_name returns a promise that is neither awaited, stored nor returned. The route is installed by an `await… | Store the promise (const call = interceptNetworkCall({...})) and await it after the triggering goto, or await… |
| `tests/e2e/auth/login.spec.ts` | 121 | P2 | M6 Unawaited async | interceptNetworkCall for seven /rest/v1/<table> GETs (loop body, one location) returns a promise that is neither awaited, stored nor returned. The route is ins… | Store the promise (const call = interceptNetworkCall({...})) and await it after the triggering goto, or await… |
| `tests/e2e/auth/token-persistence-overlap.spec.ts` | 53 | P1 | H3 Conditional assertion | In assertNativeEvidence, the close-after-commit ordering is asserted only for non-`get` dispatches, and the enclosing loop (line 42) runs over trace-derived ro… | Assert the expected dispatch list per scenario first (non-empty, with known methods), then check the ordering… |
| `tests/e2e/auth/token-persistence-overlap.spec.ts` | 59 | P1 | H3 Conditional assertion | A ternary on `evidence.scenario` selects the expected transaction-creation count. | Put the expected count in a per-scenario table. |
| `tests/e2e/auth/token-persistence-overlap.spec.ts` | 94 | P1 | H3 Conditional assertion | Token shape and value assertions run only for trace rows that carry a token. Whether any row does is never asserted. | Assert which rows must carry tokens, then check their shape unconditionally. |
| `tests/e2e/auth/token-persistence-overlap.spec.ts` | 103 | P2 | M4 Ungrouped suite | The file registers six tests, one per scenario from the top-level loop at line 102, and none of them sits inside a describe block. | Wrap the scenario loop in test.describe('Native auth token persistence', () => { ... }). |
| `tests/e2e/auth/token-persistence-overlap.spec.ts` | 136 | P1 | H3 Conditional assertion | An if/else on `scenario` selects two different assertion sets. Nested ternaries at lines 148-151 and 167-170 then select the expected actors inside the else br… | Replace the branches with a per-scenario expectation table ({ writes, older, newer, finalToken }) that one un… |
| `tests/e2e/auth/token-persistence-overlap.spec.ts` | 173 | P1 | H3 Conditional assertion | A nested ternary on `scenario` selects the expected final token. | Look up the expected finalToken from a per-scenario table. |
| `tests/e2e/errors/check-error-path-consistency.spec.ts` | 146 | P1 | H3 Conditional assertion | A ternary on `action` selects the expected request body. | Carry the expected request body in the per-action table the loop iterates. |
| `tests/e2e/errors/check-error-path-consistency.spec.ts` | 154 | P1 | H3 Conditional assertion | An if/else on `incoming` selects which buttons are asserted to remain visible. | Put the expected remaining controls in the per-action table and assert them unconditionally. |
| `tests/e2e/home/events-read-window.spec.ts` | 127 | P2 | M1 Network-first violated | Navigates, then asserts seeded server events and then several toHaveCount(0) absences with no `events` intercept or readiness signal registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/home/events-read-window.spec.ts` | 193 | P2 | M1 Network-first violated | Navigates, then asserts the seeded event cards and a toHaveCount(6) with no `events` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/home/events.spec.ts` | 90 | P2 | M1 Network-first violated | Navigates, then asserts seeded own/partner event cards, reads `allTextContents()` non-retrying, then asserts absences, with no `events` intercept registered be… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/home/events.spec.ts` | 147 | P2 | M1 Network-first violated | Navigates, then asserts the empty-state placeholder, whose presence depends on the events load settling, with no `events` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/home/events.spec.ts` | 226 | P2 | M1 Network-first violated | Navigates, then asserts the placeholder and absent past events with no `events` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/home/events.spec.ts` | 254 | P2 | M1 Network-first violated | Navigates, then asserts the seeded today-card and then reads `card.locator('h3 ~ p').count()` non-retrying, with no `events` intercept registered before the go… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/home/events.spec.ts` | 341 | P2 | M1 Network-first violated | Navigates, then asserts the first seeded card and then reads `allTextContents()` non-retrying for the ordered six, with no `events` intercept registered before… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/home/events.spec.ts` | 384 | P2 | M1 Network-first violated | Navigates, then asserts the seeded reload card before any intercept exists; the route at line 398 is registered only for the later dock navigation, not for thi… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/home/events.spec.ts` | 457 | P2 | M2 Repeated literal payload | A PostgREST error envelope { message, details, hint, code: 'XX000' } is built inline although tests/support/factories/database-error-envelope.ts exports create… | fulfillResponse: { status: 503, body: createDatabaseErrorEnvelope({ message: 'Injected events load failure', … |
| `tests/e2e/home/home-kit.spec.ts` | 47 | P2 | M1 Network-first violated | Navigates, then `openHome` waits only for `time-together`/`message-text`, then the tests read the server-backed birthday tiles and the wedding card's 'Date TBD… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/home/persisted-events-strip.spec.ts` | 78 | P2 | M1 Network-first violated | Navigates, then asserts the seeded real event card and then absence assertions with no `events` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/home/persisted-events-strip.spec.ts` | 108 | P2 | M1 Network-first violated | Navigates, then asserts `events-empty-placeholder`, which depends on the server events load, with no `events` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/navigation/theme-sweep.spec.ts` | 190 | P1 | H3 Conditional assertion | The shared `sweep` helper asserts 'no light surfaces' only when `colorScheme === 'dark'`, so the light-scheme tests never assert anything about surfaces. | Move the dark-only check into the dark tests explicitly (for example a separate `sweepDark`), so each generat… |
| `tests/e2e/navigation/theme-sweep.spec.ts` | 213 | P2 | M1 Network-first violated | Navigates, then navigates to each screen and runs the per-screen `ready` helper (a generic post-navigation helper), then screenshots and scans every rendered s… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/notes/love-notes.spec.ts` | 70 | P1 | H4 Unreset shared state | Test 4.2-E2E-003 sends a real love note into this worker pool pair's shared thread (the POST interceptor at line 65 only observes, so the insert reaches the da… | Give the note a uuid, then in a finally or afterEach delete love_notes rows with that content and from_user_i… |
| `tests/e2e/notes/notes-kit.spec.ts` | 142 | P1 | H4 Unreset shared state | The kit bubble test runs once per colour scheme, and each run sends a real love note into the worker pool pair's shared thread. The POST interceptor at line 14… | Delete the sent row in a finally or afterEach, keyed on uniqueMessage and the worker's own pair. If the test … |
| `tests/e2e/offline/account-data-offline-copy.spec.ts` | 140 | P2 | M1 Network-first violated | Navigates, then asserts the server-seeded anniversary label and polls the saved copy with no `anniversaries` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/offline/account-data-offline-copy.spec.ts` | 275 | P2 | M1 Network-first violated | Navigates, then asserts the custom message row with no `custom_messages` wait registered before the goto (the aborting routes registered at lines 264-265 fail … | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/offline/birthdays-wedding-offline.spec.ts` | 117 | P2 | M1 Network-first violated | Navigates, then polls the profile/partner/couple-settings local copies written from server reads, with no intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/offline/birthdays-wedding-offline.spec.ts` | 165 | P2 | M1 Network-first violated | Navigates, then navigates to Settings and asserts the server-held birthday value with no `users` read intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/offline/couple-settings-offline.spec.ts` | 117 | P2 | M1 Network-first violated | Navigates, then polls the store and copy for the server-seeded start date with no `couple_settings` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/offline/couple-settings-offline.spec.ts` | 167 | P2 | M1 Network-first violated | Navigates, then polls the store and asserts the date input value from `couple_settings` with no intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/offline/events-offline-copy.spec.ts` | 103 | P2 | M1 Network-first violated | Navigates, then asserts the seeded Home card and polls the events copy with no `events` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/offline/interactions-offline-copy.spec.ts` | 68 | P2 | M2 Repeated literal payload | An interactions row is hand-built for the insert although tests/support/factories/interaction-record-ownership.ts exports createInteractionRecord, documented a… | Build the row with createInteractionRecord({ from_user_id: partnerId, to_user_id: userId }) (omitting id/crea… |
| `tests/e2e/offline/interactions-offline-copy.spec.ts` | 98 | P2 | M1 Network-first violated | Navigates, then polls the interactions copy for the seeded poke with no `interactions` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/offline/interactions-offline-copy.spec.ts` | 140 | P2 | M1 Network-first violated | Navigates, then treats `savedInteractionIds` becoming non-null as the history-loaded signal and then goes offline; the start read is not intercepted before the… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/offline/love-notes-offline-copy.spec.ts` | 170 | P2 | M1 Network-first violated | Navigates, then asserts the seeded note bubbles and image with no `love_notes_visible` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/offline/love-notes-offline-copy.spec.ts` | 225 | P2 | M1 Network-first violated | Navigates, then treats the saved copy becoming non-null as the thread-loaded signal with no `love_notes_visible` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/offline/love-notes-offline-send.spec.ts` | 120 | P2 | M1 Network-first violated | Navigates, then polls `state.partner.id` (a server read) as the readiness signal before going offline, with no partner-read intercept registered before the got… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/offline/mood-offline-copy.spec.ts` | 168 | P2 | M1 Network-first violated | Navigates, then polls the IndexedDB moods store for the server backfill with no `moods` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/offline/mood-offline-copy.spec.ts` | 179 | P2 | M1 Network-first violated | Navigates, then after the reload, opens the calendar, reads `calendar-month-header` textContent non-retrying and asserts the backfilled day, with no `moods` wa… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/offline/mood-offline-copy.spec.ts` | 222 | P2 | M1 Network-first violated | Navigates, then asserts the seeded partner mood card with no `moods` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/offline/needs-a-connection.spec.ts` | 119 | P2 | M1 Network-first violated | Navigates, then waits for gallery-or-empty-state and clicks whichever upload control the loaded data produced, with no `photos` intercept registered before the… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/offline/needs-a-connection.spec.ts` | 177 | P2 | M1 Network-first violated | Navigates, then clicks the seeded photo tile in the grid directly after the goto, with no `photos` intercept or readiness signal registered first. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/offline/needs-a-connection.spec.ts` | 237 | P2 | M1 Network-first violated | Navigates, then navigates to Settings and edits the profile-backed name row; the only readiness signal is the post-navigation `not.toHaveText('Loading...')`, w… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/offline/needs-a-connection.spec.ts` | 382 | P2 | M2 Repeated literal payload | Same interactions row shape built inline, bypassing the existing createInteractionRecord factory. | createInteractionRecord({ type, from_user_id: partnerId, to_user_id: userId }). |
| `tests/e2e/offline/needs-a-connection.spec.ts` | 388 | P2 | M1 Network-first violated | Navigates, then asserts and clicks the unviewed badge produced by the seeded interaction with no `interactions` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/offline/needs-a-connection.spec.ts` | 441 | P2 | M1 Network-first violated | Navigates, then `openNotesWithPartner` polls `state.partner.id` after the goto as its readiness signal (used by three tests; the remove test then asserts a see… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/offline/partner-offline-copy.spec.ts` | 54 | P2 | M1 Network-first violated | Navigates, then waits only for the refresh button, then reads the partner heading with a non-retrying `textContent()`; the partner name comes from a server rea… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/offline/photos-offline.spec.ts` | 225 | P2 | M1 Network-first violated | Navigates, then asserts the seeded photo tiles and polls the copy with no `photos` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/offline/photos-offline.spec.ts` | 284 | P2 | M7 Excessive nesting | The test body at line 267 nests five blocks deep: addInitScript callback > proto.put function > if (image-cache) > if (!held.has) > if (held.size >= CAPACITY). | Move the QuotaExceeded IDBObjectStore shim into a named helper or fixture (e.g. installImageCacheQuota(page, … |
| `tests/e2e/offline/photos-offline.spec.ts` | 313 | P2 | M1 Network-first violated | Navigates, then asserts the seeded photo tiles with no `photos` intercept registered before the goto (the `response` listener at line 308 counts image download… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/partner/partner-kit.spec.ts` | 91 | P2 | M6 Unawaited async | interceptNetworkCall for /rest/v1/users?select=partner_id returns a promise that is neither awaited, stored nor returned. The route is installed by an `await p… | Store the promise (const call = interceptNetworkCall({...})) and await it after the triggering goto, or await… |
| `tests/e2e/partner/partner-kit.spec.ts` | 99 | P2 | M6 Unawaited async | interceptNetworkCall for /rest/v1/users?select=id returns a promise that is neither awaited, stored nor returned. The route is installed by an `await page.rout… | Store the promise (const call = interceptNetworkCall({...})) and await it after the triggering goto, or await… |
| `tests/e2e/partner/partner-kit.spec.ts` | 107 | P2 | M6 Unawaited async | interceptNetworkCall for /rest/v1/partner_requests returns a promise that is neither awaited, stored nor returned. The route is installed by an `await page.rou… | Store the promise (const call = interceptNetworkCall({...})) and await it after the triggering goto, or await… |
| `tests/e2e/partner/partner-kit.spec.ts` | 112 | P2 | M6 Unawaited async | interceptNetworkCall for /rest/v1/moods returns a promise that is neither awaited, stored nor returned. The route is installed by an `await page.route` inside … | Store the promise (const call = interceptNetworkCall({...})) and await it after the triggering goto, or await… |
| `tests/e2e/partner/partner-kit.spec.ts` | 190 | P2 | M6 Unawaited async | interceptNetworkCall for /rest/v1/users?select=partner_id returns a promise that is neither awaited, stored nor returned. The route is installed by an `await p… | Store the promise (const call = interceptNetworkCall({...})) and await it after the triggering goto, or await… |
| `tests/e2e/partner/partner-kit.spec.ts` | 198 | P2 | M6 Unawaited async | interceptNetworkCall for /rest/v1/partner_requests returns a promise that is neither awaited, stored nor returned. The route is installed by an `await page.rou… | Store the promise (const call = interceptNetworkCall({...})) and await it after the triggering goto, or await… |
| `tests/e2e/partner/partner-mood.spec.ts` | 55 | P2 | M6 Unawaited async | interceptNetworkCall for /rest/v1/users?select=partner_id returns a promise that is neither awaited, stored nor returned. The route is installed by an `await p… | Store the promise (const call = interceptNetworkCall({...})) and await it after the triggering goto, or await… |
| `tests/e2e/partner/partner-mood.spec.ts` | 63 | P2 | M6 Unawaited async | interceptNetworkCall for /rest/v1/users?select=id returns a promise that is neither awaited, stored nor returned. The route is installed by an `await page.rout… | Store the promise (const call = interceptNetworkCall({...})) and await it after the triggering goto, or await… |
| `tests/e2e/partner/partner-mood.spec.ts` | 71 | P2 | M6 Unawaited async | interceptNetworkCall for /rest/v1/partner_requests returns a promise that is neither awaited, stored nor returned. The route is installed by an `await page.rou… | Store the promise (const call = interceptNetworkCall({...})) and await it after the triggering goto, or await… |
| `tests/e2e/partner/partner-mood.spec.ts` | 80 | P2 | M6 Unawaited async | interceptNetworkCall for /rest/v1/moods returns a promise that is neither awaited, stored nor returned. The route is installed by an `await page.route` inside … | Store the promise (const call = interceptNetworkCall({...})) and await it after the triggering goto, or await… |
| `tests/e2e/photos/photo-upload.spec.ts` | 14 | P2 | M1 Network-first violated | Navigates, then waits for gallery-or-empty-state, whichever the server list produced, then clicks the matching upload control; no `photos` intercept is registe… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/photos/photo-upload.spec.ts` | 33 | P2 | M1 Network-first violated | Navigates, then same data-dependent gallery-or-empty-state interaction with no `photos` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/photos/photo-upload.spec.ts` | 88 | P2 | M1 Network-first violated | Navigates, then same data-dependent gallery-or-empty-state interaction with no `photos` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/birthdays-wedding.spec.ts` | 64 | P2 | M3 Multi-concern test | One test covers the partner's birthday (users.birthday), the wedding date (couple_settings) including clearing it back to 'Date TBD', and the live-clock layout… | Split the phone-width clock layout checks into their own test and separate the birthday and wedding-date prop… |
| `tests/e2e/settings/birthdays-wedding.spec.ts` | 82 | P2 | M1 Network-first violated | Navigates, then asserts server-derived 'Not set yet'/'Date TBD' card text with no intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/birthdays-wedding.spec.ts` | 95 | P2 | M1 Network-first violated | Navigates, then asserts the partner's server-held birthday and wedding values with no intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/birthdays-wedding.spec.ts` | 126 | P2 | M1 Network-first violated | Navigates, then polls the store and asserts countdown cards that depend on the reloaded partner and couple-settings reads, with no wait registered before the r… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/birthdays-wedding.spec.ts` | 176 | P2 | M1 Network-first violated | Navigates, then asserts the wedding card reads 'Date TBD' after the partner cleared it; a pre-load render can already show that value, and nothing registered b… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/couple-start-date.spec.ts` | 72 | P2 | M1 Network-first violated | Navigates, then asserts the start-date placeholder, which the app also shows before `couple_settings` loads, with no intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/couple-start-date.spec.ts` | 83 | P2 | M1 Network-first violated | Navigates, then asserts the server-derived 'Not set yet' value and then fills and saves the form, with no couple-settings read intercepted before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/couple-start-date.spec.ts` | 107 | P2 | M1 Network-first violated | Navigates, then polls the store for the partner's saved date after the reload with no `couple_settings` wait registered before it. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/couple-start-date.spec.ts` | 113 | P2 | M1 Network-first violated | Navigates, then asserts the date/time inputs hold the server value with no intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/events-accessibility.spec.ts` | 127 | P2 | M1 Network-first violated | Navigates, then navigates to Settings and waits for the seeded row before the axe scan, with no `events` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/events-accessibility.spec.ts` | 170 | P2 | M1 Network-first violated | Navigates, then navigates to Settings and clicks Edit on the seeded row with no `events` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/events-accessibility.spec.ts` | 225 | P2 | M1 Network-first violated | Navigates, then navigates to Settings and clicks Delete on the seeded row with no `events` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/events-accessibility.spec.ts` | 271 | P2 | M1 Network-first violated | Navigates, then asserts the empty-state Add control, which depends on the events load settling, before the axe scan, with no `events` intercept registered befo… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/events-check-constraint.spec.ts` | 143 | P2 | M1 Network-first violated | Navigates, then asserts `events-settings-empty`, which depends on the events load, with no read intercept registered before the goto (the POST stub is only reg… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/events-crud.spec.ts` | 114 | P2 | M1 Network-first violated | Navigates, then asserts the Settings empty state that depends on its own events load, with no `events` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/events-crud.spec.ts` | 250 | P2 | M1 Network-first violated | Navigates, then asserts the seeded row after the deep-link reload, and then `events-settings-empty` toHaveCount(0), with no `events` wait registered before the… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/events-crud.spec.ts` | 289 | P2 | M1 Network-first violated | Navigates, then asserts the seeded Home card before the route at line 303 is installed; the first load itself is not intercepted. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/events-crud.spec.ts` | 406 | P2 | M1 Network-first violated | Navigates, then asserts the witness card and then absent past-event cards with no `events` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/events-crud.spec.ts` | 437 | P2 | M1 Network-first violated | Navigates, then asserts the partner's seeded row and the absence of its Edit/Delete controls with no `events` intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/events-crud.spec.ts` | 462 | P2 | M1 Network-first violated | Navigates, then asserts `events-settings-empty` with no `events` read intercept registered before the goto (only the later POST is stubbed). | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/events-crud.spec.ts` | 475 | P2 | M2 Repeated literal payload | Inline PostgREST error envelope { message: 'Injected create failure', details: '', hint: '', code: 'XX000' } bypasses the existing createDatabaseErrorEnvelope … | Use createDatabaseErrorEnvelope({ message: 'Injected create failure', details: '', hint: '' }) from tests/sup… |
| `tests/e2e/settings/events-history-pagination.spec.ts` | 13 | P2 | M1 Network-first violated | Navigates, then `openSettings` (used by five tests) waits for `aria-busy='false'` after the goto; that is also the region's state before the first load starts,… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/events-history-pagination.spec.ts` | 39 | P1 | H3 Conditional assertion | In the `submitEvent` helper, a ternary on `method` selects the expected status. | Pass the expected status from the caller, or use a const map { POST: 201, PATCH: 200 }. |
| `tests/e2e/settings/events-history-pagination.spec.ts` | 55 | P2 | M4 Ungrouped suite | The file declares six tests at top level with no describe grouping: lines 55, 93, 139 and 189, plus two from the loop at line 125. | Group the tests under test.describe('Settings events history pagination', ...). The file-level beforeEach can… |
| `tests/e2e/settings/events-history-pagination.spec.ts` | 60 | P3 | L6 Magic value | 51 is 'one more past row than the 50-row history window' but is unnamed and uncommented; the file never names the page size it depends on (events-read-window.s… | const HISTORY_PAGE_SIZE = 50; ...history(HISTORY_PAGE_SIZE + 1) |
| `tests/e2e/settings/events-history-pagination.spec.ts` | 64 | P3 | L6 Magic value | -500 days encodes 'outside the loaded history window' with no name or comment (also -1000 at line 98). | Name the offset (e.g. BEYOND_FIRST_WINDOW_DAYS) and say why it is out of range. |
| `tests/e2e/settings/events-history-pagination.spec.ts` | 66 | P3 | L6 Magic value | Expected row count 51 (page size + the upcoming survivor) is an unexplained derived literal. | toHaveCount(HISTORY_PAGE_SIZE + 1) |
| `tests/e2e/settings/events-history-pagination.spec.ts` | 70 | P3 | L6 Magic value | 52 (all seeded rows) is an unexplained derived literal; it recurs at lines 81, 109 and 119. | Use seeded.length or a named total. |
| `tests/e2e/settings/events-history-pagination.spec.ts` | 78 | P2 | M1 Network-first violated | Navigates, then asserts `toHaveCount(51)` and an absent row after the reload with no `events` wait registered before it. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/events-history-pagination.spec.ts` | 106 | P2 | M1 Network-first violated | Navigates, then asserts `toHaveCount(50)` and an absent row after the reload with no `events` wait registered before it. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/events-history-pagination.spec.ts` | 107 | P3 | L6 Magic value | 50 is the history page size, unnamed (also line 118). | toHaveCount(HISTORY_PAGE_SIZE) |
| `tests/e2e/settings/events-history-pagination.spec.ts` | 117 | P2 | M1 Network-first violated | Navigates, then asserts `toHaveCount(50)` after the reload and then clicks load-more, with no `events` wait registered before the reload. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/events-history-pagination.spec.ts` | 129 | P1 | H3 Conditional assertion | In the generated `size` tests, an if/else on `size` selects which assertion runs (the empty state or the row count). | Generate two explicit tests, or put the expected locator and count in the loop table. |
| `tests/e2e/settings/events-history-pagination.spec.ts` | 139 | P2 | M3 Multi-concern test | Asserts Settings pagination ordering across tied timestamps, per-owner edit-control visibility (lines 166-169), and Home's six-card cap - three unrelated subje… | Move the edit-control ownership check and the Home six-card cap into their own tests; keep this one on orderi… |
| `tests/e2e/settings/events-history-pagination.spec.ts` | 157 | P3 | L6 Magic value | 100 (two 50-row windows) and the following 200/208 counts are unnamed derived literals. | Derive from HISTORY_PAGE_SIZE and specs.length. |
| `tests/e2e/settings/events-history-pagination.spec.ts` | 168 | P1 | H3 Conditional assertion | A ternary on ownership selects the expected edit-control count for each row. | Assert known rows explicitly: the self-owned seeded row has one edit control and the partner row has zero. |
| `tests/e2e/settings/events-persistence.spec.ts` | 123 | P1 | H3 Conditional assertion | In `addEventThroughForm`, the radio-checked assertion (line 127) runs only when the caller passes an icon, so control flow decides whether it runs. | Split the icon selection into its own helper that always asserts, and call it explicitly from the test that p… |
| `tests/e2e/settings/events-persistence.spec.ts` | 187 | P2 | M1 Network-first violated | Navigates, then asserts the reloaded row's server-mapped date and icon with no `events` intercept registered before the reload (the file header says the list '… | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/events-persistence.spec.ts` | 263 | P2 | M1 Network-first violated | Navigates, then asserts `toHaveCount(3)` and the server ordering after the reload with no `events` intercept registered before it. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/events-refresh-unmount.spec.ts` | 189 | P1 | H3 Conditional assertion | In the generated success/failure tests, a ternary on `outcome` selects the expected completion statuses. | Carry the expected statuses in the loop table (for example { outcome, statuses, ids, error }). |
| `tests/e2e/settings/events-refresh-unmount.spec.ts` | 192 | P1 | H3 Conditional assertion | Ternaries on `outcome` select the expected settled `ids` and `error` (lines 192 and 194). | Read the expected settled snapshot from the loop's table. |
| `tests/e2e/settings/events-write-failures.spec.ts` | 119 | P2 | M1 Network-first violated | Navigates, then navigates to Settings and acts on the seeded row with no `events` read intercept registered before the goto (only the later PATCH is stubbed). | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/events-write-failures.spec.ts` | 177 | P2 | M1 Network-first violated | Navigates, then navigates to Settings and acts on the seeded row with no `events` read intercept registered before the goto (only the later DELETE is stubbed). | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/events-write-failures.spec.ts` | 229 | P2 | M1 Network-first violated | Navigates, then asserts `events-settings-empty` and clicks its Add control with no `events` read intercept registered before the goto. | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/e2e/settings/settings-kit.spec.ts` | 29 | P2 | M1 Network-first violated | Navigates, then `openSettings` then measures horizontal overflow 'once the events list has settled' using `events-settings-loading` toHaveCount(0), which also … | Arm the read before navigating (const read = interceptNetworkCall({ method: 'GET', url: '**/rest/v1/<table>*'… |
| `tests/unit/App.eventsSession.test.tsx` | 431 | P1 | H3 Conditional assertion | In `it.each([true, false])`, an if/else on `hasDisplayName` selects which UI assertions run. | Split into two named tests, or put the expected visible testid in the each-table. |
| `tests/unit/App.eventsSession.test.tsx` | 439 | P1 | H3 Conditional assertion | The final settled-state assertion runs only when `hasDisplayName` is true. The `false` variant asserts nothing after the load resolves. | Assert the expected post-resolve state for both variants, for example that the setup modal is still shown for… |
| `tests/unit/App.eventsSession.test.tsx` | 460 | P1 | H3 Conditional assertion | A ternary on `notified` selects the expected `userId`. | Move the expected userId into the it.each table. |
| `tests/unit/App.eventsSession.test.tsx` | 463 | P1 | H3 Conditional assertion | An if/else on `notified` selects which screen is asserted. | Split the notified and not-notified cases into two tests, or put the expected screen in the each-table. |
| `tests/unit/App.eventsSession.test.tsx` | 701 | P2 | M5 Low-level event dispatch | fireEvent.click used while user-event is a project dependency. | await userEvent.setup().click(screen.getByText('Set your display name')); |
| `tests/unit/App.localCopyRefresh.test.tsx` | 256 | P2 | M5 Low-level event dispatch | HTMLElement.click() is a raw click dispatch that skips the pointer/focus sequence user-event would drive. | await userEvent.setup().click(gate); |
| `tests/unit/a11y/whiteOnColorContrast.test.ts` | 643 | P1 | H3 Conditional assertion | The test 'keeps the allowlist honest' asserts only inside loops over `KNOWN_BELOW_FLOOR` (line 643) and `KNOWN_GRADIENT_BELOW_FLOOR` (line 657). Both are empty… | Assert the allowlist state directly, for example `expect(failingByKey).toEqual(new Map([...KNOWN_BELOW_FLOOR]… |
| `tests/unit/api/broadcastSchemas.test.ts` | 48 | P1 | H10 Shape-only assertion | The test 'accepts content at both ends of the DB range' asserts only `not.toBeNull()` for both payloads (lines 48 and 49). A parser that accepted the note but … | Assert `toMatchObject({ content: 'x' })` and `toMatchObject({ content: 'x'.repeat(1000) })`. |
| `tests/unit/api/checkConstraintMapping.test.ts` | 285 | P1 | H3 Conditional assertion | Inside `describe.each(ADOPTERS)`, an if/else on `module` selects which assertions run. The eventsService case checks the EventWriteError wrapper, and the other… | Put the expected wrapper shape in the ADOPTERS table (for example `wraps: true \| false`), or split the event… |
| `tests/unit/api/ephemeralBroadcast.test.ts` | 291 | P3 | L6 Magic value | 15_000 is BROADCAST_TIMEOUT_MS (src/api/ephemeralBroadcast.ts:77) restated as an unnamed literal with no comment; a change to the production constant fails her… | Import BROADCAST_TIMEOUT_MS (or name a local constant with a comment) and assert toEqual([BROADCAST_TIMEOUT_M… |
| `tests/unit/api/ephemeralBroadcast.test.ts` | 515 | P3 | L6 Magic value | 16_000 means 'just past the broadcast timeout' but is unnamed and uncommented. | await vi.advanceTimersByTimeAsync(BROADCAST_TIMEOUT_MS + 1_000); |
| `tests/unit/api/errorHandlers.test.ts` | 218 | P1 | H3 Conditional assertion | A ternary on the `context` parameter selects the expected message prefix. | Put the expected string in the it.each table, e.g. `[undefined, 'Database error:   Injected create failure \n… |
| `tests/unit/api/moodSyncSubscription.test.ts` | 1 | P1 | H5 Oversize test file | File is 1134 lines, over the 1000-line threshold (wc -l). | Split by concern: channel sharing/leave ownership (lines 296-931) and the 'unsolicited CLOSED reopen' describ… |
| `tests/unit/api/moodSyncSubscription.test.ts` | 1091 | P3 | L6 Magic value | 30000 stands for 'longer than any backoff' without a name or comment. | Name it (e.g. PAST_EVERY_BACKOFF_MS) derived from the backoff schedule. |
| `tests/unit/api/moodSyncSubscription.test.ts` | 1106 | P3 | L6 Magic value | The service's reopen backoff schedule is hard-coded with no name or comment; usePhotoImage.test.ts imports its production ERROR_RETRY_DELAYS_MS instead. | Export the backoff delays from moodSyncService (or name a local RECONNECT_BACKOFF_MS with a comment citing th… |
| `tests/unit/api/partnerService.check.test.tsx` | 100 | P2 | M5 Low-level event dispatch | fireEvent.click used while @testing-library/user-event 14.6.7 is a project dependency. | const user = userEvent.setup(); await user.click(screen.getByRole('button', { name: button })); |
| `tests/unit/api/partnerService.check.test.tsx` | 108 | P2 | M5 Low-level event dispatch | fireEvent.click used while user-event is a project dependency. | await user.click(...) via userEvent.setup(). |
| `tests/unit/api/partnerService.check.test.tsx` | 116 | P2 | M5 Low-level event dispatch | fireEvent.click used while user-event is a project dependency. | await user.click(...) via userEvent.setup(). |
| `tests/unit/api/partnerService.check.test.tsx` | 149 | P2 | M5 Low-level event dispatch | fireEvent.click used while user-event is a project dependency. | await user.click(...) via userEvent.setup(). |
| `tests/unit/api/supabaseClientAuthFlow.test.ts` | 398 | P2 | M2 Repeated literal payload | The GoTrue invalid_grant 400 response (new Response(JSON.stringify({ error: 'invalid_grant', ... }), { status: 400, headers: { 'Content-Type': 'application/jso… | Extract a local factory, e.g. invalidGrantResponse(description = 'Invalid code'), and a pkceExchange(response… |
| `tests/unit/components/AdminPanel.accountData.test.tsx` | 119 | P2 | M3 Multi-concern test | Besides UI list isolation and preview removal (the named subject), the test asserts on-disk message-data deletion per account on sign-out (lines 130-134, CAP-7… | Split the on-disk copy deletion and the server-refresh de-duplication into their own tests. |
| `tests/unit/components/AdminPanel.accountData.test.tsx` | 122 | P2 | M5 Low-level event dispatch | fireEvent.click used while user-event is a project dependency. The file has 26 fireEvent.click/change calls in total; the first 10 are listed (cap), the rest a… | Create const user = userEvent.setup() per test and replace fireEvent.click/change with user.click/user.type/u… |
| `tests/unit/components/AdminPanel.accountData.test.tsx` | 123 | P1 | H3 Conditional assertion | A ternary on the `dialog` parameter selects the expected testid. | Use `it.each([['edit', 'admin-edit-form'], ['delete', 'admin-delete-dialog']])` and assert the table value. |
| `tests/unit/components/AdminPanel.accountData.test.tsx` | 159 | P2 | M5 Low-level event dispatch | fireEvent.click used while user-event is a project dependency. | await user.click(...). |
| `tests/unit/components/AdminPanel.accountData.test.tsx` | 160 | P2 | M5 Low-level event dispatch | fireEvent.click used while user-event is a project dependency. | await user.click(...). |
| `tests/unit/components/AdminPanel.accountData.test.tsx` | 161 | P2 | M5 Low-level event dispatch | fireEvent.click used while user-event is a project dependency (the duplicate-submit guard is better exercised with real pointer events). | await user.click(...). |
| `tests/unit/components/AdminPanel.accountData.test.tsx` | 162 | P2 | M5 Low-level event dispatch | fireEvent.click used while user-event is a project dependency. | await user.click(...). |
| `tests/unit/components/AdminPanel.accountData.test.tsx` | 163 | P2 | M5 Low-level event dispatch | fireEvent.click used while user-event is a project dependency. | await user.click(...). |
| `tests/unit/components/AdminPanel.accountData.test.tsx` | 180 | P2 | M5 Low-level event dispatch | fireEvent.click used while user-event is a project dependency. | await user.click(...). |
| `tests/unit/components/AdminPanel.accountData.test.tsx` | 181 | P2 | M5 Low-level event dispatch | fireEvent.click used while user-event is a project dependency. | await user.click(...). |
| `tests/unit/components/AdminPanel.accountData.test.tsx` | 186 | P2 | M5 Low-level event dispatch | fireEvent.click used while user-event is a project dependency. | await user.click(...). |
| `tests/unit/components/AdminPanel.accountData.test.tsx` | 195 | P2 | M5 Low-level event dispatch | fireEvent.click used while user-event is a project dependency. (10th instance listed; 16 more in this file.) | await user.click(...). |
| `tests/unit/components/AdminPanel.accountData.test.tsx` | 200 | P1 | H10 Shape-only assertion | In 'allows cancellation after a failed delete without removing the row', the only assertion on a SUT-produced value is `toBeDefined()` on the saved row. The ot… | Assert the row's content, e.g. `expect(await diskRow(aId)).toMatchObject({ text: 'Account A message', serverI… |
| `tests/unit/components/CreateMessageForm.submitKey.test.tsx` | 45 | P2 | M5 Low-level event dispatch | The type() helper uses fireEvent.change, which sets the value without the keystroke sequence, while user-event is a project dependency. | await user.clear(field); await user.type(field, text); with const user = userEvent.setup(). |
| `tests/unit/components/CreateMessageForm.submitKey.test.tsx` | 49 | P2 | M5 Low-level event dispatch | The save() helper uses fireEvent.click while user-event is a project dependency. | await user.click(screen.getByTestId('admin-create-form-save')); |
| `tests/unit/components/LoginScreen.callbackNotice.test.tsx` | 113 | P2 | M5 Low-level event dispatch | fireEvent.change used while user-event is a project dependency. | await user.type(screen.getByLabelText(/email/i), 'someone@example.com'); |
| `tests/unit/components/LoginScreen.callbackNotice.test.tsx` | 116 | P2 | M5 Low-level event dispatch | fireEvent.change used while user-event is a project dependency. | await user.type(...). |
| `tests/unit/components/LoginScreen.callbackNotice.test.tsx` | 117 | P2 | M5 Low-level event dispatch | fireEvent.submit dispatches a submit event on the form directly, skipping the button click the user performs. | await user.click(screen.getByTestId('submit-button')); |
| `tests/unit/components/LoginScreen.callbackNotice.test.tsx` | 148 | P2 | M5 Low-level event dispatch | fireEvent.change used while user-event is a project dependency. | await user.type(...). |
| `tests/unit/components/LoginScreen.callbackNotice.test.tsx` | 151 | P2 | M5 Low-level event dispatch | fireEvent.change used while user-event is a project dependency. | await user.type(...). |
| `tests/unit/components/LoginScreen.callbackNotice.test.tsx` | 154 | P2 | M5 Low-level event dispatch | fireEvent.click used while user-event is a project dependency. | await user.click(...). |
| `tests/unit/components/LoginScreen.callbackNotice.test.tsx` | 164 | P2 | M5 Low-level event dispatch | fireEvent.click used while user-event is a project dependency. | await user.click(...). |
| `tests/unit/components/LoginScreen.callbackNotice.test.tsx` | 179 | P2 | M5 Low-level event dispatch | fireEvent.change used while user-event is a project dependency. | await user.type(...). |
| `tests/unit/components/LoginScreen.callbackNotice.test.tsx` | 182 | P2 | M5 Low-level event dispatch | fireEvent.change used while user-event is a project dependency. | await user.type(...). |
| `tests/unit/components/LoginScreen.callbackNotice.test.tsx` | 183 | P2 | M5 Low-level event dispatch | fireEvent.click used while user-event is a project dependency. | await user.click(...). |
| `tests/unit/config/playwrightReporting.test.ts` | 35 | P1 | H3 Conditional assertion | A ternary on `flag` builds the expected reporter list. | Put the expected reporter arrays in the it.each table (`[undefined, base]`, `['0', base]`, `['1', [...base, [… |
| `tests/unit/config/playwrightReporting.test.ts` | 39 | P2 | M3 Multi-concern test | Named for shard-to-merge wiring, but also asserts the burn-in job's shard matrix, the removal of scripture workflows, and two pinned run ids - at least three u… | Keep shard/merge wiring here; move burn-in matrix and scripture-removal checks into separately named tests. |
| `tests/unit/config/playwrightReporting.test.ts` | 64 | P3 | L6 Magic value | An 11-digit identifier is asserted to appear in the e2e-tests job with no name or comment saying what it is or why it must stay. | Name the constant (e.g. PINNED_RUN_ID_...) with a comment linking the reason. |
| `tests/unit/config/playwrightReporting.test.ts` | 65 | P3 | L6 Magic value | Second unexplained 11-digit identifier asserted in the workflow. | Name and document it alongside line 64's value. |
| `tests/unit/services/accountDataApis.test.ts` | 103 | P2 | M2 Repeated literal payload | The anniversary input `{ date: '2024-02-14', label: 'x' }` is built inline six times (lines 103, 104, 131, 148, 188, 198) with no factory. | Add a file-level `anniversaryInput(overrides)` builder beside `anniversaryRow`/`customRow` and use it in ever… |
| `tests/unit/services/accountDataApis.test.ts` | 144 | P1 | H10 Shape-only assertion | '%s carries a timeout signal' (9 cases) asserts only the class of the signal passed to `abortSignal`. Any AbortSignal passes, including one with no timeout, wh… | Spy on `AbortSignal.timeout`, assert it was called with REQUEST_TIMEOUT_MS, and assert `toBe(returnedSignal)`… |
| `tests/unit/services/accountDataApis.test.ts` | 156 | P1 | H10 Shape-only assertion | '%s carries a timeout signal too' (2 cases, the creates) has the same class-only assertion. The timeout value is never constrained. | As above: assert the signal is the one `AbortSignal.timeout(REQUEST_TIMEOUT_MS)` returned. |
| `tests/unit/services/coupleSettingsService.test.ts` | 73 | P2 | M2 Repeated literal payload | The couple_settings row `{ user_a: LOW, user_b: HIGH, relationship_start, wedding_date }` is built inline six times (lines 73, 98, 102, 137, 177, 200). | Add a `settingsRow(overrides)` factory defaulting user_a/user_b to the ordered pair. |
| `tests/unit/services/coupleSettingsService.test.ts` | 119 | P1 | H10 Shape-only assertion | 'throws a transport error on a failed read' asserts only that the rejection is an AccountDataError. The `code` the test name claims ('transport') is never cons… | `rejects.toMatchObject({ code: 'transport' })`, as the offline case beside it does. |
| `tests/unit/services/customMessageService.ownership.test.ts` | 167 | P3 | L6 Magic value | The fourth argument `366` (and `1000` on line 171) carries domain meaning (the bundled-id floor a new custom id must clear) with no name or comment. | Name it, e.g. `const BUNDLED_MAX_ID = 366;`. |
| `tests/unit/services/dbSchema.test.ts` | 35 | P1 | H5 Oversize test file | File is 1293 lines (wc -l), over the 1000-line threshold. | Split by concern: fresh-install/constants, one file per legacy-upgrade path (v4-v14, v15 message-data move), … |
| `tests/unit/services/dbSchema.test.ts` | 193 | P2 | M2 Repeated literal payload | The legacy bundled `messages` row `{ text, category: 'reason', isCustom: false, createdAt }` is built inline four times across the version seeds (lines 104, 19… | Add a `legacyMessage(text)` builder shared by seedV7/V9/V10 and the v4 case. |
| `tests/unit/services/dbSchema.test.ts` | 200 | P2 | M2 Repeated literal payload | The legacy mood row `{ userId: 'USER-A', date, mood: 'happy', note, timestamp, synced }` is built inline four times (lines 200, 407, 534, 602). | Add a `legacyMood(note, overrides)` builder used by every seedVx helper. |
| `tests/unit/services/dbSchema.test.ts` | 208 | P2 | M2 Repeated literal payload | The sw-auth token row `{ id: 'current', accessToken, refreshToken: 'r', expiresAt: 1, userId }` is built inline four times (lines 208, 415, 542, 866). | Add a `swAuthRow(accessToken, userId)` builder. |
| `tests/unit/services/dbSchema.test.ts` | 1066 | P3 | L1 Fragile selector | The dialog button is located by matching `textContent` exactly, where a role/name locator is available; any copy change to 'Reload' / 'Not now' breaks the look… | `within(dialog).getByRole('button', { name: 'Reload' })`. |
| `tests/unit/services/dbSchema.test.ts` | 1069 | P2 | M5 Low-level event dispatch | The blocked-upgrade dialog button is activated with a raw `HTMLElement.click()` although @testing-library/user-event 14.6.7 is a project dependency. | `await userEvent.click(within(dialog).getByRole('button', { name }))`. |
| `tests/unit/services/eventsService.test.ts` | 290 | P1 | H5 Oversize test file | File is 1297 lines (wc -l), over the 1000-line threshold. | Move the in-memory PostgREST fake (lines 45-268) into a shared helper and split reads (parseEventDate/getEven… |
| `tests/unit/services/eventsService.test.ts` | 388 | P3 | L6 Magic value | The page size 50 (and the lookahead `to: 50` on line 393) is unexplained in the getEventsPage cases; only the later getEvents block comments it. | Declare `const PAGE_SIZE = 50;` and express the lookahead as `PAGE_SIZE`. |
| `tests/unit/services/eventsService.test.ts` | 430 | P1 | H3 Conditional assertion | A ternary decides which window's cursor is asserted, and it branches on `todayISO`, a value the system under test produced. If `todayISO` is wrong the test ins… | Put the expected window in the `it.each` table (for example `['2026-09-11', 'past'], ['2026-09-12', 'upcoming… |
| `tests/unit/services/eventsService.test.ts` | 872 | P2 | M2 Repeated literal payload | The PostgREST error envelope `{ code: '42501', message: 'permission denied', details: '', hint: '' }` is built inline five times (lines 872, 898, 1025, 1166, 1… | Use `createDatabaseErrorEnvelope({ code: '42501', message: 'permission denied' })` or a file-level `rlsDenied… |
| `tests/unit/services/eventsService.test.ts` | 976 | P2 | M2 Repeated literal payload | The createEvent input `{ userId: USER_ID, label: 'x', eventDate: '2026-10-01' }` is built inline seven times (lines 976, 988, 1002, 1015, 1033, 1047, 1257). | Add a `createInput(overrides)` builder next to the existing `row()` factory. |
| `tests/unit/services/moodNormalization.test.ts` | 80 | P2 | M3 Multi-concern test | One test asserts on six different read APIs across two modules (moodService.getAllForUser, getMoodForDate, getMoodsInRange, get, getUnsyncedMoods and sw-db get… | Split into display-read normalization, raw-read passthrough, and pending-queue cases. |
| `tests/unit/services/moodNormalization.test.ts` | 115 | P2 | M3 Multi-concern test | Combines concurrent-save serialization with three unrelated validation failures (empty moods, empty owner, not-found edit) in one test. | Keep the concurrency case alone and move the three rejections into an it.each. |
| `tests/unit/services/moodService.test.ts` | 380 | P1 | H10 Shape-only assertion | 'never deletes a local row the server lacks' asserts only that both rows exist (lines 380-381). Neither row's content is constrained, so a merge that overwrote… | `expect(await rowFor('2026-07-01')).toMatchObject({ mood: 'happy', synced: false })`, plus the server fields … |
| `tests/unit/services/photoService.idempotency.test.ts` | 175 | P3 | L6 Magic value | SQLSTATE codes '23514' (check_violation) and '23502' (not_null_violation) drive the expected message with no name or comment. | Name them (`CHECK_VIOLATION`, `NOT_NULL_VIOLATION`) or label the it.each rows. |
| `tests/unit/services/photoService.idempotency.test.ts` | 182 | P1 | H3 Conditional assertion | A ternary on the `it.each` parameter chooses the expected value, so the table row never states what each case expects and the assertion's meaning depends on co… | Move the expected message into the `it.each` rows: `[['23514', 'Some values...'], ['23502', 'Upload failed...… |
| `tests/unit/services/profileService.test.ts` | 96 | P1 | H10 Shape-only assertion | 'throws on a failed read' asserts only the error class. Its `code` and message are never constrained. | Add `rejects.toMatchObject({ code: 'transport' })` (or whichever code the service assigns). |
| `tests/unit/services/profileService.test.ts` | 116 | P1 | H10 Shape-only assertion | 'throws when no row was updated' asserts only the error class. The code that tells a zero-row update apart from a transport failure ('not-found') is never cons… | `rejects.toMatchObject({ code: 'not-found' })`. |
| `tests/unit/services/storageSchema.test.ts` | 191 | P2 | M2 Repeated literal payload | Message payloads `{ text, category, isCustom, isFavorite?, createdAt, ... }` are built inline at lines 191, 217-219, 297, 304 and 343-353 with no factory. | Add a `message(overrides)` builder (as customMessageService.ownership.test.ts does with `row()`). |
| `tests/unit/services/swMoodSync.test.ts` | 104 | P1 | H3 Conditional assertion | The `fireBackgroundSync` helper swallows any rejection of the sync work by default (`swallow = true`), and most tests in the file call it that way. A sync that… | Default to `swallow: false`, and in the tests that expect a retry signal assert `rejects` explicitly. Pass `s… |
| `tests/unit/services/swMoodSync.test.ts` | 188 | P1 | H2 Wall-clock fixture | Token lifetime taken from the live clock with no fake timers. `expiresAt` decides whether the service worker treats the stored token as valid, and every sync t… | Freeze `Date` with `vi.useFakeTimers({ toFake: ['Date'] })` and `vi.setSystemTime`, then set `expiresAt` rela… |
| `tests/unit/services/swMoodSync.test.ts` | 253 | P1 | H2 Wall-clock fixture | Token-expiry boundary taken from the live clock with no fake timers, one second before now. The '[expired token]' case therefore depends on how the live clock … | Freeze time and add explicit just-expired and still-valid boundary cases at a fixed instant. |
| `tests/unit/stores/accountDataSlices.test.ts` | 133 | P1 | H5 Oversize test file | File is 1065 lines (wc -l), over the 1000-line threshold. | Split anniversaries (lines 133-452) from messages/favorites/custom-message writes (454-1065) into two files. |
| `tests/unit/stores/accountDataSlices.test.ts` | 150 | P2 | M2 Repeated literal payload | The mirrored Anniversary `{ id, date, label, serverId }` is built inline more than ten times (e.g. lines 146, 150, 156, 160, 167, 181, 185, 203, 208, 217); onl… | Add a `mirrored(id, serverId, overrides)` builder for the settings-mirror shape. |
| `tests/unit/stores/accountDataSlices.test.ts` | 968 | P2 | M2 Repeated literal payload | The custom-messages export file `{ version: '1.0', exportDate, messageCount, messages: [...] }` is built inline four times (lines 968, 996, 1016, 1047). | Add an `exportFile(texts, extra)` builder, as customMessageService.ownership.test.ts:231 already does. |
| `tests/unit/stores/coupleSettings.test.ts` | 132 | P2 | M2 Repeated literal payload | The linked CoupleSettings state `{ status: 'linked', partnerId: P, relationshipStart, weddingDate: null }` is built inline seven times (lines 132, 145, 202, 31… | Add `linked(relationshipStart, weddingDate = null)` and reuse it for every expected value. |
| `tests/unit/stores/eventsSlice.test.ts` | 153 | P2 | M3 Multi-concern test | Three act phases with separate subjects: failed page retention (events/pagination), write-error isolation (addEvent vs eventsHistoryError), and same-cursor ret… | Split into 'keeps rows and cursors on failure', 'a write failure does not touch the history error', 'retries … |
| `tests/unit/stores/eventsSlice.test.ts` | 211 | P1 | H3 Conditional assertion | A ternary on the `it.each` parameter chooses the expected value, so the table row never states what each case expects and the assertion's meaning depends on co… | Give each kind its own expected-events column in the `it.each` table, or split delete into its own test. |
| `tests/unit/stores/interactionsSlice.localCopy.test.ts` | 480 | P1 | H3 Conditional assertion | A ternary on the `it.each` parameter chooses the expected value, so the table row never states what each case expects and the assertion's meaning depends on co… | Use `it.each([['sendPoke', 'sent-poke'], ['sendKiss', 'sent-kiss']])`. |
| `tests/unit/stores/interactionsSubscription.test.ts` | 126 | P2 | M3 Multi-concern test | Status forwarding/isSubscribed, record delivery and mapping (lines 138-147), and unsubscribe teardown (164-166) are all asserted in one test. | Move the record-mapping assertion and the teardown assertion into their own cases. |
| `tests/unit/stores/interactionsSubscription.test.ts` | 594 | P1 | H3 Conditional assertion | The subscribe call's outcome is swallowed. Whether it rejected (the guarded path) or resolved and subscribed is never asserted. The sibling test at line 483 as… | `await expect(pending).rejects.toThrow(/account changed/)` and `expect(subscriptions).toHaveLength(0)`. |
| `tests/unit/stores/loaderIdentityGuards.test.ts` | 309 | P1 | H5 Oversize test file | File is 2325 lines (wc -l), more than twice the 1000-line threshold. | Split per slice (notes, moods, messages/custom messages, photos, partner, events) with the shared mocks and s… |
| `tests/unit/stores/loaderIdentityGuards.test.ts` | 1313 | P2 | M2 Repeated literal payload | The storage-quota result `{ used, quota, percent, warning }` is built inline ten times (lines 338, 1313, 1334, 1349, 1360, 2231, 2252, 2253, 2267, 2268). | Add `quota(percent, warning)` that derives used/quota from the percentage. |
| `tests/unit/stores/loaderIdentityGuards.test.ts` | 1905 | P1 | H3 Conditional assertion | A ternary on the `it.each` parameter chooses the expected value, so the table row never states what each case expects and the assertion's meaning depends on co… | Carry the expected result, events and error in the `it.each` rows, or split into success and failure tests. |
| `tests/unit/stores/loaderIdentityGuards.test.ts` | 1910 | P1 | H3 Conditional assertion | A ternary on the `it.each` parameter chooses the expected value, so the table row never states what each case expects and the assertion's meaning depends on co… | Carry the expected events in the `it.each` row. |
| `tests/unit/stores/loaderIdentityGuards.test.ts` | 1912 | P1 | H3 Conditional assertion | A ternary on the `it.each` parameter chooses the expected value, so the table row never states what each case expects and the assertion's meaning depends on co… | Carry the expected eventsError in the `it.each` row. |
| `tests/unit/stores/loaderIdentityGuards.test.ts` | 1988 | P2 | M2 Repeated literal payload | The full CoupleEvent `{ id, userId, label, date, description, icon }` is built inline four times (lines 1801, 1973, 1988, 2027) while other files in this batch… | Add an `event(id, overrides)` builder (or share the eventsSlice one) and use it here. |
| `tests/unit/stores/moodSlice.test.ts` | 98 | P1 | H5 Oversize test file | File is 1118 lines (wc -l), over the 1000-line threshold. | Split sync (syncPendingMoods and its session-guard block) from mood-history backfill and the partner-moods lo… |
| `tests/unit/stores/moodSlice.test.ts` | 140 | P2 | M2 Repeated literal payload | The sync-batch result `{ synced, failed, deferred, errors: [] }` is built inline twelve times (lines 140, 172, 310, 328, 357, 358, 371, 390, 501, 517, 580, 590… | Add `syncResult(overrides)` defaulting every count to 0. |
| `tests/unit/stores/moodSlice.test.ts` | 543 | P1 | H4 Unreset shared state | Test 'leaves the replacement account's sync status untouched when the lock was held' installs an always-skip fake on the global navigator.locks and removes it … | Add an afterEach in this describe that runs Reflect.deleteProperty(navigator, 'locks'), as the describe at 42… |
| `tests/unit/stores/moodSlice.test.ts` | 728 | P3 | L6 Magic value | The threshold 400 has no stated derivation from the 501 seeded rows, so a reader cannot tell what count is actually expected. | Assert the exact merged count or name the bound with a comment explaining the dedupe. |
| `tests/unit/stores/notesSlice.idempotency.test.ts` | 216 | P2 | M3 Multi-concern test | Covers CHECK banner on send, image cleanup on failure, banner and blob on retry, and idempotency key on the successful retry in one sequence of three act phase… | Split send-failure presentation, retry-failure presentation, and successful-retry idempotency into separate c… |
| `tests/unit/stores/notesSlice.localCopy.test.ts` | 218 | P1 | H5 Oversize test file | File is 1074 lines (wc -l), over the 1000-line threshold. | Split fetchNotes/refresh paging cases from 'confirmed changes rewrite the copy'. |
| `tests/unit/stores/notesSlice.localCopy.test.ts` | 413 | P2 | M2 Repeated literal payload | The same failed-note LoveNote `{ ...row('temp-x'), id: 'temp-x', tempId: 'temp-x', from_user_id: USER_A, to_user_id: PARTNER, error: true, sending: false }` is… | Add a `failedNote(tempId)` builder beside `row()`. |
| `tests/unit/stores/notesSlice.offlineQueue.test.ts` | 275 | P1 | H5 Oversize test file | File is 1494 lines (wc -l), over the 1000-line threshold. | Split multi-tab/lock cases, rate-limit cases, transient-retry backoff cases and stale-session cases into sepa… |
| `tests/unit/stores/notesSlice.offlineQueue.test.ts` | 426 | P2 | M2 Repeated literal payload | The QueuedNote `{ id, userId: A, toUserId: PARTNER, content, createdAt, failed }` is built inline six times (lines 426, 475, 476, 489, 1092, 1482); noteQueue.t… | Move `queued(id, overrides)` to a shared unit helper and use it here. |
| `tests/unit/stores/notesSlice.offlineQueue.test.ts` | 706 | P2 | M3 Multi-concern test | Three behaviors in three act phases: rejection marks the note failed with the banner, a later trigger does not resend it, and Retry resends under the same key. | Split into one case per behavior sharing a `rejectFirstOfThree()` setup helper. |
| `tests/unit/stores/notesSlice.offlineQueue.test.ts` | 792 | P3 | L6 Magic value | SQLSTATE '42501' (insufficient_privilege) is used as the rejection with no name or comment, unlike the labelled transient codes at lines 747-752. | Name it (`const PERMISSION_DENIED = '42501';`). |
| `tests/unit/stores/notesSlice.offlineQueue.test.ts` | 1086 | P1 | H2 Wall-clock fixture | The rate-limit window ('Maximum 10 messages per minute') is seeded from the live clock with no fake timers in this describe. Whether the slice counts these ten… | Freeze `Date` for the describe (`vi.useFakeTimers({ toFake: ['Date'] })`), and add a case just outside the 60… |
| `tests/unit/stores/notesSlice.offlineQueue.test.ts` | 1294 | P1 | H3 Conditional assertion | An `if` inside the backoff loop decides whether the `until()` assertion (`expect(cond()).toBe(true)`, line 1247) runs, so the 'a retry timer is re-armed' check… | Assert the timer count on every iteration with its expected value (for example `expect(vi.getTimerCount()).to… |
| `tests/unit/stores/notesSlice.sessionGuard.test.ts` | 395 | P1 | H3 Conditional assertion | The stale `removeNote` promise's failure is swallowed, so the test never checks whether it rejected or resolved. Only the notes array is asserted. | Assert the settled outcome explicitly (`await expect(inFlight).rejects.toThrow(...)` or `.resolves`), then as… |
| `tests/unit/stores/persistedAnniversaries.test.ts` | 34 | P2 | M2 Repeated literal payload | Hand-rolls the persisted blob (and redeclares STORAGE_KEY) although tests/support/helpers/persisted-blob.ts already exports `makePersistedBlob`, `SEEDED_SETTIN… | `makePersistedBlob({ settings: { ...SEEDED_SETTINGS, relationship: { ...SEEDED_SETTINGS.relationship, anniver… |
| `tests/unit/stores/persistedBlobContract.test.ts` | 47 | P2 | M2 Repeated literal payload | Hand-rolls the persisted blob and PERSISTED_EVENT (line 59) although tests/support/helpers/persisted-blob.ts exports `makePersistedBlob` (whose SEEDED_MESSAGE_… | `makePersistedBlob({ settings: PERSISTED_SETTINGS, ...extra })` keeps the no-stale-key case; use `stalePersis… |
| `tests/unit/stores/persistedEvents.test.ts` | 79 | P2 | M2 Repeated literal payload | Hand-rolls the persisted blob, PERSISTED_EVENT (line 46) and PERSISTED_MOOD (line 57) although tests/support/helpers/persisted-blob.ts exports `makePersistedBl… | Import the helper's builders and STORAGE_KEY instead of restating them. |
| `tests/unit/stores/persistedMoods.test.ts` | 19 | P2 | M2 Repeated literal payload | Hand-rolls the persisted blob with an inline mood although tests/support/helpers/persisted-blob.ts exports `makePersistedBlob` and `stalePersistedMood`. | `makePersistedBlob({ moods: [stalePersistedMood()], ...extra })`. |
| `tests/unit/stores/persistedSettingsThemeKeys.test.ts` | 52 | P2 | M2 Repeated literal payload | Hand-rolls the persisted blob (and PRE_COUPLE_SETTINGS, which restates the helper's SEEDED_SETTINGS) although tests/support/helpers/persisted-blob.ts exports b… | Build from `makePersistedBlob({ settings: { ...base, themeName, customization } })` and reuse SEEDED_SETTINGS… |
| `tests/unit/stores/settingsSlice.initializeApp.test.ts` | 182 | P2 | M2 Repeated literal payload | The Message shape `{ id, text, category, isCustom, createdAt }` is built inline seven times (lines 72, 84, 96, 183, 227, 250, 251), each helper restating every… | Add one `message(id, text, overrides)` builder and derive aOutgoingPool/cIncomingPool/sharedDailyPool from it. |
| `tests/unit/stores/signOutClearsAccountState.test.ts` | 530 | P1 | H4 Unreset shared state | Test sets the global navigator.onLine to false and restores it only inline at line 551, after its assertions; no beforeEach/afterEach resets it. signedOutState… | Reset navigator.onLine in the file's afterEach (or save and restore the descriptor in a try/finally) instead … |
| `tests/unit/stores/signOutClearsAccountState.test.ts` | 754 | P1 | H4 Unreset shared state | seedDevice() writes IndexedDB rows inside this test (local copies, image-cache rows, a bundled messages row, and an unsynced mood keyed (USER-A-ID, 2026-08-04)… | Move `await clearDevice()` into an afterEach (or a beforeEach before seeding) so the IndexedDB stores are res… |
| `tests/unit/stores/signOutClearsAccountState.test.ts` | 763 | P1 | H4 Unreset shared state | seedDevice() writes IndexedDB rows inside this test (local copies, image-cache rows, a bundled messages row, and an unsynced mood keyed (USER-A-ID, 2026-08-04)… | Move `await clearDevice()` into an afterEach (or a beforeEach before seeding) so the IndexedDB stores are res… |
| `tests/unit/stores/signOutClearsAccountState.test.ts` | 792 | P1 | H4 Unreset shared state | seedDevice() writes IndexedDB rows inside this test (local copies, image-cache rows, a bundled messages row, and an unsynced mood keyed (USER-A-ID, 2026-08-04)… | Move `await clearDevice()` into an afterEach (or a beforeEach before seeding) so the IndexedDB stores are res… |
| `tests/unit/stores/signOutClearsAccountState.test.ts` | 811 | P1 | H4 Unreset shared state | seedDevice() writes IndexedDB rows inside this test (local copies, image-cache rows, a bundled messages row, and an unsynced mood keyed (USER-A-ID, 2026-08-04)… | Move `await clearDevice()` into an afterEach (or a beforeEach before seeding) so the IndexedDB stores are res… |
| `tests/unit/stores/signOutClearsAccountState.test.ts` | 827 | P1 | H4 Unreset shared state | seedDevice() writes IndexedDB rows inside this test (local copies, image-cache rows, a bundled messages row, and an unsynced mood keyed (USER-A-ID, 2026-08-04)… | Move `await clearDevice()` into an afterEach (or a beforeEach before seeding) so the IndexedDB stores are res… |
| `tests/unit/stores/signOutClearsAccountState.test.ts` | 832 | P1 | H1 Hard wait | A 50 ms sleep ('Let any stray queued delete run before asserting nothing went') orders the steps before a negative assertion. A delete that takes longer than 5… | Await the operation that produces the effect (for example the account-data queue via `serializeAccountDataWri… |
| `tests/unit/utils/dateFormat.test.ts` | 15 | P0 | C3 Tautological assertion | The test '[P0] should format dates consistently' asserts only `expect(true).toBe(true)`, which can never fail. No dateFormat utility is imported or called, so … | Import the real date formatting utility and assert its output for a known date, or delete the placeholder so … |
| `tests/unit/utils/dateFormat.test.ts` | 22 | P0 | C3 Tautological assertion | The test '[P0] should handle edge case dates (midnight, DST transitions)' asserts only `expect(true).toBe(true)`. No midnight or DST output is ever produced or… | Assert the real formatter's output at a midnight instant and across a DST transition under a pinned TZ, or re… |
| `tests/unit/utils/interactionValidation.test.ts` | 120 | P1 | H10 Shape-only assertion | The test 'contains all expected error keys' uses eight `toHaveProperty(key)` calls with no expected value, so every message value is unconstrained. Only NO_PAR… | Use `toEqual({...})` or `toHaveProperty(key, expectedMessage)` for each key. |
| `tests/unit/utils/moodGrouping.test.ts` | 15 | P0 | C3 Tautological assertion | The test '[P0] should group moods by date' asserts only `expect(true).toBe(true)`. No grouping function is imported, so the grouped result is never constrained. | Call the real mood-grouping utility on dated entries and assert the groups, or delete the placeholder. |
| `tests/unit/utils/moodGrouping.test.ts` | 22 | P0 | C3 Tautological assertion | The test '[P0] should handle empty mood arrays' asserts only `expect(true).toBe(true)`. The empty-input result is never produced or checked. | Assert that grouping [] returns the expected empty structure, or delete the placeholder. |
| `tests/unit/utils/offlineErrorHandler.test.ts` | 31 | P1 | H10 Shape-only assertion | The test 'is an instance of Error' has one assertion, a bare `toBeInstanceOf(Error)`, and no value assertion on the same subject. The error's message, operatio… | Pair the class check with a value check, for example `expect(err).toMatchObject({ name: 'OfflineError', opera… |
| `tests/unit/utils/offlineErrorHandler.test.ts` | 112 | P1 | H3 Conditional assertion | The only assertion sits inside a `catch`. If `withOfflineCheck` stops throwing while offline, the try block completes, the catch never runs, and the test passe… | Use `await expect(withOfflineCheck('sync-data', ...)).rejects.toMatchObject({ operation: 'sync-data' })`, or … |
| `tests/unit/utils/offlineErrorHandler.test.ts` | 153 | P1 | H3 Conditional assertion | The `message` and `retry` assertions run only when `result.offline` is truthy, and `offline` itself is never asserted. If the SUT returned `{ success: false, o… | Assert `expect(result).toMatchObject({ success: false, offline: true, message: OFFLINE_RETRY_MESSAGE })` unco… |
| `tests/unit/utils/offlineErrorHandler.test.ts` | 166 | P1 | H3 Conditional assertion | The error and message assertions are guarded by `!result.offline`, which is never asserted. A wrong offline classification skips them silently. | Assert `offline: false` first, or use a single unconditional toMatchObject on the whole result. |
| `tests/unit/utils/offlineErrorHandler.test.ts` | 177 | P1 | H3 Conditional assertion | No assertion precedes the guard. If `safeOfflineOperation` returned success or an offline result, both assertions would be skipped and the test would pass with… | Assert `expect(result).toMatchObject({ success: false, offline: false, message: 'An error occurred' })` and `… |
| `tests/unit/utils/offlineErrorHandler.test.ts` | 188 | P1 | H10 Shape-only assertion | The test 'OFFLINE_ERROR_MESSAGE is defined' asserts only `toBeTruthy()`, so any non-empty wrong sentence passes. This constant is the sync-promising copy that … | Assert the exact sentence: `expect(OFFLINE_ERROR_MESSAGE).toBe("You're offline. Changes will sync when reconn… |
| `tests/unit/utils/offlineErrorHandler.test.ts` | 192 | P1 | H10 Shape-only assertion | The test 'OFFLINE_RETRY_MESSAGE is defined' asserts only `toBeTruthy()`. The retry sentence's value is never constrained here. | Assert the exact retry sentence. |

### Findings Removed by Normalization

| Rule | File | Line |
| ---- | ---- | ---- |
| H1 zero-delay flush | `tests/unit/services/accountDataCreateRetry.test.ts` | 161 |
| H1 zero-delay flush | `tests/unit/stores/eventsSlice.localCopy.test.ts` | 124 |
| H1 zero-delay flush | `tests/unit/stores/interactionsSlice.localCopy.test.ts` | 114 |
| H1 zero-delay flush | `tests/unit/stores/loaderIdentityGuards.test.ts` | 239 |
| H1 zero-delay flush | `tests/unit/stores/notesSlice.idempotency.test.ts` | 509 |
| H1 zero-delay flush | `tests/unit/stores/notesSlice.localCopy.test.ts` | 194 |
| H1 zero-delay flush | `tests/unit/stores/notesSlice.offlineQueue.test.ts` | 209 |
| H1 zero-delay flush | `tests/unit/stores/notesSlice.removal.test.ts` | 297 |
| H1 zero-delay flush | `tests/unit/stores/notesSlice.removal.test.ts` | 437 |
| H1 zero-delay flush | `tests/unit/stores/notesSlice.sessionGuard.test.ts` | 106 |
| H1 zero-delay flush | `tests/unit/stores/photosSlice.localCopy.test.ts` | 107 |
| H1 zero-delay flush | `tests/unit/stores/settingsSlice.initializeApp.test.ts` | 67 |
| H2 calendar-day fixture | `tests/unit/services/moodNormalization.test.ts` | 152 |
| H2 calendar-day fixture | `tests/unit/services/moodNormalization.test.ts` | 163 |
| H2 calendar-day fixture | `tests/unit/services/moodService.test.ts` | 119 |
| H2 calendar-day fixture | `tests/unit/services/moodService.test.ts` | 177 |
| H2 calendar-day fixture | `tests/unit/stores/moodSlice.test.ts` | 89 |
| H2 calendar-day fixture | `tests/unit/stores/coupleSettings.test.ts` | 375 |
| H2 calendar-day fixture | `tests/unit/stores/updateCurrentMessageStaleCache.test.ts` | 46 |
| H1 zero-delay flush | `tests/unit/api/ephemeralBroadcast.test.ts` | 197 |
| H1 zero-delay flush | `tests/unit/api/moodSyncSubscription.test.ts` | 274 |
| H1 zero-delay flush | `tests/unit/helpers/rls-security.test.ts` | 183 |
| H2 calendar-day fixture | `tests/unit/utils/messageRotation.test.ts` | 187 |
| H2 calendar-day fixture | `tests/e2e/home/events.spec.ts` | 249 |
| H2 calendar-day fixture | `tests/e2e/home/persisted-events-strip.spec.ts` | 150 |
| H2 calendar-day fixture | `tests/e2e/offline/mood-offline-copy.spec.ts` | 43 |
| H2 calendar-day fixture | `tests/e2e/offline/birthdays-wedding-offline.spec.ts` | 29 |
| H2 calendar-day fixture | `tests/e2e/settings/birthdays-wedding.spec.ts` | 28 |
| H2 calendar-day fixture | `tests/e2e/account-data/account-data.spec.ts` | 175 |

### Quality Trends

First review at this scope; there is no trend yet.

---

## Review Metadata

**Generated By**: BMad TEA Agent (Test Architect)
**Workflow**: testarch-test-review v4.0
**Review ID**: test-review-system-20260925
**Timestamp**: 2026-09-25 19:16:17 UTC
**Version**: 1.0

Run notes:

- The four quality dimensions ran as 12 subagents (4 dimensions × 3 file batches of about 23k lines each), because 70k lines would not fit one worker per dimension. Batch outputs were merged into one file per dimension before aggregation.
- Worker and summary JSON were written to the session scratchpad rather than `/tmp`.
- Evidence collection with playwright-cli was skipped: a suite review has no single flow to trace.

---

## Feedback on This Review

If you have questions or feedback on this review:

1. Review patterns in the knowledge base: `.claude/skills/bmad-testarch-test-review/resources/knowledge/`
2. Consult tea-index.csv for detailed guidance
3. Request clarification on specific violations

This review applies the rubric consistently. Context can reveal additional findings and clarify impact; it cannot waive a violation, change severity, or alter the score. Formal risk acceptance belongs in trace or the release gate.

---

## Reviewed Files

- src/api/auth/__tests__/authServices.test.ts
- src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx
- src/components/InteractionHistory/__tests__/InteractionHistory.test.tsx
- src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx
- src/components/love-notes/__tests__/FailedNoteRemoval.test.tsx
- src/components/love-notes/__tests__/FullScreenImageViewer.test.tsx
- src/components/love-notes/__tests__/ImagePreview.test.tsx
- src/components/love-notes/__tests__/LoveNoteMessage.test.tsx
- src/components/love-notes/__tests__/LoveNotes.realtimeStatus.test.tsx
- src/components/love-notes/__tests__/MessageInput.test.tsx
- src/components/love-notes/__tests__/MessageList.offlineLoadMore.test.tsx
- src/components/love-notes/__tests__/MessageList.olderPages.test.tsx
- src/components/love-notes/__tests__/NoteRemoval.test.tsx
- src/components/love-notes/__tests__/OwnDisplayName.test.tsx
- src/components/MoodHistory/__tests__/MoodDetailModal.focus.test.tsx
- src/components/MoodHistory/__tests__/MoodHistoryCalendar.storeReload.test.tsx
- src/components/MoodTracker/__tests__/moodArrayGuards.test.tsx
- src/components/MoodTracker/__tests__/MoodHistoryTimeline.firstPaint.test.tsx
- src/components/MoodTracker/__tests__/MoodHistoryTimeline.identity.test.tsx
- src/components/MoodTracker/__tests__/MoodHistoryTimeline.test.tsx
- src/components/MoodTracker/__tests__/MoodTracker.draftPreservation.test.tsx
- src/components/MoodTracker/__tests__/MoodTracker.syncBadge.test.tsx
- src/components/MoodTracker/__tests__/MoodTracker.todayLabel.test.tsx
- src/components/Navigation/__tests__/AppNavigation.test.tsx
- src/components/PartnerMoodView/__tests__/MoodCard.moodArray.test.tsx
- src/components/PartnerMoodView/__tests__/PartnerMoodView.kit.test.tsx
- src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx
- src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx
- src/components/PhotoGallery/__tests__/PhotoGridItem.recovery.test.tsx
- src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx
- src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx
- src/components/PhotoUpload/__tests__/PhotoUpload.autoClose.test.tsx
- src/components/PhotoUpload/__tests__/PhotoUpload.offline.test.tsx
- src/components/PhotoUpload/__tests__/PhotoUpload.validation.test.tsx
- src/components/PokeKissInterface/__tests__/PokeKissInterface.test.tsx
- src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx
- src/components/RelationshipTimers/__tests__/EventCountdown.test.tsx
- src/components/Settings/__tests__/AnniversarySettings.a11y.test.tsx
- src/components/Settings/__tests__/AnniversarySettings.date.test.tsx
- src/components/Settings/__tests__/AnniversarySettings.writes.test.tsx
- src/components/Settings/__tests__/EventsSettings.errorIsolation.test.tsx
- src/components/Settings/__tests__/EventsSettings.focus.test.tsx
- src/components/Settings/__tests__/EventsSettings.lifetime.test.tsx
- src/components/Settings/__tests__/EventsSettings.pagination.test.tsx
- src/components/Settings/__tests__/EventsSettings.test.tsx
- src/components/Settings/__tests__/Settings.birthdayWedding.test.tsx
- src/components/Settings/__tests__/Settings.displayName.test.tsx
- src/components/Settings/__tests__/Settings.kit.test.tsx
- src/components/Settings/__tests__/Settings.mobileDataPhotos.test.tsx
- src/components/Settings/__tests__/Settings.togetherSince.test.tsx
- src/components/shared/__tests__/fieldFontSize.test.ts
- src/components/shared/__tests__/kitDialogs.test.tsx
- src/components/shared/__tests__/kitSurfaces.test.tsx
- src/components/shared/__tests__/photoDialogsA11y.test.tsx
- src/constants/__tests__/moodDisplay.test.ts
- src/hooks/__tests__/useNetworkStatus.test.ts
- src/hooks/__tests__/usePartnerMood.test.ts
- src/hooks/__tests__/useRealtimeMessages.rejoin.test.ts
- src/hooks/__tests__/useRealtimeMessages.test.ts
- src/services/__tests__/loveNoteImageService.test.ts
- src/utils/__tests__/backgroundSync.test.ts
- src/utils/__tests__/dateUtils.test.ts
- src/utils/__tests__/haptics.test.ts
- src/utils/__tests__/moodGrouping.test.ts
- supabase/functions/upload-love-note-image/handler.test.ts
- tests/api/auth-bootstrap-identity.spec.ts
- tests/api/check-constraint-error-mapping.spec.ts
- tests/api/check-error-write-boundaries.spec.ts
- tests/api/claude-bot-config-exposure.spec.ts
- tests/api/couple-broadcast-authorization.spec.ts
- tests/api/empty-database-error-fallback.spec.ts
- tests/api/events-read-window.spec.ts
- tests/api/events-stale-refresh-precondition.spec.ts
- tests/api/events-wire-contract.spec.ts
- tests/api/events-write-wire-shape.spec.ts
- tests/api/interaction-authorization.spec.ts
- tests/api/interaction-realtime.spec.ts
- tests/api/interaction-record-ownership.spec.ts
- tests/api/photos-keyset-paging.spec.ts
- tests/api/pkce-code-exchange.spec.ts
- tests/api/profile-name-email-ownership.spec.ts
- tests/api/upload-love-note-image-limits.spec.ts
- tests/e2e/account-data/account-data.spec.ts
- tests/e2e/account-data/cross-device.spec.ts
- tests/e2e/auth/bootstrap-notification-order.spec.ts
- tests/e2e/auth/callback-messages.spec.ts
- tests/e2e/auth/display-name-setup.spec.ts
- tests/e2e/auth/google-oauth.spec.ts
- tests/e2e/auth/implicit-fragment-rejection.spec.ts
- tests/e2e/auth/login-kit.spec.ts
- tests/e2e/auth/login.spec.ts
- tests/e2e/auth/logout.spec.ts
- tests/e2e/auth/token-persistence-overlap.spec.ts
- tests/e2e/errors/check-error-path-consistency.spec.ts
- tests/e2e/errors/empty-database-error-fallback.spec.ts
- tests/e2e/home/error-boundary.spec.ts
- tests/e2e/home/events-read-window.spec.ts
- tests/e2e/home/events.spec.ts
- tests/e2e/home/home-kit.spec.ts
- tests/e2e/home/persisted-events-strip.spec.ts
- tests/e2e/home/routing.spec.ts
- tests/e2e/home/welcome-splash.spec.ts
- tests/e2e/mood/mood-kit.spec.ts
- tests/e2e/mood/mood-tracker.spec.ts
- tests/e2e/navigation/dock.spec.ts
- tests/e2e/navigation/kit-chrome.spec.ts
- tests/e2e/navigation/routing.spec.ts
- tests/e2e/navigation/theme-sweep.spec.ts
- tests/e2e/notes/love-notes-realtime.spec.ts
- tests/e2e/notes/love-notes.spec.ts
- tests/e2e/notes/notes-kit.spec.ts
- tests/e2e/offline/account-data-offline-copy.spec.ts
- tests/e2e/offline/birthdays-wedding-offline.spec.ts
- tests/e2e/offline/couple-settings-offline.spec.ts
- tests/e2e/offline/events-offline-copy.spec.ts
- tests/e2e/offline/interactions-offline-copy.spec.ts
- tests/e2e/offline/love-notes-offline-copy.spec.ts
- tests/e2e/offline/love-notes-offline-send.spec.ts
- tests/e2e/offline/mood-offline-copy.spec.ts
- tests/e2e/offline/needs-a-connection.spec.ts
- tests/e2e/offline/network-status.spec.ts
- tests/e2e/offline/partner-offline-copy.spec.ts
- tests/e2e/offline/photos-offline.spec.ts
- tests/e2e/partner/interaction-record-ownership.spec.ts
- tests/e2e/partner/interaction-subscription-warning.spec.ts
- tests/e2e/partner/partner-kit.spec.ts
- tests/e2e/partner/partner-mood-realtime.spec.ts
- tests/e2e/partner/partner-mood.spec.ts
- tests/e2e/photos/photo-gallery.spec.ts
- tests/e2e/photos/photo-upload.spec.ts
- tests/e2e/settings/birthdays-wedding.spec.ts
- tests/e2e/settings/couple-start-date.spec.ts
- tests/e2e/settings/events-accessibility.spec.ts
- tests/e2e/settings/events-check-constraint.spec.ts
- tests/e2e/settings/events-crud.spec.ts
- tests/e2e/settings/events-history-pagination.spec.ts
- tests/e2e/settings/events-load-recovery.spec.ts
- tests/e2e/settings/events-persistence.spec.ts
- tests/e2e/settings/events-refresh-unmount.spec.ts
- tests/e2e/settings/events-write-failures.spec.ts
- tests/e2e/settings/settings-kit.spec.ts
- tests/integration/claude-bot-config-forward-migration.spec.ts
- tests/integration/example-rpc.spec.ts
- tests/unit/a11y/uiBoundaryContrast.test.ts
- tests/unit/a11y/whiteOnColorContrast.test.ts
- tests/unit/api/broadcastSchemas.test.ts
- tests/unit/api/checkConstraintMapping.test.ts
- tests/unit/api/ephemeralBroadcast.test.ts
- tests/unit/api/errorHandlers.test.ts
- tests/unit/api/interactionService.test.ts
- tests/unit/api/moodApi.test.ts
- tests/unit/api/moodSyncService.test.ts
- tests/unit/api/moodSyncSubscription.test.ts
- tests/unit/api/offlineMessageHonesty.test.ts
- tests/unit/api/ownDisplayNameContract.test.ts
- tests/unit/api/partnerDisplayNameContract.test.ts
- tests/unit/api/partnerLookupContract.test.ts
- tests/unit/api/partnerService.check.test.tsx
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
- tests/unit/helpers/events.test.ts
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
- tests/unit/services/dbSchema.indexes.test.ts
- tests/unit/services/dbSchema.test.ts
- tests/unit/services/eventsService.test.ts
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
- tests/unit/stores/accountDataSlices.test.ts
- tests/unit/stores/birthdaysWedding.test.ts
- tests/unit/stores/coupleSettings.test.ts
- tests/unit/stores/eventsSlice.localCopy.test.ts
- tests/unit/stores/eventsSlice.test.ts
- tests/unit/stores/interactionsSlice.localCopy.test.ts
- tests/unit/stores/interactionsSubscription.test.ts
- tests/unit/stores/loaderIdentityGuards.test.ts
- tests/unit/stores/moodSlice.test.ts
- tests/unit/stores/notesSlice.addNoteDedupe.test.ts
- tests/unit/stores/notesSlice.idempotency.test.ts
- tests/unit/stores/notesSlice.localCopy.test.ts
- tests/unit/stores/notesSlice.offlineQueue.test.ts
- tests/unit/stores/notesSlice.removal.test.ts
- tests/unit/stores/notesSlice.sessionGuard.test.ts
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

## Excluded From Review Set

- supabase/tests/database/00_helpers.sql — format not scorable by the ledger
- supabase/tests/database/14_moods_idempotency.sql — format not scorable by the ledger
- supabase/tests/database/15_love_notes_idempotency.sql — format not scorable by the ledger
- supabase/tests/database/16_photos_storage_update_policy.sql — format not scorable by the ledger
- supabase/tests/database/17_love_note_removals.sql — format not scorable by the ledger
- supabase/tests/database/18_function_execute_grants.sql — format not scorable by the ledger
- supabase/tests/database/20_events.sql — format not scorable by the ledger
- supabase/tests/database/21_events_validation_contract.sql — format not scorable by the ledger
- supabase/tests/database/22_claude_bot_config_no_secret.sql — format not scorable by the ledger
- supabase/tests/database/23_couple_broadcast_policies.sql — format not scorable by the ledger
- supabase/tests/database/24_interactions_partner_only.sql — format not scorable by the ledger
- supabase/tests/database/25_profile_name_email_ownership.sql — format not scorable by the ledger
- supabase/tests/database/26_love_notes_and_users_policies.sql — format not scorable by the ledger
- supabase/tests/database/27_local_data_tables.sql — format not scorable by the ledger
- supabase/tests/database/28_couple_settings.sql — format not scorable by the ledger
- supabase/tests/database/29_love_notes_written_at.sql — format not scorable by the ledger
- supabase/tests/database/30_photos_and_users_rls.sql — format not scorable by the ledger

The pgTAP SQL files are excluded because the registry's predicates are written for JS/TS test syntax (describe/it, expect). Applying them to SQL would score noise, such as M4 firing on every file for having no `describe`.

Not listed above, and outside the three legal reasons: the 5 specs in `tests/e2e-archive/` (bottom-nav, data-sync, epic-1-validation, home-view, scripture-reflection-original). They are frozen documentation that no Playwright project matches and that AGENTS.md forbids repairing.
