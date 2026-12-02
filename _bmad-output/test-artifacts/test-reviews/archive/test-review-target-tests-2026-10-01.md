---
workflowType: 'testarch-test-review'
runScope: 'target'
runKey: 'target-tests'
workflowStatus: 'completed'
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03-quality-evaluation', 'step-03f-aggregate-scores', 'step-04-generate-report']
lastStep: 'step-04-generate-report'
lastSaved: '2026-10-01'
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

**Quality Score**: 79/100 (C - Acceptable)
**Raw Deduction Score**: 88/100
**Score Cap**: 79/100
**Score Override Rule**: Highest severity HIGH caps effective score at 79: min(raw deduction score 88, 79) = 79.
**Review Date**: 2026-10-01
**Review Scope**: directory (`tests/api/` and `tests/integration/`, 19 files)
**Reviewer**: TEA Agent (for Sallvain)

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

### Key Strengths

✅ No determinism defects in 19 files: no hard waits, no committed skips or focus, no tautological or shape-only assertions, and every wait is a bounded `recurse` condition poll.
✅ Cleanup is registered with `cleanup.defer` before the write it guards, so a test that fails partway still tears down. Data is scoped to each worker's account pair.
✅ Every test name states a behavior and carries a `[P0]`–`[P2]` marker. Every file imports `test` from `tests/support/merged-fixtures.ts`, and every vanilla Playwright or SDK call carries a `// playwright-utils deviation:` comment.

### Key Weaknesses

❌ [H4] `claude-bot-config-exposure.spec.ts:84`: F1-API-003 posts a probe row to the global `claude_bot_config` table and never deletes it. If RLS regressed, the row would persist and fail three tests in two files on every later run.
❌ [M2] `check-constraint-error-mapping.spec.ts:183` builds an interactions insert inline when `createInteractionInsert` already exists.
❌ [M3] `couple-broadcast-authorization.spec.ts:361` asserts read isolation and write injection in one test whose name describes only reading.
❌ [M2] `events-wire-contract.spec.ts:262`: the same events POST body is written inline five times.
❌ [M2] `events-write-wire-shape.spec.ts:125`: the same `seedEvent` spec and preamble are repeated in three tests.

### Advisory Observations

ℹ️ `couple-broadcast-authorization.spec.ts` proves non-delivery with sentinel messages, which relies on Realtime delivering in order. The file header says that holds only on the single-node local stack; on a multi-node deployment a leak could arrive after its sentinel and pass unseen.
ℹ️ `interaction-authorization.spec.ts:331` sends the anon POST with a factory-generated id the test never keeps. If the anon grant regressed, no deferred delete could reach that row. Every other insert in the file binds its id first.
ℹ️ `pkce-code-exchange.spec.ts:142,246` make throwaway emails unique with `Date.now()`; the rest of the suite uses `randomUUID()`.
ℹ️ `couple-broadcast-authorization.spec.ts` casts the `recurse` fixture to a hand-written `Poll` type (`recurse as unknown as Poll`) in all six tests, discarding the utility's types; `interaction-realtime.spec.ts` uses the same fixture with no cast.
ℹ️ `photos-keyset-paging.spec.ts:113` seeds paging rows with `createCheckWritePayload` (the DW-38 CHECK-probe factory) instead of `createPhotoInsert` from `tests/support/factories/photos.ts`.
ℹ️ `upload-love-note-image-limits.spec.ts:125` asserts `x-ratelimit-remaining` only with `toBeDefined()`; a value bound would tell a real counter from an empty header.
ℹ️ `events-wire-contract.spec.ts` DE.5-API-008b and `tests/integration/example-rpc.spec.ts` exercise test support code (`clearOwnPairEvents`, the `coupleEvents` seed) rather than application behavior.

### Summary

The two directories are in good shape on the dimensions that make a suite lie: determinism and performance score 100, nothing is skipped or focused, and every assertion can fail on a wrong value. The score is capped at 79 by one HIGH isolation finding. A security probe in `claude-bot-config-exposure.spec.ts` writes to a table shared by every worker and every run, with no teardown. It only leaves residue if the RLS rule it guards has already broken, but the residue would then make three unrelated tests fail permanently. The fix is one `cleanup.defer` call, the same pattern `check-constraint-error-mapping.spec.ts` already uses.

The remaining findings are maintainability: four places where a payload is built by hand although a factory exists or the same literal repeats three or more times, one test that covers two security properties under one name, and two unnamed domain literals. None of them blocks on its own. Against the previous review of this scope (2026-09-25: 70/100, 3 High, 10 Medium, 5 Low), the suite has improved: the score is up 9 points and HIGH findings are down from 3 to 1.

---

## Quality Criteria Assessment

| Criterion | Status | Violations | Basis | Notes |
| --- | --- | --- | --- | --- |
| BDD Format (Given-When-Then) | ✅ PASS | 0 | Convention: bddNaming (8 of 8 sampled) | Every test name states a behavior |
| Test IDs | ✅ PASS (n/a) | 0 | Convention: testIds (7 of 8 sampled) | No reviewed file locates a DOM element, so L3 cannot fire |
| Priority Markers (P0/P1/P2/P3) | ✅ PASS | 0 | Convention: priorityMarkers (7 of 8 sampled) | 63 of 63 test declarations carry a marker (22 P0, 33 P1, 7 P2, 1 from a per-row template) |
| Disabled or Focused Tests | ✅ PASS | 0 | Absolute | One conditional skip at `pkce-code-exchange.spec.ts:130` is exempt: reason on the statement, and CI throws instead of skipping |
| Hard Waits (sleep, waitForTimeout) | ✅ PASS | 0 | Absolute | No bare timers; all waits are bounded `recurse` polls |
| Determinism (no conditionals) | ✅ PASS | 0 | Absolute + Applicability | H2: every live-clock read is opaque data; H3: no branch decides what is asserted |
| Isolation (cleanup, no shared state) | ❌ FAIL | 1 | Absolute | H4 at `claude-bot-config-exposure.spec.ts:84` |
| Fixture Patterns | ⚠️ WARN | 4 | Applicability: the file constructs domain payloads | M2 ×4 (shared with Data Factories) |
| Data Factories | ⚠️ WARN | 4 | Applicability: the file constructs domain payloads | Two factory bypasses, two repeated inline payloads |
| Network-First Pattern | ✅ PASS (n/a) | 0 | Applicability: the file navigates and then reads data-dependent content | 18 files never navigate; the one `page.goto` reads no page content |
| Playwright Utils Adoption | ✅ PASS | 0 | Convention: playwrightUtils (2 of 8 sampled) | Emerging convention; every vanilla call carries a deviation comment; all files use merged-fixtures |
| Pact.js Utils Adoption | ✅ PASS (n/a) | 0 | Applicability: the reviewed file is a JS/TS Pact artifact | No Pact artifacts; `@seontechnologies/pactjs-utils` is not installed |
| Explicit Assertions | ✅ PASS | 0 | Absolute + Applicability | C3, C4, H10 and M6 pass; shape checks always sit beside value assertions |
| Test Length (≤1000 lines) | ✅ PASS | 791 | Absolute | Largest file `events-wire-contract.spec.ts` |
| Test Duration (≤1.5 min) | ✅ PASS | UNVERIFIED | Absolute | Not measured; no H1 or M1 evidence; polls bounded at 15–20 s |
| Flakiness Patterns | ❌ FAIL | 1 | Absolute + Applicability | H4 (shared global row); H1, H2, H3, M1 and M6 clear |

**Total Violations**: 0 Critical, 1 High, 5 Medium, 2 Low

**Convention Baseline**: 8 test files sampled outside the review set

Two findings sit outside the criteria table's mapping and are counted in the total above: M3 (multi-concern test, ×1) and L6 (magic value, ×2).

Run-level preconditions: `playwrightUtilsActive` is true (flag on, package installed), and adoption outside the review set is `emerging` (2 of 8 sampled), so M9 and L9 were scored one step lower; neither fired. `pactjsUtilsActive` is false because the package is not installed, so M10 does not exist for this run; there are no contract tests to apply it to.

---

## Quality Score Breakdown

```text
Starting Score:          100
Critical Violations:     -0 × 10 = -0
High Violations:         -1 × 5 = -5
Medium Violations:       -5 × 2 = -10
Low Violations:          -2 × 1 = -2

Bonus Points:
  Excellent BDD:         +5
  Comprehensive Fixtures: +0
  Data Factories:        +0
  Network-First:         +0
  Perfect Isolation:     +0
  All Test IDs:          +0
                         --------
Total Bonus:             +5

Raw Deduction Score:     88/100
Score Cap:               79/100 (HIGH)
Effective Score:         79/100
Grade:                   C
```

Bonus reasoning: Excellent BDD holds in every file. Comprehensive Fixtures and Data Factories are 0 because M2 fired. Perfect Isolation is 0 because H4 fired. Network-First and All Test IDs are 0 because these files intercept no navigation and look up no elements, so neither criterion was demonstrated anywhere; a bonus is awarded only for a criterion shown to hold.

Dimension scores (informational; the ledger above is authoritative): Determinism 100 (A), Isolation 90 (A-), Maintainability 71 (C), Performance 100 (A).

---

## Critical Issues (Must Fix)

No critical issues detected. ✅

---

## Recommendations (Should Fix)

### 1. Probe write to a global table has no teardown

**Severity**: P1 (High)
**Location**: `tests/api/claude-bot-config-exposure.spec.ts:84`
**Row**: H4
**Criterion**: Isolation (cleanup, no shared state)
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
F1-API-003 posts a row with key `f1-probe-<uuid>` to `public.claude_bot_config` and registers no `cleanup.defer` or `afterEach`. That table is not scoped to a worker: every worker and every run shares it. On the passing path RLS refuses the write, so nothing is left behind. If the policy regressed and the write committed, the probe row would stay. F1-API-003 (line 106), F1-API-004 (line 125) and `tests/integration/claude-bot-config-forward-migration.spec.ts` F1-INT-001 (lines 60 and 71) all assert the table holds exactly the two identifier keys, so all three would then fail on every run until someone deleted the row by hand. The first failure would correctly report the regression; every one after it would report a stale row instead.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
const write = await apiRequest<PostgrestErrorBody>({
  method: 'POST',
  path: TABLE_PATH,
  headers: { Authorization: `Bearer ${authToken}`, Prefer: 'return=representation' },
  body: { key: probeKey, value: 'probe-not-a-secret' },
});
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended): add `cleanup` to the test's fixtures and
// register the delete before the POST, as check-constraint-error-mapping.spec.ts does.
cleanup.defer('delete any committed claude_bot_config probe', async () => {
  await apiRequest({
    method: 'DELETE',
    path: `${TABLE_PATH}?key=eq.${probeKey}`,
    headers: serviceRoleHeaders(),
  });
});
const write = await apiRequest<PostgrestErrorBody>({ /* unchanged */ });
```

**Benefits**:
A regression produces one honest failure instead of a permanent cascade. The delete matches only this test's UUID-suffixed key, so it cannot touch the two identifier rows.

**Priority**:
HIGH by registry row H4: state that survives a test makes the result depend on run order.

---

### 2. Interactions insert built by hand beside an existing factory

**Severity**: P2 (Medium)
**Location**: `tests/api/check-constraint-error-mapping.spec.ts:183`
**Row**: M2
**Criterion**: Data Factories
**Knowledge Base**: [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)

**Issue Description**:
The `interactions_type_check` probe builds `{ id, type, from_user_id, to_user_id }` inline, although `tests/support/factories/interaction-record-ownership.ts` exports `createInteractionInsert` for this shape. The photos, love_notes and partner_requests rows in the same `REJECTIONS` array already go through a factory.

**Current Code**:

```typescript
body: (userId: string, partnerId: string) => ({
  id: randomUUID(),
  type: 'hug',
  from_user_id: userId,
  to_user_id: partnerId,
}),
```

**Recommended Improvement**:

```typescript
body: (userId: string, partnerId: string) =>
  createInteractionInsert({ type: DISALLOWED_INTERACTION_TYPE, from_user_id: userId, to_user_id: partnerId }),
```

**Benefits**: A schema change to `interactions` is absorbed in one place.

**Priority**: MEDIUM by registry row M2.

---

### 3. Insert body rebuilt field by field from the record factory

**Severity**: P2 (Medium)
**Location**: `tests/api/interaction-record-ownership.spec.ts:50`
**Row**: M2
**Criterion**: Data Factories
**Knowledge Base**: [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)

**Issue Description**:
The test calls `createInteractionRecord(...)` and then copies five fields into a new object. `createInteractionInsert`, exported from the same module, returns exactly that: the record without `created_at`.

**Current Code**:

```typescript
const insert = {
  id: record.id,
  type: record.type,
  from_user_id: record.from_user_id,
  to_user_id: record.to_user_id,
  viewed: record.viewed,
};
```

**Recommended Improvement**:

```typescript
const insert = createInteractionInsert({ from_user_id: userId, to_user_id: partnerId, type: 'kiss', viewed: false });
// use insert.id where the test now uses record.id
```

**Benefits**: The column-grant rule (no `created_at`) lives in the factory, not in each test.

**Priority**: MEDIUM by registry row M2.

---

### 4. Events POST body repeated five times

**Severity**: P2 (Medium)
**Location**: `tests/api/events-wire-contract.spec.ts:262`
**Row**: M2
**Criterion**: Fixture Patterns
**Knowledge Base**: [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)

**Issue Description**:
`{ user_id, label, event_date }` is written inline at lines 262, 341, 407, 746 and 767, and four of those repeat the same `Authorization` + `Prefer: return=representation` header block. `tests/support/factories/events.ts` already exports `eventInsert`.

**Current Code**:

```typescript
body: {
  user_id: userId,
  label: attemptLabel,
  event_date: isoDateDaysFromNow(20),
},
```

**Recommended Improvement**:

```typescript
const eventPostBody = (userId: string, label: string, eventDate = isoDateDaysFromNow(30)) => ({
  user_id: userId,
  label,
  event_date: eventDate,
});
// body: eventPostBody(userId, attemptLabel, isoDateDaysFromNow(20)),
```

**Benefits**: One edit when the events wire shape changes. DE.5-API-004 deliberately omits `icon` and `description`, and this builder never sets them.

**Priority**: MEDIUM by registry row M2.

---

### 5. Seeded-event setup repeated in three tests

**Severity**: P2 (Medium)
**Location**: `tests/api/events-write-wire-shape.spec.ts:125`
**Row**: M2
**Criterion**: Fixture Patterns
**Knowledge Base**: [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)

**Issue Description**:
The `seedEvent` spec is built inline at lines 125, 189 and 245, and only `eventDate` differs. Each test also repeats the same resolve/clear/defer/seed preamble.

**Current Code**:

```typescript
const eventId = await seedEvent(supabaseAdmin, {
  userId,
  label: SEEDED_LABEL,
  eventDate: seededDate,
  description: 'Seeded by the events write wire-shape test',
  icon: 'calendar',
});
```

**Recommended Improvement**:

```typescript
async function seedCreatorEvent(supabaseAdmin, cleanup, dayOffset: number) {
  // resolve the pair, clear, defer cleanup, seed — returns { userId, partnerId, eventId, seededDate }
}
```

**Benefits**: Each test keeps only its PATCH or DELETE and its assertions.

**Priority**: MEDIUM by registry row M2.

---

### 6. One test covers read isolation and write injection under one name

**Severity**: P2 (Medium)
**Location**: `tests/api/couple-broadcast-authorization.spec.ts:361`
**Row**: M3
**Criterion**: Explicit Assertions (focus)
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
"a PUBLIC join to a victim topic receives nothing that was sent privately" asserts against three subjects: the rollout premise that a public join reaches SUBSCRIBED (line 405), read isolation (line 439), and write isolation through the websocket send (line 454), the anon REST broadcast (line 483) and the private listener's list (line 501). The file's own comment at line 443 calls the last part "the other half of CAP-2/CAP-3". An injection failure would report under a name that describes only reading.

**Current Code**:

```typescript
test('[P1] a PUBLIC join to a victim topic receives nothing that was sent privately', async ({ ... }) => {
  ...
  await log.step('Writing: neither public path can inject into the private subscriber');
```

**Recommended Improvement**:

```typescript
test('[P1] a PUBLIC join receives nothing sent privately', async ({ ... }) => { /* SUBSCRIBED premise + eavesdrop sentinel */ });
test('[P0] neither public path can inject into a private subscriber', async ({ ... }) => { /* ws send + anon REST + private sentinel */ });
```

**Benefits**: Each security property fails under its own name.

**Priority**: MEDIUM by registry row M3.

---

### 7. Unnamed rejecting literal `'hug'`

**Severity**: P3 (Low)
**Location**: `tests/api/check-constraint-error-mapping.spec.ts:185`
**Row**: L6
**Criterion**: Data Factories (named literals)
**Knowledge Base**: [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)

**Issue Description**:
`'hug'` must be a type the CHECK refuses, but nothing names it or states the allowed set. Every other rejecting literal in the file is a named constant with a comment (`DISALLOWED_MIME`, `DISALLOWED_REQUEST_STATUS`, `OVER_LONG_*`).

**Current Code**:

```typescript
type: 'hug',
```

**Recommended Improvement**:

```typescript
/** `interactions_type_check` admits poke|kiss. */
const DISALLOWED_INTERACTION_TYPE = 'hug';
```

**Benefits**: The test states which requirement the value encodes.

**Priority**: LOW by registry row L6.

---

### 8. Unnamed SQLSTATE `'XX000'`

**Severity**: P3 (Low)
**Location**: `tests/api/empty-database-error-fallback.spec.ts:81`
**Row**: L6
**Criterion**: Data Factories (named literals)
**Knowledge Base**: [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)

**Issue Description**:
`'XX000'` is asserted as the mapped code in four tests (lines 81, 98, 129, 139). It is the Postgres `internal_error` SQLSTATE and the default code of `createDatabaseErrorEnvelope`, but neither the file nor the factory names it.

**Current Code**:

```typescript
expect(mapped).toMatchObject({
  name: 'SupabaseServiceError',
  code: 'XX000',
```

**Recommended Improvement**:

```typescript
// tests/support/factories/database-error-envelope.ts
/** Postgres internal_error SQLSTATE: the envelope's default, a code the 23514 map does not claim. */
export const UNMAPPED_SQLSTATE = 'XX000';
```

**Benefits**: A reader can see why this code is the expected one.

**Priority**: LOW by registry row L6.

---

## Best Practices Found

### 1. Cleanup registered before the write it guards

**Location**: `tests/api/check-constraint-error-mapping.spec.ts:26-31`, `tests/api/interaction-authorization.spec.ts:215-219`
**Pattern**: Deferred teardown before a refused write that might land
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Why This Is Good**:
A probe that should be refused still gets a delete registered first, so a regression that lets the write commit cannot leave residue. This is the pattern recommendation 1 asks `claude-bot-config-exposure.spec.ts` to adopt.

**Use as Reference**: Apply to every write a test expects to be refused.

### 2. Condition polls instead of timers

**Location**: `tests/api/events-wire-contract.spec.ts:519-541`, `tests/api/pkce-code-exchange.spec.ts:102-108`
**Pattern**: `recurse` / `recurseUntil` with explicit predicate, timeout and interval
**Knowledge Base**: [recurse.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/recurse.md)

**Why This Is Good**:
Every wait in the review set ends as soon as its condition holds and fails with the last observed value when it does not. There is no `waitForTimeout` anywhere in the 19 files.

### 3. Documented deviations from playwright-utils

**Location**: `tests/api/upload-love-note-image-limits.spec.ts:102`, `tests/api/pkce-code-exchange.spec.ts:55`
**Pattern**: `// playwright-utils deviation: <reason>` on each vanilla call
**Knowledge Base**: [playwright-utils-mandate.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/playwright-utils-mandate.md)

**Why This Is Good**:
Each raw `request.post`, SDK fetch or Realtime call says why `apiRequest` or `recurse` does not cover it (response headers, manual redirects, websockets), which is exactly the mandate's deviation protocol.

### 4. Clock-safe date boundaries

**Location**: `tests/api/events-read-window.spec.ts`
**Pattern**: One captured anchor drives both the seeded dates and the query's `today`

**Why This Is Good**:
The test exercises a today boundary without ever reading the server clock, so a run that crosses midnight cannot move the boundary.

---

## Test File Analysis

### File Metadata

- **File Path**: `tests/api/` (17 files) and `tests/integration/` (2 files)
- **File Size**: 4,613 lines total; largest `tests/api/events-wire-contract.spec.ts` at 791 lines
- **Test Framework**: Playwright (projects `api` and `integration`)
- **Language**: TypeScript

### Test Structure

- **Describe Blocks**: 19 (one per file, nesting depth 1)
- **Test Cases (it/test)**: 63 declarations, 73 at runtime (`check-constraint-error-mapping.spec.ts` loops over 9 rejections, `check-error-write-boundaries.spec.ts` over 3 cases)
- **Average Test Length**: about 73 lines per declaration (4,613 / 63, including file headers and helpers)
- **Fixtures Used**: merged-fixtures (`apiRequest`, `authToken`, `recurse`, `cleanup`, `supabaseAdmin`, `coupleEvents`, and others)
- **Data Factories Used**: `createInteractionInsert`, `createInteractionRecord`, `createCheckWritePayload`, `createDatabaseErrorEnvelope`, `seedEvents`, `eventInsert` (`tests/support/factories/`)

### Test Scope

- **Test IDs**: per-feature ids in names (for example `F1-API-003`, `DE.5-API-005`, `INT-001`)
- **Priority Distribution**:
  - P0 (Critical): 22 tests
  - P1 (High): 33 tests
  - P2 (Medium): 7 tests
  - P3 (Low): 0 tests
  - Set per row from a data table: 1 declaration (`check-constraint-error-mapping.spec.ts:257`)

### Assertions Analysis

- **Total Assertions**: 337 `expect(` calls (grep count)
- **Assertions per Test**: about 5.3 per declaration
- **Assertion Types**: status and body value checks (`toBe`, `toEqual`, `toMatchObject`), rejection checks, presence checks only beside value checks

### Per-File Results

| File | Lines | Tests | Findings |
| --- | ---: | ---: | --- |
| tests/api/auth-bootstrap-identity.spec.ts | 62 | 2 | none |
| tests/api/check-constraint-error-mapping.spec.ts | 370 | 4 | M2, L6 |
| tests/api/check-error-write-boundaries.spec.ts | 133 | 3 | none |
| tests/api/claude-bot-config-exposure.spec.ts | 128 | 5 | H4 |
| tests/api/couple-broadcast-authorization.spec.ts | 565 | 7 | M3 |
| tests/api/empty-database-error-fallback.spec.ts | 142 | 7 | L6 |
| tests/api/events-read-window.spec.ts | 321 | 8 | none |
| tests/api/events-stale-refresh-precondition.spec.ts | 136 | 3 | none |
| tests/api/events-wire-contract.spec.ts | 791 | 9 | M2 |
| tests/api/events-write-wire-shape.spec.ts | 294 | 4 | M2 |
| tests/api/interaction-authorization.spec.ts | 376 | 6 | none |
| tests/api/interaction-realtime.spec.ts | 64 | 2 | none |
| tests/api/interaction-record-ownership.spec.ts | 100 | 2 | M2 |
| tests/api/photos-keyset-paging.spec.ts | 160 | 5 | none |
| tests/api/pkce-code-exchange.spec.ts | 303 | 4 | none |
| tests/api/profile-name-email-ownership.spec.ts | 196 | 3 | none |
| tests/api/upload-love-note-image-limits.spec.ts | 320 | 7 | none |
| tests/integration/claude-bot-config-forward-migration.spec.ts | 97 | 3 | none |
| tests/integration/example-rpc.spec.ts | 55 | 3 | none |

---

## Context and Integration

### What the Context Said

No context was supplied, so nothing in this review checked the tests against a story, acceptance criteria or test design. The verdict speaks to how the tests are built, not to whether they cover a requirement.

### Run Identity

`runKey: target-tests`: the review set spans `tests/api/` and `tests/integration/`, and the deepest directory containing both is `tests`. The previous report for this scope (2026-09-25, completed) was replaced, as step 1 requires.

---

## Knowledge Base References

This review consulted the following knowledge base fragments (under `.claude/skills/bmad-testarch-test-review/resources/knowledge/`):

- **test-quality.md**: Definition of Done for tests
- **data-factories.md**: factories with overrides, named literals
- **test-levels-framework.md**: test level appropriateness
- **selective-testing.md**, **test-healing-patterns.md**, **selector-resilience.md**, **timing-debugging.md**
- **playwright-utils-mandate.md**, **overview.md**, **api-request.md**, **recurse.md**, **log.md**, **auth-session.md**, **fixtures-composition.md**, **intercept-network-call.md**, **network-recorder.md**, **network-error-monitor.md**, **file-utils.md**, **burn-in.md**
- **playwright-cli.md**

For coverage mapping, consult `trace` workflow outputs.

---

## Next Steps

### Immediate Actions (Before Merge)

1. **Defer a delete of the F1-API-003 probe row**: `claude-bot-config-exposure.spec.ts:84`
   - Priority: P1
   - Owner: test author
   - Estimated Effort: under 15 minutes

### Follow-up Actions (Future PRs)

1. **Route the two hand-built interaction inserts through `createInteractionInsert`**: recommendations 2 and 3
   - Priority: P2
   - Target: backlog
2. **Extract the repeated events payloads and seed preamble**: recommendations 4 and 5
   - Priority: P2
   - Target: backlog
3. **Split the PUBLIC-join broadcast test into a read test and an injection test**: recommendation 6
   - Priority: P2
   - Target: backlog
4. **Name `'hug'` and `'XX000'`**: recommendations 7 and 8
   - Priority: P3
   - Target: backlog

### Re-Review Needed?

⚠️ Re-review after the H4 fix. That one change lifts the HIGH cap. With no other change, the MEDIUM findings would cap the score at 89 and the verdict would be Approve with Comments.

---

## Decision

**Recommendation**: Request Changes

**Rationale**:
Test quality needs one fix, with a score of 79/100. There are no critical violations. One HIGH isolation finding (H4) triggers the verdict rule: a probe write to a global table has no teardown, so a single RLS regression would turn into a permanent failure of three tests in two files. The fix is one `cleanup.defer` call that follows a pattern already in this directory. The five MEDIUM and two LOW findings are maintainability items that would not hold back a merge by themselves.

---

## Appendix

### Violation Summary by Location

| Location | Severity | Row | Issue | Fix |
| --- | --- | --- | --- | --- |
| check-constraint-error-mapping.spec.ts:183 | P2 | M2 | Inline interactions insert | `createInteractionInsert` |
| check-constraint-error-mapping.spec.ts:185 | P3 | L6 | Unnamed `'hug'` | Named constant |
| claude-bot-config-exposure.spec.ts:84 | P1 | H4 | Global probe row without teardown | `cleanup.defer` delete |
| couple-broadcast-authorization.spec.ts:361 | P2 | M3 | Two properties in one test | Split in two |
| empty-database-error-fallback.spec.ts:81 | P3 | L6 | Unnamed `'XX000'` | Named constant |
| events-wire-contract.spec.ts:262 | P2 | M2 | Body repeated 5× | File-local builder |
| events-write-wire-shape.spec.ts:125 | P2 | M2 | Seed spec repeated 3× | Shared helper |
| interaction-record-ownership.spec.ts:50 | P2 | M2 | Insert rebuilt by hand | `createInteractionInsert` |

### Quality Trends

| Review Date | Score | Grade | Critical Issues | Trend |
| --- | --- | --- | --- | --- |
| 2026-09-25 | 70/100 | C | 0 | — |
| 2026-10-01 | 79/100 | C | 0 | ⬆️ Improved |

---

## Review Metadata

**Generated By**: BMad TEA Agent (Test Architect)
**Workflow**: testarch-test-review v5.0
**Review ID**: test-review-target-tests-20261001
**Timestamp**: 2026-10-01 19:28:31 UTC (run id 2026-10-01T19-28-31-810Z)
**Version**: 1.0

---

## Feedback on This Review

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
