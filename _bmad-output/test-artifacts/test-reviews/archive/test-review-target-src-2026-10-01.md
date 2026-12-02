---
workflowType: 'testarch-test-review'
runScope: 'target'
runKey: 'target-src'
workflowStatus: 'completed'
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03-quality-evaluation', 'step-03f-aggregate-scores', 'step-04-generate-report']
lastStep: 'step-04-generate-report'
lastSaved: '2026-10-01'
inputDocuments:
  - .claude/skills/bmad-testarch-test-review/resources/tea-index.csv
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/test-levels-framework.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/selective-testing.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/test-healing-patterns.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/selector-resilience.md
  - .claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md
  - .claude/skills/bmad-testarch-test-review/steps-c/criteria-registry.md
  - _bmad/tea/config.yaml
  - vitest.config.ts
  - package.json
---

# Test Quality Review: src/ (78 Vitest files)

**Quality Score**: 79/100 (C - Acceptable)
**Raw Deduction Score**: 86/100
**Score Cap**: 79/100
**Score Override Rule**: Highest severity HIGH caps effective score at 79: min(raw deduction score 86, 79) = 79.
**Review Date**: 2026-10-01
**Review Scope**: directory
**Reviewer**: Sallvain (TEA Agent)

---

Note: This review audits existing tests; it does not generate tests.
Coverage mapping and coverage gates are out of scope here. Use `trace` for coverage decisions.

## Executive Summary

**Overall Assessment**: Acceptable

**Recommendation**: Request Changes
**Verdict Rule**: Critical = 0 and High > 0 => Request Changes (1 High).

**Context Basis**: none

**Context Waivers Applied**: 0

**Execution Mode**: subagent

The determinism and isolation workers ran as subagents. The session's concurrent-subagent limit refused the maintainability and performance workers, so they ran sequentially in the orchestrator with the same registry, baseline and output contract.

### Key Strengths

✅ The 78 files and ~866 tests contain no skipped or focused tests, no tautologies, no tests without assertions, no unreachable assertions and no hard waits.
✅ Isolation is clean. Every module-level value a test writes is reset in a hook, and no test's only assertion targets its own mock.
✅ Time is controlled. Every day label, countdown, cooldown, DST case and backoff runs on `vi.useFakeTimers`/`vi.setSystemTime`, with real timers restored in `afterEach`. The suite runs under a pinned negative-offset `TZ`, which makes the UTC-midnight bug visible.
✅ Each of the 11 remaining raw event dispatches says on its own line why user-event cannot produce the state under test.

### Key Weaknesses

❌ [H10] `useRealtimeMessages.retriedJoin.test.ts:169` only checks that the retried join receives *a* function, so a no-op or wrong status handler still passes.
❌ [M2] `ImagePreview.test.tsx:51` builds the same `File` attachment inline 12 times.
❌ [L5] Four test names state a callback, a parameter or a mechanism instead of the behavior (`PhotoGallery.kit.test.tsx:89`, `:220`; `EventCountdown.test.tsx:296`; `useRealtimeMessages.retriedJoin.test.ts:162`).
❌ [L6] `useRealtimeMessages.closes.test.ts` advances `1100` and `30000` ms, and nothing in that file names the backoff step or the ceiling (`:143`, `:183`).
❌ [L7] `moodArrayGuards.test.tsx:603` asserts absence with `toBeNull()`, while the same file elsewhere uses `.not.toBeInTheDocument()`.

### Advisory Observations

ℹ️ No registry row: a few negative assertions follow a fixed number of microtask flushes instead of a condition. `usePartnerLinkListener.test.ts:84` awaits one `Promise.resolve()` before `expect(subscribe).not.toHaveBeenCalled()`. At `:66`, a negative assertion sits inside `waitFor`, which passes on the first poll. A positive control in the same test, as in `useRealtimeMessages.test.ts:410-415`, would let these fail.
ℹ️ No registry row: some spy checks confirm that a call happened but not what it was called with (`MessageInput.test.tsx:500`, `NoteRemoval.test.tsx:104`, `useRealtimeMessages.test.ts:387`). In each case a sibling test pins the arguments.
ℹ️ No registry row: `LoveNotes.realtimeStatus.test.tsx:200-201` only checks that the two notice texts differ; sibling tests pin the exact strings.
ℹ️ Isolation hygiene, with no effect on any result today:
  - `backgroundSync.test.ts:88` replaces `global.window` but restores only `navigator`.
  - `haptics.test.ts:22` defines `navigator.vibrate` once and never removes it.
  - `MessageInput.test.tsx:53` and `loveNoteImageService.test.ts:102-117` call `vi.stubGlobal` at module scope and never unstub.
  - Several suites rely on `vi.clearAllMocks`, which keeps `mockImplementation` overrides.
ℹ️ Live-clock values remain as opaque fixture data in `InteractionHistory`, `LoveNoteMessage`, `MoodHistoryTimeline.identity`, `MoodTracker.draftPreservation` and `PokeKissInterface`. None of them sets a boundary that a test asserts on today. Pin the clock if one starts to.

### Summary

The `src/` unit and component suite is in good shape on the rows that decide whether a test can lie. Nothing is disabled or focused, no test passes without asserting and nothing sleeps. Time-sensitive behavior runs on a controlled clock, and shared state is reset between tests. One HIGH finding remains: a test whose only claim about the callback handed to a retried join is that it is a function. A sibling test at line 184 does exercise that callback, so the behavior is covered. This test by itself, though, cannot fail on a wrong handler.

The other eight findings are cheap maintainability fixes: one repeated inline `File` payload, four names that describe the mechanism, two unnamed backoff literals and one mixed absence matcher. The recommendation is computed, not chosen. Any HIGH finding yields Request Changes, and the HIGH cap holds the score at 79 although the raw ledger gives 86.

---

## Quality Criteria Assessment

| Criterion                            | Status        | Violations   | Basis                                                            | Notes |
| ------------------------------------ | ------------- | ------------ | ---------------------------------------------------------------- | ----- |
| BDD Format (Given-When-Then)         | ⚠️ WARN       | 4            | Convention: bddNaming (8 of 8 sampled)                           | L5: names that state a callback (`onUploadClick` ×2), a parameter (`maxCards`) or the callback hand-off mechanism. The other ~835 names state behavior. |
| Test IDs                             | ✅ PASS       | 0            | Convention: testIds (3 of 8 sampled)                             | Status is `emerging`, so L3 would drop to LOW, but no lookup fired it. 54 files use `*ByTestId`, the rest use role, label or alt queries, and text lookups assert the copy under test. |
| Priority Markers (P0/P1/P2/P3)       | not scored    | 0            | Convention: priorityMarkers (7 of 8 sampled)                     | No worker in this workflow owns registry row L2, so it produced no findings. 1 of the 78 files carries `[P#]` markers. The sample is mostly Playwright specs; 4 of 119 Vitest files in `tests/unit` use markers. |
| Disabled or Focused Tests            | ✅ PASS       | 0            | Absolute                                                         | No `.skip`, `.only`, `.todo`, `xit`, `xdescribe`, `skipIf` or `runIf`. |
| Hard Waits (sleep, waitForTimeout)   | ✅ PASS       | 0            | Absolute                                                         | Every `setTimeout` reference configures fake timers. The one `setImmediate` turn (`retriedJoin:449`) lets Node report an unhandled rejection and is documented. |
| Determinism (no conditionals)        | ✅ PASS       | 0            | Absolute + Applicability: time-bounded values                    | H3 ×0, H2 ×0 (all boundaries on fake timers), C6 ×0. `try` blocks are `try/finally` restores. |
| Isolation (cleanup, no shared state) | ✅ PASS       | 0            | Absolute                                                         | H4 ×0, C5 ×0. Store doubles are replaced in `beforeEach`; real-store writes are reset. |
| Fixture Patterns                     | ⚠️ WARN       | 1            | Applicability: the file constructs payloads or dispatches events | M2 ×1, M5 ×0 (11 raw dispatches, each justified on its line). |
| Data Factories                       | ⚠️ WARN       | 1            | Applicability: the file constructs domain payloads               | M2: `ImagePreview.test.tsx` builds `File` 12 times. Other files use local builders with overrides. |
| Network-First Pattern                | ✅ PASS (n/a) | 0            | Applicability: the file navigates and then reads data            | No reviewed file navigates; network modules are `vi.mock`ed before render. |
| Playwright Utils Adoption            | ✅ PASS (n/a) | 0            | Convention: playwrightUtils (5 of 8 sampled)                     | Precondition met (flag on, package installed), but M9 and L9 need a Playwright spec and every reviewed file is Vitest. |
| Pact.js Utils Adoption               | ✅ PASS (n/a) | 0            | Applicability                                                    | Flag on but `@seontechnologies/pactjs-utils` is not installed; no Pact artifacts in scope. |
| Explicit Assertions                  | ❌ FAIL       | 1            | Absolute                                                         | H10 ×1. C3 ×0, C4 ×0, M6 ×0. |
| Test Length (≤1000 lines)            | ✅ PASS       | 857          | Absolute                                                         | Largest file is `LoveNoteMessage.test.tsx` at 857 lines; H5 ×0. |
| Test Duration (≤1.5 min)             | ✅ PASS       | not measured | Absolute                                                         | Static read only: no hard waits, no navigation, no real network, and timers are faked. |
| Flakiness Patterns                   | ✅ PASS       | 0            | Absolute + Applicability                                         | H1 0 + H2 0 + H3 0 + H4 0 + M6 0. M1 does not apply. |

Rows that fired with no published criterion: L6 magic value (2), L7 mixed assertion style (1). M3 multi-concern and L1 fragile selector fired 0 times.

**Total Violations**: 0 Critical, 1 High, 1 Medium, 7 Low

**Convention Baseline**: 8 test files sampled outside the review set

Run-level lines:
- `tea_use_pactjs_utils` is true, but `@seontechnologies/pactjs-utils` is not installed, so M10 did not exist for this run. Run the `framework` workflow only if contract tests are planned.
- `playwrightUtilsActive` is true, but its rows apply only to Playwright specs and cannot reach Vitest files.

### Convention Baseline Detail

Corpus: test files outside `src/` matched by name (`*.spec.*`, `*.test.*`, `*.cy.*`), with fixtures/mocks/testdata directories dropped: **204**. They were ranked closest-first by directory distance from the reviewed files, and the closest **40** were kept (distance 5–6). Of those, **8** were read at `floor(i × 40 / 8)`:

1. `tests/api/auth-bootstrap-identity.spec.ts`
2. `tests/api/empty-database-error-fallback.spec.ts`
3. `tests/api/interaction-authorization.spec.ts`
4. `tests/api/profile-name-email-ownership.spec.ts`
5. `tests/e2e-archive/home-view.spec.ts`
6. `tests/unit/App.eventsSession.test.tsx`
7. `tests/e2e/auth/bootstrap-notification-order.spec.ts`
8. `tests/e2e/auth/login-kit.spec.ts`

| Key               | Adopted | Status      | Form                                                        |
| ----------------- | ------- | ----------- | ----------------------------------------------------------- |
| `priorityMarkers` | 7 of 8  | established | `[P0]`–`[P2]` in the test name                              |
| `testIds`         | 3 of 8  | emerging    | `getByTestId`                                               |
| `bddNaming`       | 8 of 8  | established | behavior sentence (verb phrase or "should …")               |
| `networkFirst`    | 0 of 8  | absent      | —                                                           |
| `playwrightUtils` | 5 of 8  | established | `log` / `recurse` from `@seontechnologies/playwright-utils` |
| `dataFactories`   | 4 of 8  | established | `create*` builders from `tests/support/factories/`          |
| `fixtures`        | 7 of 8  | established | `merged-fixtures` import                                    |
| `assertionStyle`  | 8 of 8  | established | `expect` + Vitest/Playwright matchers                       |

Sampling caveat, stated rather than corrected: the distance rule lands mostly on Playwright specs, because the nearest test files outside `src/` sit in `tests/`.

---

## Quality Score Breakdown

```text
Starting Score:          100
Critical Violations:     -0 × 10 = -0
High Violations:         -1 × 5 = -5
Medium Violations:       -1 × 2 = -2
Low Violations:          -7 × 1 = -7

Bonus Points:
  Excellent BDD:         +0
  Comprehensive Fixtures: +0
  Data Factories:        +0
  Network-First:         +0
  Perfect Isolation:     +0
  All Test IDs:          +0
                         --------
Total Bonus:             +0

Raw Deduction Score:     86/100
Score Cap:               79/100 (HIGH)
Effective Score:         79/100
Grade:                   C
```

No bonus applies:
- L5 rules out Excellent BDD.
- M2 rules out Comprehensive Fixtures and Data Factories.
- Text lookups rule out All Test IDs.
- Network-First has no navigation to hold across.
- The isolation hygiene notes above stop short of "perfect".

Per-dimension scores, informational only: determinism 90 (A), isolation 100 (A), maintainability 81 (B), performance 100 (A). Workers reported 9 violations and none was a duplicate.

---

## Critical Issues (Must Fix)

No critical issues detected. ✅

---

## Recommendations (Should Fix)

### 1. Exercise the retried join's status callback instead of type-checking it

**Severity**: P1 (High)
**Location**: `src/hooks/__tests__/useRealtimeMessages.retriedJoin.test.ts:169`
**Row**: H10
**Criterion**: Explicit Assertions
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
The test's only claim about the callback the hook produced is its type. `toHaveLength(2)` only establishes that a retry happened, which is a different subject. Any function passes, including a no-op or a handler bound to the wrong channel. The comment explains why a callback must be passed, but not why its type is all there is to assert. The sibling test at line 184 calls `subscribeCallbacks[1]` with `SUBSCRIBED` and asserts the partner re-lookup. That reduces the gap but does not waive the row.

**Current Code**:

```typescript
// ❌ Bad (current implementation)
expect(subscribeCallbacks).toHaveLength(2);
expect(subscribeCallbacks[1]).toBeTypeOf('function');
```

**Recommended Fix**:

```typescript
// ✅ Good: prove the handed-over callback is the hook's status handler
const lookupsBefore = mocks.getPartnerId.mock.calls.length;
await act(async () => {
  emitStatus(subscribeCallbacks[1], 'SUBSCRIBED');
  await vi.runOnlyPendingTimersAsync();
});
expect(mocks.getPartnerId.mock.calls.length).toBe(lookupsBefore + 1);
```

Or fold this test into the line-184 case and delete the type-only assertion.

**Why This Matters**: A green test here should mean the rejoined channel still reports its status. Today it only means something callable was passed.

### 2. Build the image attachment with one local builder

**Severity**: P2 (Medium)
**Location**: `src/components/love-notes/__tests__/ImagePreview.test.tsx:51`
**Row**: M2
**Criterion**: Data Factories
**Knowledge Base**: [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)

**Issue Description**: `new File(...)` is written out 12 times (lines 51, 66, 77, 88, 100, 113, 126, 139, 147, 156, 171, 178), and the copies differ only in size or name.

**Current Code**:

```typescript
// ⚠️ Could be improved
const mockFile = new File([new ArrayBuffer(fileSize)], 'large-photo.jpg', { type: 'image/jpeg' });
```

**Recommended Improvement**:

```typescript
// ✅ Better: defaults in one place, each test states only what it varies
function imageFile({ bytes = 4, name = 'photo.jpg' }: { bytes?: number; name?: string } = {}) {
  return new File([new ArrayBuffer(bytes)], name, { type: 'image/jpeg' });
}
const mockFile = imageFile({ bytes: 6 * 1024 * 1024, name: 'large-photo.jpg' });
```

**Benefits**: The tests around the 5 MB limit then read as the sizes they test.
**Priority**: P2. Real duplication, no correctness risk.

### 3. Name the behavior, not the callback or parameter

**Severity**: P3 (Low)
**Location**: `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:89` (also `:220`, `src/components/RelationshipTimers/__tests__/EventCountdown.test.tsx:296`, `src/hooks/__tests__/useRealtimeMessages.retriedJoin.test.ts:162`)
**Row**: L5
**Criterion**: BDD Format
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**: bddNaming is established in the baseline (8 of 8 sampled), so L5 applies at its stated LOW. These four names describe the implementation rather than the behavior.

**Current Code**:

```typescript
// ⚠️ Could be improved
it('calls onUploadClick once when the header Upload pill is pressed', ...);
it('renders at most maxCards, and specifically the soonest ones', ...);
it('hands the status callback to the retried join', ...);
```

**Recommended Improvement**:

```typescript
// ✅ Better
it('asks for the upload dialog once when the header Upload pill is pressed', ...);
it('keeps only the soonest upcoming events, up to the card limit', ...);
it('keeps reporting channel status after a retried join', ...);
```

**Priority**: P3. Rename only.

### 4. Name the backoff step and ceiling in `useRealtimeMessages.closes.test.ts`

**Severity**: P3 (Low)
**Location**: `src/hooks/__tests__/useRealtimeMessages.closes.test.ts:143` (`1100`, also `:210`) and `:183` (`30000`, also `:219`, `:271`, `:289`)
**Row**: L6
**Criterion**: Magic value (no published criterion row)
**Knowledge Base**: [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)

**Issue Description**: `1100` is the first 1 s backoff plus a margin, and `30000` is the backoff cap. This file names neither. The cap is commented only in `useRealtimeMessages.retry.test.ts:211`.

**Current Code**:

```typescript
// ⚠️ Could be improved
await vi.advanceTimersByTimeAsync(1100);
await vi.advanceTimersByTimeAsync(30000);
```

**Recommended Improvement**:

```typescript
// ✅ Better
const PAST_FIRST_BACKOFF_MS = 1000 + 100; // the first retry fires at 1s
const BACKOFF_CAP_MS = 30_000; // the longest retry delay: any scheduled rejoin fires within it
await vi.advanceTimersByTimeAsync(PAST_FIRST_BACKOFF_MS);
```

**Priority**: P3.

### 5. Use one absence matcher per file

**Severity**: P3 (Low)
**Location**: `src/components/MoodTracker/__tests__/moodArrayGuards.test.tsx:603`
**Row**: L7
**Criterion**: Assertion style (no published criterion row)
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**: Line 603 uses `toBeNull()`, while line 296 of the same file uses `.not.toBeInTheDocument()`. assertionStyle is established (8 of 8 sampled).

**Current Code**:

```typescript
// ⚠️ Could be improved
expect(screen.queryByTestId(testId)).toBeNull();
```

**Recommended Improvement**:

```typescript
// ✅ Better
expect(screen.queryByTestId(testId)).not.toBeInTheDocument();
```

**Priority**: P3.

---

## Best Practices Found

### 1. Raw dispatches that explain themselves

**Location**: `src/components/Settings/__tests__/EventsSettings.addEdit.test.tsx:403`
**Pattern**: Documented deviation from user-event
**Knowledge Base**: [timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md)

**Why This Is Good**: Each raw `click()` names what user-event would break, so a reviewer can tell a deliberate choice from a lazy one.

```typescript
// ✅ Excellent pattern demonstrated in this test
act(() => {
  refresh.click(); // raw click: two clicks in one act() batch prove the ref guard before React commits
  refresh.click(); // raw click: a user.dblClick re-renders between clicks and would stop proving it
});
```

### 2. Timing literals tied to the production bound

**Location**: `src/hooks/__tests__/useRealtimeMessages.test.ts:213-215`
**Pattern**: A stated reason for each fake-clock advance
**Knowledge Base**: [timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md)

**Why This Is Good**: The 500 ms advance is explained as half of `waitForSocketReady`'s 1000 ms bound, so the test stays unambiguous if either value changes. `useRealtimeMessages.closes.test.ts` should copy this.

### 3. One malformed-shape table across five consumers

**Location**: `src/components/MoodTracker/__tests__/moodArrayGuards.test.tsx`
**Pattern**: `it.each` over a shared `NON_ARRAY_ROWS` table
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Why This Is Good**: Every consumer of the mood arrays is checked against the same list of malformed shapes, so a new bad shape added to the table is tested against all of them.

### 4. Time pinned to a negative offset

**Location**: `vitest.config.ts` (`TZ: 'America/New_York'`) with `src/utils/__tests__/dateUtils.test.ts` and `src/components/RelationshipTimers/__tests__/EventCountdown.test.tsx`
**Pattern**: Deterministic DST and date-only boundaries
**Knowledge Base**: [timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md)

**Why This Is Good**: The spring-forward and fall-back cases run in a time zone where the UTC-midnight parsing bug actually shows up, and the tests set the clock rather than reading it.

---

## Test File Analysis

### File Metadata

- **File Path**: `src/` (78 files; full list under Reviewed Files)
- **File Size**: 21,896 lines total; largest 857 lines (`src/components/love-notes/__tests__/LoveNoteMessage.test.tsx`)
- **Test Framework**: Vitest 5 on happy-dom, `@testing-library/react`, `@testing-library/user-event`
- **Language**: TypeScript

### Test Structure

- **Describe Blocks**: 199
- **Test Cases (it/test)**: ~866 by regex parse (839 named call sites, several of them `it.each`)
- **Average Test Length**: ~25 lines per test
- **Fixtures Used**: Vitest hooks and per-file render/store helpers; `tests/setup.ts` installs global shims
- **Data Factories Used**: local builders with overrides (`photo()`, `mood()`, `makeEvent()`, `request()`, `baseMessage` spreads); 1 file imports `createAuthBootstrapSession` from `tests/support/factories/`

### Test Scope

- **Test IDs**: DW-numbered `describe` titles in `photoDialogsA11y.test.tsx`; otherwise none
- **Priority Distribution**:
  - P0 (Critical): not counted
  - P1 (High): not counted
  - P2 (Medium): not counted
  - P3 (Low): not counted
  - Unknown: every test except those in `EventsSettings.errorIsolation.test.tsx`, the only file with `[P#]` markers (2 occurrences)

### Assertions Analysis

- **Total Assertions**: 2,383 `expect(` calls
- **Assertions per Test**: ~2.8 (avg)
- **Assertion Types**: jest-dom matchers (`toBeInTheDocument`, `toHaveClass`, `toHaveFocus`, `toHaveAttribute`), value matchers (`toBe`, `toEqual`, `toMatchObject`), spy matchers (`toHaveBeenCalledWith`, `toHaveBeenCalledTimes`)

---

## Context and Integration

### What the Context Said

No context was supplied, so this review did not check the tests against any requirement. The verdict covers how the tests are built, not whether they match a story or a design.

### Related Artifacts

None supplied.

---

## Knowledge Base References

This review consulted the following knowledge base fragments:

- **[test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)** - Definition of Done for tests
- **[data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)** - Factory functions with overrides, naming hardcoded literals
- **[test-levels-framework.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-levels-framework.md)** - Unit vs component vs E2E appropriateness
- **[selective-testing.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/selective-testing.md)** - Tagging and selection
- **[test-healing-patterns.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-healing-patterns.md)** - Failure pattern catalog
- **[selector-resilience.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/selector-resilience.md)** - Locator hierarchy
- **[timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md)** - Deterministic waiting, live-clock fixtures, unawaited promises
- **[criteria-registry.md](../../../.claude/skills/bmad-testarch-test-review/steps-c/criteria-registry.md)** - Rows, severities and gates

For coverage mapping, consult `trace` workflow outputs.

See [tea-index.csv](../../../.claude/skills/bmad-testarch-test-review/resources/tea-index.csv) for the complete knowledge base.

---

## Next Steps

### Immediate Actions (Before Merge)

1. **Replace the type-only assertion at `useRealtimeMessages.retriedJoin.test.ts:169`**. Send `SUBSCRIBED` through the handed-over callback and assert the partner re-lookup, or fold the test into the line-184 case.
   - Priority: P1
   - Owner: test author
   - Estimated Effort: 15 minutes

### Follow-up Actions (Future PRs)

1. **Add an `imageFile()` builder to `ImagePreview.test.tsx`**, which removes the 12 inline `File` constructions.
   - Priority: P2
   - Target: backlog
2. **Rename the four L5 tests, name the two backoff literals and align the absence matcher**. These are renames and new constants only.
   - Priority: P3
   - Target: backlog
3. **Decide whether unit tests should carry `[P#]` markers**. In the baseline they are established in the sampled Playwright specs (7 of 8), but only 1 of 78 `src/` files and 4 of 119 `tests/unit` files use them. No worker scores L2 today, so this is a policy question, not a finding.
   - Priority: P3
   - Target: backlog

### Re-Review Needed?

⚠️ Re-review after the H10 fix: request changes, then re-review.

---

## Decision

**Recommendation**: Request Changes

**Rationale**:
Test quality needs improvement, with a score of 79/100. The verdict follows the registry rule that any HIGH finding requests changes. The one HIGH is a shape-only assertion that cannot tell the hook's status handler from any other function. Everything that would make the suite report green while proving nothing is absent: skips, focus, tautologies, tests without assertions, sleeps, unpinned clocks and leaked state.

> Test quality needs improvement, with a score of 79/100. There are 0 critical violations. 1 high-severity violation (H10) must be fixed before the verdict clears. The remaining 8 findings are low-risk maintainability fixes.

---

## Appendix

### Violation Summary by Location

| Location                                                                   | Severity | Row | Criterion           | Issue                                                     | Fix                             |
| -------------------------------------------------------------------------- | -------- | --- | ------------------- | --------------------------------------------------------- | ------------------------------- |
| `src/components/love-notes/__tests__/ImagePreview.test.tsx:51`             | P2       | M2  | Data Factories      | `File` built inline 12 times                              | Local `imageFile()` builder     |
| `src/components/MoodTracker/__tests__/moodArrayGuards.test.tsx:603`        | P3       | L7  | Assertion style     | `toBeNull()` beside `.not.toBeInTheDocument()` (line 296) | Use one absence matcher         |
| `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:89`       | P3       | L5  | BDD Format          | Name states `onUploadClick`                               | Name the outcome                |
| `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:220`      | P3       | L5  | BDD Format          | Name states `onUploadClick`                               | Name the outcome                |
| `src/components/RelationshipTimers/__tests__/EventCountdown.test.tsx:296`  | P3       | L5  | BDD Format          | Name states `maxCards`                                    | Name the rule                   |
| `src/hooks/__tests__/useRealtimeMessages.closes.test.ts:143`               | P3       | L6  | Magic value         | `1100` unexplained (also :210)                            | Named constant                  |
| `src/hooks/__tests__/useRealtimeMessages.closes.test.ts:183`               | P3       | L6  | Magic value         | `30000` unexplained (also :219, :271, :289)               | Named constant                  |
| `src/hooks/__tests__/useRealtimeMessages.retriedJoin.test.ts:162`          | P3       | L5  | BDD Format          | Name states the callback hand-off                         | Name the behavior               |
| `src/hooks/__tests__/useRealtimeMessages.retriedJoin.test.ts:169`          | P1       | H10 | Explicit Assertions | Callback only type-checked                                | Invoke it and assert the effect |

L6 is reported once per distinct literal per file, with its other lines listed, rather than once per occurrence.

### Quality Trends

| Review Date | Score  | Grade | Critical Issues | Trend       |
| ----------- | ------ | ----- | --------------- | ----------- |
| 2026-09-25  | 0/100  | F     | 2               | —           |
| 2026-10-01  | 79/100 | C     | 0               | ⬆️ Improved |

The 2026-09-25 run reviewed 64 files and found 2 CRITICAL, 47 HIGH, 268 MEDIUM and 142 LOW. Since then:
- The two oversize files were split, which brings the count to 78 files.
- The 232 `fireEvent` uses were converted to user-event or justified on their lines.
- The hard waits, conditional assertions and shared-state leaks are gone.

Both runs used the same baseline sample and the same registry. The earlier run split maintainability across two shards that counted M5, L1 and L3 differently, so per-row changes are approximate, but the overall improvement is clear.

---

## Review Metadata

**Generated By**: BMad TEA Agent (Test Architect)
**Workflow**: testarch-test-review v5.0
**Review ID**: test-review-target-src-20261001
**Timestamp**: 2026-10-01 19:28:13 UTC
**Version**: 1.0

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
- src/components/MoodTracker/__tests__/MoodTracker.partnerLink.test.tsx
- src/components/MoodTracker/__tests__/MoodTracker.syncBadge.test.tsx
- src/components/MoodTracker/__tests__/MoodTracker.todayLabel.test.tsx
- src/components/Navigation/__tests__/AppNavigation.test.tsx
- src/components/PartnerMoodView/__tests__/MoodCard.moodArray.test.tsx
- src/components/PartnerMoodView/__tests__/PartnerMoodView.kit.test.tsx
- src/components/PartnerMoodView/__tests__/PartnerMoodView.requests.test.tsx
- src/components/PartnerMoodView/__tests__/PartnerMoodView.search.test.tsx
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
- src/components/Settings/__tests__/EventsSettings.addEdit.test.tsx
- src/components/Settings/__tests__/EventsSettings.delete.test.tsx
- src/components/Settings/__tests__/EventsSettings.errorIsolation.test.tsx
- src/components/Settings/__tests__/EventsSettings.focus.test.tsx
- src/components/Settings/__tests__/EventsSettings.lifetime.test.tsx
- src/components/Settings/__tests__/EventsSettings.pagination.test.tsx
- src/components/Settings/__tests__/EventsSettings.reconciliation.test.tsx
- src/components/Settings/__tests__/EventsSettings.session.test.tsx
- src/components/Settings/__tests__/EventsSettings.test.tsx
- src/components/Settings/__tests__/EventsSettings.validation.test.tsx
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
- src/hooks/__tests__/useLoveNotes.partnerLink.test.ts
- src/hooks/__tests__/useNetworkStatus.test.ts
- src/hooks/__tests__/usePartnerLinkListener.test.ts
- src/hooks/__tests__/usePartnerMood.test.ts
- src/hooks/__tests__/useRealtimeMessages.closes.test.ts
- src/hooks/__tests__/useRealtimeMessages.messages.test.ts
- src/hooks/__tests__/useRealtimeMessages.rejoin.test.ts
- src/hooks/__tests__/useRealtimeMessages.retriedJoin.test.ts
- src/hooks/__tests__/useRealtimeMessages.retry.test.ts
- src/hooks/__tests__/useRealtimeMessages.test.ts
- src/services/__tests__/loveNoteImageService.test.ts
- src/utils/__tests__/backgroundSync.test.ts
- src/utils/__tests__/dateUtils.test.ts
- src/utils/__tests__/haptics.test.ts
- src/utils/__tests__/moodGrouping.test.ts

## Review Context

- none
