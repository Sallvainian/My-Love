---
workflowType: 'testarch-test-review'
runScope: 'target'
runKey: 'target-tests'
workflowStatus: 'completed'
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03-quality-evaluation', 'step-03f-aggregate-scores', 'step-04-generate-report']
lastStep: 'step-04-generate-report'
lastSaved: '2026-10-28'
inputDocuments:
  - _bmad/config.toml
  - _bmad/custom/config.user.toml
  - package.json
  - playwright.config.ts
  - .claude/skills/bmad-tea-test-review/steps-c/criteria-registry.md
  - .claude/skills/bmod-tea/knowledge/test-quality.md
  - .claude/skills/bmod-tea/knowledge/data-factories.md
  - .claude/skills/bmod-tea/knowledge/test-levels-framework.md
  - .claude/skills/bmod-tea/knowledge/selective-testing.md
  - .claude/skills/bmod-tea/knowledge/test-healing-patterns.md
  - .claude/skills/bmod-tea/knowledge/selector-resilience.md
  - .claude/skills/bmod-tea/knowledge/timing-debugging.md
  - .claude/skills/bmod-tea/knowledge/playwright-utils-mandate.md
  - .claude/skills/bmod-tea/knowledge/overview.md
  - .claude/skills/bmod-tea/knowledge/api-request.md
  - .claude/skills/bmod-tea/knowledge/network-recorder.md
  - .claude/skills/bmod-tea/knowledge/auth-session.md
  - .claude/skills/bmod-tea/knowledge/intercept-network-call.md
  - .claude/skills/bmod-tea/knowledge/recurse.md
  - .claude/skills/bmod-tea/knowledge/log.md
  - .claude/skills/bmod-tea/knowledge/file-utils.md
  - .claude/skills/bmod-tea/knowledge/burn-in.md
  - .claude/skills/bmod-tea/knowledge/network-error-monitor.md
  - .claude/skills/bmod-tea/knowledge/fixtures-composition.md
  - .claude/skills/bmod-tea/knowledge/playwright-cli.md
---

# Test Quality Review: tests/api + tests/integration

**Quality Score**: 89/100 (B - Good)
**Raw Deduction Score**: 100/100
**Score Cap**: 89/100
**Score Override Rule**: Highest severity MEDIUM caps effective score at 89: min(raw deduction score 100, 89) = 89.
**Review Date**: 2026-10-28
**Review Mode**: full-file
**Reviewer**: Sallvainian (run by Claude Opus 5.5)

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

✅ Every spec takes `test` from `tests/support/merged-fixtures.ts`, and each of the four direct HTTP calls that bypass `apiRequest` carries a `// playwright-utils deviation:` comment giving its reason.

✅ Every write is scoped to the worker's own pair, a throwaway account, a unique id or prefix, or a rolled-back transaction, and is undone through `cleanup.defer`, the `coupleEvents` fixture or a `beforeEach`/`afterEach` pair.

✅ Nothing waits on a timer: every wait is a `recurse`/`recurseUntil` poll on a condition, and no asserted boundary is derived from the live clock.

### Advisory Observations

ℹ️ `tests/api/couple-broadcast-authorization.spec.ts:181`: the `'denied'` branch of `waitForStatus` accepts any settled status except `SUBSCRIBED`, so the two join-denial tests also pass on `TIMED_OUT` or `CLOSED`. A Realtime outage or a slow join reads as an authorization refusal. Record the `err` the subscribe callback receives and assert `CHANNEL_ERROR` with the Unauthorized reason the file header quotes.

ℹ️ `tests/api/check-constraint-error-mapping.spec.ts:320`: the "server withholds the failing row" test discards `status` and never asserts `body.code`, so any error envelope with `details: null` passes, a 401/42501 from a bad token included. Assert the CHECK status and code first, as the sibling test does.

ℹ️ `tests/api/events-read-window.spec.ts:217`: `firstPage` is never pinned, so the no-overlap check passes trivially when page one comes back empty. Pin `firstPage.upcoming` and `firstPage.past` to their two expected labels each.

ℹ️ `tests/api/upload-love-note-image-limits.spec.ts`: five of the six cases spend a slot in the Edge Function's in-memory 10-uploads-per-60 s counter (`supabase/functions/upload-love-note-image/handler.ts`), and nothing resets it. A third run inside a minute, CI retries on the same slot, or another spec uploading as the same worker user can turn the expected 200/413/415 into a 429. A throwaway uploader per case (`createOutsiderClient`) gives each case its own budget.

ℹ️ `tests/api/interaction-authorization.spec.ts:331`: the anon POST body takes the id `createInteractionInsert` generates, and no `cleanup.defer` covers it. If the anon refusal ever regressed, that row would stay in the worker pair's interactions. Bind the id and add it to the deferred delete list, as the file already does for `forgedRowId`.

ℹ️ `tests/api/couple-broadcast-authorization.spec.ts:296` and `tests/api/interaction-realtime.spec.ts:60` repeat the predicate of the `recurse` just before them, so neither line can fail once reached; the poll's timeout is the real check. Drop them, or assert something the predicate does not already guarantee.

ℹ️ `tests/api/pkce-code-exchange.spec.ts:142` and `:246`, and `createOutsiderClient` in `tests/support/helpers/rls-security.ts:48`, make throwaway emails unique with a millisecond timestamp. A collision needs the same test in two workers in the same millisecond; `randomUUID()`, already imported in these files, removes it.

ℹ️ Setup is re-implemented inline in a few places: `tests/api/check-constraint-error-mapping.spec.ts:112-147` rebuilds `resolveAppUserId` and `deleteRowById` from `tests/support/helpers/`, `tests/api/interaction-authorization.spec.ts:147-149` inlines its own `outsiderToken()` helper, `tests/api/profile-name-email-ownership.spec.ts:84-90` repeats its `patch` closure, and `tests/api/pkce-code-exchange.spec.ts` repeats the verifier-key filter at 167-169 and 298-300.

ℹ️ `tests/api/couple-broadcast-authorization.spec.ts` casts `recurse as unknown as Poll` six times and repeats bare 20000/15000/100 timeout and interval literals at nine call sites; `recurseUntil` and its `POLL` budget in `tests/support/helpers/recurse.ts` cover both.

ℹ️ `tests/api/claude-bot-config-exposure.spec.ts:29-34` and `tests/api/events-wire-contract.spec.ts:161-166` redeclare the PostgREST error body type that `tests/support/check-constraint-envelopes.ts` exports as `PostgrestErrorEnvelope`. Separately, `tests/support/merged-fixtures.ts` does not re-export `log`, so 15 of the 19 specs import it straight from `@seontechnologies/playwright-utils`.

### Summary

The 19 API and integration specs are in good shape. No test can pass while the behaviour it names is broken, nothing waits on a timer, and every write is undone. Both findings are structural: one P0 test proves three separate things, so a failure in its last part reports under the wrong name, and one file checks an empty result two different ways. Neither blocks a merge. Several advisory observations are worth a look, chiefly a denial check that also accepts a timeout, but they carry no score. No context was supplied, so this review covers how the tests are built, not whether they match a requirement; coverage belongs to `trace`. The run is keyed to its reviewed target (`target-tests`): no story or epic was named, and `tests/` is the deepest directory containing both reviewed directories.

---

## Quality Criteria Assessment

| Criterion                            | Status          | Violations | Basis                                                                      | Notes                                                                                                                                       |
| ------------------------------------ | --------------- | ---------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Test IDs                             | ✅ PASS         | 0          | Convention: testIds (7 of 8 sampled)                                       | No reviewed file looks up a DOM element                                                                                                     |
| Priority Markers (P0/P1/P2/P3)       | ✅ PASS         | 0          | Convention: priorityMarkers (7 of 8 sampled)                               | Every test declaration carries a `[P#]` marker; the generated one at `check-constraint-error-mapping.spec.ts:261` resolves to `[P0]`/`[P1]` |
| Disabled or Focused Tests            | ✅ PASS         | 0          | Absolute                                                                   | One conditional skip (`pkce-code-exchange.spec.ts:130`) with a stated, still-true reason; it throws in CI                                   |
| Hard Waits (sleep, waitForTimeout)   | ✅ PASS         | 0          | Absolute                                                                   | Every wait is a condition poll                                                                                                              |
| Determinism (assertions always run)  | ✅ PASS         | 0          | Absolute + Applicability: the file builds or asserts a time-bounded value | Branches decide request input only; dated values come from one fixture anchor                                                              |
| Isolation (cleanup, no shared state) | ✅ PASS         | 0          | Absolute                                                                   | Every write is undone; no test asserts only against a mock it configured                                                                    |
| Fixture Patterns                     | ✅ PASS         | 0          | Applicability: the file constructs domain payloads                         | No factory bypassed                                                                                                                         |
| Data Factories                       | ✅ PASS         | 0          | Applicability: the file constructs domain payloads                         | No payload shape built inline three times                                                                                                   |
| Playwright Utils Adoption            | ✅ PASS         | 0          | Convention: playwrightUtils (3 of 8 sampled)                               | Emerging, not yet house-wide; all 19 specs use the merged fixtures                                                                          |
| Explicit Assertions                  | ✅ PASS         | 0          | Absolute                                                                   | Every test asserts a value; every promise is awaited                                                                                        |
| Test Length (≤1000 lines)            | ✅ PASS         | 0          | Absolute                                                                   | 779 lines (largest, `events-wire-contract.spec.ts`); 4,649 lines across 19 files                                                            |
| Test Duration (≤1.5 min)             | ➖ Not measured | -          | Not measured                                                               | A static read cannot time a run                                                                                                             |
| Flakiness Patterns                   | ✅ PASS         | 0          | Absolute + Applicability                                                   | No hard wait, wall-clock boundary, conditional assertion, leaked state or unawaited promise                                                 |

Both findings below concern test structure and assertion style, which the criteria above do not list.

**Total Violations**: 0 Critical, 0 High, 1 Medium, 1 Low

**Convention Baseline**: 8 test files sampled outside the review set

---

## Quality Score Breakdown

```text
Starting Score:          100
Critical Violations:     -0 × 10 = -0
High Violations:         -0 × 5 = -0
Medium Violations:       -1 × 2 = -2
Low Violations:          -1 × 1 = -1

Bonus Points:
  Comprehensive Fixtures: +0
  Data Factories:        +5
  Network-First:         +0
  Perfect Isolation:     +5
  All Test IDs:          +0
                         --------
Total Bonus:             +10

Raw Deduction Score:     100/100
Score Cap:               89/100 (MEDIUM)
Effective Score:         89/100
Grade:                   B
```

Before the cap, 100 − 3 + 10 = 107 clamps to 100. Comprehensive Fixtures is 0 because inline duplicated setup was found (see Advisory Observations). Network-First and All Test IDs are 0 because these files intercept no navigation and look up no elements. Dimension scores, informational only: Determinism 100 (A), Isolation 100 (A), Maintainability 93 (A), Performance 100 (A).

---

## Critical Issues (Must Fix)

No critical issues detected. ✅

---

## Recommendations (Should Fix)

### 1. Split the P0 partner-delivery test from its reconnect check

**Severity**: P2 (Medium)
**Location**: `tests/api/couple-broadcast-authorization.spec.ts:239`
**Row**: M3

**Issue**: `[P0] partner delivery works on both private topics, and survives a reconnect` asserts three separate subjects: REST send and delivery on the love-notes and mood-updates topics (264-278), the supabase-js channel registry dropping the removed topic (281-296), and redelivery on a rejoined channel (298-310). When the reconnect or registry part breaks, the failure is reported as the P0 partner-delivery proof failing, so it does not point at its cause.

**Fix**: Split at line 280 into two tests in the same `describe`: `[P0] partner delivery works on both private topics` (244-278), and a separate test for delivery resuming after the recipient reconnects (280-310). Give the second its own `resolveOwnPair`/`signedInClient` setup, so the reconnect hazard documented in `src/api/realtimeSocket.ts` fails under its own name.

### 2. Use one matcher for empty results

**Severity**: P3 (Low)
**Location**: `tests/api/events-wire-contract.spec.ts:295`
**Row**: L7

**Issue**: The file asserts "the read returned no rows" two ways: `expect(leaked).toHaveLength(0)` at 295 and `expect(denied.body).toEqual([])` at 639. A reader has to check whether the two mean different things, and they do not.

**Fix**: Change line 295 to `expect(leaked).toEqual([])`. That is the form line 639 already uses, and it prints a `null`-vs-`[]` diff if the read returns `null`.

---

## Decision

**Recommendation**: Approve with Comments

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

none
