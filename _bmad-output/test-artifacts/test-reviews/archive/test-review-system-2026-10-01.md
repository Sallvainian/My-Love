---
workflowType: 'testarch-test-review'
runScope: 'system'
runKey: 'system'
workflowStatus: 'completed'
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03-quality-evaluation', 'step-03f-aggregate-scores', 'step-04-generate-report']
lastStep: 'step-04-generate-report'
lastSaved: '2026-10-01'
inputDocuments:
  - _bmad/tea/config.yaml
  - package.json
  - vitest.config.ts
  - playwright.config.ts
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
---

# Test Quality Review: whole suite (277 files)

**Quality Score**: 0/100 (F - Needs Improvement)
**Raw Deduction Score**: 0/100
**Score Cap**: 79/100
**Score Override Rule**: Highest severity HIGH caps effective score at 79: min(raw deduction score 0, 79) = 0.
**Review Date**: 2026-10-01
**Review Scope**: suite
**Reviewer**: Sallvain (TEA Agent)

---

Note: This review audits existing tests; it does not generate tests.
Coverage mapping and coverage gates are out of scope here. Use `trace` for coverage decisions.

## Executive Summary

**Overall Assessment**: Needs Improvement

**Recommendation**: Request Changes
**Verdict Rule**: Critical = 0 and High > 0 => Request Changes (11 High).

**Context Basis**: none

**Context Waivers Applied**: 0

**Execution Mode**: subagent

### How to read this score

The ledger is a sum over the whole suite. 88 findings across 277 files deduct 191 points, so the raw score floors at 0 even though 209 of the 277 files drew no finding at all and the per-file average is 97/100 (see Related Reviews). The verdict comes from the 11 HIGH findings, not from the floor. The previous suite review (2026-09-25, 234 files) also scored 0, with 5 Critical, 112 High, 422 Medium and 114 Low findings. This run has 0 Critical, 11 High, 59 Medium and 18 Low.

### Key Strengths

✅ No committed `.only`, no undocumented skip, and no assertion that cannot fail. No CRITICAL row fired in any of the 277 files. The one skip (`tests/api/pkce-code-exchange.spec.ts:130`) states its condition on the line.
✅ Isolation is close to clean. One H4 finding in 277 files. Playwright teardown goes through `cleanup.defer` right after each seed (30 spec files), and per-file `let` handles are reset in `afterEach`.
✅ No file exceeds 1000 lines (largest: `tests/unit/stores/eventsSlice.test.ts`, 974). No unawaited promise (M6) in any shard. Every test file groups its tests (M4).
✅ Time is mostly controlled. Fake timers or `page.clock` appear in 38 files, and `vitest.config.ts` pins `TZ` to a negative-offset zone so a UTC-midnight date bug fails locally and in CI.

### Key Weaknesses

❌ [H2] `tests/e2e/account-data/cross-device.spec.ts:81` stamps `lastWelcomeView` from the live clock, and that stamp decides whether the 60-minute welcome splash covers the login form.
❌ [H2] `tests/e2e/home/events.spec.ts:114` builds event dates from `new Date()` with no `page.clock`, while Home decides upcoming-versus-past against the browser's live today.
❌ [H2] `tests/e2e/settings/events-crud.spec.ts:192` derives event dates from `new Date()` with no `page.clock`, and the countdown and past-event assertions depend on them.
❌ [H2] `tests/e2e/partner/partner-connect.spec.ts:113` stamps `lastWelcomeView` from the live clock in two places (lines 113 and 203).
❌ [H1] `src/components/love-notes/__tests__/FailedNoteRemoval.test.tsx:135` orders every test's next step behind one real `requestAnimationFrame` turn.

### Advisory Observations

ℹ️ playwright-utils is installed and `tea_use_playwright_utils` is true. The convention baseline could not be measured at suite scope (see Convention Baseline), so M9 and L9 were not scored. Direct imports of `@seontechnologies/playwright-utils` appear in 44 of the 79 Playwright files, and all 79 import `merged-fixtures`.
ℹ️ Two shared helpers outside the review set read the live clock: `dismissWelcomeSplash` when called without `at`, and `isoDateDaysFromNow` with no anchor. About 30 reviewed specs reach the clock through them, which the file-level H2 check cannot see. Making the anchor argument required would close every H2 path in `tests/e2e` at once.
ℹ️ `tests/api/upload-love-note-image-limits.spec.ts` sends five signed-in uploads per run to a function that allows 10 per user per minute (`supabase/functions/upload-love-note-image/handler.ts:75-76`). A retry or a quick rerun within the same minute can hit 429.
ℹ️ Test scaffolding is copied rather than shared. About 115 lines of mock setup are duplicated across the 7 `loaderIdentityGuards.*` files, the Supabase mock across 5 realtime hook files, and the store double across 9 `EventsSettings` files. The registry has no row for duplicated harness code.
ℹ️ Nine places in `tests/unit` wait a fixed number of microtask hops before a negative assertion (`photoImageCache`, `usePhotoImage`, `realtimeLeaveContract`, `moodSyncSubscription.reopen`). They pass silently if the effect lands one hop later. `moodSyncSubscription.identity.test.ts:83` (`nextLookupHandled`) shows the settle-signal alternative.
ℹ️ `tests/unit/services/moodService.test.ts:16-24` and `tests/unit/services/moodStaleSync.test.ts:60-67` wrap the per-test `moodService.clear()` reset in an empty `catch`. If the reset ever fails, the next test runs on leftover rows without saying so.
ℹ️ Latent leaks that change no result today: `src/components/shared/__tests__/kitDialogs.test.tsx:97` writes real store anniversaries without a reset, and mock implementations set inside tests are never reset in `LoginScreen.kit`, `MessageInput`, `PokeKissInterface`, `Settings.kit` and `PhotoUpload.offline`. With `--sequence.shuffle`, any new test that reads the same state would turn these into H4.
ℹ️ The six "fake fidelity" cases in `tests/unit/api/interactionService.test.ts:199-233` and `tests/unit/api/moodApi.test.ts:47-83` assert only on a hand-written fake. The isolation worker did not score them as C5, because the fake's own modelling logic is what they test. A stricter reading of C5 would make them CRITICAL.
ℹ️ Seven Playwright files raise their timeout to between 90 and 180 seconds. Duration was not measured in this run. Raised timeouts mark where a slow-test check should look first.
ℹ️ `tests/unit/a11y/whiteOnColorContrast.test.ts` walks every `.tsx` file under `src/` five times. Computing the pairings once per file would cut its runtime. The registry has no row for repeated expensive setup.

### Summary

The suite has improved since the last review. No CRITICAL row fires anywhere, and the HIGH findings fell from 112 to 11. The 11 that remain fall into three groups. Five live-clock fixtures sit on a time boundary: four Playwright specs around the welcome splash and Home's upcoming-or-past split, and one unit file around the history cap. Four are zero-length timer yields used to order steps. One assertion checks only the shape of a value, and one test patches the real `URL` object without restoring it. Each has a mechanical fix, and in most cases another test in the same file already shows the pattern to copy.

The remaining 77 findings are maintainability work. Most are payloads built inline where `tests/support/factories` already has a builder, tests that check three or more unrelated things, and unnamed numbers. Six Home and Partner specs read data-dependent UI without waiting for its read first. The verdict is Request Changes because HIGH > 0. The score floors at 0 because the ledger sums findings over 277 files, not because most files are weak.

---

## Quality Criteria Assessment

| Criterion                            | Status          | Violations | Basis                                         | Notes |
| ------------------------------------ | --------------- | ---------- | --------------------------------------------- | ----- |
| BDD Format (Given-When-Then)         | ✅ PASS (n/a)   | 0          | Convention: bddNaming (0 of 0 sampled)        | Baseline unavailable at suite scope, so L5 cannot fire |
| Test IDs                             | ✅ PASS (n/a)   | 0          | Convention: testIds (0 of 0 sampled)          | Baseline unavailable; 124 of 277 files use `getByTestId`/`data-testid` |
| Priority Markers (P0/P1/P2/P3)       | ✅ PASS (n/a)   | 0          | Convention: priorityMarkers (0 of 0 sampled)  | Baseline unavailable; 84 of 277 files carry `[P#]` markers |
| Disabled or Focused Tests            | ✅ PASS         | 0          | Absolute                                      | One `test.skip` with a still-true reason on the line (`pkce-code-exchange.spec.ts:130`); no `.only` |
| Hard Waits (sleep, waitForTimeout)   | ❌ FAIL         | 4          | Absolute                                      | H1: zero-length `setTimeout`, `setImmediate` and `requestAnimationFrame` yields |
| Determinism (no conditionals)        | ❌ FAIL         | 5          | Absolute + Applicability: time-bounded values | H2 ×5; no H3, no C6 |
| Isolation (cleanup, no shared state) | ❌ FAIL         | 1          | Absolute                                      | H4 at `notesSlice.localCopyWrites.test.ts:164`; no C5 |
| Fixture Patterns                     | ⚠️ WARN         | 27         | Applicability: the file constructs domain payloads | M2 ×27; M5 did not fire (10 `fireEvent` calls, each without a user-event equivalent) |
| Data Factories                       | ⚠️ WARN         | 27         | Applicability: the file constructs domain payloads | The same 27 M2 findings as Fixture Patterns |
| Network-First Pattern                | ⚠️ WARN         | 6          | Applicability: the file navigates and then reads data-dependent content | M1 in 5 Home/navigation specs and `partner-connect.spec.ts` |
| Playwright Utils Adoption            | ✅ PASS (n/a)   | 0          | Convention: playwrightUtils (0 of 0 sampled)  | Baseline unavailable; one run-level line under Advisory Observations |
| Pact.js Utils Adoption               | ✅ PASS (n/a)   | 0          | Applicability: the reviewed file is a JS/TS Pact artifact | `@seontechnologies/pactjs-utils` is not installed and there are no contract tests |
| Explicit Assertions                  | ❌ FAIL         | 1          | Absolute                                      | H10 at `notesSlice.removal.test.ts:401`; no C3, C4 or M6 |
| Test Length (≤1000 lines)            | ✅ PASS         | 974        | Absolute                                      | Largest file `tests/unit/stores/eventsSlice.test.ts` |
| Test Duration (≤1.5 min)             | ❌ FAIL         | 10         | Absolute + Applicability                      | Not measured; the rows behind it fired (H1 ×4, M1 ×6) |
| Flakiness Patterns                   | ❌ FAIL         | 16         | Absolute + Applicability                      | H1 ×4, H2 ×5, H4 ×1, M1 ×6 |

Criteria share registry rows, so the Violations column overlaps between rows. The 88 unique findings are counted once in the ledger below.

**Total Violations**: 0 Critical, 11 High, 59 Medium, 18 Low

**Convention Baseline**: unavailable: suite scope puts every test-named file in the review set; the only test-named files outside it are the 5 frozen specs in tests/e2e-archive, three of them test.skip() stubs, so they were not sampled

---

## Quality Score Breakdown

```text
Starting Score:          100
Critical Violations:     -0 × 10 = -0
High Violations:         -11 × 5 = -55
Medium Violations:       -59 × 2 = -118
Low Violations:          -18 × 1 = -18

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
Score Cap:               79/100 (HIGH)
Effective Score:         0/100
Grade:                   F
```

Each bonus needs the criterion to hold in every reviewed file. None does. Excellent BDD was not verified, because naming went unscored without a baseline. Comprehensive Fixtures and Data Factories both fail on M2. Network-First fails on M1. Perfect Isolation fails on H4. All Test IDs fails on L1.

### Dimension scores (informational; the ledger above is authoritative)

| Dimension | Score | Grade | Findings |
| --- | ---: | --- | --- |
| Determinism | 0 | F | 10 High (H1 ×4, H2 ×5, H10 ×1) |
| Isolation | 90 | A | 1 High (H4) |
| Maintainability | 0 | F | 53 Medium (M2 ×27, M3 ×26), 18 Low (L6 ×14, L1 ×4) |
| Performance | 70 | C | 6 Medium (M1) |

Each dimension ran as 4 shards of about 20,000 lines each, 16 workers in total. A dimension's score was recomputed from its merged findings using the worker's own weights. No two workers reported the same row at the same location, so deduplication removed nothing: 88 raw findings, 88 scored.

---

## Critical Issues (Must Fix)

No critical issues detected. ✅

---

## Recommendations (Should Fix)

Findings are grouped by registry row. Each group opens with one representative location. Every location is listed in the Appendix.

### 1. Live-clock fixtures on a time boundary (5 findings)

**Severity**: P1 (High)
**Location**: `tests/e2e/home/events.spec.ts:114`
**Row**: H2
**Criterion**: Determinism (no conditionals)
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
Event dates are built from `new Date()` (lines 114, 157, 186, 279) and from `isoDateDaysFromNow(n)` with no anchor (lines 229, 432). Home then decides upcoming-versus-past and the day count against the browser's live today. Only the today-dated test pins `page.clock` (lines 325-334). The same pattern appears in `tests/e2e/settings/events-crud.spec.ts:192`, the `lastWelcomeView` stamps in `tests/e2e/account-data/cross-device.spec.ts:81` and `tests/e2e/partner/partner-connect.spec.ts:113`, and `tests/unit/utils/messageRotation.test.ts:135`.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
const anchor = new Date();
await seedMeetup(supabaseAdmin, userId, FUTURE_MEETUP, anchor);
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended): the pattern this file already uses at lines 325-334
const anchor = clockAnchor();
await seedMeetup(supabaseAdmin, userId, FUTURE_MEETUP, anchor);
await seedMeetup(supabaseAdmin, partnerId, PARTNER_MEETUP, anchor);
await page.clock.install({ time: anchor });
```

**Benefits**:
The upcoming-or-past split, the countdown and the splash window become fixed facts of the test. A run across local midnight, or one that lasts longer than an hour, can no longer change the outcome.

**Priority**:
P1 because the registry pins H2 at HIGH. Each margin is wide (at least 3 days, or 60 minutes inside the window), so a failure is rare, but the row fires on the live clock, not on the odds.

### 2. Zero-length timer yields used to order steps (4 findings)

**Severity**: P1 (High)
**Location**: `tests/unit/stores/interactionsSubscription.test.ts:74`
**Row**: H1
**Criterion**: Hard Waits (sleep, waitForTimeout)
**Knowledge Base**: [timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md)

**Issue Description**:
Three tests (lines 429, 476, 541) await `flushMacrotask()` and then assert on the outcome of the partner re-lookup. They never wait for a signal that the re-lookup finished. Two of them assert a state that already held before the handler ran, so they would pass even if the handler ever took a macrotask. The same shape appears at `tests/unit/api/realtimeLeaveContract.test.ts:297` (a `setTimeout(0)` before negative assertions), `src/hooks/__tests__/useRealtimeMessages.retriedJoin.test.ts:449` (a real `setImmediate`) and `src/components/love-notes/__tests__/FailedNoteRemoval.test.tsx:135` (a real `requestAnimationFrame`).

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
function flushMacrotask(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended, sketch): record the re-join handler's whole promise
// in the mock (not only its lookup) and await that, then assert
subscription.reportStatus('SUBSCRIBED');
expect(partnerLookups).toHaveLength(2);
await rejoinHandled; // settles when the slice's re-join handler has returned
```

**Benefits**:
The test waits for the effect it checks, not for one turn of the event loop. A negative assertion paired with a positive control cannot pass without the work having run.

**Priority**:
P1 because H1 is HIGH and Absolute: a documented reason, which `realtimeLeaveContract` has, does not waive it.

### 3. Shape-only assertion on a deterministic refill (1 finding)

**Severity**: P1 (High)
**Location**: `tests/unit/stores/notesSlice.removal.test.ts:401`
**Row**: H10
**Criterion**: Explicit Assertions
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
"refills the window when a removal empties it" checks only that the list is non-empty and no longer holds `note-2`. The fake backend is deterministic, so a wrong refill (a wrong row, a duplicate, the wrong order) still passes.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
expect(store.getState().notes.length).toBeGreaterThan(0);
expect(store.getState().notes.map((n) => n.id)).not.toContain('note-2');
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended)
expect(store.getState().notes.map((n) => n.id)).toEqual(['note-0', 'note-1']);
```

**Benefits**:
The assertion can tell a correct refill from a wrong one.

**Priority**:
P1 because H10 is HIGH. The test stays green while the refill is wrong.

### 4. A real global patched and never restored (1 finding)

**Severity**: P1 (High)
**Location**: `tests/unit/stores/notesSlice.localCopyWrites.test.ts:164`
**Row**: H4
**Criterion**: Isolation (cleanup, no shared state)
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
`Object.assign(URL, { createObjectURL, revokeObjectURL })` writes two `vi.fn` stubs onto the real `URL` constructor. `vi.unstubAllGlobals()` at line 172 restores the same object, not the original methods, and it runs after the assertions, so a failure skips it. `restoreMocks: true` covers `vi.spyOn` only. Today no later test in the file sends an image, but under `--sequence.shuffle` the first one to do so will meet the stubs.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
const createObjectURL = vi.fn(() => 'blob:preview');
const revokeObjectURL = vi.fn();
vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }));
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended): restored before every test by restoreMocks: true
const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
```

**Benefits**:
Matches `notesSlice.offlineQueue.test.ts` and `notesSlice.sessionGuard.test.ts`, and removes the order dependence.

**Priority**:
P1 because H4 is HIGH.

### 5. Data-dependent UI read without a readiness wait (6 findings)

**Severity**: P2 (Medium)
**Location**: `tests/e2e/navigation/routing.spec.ts:60`
**Row**: M1
**Criterion**: Network-First Pattern
**Knowledge Base**: [intercept-network-call.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/intercept-network-call.md)

**Issue Description**:
Five specs use the TimeTogether card as proof that Home rendered: `home/error-boundary`, `home/events`, `home/persisted-events-strip`, `home/routing` and `navigation/routing`. That card appears only after the couple-settings read reports a linked couple, and nothing waits on that read. `partner/partner-connect.spec.ts:206` asserts the "Connect with Your Partner" heading, which also renders before the partner lookup starts.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
await page.goto('/nonexistent-page');

// THEN: Home view is displayed (app falls back to home)
await expect(page.getByTestId('nav-dock')).toBeVisible();
await expect(page.getByTestId('time-together')).toBeVisible();
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended): a signal that does not depend on the server
await page.goto('/nonexistent-page');
await expect(page.getByTestId('nav-home')).toHaveAttribute('aria-current', 'page');
// or, where the card is the subject: arm COUPLE_SETTINGS_READ before page.goto, as home-kit.spec.ts does
```

**Benefits**:
A slow couple-settings read no longer reads as a routing failure.

**Priority**:
P2 because M1 is MEDIUM.

### 6. Payloads built inline where a factory exists (27 findings)

**Severity**: P2 (Medium)
**Location**: `tests/unit/stores/photosSlice.localCopy.test.ts:71`
**Row**: M2
**Criterion**: Data Factories
**Knowledge Base**: [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)

**Issue Description**:
Photos rows, interaction records and `MoodEntry` objects are built by hand in files that could use `createPhotoInsert`, `createInteractionRecord`, `createInteractionInsert` and `makeMoodEntry`. Request inputs and response envelopes are repeated three or more times next to a file's own factories. 16 of the 27 findings are in `tests/unit/stores`.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
function row(n: number, owner = USER_A): SupabasePhoto {
  return {
    id: `photo-${n}`,
    user_id: owner,
    storage_path: `${owner}/photo-${n}.jpg`,
    filename: `photo-${n}.jpg`,
    caption: n % 2 ? null : `caption ${n}`,
    mime_type: 'image/jpeg',
    file_size: 1000 + n,
    width: 800,
    height: 600,
    created_at: new Date(Date.UTC(2026, 8, 20) - n * 60_000).toISOString(),
  };
}
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended)
import { createPhotoInsert } from '../../support/factories/photos';
const row = (n: number, owner = USER_A) =>
  createPhotoInsert({
    id: `photo-${n}`,
    user_id: owner,
    storage_path: `${owner}/photo-${n}.jpg`,
    file_size: 1000 + n,
    caption: n % 2 ? null : `caption ${n}`,
    created_at: new Date(Date.UTC(2026, 8, 20) - n * 60_000).toISOString(),
  });
```

**Benefits**:
A schema change is made once, in the factory, rather than in every file that spelled out the row.

**Priority**:
P2 because M2 is MEDIUM.

### 7. Tests that check several unrelated things (26 findings)

**Severity**: P2 (Medium)
**Location**: `tests/e2e/partner/partner-connect.spec.ts:187`
**Row**: M3
**Criterion**: Flakiness Patterns
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
One test covers partner search, sending and accepting a request, the server link, the store and the screen, and live note and poke delivery in both directions. A failure says the test broke, not which behavior did. The other 25 follow the same pattern in smaller form: 12 in `tests/unit/stores` (mostly the notesSlice queue suites and `settingsSlice.initializeApp`), 6 in the rest of `tests/unit`, 4 in `src` components and 4 in Playwright specs.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
test('[P0] A finds B by exact email, B accepts, and each sees the other as partner', async ({
  page,
  browser,
  /* ...search, request, accept, then live note and poke delivery both ways */
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended): one behavior per test over a shared linked-pair setup
test('an accepted request links both partners on the server and on screen', ...);
test('a love note reaches the partner live', ...);
test('a poke reaches the partner live', ...);
```

**Benefits**:
Each failure points at one behavior. Several files already have a split sibling to copy (`swMoodSync.test.ts`, the `settingsSlice` seeded-branch tests).

**Priority**:
P2 because M3 is MEDIUM.

### 8. Unnamed values with domain meaning (14 findings)

**Severity**: P3 (Low)
**Location**: `tests/unit/stores/persistedAnniversaries.test.ts:58`
**Row**: L6
**Criterion**: Flakiness Patterns
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
`toBe(7)` asserts the sentinel `currentIndex` from `PERSISTED_MESSAGE_HISTORY` as a bare literal, and the same happens in three `persisted*` files. Other examples: SQLSTATE `'42501'`, `fetchPartnerMoods(30)` called 15 times, `120_000` ms, the haptic pattern `[100, 50, 100]`, and retry backoff values copied from module-private constants.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
expect(useAppStore.getState().messageHistory.currentIndex).toBe(7);
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended)
expect(useAppStore.getState().messageHistory.currentIndex).toBe(
  PERSISTED_MESSAGE_HISTORY.currentIndex
);
```

**Benefits**:
The assertion says why 7 matters, and it moves with the fixture.

**Priority**:
P3 because L6 is LOW.

### 9. Elements located by text or position when a test id exists (4 findings)

**Severity**: P3 (Low)
**Location**: `tests/unit/api/partnerService.check.test.tsx:115`
**Row**: L1
**Criterion**: Fixture Patterns
**Knowledge Base**: [selector-resilience.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/selector-resilience.md)

**Issue Description**:
Lines 115, 124 and 133 find the rendered error by its copy, although the same file uses `getByTestId('partner-connection-error')` at lines 166 and 212. `src/components/Settings/__tests__/AnniversarySettings.a11y.test.tsx:288` finds the delete panel through `dialog.firstElementChild`, although `anniversary-delete-panel` exists.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
await vi.waitFor(() => expect(screen.getByText(friendly)).toBeDefined());
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended)
await vi.waitFor(() =>
  expect(screen.getByTestId('partner-connection-error')).toHaveTextContent(friendly)
);
```

**Benefits**:
A copy edit no longer breaks the locator, and the copy is still asserted.

**Priority**:
P3 because L1 is LOW.

---

## Best Practices Found

### 1. A pinned browser clock for a date-dependent assertion

**Location**: `tests/e2e/home/events.spec.ts:325`
**Pattern**: Deterministic time
**Knowledge Base**: [timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md)

**Why This Is Good**:
The today-dated test takes one anchor, installs it as the page clock and seeds from it, so Node and the browser agree on what today is. This is the fix for every H2 finding in this report.

**Code Example**:

```typescript
// ✅ Excellent pattern demonstrated in this test
const anchor = clockAnchor();
await page.clock.install({ time: anchor });
```

**Use as Reference**:
Copy it into the other dated tests in this file and into `events-crud.spec.ts`.

### 2. A settle signal before a negative assertion

**Location**: `tests/unit/api/moodSyncSubscription.identity.test.ts:83`
**Pattern**: Wait on the condition, not the event loop
**Knowledge Base**: [test-healing-patterns.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-healing-patterns.md)

**Why This Is Good**:
`nextLookupHandled('session')` resolves when the lookup has been handled, so the "nothing happened" assertion that follows cannot run early.

**Code Example**:

```typescript
// ✅ Excellent pattern demonstrated in this test
const sessionChecked = nextLookupHandled('session');
```

**Use as Reference**:
Use it in place of the timer yields in Recommendation 2.

### 3. A mirrored constant named at the point of use

**Location**: `src/components/PokeKissInterface/__tests__/PokeKissInterface.test.tsx:409`
**Pattern**: Named domain values
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Why This Is Good**:
The cooldown is named once and every boundary case is derived from it, so a reader sees `COOLDOWN_MS - ONE_SECOND_MS`, not a bare number.

**Code Example**:

```typescript
// ✅ Excellent pattern demonstrated in this test
const COOLDOWN_MS = 30 * 60 * 1000;
localStorage.setItem('lastPokeTime', String(T - (COOLDOWN_MS - ONE_SECOND_MS)));
```

**Use as Reference**:
Apply it to the L6 findings, especially the retry backoff in `useRealtimeMessages.closes.test.ts`.

### 4. Teardown registered right after the seed

**Location**: `tests/e2e/settings/couple-start-date.spec.ts:78`
**Pattern**: Self-cleaning tests
**Knowledge Base**: [fixtures-composition.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/fixtures-composition.md)

**Why This Is Good**:
Cleanup is deferred at the moment the row is created, so it runs even when an assertion fails. 30 spec files use `cleanup.defer`, which is why isolation is close to clean.

**Code Example**:

```typescript
// ✅ Excellent pattern demonstrated in this test
cleanup.defer("delete the pair's couple settings", clearPair);
```

**Use as Reference**:
Keep it the default for any spec that writes shared rows.

### 5. A skip that states when it applies

**Location**: `tests/api/pkce-code-exchange.spec.ts:130`
**Pattern**: Documented skip
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Why This Is Good**:
The skip applies only outside CI and only when the mail catcher's URL cannot be read, and the reason is on the line. In CI the test always runs.

**Code Example**:

```typescript
// ✅ Excellent pattern demonstrated in this test
test.skip(
  !MAILPIT_URL && !process.env.CI,
  'Could not read MAILPIT_URL from `supabase status` (local stack not running?)'
);
```

**Use as Reference**:
Use this form for any future environment-dependent skip.

---

## Test File Analysis

### File Metadata

- **File Path**: whole suite: `tests/e2e`, `tests/api`, `tests/integration`, `tests/unit`, `src/**/__tests__` and co-located tests, `supabase/functions/upload-love-note-image/handler.test.ts`
- **File Size**: 78,702 lines across 277 files
- **Test Framework**: Playwright (79 files), Vitest (197 files), Deno (1 file)
- **Language**: TypeScript

### Test Structure

- **Describe Blocks**: 649
- **Test Cases (it/test)**: about 2,697 (a regex count over `it(`, `test(` and `Deno.test(`)
- **Average Test Length**: about 29 lines per test (78,702 lines / about 2,697 tests, including setup and imports)
- **Fixtures Used**: 79 Playwright files import `tests/support/merged-fixtures.ts`; 44 import `@seontechnologies/playwright-utils` directly
- **Data Factories Used**: 45 files use a factory or builder (`tests/support/factories`, `create*Insert`, `build*`)

### Test Scope

- **Test IDs**: `getByTestId` or `data-testid` in 124 files
- **Priority Distribution**: `[P#]` markers appear in 84 of 277 files. A per-test P0 to P3 split was not counted.

### Assertions Analysis

- **Total Assertions**: not counted
- **Assertions per Test**: not counted
- **Assertion Types**: `expect` with Vitest and jest-dom matchers in unit tests, Playwright web-first `expect` in specs, `@std/assert` in the Deno handler test

---

## Context and Integration

### What the Context Said

No context was supplied: no story, test design or changed source. Nothing in this run checked the tests against a requirement. The verdict speaks to how the tests are built.

### Related Artifacts

- **Previous suite review**: `_bmad-output/test-artifacts/test-review/archive/test-review-system-2026-09-25.md`

---

## Knowledge Base References

This review consulted the following knowledge base fragments, in `.claude/skills/bmad-testarch-test-review/resources/knowledge/`:

- **test-quality.md**: Definition of Done for tests
- **data-factories.md**: factory functions with overrides
- **test-levels-framework.md**: test level appropriateness
- **selective-testing.md**: duplicate coverage detection
- **test-healing-patterns.md**: settle signals and failure patterns
- **selector-resilience.md**: locator hierarchy
- **timing-debugging.md**: hard waits and clock control
- **playwright-utils-mandate.md**: the REQUIRED and RECOMMENDED playwright-utils substitutions
- **overview.md**, **api-request.md**, **network-recorder.md**, **auth-session.md**, **intercept-network-call.md**, **recurse.md**, **log.md**, **file-utils.md**, **burn-in.md**, **network-error-monitor.md**, **fixtures-composition.md**: playwright-utils reference
- **playwright-cli.md**: browser evidence collection (not used; see Review Metadata)

For coverage mapping, consult `trace` workflow outputs.

---

## Next Steps

### Immediate Actions (Before Merge)

1. **Pin the clock in the five H2 files.** Use `clockAnchor()` with `page.clock.install` in the Playwright specs, and `vi.setSystemTime` in `messageRotation.test.ts`. Consider making the anchor argument of `dismissWelcomeSplash` and `isoDateDaysFromNow` required.
   - Priority: P1
   - Owner: Sallvain
   - Estimated Effort: about 2 hours
2. **Replace the four timer yields** with settle signals or a fake-timer drain, and add a positive control next to each negative assertion.
   - Priority: P1
   - Owner: Sallvain
   - Estimated Effort: about 2 hours
3. **Pin the refill ids** in `notesSlice.removal.test.ts:401`, and switch `notesSlice.localCopyWrites.test.ts:164` to `vi.spyOn`.
   - Priority: P1
   - Owner: Sallvain
   - Estimated Effort: about 30 minutes

### Follow-up Actions (Future PRs)

1. **Arm the readiness reads** in the six M1 specs, or switch their "Home rendered" witness to a signal that does not depend on the server.
   - Priority: P2
   - Target: backlog
2. **Route hand-built payloads through `tests/support/factories`**, and promote `makeMoodEntry` there (27 M2 findings).
   - Priority: P2
   - Target: backlog
3. **Split the 26 multi-concern tests**, starting with the four Playwright specs, where a failure costs the most to diagnose.
   - Priority: P2
   - Target: backlog
4. **Name the 14 magic values and fix the 4 fragile locators.**
   - Priority: P3
   - Target: backlog

### Re-Review Needed?

⚠️ Re-review after the 11 HIGH findings are fixed. With HIGH at 0, the verdict rule moves to Approve with Comments only if the effective score reaches 70. The raw ledger sums over the whole suite, so the remaining MEDIUM and LOW volume (77 findings, 136 points) would still floor it, and the verdict would then be Request Changes on the score. Clearing the M2 and M3 backlog is what moves this suite-level number.

---

## Decision

**Recommendation**: Request Changes

**Rationale**:
The verdict rule fires on 11 HIGH findings and 0 Critical. None of them is a test that cannot fail. They are tests that can pass on a wrong result (H10), depend on the clock or on test order (H2, H4), or order their steps by an event-loop turn rather than a condition (H1). Each has a small, local fix, and the suite usually already contains the pattern to copy.

> Test quality needs improvement with 0/100 score. 11 high-severity findings carry flakiness or false-pass risk and should be fixed first; the 77 medium and low findings are maintainability work for follow-up PRs.

---

## Appendix

### Violation Summary by Location

| File | Line | Severity | Row | Issue | Fix |
| --- | ---: | --- | --- | --- | --- |
| `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx` | 212 | P2 | M3 Multi-concern test | One test asserts three unrelated subjects: the callback notice's kit styling (role, classes, icon, card containment, off-kit scan), the notice's retirement on the next a… | Split into 'shows the callback notice on card2 in ink with an icon' (styling only) and 'retires the callback notice on the next sign-in att… |
| `src/components/love-notes/__tests__/FailedNoteRemoval.test.tsx` | 135 | P1 | H1 Hard wait | renderScreen() orders every test's next step behind a bare real timer: it awaits one requestAnimationFrame (happy-dom implements requestAnimationFrame as a real setImmed… | Gate on the observable effect of that first frame instead, for example stub requestAnimationFrame and run the captured callback explicitly … |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 460 | P2 | M3 Multi-concern test | The offline-refusal test asserts three unrelated subjects: the error haptic (mockVibrate), the absence of the composer's own 'Failed to send' line, and the composer keep… | Remove the mockVibrate assertion from this test, or move it into its own 'offline refusal still fires the error haptic' case. This test sho… |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 471 | P3 | L6 Magic value | The error-haptic vibration pattern [100, 50, 100] is a domain constant. It appears three times in the file (lines 177, 442, 471) and is never named. At line 471, in the … | Name it once at the top of the file, e.g. `const ERROR_HAPTIC = [100, 50, 100]; // triggerErrorHaptic's buzz-pause-buzz`, and use it at all… |
| `src/components/PartnerMoodView/__tests__/PartnerMoodView.kit.test.tsx` | 207 | P2 | M3 Multi-concern test | 'offline with saved moods lists them without the offline notice or empty state' also asserts the fetch call and limit, the 'Offline' status line and the disabled refresh… | Keep only the saved-copy read (fetchPartnerMoods called with PARTNER_MOOD_LIMIT) and the list, notice and empty-state assertions. Remove th… |
| `src/components/Settings/__tests__/AnniversarySettings.a11y.test.tsx` | 288 | P3 | L1 Fragile selector | The delete dialog's panel is found by DOM position (`dialog.firstElementChild`), which a layout change (an extra wrapper or a reordered child) would break. The panel alr… | Use `expect(screen.getByTestId('anniversary-delete-panel')).toHaveFocus()`. For line 313, consider adding a test id to the form panel (as E… |
| `src/components/Settings/__tests__/EventsSettings.lifetime.test.tsx` | 79 | P2 | M2 Repeated literal payload | The file redefines its own CoupleEvent factory instead of using the existing `makeEvent` in `eventsSettingsKit.tsx`. It also redeclares `loadOk` and hand-builds a not-fo… | Import `makeEvent`, `loadOk` and `writeFailure` from './eventsSettingsKit'. Replace `makeEvent('current')` with `makeEvent({ id: 'current',… |
| `src/components/Settings/__tests__/EventsSettings.pagination.test.tsx` | 76 | P2 | M2 Repeated literal payload | The file redefines its own CoupleEvent factory (`makeEvent(id, userId)`) instead of using the existing `makeEvent` in `src/components/Settings/__tests__/eventsSettingsKi… | Import `makeEvent`, `loadOk` and `ok` from './eventsSettingsKit'. Pass the per-test defaults (date 2020-01-01, description `Details ${id}`,… |
| `src/components/Settings/__tests__/EventsSettings.pagination.test.tsx` | 278 | P2 | M3 Multi-concern test | 'keeps the same page retryable after failure without refreshing or hiding rows' also asserts focus placement (Retry focused, then Load more focused) and the live-region … | Keep the rows, history error, retry and no-full-refresh assertions here. Move the focus and status-text assertions to a separate 'focuses R… |
| `src/hooks/__tests__/useRealtimeMessages.closes.test.ts` | 261 | P3 | L6 Magic value | The retry backoff schedule is written out as bare literals: a 1000 ms base, a 30000 ms cap, 100 ms of slack, the 1100 ms advance at lines 143 and 210, and a ceiling of f… | Declare the mirrored values once with a source pointer, e.g. `// useRealtimeMessages.ts RETRY_CONFIG (module-private)` followed by `const B… |
| `src/hooks/__tests__/useRealtimeMessages.retriedJoin.test.ts` | 449 | P1 | H1 Hard wait | expectNoUnhandledRejection() switches back to real timers and awaits a bare setImmediate turn before asserting that no unhandledRejection fired. The comment on lines 444… | Remove the timer-ordered absence check and rely on the runner's own unhandled-rejection failure (Vitest fails the run on an unhandled rejec… |
| `tests/api/check-constraint-error-mapping.spec.ts` | 183 | P2 | M2 Repeated literal payload | The interactions_type_check probe builds an interactions insert body inline ({ id, type, from_user_id, to_user_id }), although the repo already has a factory for exactly… | Use createInteractionInsert({ type: 'hug', from_user_id: userId, to_user_id: partnerId }). The factory sets a fresh id, which teardown keys… |
| `tests/api/couple-broadcast-authorization.spec.ts` | 361 | P2 | M3 Multi-concern test | One test checks three unrelated things: (1) whether a public anon join to a victim topic reaches SUBSCRIBED (stack configuration); (2) whether a privately sent broadcast… | Split it into '[P1] a privately sent broadcast never reaches a public subscriber' and '[P0] neither public path can inject into a private s… |
| `tests/api/events-wire-contract.spec.ts` | 262 | P2 | M2 Repeated literal payload | The same public.events insert payload ({ user_id, label, event_date }) is built inline five times in this file: lines 262, 341, 407, 746 and 767. A builder for this shap… | Add a local eventBody(userId, overrides) that returns { user_id, label, event_date }, like the eventBody helper in check-constraint-error-m… |
| `tests/e2e/account-data/account-data.spec.ts` | 119 | P2 | M3 Multi-concern test | The test name lists three separate behaviours, and the body asserts on each: favorites survive a reload (reloaded favorites read plus button name), favorites stay separa… | Split it into three tests: favorites survive a reload; account B never sees account A's favorites; a same-account re-login refreshes the fa… |
| `tests/e2e/account-data/cross-device.spec.ts` | 81 | P1 | H2 Wall-clock fixture | Wall-clock fixture governing a scheduling boundary: the second context's `lastWelcomeView` stamp is `String(Date.now())` taken from the Node clock with no fake timers, a… | Install a pinned clock on the second context (`context.clock.install({ time: anchor })`) and stamp `lastWelcomeView` with that same anchor,… |
| `tests/e2e/home/error-boundary.spec.ts` | 76 | P2 | M1 Network-first violated | After page.goto('/') (line 62) and Go Home, the test asserts the data-dependent TimeTogether card as its proof that Home rendered. The only route registered before navig… | Arm interceptNetworkCall({ method: 'GET', url: COUPLE_SETTINGS_READ }) before page.goto('/') and await it before asserting time-together, o… |
| `tests/e2e/home/events.spec.ts` | 114 | P1 | H2 Wall-clock fixture | Wall-clock fixture governing a scheduling boundary: event dates are built from `new Date()` anchors (lines 114, 157, 186, 279) and from `isoDateDaysFromNow(n)` with no a… | Use `clockAnchor()` and `page.clock.install({ time: anchor })` in every test that seeds dated events, as the today-dated test in this file … |
| `tests/e2e/home/events.spec.ts` | 194 | P2 | M1 Network-first violated | openHome arms only UPCOMING_EVENTS_READ, then the CAP-4 test asserts TimeTogether, both birthday cards and the wedding card, which come from the couple_settings, own-pro… | Arm COUPLE_SETTINGS_READ, OWN_PROFILE_READ and PARTNER_RECORD_READ before page.goto('/') in this test (as home-kit.spec.ts openHome does) a… |
| `tests/e2e/home/persisted-events-strip.spec.ts` | 170 | P2 | M1 Network-first violated | Tests 3 and 4 call page.goto('/') (lines 168 and 206) with no intercept armed and then assert the data-dependent TimeTogether card (lines 170 and 207); test 3 also uses … | Arm the read the witness depends on (COUPLE_SETTINGS_READ for time-together, or UPCOMING_EVENTS_READ plus an events witness as tests 1 and … |
| `tests/e2e/home/routing.spec.ts` | 47 | P2 | M1 Network-first violated | The file navigates with page.goto('/') and no intercept, then after dock navigation back to Home asserts the data-dependent TimeTogether card as proof that the Home view… | Arm interceptNetworkCall({ method: 'GET', url: COUPLE_SETTINGS_READ }) before page.goto('/') and await it, or assert a Home element that re… |
| `tests/e2e/navigation/dock.spec.ts` | 106 | P2 | M2 Repeated literal payload | The stubbed photos read writes out a complete photos row literal (id, user_id, storage_path, thumbnail_path, filename, mime_type, width, height, file_size, caption, crea… | Build the row with createPhotoInsert({ id: 'dock-photo-1', user_id: 'test-user', storage_path: 'photos/dock.jpg', file_size: 100000, captio… |
| `tests/e2e/navigation/routing.spec.ts` | 60 | P2 | M1 Network-first violated | Three tests navigate (page.goto('/nonexistent-page') and page.goto('/scripture')) with no intercept and assert the data-dependent TimeTogether card as their 'Home render… | Use nav-home aria-current='page' (already asserted at lines 70 and 86) as the routing proof, or arm COUPLE_SETTINGS_READ before each goto a… |
| `tests/e2e/offline/love-notes-offline-send.spec.ts` | 117 | P2 | M3 Multi-concern test | The test has three numbered THEN phases, each about a different subject: (1) the offline UI shows three 'Waiting to send' bubbles in order and the IndexedDB note-queue h… | Split it into 'notes sent offline show as Waiting to send, in order, and are queued', 'queued notes survive a reload with no server answer'… |
| `tests/e2e/partner/partner-connect.spec.ts` | 113 | P1 | H2 Wall-clock fixture | Wall-clock fixture governing a scheduling boundary: `lastWelcomeView` is stamped from the live clock both in the second context's storage state (line 113, Node `Date.now… | Pin both contexts' clocks (`page.clock.install` / `context.clock.install`) to one anchor and stamp `lastWelcomeView` with it, e.g. `dismiss… |
| `tests/e2e/partner/partner-connect.spec.ts` | 187 | P2 | M3 Multi-concern test | One test covers: partner search outcomes (taken, partial address, exact address), sending a request and the pending-requests read, B accepting and the link landing on th… | Keep the search/request/accept flow in this test. Move live note and poke delivery to a second test that starts from a linked throwaway pai… |
| `tests/e2e/partner/partner-connect.spec.ts` | 206 | P2 | M1 Network-first violated | signInToPartnerTab signs in and dock-navigates to Partner with no intercept on the partner lookup, then the test asserts the 'Connect with Your Partner' heading as its u… | Arm interceptNetworkCall({ method: 'GET', url: '**/rest/v1/users?select=partner_id*' }) (and the pending-requests RPC) before navigateTo(pa… |
| `tests/e2e/partner/partner-kit.spec.ts` | 61 | P2 | M2 Repeated literal payload | interactionRows() builds interaction records by hand ({ id: randomUUID(), from_user_id, to_user_id, type, viewed: false, created_at }), although the repo already has cre… | Map each row through createInteractionRecord({ from_user_id, to_user_id, type, created_at: at(hoursAgo) }) so the stub keeps up with the re… |
| `tests/e2e/settings/events-crud.spec.ts` | 192 | P1 | H2 Wall-clock fixture | Wall-clock fixture governing a scheduling boundary: event dates are derived from `new Date()` (lines 184, 192, 214, 271, 334, 451) with no `page.clock`, and the Home ass… | Pin the page clock with `clockAnchor()` + `page.clock.install({ time: anchor })` before navigating, build every date from that anchor, and … |
| `tests/unit/api/moodSyncService.test.ts` | 102 | P2 | M3 Multi-concern test | One test asserts against four subjects that can break independently: the sync result counts (107), the server rows and their normalized values (108-109), the local markA… | Split into focused tests, as swMoodSync.test.ts already does for the same scenario ('reports one success and one failure', 'sends only the … |
| `tests/unit/api/moodSyncSubscription.reopen.test.ts` | 116 | P3 | L6 Magic value | 2000 is the second reopen backoff delay (baseDelay * 2^1), but it appears as a bare literal with no name or comment. The same describe already defines MOOD_RETRY and MOO… | Use fireReopen(MOOD_REOPEN_DELAYS_MS[1]) so the value names the second retry delay and follows RETRY_CONFIG if it changes. |
| `tests/unit/api/partnerService.check.test.tsx` | 115 | P3 | L1 Fragile selector | The rendered error is located by its presentation text, but a test-id locator for the same element is available: this file targets it as getByTestId('partner-connection-… | Locate the element by test id and assert its copy: `expect(screen.getByTestId('partner-connection-error')).toHaveTextContent(friendly)`. |
| `tests/unit/api/partnerService.check.test.tsx` | 124 | P3 | L1 Fragile selector | The non-CHECK fallback error is located by its interpolated copy, but a test-id locator for the same element is available ('partner-connection-error', lines 166 and 212). | `await vi.waitFor(() => expect(screen.getByTestId('partner-connection-error')).toHaveTextContent(`Failed to ${verb} partner request`))`. |
| `tests/unit/api/partnerService.check.test.tsx` | 133 | P3 | L1 Fragile selector | The Error-instance message is located by its text, but a test-id locator for the same element is available ('partner-connection-error', lines 166 and 212). | `await vi.waitFor(() => expect(screen.getByTestId('partner-connection-error')).toHaveTextContent('original error'))`. |
| `tests/unit/api/realtimeLeaveContract.test.ts` | 297 | P1 | H1 Hard wait | In 'never consults the server answer to a leave' (line 268), a bare real-timer macrotask (`setTimeout(resolve, 0)`) orders the steps: it is the only thing between delive… | Replace the timer with an observable condition. Either spy on the reply path the frame would reach (for example the channel's `_trigger`/pu… |
| `tests/unit/api/supabaseClientAuthFlow.test.ts` | 406 | P2 | M2 Repeated literal payload | The identical signInWithOAuth request { provider: 'google', options: { redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}`, skipBrowserRedirect: true } } … | Extract a helper such as startGoogleFlowInThisBrowser(client) that issues this request and returns the stored verifier key, and call it fro… |
| `tests/unit/App.eventsSession.test.tsx` | 326 | P2 | M3 Multi-concern test | The it.each case asserts against store auth state (343-349), the rendered shell (350-353), the eventsService.getEvents call count (340, 354), the syncPendingMoods bootst… | Keep 'discards a stale lookup' to the store and shell assertions, and move 'the listener-owned event load still settles' (357-360) and 'boo… |
| `tests/unit/App.eventsSession.test.tsx` | 636 | P3 | L6 Magic value | The expected load count of 4 (initial, reauthentication, then whatever the offline and online transitions each trigger) has domain meaning but no explanation. A reader c… | Name the arithmetic, e.g. `const LOADS_BEFORE_RECONNECT = 2; // initial + reauthentication` and comment which of the two connectivity trans… |
| `tests/unit/components/AdminPanel.accountData.test.tsx` | 212 | P2 | M3 Multi-concern test | Beyond the three layers the name lists (disk 217, store 218, list 219-220), the test also asserts that the current daily message falls back to the bundled row (221). Tha… | Move the currentMessage fallback assertion into its own test, e.g. 'deleting the current daily message falls back to a bundled one', reusin… |
| `tests/unit/components/AdminPanel.accountData.test.tsx` | 250 | P3 | L6 Magic value | The expected row repeats 1000 and 'srv-account-a' as literals, although the file assigns them to the named aId and aServerId in beforeEach (94-96). If the seed changes, … | Assert with the names: `{ id: aId, text: 'Account A message', serverId: aServerId, userId: A, category: 'custom' }`. |
| `tests/unit/helpers/rls-security.test.ts` | 41 | P2 | M3 Multi-concern test | One test asserts the createUser arguments including the generated email (46-50), the getUserById lookup (51), the createClient construction (52-55), the sign-in argument… | Split into 'creates and signs in the outsider with the expected credentials', 'returns the client and user id', and 'defers account deletio… |
| `tests/unit/scripts/provision-claude-bot.test.ts` | 183 | P2 | M3 Multi-concern test | The name lists five behaviors (find user, set password, sign in, sign out globally, print no secret), and the body asserts against three subjects: the exit status (190),… | Split the happy path into 'sends the four GoTrue requests in order with the right auth', and 'prints progress without the password or acces… |
| `tests/unit/services/dbSchema.v15MessageData.test.ts` | 100 | P2 | M2 Repeated literal payload | The legacy custom-message row shape { text, category: 'custom', isCustom: true, userId, serverId, active, createdAt } is built inline seven times (100-105 and 196-204). … | Add a legacyCustomMessage(text, { userId, serverId, active, category, isFavorite, tags }) factory to dbSchemaFixtures.ts and build these ro… |
| `tests/unit/services/eventsService.test.ts` | 185 | P3 | L6 Magic value | 103 rows (seeded at 185 and asserted at 199-200) is chosen so the window spans three pages past PAGE_SIZE = 50 with a tie on each page edge, but the literal is not named… | Express it from the page size, e.g. `const ROWS = 2 * PAGE_SIZE + 3; // three pages, the last partial`, and use ROWS in the seed and both a… |
| `tests/unit/services/eventsService.writes.test.ts` | 105 | P2 | M2 Repeated literal payload | The file defines an eventInput() factory (46-48), but this test builds the same EventCreateInput inline: { userId: USER_ID, label: 'Something', eventDate: '2026-10-01' }… | Use eventsService.createEvent(eventInput({ label: 'Something' })) here, and eventInput({ label: 'Flight home', eventDate: '2026-09-12', des… |
| `tests/unit/services/eventsService.writes.test.ts` | 180 | P2 | M2 Repeated literal payload | The transport-failure fixture Object.assign(new TypeError('fetch failed'), { code: 'ECONNRESET' }) is built inline four times (180, 314, 376, 398). Each copy is followed… | Add a networkFailure() factory to fakeEventsBackend.ts next to permissionDenied(), returning the TypeError with code 'ECONNRESET', and use … |
| `tests/unit/services/moodNormalization.test.ts` | 147 | P2 | M3 Multi-concern test | The test asserts the repaired row returned by saveForDate (151), that account B's row is untouched (152), the display read (153), the store-wide row count (154) and the … | Keep the repair assertions (151, 153, 155) here and move the 'another account's row is untouched' check (152, 154) into its own test. |
| `tests/unit/services/swMoodSync.test.ts` | 185 | P2 | M2 Repeated literal payload | The stored service-worker auth token shape { id: 'current', userId, accessToken: 'test-access-token', refreshToken: 'test-refresh-token', expiresAt } is built inline fou… | Add a factory beside pendingMood, e.g. authToken({ expiresAt }) => ({ id: 'current', userId: USER_ID, accessToken: 'test-access-token', ref… |
| `tests/unit/stores/accountDataSlices.anniversaries.test.ts` | 124 | P2 | M2 Repeated literal payload | The same anniversary input literal { date: '2024-02-14', label: 'First date' } is built inline 7 times (lines 124, 128, 138, 140, 149, 164, 177), although the file alrea… | Add a named input beside the existing factories, e.g. const FIRST_DATE_INPUT = { date: ANNIVERSARY_DATE, label: 'First date' }, and pass it… |
| `tests/unit/stores/birthdaysWedding.test.ts` | 270 | P2 | M2 Repeated literal payload | The partner-lookup answer { status: 'linked', partnerId: P } is built inline 3 times (lines 270, 286, 300). The sibling coupleSettings.test.ts already names this exact p… | Declare const LINKED_LOOKUP = { status: 'linked', partnerId: P } as const (as coupleSettings.test.ts does) and use it at all three call sit… |
| `tests/unit/stores/coupleSettings.test.ts` | 368 | P3 | L6 Magic value | maxHistoryDays: 30 is hard-coded inside atIndex() with no name. The 'without a start ... the configured cap applies' cases (lines 419-422) depend on it through atIndex(2… | Name the cap beside atIndex, e.g. const CONFIGURED_CAP_DAYS = 30, and write atIndex(CONFIGURED_CAP_DAYS - 1) / atIndex(CONFIGURED_CAP_DAYS)… |
| `tests/unit/stores/eventsSlice.localCopy.test.ts` | 376 | P2 | M2 Repeated literal payload | The addEvent input { label: 'a', eventDate: '2026-10-01', icon: 'calendar' } is built inline 3 times (lines 376, 396, 496), and a fourth variant at 414, next to the file… | Add an input builder beside event(), e.g. eventInput(label = 'a', eventDate = '2026-10-01'), and use it for every addEvent call. |
| `tests/unit/stores/eventsSlice.test.ts` | 189 | P2 | M3 Multi-concern test | One test checks three separate rules: no load without pagination metadata, no second load while one is in flight, and no automatic crawl once hasMore is false. It assert… | Split it into three tests: 'does nothing without pagination metadata', 'refuses a second activation while a page is in flight', and 'stops … |
| `tests/unit/stores/eventsSlice.test.ts` | 675 | P2 | M2 Repeated literal payload | The addEvent input { label: 'x', eventDate: '2026-10-31' } is built inline 5 times (lines 675, 762, 789, 804-807, 818) alongside the file's event() factory. | Name it once, e.g. const ANY_EVENT_INPUT = { label: 'x', eventDate: '2026-10-31' }, or add an eventInput(overrides) builder next to event(). |
| `tests/unit/stores/eventsSlice.test.ts` | 758 | P3 | L6 Magic value | The Postgres SQLSTATE '42501' (insufficient_privilege) is passed with no name or comment, and the expected outcome (code: 'transport') depends on what it means. notesSli… | Declare const INSUFFICIENT_PRIVILEGE = '42501'; // RLS refusal, mapped to 'transport' for events, and use it here. |
| `tests/unit/stores/interactionsSubscription.test.ts` | 74 | P1 | H1 Hard wait | flushMacrotask() is a bare setTimeout(resolve, 0) timer used to order steps: three tests (lines 429, 476, 541) await it after reportStatus('SUBSCRIBED') and then assert … | Wait on the condition, not on the event loop: have the re-join handler expose or record its completion (for example, push the whole handler… |
| `tests/unit/stores/interactionsSubscription.test.ts` | 89 | P2 | M2 Repeated literal payload | interaction() hand-builds a SupabaseInteractionRecord, a shape the repo already has a factory for: createInteractionRecord in tests/support/factories/interaction-record-… | Build it on the shared factory: const interaction = (id, overrides = {}) => createInteractionRecord({ id, from_user_id: OTHER_USER_ID, to_u… |
| `tests/unit/stores/interactionsSubscription.test.ts` | 146 | P2 | M3 Multi-concern test | One test checks three rules: the subscription is opened for the signed-in user (subscription.userId), every status is forwarded to the caller (onStatusChange calls), and… | Split it into 'subscribes for the signed-in user', 'forwards every service status to the caller', and 'keeps isSubscribed aligned through C… |
| `tests/unit/stores/interactionsSubscription.test.ts` | 232 | P2 | M3 Multi-concern test | One test bundles three rules: records and statuses are ignored during teardown, they are ignored after teardown, and a repeated cleanup is idempotent. It asserts on stor… | Split it into 'ignores records and statuses reported during teardown', 'ignores records and statuses after teardown', and 'a second unsubsc… |
| `tests/unit/stores/loaderIdentityGuards.customMessages.test.ts` | 305 | P2 | M2 Repeated literal payload | The createCustomMessage input { text: 'A-PRIVATE-CUSTOM-MESSAGE', category: 'custom' } is built inline 4 times (lines 305-308, 333, 356, 546), while the file already has… | Add const A_CUSTOM_INPUT = { text: 'A-PRIVATE-CUSTOM-MESSAGE', category: 'custom' } as const next to aRemote() and pass it to every createC… |
| `tests/unit/stores/loaderIdentityGuards.events.test.ts` | 502 | P2 | M2 Repeated literal payload | C's event stub is built inline 4 times as { id: ..., label: 'C-OWN-EVENT-LABEL' } (lines 502, 510, 535, 543), although the file defines cEventStub() for that shape. cEve… | Give cEventStub an id parameter, e.g. cEventStub(id = 'c-event'), and use cEventStub('a-event') / cEventStub('shared-id') in the seed and i… |
| `tests/unit/stores/loaderIdentityGuards.moods.test.ts` | 199 | P2 | M2 Repeated literal payload | A full MoodEntry (id, userId, mood, moods, note, date, timestamp, synced) is built inline, although the repo already has a MoodEntry factory: makeMoodEntry in tests/unit… | Use makeMoodEntry({ userId: A, mood: 'sad', moods: ['sad'], note: 'A-OWN-MOOD-NOTE', date: '2026-08-03', synced: true }), or move makeMoodE… |
| `tests/unit/stores/loaderIdentityGuards.partner.test.ts` | 243 | P2 | M2 Repeated literal payload | The linked-partner envelope { status: 'linked', partner: PARTNER_A } is built inline 4 times (lines 243, 259, 278, 513) and again inside the assertion at 519-522. | Add a helper next to PARTNER_A/PARTNER_C, e.g. const linked = (partner) => ({ status: 'linked' as const, partner }) as partnerSlice.localCo… |
| `tests/unit/stores/loaderIdentityGuards.photos.test.ts` | 188 | P2 | M2 Repeated literal payload | aPhoto() and cPhoto() hand-build complete photos rows, although the repo has a factory for that shape: createPhotoInsert in tests/support/factories/photos.ts. With id an… | Build both rows on createPhotoInsert({ user_id: A, storage_path: `${A}/a-photo-1.jpeg`, file_size: 1, id: 'a-photo-1', created_at: '2026-09… |
| `tests/unit/stores/moodSlice.partnerMoodsCopy.test.ts` | 110 | P3 | L6 Magic value | fetchPartnerMoods(30) is called 15 times with an unexplained 30. The reader cannot tell whether it is a day window, a row limit or arbitrary, or whether any case depends… | Name it once, e.g. const PARTNER_MOOD_DAYS = 30 (or whatever the parameter means in moodSlice), and pass the constant. |
| `tests/unit/stores/notesSlice.localCopyWrites.test.ts` | 164 | P1 | H4 Unreset shared state | The test 'a confirmed image send saves the storage path, never the blob or preview' calls Object.assign(URL, { createObjectURL, revokeObjectURL }). That writes two vi.fn… | Spy instead of mutating: const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview'); const revokeObjectURL = … |
| `tests/unit/stores/notesSlice.offlineQueue.test.ts` | 414 | P2 | M3 Multi-concern test | Two rules in one test: with no partner loaded, a linked lookup supplies the recipient, and an unlinked lookup is refused. It asserts on server rows, the store's notesErr… | Split it into 'with no partner loaded, the recipient comes from a linked lookup' and 'with no partner loaded, an unlinked lookup refuses th… |
| `tests/unit/stores/notesSlice.queueMultiTab.test.ts` | 132 | P2 | M3 Multi-concern test | The test runs two scenarios in sequence. First, concurrent drains insert each note once. Second, after the comment at line 151, a tab that loses the lock shows its note … | Move the second half (lines 151-175) into its own test, e.g. 'a tab that loses the lock while online shows its note waiting, and the lock h… |
| `tests/unit/stores/notesSlice.queueMultiTab.test.ts` | 215 | P2 | M3 Multi-concern test | Beyond its title (another tab's rejection shows as failed in this tab, with no banner), the test also checks that a later drain does not resend and that Retry resends un… | End this test after the failed-state and no-banner assertions, and move the Retry-resend part (lines 252-259) into its own test, e.g. 'Retr… |
| `tests/unit/stores/notesSlice.queueRateLimit.test.ts` | 196 | P2 | M3 Multi-concern test | Two rules in one test: an online send is counted toward the limit, and a send at the limit is refused. It asserts on sentMessageTimestamps, the rejection, the shown cont… | Split it into 'online, a sent text note is counted' and 'online at the limit, a text note is refused and nothing is queued'. |
| `tests/unit/stores/notesSlice.queueRetry.test.ts` | 142 | P2 | M3 Multi-concern test | Two rules in one test: the backoff schedule (5, 10, 20, 40, then 60 s) and the reset to 5 s after a completed pass. It asserts on server upserts, the fake-timer count an… | Split the reset (lines 164-167) into its own test, 'after a completed pass, the next transient failure retries after 5 s again'. |
| `tests/unit/stores/notesSlice.queueRetry.test.ts` | 195 | P3 | L6 Magic value | advanceTimersByTimeAsync(120_000) is used 4 times (lines 195, 206, 217, 229) as 'long enough that any retry would have fired', with no name. Its meaning depends on the 6… | Name it beside the helpers, e.g. const BEYOND_MAX_BACKOFF_MS = 2 * 60_000; // twice the 60 s cap, and use it at all four sites. |
| `tests/unit/stores/notesSlice.queueStaleSession.test.ts` | 110 | P2 | M3 Multi-concern test | Two rules in one test: B neither sees nor sends A's queued rows, and they are sent once A signs back in. It asserts on the store's contents, server upserts and rows, and… | Split it into 'account switch: B never sees or sends A's queued rows' and 'A's queued rows send when A signs back in'. |
| `tests/unit/stores/notesSlice.removal.test.ts` | 401 | P1 | H10 Shape-only assertion | 'refills the window when a removal empties it and older history remains' checks only that the refilled list is non-empty (length > 0) and does not contain 'note-2'. It n… | Pin the refilled window to the rows the fake returns, e.g. expect(store.getState().notes.map((n) => n.id)).toEqual(['note-0', 'note-1']), a… |
| `tests/unit/stores/notesSlice.sessionGuard.test.ts` | 235 | P2 | M2 Repeated literal payload | The picture attachment new File(['x'], 'a.jpg', { type: 'image/jpeg' }) is built inline 3 times (lines 235, 256, 275), and the matching Blob 4 more times (241, 250, 269,… | Add a pictureFile() helper (notesSlice.idempotency.test.ts already has imageFile() for the same purpose) and a pictureBlob() helper, and us… |
| `tests/unit/stores/partnerSlice.localCopy.test.ts` | 125 | P2 | M2 Repeated literal payload | The failed-read envelope { status: 'error', reason: 'network' } is built inline 3 times (lines 125, 135, 312), next to a linked() helper that already names the success e… | Add const READ_FAILED = { status: 'error' as const, reason: 'network' } beside linked() and use it at all three sites. |
| `tests/unit/stores/persistedAnniversaries.test.ts` | 58 | P3 | L6 Magic value | toBe(7) asserts the sentinel currentIndex from PERSISTED_MESSAGE_HISTORY as a bare literal. Its meaning (the seeded blob survived, not the slice default) is stated only … | Import PERSISTED_MESSAGE_HISTORY and assert toBe(PERSISTED_MESSAGE_HISTORY.currentIndex), as persistedBlobContract.test.ts does with SENTIN… |
| `tests/unit/stores/persistedBlobContract.test.ts` | 151 | P2 | M2 Repeated literal payload | The probe hand-builds a full mood entry and a full couple event inline, although the repo already has factories for both shapes: makeMoodEntry (tests/unit/stores/moodSli… | Seed with makeMoodEntry({ userId: 'user-A' }) for moods and an in-memory event built from PERSISTED_EVENT (or a shared IN_MEMORY_EVENT, whi… |
| `tests/unit/stores/persistedEvents.test.ts` | 138 | P3 | L6 Magic value | The sentinel values from PERSISTED_MESSAGE_HISTORY are asserted as bare literals: currentIndex 7 and the shownMessages entry ('2026-07-26' -> 3), at lines 138-139 and 15… | Import PERSISTED_MESSAGE_HISTORY and assert against PERSISTED_MESSAGE_HISTORY.currentIndex and its shownMessages entry instead of 7, '2026-… |
| `tests/unit/stores/persistedMoods.test.ts` | 56 | P2 | M2 Repeated literal payload | A full in-memory MoodEntry is built inline, although the repo already has a factory for it: makeMoodEntry in tests/unit/stores/moodSliceFixture.ts. | Replace the literal with makeMoodEntry({ id: 2, userId: 'user-B', note: 'mine', date: '2026-07-26', timestamp: new Date('2026-07-26T07:00:0… |
| `tests/unit/stores/persistedSettingsThemeKeys.test.ts` | 86 | P3 | L6 Magic value | toBe(7) asserts the helper's sentinel currentIndex as a bare literal (also at line 111), with no name tying it to PERSISTED_MESSAGE_HISTORY. Line 132 is fine: that case … | Assert toBe(PERSISTED_MESSAGE_HISTORY.currentIndex) at lines 86 and 111. |
| `tests/unit/stores/photosSlice.localCopy.test.ts` | 71 | P2 | M2 Repeated literal payload | row() hand-builds a full SupabasePhoto row, although tests/support/factories/photos.ts already provides createPhotoInsert for the photos row shape (with id and created_a… | Keep row(n, owner)'s ordering logic but build the row through createPhotoInsert({ user_id: owner, storage_path: `${owner}/photo-${n}.jpg`, … |
| `tests/unit/stores/photosSlice.localCopy.test.ts` | 145 | P3 | L6 Magic value | The first-online-start case builds exactly 60 rows with no explanation. The number probably exists to exceed a page or batch size so that 'every photo' is meaningful, bu… | Name the count, or add a comment, e.g. const MORE_THAN_ONE_PAGE = 60; // the old gallery paged at 50, if that is the reason. |
| `tests/unit/stores/photosSlice.localCopy.test.ts` | 522 | P2 | M3 Multi-concern test | Three rules in one test: the photos kind is registered, the refresher loads the list when signed in, and it does nothing when signed out. It asserts on registerLocalCopy… | Split it into 'registers the photos kind', 'the refresher loads the list when signed in', and 'the refresher does nothing when signed out' … |
| `tests/unit/stores/settingsSlice.initializeApp.test.ts` | 333 | P2 | M3 Multi-concern test | Three behaviours in one test, as its title lists: the shared defaults are still seeded, the stale pool is withheld, and the re-read is handed off and published under C. … | Add a switchToCDuringEmptyDbInit() helper like switchToCDuringSeededInit() and split this into 'still seeds the shared defaults', 'withhold… |
| `tests/unit/stores/settingsSlice.initializeApp.test.ts` | 375 | P2 | M3 Multi-concern test | Under a title about the handoff, the test also checks that the stale pool is withheld, that no account's copy is read while signed out, and that the shared pool is publi… | Split it along the same lines as the seeded-branch tests: 'withholds the stale pool on sign-out mid-flight', 'hands off a re-read that read… |
| `tests/unit/stores/signOutClearsAccountState.test.ts` | 150 | P2 | M2 Repeated literal payload | moodEntry() hand-builds a full MoodEntry, although the repo already has a factory for that shape: makeMoodEntry in tests/unit/stores/moodSliceFixture.ts. | Define moodEntry as a thin wrapper: (userId, note) => makeMoodEntry({ userId, note, mood: 'sad', moods: ['sad'], date: '2026-08-03', timest… |
| `tests/unit/utils/messageRotation.test.ts` | 135 | P1 | H2 Wall-clock fixture | Case found: a time-bounded value derived from the live clock, not opaque data. Four getAvailableHistoryDays cases build the couple-start fixture from the live clock with… | Pin the clock for these four cases the way lines 113-132 do: vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 8, 22, 12)); then build th… |

### Quality Trends

| Review Date | Score  | Grade | Critical Issues | Trend |
| ----------- | ------ | ----- | --------------- | ----- |
| 2026-09-25  | 0/100  | F     | 5 (112 High, 422 Medium, 114 Low; 234 files) | baseline |
| 2026-10-01  | 0/100  | F     | 0 (11 High, 59 Medium, 18 Low; 277 files)    | ⬆️ Improved (findings 653 → 88) |

Both runs floor at 0 because the ledger sums findings over the whole suite. The finding counts and the verdict (Block, now Request Changes) are what moved. The 2026-09-25 run also used a "normalization" pass at aggregation, which removed 29 H1 and H2 findings. This run applies no normalization: every finding is counted as its worker reported it.

### Related Reviews

Per-file ledger for the files that drew a finding, using the same deduction arithmetic and severity cap as the suite score. The other 209 reviewed files drew no finding.

| File | Score | Grade | Critical | High | Medium | Low |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| `src/components/love-notes/__tests__/FailedNoteRemoval.test.tsx` | 79/100 | C | 0 | 1 | 0 | 0 |
| `src/hooks/__tests__/useRealtimeMessages.retriedJoin.test.ts` | 79/100 | C | 0 | 1 | 0 | 0 |
| `tests/e2e/account-data/cross-device.spec.ts` | 79/100 | C | 0 | 1 | 0 | 0 |
| `tests/e2e/home/events.spec.ts` | 79/100 | C | 0 | 1 | 1 | 0 |
| `tests/e2e/partner/partner-connect.spec.ts` | 79/100 | C | 0 | 1 | 2 | 0 |
| `tests/e2e/settings/events-crud.spec.ts` | 79/100 | C | 0 | 1 | 0 | 0 |
| `tests/unit/api/realtimeLeaveContract.test.ts` | 79/100 | C | 0 | 1 | 0 | 0 |
| `tests/unit/stores/interactionsSubscription.test.ts` | 79/100 | C | 0 | 1 | 3 | 0 |
| `tests/unit/stores/notesSlice.localCopyWrites.test.ts` | 79/100 | C | 0 | 1 | 0 | 0 |
| `tests/unit/stores/notesSlice.removal.test.ts` | 79/100 | C | 0 | 1 | 0 | 0 |
| `tests/unit/utils/messageRotation.test.ts` | 79/100 | C | 0 | 1 | 0 | 0 |
| `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx` | 89/100 | B | 0 | 0 | 1 | 0 |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 89/100 | B | 0 | 0 | 1 | 1 |
| `src/components/PartnerMoodView/__tests__/PartnerMoodView.kit.test.tsx` | 89/100 | B | 0 | 0 | 1 | 0 |
| `src/components/Settings/__tests__/EventsSettings.lifetime.test.tsx` | 89/100 | B | 0 | 0 | 1 | 0 |
| `src/components/Settings/__tests__/EventsSettings.pagination.test.tsx` | 89/100 | B | 0 | 0 | 2 | 0 |
| `tests/api/check-constraint-error-mapping.spec.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/api/couple-broadcast-authorization.spec.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/api/events-wire-contract.spec.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/e2e/account-data/account-data.spec.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/e2e/home/error-boundary.spec.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/e2e/home/persisted-events-strip.spec.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/e2e/home/routing.spec.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/e2e/navigation/dock.spec.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/e2e/navigation/routing.spec.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/e2e/offline/love-notes-offline-send.spec.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/e2e/partner/partner-kit.spec.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/api/moodSyncService.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/api/supabaseClientAuthFlow.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/App.eventsSession.test.tsx` | 89/100 | B | 0 | 0 | 1 | 1 |
| `tests/unit/components/AdminPanel.accountData.test.tsx` | 89/100 | B | 0 | 0 | 1 | 1 |
| `tests/unit/helpers/rls-security.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/scripts/provision-claude-bot.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/services/dbSchema.v15MessageData.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/services/eventsService.writes.test.ts` | 89/100 | B | 0 | 0 | 2 | 0 |
| `tests/unit/services/moodNormalization.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/services/swMoodSync.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/accountDataSlices.anniversaries.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/birthdaysWedding.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/eventsSlice.localCopy.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/eventsSlice.test.ts` | 89/100 | B | 0 | 0 | 2 | 1 |
| `tests/unit/stores/loaderIdentityGuards.customMessages.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/loaderIdentityGuards.events.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/loaderIdentityGuards.moods.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/loaderIdentityGuards.partner.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/loaderIdentityGuards.photos.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/notesSlice.offlineQueue.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/notesSlice.queueMultiTab.test.ts` | 89/100 | B | 0 | 0 | 2 | 0 |
| `tests/unit/stores/notesSlice.queueRateLimit.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/notesSlice.queueRetry.test.ts` | 89/100 | B | 0 | 0 | 1 | 1 |
| `tests/unit/stores/notesSlice.queueStaleSession.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/notesSlice.sessionGuard.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/partnerSlice.localCopy.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/persistedBlobContract.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/persistedMoods.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/photosSlice.localCopy.test.ts` | 89/100 | B | 0 | 0 | 2 | 1 |
| `tests/unit/stores/settingsSlice.initializeApp.test.ts` | 89/100 | B | 0 | 0 | 2 | 0 |
| `tests/unit/stores/signOutClearsAccountState.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/api/partnerService.check.test.tsx` | 97/100 | A | 0 | 0 | 0 | 3 |
| `src/components/Settings/__tests__/AnniversarySettings.a11y.test.tsx` | 99/100 | A | 0 | 0 | 0 | 1 |
| `src/hooks/__tests__/useRealtimeMessages.closes.test.ts` | 99/100 | A | 0 | 0 | 0 | 1 |
| `tests/unit/api/moodSyncSubscription.reopen.test.ts` | 99/100 | A | 0 | 0 | 0 | 1 |
| `tests/unit/services/eventsService.test.ts` | 99/100 | A | 0 | 0 | 0 | 1 |
| `tests/unit/stores/coupleSettings.test.ts` | 99/100 | A | 0 | 0 | 0 | 1 |
| `tests/unit/stores/moodSlice.partnerMoodsCopy.test.ts` | 99/100 | A | 0 | 0 | 0 | 1 |
| `tests/unit/stores/persistedAnniversaries.test.ts` | 99/100 | A | 0 | 0 | 0 | 1 |
| `tests/unit/stores/persistedEvents.test.ts` | 99/100 | A | 0 | 0 | 0 | 1 |
| `tests/unit/stores/persistedSettingsThemeKeys.test.ts` | 99/100 | A | 0 | 0 | 0 | 1 |

**Suite Average**: 97/100 (A), the mean of the per-file scores over all 277 reviewed files. It is informational; the suite ledger above is the authoritative score.

---

## Review Metadata

**Generated By**: BMad TEA Agent (Test Architect)
**Workflow**: testarch-test-review v5.0 (step-file architecture)
**Review ID**: test-review-system-20261001
**Timestamp**: 2026-10-01 19:28:10 UTC (run timestamp `2026-10-01T19-28-10-490Z`)
**Version**: 1.0

- Execution mode `subagent`: `tea_execution_mode: auto` with the capability probe on. Agent teams were not available, and subagents were. Each of the 4 dimensions ran as 4 shards of about 20,000 lines, so 16 workers in total. Each wrote `/tmp/tea-test-review-<dimension>-system-2026-10-01T19-28-10-490Z-s<n>.json`, merged into one file per dimension. The concurrent-agent limit started 7 of the 16 late. Every shard covered its whole file list.
- Workers applied the registry as written. Several flagged borderline cases themselves: zero-length timer yields as H1, wide-margin clock fixtures as H2, and the "fake fidelity" tests not scored as C5. The orchestrator kept every worker's decision unchanged, because severity and predicate are not the orchestrator's to re-decide at aggregation.
- Evidence collection with `playwright-cli` was skipped. A suite review has no single flow to trace, so no browser session was opened and no evidence artifacts were written.
- The previous completed `system` report was copied to `archive/test-review-system-2026-09-25.md` before this run replaced it.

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
- supabase/tests/database/31_find_partner_by_email.sql — format not scorable by the ledger
- supabase/tests/database/32_my_pending_partner_requests.sql — format not scorable by the ledger
- supabase/tests/database/33_interactions_realtime_publication.sql — format not scorable by the ledger

These are pgTAP SQL files, and the registry has no predicate for that format. The 5 specs in `tests/e2e-archive/` are also absent from Reviewed Files, for a reason outside the three legal ones: they are frozen documentation that no Playwright project runs and that AGENTS.md forbids repairing.

`--test-glob` brings any of these into the review set when it should be scored.
