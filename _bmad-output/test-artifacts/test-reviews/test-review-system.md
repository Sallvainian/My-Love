---
workflowType: 'testarch-test-review'
runScope: 'system'
runKey: 'system'
workflowStatus: 'completed'
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03-quality-evaluation', 'step-03f-aggregate-scores', 'step-04-generate-report']
lastStep: 'step-04-generate-report'
lastSaved: '2026-10-03'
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
**Review Date**: 2026-10-03
**Review Scope**: suite
**Reviewer**: Sallvain (TEA Agent)

---

Note: This review audits existing tests; it does not generate tests.
Coverage mapping and coverage gates are out of scope here. Use `trace` for coverage decisions.

## Executive Summary

**Overall Assessment**: Needs Improvement

**Recommendation**: Request Changes
**Verdict Rule**: Critical = 0 and High > 0 => Request Changes (4 High).

**Context Basis**: none

**Context Waivers Applied**: 0

**Execution Mode**: subagent

### How to read this score

The ledger sums findings over the whole suite. 60 findings across 277 files deduct 118 points, so the raw score floors at 0. Meanwhile 227 of the 277 files drew no finding at all, and the per-file average is 98/100 (see Related Reviews). The verdict comes from the 4 HIGH findings, not from the floor. The previous suite review (2026-10-01, 277 files) had 0 Critical, 11 High, 59 Medium and 18 Low. This run has 0 Critical, 4 High, 42 Medium and 14 Low.

### Key Strengths

✅ No CRITICAL row fired in any of the 277 files. There is no committed `.only`, no undocumented skip, no assertion that cannot fail, and no assertion against a self-configured mock. The one skip, `tests/api/pkce-code-exchange.spec.ts:130`, states its condition on the line.
✅ No hard wait (H1), live-clock fixture (H2), conditional assertion (H3) or unreset shared state (H4) remains. All 11 HIGH findings from the 2026-10-01 review are gone, including the five live-clock fixtures and the four zero-length timer yields.
✅ Isolation is clean across the suite. The isolation workers found no C5, H4 or M4 in any file, so Perfect Isolation earns its bonus for the first time.
✅ No file exceeds 1000 lines (largest: `tests/unit/stores/eventsSlice.test.ts`, 991). There is no unawaited promise (M6). Every test file with three or more tests groups them (M4).

### Key Weaknesses

❌ [H10] `tests/api/upload-love-note-image-limits.spec.ts:125` reads the `x-ratelimit-remaining` header, the value its own deviation comment says the case exists for, and asserts only `toBeDefined()`.
❌ [H10] `tests/e2e/home/events.spec.ts:139` pins the page clock and seeds the event 14 days out, then accepts any `/^\d+ days?$/` instead of the one predictable day count.
❌ [H10] `tests/unit/services/moodNormalization.test.ts:191` checks only that the empty-moods refusal is a `ValidationError`, never which one.
❌ [H10] `tests/unit/services/moodNormalization.test.ts:195` checks the no-owner refusal with a bare `rejects.toThrow()`, which any failure satisfies.
❌ [M1] `tests/e2e/settings/events-history-pagination.spec.ts:178` opens Home and asserts on event cards, including a negative count, with no read armed before the navigation.

### Advisory Observations

ℹ️ playwright-utils is installed and `tea_use_playwright_utils` is true. The convention baseline could not be measured at suite scope (corpus too small to measure: the only files outside the review set are the 5 frozen `tests/e2e-archive` specs, none sampled). M9 and L9 were therefore not scored. For information only: all 79 Playwright files import `merged-fixtures`, and 47 of the 277 reviewed files import `@seontechnologies/playwright-utils` directly.
ℹ️ Several negative assertions run after a fixed number of microtask turns, and they pass silently if the effect lands one turn later. Examples: `src/hooks/__tests__/usePartnerLinkListener.test.ts:84` and `tests/unit/services/photoImageCache.test.ts:600-601,648` after one `await Promise.resolve()`; `tests/unit/api/realtimeLeaveContract.test.ts:397-400` after three; and the `settle()` helper in `tests/unit/hooks/usePhotoImage.test.ts:107-109`. A positive control or `vi.waitFor` on an observable state closes this. The registry has no row for it.
ℹ️ More value-blind assertions that sit outside H10's predicate: refusals checked only by class (`tests/unit/services/profileService.test.ts:124`, `tests/unit/stores/coupleSettings.test.ts:262`, `tests/unit/stores/birthdaysWedding.test.ts:330`); `lastSyncAt` checked with `toBeInstanceOf(Date)` under a pinned clock (`tests/unit/stores/moodSlice.sync.test.ts:91,353`); and a key matched by `/^temp-/` (`tests/unit/stores/notesSlice.idempotency.test.ts:365`). Also: `tests/unit/utils/messageRotation.test.ts:93-97` reads the live clock and accepts any day with `toContain`. `tests/unit/stores/signOutClearsAccountState.test.ts:57` computes its expected `isOnline` with the same expression the code under test uses, so the two can never disagree.
ℹ️ `tests/unit/services/localCopy.test.ts:153-160`, "refreshLocalCopy contains a failure", registers a plain async refresher and asserts only `resolves.toBeUndefined()`. It would pass even if the refresher were never called.
ℹ️ `src/components/love-notes/__tests__/MessageInput.test.tsx:53` replaces the global `URL` constructor for the file's lifetime and never restores it. Four PhotoUpload and photo-dialog suites assign `URL.createObjectURL` and `URL.revokeObjectURL` directly without restoring them. Under Vitest 5, `restoreMocks: true` in `vitest.config.ts` restores only `vi.spyOn` spies, so module-level `vi.fn()` implementations survive between tests unless a file resets them. No result depends on order today, which is why none of these was scored as H4.
ℹ️ `tests/e2e/partner/partner-connect.spec.ts:78` builds throwaway account tags from an unseeded `Math.random()`. A failing run cannot be replayed with the same identities. The registry has no row for unseeded randomness.
ℹ️ Helpers are copied rather than shared. `tests/e2e/settings/events-check-constraint.spec.ts:78-122` re-implements three helpers that `tests/support/helpers/events.ts` exports. `imageCached()` is duplicated in `love-notes-offline-copy.spec.ts` and `photos-offline.spec.ts`. The ~140-line mock block is copied into all 7 `loaderIdentityGuards.*` files. `welcome-splash.spec.ts:14,28` hard-codes `'lastWelcomeView'` while `WELCOME_SPLASH_KEY` is exported.
ℹ️ Some test names promise more than their bodies check. `tests/unit/stores/interactionsSubscription.test.ts:439` names an unlinked account it never exercises. `tests/unit/stores/accountDataSlices.test.ts:640` says "export holds only them" but never exports. The comment at `src/components/love-notes/__tests__/ImagePreview.test.tsx:83` says 500KB while the assertion expects about 512.0 KB.
ℹ️ The three M1 sites (`events-history-pagination.spec.ts:177`, `events-persistence.spec.ts:212,342`) also leave Home's events GET in flight when teardown deletes the pair's rows. Arming and awaiting the read fixes both.

### Summary

The suite improved again. None of the 11 HIGH findings from the 2026-10-01 review fires any more: the live-clock fixtures, the zero-length timer yields, the shape-only refill assertion and the unrestored global patch are gone. Isolation and determinism are now clean apart from assertion strength. The 4 HIGH findings that remain are all H10, assertions that constrain a value's shape or class but not its value. Two of them have an exact expected value one line away: the pinned clock in `events.spec.ts` and the handler unit test that already asserts the exact remaining count. The other two have the exact refusal message in the same service under test.

The 56 MEDIUM and LOW findings are maintainability work. 29 are payloads built inline where the repo already has a builder, chiefly `makeMoodEntry` and `createPhotoInsert`, bypassed across the component suites in `src/components`. 11 are tests that check two or more unrelated rules, plus 7 text locators where a test id exists and 7 unnamed domain values. Two Settings specs read Home's event cards without waiting for Home's read. The verdict is Request Changes because HIGH > 0. The score floors at 0 because the ledger sums over 277 files, not because most files are weak.

---

## Quality Criteria Assessment

| Criterion                            | Status          | Violations | Basis                                         | Notes |
| ------------------------------------ | --------------- | ---------- | --------------------------------------------- | ----- |
| BDD Format (Given-When-Then)         | ✅ PASS (n/a)   | 0          | Convention: bddNaming (0 of 0 sampled)        | Baseline unavailable at suite scope, so L5 cannot fire |
| Test IDs                             | ✅ PASS (n/a)   | 0          | Convention: testIds (0 of 0 sampled)          | Baseline unavailable; 125 of 277 files use `getByTestId`/`data-testid`. L1 (7) is reported under Recommendations |
| Priority Markers (P0/P1/P2/P3)       | ✅ PASS (n/a)   | 0          | Convention: priorityMarkers (0 of 0 sampled)  | Baseline unavailable; 84 of 277 files carry `[P#]` markers |
| Disabled or Focused Tests            | ✅ PASS         | 0          | Absolute                                      | One `test.skip` with a still-true reason on the line (`pkce-code-exchange.spec.ts:130`); no `.only` |
| Hard Waits (sleep, waitForTimeout)   | ✅ PASS         | 0          | Absolute                                      | No H1 in any file; timer-driven unit cases run on fake timers |
| Determinism (no conditionals)        | ✅ PASS         | 0          | Absolute + Applicability: time-bounded values | No H2, H3 or C6 |
| Isolation (cleanup, no shared state) | ✅ PASS         | 0          | Absolute                                      | No H4 or C5; latent leaks listed under Advisory Observations |
| Fixture Patterns                     | ⚠️ WARN         | 29         | Applicability: the file constructs domain payloads | M2 ×29 in 27 files; M5 did not fire |
| Data Factories                       | ⚠️ WARN         | 29         | Applicability: the file constructs domain payloads | The same 29 M2 findings as Fixture Patterns |
| Network-First Pattern                | ⚠️ WARN         | 2          | Applicability: the file navigates and then reads data-dependent content | M1 in `events-history-pagination.spec.ts` and `events-persistence.spec.ts` |
| Playwright Utils Adoption            | ✅ PASS (n/a)   | 0          | Convention: playwrightUtils (0 of 0 sampled)  | Baseline unavailable; one run-level line under Advisory Observations |
| Pact.js Utils Adoption               | ✅ PASS (n/a)   | 0          | Applicability: the reviewed file is a JS/TS Pact artifact | `@seontechnologies/pactjs-utils` is not installed and there are no contract tests |
| Explicit Assertions                  | ❌ FAIL         | 4          | Absolute                                      | H10 ×4 in 3 files; no C3, C4 or M6 |
| Test Length (≤1000 lines)            | ✅ PASS         | 991        | Absolute                                      | Largest file `tests/unit/stores/eventsSlice.test.ts` |
| Test Duration (≤1.5 min)             | ⚠️ WARN         | 2          | Absolute + Applicability                      | Not measured; of the rows behind it, H1 did not fire and M1 fired twice |
| Flakiness Patterns                   | ⚠️ WARN         | 2          | Absolute + Applicability                      | M1 ×2; no H1, H2, H3, H4 or M6 |

Criteria share registry rows, so the Violations column overlaps between rows. M3 (11) and L6 (7) map to no published criterion, and L1 (7) is not the Test IDs row (L3). All three appear under Recommendations and in the ledger. The 60 unique findings are counted once in the ledger below.

**Total Violations**: 0 Critical, 4 High, 42 Medium, 14 Low

**Convention Baseline**: unavailable: suite scope puts every live test file in the review set; the only test-named files outside it are the 5 frozen specs in tests/e2e-archive, three of them test.skip() stubs and none run by any Playwright project, so they were not sampled

---

## Quality Score Breakdown

```text
Starting Score:          100
Critical Violations:     -0 × 10 = -0
High Violations:         -4 × 5 = -20
Medium Violations:       -42 × 2 = -84
Low Violations:          -14 × 1 = -14

Bonus Points:
  Excellent BDD:         +0
  Comprehensive Fixtures: +0
  Data Factories:        +0
  Network-First:         +0
  Perfect Isolation:     +5
  All Test IDs:          +0
                         --------
Total Bonus:             +5

Raw Deduction Score:     0/100
Score Cap:               79/100 (HIGH)
Effective Score:         0/100
Grade:                   F
```

100 - 118 + 5 = -13, clamped to 0. A bonus requires its criterion to hold in every reviewed file:

- **Perfect Isolation**: holds. No C5, H4 or M4 fired anywhere.
- **Excellent BDD**: not verified, because naming went unscored without a baseline.
- **Comprehensive Fixtures** and **Data Factories**: fail on M2.
- **Network-First**: fails on M1.
- **All Test IDs**: fails on L1.

### Dimension scores (informational; the ledger above is authoritative)

| Dimension | Score | Grade | Findings |
| --- | ---: | --- | --- |
| Determinism | 60/100 | D | H10 ×4 |
| Isolation | 100/100 | A | none |
| Maintainability | 0/100 | F | M2 ×29, M3 ×11, L1 ×7, L6 ×7 |
| Performance | 90/100 | A | M1 ×2 |

Each dimension ran as 4 shards of about 20,000 lines each, 16 workers in total. Every shard read its whole file list, and each dimension covered all 277 files. A dimension's score was recomputed from its merged findings using the worker's own weights. No two workers reported the same row at the same location, so deduplication removed nothing: 60 raw findings, 60 scored.

---

## Critical Issues (Must Fix)

No critical issues detected. ✅

---

## Recommendations (Should Fix)

### 1. Shape-only assertions on values the test can predict (4 findings)

**Severity**: P1 (High)
**Location**: `tests/api/upload-love-note-image-limits.spec.ts:125`
**Row**: H10
**Criterion**: Explicit Assertions
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
Each of these assertions can fail on a wrong type or class, but passes on every wrong value of the right shape. Each one has an exact expected value available:

- `upload-love-note-image-limits.spec.ts:125`: the case takes a documented playwright-utils deviation precisely to read `x-ratelimit-remaining`, then asserts only that the header exists. `'abc'`, `'-1'` or a count above the limit would all pass. `supabase/functions/upload-love-note-image/handler.test.ts:582-586` asserts the exact remaining count.
- `tests/e2e/home/events.spec.ts:139`: the test pins the page clock with `pinClock()` and seeds `FUTURE_MEETUP` at `daysFromNow: 14`, so the countdown value is predictable. It asserts `/^\d+ days?$/`. `tests/e2e/settings/events-crud.spec.ts:189` pins the same kind of value as `'29 days'`.
- `tests/unit/services/moodNormalization.test.ts:191`: the empty-moods refusal is checked with `toSatisfy(isValidationError)`, which is `instanceof ValidationError`. A refusal about the note or the date would also pass.
- `tests/unit/services/moodNormalization.test.ts:195`: the no-owner refusal is checked with a bare `rejects.toThrow()`. `saveForDate` throws `Error('User not authenticated')` (`src/services/moodService.ts:136`), and an IndexedDB or validation error would pass just as well.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
expect(response.headers()['x-ratelimit-remaining']).toBeDefined();
await expect(futureCard.getByTestId('countdown-value')).toHaveText(/^\d+ days?$/);
await expect(moodService.saveForDate(A, date, [], undefined)).rejects.toSatisfy(isValidationError);
await expect(moodService.saveForDate('', date, ['happy'])).rejects.toThrow();
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended)
const remaining = response.headers()['x-ratelimit-remaining'];
expect(remaining).toMatch(/^\d+$/); // other cases in this worker may share the minute window
expect(Number(remaining)).toBeLessThan(RATE_LIMIT_MAX_UPLOADS);

await expect(futureCard.getByTestId('countdown-value')).toHaveText('13 days'); // N-1 at the pinned anchor

await expect(moodService.saveForDate(A, date, [], undefined)).rejects.toMatchObject({
  name: 'ValidationError',
  message: /* the empty-moods message */,
});
await expect(moodService.saveForDate('', date, ['happy'])).rejects.toThrow('User not authenticated');
```

**Benefits**:
Each test then fails when the behaviour is wrong, not only when the type is wrong. The expected day count in `events.spec.ts` should come from the same N-1 rule `events-crud.spec.ts:189` documents. Confirm it against the rendered card when you make the change.

**Priority**:
P1. A HIGH row: each test can stay green while the value it exists to check is wrong.

---

### 2. Home's event cards read without waiting for Home's read (2 findings, 3 sites)

**Severity**: P2 (Medium)
**Location**: `tests/e2e/settings/events-history-pagination.spec.ts:178`
**Row**: M1
**Criterion**: Network-First Pattern
**Knowledge Base**: [intercept-network-call.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/intercept-network-call.md)

**Issue Description**:
Mounting Home through `navigateTo(page, 'home')` fires `loadEvents()` (`src/App.tsx:507-511`), which renders the saved copy first and then the server page. Three sites assert on the resulting cards with no intercept armed before the click:

- `events-history-pagination.spec.ts:177-179`, including a `toHaveCount(0)`.
- `events-persistence.spec.ts:212-222`, DE.5-E2E-004.
- `events-persistence.spec.ts:342-344`, DE.5-E2E-006, including a `not.toContainText`.

The negative assertions can pass before Home's own read has answered. Both files already show the correct pattern elsewhere: `events-history-pagination.spec.ts:284-295` and `events-persistence.spec.ts:300-302`.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
await navigateTo(page, 'home');
await expect(page.getByTestId('event-countdown-paging-upcoming-survivor')).toBeVisible();
await expect(page.getByTestId('event-countdown-edited-history-again')).toHaveCount(0);
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended) — as lines 284-295 of the same file already do
const homeRead = interceptNetworkCall({ method: 'GET', url: UPCOMING_EVENTS_READ });
await navigateTo(page, 'home');
expect((await homeRead).status).toBe(200);
await recurseUntil(
  () => page.evaluate(() => window.__APP_STORE__!.getState().eventsIsLoading),
  (loading) => expect(loading).toBe(false)
);
await expect(page.getByTestId('event-countdown-paging-upcoming-survivor')).toBeVisible();
await expect(page.getByTestId('event-countdown-edited-history-again')).toHaveCount(0);
```

**Benefits**:
The negative assertions then measure Home after its read has settled, and teardown no longer races an in-flight GET.

**Priority**:
P2. Not a guaranteed false pass, but the absence checks are weaker than they look.

---

### 3. Payloads built inline where a builder already exists (29 findings in 27 files)

**Severity**: P2 (Medium)
**Location**: `src/components/MoodHistory/__tests__/MoodDetailModal.focus.test.tsx:29`
**Row**: M2
**Criterion**: Data Factories
**Knowledge Base**: [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)

**Issue Description**:
Most of these findings are concentrated in the component suites under `src/components` (23 of the 29):

- **MoodEntry** (6 files): built by hand while `makeMoodEntry` exists in `tests/unit/stores/moodSliceFixture.ts:38`. Files: `MoodDetailModal.focus`, `MoodHistoryCalendar.storeReload`, `moodArrayGuards:330`, `MoodTracker.draftPreservation`, `MoodCard.moodArray` and `PartnerMoodView.kit`.
- **Photos row** (6 files): built by hand and cast `as unknown as PhotoWithUrls` while `createPhotoInsert` exists in `tests/support/factories/photos.ts:15`. Files: `PhotoGallery.kit`, `PhotoGallery.pagination`, `PhotoGridItem.recovery`, `PhotoImageStates`, `PhotoViewer.focus` and `photoDialogsA11y:70`.
- **CHECK-violation envelope**: built locally in `tests/unit/api/errorHandlers.test.ts:87` and `partnerService.check.test.tsx:69` while `checkViolation()` exists in `tests/support/check-constraint-envelopes.ts`.
- **Builders the file or kit already has, bypassed**: `writeFailure` (`EventsSettings.errorIsolation:156`), `createAuthBootstrapSession` (`supabaseClientAuthFlow:521`), `persistedBlob` (`persistedSettingsThemeKeys:130`), `eventInput` (`eventsSlice:183`) and `anniversaryInput` (`accountDataSlices.anniversaries:196`).
- **Same shape constructed three or more times**: the remaining 10, for example `{ status: 'failure', error }` 8 times in `EventsSettings.test.tsx` and `{ url, expiresAt }` 5 times in `LoveNoteMessage.test.tsx`.

The Appendix lists every location.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
const photo = {
  id: 'photo-1', user_id: 'me', storage_path: 'me/photo-1.jpg', caption: 'cap-0',
  created_at: '…', signedUrl: '…', isOwn: true,
} as unknown as PhotoWithUrls;
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended) — as tests/unit/stores/photosSlice.localCopy.test.ts:72-86 does
const photo: PhotoWithUrls = {
  ...createPhotoInsert({ id: 'photo-1', user_id: 'me', storage_path: 'me/photo-1.jpg', caption: 'cap-0', created_at: '…' }),
  signedUrl: '…',
  isOwn: true,
};
```

**Benefits**:
A schema change to `MoodEntry` or the photos row is then made in one factory instead of a dozen suites. Dropping the `as unknown as` casts lets the type checker see these rows again.

**Priority**:
P2. Maintainability drift, no false-pass risk.

---

### 4. Tests that check several unrelated rules (11 findings in 10 files)

**Severity**: P2 (Medium)
**Location**: `tests/e2e/partner/partner-connect.spec.ts:334`
**Row**: M3
**Criterion**: Multi-concern test (no published criterion row)
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
`partner-connect.spec.ts:334` covers the whole partner journey in one test: it sends, accepts, and checks that both sides see the link. The other 10 are unit tests that run two scenarios one after the other, so a failure in the first hides the second. In several the second rule is not in the name:

- `birthdaysWedding.test.ts:326`
- `notesSlice.idempotency.test.ts:574`
- `accountDataSlices.anniversaries.test.ts:192,303`
- `accountDataSlices.test.ts:431`
- `notesSlice.queueMultiTab.test.ts:183`
- `notesSlice.offlineQueue.test.ts:180`
- `interactionsSubscription.test.ts:221`
- `persistedSettingsThemeKeys.test.ts:108`
- `storageSchema.test.ts:405`

`coupleSettings.test.ts:251,258` already splits the same pair of rules that `birthdaysWedding.test.ts:326` combines.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation) — tests/unit/stores/birthdaysWedding.test.ts:326
lookupPartnerId.mockResolvedValueOnce({ status: 'unlinked' });
await expect(state().setWeddingDate('2027-06-19')).rejects.toThrow(/Link a partner/);
lookupPartnerId.mockResolvedValueOnce({ status: 'error', reason: 'network' });
await expect(state().setWeddingDate('2027-06-19')).rejects.toBeInstanceOf(AccountDataError);
expect(saveWeddingDate).not.toHaveBeenCalled();
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended) — one rule per test, as coupleSettings.test.ts does
it('an edit with no partner is refused and sends nothing', async () => { /* unlinked */ });
it('an edit whose partner lookup fails is refused, not saved as unlinked', async () => { /* error */ });
```

**Benefits**:
A failure then names the broken rule, and the second scenario still runs when the first breaks.

**Priority**:
P2.

---

### 5. Elements located by copy where a test id or role exists (7 findings)

**Severity**: P3 (Low)
**Location**: `tests/e2e/offline/love-notes-offline-copy.spec.ts:189`
**Row**: L1
**Criterion**: Fragile selector
**Knowledge Base**: [selector-resilience.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/selector-resilience.md)

**Issue Description**:
Three E2E absence checks find an error or empty state by its copy:

- `love-notes-offline-copy:189`
- `photos-offline:280`
- `interactions-offline-copy:108`

If the copy is reworded, `toHaveCount(0)` passes even when the state renders. Each element carries a `data-testid`. Four unit suites do the same for present elements:

- `moodArrayGuards:591`
- `MessageInput:502`
- `PhotoGallery.pagination:145`
- `EventCountdown:138`

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
await expect(noteBubble(page, imageContent).getByText('Failed to load image')).toHaveCount(0);
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended)
await expect(noteBubble(page, imageContent).getByTestId('love-note-image-error')).toHaveCount(0);
```

**Benefits**:
The absence check stays meaningful after a copy edit.

**Priority**:
P3. The three absence checks matter most, because a rename turns them silently vacuous.

---

### 6. Unnamed values with domain meaning (7 findings in 6 files)

**Severity**: P3 (Low)
**Location**: `src/hooks/__tests__/useRealtimeMessages.retriedJoin.test.ts:499`
**Row**: L6
**Criterion**: Magic value (no published criterion row)
**Knowledge Base**: [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)

**Issue Description**:
Each of these is a bare literal with no name or comment:

- The retry backoff schedule (`1000`, `2000`, `30000`) in `retriedJoin.test.ts`. `useRealtimeMessages.closes.test.ts:81-94` names the same values `BASE_BACKOFF_MS` and `BACKOFF_CAP_MS`.
- The page size `2`, passed 21 times in `notesSlice.localCopyWrites.test.ts:305`.
- SQLSTATE `'23514'` in `notesSlice.offlineQueue.test.ts:403`.
- The echoed byte counts `'1048576'` and `'65536'` in `handler.test.ts:419,438`.
- A 1px layout tolerance in `birthdays-wedding.spec.ts:475`.
- A second account's UUID in `moodService.test.ts:150`.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
await vi.advanceTimersByTimeAsync(30000);
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended) — as useRealtimeMessages.closes.test.ts:81-84 does
const BASE_BACKOFF_MS = 1000;
/** The longest retry delay: any scheduled rejoin has fired once this has passed. */
const BACKOFF_CAP_MS = 30_000;
await vi.advanceTimersByTimeAsync(BACKOFF_CAP_MS);
```

**Benefits**:
The reader can tell a requirement from an arbitrary number.

**Priority**:
P3.

---

## Best Practices Found

### 1. Await the read, then wait for the store, before asserting on the UI

**Location**: `tests/e2e/settings/events-history-pagination.spec.ts:284`
**Pattern**: Network-first with a store settle check
**Knowledge Base**: [intercept-network-call.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/intercept-network-call.md)

**Why This Is Good**:
The intercept is armed before navigation and its status is asserted. The test then polls the store until loading ends with the expected count, and only after that reads the cards. This follows the three-layer rule in AGENTS.md, and it is the fix for Recommendation 2.

**Code Example**:

```typescript
// ✅ Excellent pattern demonstrated in this test
const homeRead = interceptNetworkCall({ method: 'GET', url: UPCOMING_EVENTS_READ });
await navigateTo(page, 'home');
expect((await homeRead).status).toBe(200);
await recurseUntil(
  () => page.evaluate(() => ({
    loading: window.__APP_STORE__!.getState().eventsIsLoading,
    count: window.__APP_STORE__!.getState().events.length,
  })),
  (v) => {
    expect(v).toEqual({ loading: false, count: 2 * PAGE_SIZE });
  }
);
```

**Use as Reference**:
Every spec that reads Home's event cards after `navigateTo(page, 'home')`.

### 2. One pinned clock for Node and the browser

**Location**: `tests/e2e/home/events.spec.ts:100`
**Pattern**: Pinned page clock with seeds derived from it
**Knowledge Base**: [timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md)

**Why This Is Good**:
`pinClock()` installs the page clock and returns the anchor. Every seeded date is then built from that anchor, so the seeded rows and the browser agree on today however long the run takes. This is what removed the five H2 findings of the last review. It also makes the exact countdown in Recommendation 1 predictable.

**Code Example**:

```typescript
// ✅ Excellent pattern demonstrated in this test
async function pinClock(page: Page, anchor: Date = clockAnchor()): Promise<Date> {
  await page.clock.install({ time: anchor });
  await dismissWelcomeSplash(page);
  return anchor;
}
```

**Use as Reference**:
Any E2E spec whose expected UI depends on today's date.

### 3. Refusals pinned to their exact message

**Location**: `tests/unit/services/moodService.test.ts:57`
**Pattern**: `rejects.toMatchObject` on name and message
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Why This Is Good**:
The test fails if the service refuses for the wrong reason, not only if it fails to refuse. This is the shape the two `moodNormalization.test.ts` findings should copy.

**Code Example**:

```typescript
// ✅ Excellent pattern demonstrated in this test
await expect(moodService.create(userId, ['happy'], longNote)).rejects.toMatchObject({
  name: 'ValidationError',
  message: 'Note cannot exceed 200 characters',
});
```

**Use as Reference**:
Every refusal test in `tests/unit/services` and `tests/unit/stores`.

### 4. A named backoff schedule

**Location**: `src/hooks/__tests__/useRealtimeMessages.closes.test.ts:81`
**Pattern**: Named domain constants with the rule that derives them
**Knowledge Base**: [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)

**Why This Is Good**:
The base delay, the cap and the slack are each named and commented. `backoffMs(attempt)` restates the production rule, so every timer advance in the file reads as a requirement.

**Code Example**:

```typescript
// ✅ Excellent pattern demonstrated in this test
const BASE_BACKOFF_MS = 1000;
/** The longest retry delay: any scheduled rejoin has fired once this has passed. */
const BACKOFF_CAP_MS = 30_000;
function backoffMs(attempt: number): number {
  return Math.min(BASE_BACKOFF_MS * 2 ** attempt, BACKOFF_CAP_MS);
}
```

**Use as Reference**:
`useRealtimeMessages.retriedJoin.test.ts` (Recommendation 6).

### 5. Cleanup recorded before any assertion can throw

**Location**: `tests/api/upload-love-note-image-limits.spec.ts:100`
**Pattern**: `cleanup.defer` plus recording the created path before asserting
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Why This Is Good**:
Teardown is registered right after the baseline read. The uploaded path is recorded before any assertion on the body, so a failure after a 200 cannot leak an object into the worker's prefix and skew later cases.

**Code Example**:

```typescript
// ✅ Excellent pattern demonstrated in this test
cleanup.defer('remove the uploaded objects', () => removeObjects(supabaseAdmin, created));
// …
const body = await response.json();
// Recorded for cleanup before any assertion can throw …
if (body.storagePath) created.push(body.storagePath);
```

**Use as Reference**:
Any API spec that writes storage objects or rows.

---

## Test File Analysis

### File Metadata

- **File Path**: whole suite: `tests/e2e`, `tests/api`, `tests/integration`, `tests/unit`, `src/**/__tests__` and co-located tests, `supabase/functions/upload-love-note-image/handler.test.ts`
- **File Size**: 79,690 lines, 3,110 KB across 277 files
- **Test Framework**: Playwright (79 files), Vitest (197 files), Deno (1 file)
- **Language**: TypeScript

### Test Structure

- **Describe Blocks**: 645 (regex count)
- **Test Cases (it/test)**: about 2,749 (a regex count over `it(`, `test(` and `Deno.test(`)
- **Average Test Length**: about 29 lines per test (79,690 lines / about 2,749 tests, including setup and imports)
- **Fixtures Used**: all 79 Playwright files import `tests/support/merged-fixtures.ts`; 47 files import `@seontechnologies/playwright-utils` directly
- **Data Factories Used**: 56 files use a factory or builder (`tests/support/factories`, `create*Insert`, `build*`)

### Test Scope

- **Test IDs**: `getByTestId` or `data-testid` in 125 files
- **Priority Distribution**: `[P#]` markers appear in 84 of 277 files. A per-test P0 to P3 split was not counted.

### Assertions Analysis

- **Total Assertions**: about 8,602 `expect`/`assert` calls (regex count)
- **Assertions per Test**: about 3.1 (avg)
- **Assertion Types**: `expect` with Vitest and jest-dom matchers in unit tests, Playwright web-first `expect` in specs, `@std/assert` in the Deno handler test

---

## Context and Integration

### What the Context Said

No context was supplied: no story, test design or changed source. Nothing in this run checked the tests against a requirement. The verdict speaks to how the tests are built.

### Related Artifacts

- **Previous suite review**: `_bmad-output/test-artifacts/test-review/archive/test-review-system-2026-10-01.md`
- **Review before that**: `_bmad-output/test-artifacts/test-review/archive/test-review-system-2026-09-25.md`

---

## Knowledge Base References

This review consulted the following knowledge base fragments, in `.claude/skills/bmad-testarch-test-review/resources/knowledge/`:

- **test-quality.md**: Definition of Done for tests
- **data-factories.md**: factory functions with overrides, naming hardcoded literals
- **test-levels-framework.md**: E2E vs API vs component vs unit appropriateness
- **selective-testing.md**: tag- and diff-based selection
- **test-healing-patterns.md**: failure signatures and fixes
- **selector-resilience.md**: locator hierarchy
- **timing-debugging.md**: race conditions, live-clock fixtures, unawaited promises
- **playwright-utils-mandate.md**: REQUIRED substitutions for M9/L9
- **overview.md**, **api-request.md**, **network-recorder.md**, **auth-session.md**, **intercept-network-call.md**, **recurse.md**, **log.md**, **file-utils.md**, **burn-in.md**, **network-error-monitor.md**, **fixtures-composition.md**: playwright-utils reference
- **playwright-cli.md**: evidence collection (skipped at suite scope)

The rule registry is `.claude/skills/bmad-testarch-test-review/steps-c/criteria-registry.md`. For coverage mapping, consult `trace` workflow outputs.

---

## Next Steps

### Immediate Actions (Before Merge)

1. **Constrain the four H10 values** - assert the exact remaining count, the exact day count and the exact refusal messages (Recommendation 1).
   - Priority: P1
   - Owner: test author
   - Estimated Effort: under 1 hour

### Follow-up Actions (Future PRs)

1. **Arm Home's read before the three `navigateTo(page, 'home')` calls** in the two Settings specs (Recommendation 2).
   - Priority: P2
   - Target: next test PR
2. **Route MoodEntry and photo rows through `makeMoodEntry` and `createPhotoInsert`**, and use the bypassed kit builders (Recommendation 3).
   - Priority: P2
   - Target: backlog
3. **Split the 11 multi-rule tests** (Recommendation 4).
   - Priority: P2
   - Target: backlog
4. **Swap the 7 copy locators for test ids** and **name the 7 domain literals** (Recommendations 5 and 6).
   - Priority: P3
   - Target: backlog

### Re-Review Needed?

⚠️ Re-review after the 4 HIGH findings are fixed. With HIGH at 0, the verdict still depends on the effective score, which the 56 remaining MEDIUM and LOW findings (112 points) keep at 0. The verdict would then be Request Changes on the score. Clearing the M2 and M3 backlog is what moves this suite-level number.

---

## Decision

**Recommendation**: Request Changes

**Rationale**:
No test fails to reach the system under test, and no CRITICAL row fired. Four HIGH findings are assertions that would stay green while the value under test is wrong. Each has an exact expected value available within a few lines. That HIGH count decides the verdict under the computed rule. The remaining findings are maintainability work that does not threaten correctness.

> Test quality needs improvement with 0/100 score. 4 high-severity findings carry false-pass risk and should be fixed first; the 56 medium and low findings are maintainability work for follow-up PRs.

---

## Appendix

### Violation Summary by Location

| File | Line | Severity | Row | Issue | Fix |
| --- | ---: | --- | --- | --- | --- |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 135 | P2 | M2 Repeated literal payload | The signed-URL result { url, expiresAt } is constructed inline 5 times (lines 135, 292, 766, 779, 814): twice with expiresAt computed from IMAGE_STORAGE.SIGNED_URL_EXPIR… | Add one builder, e.g. signedUrl(url = 'https://storage.example.com/signed-image.jpg', expiresAt = 0), and use it at all five sites. |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 502 | P3 | L1 Fragile selector | The composer's own failure line is located by its copy (findByText('Failed to send. Try again.')), although it renders in a role="alert" element (src/components/love-not… | expect(await screen.findByRole('alert')).toHaveTextContent('Failed to send. Try again.'). |
| `src/components/love-notes/__tests__/OwnDisplayName.test.tsx` | 99 | P2 | M2 Repeated literal payload | The auth user answer { id: 'user-a', email: 'person@example.com' } is built inline 4 times with identical values (lines 99, 116, 185, 204); lines 116 and 185 restate the… | Name it once (const SIGNED_IN_USER = { id: 'user-a', email: 'person@example.com' }) and spread it for the email:null and user_metadata vari… |
| `src/components/MoodHistory/__tests__/MoodDetailModal.focus.test.tsx` | 29 | P2 | M2 Repeated literal payload | A full MoodEntry (userId 'USER-A', mood 'happy', moods ['happy'], note 'a good day', date '2026-08-17', timestamp, synced true) is hand-built inline, although the repo a… | Build it with makeMoodEntry({...}) from tests/unit/stores/moodSliceFixture.ts, overriding only the fields this test reads (a non-array mood… |
| `src/components/MoodHistory/__tests__/MoodHistoryCalendar.storeReload.test.tsx` | 39 | P2 | M2 Repeated literal payload | mood() hand-builds a full MoodEntry (id 1, userId 'user-1', mood/moods 'happy', date TODAY, timestamp NOW, synced true, supabaseId 'server-1'), although the repo already… | Build it with makeMoodEntry({...}) from tests/unit/stores/moodSliceFixture.ts, overriding only the fields this test reads (a non-array mood… |
| `src/components/MoodTracker/__tests__/moodArrayGuards.test.tsx` | 200 | P2 | M2 Repeated literal payload | The usePartnerMood result { partnerMood, isLoading: false, error } with its `as unknown as ReturnType<typeof usePartnerMood>` cast is constructed inline 5 times (lines 2… | Add partnerMoodResult(partnerMood: SupabaseMood \| null, error: string \| null = null) returning the cast object once, and call it at all f… |
| `src/components/MoodTracker/__tests__/moodArrayGuards.test.tsx` | 330 | P2 | M2 Repeated literal payload | moodEntry(moods) hand-builds a full MoodEntry (userId 'USER-A-ID', mood 'happy', note undefined, date DATE_KEY, timestamp, synced true) with the deliberately mistyped mo… | Build it with makeMoodEntry({...}) from tests/unit/stores/moodSliceFixture.ts, overriding only the fields this test reads (a non-array mood… |
| `src/components/MoodTracker/__tests__/moodArrayGuards.test.tsx` | 591 | P3 | L1 Fragile selector | The tracker row of the it.each table locates the selected-moods summary by its presentation text (getByText(/^Selected:/)), although the element carries data-testid="moo… | Use screen.getByTestId('mood-selected-summary').textContent, matching the other four rows. |
| `src/components/MoodTracker/__tests__/MoodTracker.draftPreservation.test.tsx` | 156 | P2 | M2 Repeated literal payload | The saved entry is a full MoodEntry literal (id 1, userId 'USER-A-ID', mood 'sad', moods ['sad','tired'], note 'A-SAVED-NOTE', date todayISO(), timestamp new Date(), syn… | Build it with makeMoodEntry({...}) from tests/unit/stores/moodSliceFixture.ts, overriding only the fields this test reads (a non-array mood… |
| `src/components/PartnerMoodView/__tests__/MoodCard.moodArray.test.tsx` | 18 | P2 | M2 Repeated literal payload | entry(moods) hand-builds a full MoodEntry (userId, mood 'happy', note 'a note', date '2026-09-12', timestamp, synced true) with the deliberately mistyped moods, although… | Build it with makeMoodEntry({...}) from tests/unit/stores/moodSliceFixture.ts, overriding only the fields this test reads (a non-array mood… |
| `src/components/PartnerMoodView/__tests__/PartnerMoodView.kit.test.tsx` | 33 | P2 | M2 Repeated literal payload | mood(overrides) re-implements a MoodEntry factory locally (userId, mood 'happy', moods ['happy'], date '2026-09-12', timestamp, synced true, ...overrides), although the … | Build it with makeMoodEntry({...}) from tests/unit/stores/moodSliceFixture.ts, overriding only the fields this test reads (a non-array mood… |
| `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx` | 35 | P2 | M2 Repeated literal payload | photo(index, isOwn) hand-builds a partial photos row (id, user_id, storage_path, caption, created_at) plus signedUrl/isOwn and casts it `as unknown as PhotoWithUrls`. Ph… | Build the row with createPhotoInsert({ id, user_id, storage_path, file_size, caption, created_at }) and spread signedUrl/isOwn on top, as t… |
| `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx` | 87 | P2 | M2 Repeated literal payload | photo(index) hand-builds the same partial photos row (id, user_id 'me', storage_path, caption `cap-N`, created_at) plus signedUrl/isOwn, cast `as unknown as PhotoWithUrl… | Build the row with createPhotoInsert({ id, user_id, storage_path, file_size, caption, created_at }) and spread signedUrl/isOwn on top, as t… |
| `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx` | 145 | P3 | L1 Fragile selector | The viewer's position line is located by its copy (within(overlay).getByText(/Photo 2 of 2/)) at lines 145, 157, 206 and 295, although it carries data-testid="photo-view… | within(overlay).getByTestId('photo-viewer-position') with toHaveTextContent(/Photo 2 of 2/) at all four sites. |
| `src/components/PhotoGallery/__tests__/PhotoGridItem.recovery.test.tsx` | 55 | P2 | M2 Repeated literal payload | PHOTO hand-builds a partial photos row (id, user_id 'me', storage_path, caption 'cap-0', created_at) plus signedUrl/isOwn, cast `as unknown as PhotoWithUrls`. PhotoWithU… | Build the row with createPhotoInsert({ id, user_id, storage_path, file_size, caption, created_at }) and spread signedUrl/isOwn on top, as t… |
| `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx` | 40 | P2 | M2 Repeated literal payload | photo(index) hand-builds the same partial photos row as the sibling gallery suites (id, user_id 'me', storage_path, caption, created_at) plus signedUrl/isOwn, cast `as u… | Build the row with createPhotoInsert({ id, user_id, storage_path, file_size, caption, created_at }) and spread signedUrl/isOwn on top, as t… |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 47 | P2 | M2 Repeated literal payload | photo hand-builds a partial photos row (id 'photo-1', storage_path, caption 'a photo') plus signedUrl/isOwn, cast `as unknown as PhotoWithUrls`; TWO_PHOTOS spreads it ag… | Build the row with createPhotoInsert({ id, user_id, storage_path, file_size, caption, created_at }) and spread signedUrl/isOwn on top, as t… |
| `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` | 120 | P2 | M2 Repeated literal payload | The anniversary payload { id, date, label } is constructed inline 3 times (lines 120, 234, 255: id 1 '2024-03-16' 'First date', id 2 and id 3 '2024-03-20' 'First kiss'). | Add anniversary(id: number, date: string, label = 'First kiss') beside LINKED and build the three CountdownTimer inputs through it. |
| `src/components/RelationshipTimers/__tests__/EventCountdown.test.tsx` | 138 | P3 | L1 Fragile selector | The card's value, label and description are located by their copy (getByText('Today!') at 138 and 210, getByText('Trip to Boston') at 199, getByText('Weekend visit') at … | Read them by test id within the card (or the level-3 heading for the label), e.g. expect(screen.getByTestId('countdown-value')).toHaveTextC… |
| `src/components/Settings/__tests__/EventsSettings.errorIsolation.test.tsx` | 156 | P2 | M2 Repeated literal payload | The refused add is built inline as { success: false, code: 'offline', error: saveMessage }, although the kit this file already imports from provides the builder for that… | Import writeFailure from './eventsSettingsKit' and return writeFailure('offline', saveMessage). |
| `src/components/Settings/__tests__/EventsSettings.session.test.tsx` | 131 | P2 | M2 Repeated literal payload | The failed load result { status: 'failure', error } is constructed inline 5 times (lines 131, 174, 222, 232, 234) with five different error strings, none of which any as… | Name one (const loadFailed: EventLoadResult = { status: 'failure', error: 'Load failed' }), as EventsSettings.lifetime.test.tsx:71 and Even… |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 219 | P2 | M2 Repeated literal payload | The failed load result { status: 'failure', error } is constructed inline 8 times (lines 219, 239, 341-344, 393, 464-467, 473, 502-505, 511) with 'Network error', 'Initi… | Use one named loadFailed (or a loadFailure(error) builder exported from eventsSettingsKit.tsx beside loadOk) at all eight sites. |
| `src/components/Settings/__tests__/Settings.displayName.test.tsx` | 93 | P2 | M2 Repeated literal payload | The display-name lookup answer { status: 'chosen', displayName } is constructed inline 4 times (lines 93, 187, 246, 266), varying only displayName ('Jessie', name, 'Case… | Add const chosen = (displayName: string) => ({ status: 'chosen', displayName } as const) and use it at all four sites (it also types the de… |
| `src/components/Settings/__tests__/Settings.kit.test.tsx` | 63 | P2 | M2 Repeated literal payload | The display-name lookup answer { status: 'chosen', displayName } is constructed inline 3 times (lines 63, 185, 196), varying only displayName ('Jessie', '💖 Jessie', '👍… | Add const chosen = (displayName: string) => ({ status: 'chosen', displayName } as const) and pass only the name at each site. |
| `src/components/shared/__tests__/photoDialogsA11y.test.tsx` | 70 | P2 | M2 Repeated literal payload | photo hand-builds a partial photos row (id 'photo-1', caption 'Beach day', storage_path, created_at) plus signedUrl/isOwn, cast `as unknown as PhotoWithUrls`. PhotoWithU… | Build the row with createPhotoInsert({ id, user_id, storage_path, file_size, caption, created_at }) and spread signedUrl/isOwn on top, as t… |
| `src/components/shared/__tests__/photoDialogsA11y.test.tsx` | 202 | P2 | M2 Repeated literal payload | The refused upload { success: false, error: 'Storage is full' } is constructed inline 3 times with identical values (lines 202, 217, 348). | Name it once (const STORAGE_FULL = { success: false, error: 'Storage is full' } as const) and pass it to uploadPhotoMock.mockResolvedValue … |
| `src/hooks/__tests__/useRealtimeMessages.messages.test.ts` | 166 | P2 | M2 Repeated literal payload | The love-note broadcast frame { payload: { message: <note> } } is constructed inline 5 times (lines 166-170, 184, 194, 247, 257) around a validNote() body. | Add const broadcastOf = (message: unknown) => ({ payload: { message } }) (or have emit take the note and wrap it), leaving the deliberately… |
| `src/hooks/__tests__/useRealtimeMessages.retriedJoin.test.ts` | 499 | P3 | L6 Magic value | The retry backoff schedule is written as bare literals: 30000 (lines 499, 510) is the 30 s backoff cap with no name ('idle 30s' does not say why 30 s), 2000 at line 521 … | Name the schedule once in this file (BASE_BACKOFF_MS = 1000, BACKOFF_CAP_MS = 30_000, and use the existing SECOND_BACKOFF_MS at 521), as th… |
| `supabase/functions/upload-love-note-image/handler.test.ts` | 419 | P3 | L6 Magic value | The literal '1048576' is the declared Content-Length that the mismatch message must echo. The request sets it as String(1024 * 1024) at line 412, but the assertion repea… | Bind the declared length once (const declared = 1024 * 1024), pass String(declared) as contentLength, and assert assertStringIncludes(body.… |
| `supabase/functions/upload-love-note-image/handler.test.ts` | 438 | P3 | L6 Magic value | The literal '65536' is the received byte count (pngBytes(64 * 1024) at line 428) that the over-long mismatch message must report. It appears as an unnamed string with no… | Bind const size = 64 * 1024, build the stream from pngBytes(size), and assert assertStringIncludes(body.message, String(size)). |
| `tests/api/upload-love-note-image-limits.spec.ts` | 125 | P1 | H10 Shape-only assertion | In '[P0] a supported octet-stream upload is accepted under the uploader prefix', the x-ratelimit-remaining response header is the subject the test exists to read (line 1… | Constrain the value: assert it is a whole-number string within the limiter's range, e.g. expect(response.headers()['x-ratelimit-remaining']… |
| `tests/e2e/home/events.spec.ts` | 139 | P1 | H10 Shape-only assertion | In '[P0] shows own and partner future events soonest first, each with its own icon', the countdown-value of the 'Future Meetup E2E' card is asserted only against the for… | Assert the exact value the pinned clock produces: await expect(futureCard.getByTestId('countdown-value')).toHaveText('13 days'), as events-… |
| `tests/e2e/offline/interactions-offline-copy.spec.ts` | 108 | P3 | L1 Fragile selector | The history sheet's empty state is found by its copy, 'No interactions yet', in an absence assertion. The empty state carries data-testid="interaction-history-empty" (sr… | await expect(sheet.getByTestId('interaction-history-empty')).toHaveCount(0); |
| `tests/e2e/offline/love-notes-offline-copy.spec.ts` | 189 | P3 | L1 Fragile selector | The image-error state is found by its copy, 'Failed to load image', in an absence assertion. The element carries data-testid="love-note-image-error" (src/components/love… | await expect(noteBubble(page, imageContent).getByTestId('love-note-image-error')).toHaveCount(0); |
| `tests/e2e/offline/photos-offline.spec.ts` | 280 | P3 | L1 Fragile selector | The viewer's load-error state is found by its copy, 'Failed to load photo', in an absence assertion. The element carries data-testid="photo-viewer-load-error" (src/compo… | await expect(viewer.getByTestId('photo-viewer-load-error')).toHaveCount(0); |
| `tests/e2e/partner/partner-connect.spec.ts` | 334 | P2 | M3 Multi-concern test | One test asserts three separate behaviours of the partner journey against different subjects: (1) A's outgoing request, checked through the sent-requests-list, the lates… | Split this into a test for the outgoing request (A's sent list names B, the pending row exists) and a test for accept and link propagation … |
| `tests/e2e/settings/birthdays-wedding.spec.ts` | 475 | P3 | L6 Magic value | The '- 1' is a 1px layout tolerance in the half-width card's clock-below-value check. It has no name and no comment. tests/e2e/notes/notes-kit.spec.ts:46 names the same … | Name it beside the test (const SUBPIXEL_TOLERANCE_PX = 1; // boundingBox rounding) and use it in the comparison. |
| `tests/e2e/settings/events-history-pagination.spec.ts` | 178 | P2 | M1 Network-first violated | In the [P0] 'loads and edits omitted history...' test, `await navigateTo(page, 'home')` (line 177) is a dock click that mounts Home, and Home's effect (src/App.tsx:507-5… | Before line 177, arm `const homeRead = interceptNetworkCall({ method: 'GET', url: UPCOMING_EVENTS_READ })`. After the click, `expect((await… |
| `tests/e2e/settings/events-persistence.spec.ts` | 214 | P2 | M1 Network-first violated | Two tests open Home with `navigateTo(page, 'home')` and no intercept or readiness signal armed first, then assert on event cards built from Home's `loadEvents()` read (s… | Arm `interceptNetworkCall({ method: 'GET', url: UPCOMING_EVENTS_READ })` before `navigateTo(page, 'home')` at lines 212 and 342, and await … |
| `tests/unit/api/errorHandlers.test.ts` | 87 | P2 | M2 Repeated literal payload | A local `checkViolation()` builds the 23514 PostgREST CHECK envelope (code '23514', message RAW_CHECK_MESSAGE for events_label_check, details 'Failing row contains (…).'… | Import CHECK_VIOLATION_MESSAGE and checkViolation from tests/support/check-constraint-envelopes.ts and call checkViolation({ details: 'Fail… |
| `tests/unit/api/partnerService.check.test.tsx` | 69 | P2 | M2 Repeated literal payload | The 23514 CHECK envelope `raw` ({ code: '23514', message: 'raw constraint with incidental duplicate unique words', details: 'diagnostics', hint: 'hint' }) is hand-built … | const raw = checkViolation({ message: 'raw constraint with incidental duplicate unique words', details: 'diagnostics', hint: 'hint' }); kee… |
| `tests/unit/api/supabaseClientAuthFlow.test.ts` | 521 | P2 | M2 Repeated literal payload | The PKCE exchange response `exchanged` is a full Supabase Session payload (access_token, refresh_token, expires_in, token_type, user{id,email,aud,app_metadata,user_metad… | Build the response with createAuthBootstrapSession({ userId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', email: 'initiator@test.example.com', a… |
| `tests/unit/services/moodNormalization.test.ts` | 191 | P1 | H10 Shape-only assertion | The test 'refuses an empty mood list with a UI validation error' makes one assertion: the rejection satisfies isValidationError, which is `error instanceof ValidationErr… | Pin the rejection's content as well as its class, e.g. `.rejects.toMatchObject({ name: 'ValidationError', message: <the empty-moods message… |
| `tests/unit/services/moodNormalization.test.ts` | 195 | P1 | H10 Shape-only assertion | The test 'refuses a save with no owner' makes one assertion: a bare `rejects.toThrow()`. It never checks the rejection's message or type, so any failure passes, includin… | Assert the guard's own refusal: `.rejects.toThrow('User not authenticated')`. |
| `tests/unit/services/moodService.test.ts` | 150 | P3 | L6 Magic value | The UUID '223e4567-e89b-42d3-a456-426614174111' carries the meaning 'a different account whose mood must be excluded from the range read', but appears unnamed and uncomm… | Hoist the value to the top-level describe (e.g. const partnerId = '223e4567-e89b-42d3-a456-426614174111') and use the name here, so the rea… |
| `tests/unit/services/storageSchema.test.ts` | 405 | P2 | M3 Multi-concern test | 'refuses a signed-out or unsynced toggle before anything is sent' runs two scenarios with different expected errors: toggleFavorite(null, ...) rejects /signed-in/, and t… | Split into 'refuses a signed-out toggle before anything is sent' and 'refuses an unsynced custom toggle with not-synced before anything is … |
| `tests/unit/stores/accountDataSlices.anniversaries.test.ts` | 192 | P2 | M3 Multi-concern test | 'edits and deletes by server id' performs two separate actions in sequence and asserts on each: updateAnniversary sends serverId 'ann-4' and mirrors the edited row, then… | Split into 'edits by server id and mirrors the confirmed row' and 'deletes by server id and drops the row from the mirror'. |
| `tests/unit/stores/accountDataSlices.anniversaries.test.ts` | 196 | P2 | M2 Repeated literal payload | The anniversary edit input { date: '2024-02-15', label } is built inline three times: { date: '2024-02-15', label: 'New' } at lines 196 and 197, and { date: '2024-02-15'… | Give the factory a date parameter, anniversaryInput(label = 'First date', date = ANNIVERSARY_DATE), and use anniversaryInput('New', EDITED_… |
| `tests/unit/stores/accountDataSlices.anniversaries.test.ts` | 303 | P2 | M3 Multi-concern test | 'saves the server rows as the copy, and a later session starts from it' covers three behaviours. (1) The refresh saves the server rows to the anniversaries copy (lines 3… | Keep the test to the refresh's saved copy (lines 306-310). Sign-out deleting the copy belongs with the sign-out tests, and the offline star… |
| `tests/unit/stores/accountDataSlices.test.ts` | 431 | P2 | M3 Multi-concern test | 'an unreadable copy is rebuilt from what this session shows, never from nothing' contains two scenarios that the test itself labels (a) and (b), each with its own setup … | Split at the (a)/(b) comments into two tests that share a helper for seeding and loading the shown row. |
| `tests/unit/stores/birthdaysWedding.test.ts` | 326 | P2 | M3 Multi-concern test | One test runs two separate scenarios with different expected outcomes: an unlinked lookup ({ status: 'unlinked' }) must reject with /Link a partner/, and a failed lookup… | Split into 'an edit with no partner is refused and sends nothing' and 'an edit whose partner lookup fails is refused, not saved as unlinked… |
| `tests/unit/stores/eventsSlice.test.ts` | 183 | P2 | M2 Repeated literal payload | The file defines an eventInput(label, eventDate) factory at line 81 for the addEvent input shape, then builds that shape inline six times: { label: 'deep', eventDate: '1… | Use eventInput('deep', '1900-01-01') and the like, and { ...eventInput('middle'), icon: 'plane' } for the icon case, so a change to the add… |
| `tests/unit/stores/interactionsSubscription.test.ts` | 221 | P2 | M3 Multi-concern test | 'keeps delivering once per record after a same-user auth refresh' checks three things. (1) A same-user setAuthUser leaves authSessionVersion unchanged. (2) A record deli… | Move the 'already-viewed' phase into its own test, for example 'a delivered record that is already viewed is listed first and not counted u… |
| `tests/unit/stores/notesSlice.idempotency.test.ts` | 574 | P2 | M3 Multi-concern test | The test is named 'refuses to delete a note that is not failed', but it also checks an unrelated rule: removing a tempId that is not loaded ('temp-gone') throws 'That me… | Move the removeFailedMessage('temp-gone') -> 'That message is no longer loaded' assertion into its own test, for example 'refuses to delete… |
| `tests/unit/stores/notesSlice.localCopyWrites.test.ts` | 305 | P3 | L6 Magic value | The page size 2 is passed bare to fetchNotes/fetchOlderNotes 21 times in this file (first at line 305). Several expected outcomes depend on it: savedIds ['2', '3'] from … | Name it once, for example const PAGE = 2; // two rows per page, so a six-row thread spans three pages, and pass PAGE. |
| `tests/unit/stores/notesSlice.offlineQueue.test.ts` | 180 | P2 | M3 Multi-concern test | 'a queued note is sent with its composition time as written_at, and keeps it in state and copy' adds a second scenario after the send (lines 203-207). A brand-new store,… | End this test at the copy assertion (line 201), and leave the reload read-back to notesSlice.localCopy.test.ts:230 or a separate case. |
| `tests/unit/stores/notesSlice.offlineQueue.test.ts` | 403 | P3 | L6 Magic value | SQLSTATE '23514' (check_violation) is passed bare at lines 327, 403 and 513. Each test's outcome depends on it being a rejection-class code rather than a transient one: … | Add const CHECK_VIOLATION = '23514'; // a rejection, not transient: the note is marked failed beside INSUFFICIENT_PRIVILEGE and use it at a… |
| `tests/unit/stores/notesSlice.queueMultiTab.test.ts` | 183 | P2 | M3 Multi-concern test | The test is named for tab 2 confirming its waiting note once tab 1's drain ends. It also checks several other rules: tab 1 sends tab 2's note and deletes the queue row (… | Keep the confirmation assertions (lines 207-212). Move 'a later drain in this tab does not resend or broadcast it' and 'the confirmed row i… |
| `tests/unit/stores/persistedSettingsThemeKeys.test.ts` | 108 | P2 | M3 Multi-concern test | 'rehydrates an old device without the start date, partner name or notification keys' asserts the rehydrated settings and that messageHistory.currentIndex survived. It th… | Split the write half (lines 122-125) into 'leaves the couple-settings keys out of the next write', mirroring line 96. |
| `tests/unit/stores/persistedSettingsThemeKeys.test.ts` | 130 | P2 | M2 Repeated literal payload | The persisted blob envelope { version: 0, state: { isOnboarded: true, settings, messageHistory: { shownMessages: [['2026-07-26', 3]], currentIndex: 7 } } } is hand-built… | Use hydrateFrom(persistedBlob({ settings: 'corrupt' })) and assert toBe(PERSISTED_MESSAGE_HISTORY.currentIndex), as the other cases in this… |

### Quality Trends

| Review Date | Score  | Grade | Critical Issues | Trend |
| ----------- | ------ | ----- | --------------- | ----- |
| 2026-09-25  | 0/100  | F     | 5               | ➡️ Baseline (653 findings) |
| 2026-10-01  | 0/100  | F     | 0               | ⬆️ Improved (88 findings: 11 High) |
| 2026-10-03  | 0/100  | F     | 0               | ⬆️ Improved (60 findings: 4 High) |

### Related Reviews

Per-file ledger for the files that drew a finding, using the same deduction arithmetic and severity cap as the suite score. The other 227 reviewed files drew no finding.

| File | Score | Grade | Critical | High | Medium | Low |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| `tests/api/upload-love-note-image-limits.spec.ts` | 79/100 | C | 0 | 1 | 0 | 0 |
| `tests/e2e/home/events.spec.ts` | 79/100 | C | 0 | 1 | 0 | 0 |
| `tests/unit/services/moodNormalization.test.ts` | 79/100 | C | 0 | 2 | 0 | 0 |
| `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` | 89/100 | B | 0 | 0 | 1 | 0 |
| `src/components/love-notes/__tests__/OwnDisplayName.test.tsx` | 89/100 | B | 0 | 0 | 1 | 0 |
| `src/components/MoodHistory/__tests__/MoodDetailModal.focus.test.tsx` | 89/100 | B | 0 | 0 | 1 | 0 |
| `src/components/MoodHistory/__tests__/MoodHistoryCalendar.storeReload.test.tsx` | 89/100 | B | 0 | 0 | 1 | 0 |
| `src/components/MoodTracker/__tests__/moodArrayGuards.test.tsx` | 89/100 | B | 0 | 0 | 2 | 1 |
| `src/components/MoodTracker/__tests__/MoodTracker.draftPreservation.test.tsx` | 89/100 | B | 0 | 0 | 1 | 0 |
| `src/components/PartnerMoodView/__tests__/MoodCard.moodArray.test.tsx` | 89/100 | B | 0 | 0 | 1 | 0 |
| `src/components/PartnerMoodView/__tests__/PartnerMoodView.kit.test.tsx` | 89/100 | B | 0 | 0 | 1 | 0 |
| `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx` | 89/100 | B | 0 | 0 | 1 | 0 |
| `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx` | 89/100 | B | 0 | 0 | 1 | 1 |
| `src/components/PhotoGallery/__tests__/PhotoGridItem.recovery.test.tsx` | 89/100 | B | 0 | 0 | 1 | 0 |
| `src/components/PhotoGallery/__tests__/PhotoImageStates.test.tsx` | 89/100 | B | 0 | 0 | 1 | 0 |
| `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` | 89/100 | B | 0 | 0 | 1 | 0 |
| `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` | 89/100 | B | 0 | 0 | 1 | 0 |
| `src/components/Settings/__tests__/EventsSettings.errorIsolation.test.tsx` | 89/100 | B | 0 | 0 | 1 | 0 |
| `src/components/Settings/__tests__/EventsSettings.session.test.tsx` | 89/100 | B | 0 | 0 | 1 | 0 |
| `src/components/Settings/__tests__/EventsSettings.test.tsx` | 89/100 | B | 0 | 0 | 1 | 0 |
| `src/components/Settings/__tests__/Settings.displayName.test.tsx` | 89/100 | B | 0 | 0 | 1 | 0 |
| `src/components/Settings/__tests__/Settings.kit.test.tsx` | 89/100 | B | 0 | 0 | 1 | 0 |
| `src/components/shared/__tests__/photoDialogsA11y.test.tsx` | 89/100 | B | 0 | 0 | 2 | 0 |
| `src/hooks/__tests__/useRealtimeMessages.messages.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/e2e/partner/partner-connect.spec.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/e2e/settings/events-history-pagination.spec.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/e2e/settings/events-persistence.spec.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/api/errorHandlers.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/api/partnerService.check.test.tsx` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/api/supabaseClientAuthFlow.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/services/storageSchema.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/accountDataSlices.anniversaries.test.ts` | 89/100 | B | 0 | 0 | 3 | 0 |
| `tests/unit/stores/accountDataSlices.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/birthdaysWedding.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/eventsSlice.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/interactionsSubscription.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/notesSlice.idempotency.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/notesSlice.offlineQueue.test.ts` | 89/100 | B | 0 | 0 | 1 | 1 |
| `tests/unit/stores/notesSlice.queueMultiTab.test.ts` | 89/100 | B | 0 | 0 | 1 | 0 |
| `tests/unit/stores/persistedSettingsThemeKeys.test.ts` | 89/100 | B | 0 | 0 | 2 | 0 |
| `supabase/functions/upload-love-note-image/handler.test.ts` | 98/100 | A | 0 | 0 | 0 | 2 |
| `src/components/love-notes/__tests__/MessageInput.test.tsx` | 99/100 | A | 0 | 0 | 0 | 1 |
| `src/components/RelationshipTimers/__tests__/EventCountdown.test.tsx` | 99/100 | A | 0 | 0 | 0 | 1 |
| `src/hooks/__tests__/useRealtimeMessages.retriedJoin.test.ts` | 99/100 | A | 0 | 0 | 0 | 1 |
| `tests/e2e/offline/interactions-offline-copy.spec.ts` | 99/100 | A | 0 | 0 | 0 | 1 |
| `tests/e2e/offline/love-notes-offline-copy.spec.ts` | 99/100 | A | 0 | 0 | 0 | 1 |
| `tests/e2e/offline/photos-offline.spec.ts` | 99/100 | A | 0 | 0 | 0 | 1 |
| `tests/e2e/settings/birthdays-wedding.spec.ts` | 99/100 | A | 0 | 0 | 0 | 1 |
| `tests/unit/services/moodService.test.ts` | 99/100 | A | 0 | 0 | 0 | 1 |
| `tests/unit/stores/notesSlice.localCopyWrites.test.ts` | 99/100 | A | 0 | 0 | 0 | 1 |

**Suite Average**: 98/100 (A), the mean of the per-file scores over all 277 reviewed files. It is informational; the suite ledger above is the authoritative score.

---

## Review Metadata

**Generated By**: BMad TEA Agent (Test Architect)
**Workflow**: testarch-test-review v5.0 (step-file architecture)
**Review ID**: test-review-system-20261003
**Timestamp**: 2026-10-03 17:40:08 UTC (run timestamp `2026-10-03T17-40-08-000Z`)
**Version**: 1.0

- Execution mode `subagent`: `tea_execution_mode: auto` with the capability probe on. Agent teams were not available, and subagents were. Each of the 4 dimensions ran as 4 shards of about 20,000 lines, so 16 workers in total. Each wrote `/tmp/tea-test-review-<dimension>-system-2026-10-03T17-40-08-000Z-s<n>.json`, and the shards were merged into one file per dimension. The shared concurrent-subagent limit started 11 of the 16 late. Every shard covered its whole file list.
- Workers applied the registry as written. The orchestrator kept every worker's decision unchanged, because severity and predicate are not the orchestrator's to re-decide at aggregation. Calibration was uneven between shards. The s1 maintainability worker scored 23 M2 findings in the component suites, while other shards recorded comparable repetition as unscored observations. The ledger reflects the workers as they ran.
- The four HIGH findings were checked against the source before publishing: `upload-love-note-image-limits.spec.ts:125`, `events.spec.ts:139` with `pinClock` at :100 and `daysFromNow: 14` at :57, and `moodNormalization.test.ts:191,195` with the guard at `src/services/moodService.ts:136`.
- Evidence collection with `playwright-cli` was skipped. A suite review has no single flow to trace, so no browser session was opened and no evidence artifacts were written.
- The previous completed `system` report was copied to `archive/test-review-system-2026-10-01.md` before this run replaced it.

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
- src/components/MoodHistory/__tests__/MoodDetailModal.focus.test.tsx
- src/components/MoodHistory/__tests__/MoodHistoryCalendar.storeReload.test.tsx
- src/components/MoodTracker/__tests__/MoodHistoryTimeline.firstPaint.test.tsx
- src/components/MoodTracker/__tests__/MoodHistoryTimeline.identity.test.tsx
- src/components/MoodTracker/__tests__/MoodHistoryTimeline.test.tsx
- src/components/MoodTracker/__tests__/MoodTracker.draftPreservation.test.tsx
- src/components/MoodTracker/__tests__/MoodTracker.partnerLink.test.tsx
- src/components/MoodTracker/__tests__/MoodTracker.syncBadge.test.tsx
- src/components/MoodTracker/__tests__/MoodTracker.todayLabel.test.tsx
- src/components/MoodTracker/__tests__/moodArrayGuards.test.tsx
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
- tests/unit/App.callbackNotice.test.tsx
- tests/unit/App.eventsSession.test.tsx
- tests/unit/App.localCopyRefresh.test.tsx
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
- tests/unit/components/AdminPanel.accountData.test.tsx
- tests/unit/components/CreateMessageForm.submitKey.test.tsx
- tests/unit/components/DailyMessage.favoriteError.test.tsx
- tests/unit/components/LoginScreen.callbackNotice.test.tsx
- tests/unit/components/eventsValidationMirrors.test.ts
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
