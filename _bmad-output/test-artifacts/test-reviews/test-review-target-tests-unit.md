---
workflowType: 'testarch-test-review'
runScope: 'target'
runKey: 'target-tests-unit'
workflowStatus: 'completed'
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03-quality-evaluation', 'step-03f-aggregate-scores', 'step-04-generate-report']
lastStep: 'step-04-generate-report'
lastSaved: '2026-10-03'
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
  - vitest.config.ts
---

# Test Quality Review: tests/unit/

**Quality Score**: 56/100 (F - Needs Improvement)
**Raw Deduction Score**: 56/100
**Score Cap**: 79/100
**Score Override Rule**: Highest severity HIGH caps effective score at 79: min(raw deduction score 56, 79) = 56.
**Review Date**: 2026-10-03
**Review Scope**: directory
**Reviewer**: TEA Agent (for Sallvain)

---

Note: This review audits existing tests; it does not generate tests.
Coverage mapping and coverage gates are out of scope here. Use `trace` for coverage decisions.

## Executive Summary

**Overall Assessment**: Needs Improvement

**Recommendation**: Request Changes
**Verdict Rule**: Critical = 0 and High > 0 => Request Changes (1 High).

**Context Basis**: none

**Context Waivers Applied**: 0

**Execution Mode**: subagent

### Key Strengths

✅ No disabled or focused tests, no hard waits, no tautological, unreachable or missing assertions in 1,628 test cases across 119 files.
✅ Isolation is clean: no worker found order-dependent shared state, and every file with three or more tests is grouped under `describe` (max nesting 3).
✅ Time is controlled where it matters: every file that builds an expiry, lifetime or time window pins the clock, and the runner pins `TZ=America/New_York` so date-only parsing regressions fail.
✅ Element lookups in the rendering tests use test ids, roles or labels throughout; no `fireEvent`, no CSS-class or XPath selectors.

### Key Weaknesses

❌ [H10] `tests/unit/utils/offlineErrorHandler.test.ts:121` asserts only the class of the rejection (`rejects.toThrow(OfflineError)`), never its operation or message.
❌ [M3] `tests/unit/stores/notesSlice.queueMultiTab.test.ts:183` asserts on four subjects (server/queue, tab 2 state, upsert/broadcast counts, local copy) under one name.
❌ [M3] `tests/unit/stores/loaderIdentityGuards.messages.test.ts:262` asserts the favorite call, the copy write and the store's optimistic state in one test.
❌ [M3] `tests/unit/stores/accountDataSlices.test.ts:168` asserts the owner's copy, another account's copy and the store mirror in one test.
❌ [M3] `tests/unit/components/AdminPanel.accountData.test.tsx:229` asserts the saved copy, the store and the rendered list in one test.

### Advisory Observations

ℹ️ The seven `loaderIdentityGuards.*.test.ts` files each repeat about 150 lines of identical `vi.fn`/`vi.mock` wiring; a shared mock module beside `loaderIdentityGuardsFixture.ts` would remove it (no registry row: M2 covers domain payloads, not mock wiring).
ℹ️ Many files arm module-level `vi.fn` implementations inside tests and only clear call history between tests, so implementations outlive the test. No current test observes a leftover, but a new test without its own arming would inherit one under the seeded shuffle; a `vi.resetAllMocks()` in `beforeEach`, as `eventsSlice.test.ts` already does, closes it.
ℹ️ Several negative assertions run after a fixed number of microtask turns and would pass vacuously if the effect landed one turn later: `photoImageCache.test.ts:600` and `:648`, `realtimeLeaveContract.test.ts:421`, `AdminPanel.accountData.test.tsx:302`, `partnerSlice.acceptAnnounce.test.ts:83`.
ℹ️ `messageRotation.test.ts:93` ("defaults to today") reads the live clock and asserts only pool membership, so it cannot tell today's message from any other.
ℹ️ Some equalities compare two outputs of the code under test that would both be `null` on failure: `photoService.idempotency.test.ts:238`, `broadcastSchemas.test.ts:168`. `bundledMessageKeys.test.ts` would pass on an empty message list.
ℹ️ `App.localCopyRefresh.test.tsx` carries about 100 lines of `vi.mock` harness copied from `App.eventsSession.test.tsx`; `dbSchema.upgradesToV14.test.ts` rebuilds the pre-upgrade schema inline four times.
ℹ️ `useMoodHistory.test.ts:25` restates the production page size (`PAGE_SIZE = 50`) instead of importing it, so the two can drift without a failure.
ℹ️ Likely-slowest files (not timed): `scripts/provision-claude-bot.test.ts` spawns a child process and HTTP server per test (12), `helpers/events.test.ts` spawns a tsx child per `it.each` case (5), and `a11y/whiteOnColorContrast.test.ts` rescans `src/` five times where `styleKitSweep.test.ts` scans once.

### Summary

The unit suite is strong on the properties that make tests trustworthy: nothing is skipped or focused, nothing sleeps, every test asserts something that can fail, state does not leak between tests, and time-bounded logic runs on a pinned clock. Of 1,628 test cases only one carries a HIGH finding, a class-only rejection check in `offlineErrorHandler.test.ts`, and the sibling test two lines below already pins the operation.

The score of 56 comes mostly from volume of MEDIUM and LOW findings: 12 multi-concern tests (mostly store tests that assert state, local copy and server effects of one action under one name), 6 names that state the mechanism rather than the outcome, 5 unnamed SQLSTATE or count literals, and 4 files that check one thing in two matcher styles. The single HIGH sets the verdict to Request Changes by rule; without it, the MEDIUM and LOW findings alone would score 61, still below the 70 bar.

---

## Quality Criteria Assessment

| Criterion | Status | Violations | Basis | Notes |
| --- | --- | --- | --- | --- |
| BDD Format (Given-When-Then) | ⚠️ WARN | 6 | Convention: bddNaming (8 of 8 sampled) | L5: six names state "handles", "consistently" or a collaborator call rather than the outcome |
| Test IDs | ✅ PASS | 0 | Convention: testIds (3 of 8 sampled) | Emerging (L3 would drop to LOW); gate open, every lookup uses a test id, role or label |
| Priority Markers (P0/P1/P2/P3) | NOT SCORED | 0 | Convention: priorityMarkers (8 of 8 sampled) | Gate open, but no worker step owns row L2, so nothing evaluated it. 7 `[P#]` markers in 4 of 119 files. See Context and Integration |
| Disabled or Focused Tests | ✅ PASS | 0 | Absolute | No `.skip`, `.todo`, `.only`, `xit`, `fit` |
| Hard Waits (sleep, waitForTimeout) | ✅ PASS | 0 | Absolute | The only `setTimeout` calls sit inside a fake socket; `notesSlice.queueRetry` `until()` is a bounded condition poll, not a sleep |
| Determinism (no conditionals) | ✅ PASS | 0 | Absolute | H3: branches inside `it.each` choose the action, never the expected value; H2: every time-bounded value runs on a pinned clock |
| Isolation (cleanup, no shared state) | ✅ PASS | 0 | Absolute | H4 and C5 did not fire; latent mock-implementation carry-over noted under Advisory Observations |
| Fixture Patterns | ✅ PASS | 0 | Applicability: files render with `@testing-library/user-event` a dependency and construct payloads | M5: no `fireEvent` anywhere; M2 did not fire |
| Data Factories | ✅ PASS | 0 | Applicability: files construct domain payloads | M2: payloads come from local builders with overrides or shared fixtures |
| Network-First Pattern | ✅ PASS | 0 | Applicability: 4 files set the URL and then read data-dependent content | `App.callbackNotice`, `App.eventsSession`, `App.localCopyRefresh`, `supabaseClientAuthFlow` stub every source first and wait on a readiness signal |
| Playwright Utils Adoption | ✅ PASS (n/a) | 0 | Convention: playwrightUtils (6 of 8 sampled) | Precondition met (flag on, package installed). M9 needs a Playwright spec and every reviewed file runs on Vitest; L9 open, no file imports `test` from `@playwright/test` |
| Pact.js Utils Adoption | ✅ PASS (n/a) | 0 | Applicability: the reviewed file is a JS/TS Pact artifact | No Pact artifacts in the set, and `@seontechnologies/pactjs-utils` is not installed |
| Explicit Assertions | ❌ FAIL | 1 | Absolute | H10 at `offlineErrorHandler.test.ts:121`; C3, C4, C6 and M6 did not fire |
| One Concern per Test | ⚠️ WARN | 12 | Absolute | M3 (registry row with no published criterion; listed so the counts reconcile) |
| Named Domain Literals | ⚠️ WARN | 5 | Absolute | L6 (registry row with no published criterion): unnamed SQLSTATEs `23514`/`08006`, store count `6`, fetch limit `10` |
| Assertion Style | ⚠️ WARN | 4 | Convention: assertionStyle (8 of 8 sampled) | L7 (registry row with no published criterion): same check in two matcher styles in one file |
| Test Length (≤1000 lines) | ✅ PASS | 991 | Absolute | Largest file `stores/eventsSlice.test.ts`, 991 lines (`wc -l`) |
| Test Duration (≤1.5 min) | ✅ PASS | not measured | Absolute | Static read only: no sleeps or repeated navigation; child-process files noted as likely slowest |
| Flakiness Patterns | ✅ PASS | 0 | Absolute + Applicability | H1, H2, H3, H4, M1, M6 did not fire |
| Mobile Flow Patterns | ✅ PASS (n/a) | 0 | Applicability: the reviewed file is a Maestro flow | No Maestro flows in the set |

**Total Violations**: 0 Critical, 1 High, 12 Medium, 15 Low

**Convention Baseline**: 8 test files sampled outside the review set

Run-level preconditions: `playwrightUtilsActive` is true (flag on, package installed) and the baseline is established, so no unspread-adoption line applies. `pactjsUtilsActive` is false: the package is not installed, so row M10 does not exist for this run.

---

## Quality Score Breakdown

```text
Starting Score:          100
Critical Violations:     -0 × 10 = -0
High Violations:         -1 × 5 = -5
Medium Violations:       -12 × 2 = -24
Low Violations:          -15 × 1 = -15

Bonus Points:
  Excellent BDD:         +0
  Comprehensive Fixtures: +0
  Data Factories:        +0
  Network-First:         +0
  Perfect Isolation:     +0
  All Test IDs:          +0
                         --------
Total Bonus:             +0

Raw Deduction Score:     56/100
Score Cap:               79/100 (HIGH)
Effective Score:         56/100
Grade:                   F
```

Bonus notes: Excellent BDD is 0 because L5 fired. Perfect Isolation is 0 because module-level mock implementations outlive the test that set them in many files (no test observes one today, so it is not H4, but "no shared mutable state" does not hold). All Test IDs is 0 because role and label lookups are used alongside test ids. Fixtures, Data Factories and Network-First do not hold across every file.

---

## Critical Issues (Must Fix)

No critical issues detected. ✅

---

## Recommendations (Should Fix)

### 1. Class-only rejection check

**Severity**: P1 (High)
**Location**: `tests/unit/utils/offlineErrorHandler.test.ts:121`
**Row**: H10
**Criterion**: Explicit Assertions
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
"throws OfflineError when offline" has one assertion, and it constrains only the class of the rejection. Any `OfflineError`, whatever its operation or message, passes, and the test never checks that the wrapped function did not run. None of H10's three exemptions applies. The sibling test at line 124 pins `operation: 'sync-data'`, but H10 is judged per test.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
await expect(withOfflineCheck('save', async () => 42)).rejects.toThrow(OfflineError);
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended)
const fn = vi.fn(async () => 42);
await expect(withOfflineCheck('save', fn)).rejects.toMatchObject({
  name: 'OfflineError',
  operation: 'save',
  message: OFFLINE_RETRY_MESSAGE,
});
expect(fn).not.toHaveBeenCalled();
```

**Benefits**:
The test then fails if the wrong operation is reported, the message drifts, or the wrapped work runs while offline.

**Priority**:
P1 because H10 is a HIGH row: the test stays green while the error's content is wrong. This finding alone sets the verdict to Request Changes.

---

### 2. Multi-concern tests

**Severity**: P2 (Medium)
**Location**: 12 tests, listed below
**Row**: M3
**Criterion**: One Concern per Test
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md) (Example 8)

**Issue Description**:
Each test asserts against three or more subjects (store state, the per-account local copy, the server or queue, the rendered list), so a failure reports under a name that does not say which layer broke. The pattern is concentrated in store tests that verify every effect of one action in one case.

| Location | Subjects | Suggested split |
| --- | --- | --- |
| `stores/notesSlice.queueMultiTab.test.ts:183` | server rows and shared queue; tab 2 state; upsert count and broadcast; local copy | One case per effect, reusing `tab1SendsTab2sNoteAndItIsRejected` setup |
| `stores/loaderIdentityGuards.messages.test.ts:262` | favorite call; copy write; store optimistic state | Move the store assertions into "a confirmed favorite flips the row and records it" |
| `stores/accountDataSlices.test.ts:168` | owner's copy; other account's copy; store mirror | Split out "shows the refreshed rows and favorites in the store" |
| `components/AdminPanel.accountData.test.tsx:229` | saved copy; store; rendered list | Three cases over `completeAcceptedDelete()` |
| `components/AdminPanel.accountData.test.tsx:243` | accessible failure; cancel enabled and row kept; retried delete | Split; line 259 already covers cancel |
| `stores/interactionsSlice.localCopy.test.ts:416` | server read limit; store list and count; saved copy | Extract the refresher lookup, one case per destination |
| `stores/photosSlice.localCopy.test.ts:149` | store state; saved copy; image-fill request | Three cases sharing the 60-row setup |
| `stores/loaderIdentityGuards.customMessages.test.ts:539` | store list; copy write; rotation-pool re-read | One case per outcome, reusing `aRemote()`/`aCustomInput()` |
| `stores/loaderIdentityGuards.customMessages.test.ts:601` | import result; copy write; pool re-read | One case per outcome |
| `stores/notesSlice.offlineQueue.test.ts:157` | store state; local copy; note queue | Three cases over `reconnectAfterThreeOffline()` |
| `stores/notesSlice.offlineQueue.test.ts:180` | server row; store; local copy; reload | Helper for queue-and-drain, separate assertions |
| `stores/settingsSlice.initializeApp.test.ts:223` | seeding; read count; published pool | Mirror the empty-DB split at lines 187, 204, 216 |

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation) — photosSlice.localCopy.test.ts:149
it('first online start: lists every photo, saves the copy, requests the fill', async () => {
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended)
describe('first online start', () => {
  it('lists every photo', async () => { /* state only */ });
  it('saves the listed photos as the copy', async () => { /* savedCopies only */ });
  it('requests the image fill for the account session', async () => { /* fill request only */ });
});
```

**Benefits**:
A failure names the layer that broke, which is the question every sign-out, local-copy and session-guard regression asks first.

**Priority**:
P2: real diagnostic cost, no risk of a false green.

---

### 3. Names that state the mechanism, not the outcome

**Severity**: P3 (Low)
**Location**: 6 tests, listed below
**Row**: L5
**Criterion**: BDD Format (Convention: bddNaming, 8 of 8 sampled)
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md) (Example 8)

| Location | Current name | Suggested name |
| --- | --- | --- |
| `utils/interactionValidation.test.ts:114` | handles empty string | returns an empty string unchanged |
| `utils/messageRotation.test.ts:39` | handles December 31st | formats the last day of the year without rolling into the next |
| `utils/dateFormat.test.ts:14` | [P0] should format dates consistently | [P0] formats a local date as its zero-padded YYYY-MM-DD wall-clock day |
| `utils/dateFormat.test.ts:22` | [P0] should handle edge case dates (midnight, DST transitions) | [P0] maps instants around midnight and both DST transitions to the New York calendar day |
| `utils/offlineErrorHandler.test.ts:113` | executes the function when online | returns the wrapped operation's result when online |
| `stores/settingsSlice.initializeApp.test.ts:223` | skips default message loader when IndexedDB already contains messages | keeps the stored pool and does not reseed when IndexedDB already has messages |

**Benefits**: the failure line becomes the bug report. **Priority**: P3, rename only.

---

### 4. Unnamed domain literals

**Severity**: P3 (Low)
**Location**: 5 sites, listed below
**Row**: L6
**Criterion**: Named Domain Literals
**Knowledge Base**: [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md) (Example 6)

| Location | Literal | Fix |
| --- | --- | --- |
| `stores/notesSlice.queueMultiTab.test.ts:230` | `'23514'` | Import `CHECK_VIOLATION_CODE` from `tests/support/check-constraint-envelopes.ts` (already exported there) |
| `stores/notesSlice.offlineQueue.test.ts:327` (also 403, 513) | `'23514'` | Same import; the file already names `INSUFFICIENT_PRIVILEGE = '42501'` |
| `stores/notesSlice.queueRetry.test.ts:200` | `'08006'` | `const CONNECTION_FAILURE = '08006'; // SQLSTATE connection_failure` |
| `services/dbSchema.v15MessageData.test.ts:168` | `toBe(6)` | Assert the named store list, or name the count with the list in a comment |
| `stores/moodSlice.test.ts:274` | `fetchPartnerMoods(10)` | Drop the argument or name it, as `moodSlice.partnerMoodsCopy.test.ts` does with `PARTNER_MOOD_LIMIT` |

**Benefits**: the reader sees which rejection path or schema shape the test encodes. **Priority**: P3.

---

### 5. One check written in two matcher styles

**Severity**: P3 (Low)
**Location**: 4 files, listed below
**Row**: L7
**Criterion**: Assertion Style (Convention: assertionStyle, 8 of 8 sampled)
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md) (Example 8)

| Location | Mix | Fix |
| --- | --- | --- |
| `services/moodService.test.ts:168` (also 409) | `expect(x.length).toBe(1)` vs `toHaveLength(1)` elsewhere in the file | Use `toHaveLength` |
| `services/storageSchema.test.ts:501` | `.contains(...)).toBe(true)` at 143 vs `toContain(...)` at 501; same split for absence | One membership form throughout |
| `api/moodSyncService.test.ts:251` | per-field `toBe` vs `toMatchObject({ synced, failed })` in every other case | `toMatchObject` |
| `utils/offlineErrorHandler.test.ts:32` | per-field `toBe` at 17–20 vs `toMatchObject` at 32–37 for the same defaults | Keep one form |

**Benefits**: one dialect per file; `toHaveLength`/`toContain` also print the actual collection on failure. **Priority**: P3.

---

## Best Practices Found

### 1. Runner pinned to a negative-offset time zone

**Location**: `vitest.config.ts` (`env.TZ: 'America/New_York'`), exercised by `tests/unit/utils/dateFormat.test.ts` and `tests/unit/helpers/events.test.ts`
**Pattern**: Make the date-only parsing regression observable
**Knowledge Base**: [timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md) (Example 4)

**Why This Is Good**:
Under UTC the correct `parseEventDate` and the broken `new Date('YYYY-MM-DD')` are indistinguishable. Pinning a negative offset turns that whole class of bug into a red test, and `helpers/events.test.ts` additionally runs cases in a child process under `TZ=America/Nuuk`.

### 2. Seeded shuffle with automatic spy restore

**Location**: `vitest.config.ts` (`restoreMocks: true`, `sequence.seed` from `SEED`)
**Pattern**: Order-independence checked, and replayable
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md) (Example 2)

**Why This Is Good**:
A shuffled CI run catches order dependence, and the seed makes any failure replay exactly.

### 3. Fake user-event timers wired correctly

**Location**: files that fake `setTimeout` alongside `userEvent`
**Pattern**: `userEvent.setup({ advanceTimers })` plus a `jest` shim, or faking only the clock under test
**Knowledge Base**: [timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md)

**Why This Is Good**:
It avoids the Testing Library hang under Vitest fake timers without falling back to real sleeps.

---

## Test File Analysis

### File Metadata

- **File Path**: `tests/unit/` (119 test files)
- **File Size**: 38,058 lines (`wc -l`); largest `stores/eventsSlice.test.ts` at 991 lines
- **Test Framework**: Vitest (happy-dom) with @testing-library/react and @testing-library/user-event
- **Language**: TypeScript

### Test Structure

- **Describe Blocks**: 356
- **Test Cases (it/test)**: 1,628
- **Average Test Length**: about 23 lines per test (38,058 lines / 1,628 tests, including setup)
- **Fixtures Used**: 12 helper modules beside the tests (`accountDataFixtures`, `moodSliceFixture`, `notesSliceQueueFixture`, `notesSliceCopyFixture`, `loaderIdentityGuardsFixture`, `fakeMoodRealtime`, `fakeInteractionsBackend`, `fakeMoodsBackend`, `persistedBlob`, `fakeAccountDataApis`, `fakeEventsBackend`, `dbSchemaFixtures`)
- **Data Factories Used**: local `make*`/builder helpers and `tests/support/factories/*`

### Test Scope

- **Test IDs**: none in the `{EPIC}.{STORY}-UNIT-{SEQ}` form except a header comment in `components/eventsValidationMirrors.test.ts` (`DE.5-UNIT-001`)
- **Priority Distribution**:
  - P0 (Critical): 6 tests (`dbSchema.indexes`, `dateFormat`, `moodGrouping`)
  - P1 (High): 0 tests in test names (one `[P1]` in a header comment)
  - P2 (Medium): 0 tests
  - P3 (Low): 0 tests
  - Unknown: 1,622 tests

### Assertions Analysis

- **Total Assertions**: 4,251 `expect(` calls
- **Assertions per Test**: 2.6 (avg)
- **Assertion Types**: `toBe`, `toEqual`, `toMatchObject`, `toHaveLength`, `toContain`, `toHaveBeenCalledWith`, `rejects.toMatchObject`/`toThrow`, jest-dom matchers (`toBeInTheDocument`, `toHaveAccessibleName`)

---

## Context and Integration

### What the Context Said

No context was supplied (`context_basis: none`): no story, test design or changed source accompanied the review, so nothing here checked the tests against a requirement. The verdict speaks to how the tests are built.

### Scoring gap: Priority Markers (row L2)

The `priorityMarkers` baseline is `established` (8 of 8 sampled), so row L2 (LOW, one per test without a marker) is open. None of the four worker steps (`step-03a/b/c/e`) lists L2 among its rows, and step 3F forbids the aggregator from evaluating quality itself, so L2 produced no violations and the Priority Markers row reads NOT SCORED rather than PASS. The 2026-09-25 and 2026-10-01 reviews recorded the same gap. If L2 were scored as the schedule directs, about 1,622 unmarked tests would add about 1,622 LOW deductions and floor the score at 0. That is the baseline-sampling caveat at full size: all 8 sampled files are Playwright specs (`tests/api`, `tests/e2e`), because no other Vitest directory sits closer to `tests/unit/`, so a Playwright house rule is being applied to a Vitest suite that never adopted it. The same caveat applies, with far less effect, to L5 and L7.

### Judgment calls recorded

- **M6, `stores/interactionsSlice.localCopy.test.ts:259`, `:274`, `:568`**: `void store.getState().loadInteractionHistory()` discards a promise whose mocked server read never settles by design. Each test then waits on the specific inner step it asserts, so no assertion can run before its effect. The performance worker did not count these; read literally ("not awaited and not explicitly returned") they would be 3 MEDIUM findings and the score would be 50.
- **H1, `stores/notesSlice.queueRetry.test.ts:102-107`**: `until()` yields with `setImmediate` until a condition holds, bounded at 1,000 turns, then asserts the condition. It waits on a condition, not a duration, so the determinism worker did not count it as a hard wait.
- **C5, `api/moodApi.test.ts:47`, `:59`, `:68`**: these assert on `FakeMoodsBackend` without calling `moodApi`, but they check results the fake computes (duplicate-key and conflict errors), not values the test configured, so C5 did not fire.

### Run notes

- Execution: four subagent workers. The performance worker launched late because the session's 20-subagent limit was shared with sibling review runs; the isolation, determinism and maintainability workers each split part of their reading across forks of themselves under the same rules.
- Eleven maintainability locations and the H10 location were checked against the source by the orchestrator; every cited line matched.

### Related Artifacts

No story file or test design was supplied.

---

## Knowledge Base References

This review consulted the following knowledge base fragments (under `.claude/skills/bmad-testarch-test-review/resources/knowledge/`):

- **test-quality.md** - Definition of Done for tests (no hard waits, ≤1000 lines, <1.5 min, self-cleaning, assertions that can fail, one concern)
- **data-factories.md** - Factory functions with overrides; naming the literals a test hardcodes on purpose
- **test-levels-framework.md** - Unit vs integration vs E2E appropriateness
- **selective-testing.md** - Tag and priority-based selection
- **test-healing-patterns.md** - Common failure signatures
- **selector-resilience.md** - Test id > role/label > text > CSS hierarchy
- **timing-debugging.md** - Deterministic waits, wall-clock fixtures, unawaited promises
- **criteria-registry.md** (`steps-c/`) - Every row, severity and gate used above

For coverage mapping, consult `trace` workflow outputs.

---

## Next Steps

### Immediate Actions (Before Merge)

1. **Constrain the offline rejection** - replace `rejects.toThrow(OfflineError)` at `offlineErrorHandler.test.ts:121` with a `toMatchObject` on name, operation and message, and assert the wrapped function did not run.
   - Priority: P1
   - Owner: test author
   - Estimated Effort: under 15 minutes

### Follow-up Actions (Future PRs)

1. **Split the 12 multi-concern store and AdminPanel tests** - one subject per test, reusing the setup helpers each file already has.
   - Priority: P2
   - Target: backlog
2. **Rename 6 tests, name 5 literals, unify 4 matcher mixes** - mechanical edits listed in Recommendations 3–5.
   - Priority: P3
   - Target: backlog
3. **Give row L2 an owner, or scope the baseline by runner** - so Priority Markers is either scored or explicitly n/a for a Vitest review set. This is a workflow fix, not a test fix.
   - Priority: P3
   - Target: backlog

### Re-Review Needed?

⚠️ Re-review after the H10 fix: the verdict is Request Changes until the HIGH is gone, and the MEDIUM and LOW findings alone would still score 61, below 70.

---

## Decision

**Recommendation**: Request Changes

**Rationale**:
The verdict is computed: one HIGH finding (H10) means Request Changes, and the effective score of 56 is also below 70. The suite has no critical issues and is solid where it matters most, with determinism, isolation and assertion reachability all clean. What remains is one under-constrained assertion and a backlog of diagnostic and naming debt, concentrated in the store tests.

> Test quality needs improvement with 56/100 score. The single HIGH finding must be fixed before the verdict can change, and the MEDIUM and LOW findings alone would still score 61, below 70. 0 critical violations detected.

---

## Appendix

### Violation Summary by Location

| Location | Severity | Criterion | Issue | Fix |
| --- | --- | --- | --- | --- |
| `api/moodSyncService.test.ts:251` | P3 | L7 | Per-field `toBe` vs `toMatchObject` | `toMatchObject` |
| `components/AdminPanel.accountData.test.tsx:229` | P2 | M3 | Copy, store and list in one test | Split by layer |
| `components/AdminPanel.accountData.test.tsx:243` | P2 | M3 | Failure, cancel and retry in one test | Split |
| `services/dbSchema.v15MessageData.test.ts:168` | P3 | L6 | Unnamed store count `6` | Assert named list |
| `services/moodService.test.ts:168` | P3 | L7 | `.length).toBe` vs `toHaveLength` | `toHaveLength` |
| `services/storageSchema.test.ts:501` | P3 | L7 | `.contains().toBe` vs `toContain` | One form |
| `stores/accountDataSlices.test.ts:168` | P2 | M3 | Two copies and store mirror | Split store half |
| `stores/interactionsSlice.localCopy.test.ts:416` | P2 | M3 | Server, store, copy | Split by destination |
| `stores/loaderIdentityGuards.customMessages.test.ts:539` | P2 | M3 | List, copy, pool re-read | Split |
| `stores/loaderIdentityGuards.customMessages.test.ts:601` | P2 | M3 | Result, copy, pool re-read | Split |
| `stores/loaderIdentityGuards.messages.test.ts:262` | P2 | M3 | Call, copy, store state | Move store asserts |
| `stores/moodSlice.test.ts:274` | P3 | L6 | Unnamed limit `10` | Drop or name |
| `stores/notesSlice.offlineQueue.test.ts:157` | P2 | M3 | State, copy, queue | Split |
| `stores/notesSlice.offlineQueue.test.ts:180` | P2 | M3 | Server, state, copy, reload | Split |
| `stores/notesSlice.offlineQueue.test.ts:327` | P3 | L6 | Unnamed `'23514'` | `CHECK_VIOLATION_CODE` |
| `stores/notesSlice.queueMultiTab.test.ts:183` | P2 | M3 | Four subjects | Split |
| `stores/notesSlice.queueMultiTab.test.ts:230` | P3 | L6 | Unnamed `'23514'` | `CHECK_VIOLATION_CODE` |
| `stores/notesSlice.queueRetry.test.ts:200` | P3 | L6 | Unnamed `'08006'` | Named constant |
| `stores/photosSlice.localCopy.test.ts:149` | P2 | M3 | State, copy, fill request | Split |
| `stores/settingsSlice.initializeApp.test.ts:223` | P2 | M3 | Seeding, read count, pool | Mirror empty-DB split |
| `stores/settingsSlice.initializeApp.test.ts:223` | P3 | L5 | Names a collaborator call | Rename |
| `utils/dateFormat.test.ts:14` | P3 | L5 | "consistently" | Rename |
| `utils/dateFormat.test.ts:22` | P3 | L5 | "handle edge case dates" | Rename |
| `utils/interactionValidation.test.ts:114` | P3 | L5 | "handles empty string" | Rename |
| `utils/messageRotation.test.ts:39` | P3 | L5 | "handles December 31st" | Rename |
| `utils/offlineErrorHandler.test.ts:32` | P3 | L7 | Per-field `toBe` vs `toMatchObject` | One form |
| `utils/offlineErrorHandler.test.ts:113` | P3 | L5 | "executes the function" | Rename |
| `utils/offlineErrorHandler.test.ts:121` | P1 | H10 | Class-only rejection check | `toMatchObject` + not-called |

All paths are under `tests/unit/`.

### Quality Trends

| Review Date | Score | Grade | Critical Issues | Trend |
| --- | --- | --- | --- | --- |
| 2026-10-01 | 36/100 | F | 0 | — |
| 2026-10-03 | 56/100 | F | 0 | ⬆️ Improved |

The 2026-10-01 report (3 High, 17 Medium, 20 Low) is archived at `archive/test-review-target-tests-unit-2026-10-01.md`. Different reviewers ran each review, so part of the movement may be reviewer variance rather than code change.

### Related Reviews

Files with findings; the other 100 files scored 100/100 (A).

| File | Score | Grade | Critical | Status |
| --- | --- | --- | --- | --- |
| `utils/offlineErrorHandler.test.ts` | 79/100 | C | 0 | Request Changes |
| `stores/notesSlice.queueMultiTab.test.ts` | 89/100 | B | 0 | Approve with Comments |
| `stores/loaderIdentityGuards.messages.test.ts` | 89/100 | B | 0 | Approve with Comments |
| `stores/accountDataSlices.test.ts` | 89/100 | B | 0 | Approve with Comments |
| `components/AdminPanel.accountData.test.tsx` | 89/100 | B | 0 | Approve with Comments |
| `stores/interactionsSlice.localCopy.test.ts` | 89/100 | B | 0 | Approve with Comments |
| `stores/photosSlice.localCopy.test.ts` | 89/100 | B | 0 | Approve with Comments |
| `stores/loaderIdentityGuards.customMessages.test.ts` | 89/100 | B | 0 | Approve with Comments |
| `stores/notesSlice.offlineQueue.test.ts` | 89/100 | B | 0 | Approve with Comments |
| `stores/settingsSlice.initializeApp.test.ts` | 89/100 | B | 0 | Approve with Comments |
| `utils/dateFormat.test.ts` | 98/100 | A | 0 | Approve with Comments |
| `utils/interactionValidation.test.ts` | 99/100 | A | 0 | Approve with Comments |
| `utils/messageRotation.test.ts` | 99/100 | A | 0 | Approve with Comments |
| `stores/notesSlice.queueRetry.test.ts` | 99/100 | A | 0 | Approve with Comments |
| `services/dbSchema.v15MessageData.test.ts` | 99/100 | A | 0 | Approve with Comments |
| `stores/moodSlice.test.ts` | 99/100 | A | 0 | Approve with Comments |
| `services/moodService.test.ts` | 99/100 | A | 0 | Approve with Comments |
| `services/storageSchema.test.ts` | 99/100 | A | 0 | Approve with Comments |
| `api/moodSyncService.test.ts` | 99/100 | A | 0 | Approve with Comments |

**Suite Average**: 98.9/100 (A) per file. The directory score of 56 is lower because the ledger deducts every finding from a single 100.

Dimension scores (informational; the ledger above is authoritative): Determinism 90 (A), Isolation 100 (A), Maintainability 10 (F), Performance 100 (A).

---

## Review Metadata

**Generated By**: BMad TEA Agent (Test Architect)
**Workflow**: testarch-test-review v5.0
**Review ID**: test-review-target-tests-unit-20261003
**Timestamp**: 2026-10-03 13:05:00
**Version**: 1.0

---

## Feedback on This Review

If you have questions or feedback on this review:

1. Review patterns in the knowledge base: `.claude/skills/bmad-testarch-test-review/resources/knowledge/`
2. Consult `tea-index.csv` for detailed guidance
3. Request clarification on specific violations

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
