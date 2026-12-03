---
workflowType: 'testarch-test-review'
runScope: 'target'
runKey: 'target-tests-e2e'
workflowStatus: 'completed'
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03-quality-evaluation', 'step-03f-aggregate-scores', 'step-04-generate-report']
lastStep: 'step-04-generate-report'
lastSaved: '2026-10-01'
inputDocuments:
  - '_bmad/tea/config.yaml'
  - '.claude/skills/bmad-testarch-test-review/steps-c/criteria-registry.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/test-levels-framework.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/selective-testing.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/test-healing-patterns.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/selector-resilience.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/playwright-utils-mandate.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/overview.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/api-request.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/network-recorder.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/auth-session.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/intercept-network-call.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/recurse.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/log.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/file-utils.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/burn-in.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/network-error-monitor.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/fixtures-composition.md'
  - '.claude/skills/bmad-testarch-test-review/resources/knowledge/playwright-cli.md'
---

# Test Quality Review: tests/e2e/ (60 specs)

**Quality Score**: 72/100 (C - Acceptable)
**Raw Deduction Score**: 72/100
**Score Cap**: 79/100
**Score Override Rule**: Highest severity HIGH caps effective score at 79: min(raw deduction score 72, 79) = 72.
**Review Date**: 2026-10-01
**Review Scope**: directory
**Reviewer**: Sallvain (TEA Agent)

---

Note: This review audits existing tests; it does not generate tests.
Coverage mapping and coverage gates are out of scope here. Use `trace` for coverage decisions.

## Executive Summary

**Overall Assessment**: Acceptable

**Recommendation**: Request Changes
**Verdict Rule**: Critical = 0 and High > 0 => Request Changes (2 High).

**Context Basis**: none

**Context Waivers Applied**: 0

**Execution Mode**: subagent

### Key Strengths

✅ No disabled, focused, tautological, missing, unreachable or shape-only assertions anywhere in 201 tests; no hard waits; no unawaited promises.
✅ Isolation is clean: 0 findings across 60 files. Server rows are undone through `cleanup.defer`, the `coupleEvents` fixture or `afterEach` hooks; browser state is a per-test context; every suite-level mutable is reset in `afterEach`.
✅ The Playwright Utils mandate is followed almost everywhere: all 60 specs import from `tests/support/merged-fixtures.ts`, `interceptNetworkCall` is armed before navigation in 49 files, and every app-API `page.route` / `page.waitForResponse` carries a `// playwright-utils deviation:` comment.

### Key Weaknesses

❌ [H3] `settings/events-crud.spec.ts:86`: `expectCardCountsDownTo` picks the expected countdown text with ternaries driven by the live browser clock, re-implementing the app's day-count rule.
❌ [H3] `offline/mood-offline-copy.spec.ts:51`: `earlierThisMonth` branches on the run date, so the seeded mood and the asserted calendar cell differ on the 1st of a month.
❌ [M1] Seven navigation sites in 6 files read data-dependent content with no read armed before the navigation (logout:129, mood-kit:177, cross-device:167/206, needs-a-connection:674, display-name-setup:403, partner-connect:205).
❌ [M3] Three tests each assert three or more unrelated subjects (account-data:119, partner-connect:187, mood-kit:174).
❌ [M2] Two files build payloads by hand that existing factories produce (dock:105 photos row, partner-kit:64 interaction rows).
❌ [M9] `partner/partner-connect.spec.ts:258`: five bare `expect.poll` calls where the mandate requires `recurse` (the house `recurseUntil`).
❌ [L6] Two unexplained layout literals (dock:74 viewport 390x844, notes-kit:130 gap bound 16).

### Advisory Observations

ℹ️ Seed premise rows the test reads but does not create (couple-settings-offline wedding date, mood-kit server mood history, photos-offline album) at the start of each test, as `resetPair`/`clearPair` already do, so a failed teardown elsewhere cannot break them.
ℹ️ `partner-connect.spec.ts:66` uses unseeded `Math.random()` for throwaway names; `randomUUID()` matches house style.
ℹ️ `love-notes-offline-send.spec.ts:254` compares Postgres `created_at` against the browser clock's `written_at`; container/host clock drift could fail it with no app bug.
ℹ️ `partner-connect.spec.ts:249` collects pending-request answers in body-parse order rather than arrival order.
ℹ️ Four specs inline `context.setOffline` + `dispatchEvent` instead of `tests/support/helpers/offline.ts` `goOffline`; `logout.spec.ts` repeats one sign-out stub four times; `account-data-offline-copy.spec.ts` defines the same clear() closure twice.

### Summary

The suite is in good shape. Its correctness and isolation fundamentals hold, and it has adopted the mandated utilities. Nothing in it reports green while proving nothing. The two HIGH findings are oracle problems, not flakes. In each, a spec-local helper uses the live clock to decide what it expects: `events-crud` re-derives the app's countdown arithmetic inside the test, and `mood-offline-copy` runs a different scenario on the 1st of the month. Both are cheap to fix by pinning the clock, as the birthdays-wedding specs already do. The HIGH findings alone set the verdict to Request Changes.

The 13 MEDIUM findings follow two patterns. Most M1 sites (5 of 7) assert the test's own write behind a write intercept, but leave the list's mount read unawaited, so a late read could replace the list. The `logout.spec.ts:129` site is the sharpest: it seeds the live store right after a `goto` that waits only on the dock. The other pattern is three end-to-end tests that each bundle several behaviours under one name, so a failure does not say which one broke.

---

## Quality Criteria Assessment

| Criterion                            | Status          | Violations | Basis                                          | Notes                                                                                     |
| ------------------------------------ | --------------- | ---------- | ---------------------------------------------- | ----------------------------------------------------------------------------------------- |
| BDD Format (Given-When-Then)         | ✅ PASS         | 0          | Convention: bddNaming (8 of 8 sampled)         | Every test name states behavior; L5 did not fire                                          |
| Test IDs                             | ✅ PASS         | 0          | Convention: testIds (1 of 8 sampled)           | Emerging convention; every lookup is a test id or role/label locator                      |
| Priority Markers (P0/P1/P2/P3)       | ✅ PASS         | 0          | Convention: priorityMarkers (5 of 8 sampled)   | All 201 tests carry `[P#]`                                                                 |
| Disabled or Focused Tests            | ✅ PASS         | 0          | Absolute                                       | No `.skip`, `.fixme`, `.only`, `.todo`                                                     |
| Hard Waits (sleep, waitForTimeout)   | ✅ PASS         | 0          | Absolute                                       | None                                                                                       |
| Determinism (no conditionals)        | ❌ FAIL         | 2          | Absolute + Applicability                       | H3 ×2 (events-crud:86, mood-offline-copy:51); H2 and C6 did not fire                      |
| Isolation (cleanup, no shared state) | ✅ PASS         | 0          | Absolute                                       | H4 0, C5 0                                                                                 |
| Fixture Patterns                     | ⚠️ WARN         | 2          | Applicability: the file constructs payloads    | Same 2 M2 findings as Data Factories; M5 did not fire                                     |
| Data Factories                       | ⚠️ WARN         | 2          | Applicability: the file constructs payloads    | M2 dock:105, partner-kit:64                                                               |
| Network-First Pattern                | ⚠️ WARN         | 7          | Applicability: the file navigates and then reads data-dependent content | M1 ×7 in 6 files                                         |
| Playwright Utils Adoption            | ⚠️ WARN         | 1          | Convention: playwrightUtils (4 of 8 sampled)   | M9 partner-connect `expect.poll`; L9 0 (60/60 files use merged fixtures)                  |
| Pact.js Utils Adoption               | ✅ PASS (n/a)   | 0          | Applicability: JS/TS Pact artifact             | Precondition false: the package is not installed; no Pact files in scope                  |
| Explicit Assertions                  | ✅ PASS         | 0          | Absolute + Applicability                       | C3, C4, H10, M6 did not fire; C7 n/a (no Maestro)                                         |
| Test Length (≤1000 lines)            | ✅ PASS         | 875        | Absolute                                       | Largest file: offline/needs-a-connection.spec.ts                                          |
| Test Duration (≤1.5 min)             | ⚠️ WARN         | 7          | Absolute + Applicability                       | No H1; the 7 M1 findings map here too. Durations not measured (static read)               |
| Flakiness Patterns                   | ❌ FAIL         | 9          | Absolute + Applicability                       | H3 ×2 + M1 ×7 (same findings as above)                                                    |
| Mobile Flow Patterns                 | ✅ PASS (n/a)   | 0          | Applicability: Maestro flow                    | No Maestro flows in scope                                                                  |

M3 ×3 (multi-concern) and L6 ×2 (magic value) have no row in the published criteria table. They are scored in the ledger and listed under Recommendations.

**Total Violations**: 0 Critical, 2 High, 13 Medium, 2 Low

**Convention Baseline**: 8 test files sampled outside the review set

Run-level notes:

- `playwrightUtilsActive` is true (flag on, `@seontechnologies/playwright-utils` ^4.4.1 installed) and the convention is established, so M9/L9 scored at row severity.
- `pactjsUtilsActive` is false. `tea_use_pactjs_utils` is true but the package is not installed, so M10 does not exist this run. Run the `framework` workflow if contract tests are wanted.

---

## Quality Score Breakdown

```text
Starting Score:          100
Critical Violations:     -0 × 10 = -0
High Violations:         -2 × 5 = -10
Medium Violations:       -13 × 2 = -26
Low Violations:          -2 × 1 = -2

Bonus Points:
  Excellent BDD:         +5
  Comprehensive Fixtures: +0
  Data Factories:        +0
  Network-First:         +0
  Perfect Isolation:     +5
  All Test IDs:          +0
                         --------
Total Bonus:             +10

Raw Deduction Score:     72/100
Score Cap:               79/100 (HIGH)
Effective Score:         72/100
Grade:                   C
```

Bonus basis:

- **Excellent BDD:** every name states behavior.
- **Perfect Isolation:** 0 isolation findings.
- **Comprehensive Fixtures** and **Data Factories** withheld: 2 M2 findings, plus unscored helper duplication.
- **Network-First** withheld: 7 M1 findings.
- **All Test IDs** withheld: role, label and text locators are used alongside test ids.

Dimension scores are informational; the ledger above is authoritative:

| Dimension       | Score | Grade |
| --------------- | ----- | ----- |
| Determinism     | 80    | B     |
| Isolation       | 100   | A     |
| Maintainability | 66    | D     |
| Performance     | 65    | D     |

---

## Critical Issues (Must Fix)

No critical issues detected. ✅

---

## Recommendations (Should Fix)

### 1. Countdown oracle chosen by the live clock

**Severity**: P1 (High)
**Location**: `tests/e2e/settings/events-crud.spec.ts:86`
**Row**: H3
**Criterion**: Determinism (no conditionals)
**Knowledge Base**: [timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md)

**Issue Description**:
`expectCardCountsDownTo` (lines 76-95) builds the expected countdown string with two ternaries: `intoToday` at :86 and `'day'`/`'days'` at :88. Both branch on `new Date()` sampled in the browser with no `page.clock`. The test therefore re-implements the app's whole-days rule, so the same mistake in the app and in the test would still pass. Two tests reach it: lines 187 and 209.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
const intoToday = now.getTime() > todayMidnight.getTime() ? 1 : 0;
const days = calendarDays - intoToday;
const expected = `${days} ${days === 1 ? 'day' : 'days'}`;
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended) — as birthdays-wedding*.spec.ts already do
const anchor = clockAnchor();
await page.clock.install({ time: anchor });
const iso = isoDateDaysFromNow(30, anchor);
// ...
await expect(card.getByTestId('countdown-value')).toHaveText('29 days');
```

**Benefits**: The expected value becomes a literal the app must match, rather than a second copy of the app's arithmetic.

**Priority**: HIGH per registry; a shared logic error passes silently.

### 2. Run-date branch selects the fixture and the asserted cell

**Severity**: P1 (High)
**Location**: `tests/e2e/offline/mood-offline-copy.spec.ts:51`
**Row**: H3
**Criterion**: Determinism (no conditionals)
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
`earlierThisMonth` uses `if (now.getDate() > 1)` to pick between yesterday at noon and the 1st at 00:01. `now` is `clockAnchor()` (:127), which comes from the live clock. The branch sets `dateKey`, which selects `calendar-day-${dateKey}` asserted at :192. On the 1st of a month the test runs a different scenario under the same name. The test affected is the one at line 120.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
function earlierThisMonth(now: Date): Date {
  if (now.getDate() > 1) {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12, 0, 0);
  }
  return new Date(now.getFullYear(), now.getMonth(), 1, 0, 1, 0);
}
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended): pin the anchor away from the 1st, seed one arrangement
const anchor = clockAnchorAvoidingFirstOfMonth(); // like clockAnchorAvoidingLeapDay
const loggedAt = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - 1, 12, 0, 0);
```

**Benefits**: Every run exercises the same scenario. If the 1st-of-month case matters, it becomes its own named test.

**Priority**: HIGH per registry.

### 3. Navigation before any read is armed (M1, 7 sites)

**Severity**: P2 (Medium)
**Location**: `tests/e2e/auth/logout.spec.ts:129` (plus 6 more, below)
**Row**: M1
**Criterion**: Network-First Pattern
**Knowledge Base**: [intercept-network-call.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/intercept-network-call.md)

**Issue Description**:

- **`logout.spec.ts:129`:** waits only on `nav-dock`, then seeds `notes`/`events` into the live store while Home's loads are in flight. A late load can wipe the seed, and the final all-zero assertion would then pass vacuously.

The other sites read a list whose mount read is never awaited:

- `mood/mood-kit.spec.ts:177`: `openMood`'s goto at :55; the test then reads the timeline and calendar.
- `account-data/cross-device.spec.ts:167`: `/admin`, with the `CUSTOM_MESSAGES_READ` mount read not awaited.
- `account-data/cross-device.spec.ts:206`: `/settings`, with the `ANNIVERSARIES_READ` mount read not awaited.
- `offline/needs-a-connection.spec.ts:674`: `openEditorOffline`'s goto, shared by four tests.
- `auth/display-name-setup.spec.ts:403`: `navigateTo(page, 'notes')`, with `LOVE_NOTES_READ` not awaited.
- `partner/partner-connect.spec.ts:205`: `signInToPartnerTab`; the Connect heading depends on the `partner_id` lookup.

In 5 of the 7 sites the assertion retries on the test's own unique value, which limits the exposure to the list being replaced late.

**Current Code**:

```typescript
// ⚠️ Could be improved (logout.spec.ts:129)
await page.goto('/');
await expect(page.getByTestId('nav-dock')).toBeVisible();
await page.evaluate((event) => { window.__APP_STORE__?.setState({ notes: [...], events: [event] }); }, seededEvent);
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended) — reads already exported from tests/support/helpers/reads.ts
const eventsRead = interceptNetworkCall({ method: 'GET', url: UPCOMING_EVENTS_READ });
const notesRead = interceptNetworkCall({ method: 'GET', url: LOVE_NOTES_READ });
await page.goto('/');
await Promise.all([eventsRead, notesRead]);
await page.evaluate(/* seed */);
```

**Benefits**: Seeding and list assertions run only after the data they compete with has settled.

**Priority**: MEDIUM. `logout.spec.ts:129` first, because it can turn into a vacuous pass.

### 4. Multi-concern tests (M3, 3 tests)

**Severity**: P2 (Medium)
**Location**: `tests/e2e/account-data/account-data.spec.ts:119`, `tests/e2e/partner/partner-connect.spec.ts:187`, `tests/e2e/mood/mood-kit.spec.ts:174`
**Row**: M3
**Criterion**: (no published table row; scored in ledger)
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:

- **`account-data:119`:** checks reload persistence, A/B isolation including sign-out deletion, and same-account re-login (`authSessionVersion`).
- **`partner-connect:187`:** checks search outcomes, request lists, link propagation, live love notes and live pokes, all in one test.
- **`mood-kit:174`:** checks two tabs, each for kit card, overflow and emoji.

In each case a failure is reported under one name and does not say which behaviour broke.

**Current Code**:

```typescript
// ⚠️ Could be improved
test('[P1] favorites survive reload and stay separate across A/B/A and same-account re-login', async ({
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended)
test('[P1] a favorite survives reload', ...);
test("[P1] B sees none of A's favorites and A's copy leaves the device on sign-out", ...);
test('[P1] a same-account re-login restores the favorite under a new session version', ...);
```

**Benefits**: Failures localize, and the existing `afterEach` / `cleanup.defer` teardown already covers each split test.

**Priority**: MEDIUM.

### 5. Existing factories bypassed (M2, 2 files)

**Severity**: P2 (Medium)
**Location**: `tests/e2e/navigation/dock.spec.ts:105`, `tests/e2e/partner/partner-kit.spec.ts:64`
**Row**: M2
**Criterion**: Data Factories / Fixture Patterns
**Knowledge Base**: [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)

**Issue Description**:

- **`dock.spec.ts:105`:** hand-builds a full photos row. Use `createPhotoInsert` (`tests/support/factories/photos.ts`), as `photo-gallery.spec.ts:53` does.
- **`partner-kit.spec.ts:64`:** builds interaction records inline. Use `createInteractionRecord` (`tests/support/factories/interaction-record-ownership.ts`).

**Current Code**:

```typescript
// ⚠️ Could be improved (partner-kit.spec.ts:64)
].map(({ hoursAgo, ...row }) => ({ id: randomUUID(), ...row, viewed: false, created_at: at(hoursAgo) }));
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended)
return [
  createInteractionRecord({ from_user_id: ownUserId, to_user_id: PARTNER_ID, type: 'poke', created_at: at(2) }),
  createInteractionRecord({ from_user_id: PARTNER_ID, to_user_id: ownUserId, type: 'kiss', created_at: at(30) }),
];
```

**Benefits**: Schema changes land in one factory instead of in every inline copy.

**Priority**: MEDIUM.

### 6. Bare `expect.poll` instead of `recurse`

**Severity**: P2 (Medium)
**Location**: `tests/e2e/partner/partner-connect.spec.ts:258` (also :331, :338, :374, :399)
**Row**: M9
**Criterion**: Playwright Utils Adoption
**Knowledge Base**: [playwright-utils-mandate.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/playwright-utils-mandate.md)

**Issue Description**:
The mandate's REQUIRED row lists bare `expect.poll` as banned in favour of `recurse`, and none of these lines carries a deviation comment. The other 59 specs use `recurseUntil` (`tests/support/helpers/recurse.ts`). This is scored once for the file, per the mandate's per-file review rule.

**Current Code**:

```typescript
// ⚠️ Could be improved
await expect.poll(() => storePartnerId(bPage)).toBe(a.userId);
await expect.poll(() => toReads.started - toReads.settled, { timeout: 15_000 }).toBe(0);
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended)
await recurseUntil(() => storePartnerId(bPage), (v) => { expect(v).toBe(a.userId); });
await recurseUntil(async () => toReads.started - toReads.settled, (v) => { expect(v).toBe(0); }, { timeout: 15_000 });
```

**Benefits**: One polling dialect across the suite, with recurse's categorized timeout errors.

**Priority**: MEDIUM.

### 7. Unexplained literals (L6, 2 sites)

**Severity**: P3 (Low)
**Location**: `tests/e2e/navigation/dock.spec.ts:74`, `tests/e2e/notes/notes-kit.spec.ts:130`
**Row**: L6
**Criterion**: (no published table row; scored in ledger)
**Knowledge Base**: [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md) (Example 6)

**Issue Description**:

- **`dock.spec.ts:74`:** the 390x844 phone viewport appears unnamed, at :74 and again at :96.
- **`notes-kit.spec.ts:130`:** the gap bound `16` has no name, while the comment above it says 12px, so the reader cannot tell the requirement from the tolerance.

**Current Code**:

```typescript
// ⚠️ Could be improved
expect(gap).toBeLessThanOrEqual(16);
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended)
const COMPOSER_BOTTOM_PAD = 12;
const LAYOUT_TOLERANCE_PX = 4;
expect(gap).toBeLessThanOrEqual(COMPOSER_BOTTOM_PAD + LAYOUT_TOLERANCE_PX);
```

**Benefits**: The number states which requirement it encodes.

**Priority**: LOW.

---

## Best Practices Found

### 1. Teardown registered at the point of creation

**Location**: `tests/support/fixtures/cleanup.ts:53` (used in 47 spec call sites)
**Pattern**: Fixture auto-cleanup
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Why This Is Good**: `cleanup.defer(label, fn)` sits right after each create and runs at fixture teardown, so cleanup survives a timeout. It is also why the isolation dimension scored 100.

**Code Example**:

```typescript
// ✅ Excellent pattern demonstrated in this test
cleanup.defer("delete the pair's couple settings", clearPair);
```

### 2. Documented deviations from the utility mandate

**Location**: `tests/e2e/home/error-boundary.spec.ts:36`
**Pattern**: Deviation protocol
**Knowledge Base**: [playwright-utils-mandate.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/playwright-utils-mandate.md)

**Why This Is Good**: Every vanilla `page.route` on app traffic states why `interceptNetworkCall` does not fit, so a reader can audit it.

**Code Example**:

```typescript
// ✅ Excellent pattern demonstrated in this test
// playwright-utils deviation: stubs an app JS module, not an API call, before the next navigation; ...
await page.route(PHOTO_GALLERY_MODULE, (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: '...' }));
```

### 3. Clock pinned where a date boundary is asserted

**Location**: `tests/e2e/settings/birthdays-wedding.spec.ts`, `tests/e2e/home/events.spec.ts:310-348`
**Pattern**: Controlled time
**Knowledge Base**: [timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md)

**Why This Is Good**: Each boundary assertion installs `page.clock` from `clockAnchor()` and asserts a literal. This is the model for fixing both H3 findings.

---

## Test File Analysis

### File Metadata

- **File Path**: `tests/e2e/` (60 files, 11 subdirectories)
- **File Size**: 13,869 lines, 696 KB on disk (`du -ck`)
- **Test Framework**: Playwright (via `tests/support/merged-fixtures.ts`)
- **Language**: TypeScript

### Test Structure

- **Describe Blocks**: 76
- **Test Cases (it/test)**: 201
- **Average Test Length**: ~69 lines per test (13,869 / 201, including helpers and headers)
- **Fixtures Used**: merged fixtures (interceptNetworkCall, recurse, log, network-error-monitor, auth, cleanup, coupleEvents, supabaseAdmin and others)
- **Data Factories Used**: `tests/support/factories/*` (createPhotoInsert, createInteractionInsert/Record, events factories and others)

### Test Scope

- **Test IDs**: Some names carry story ids (for example `4.5-E2E-002`); there is no uniform test-id scheme.
- **Priority Distribution**:
  - P0 (Critical): 69 tests
  - P1 (High): 124 tests
  - P2 (Medium): 7 tests
  - P3 (Low): 1 test
  - Unknown: 0 tests

### Assertions Analysis

- **Total Assertions**: 1,484 `expect(` call sites (grep count; assertions inside helpers counted where written)
- **Assertions per Test**: ~7.4 (avg)
- **Assertion Types**: Playwright web-first matchers (`toBeVisible`, `toHaveText`, `toHaveCount`), value matchers (`toBe`, `toEqual`), `recurseUntil` predicates, axe accessibility results

---

## Context and Integration

### What the Context Said

No context was supplied: no story, test design or changed-source set. Nothing here checked the tests against a requirement. Run identity is keyed to the reviewed target `tests/e2e` (`runKey: target-tests-e2e`).

### Related Artifacts

- Evidence screenshot: `_bmad-output/test-artifacts/test-review/review-evidence-target-tests-e2e.png`. This is the login screen from a headed `playwright-cli` session against `vite --mode test` and local Supabase. Tracing began after load, so the network log is empty.
- Previous review of this scope (2026-09-26) was replaced by this run.

---

## Knowledge Base References

This review consulted the following knowledge base fragments (under `.claude/skills/bmad-testarch-test-review/resources/knowledge/`):

- **test-quality.md**: Definition of Done for tests (no hard waits, ≤1000 lines, <1.5 min, self-cleaning, one concern).
- **data-factories.md**: factory functions with overrides; naming the literals a test hardcodes.
- **timing-debugging.md**: deterministic waits and controlled time.
- **selector-resilience.md**: locator hierarchy.
- **test-levels-framework.md** and **selective-testing.md**: test level and selection.
- **test-healing-patterns.md**: failure signatures.
- **playwright-utils-mandate.md**, **intercept-network-call.md**, **recurse.md**, **log.md**, **fixtures-composition.md** and the remaining playwright-utils fragments: the utility mandate and its call shapes.
- **playwright-cli.md**: evidence collection.

For coverage mapping, consult `trace` workflow outputs.

---

## Next Steps

### Immediate Actions (Before Merge)

1. **Pin the clock in `events-crud` `expectCardCountsDownTo` and assert a literal day count.**
   - Priority: P1
   - Estimated Effort: small
2. **Remove the run-date branch in `mood-offline-copy` `earlierThisMonth`.**
   - Priority: P1
   - Estimated Effort: small
3. **Arm the Home reads before seeding the store in `logout.spec.ts:129`.**
   - Priority: P2
   - Estimated Effort: small

### Follow-up Actions (Future PRs)

1. **Arm the mount reads before navigation at the other 6 M1 sites.** All the read constants already exist in `tests/support/helpers/reads.ts`.
   - Priority: P2
   - Target: next milestone
2. **Split the three multi-concern tests**, swap in the two factories, and replace `expect.poll` with `recurseUntil`.
   - Priority: P2
   - Target: next milestone
3. **Name the two layout literals.**
   - Priority: P3
   - Target: backlog

### Re-Review Needed?

⚠️ Re-review after the two H3 fixes. Request changes, then re-review.

---

## Decision

**Recommendation**: Request Changes

**Rationale**:
The verdict is computed: 0 Critical and 2 High gives Request Changes. Test quality is acceptable at 72/100, held under the HIGH cap of 79. Both HIGH findings are clock-driven oracles that make one test check something different depending on when it runs. Each is a small, local fix with an in-repo model (the birthdays-wedding specs). The MEDIUM and LOW findings are worth fixing and do not on their own threaten the suite's signal, with one exception: `logout.spec.ts:129`, which can turn into a vacuous pass.

> Test quality needs improvement with 72/100 score. The 2 HIGH violations should be fixed before merge; 13 MEDIUM and 2 LOW violations pose flakiness and maintainability risks worth addressing in follow-up.

---

## Appendix

### Violation Summary by Location

| Line                                         | Severity | Criterion             | Issue                                         | Fix                                   |
| -------------------------------------------- | -------- | --------------------- | --------------------------------------------- | ------------------------------------- |
| account-data/account-data.spec.ts:119        | P2       | M3                    | Three subjects in one test                    | Split into three tests                |
| account-data/cross-device.spec.ts:167        | P2       | M1 Network-First      | /admin mount read not awaited                 | Arm CUSTOM_MESSAGES_READ before goto  |
| account-data/cross-device.spec.ts:206        | P2       | M1 Network-First      | /settings mount read not awaited              | Arm ANNIVERSARIES_READ before goto    |
| auth/display-name-setup.spec.ts:403          | P2       | M1 Network-First      | Notes mount read not awaited                  | Arm LOVE_NOTES_READ before navigateTo |
| auth/logout.spec.ts:129                      | P2       | M1 Network-First      | Seeds store while Home loads are in flight    | Await events/notes reads first        |
| mood/mood-kit.spec.ts:174                    | P2       | M3                    | Two tabs × overflow/emoji in one test         | Split per tab                         |
| mood/mood-kit.spec.ts:177                    | P2       | M1 Network-First      | openMood arms no history read                 | Arm ownMoodHistoryRead                |
| navigation/dock.spec.ts:74                   | P3       | L6                    | Unnamed 390x844 viewport                      | Name PHONE_VIEWPORT                   |
| navigation/dock.spec.ts:105                  | P2       | M2 Data Factories     | Inline photos row                             | createPhotoInsert                     |
| notes/notes-kit.spec.ts:130                  | P3       | L6                    | Unnamed gap bound 16                          | Name pad + tolerance                  |
| offline/mood-offline-copy.spec.ts:51         | P1       | H3 Determinism        | Run-date branch picks fixture/asserted cell   | Pin anchor away from the 1st          |
| offline/needs-a-connection.spec.ts:674       | P2       | M1 Network-First      | /admin mount read not awaited (4 tests)       | Arm CUSTOM_MESSAGES_READ              |
| partner/partner-connect.spec.ts:187          | P2       | M3                    | Five subjects in one test                     | Split along subjects                  |
| partner/partner-connect.spec.ts:205          | P2       | M1 Network-First      | Partner lookup not awaited                    | Arm partner_id read                   |
| partner/partner-connect.spec.ts:258          | P2       | M9 Playwright Utils   | Bare expect.poll ×5                           | recurseUntil                          |
| partner/partner-kit.spec.ts:64               | P2       | M2 Data Factories     | Inline interaction rows                       | createInteractionRecord               |
| settings/events-crud.spec.ts:86              | P1       | H3 Determinism        | Clock-driven ternaries pick expected text     | Pin clock, assert literal             |

### Quality Trends

| Review Date | Score  | Grade | Critical Issues | Trend                                                                                              |
| ----------- | ------ | ----- | --------------- | -------------------------------------------------------------------------------------------------- |
| 2026-10-01  | 72/100 | C     | 0               | ➡️ First run under this rubric reading; the 2026-09-26 report was replaced, not compared           |

### Related Reviews

| File                                   | Score | Grade | Critical | Status |
| -------------------------------------- | ----- | ----- | -------- | ------ |
| 48 files with no findings              | —     | —     | 0        | Clean  |
| 12 files with findings (2 with HIGH)    | —     | —     | 0        | See appendix table |

**Suite Average**: 72/100 (C) — scored as one ledger across the directory; no per-file scores were computed.

---

## Review Metadata

**Generated By**: BMad TEA Agent (Test Architect)
**Workflow**: testarch-test-review v4.0
**Review ID**: test-review-target-tests-e2e-20261001
**Timestamp**: 2026-10-01 19:28:19 UTC (run id 2026-10-01T19-28-19-693Z)
**Version**: 1.0

**Execution notes**:

- Four dimension workers ran as subagents. The performance worker could not launch at first because the subagent concurrency limit was reached. It launched on a later attempt, with the orchestrator's pre-checked H5 (max 875 lines) and M6 (no unawaited calls) facts in its prompt; the worker re-verified both.
- Worker outputs live in the session scratchpad rather than `/tmp`, per the environment's temp-file rule.
- Correction to discovery: `expect.poll` appears in 1 file, `partner-connect.spec.ts`, at 5 sites. The second grep hit was a doc comment in `persisted-events-strip.spec.ts:47`.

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
- tests/e2e/partner/partner-connect.spec.ts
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

## Review Context

- none
