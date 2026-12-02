---
workflowType: 'testarch-test-review'
runScope: 'target'
runKey: 'target-tests-e2e'
workflowStatus: 'completed'
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03-quality-evaluation', 'step-03f-aggregate-scores', 'step-04-generate-report']
lastStep: 'step-04-generate-report'
lastSaved: '2026-10-28'
inputDocuments:
  - '_bmad/config.toml'
  - '.claude/skills/bmad-tea-test-review/steps-c/criteria-registry.md'
  - '.claude/skills/bmod-tea/knowledge/test-quality.md'
  - '.claude/skills/bmod-tea/knowledge/data-factories.md'
  - '.claude/skills/bmod-tea/knowledge/test-levels-framework.md'
  - '.claude/skills/bmod-tea/knowledge/selective-testing.md'
  - '.claude/skills/bmod-tea/knowledge/test-healing-patterns.md'
  - '.claude/skills/bmod-tea/knowledge/selector-resilience.md'
  - '.claude/skills/bmod-tea/knowledge/timing-debugging.md'
  - '.claude/skills/bmod-tea/knowledge/playwright-utils-mandate.md'
  - '.claude/skills/bmod-tea/knowledge/overview.md'
  - '.claude/skills/bmod-tea/knowledge/api-request.md'
  - '.claude/skills/bmod-tea/knowledge/network-recorder.md'
  - '.claude/skills/bmod-tea/knowledge/auth-session.md'
  - '.claude/skills/bmod-tea/knowledge/intercept-network-call.md'
  - '.claude/skills/bmod-tea/knowledge/recurse.md'
  - '.claude/skills/bmod-tea/knowledge/log.md'
  - '.claude/skills/bmod-tea/knowledge/file-utils.md'
  - '.claude/skills/bmod-tea/knowledge/burn-in.md'
  - '.claude/skills/bmod-tea/knowledge/network-error-monitor.md'
  - '.claude/skills/bmod-tea/knowledge/fixtures-composition.md'
  - '.claude/skills/bmod-tea/knowledge/playwright-cli.md'
---

# Test Quality Review: tests/e2e

**Quality Score**: 89/100 (B - Good)
**Raw Deduction Score**: 100/100
**Score Cap**: 89/100
**Score Override Rule**: Highest severity MEDIUM caps effective score at 89: min(raw deduction score 100, 89) = 89.
**Review Date**: 2026-10-28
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

✅ Determinism is clean across all 60 files: nothing skipped or focused, no timer waits, and every asserted day count, "Today!" card, midnight crossing and welcome-splash window runs on a `page.clock`/`context.clock` pinned to the anchor the seeded dates come from.

✅ Isolation is clean: describe-level variables are reset in `afterEach`, every server write is undone by `afterEach`, the `coupleEvents` fixture or `cleanup.defer`, and browser state lives in a per-test context. No `beforeAll`/`afterAll` and no serial mode.

✅ Network-first and the playwright-utils mandate hold throughout: all 153 `goto`/`reload` calls that precede a read of server data have an intercept, stub or readiness signal armed first, all 60 specs take `test` from `tests/support/merged-fixtures.ts`, and every vanilla `page.route`/`waitForResponse` carries a `// playwright-utils deviation:` comment.

### Advisory Observations

ℹ️ `tests/e2e/account-data/account-data.spec.ts:194` and `:253` sign out for real. `supabase.auth.signOut()` defaults to global scope, so each run revokes every session of the worker's two pool accounts; later tests survive only because the auth fixture signs in fresh per test (`tests/support/fixtures/auth.ts:76-78`). If that fixture ever reuses a saved session, these tests will break the rest of the worker.

ℹ️ `tests/e2e/settings/birthdays-wedding.spec.ts:238` reads the expected partner name from the app's own store, so a wrong name in the store still passes. Read `display_name` through `supabaseAdmin`, as `partner-mood-realtime.spec.ts:106-113` does.

ℹ️ `tests/e2e/auth/implicit-fragment-rejection.spec.ts:101` returns `null` when the hand-copied `sw-auth` store name is missing, which is the value both tests expect. Assert the store exists first, so a renamed store cannot pass the check without reading anything.

ℹ️ `tests/e2e/partner/partner-connect.spec.ts:78` names throwaway accounts with unseeded `Math.random()`, so a failing run's accounts cannot be traced. Derive the tag from `randomUUID()` or `testInfo`.

ℹ️ Four specs hand-write `context.setOffline(...)` plus the `offline`/`online` event (`network-status.spec.ts:28`, `partner-offline-copy.spec.ts:52`, `events-load-recovery.spec.ts:158`, `events-write-failures.spec.ts:247`); `goOffline` in `tests/support/helpers/offline.ts` does both.

ℹ️ Three specs format local dates by hand (`mood-offline-copy.spec.ts:38`, `couple-settings-offline.spec.ts:66`, `couple-start-date.spec.ts:37`) instead of `formatDateISO`/`isoDateDaysFromNow` from `tests/support/helpers/events.ts`.

ℹ️ `storedSessionUserId` is copied between `login.spec.ts:168` and `implicit-fragment-rejection.spec.ts:62`, and `account-data-offline-copy.spec.ts` repeats one `clear` closure at 152 and 208.

ℹ️ `partner-connect.spec.ts:98` and `needs-a-connection.spec.ts:599` build `partner_requests`/`love_notes` insert bodies inline; `createCheckWritePayload` in `tests/support/factories/check-write-payloads.ts` builds both.

ℹ️ The dock navigations to Settings at `events-crud.spec.ts:473` and `events-history-pagination.spec.ts:177` rely on an earlier read having already filled the store. Arming the screen's own read first, as `returnToSettings` does, removes that dependency.

### Summary

The e2e suite meets the bar and is approved with two small comments. Nothing in it can pass while the feature is broken or fail at random: no disabled or focused tests, no timer waits, no assertion that can be skipped, and no state shared between tests. The two findings are maintainability: one stub written out four times in a file, and one unexplained pixel offset. The score is capped at 89 by the one Medium finding. Without the cap it would be 100, because the Network-First and Perfect Isolation bonuses outweigh the 3 points deducted. The review was run without a story or test design, so it judges test quality only; use `trace` for coverage. The previous review of this directory, on 2026-10-03 under the earlier rubric that also scored test naming, gave 85 with 1 Medium and 18 Low findings.

---

## Quality Criteria Assessment

| Criterion                            | Status          | Violations | Basis                                         | Notes                                                                       |
| ------------------------------------ | --------------- | ---------- | --------------------------------------------- | --------------------------------------------------------------------------- |
| Test IDs                             | ✅ PASS         | 0          | Convention: testIds (1 of 8 sampled)          | Every lookup is a test id, role, label, alt text, or seeded text in a test-id container |
| Priority Markers (P0/P1/P2/P3)       | ✅ PASS         | 0          | Convention: priorityMarkers (5 of 8 sampled)  | All 263 listed tests start with `[P#]`                                      |
| Disabled or Focused Tests            | ✅ PASS         | 0          | Absolute                                      | No `.skip`, `.only` or `.fixme`                                             |
| Hard Waits (sleep, waitForTimeout)   | ✅ PASS         | 0          | Absolute                                      | The one `waitForTimeout` match is in a comment                              |
| Determinism (assertions always run)  | ✅ PASS         | 0          | Absolute + Applicability                      | Time-bounded values in 26 files all run on a pinned clock                   |
| Isolation (cleanup, no shared state) | ✅ PASS         | 0          | Absolute                                      | Per-test reset and teardown throughout                                      |
| Fixture Patterns                     | ⚠️ WARN         | 1          | Applicability: the file constructs domain payloads | Sign-out stub built inline four times in `logout.spec.ts`              |
| Data Factories                       | ⚠️ WARN         | 1          | Applicability: the file constructs domain payloads | Same finding as Fixture Patterns                                       |
| Network-First Pattern                | ✅ PASS         | 0          | Applicability: the file navigates and then reads data-dependent content | Applies to 51 of 60 files; all arm the read first |
| Playwright Utils Adoption            | ✅ PASS         | 0          | Convention: playwrightUtils (4 of 8 sampled)  | All specs use merged fixtures; every vanilla route call carries a deviation note |
| Explicit Assertions                  | ✅ PASS         | 0          | Absolute                                      | Every test asserts a value; no unawaited async                              |
| Test Length (≤1000 lines)            | ✅ PASS         | 0          | Absolute                                      | 14,316 lines over 60 files; largest 880 lines                               |
| Test Duration (≤1.5 min)             | ➖ Not measured | -          | Not measured                                  | A static read cannot time a run                                             |
| Flakiness Patterns                   | ✅ PASS         | 0          | Absolute + Applicability                      | No timer waits, conditional assertions, shared state or unawaited calls     |

**Total Violations**: 0 Critical, 0 High, 1 Medium, 1 Low

**Convention Baseline**: 8 test files sampled outside the review set

Sampled from a 222-file corpus (closest 40 to `tests/e2e/` scanned, 8 read by stride): `tests/api/auth-bootstrap-identity.spec.ts`, `tests/api/empty-database-error-fallback.spec.ts`, `tests/api/interaction-authorization.spec.ts`, `tests/api/profile-name-email-ownership.spec.ts`, `tests/e2e-archive/home-view.spec.ts`, `tests/unit/App.eventsSession.test.tsx`, `tests/unit/api/checkConstraintMapping.test.ts`, `tests/unit/api/moodSyncService.test.ts`. Also measured: `fixtures` 5 of 8, `assertionStyle` 7 of 8, `dataFactories` 3 of 8, `networkFirst` 0 of 8.

Evidence: `review-evidence-target-tests-e2e.png` in this folder. It is the deployed app's signed-out page, captured with `playwright-cli` (21 requests, all `GET 200`); the session was closed by name. No spec flow was replayed, because the specs need the local Supabase stack. Evidence is not scored.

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
  Data Factories:        +0
  Network-First:         +5
  Perfect Isolation:     +5
  All Test IDs:          +0
                         --------
Total Bonus:             +10

Raw Deduction Score:     100/100
Score Cap:               89/100 (MEDIUM)
Effective Score:         89/100
Grade:                   B
```

---

## Critical Issues (Must Fix)

No critical issues detected. ✅

---

## Recommendations (Should Fix)

### 1. Sign-out stub written out four times

**Severity**: P2 (Medium)
**Location**: `tests/e2e/auth/logout.spec.ts:65`
**Row**: M2

**Issue**: The same stub, POST `**/auth/v1/logout**` answered with `{ status: 204, body: {} }`, is written out in full at lines 65, 89, 116 and 227. A change to the sign-out contract has to be made in four places, and a missed copy leaves one test stubbing a call the app no longer makes.

**Fix**: Build it once and call it from each test, either as a file-local helper or as a fixture in `tests/support/fixtures`:

```typescript
const stubSignOut = (interceptNetworkCall: InterceptNetworkCallFn) =>
  interceptNetworkCall({
    url: '**/auth/v1/logout**',
    method: 'POST',
    fulfillResponse: { status: 204, body: {} },
  });
```

### 2. Unexplained probe offset beside the badge

**Severity**: P3 (Low)
**Location**: `tests/e2e/partner/interaction-record-ownership.spec.ts:274`
**Row**: L6

**Issue**: `box.x + box.width + 10` hit-tests a point 10px right of the notification badge. It must land inside the badge's tap area, which extends 16px to the right (`after:-right-4`, `src/components/PokeKissInterface/PokeKissInterface.tsx:407`). Nothing on the line says so. The comment above it explains only the `- 1` for History's edge, so a later edit to either value can quietly move the probe outside the area it is meant to test.

**Fix**: Name it beside `BADGE_FULL_SIZE_PX`, for example `/** Inside the badge's tap area, which extends 16px right of its box (after:-right-4). */ const RIGHT_OF_BADGE_PROBE_PX = 10;`, and use the constant on this line.

---

## Decision

**Recommendation**: Approve with Comments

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
