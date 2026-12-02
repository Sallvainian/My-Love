---
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03-quality-evaluation', 'step-03f-aggregate-scores', 'step-04-generate-report']
lastStep: 'step-04-generate-report'
lastSaved: '2026-10-03'
workflowType: 'testarch-test-review'
runScope: 'target'
runKey: 'target-tests'
workflowStatus: 'completed'
inputDocuments:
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

# Test Quality Review: tests/api/ + tests/integration/

**Quality Score**: 99/100 (A - Excellent)
**Raw Deduction Score**: 100/100
**Score Cap**: 99/100
**Score Override Rule**: Highest severity LOW caps effective score at 99: min(raw deduction score 100, 99) = 99.
**Review Date**: 2026-10-03
**Review Scope**: directory (`tests/api/` and `tests/integration/`, 19 files, 74 tests)
**Reviewer**: TEA Agent (for Sallvain)

---

Note: This review audits existing tests; it does not generate tests.
Coverage mapping and coverage gates are out of scope here. Use `trace` for coverage decisions.

## Executive Summary

**Overall Assessment**: Excellent

**Recommendation**: Approve with Comments
**Verdict Rule**: No Critical or High, effective score >= 70, and findings remain => Approve with Comments.

**Context Basis**: none

**Context Waivers Applied**: 0

**Execution Mode**: subagent

### Key Strengths

✅ No hard waits anywhere. Every wait is a bounded condition poll through `recurse` or `recurseUntil`, and no file contains `waitForTimeout`, `sleep(` or `setTimeout(`.
✅ Isolation holds in all 19 files. Every write is undone by the `coupleEvents` fixture, an `afterEach`, or a `cleanup.defer` scoped to the test's own id, prefix or throwaway account. No worker-pool account is linked, unlinked or reset, and the integration migration replays run inside `BEGIN`/`ROLLBACK`.
✅ Every vanilla HTTP or `fetch` call carries a `// playwright-utils deviation:` comment whose reason holds. The installed playwright-utils 4.4.1 `apiRequest` returns only `{ status, body }`, so it cannot expose the response headers these cases assert on.
✅ All 74 tests carry a `[P#]` marker and a behavioral name, all 19 files import `test` from `tests/support/merged-fixtures.ts`, and the largest file is 779 lines.

### Key Weaknesses

❌ [L6] `tests/api/empty-database-error-fallback.spec.ts:108` passes the SQLSTATE `'23514'` (check_violation) unnamed, and line 116 asserts it again, although `tests/support/check-constraint-envelopes.ts:101` exports it as `CHECK_VIOLATION_CODE`.

### Advisory Observations

These are unscored. No registry row covers them, so none changes the score or the recommendation.

ℹ️ Two assertions can never fail: `tests/api/interaction-realtime.spec.ts:60` and `tests/api/couple-broadcast-authorization.spec.ts:296` assert the value that the `recurse` poll just before each one already required. If the condition never holds, the poll times out first.
ℹ️ `tests/api/pkce-code-exchange.spec.ts:142` and `:246` make the throwaway account email unique with `Date.now()` alone. `randomUUID()`, already used elsewhere in the set, removes the same-millisecond collision under `--repeat-each`.
ℹ️ The non-delivery proofs in `couple-broadcast-authorization.spec.ts` (tests at 335, 413, 469) assume Realtime delivers messages in order. The header (50-56) documents this. It holds on the single-node local stack, but on a multi-node Realtime these tests could pass falsely.
ℹ️ In `upload-love-note-image-limits.spec.ts`, the 413, 415 and 401 cases (166-253) defer no removal for a `storagePath` that a regressed 200 response would return; the accepting cases do. No sibling depends on it, since each case compares its own before and after listing.
ℹ️ The `[P2]` cleanup in `check-error-write-boundaries.spec.ts:106-113` deletes with the user's token and expects 204, but PostgREST also answers 204 when RLS filters the DELETE down to zero rows. The parameterized cases delete with the admin key (55-62), which avoids this.
ℹ️ Setup helpers are duplicated inline. `check-constraint-error-mapping.spec.ts:128-147` re-implements `resolveAppUserId`/`resolveOwnPair` from `tests/support/helpers/events.ts`. `profile-name-email-ownership.spec.ts:84-90` writes out the PATCH that its own `patch` helper builds. The outsider-token read repeats at `profile-name-email-ownership.spec.ts:51-53`, `:139-141` and `interaction-authorization.spec.ts:147-149`.
ℹ️ `couple-broadcast-authorization.spec.ts` casts `recurse as unknown as Poll` in 6 tests and hard-codes `{ timeout: 15000/20000, interval: 100 }` in 9 polls, although `tests/support/helpers/recurse.ts` exports `POLL`.
ℹ️ 15 of the 19 files import `log` straight from `@seontechnologies/playwright-utils`, because `tests/support/merged-fixtures.ts` re-exports only `expect`. Adding `export { log }` there would give specs the single entry point the mandate's canonical shape shows.
ℹ️ `upload-love-note-image-limits.spec.ts:281` navigates to a hard-coded `http://localhost:5173/` rather than the configured base URL.
ℹ️ `tests/integration/example-rpc.spec.ts` calls no RPC; it covers the events table's insert and delete lifecycle, so the file name misdescribes it.

### Summary

The two directories are in very good shape. Four independent workers, each reading all 19 files in full, found one scored defect between them: an unnamed SQLSTATE literal, LOW. The rows that decide whether a test can fail or flakes all came back clean: no disabled or focused test, no tautological, missing, unreachable, conditional or shape-only assertion, no hard wait, and no wall-clock value governing a boundary. The one `test.skip` (`pkce-code-exchange.spec.ts:130`) is local-only with a still-true reason, and lines 134-139 throw in CI, so it cannot hide there.

The verdict is computed: no Critical or High finding, an effective score of 99, and one finding remaining, which gives Approve with Comments. The advisory observations are worth reading, especially the two assertions that cannot fail and the sentinel ordering assumption, but none matches a registry row, so they carry no severity. Since the 2026-10-01 review of the same directories (79/100, C, Request Changes, 1 High and 5 Medium), the fixes in #386 cleared every scored finding.

---

## Quality Criteria Assessment

| Criterion                            | Status       | Violations | Basis                                                   | Notes |
| ------------------------------------ | ------------ | ---------- | ------------------------------------------------------- | ----- |
| BDD Format (Given-When-Then)         | ✅ PASS      | 0          | Convention: bddNaming (8 of 8 sampled)                  | All 74 names state behavior in the `[P#] <id> <behavior>` form |
| Test IDs                             | ✅ PASS      | 0          | Convention: testIds (7 of 8 sampled)                    | Convention established, but no file in the set looks up a DOM element, so nothing lacks a test id |
| Priority Markers (P0/P1/P2/P3)       | ✅ PASS      | 0          | Convention: priorityMarkers (7 of 8 sampled)            | 74 of 74 tests carry `[P0]`–`[P2]` |
| Disabled or Focused Tests            | ✅ PASS      | 0          | Absolute                                                | One conditional skip (`pkce-code-exchange.spec.ts:130`) with a documented, still-true reason; throws in CI |
| Hard Waits (sleep, waitForTimeout)   | ✅ PASS      | 0          | Absolute                                                | Every wait is a `recurse`/`recurseUntil` condition poll |
| Determinism (no conditionals)        | ✅ PASS      | 0          | Absolute + Applicability: the file builds dated values  | Loops iterate non-empty constants; ternaries choose request input only; live-clock values are opaque data or one fixture anchor |
| Isolation (cleanup, no shared state) | ✅ PASS      | 0          | Absolute                                                | Fixture, `afterEach` or `cleanup.defer` undoes every write; no test asserts only against its own mock |
| Fixture Patterns                     | ✅ PASS      | 0          | Applicability: the file constructs domain payloads      | No factory bypassed; M5 closed (no DOM events) |
| Data Factories                       | ✅ PASS      | 0          | Applicability: the file constructs domain payloads      | Local `eventBody`/`eventPostBody` builders exist because they need shapes `eventInsert()` cannot produce |
| Network-First Pattern                | ✅ PASS (n/a) | 0         | Applicability: the file navigates and then reads data-dependent content | Gate closed: 18 files never navigate; the one `page.goto` (`upload-love-note-image-limits.spec.ts:281`) only sets an origin for an evaluated `fetch` |
| Playwright Utils Adoption            | ✅ PASS      | 0          | Convention: playwrightUtils (3 of 8 sampled)            | Emerging, not yet house-wide; all 8 vanilla call sites carry true deviation comments |
| Pact.js Utils Adoption               | ✅ PASS (n/a) | 0         | Applicability: the file is a JS/TS Pact artifact        | Gate closed: `@seontechnologies/pactjs-utils` is not installed and the set holds no Pact artifact |
| Explicit Assertions                  | ✅ PASS      | 0          | Absolute                                                | Every test asserts; every type or presence check stands beside a value check |
| Test Length (≤1000 lines)            | ✅ PASS      | 779        | Absolute                                                | Largest file `events-wire-contract.spec.ts`; set totals 4,638 lines |
| Test Duration (≤1.5 min)             | ✅ PASS      | not measured | Absolute                                              | No hard waits; polls cap at 15–20 s and return on success; all 74 tests are parallelizable (`fullyParallel: true`) |
| Flakiness Patterns                   | ✅ PASS      | 0          | Absolute + Applicability                                | H1, H2, H3, H4, M1, M6 all clean |

The one scored finding is registry row L6 (Magic value), which maps to no published criterion row; it is counted in the total below.

**Total Violations**: 0 Critical, 0 High, 0 Medium, 1 Low

**Convention Baseline**: 8 test files sampled outside the review set

The baseline covers 263 eligible test files outside the review set. Ranked by directory distance from the two reviewed directories, the closest 40 were scanned and 8 were read at indices 0, 5, …, 35: `tests/e2e-archive/bottom-nav.spec.ts`, `tests/unit/App.callbackNotice.test.tsx`, `tests/e2e/auth/bootstrap-notification-order.spec.ts`, `tests/e2e/auth/login-kit.spec.ts`, `tests/e2e/errors/empty-database-error-fallback.spec.ts`, `tests/e2e/home/persisted-events-strip.spec.ts`, `tests/e2e/navigation/dock.spec.ts`, `tests/e2e/notes/love-notes.spec.ts`. Results: priorityMarkers 7, testIds 7, bddNaming 8, networkFirst 4, playwrightUtils 3, dataFactories 5, fixtures 7, assertionStyle 7. `bottom-nav.spec.ts` is six empty `test.skip()` stubs from the frozen archive, which is why two keys read 7.

Run-level preconditions: `playwrightUtilsActive` is true (flag on, package installed). `pactjsUtilsActive` is false because the package is not installed. No Pact artifact exists in the review set, so nothing here depends on it.

---

## Quality Score Breakdown

```text
Starting Score:          100
Critical Violations:     -0 × 10 = -0
High Violations:         -0 × 5 = -0
Medium Violations:       -0 × 2 = -0
Low Violations:          -1 × 1 = -1

Bonus Points:
  Excellent BDD:         +5
  Comprehensive Fixtures: +0
  Data Factories:        +0
  Network-First:         +0
  Perfect Isolation:     +5
  All Test IDs:          +0
                         --------
Total Bonus:             +10

Raw Deduction Score:     100/100
Score Cap:               99/100 (LOW)
Effective Score:         99/100
Grade:                   A
```

Bonus reasoning, following the rule the 2026-10-01 run applied: a bonus is awarded only for a criterion shown to hold in every file. Excellent BDD holds (L5 fired nowhere), and so does Perfect Isolation (H4 and C5 fired nowhere). Comprehensive Fixtures is 0 because inline duplicated setup was documented (see Advisory Observations). Data Factories is 0 because a hardcoded data literal fired L6. Network-First and All Test IDs are 0 because these files intercept no navigation and look up no elements, so neither criterion was demonstrated. Before the cap, 100 − 1 + 10 = 109 clamps to 100.

Dimension scores are informational; the ledger above is authoritative. Determinism 100 (A), Isolation 100 (A), Maintainability 98 (A), Performance 100 (A).

---

## Critical Issues (Must Fix)

No critical issues detected. ✅

---

## Recommendations (Should Fix)

### 1. Name the check_violation SQLSTATE

**Severity**: P3 (Low)
**Location**: `tests/api/empty-database-error-fallback.spec.ts:108`
**Row**: L6
**Criterion**: Magic Value
**Knowledge Base**: [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md) (Example 6, Naming the Literals You Do Hardcode)

**Issue Description**:
`'23514'` decides which mapper branch the test exercises. It appears unnamed at line 108 and is asserted again at line 116. The test title says "CHECK mapping", so a reader can guess, but nothing in the file says that 23514 is Postgres `check_violation`. The file already uses the named sibling `UNMAPPED_SQLSTATE` for `XX000`, and `tests/support/check-constraint-envelopes.ts:101` exports `CHECK_VIOLATION_CODE = '23514'`.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
const error = await parseRejectedInsert(
  createDatabaseErrorEnvelope({ code: '23514', message: '' })
);
// ...
expect(mapped.code).toBe('23514');
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended)
import { CHECK_VIOLATION_CODE } from '../support/check-constraint-envelopes';

const error = await parseRejectedInsert(
  createDatabaseErrorEnvelope({ code: CHECK_VIOLATION_CODE, message: '' })
);
// ...
expect(mapped.code).toBe(CHECK_VIOLATION_CODE);
```

**Benefits**:
The literal says which requirement it encodes, and a change to the code value happens in one place shared with `check-constraint-error-mapping.spec.ts`.

**Priority**:
P3: a two-line edit with no effect on what the test proves.

---

## Best Practices Found

### 1. Deviation comments that state a checkable reason

**Location**: `tests/api/upload-love-note-image-limits.spec.ts:102`
**Pattern**: Playwright Utils deviation protocol
**Knowledge Base**: [playwright-utils-mandate.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/playwright-utils-mandate.md)

**Why This Is Good**:
Each of the 8 vanilla call sites in the set says why the utility cannot serve. Every reason was checked against the installed library: `apiRequest`'s response type in v4.4.1 is `{ status; body }` only.

**Code Example**:

```typescript
// ✅ Excellent pattern demonstrated in this test
// playwright-utils deviation: apiRequest returns no response headers, and this case asserts x-ratelimit-remaining.
const response = await request.post(FUNCTION_PATH, {
```

### 2. A skip that cannot hide in CI

**Location**: `tests/api/pkce-code-exchange.spec.ts:130-140`
**Pattern**: Documented, still-true skip reason
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md) (Example 6)

**Why This Is Good**:
The skip applies only locally and only when the mail catcher's URL could not be read. In CI the same condition throws, so a P0 auth test fails rather than going quietly green.

**Code Example**:

```typescript
// ✅ Excellent pattern demonstrated in this test
test.skip(
  !MAILPIT_URL && !process.env.CI,
  'Could not read MAILPIT_URL from `supabase status` (local stack not running?)'
);
if (!MAILPIT_URL) {
  throw new Error('MAILPIT_URL is unset in CI. ... a P0 auth test must fail here, not skip.');
}
```

### 3. Self-healing fixture with one clock reading

**Location**: `tests/support/fixtures/index.ts:108-133` (used by `events-read-window`, `events-stale-refresh-precondition`, `example-rpc`)
**Pattern**: Fixture auto-cleanup before and after; single time anchor
**Knowledge Base**: [timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md) (Example 4), [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md) (Example 2)

**Why This Is Good**:
`coupleEvents` clears the worker pair's rows before and after use. The read-window tests pass the seeded dates and the query's "today" from one `anchor`, so their split at today does not depend on when the test runs.

**Code Example**:

```typescript
// ✅ Excellent pattern demonstrated in this test
const anchor = new Date();
await clearPairEvents(supabaseAdmin, pair);
await use({ /* ... */ anchor, seed: (specs) => seedEvents(supabaseAdmin, pair, specs, anchor) });
await clearPairEvents(supabaseAdmin, pair);
```

### 4. Cleanup registered before the write, scoped to the test's own key

**Location**: `tests/api/check-error-write-boundaries.spec.ts:53-62`
**Pattern**: `cleanup.defer` with an asserted teardown
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md) (Example 2)

**Why This Is Good**:
The delete is registered before the rejected write, so a regression that accepts the write still leaves nothing behind. It targets only the test-generated UUID, and the teardown asserts its own result.

**Code Example**:

```typescript
// ✅ Excellent pattern demonstrated in this test
cleanup.defer(`delete the ${scenario.table} row`, async () => {
  const deleted = await apiRequest({
    method: 'DELETE',
    path: `/rest/v1/${scenario.table}?id=eq.${payload.id}`,
    headers: { apikey: adminKey, Authorization: `Bearer ${adminKey}` },
  });
  expect(deleted.status).toBe(204);
});
```

---

## Test File Analysis

### File Metadata

- **File Path**: `tests/api/` (17 files) and `tests/integration/` (2 files)
- **File Size**: 4,638 lines in total; largest `tests/api/events-wire-contract.spec.ts` (779 lines, 40 KB)
- **Test Framework**: Playwright (`api` and `integration` projects)
- **Language**: TypeScript

### Test Structure

- **Describe Blocks**: 19 (one per file, depth 1)
- **Test Cases (it/test)**: 74 (12 of them generated from loops in `check-constraint-error-mapping` and `check-error-write-boundaries`)
- **Average Test Length**: about 63 lines per test (4,638 / 74, including headers and helpers)
- **Fixtures Used**: merged fixtures in all 19 files: `apiRequest`, `recurse`, `authToken`, `supabaseAdmin`, `supabaseAsUser`, `coupleEvents`, `cleanup`
- **Data Factories Used**: `createCheckWritePayload`, `createInteractionInsert`, `createDatabaseErrorEnvelope`, `eventInsert`, plus local builders `eventBody` and `eventPostBody`

| File | Lines | Tests | `expect` calls |
| --- | ---: | ---: | ---: |
| tests/api/auth-bootstrap-identity.spec.ts | 62 | 1 | 5 |
| tests/api/check-constraint-error-mapping.spec.ts | 374 | 11 | 16 |
| tests/api/check-error-write-boundaries.spec.ts | 133 | 4 | 15 |
| tests/api/claude-bot-config-exposure.spec.ts | 141 | 4 | 14 |
| tests/api/couple-broadcast-authorization.spec.ts | 604 | 7 | 29 |
| tests/api/empty-database-error-fallback.spec.ts | 143 | 5 | 18 |
| tests/api/events-read-window.spec.ts | 321 | 7 | 15 |
| tests/api/events-stale-refresh-precondition.spec.ts | 136 | 2 | 14 |
| tests/api/events-wire-contract.spec.ts | 779 | 7 | 63 |
| tests/api/events-write-wire-shape.spec.ts | 281 | 3 | 22 |
| tests/api/interaction-authorization.spec.ts | 376 | 5 | 28 |
| tests/api/interaction-realtime.spec.ts | 64 | 1 | 4 |
| tests/api/interaction-record-ownership.spec.ts | 93 | 1 | 6 |
| tests/api/photos-keyset-paging.spec.ts | 160 | 2 | 6 |
| tests/api/pkce-code-exchange.spec.ts | 303 | 2 | 22 |
| tests/api/profile-name-email-ownership.spec.ts | 196 | 2 | 23 |
| tests/api/upload-love-note-image-limits.spec.ts | 320 | 6 | 25 |
| tests/integration/claude-bot-config-forward-migration.spec.ts | 97 | 2 | 4 |
| tests/integration/example-rpc.spec.ts | 55 | 2 | 9 |

### Test Scope

- **Test IDs**: in-name IDs such as `DW-81-API-001`, `DE.5-API-004`, `F1-API-001`, `F1-INT-001`, `DW39-API-001`, `INT-001`; some files use descriptive names only
- **Priority Distribution**:
  - P0 (Critical): 24 tests
  - P1 (High): 43 tests
  - P2 (Medium): 7 tests
  - P3 (Low): 0 tests
  - Unknown: 0 tests

### Assertions Analysis

- **Total Assertions**: 338 `expect` calls
- **Assertions per Test**: about 4.6 (avg)
- **Assertion Types**: `toBe`, `toEqual`, `toHaveLength`, `toMatchObject`, `not.toContain`, `rejects.toThrow`, Zod schema parses

---

## Context and Integration

### What the Context Said

No context was supplied (`Context Basis: none`), so nothing in this review checked the tests against a story, an acceptance criterion or a test design. The verdict covers how the tests are built, not whether they match a requirement. The run was keyed to its reviewed target (`target-tests`): the deepest directory containing both reviewed directories is `tests/`, and no story or epic was named. The 2026-10-01 run of the same two directories used the same key, and its report was preserved at `archive/test-review-target-tests-2026-10-01.md` before this one replaced it.

### Related Artifacts

None supplied.

---

## Knowledge Base References

This review consulted the following knowledge base fragments:

- **[test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)** - Definition of Done for tests (no hard waits, ≤1000 lines, <1.5 min, self-cleaning)
- **[data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)** - Factory functions with overrides, naming hardcoded literals
- **[test-levels-framework.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-levels-framework.md)** - E2E vs API vs Component vs Unit appropriateness
- **[selective-testing.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/selective-testing.md)** - Priority tags and selection
- **[timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md)** - Deterministic waits, wall-clock fixtures, unawaited promises
- **[test-healing-patterns.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-healing-patterns.md)**, **[selector-resilience.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/selector-resilience.md)** - Failure signatures and locator hierarchy
- **[playwright-utils-mandate.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/playwright-utils-mandate.md)** - REQUIRED substitutions and deviation protocol (rows M9, L9)
- **[overview.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/overview.md)**, **[api-request.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/api-request.md)**, **[recurse.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/recurse.md)**, **[log.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/log.md)**, **[fixtures-composition.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/fixtures-composition.md)**, **[auth-session.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/auth-session.md)**, **[intercept-network-call.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/intercept-network-call.md)**, **[network-recorder.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/network-recorder.md)**, **[network-error-monitor.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/network-error-monitor.md)**, **[file-utils.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/file-utils.md)**, **[burn-in.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/burn-in.md)** - playwright-utils reference
- **[playwright-cli.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/playwright-cli.md)** - Evidence collection (not applicable here: no spec opens an application page)

For coverage mapping, consult `trace` workflow outputs.

See [tea-index.csv](../../../.claude/skills/bmad-testarch-test-review/resources/tea-index.csv) for complete knowledge base.

---

## Next Steps

### Immediate Actions (Before Merge)

None required. No Critical or High finding.

### Follow-up Actions (Future PRs)

1. **Name the SQLSTATE literal** - use `CHECK_VIOLATION_CODE` at `empty-database-error-fallback.spec.ts:108` and `:116`.
   - Priority: P3
   - Target: backlog
2. **Remove or replace the two assertions that cannot fail** - `interaction-realtime.spec.ts:60`, `couple-broadcast-authorization.spec.ts:296`.
   - Priority: P3 (advisory)
   - Target: backlog
3. **Small hardening** - `randomUUID()` for the PKCE throwaway emails; admin-key cleanup for the `[P2]` photos control; deferred removal in the three upload refusal cases.
   - Priority: P3 (advisory)
   - Target: backlog

### Re-Review Needed?

✅ No re-review needed - approve as-is

---

## Decision

**Recommendation**: Approve with Comments

**Rationale**:
The computed rule applies: no Critical or High finding, an effective score of 99, and one finding remaining give Approve with Comments. The single scored defect, an unnamed SQLSTATE literal, does not change what the test proves. The advisory observations are improvements worth making but match no registry row.

> Test quality is acceptable with 99/100 score. The one Low recommendation can be addressed in a follow-up and does not block merge. No critical issues remain, and the improvements would enhance maintainability.

---

## Appendix

### Violation Summary by Location

| Line | Severity | Criterion | Issue | Fix |
| ---- | -------- | --------- | ----- | --- |
| `tests/api/empty-database-error-fallback.spec.ts:108` | P3 | Magic Value (L6) | Unnamed SQLSTATE `'23514'` (also asserted at :116) | Use `CHECK_VIOLATION_CODE` |

### Quality Trends

| Review Date | Score | Grade | Critical Issues | Trend |
| ----------- | ----- | ----- | --------------- | ----- |
| 2026-10-01 | 79/100 | C | 0 (1 High, 5 Medium, 2 Low) | — |
| 2026-10-03 | 99/100 | A | 0 (1 Low) | ⬆️ Improved |

### Related Reviews

| File | Score | Grade | Critical | Status |
| ---- | ----- | ----- | -------- | ------ |
| tests/api/empty-database-error-fallback.spec.ts | 99/100 | A | 0 | Approved with Comments |
| The other 18 files in the set | 100/100 | A | 0 | Approved |

**Suite Average**: 99.9/100 (A)

---

## Review Metadata

**Generated By**: BMad TEA Agent (Test Architect)
**Workflow**: testarch-test-review v5.0
**Review ID**: test-review-target-tests-20261003
**Timestamp**: 2026-10-03 17:42:03 UTC (run id `2026-10-03T17-42-03-284Z`)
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
- tests/integration/claude-bot-config-forward-migration.spec.ts
- tests/integration/example-rpc.spec.ts

## Review Context

- none
