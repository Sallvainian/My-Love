---
workflowType: 'testarch-test-review'
runScope: 'target'
runKey: 'target-src'
workflowStatus: 'completed'
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03-quality-evaluation', 'step-03f-aggregate-scores', 'step-04-generate-report']
lastStep: 'step-04-generate-report'
lastSaved: '2026-10-03'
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

**Quality Score**: 70/100 (C - Acceptable)
**Raw Deduction Score**: 70/100
**Score Cap**: 89/100
**Score Override Rule**: Highest severity MEDIUM caps effective score at 89: min(raw deduction score 70, 89) = 70.
**Review Date**: 2026-10-03
**Review Scope**: directory
**Reviewer**: Sallvain (TEA Agent)

---

Note: This review audits existing tests; it does not generate tests.
Coverage mapping and coverage gates are out of scope here. Use `trace` for coverage decisions.

## Executive Summary

**Overall Assessment**: Acceptable

**Recommendation**: Approve with Comments
**Verdict Rule**: No Critical or High, effective score >= 70, and findings remain => Approve with Comments.

**Context Basis**: none

**Context Waivers Applied**: 0

**Execution Mode**: subagent

All four quality workers (determinism, isolation, maintainability, performance) ran as parallel subagents. Each read all 78 files in full, using the same registry, baseline and output contract.

### Key Strengths

✅ The 78 files contain no tests that cannot fail. Nothing is skipped or focused, no assertion is tautological or unreachable, no test lacks an assertion, and no type-only check stands alone (C1–C6 and H10 all 0). The H10 finding from 2026-10-01 (`useRealtimeMessages.retriedJoin`) is fixed.
✅ There are no hard waits, and time is controlled. Every timer advance runs on fake timers. Each test that asserts a time boundary pins the clock first, and the suite runs under a pinned negative-offset `TZ`.
✅ No test result depends on the order tests run in (H4 0, C5 0). Every file with three or more tests is grouped, nesting is at most three levels, and the largest file is 857 lines.
✅ Every promise in a test body is awaited (M6 0). The two promises in `backgroundSync.test.ts` left unawaited on purpose are each settled by a later `await` in the same test.

### Key Weaknesses

❌ [M2] Six photo test files hand-build a partial `photos` row and cast it `as unknown as PhotoWithUrls`, bypassing `createPhotoInsert` (`PhotoGallery.kit.test.tsx:35`, `PhotoGallery.pagination.test.tsx:87`, `PhotoGridItem.recovery.test.tsx:55`, `PhotoImageStates.test.tsx:40`, `PhotoViewer.focus.test.tsx:47`, `photoDialogsA11y.test.tsx:70`).
❌ [M2] `EventsSettings.errorIsolation.test.tsx:156` hand-builds a refused write although the kit it imports from exports `writeFailure`.
❌ [M2] `EventsSettings.test.tsx:219` builds `{ status: 'failure', error }` inline 8 times, and `EventsSettings.session.test.tsx:131` builds it 5 times. The kit has no `loadFailure` builder.
❌ [L1] Five lookups find an element by its text although a role or test id exists for the same element (`MessageInput.test.tsx:502`, `PartnerMoodView.search.test.tsx:122`, `DisplayNameSetup.test.tsx:338`, `PhotoGallery.pagination.test.tsx:145`, `EventCountdown.test.tsx:199`).
❌ [L3] Three elements are found by their text and then checked for classes, and have no test id (`LoginScreen.kit.test.tsx:115`, `MessageInput.test.tsx:108`, `LoveNotes.realtimeStatus.test.tsx:125`).
❌ [L5] `haptics.test.ts:60` names its tests after the `navigator.vibrate` call, not the behavior (also `:88`, `:114`).
❌ [L7] Three files check the same thing two ways: `OwnDisplayName.test.tsx:141`, `PhotoGallery.kit.test.tsx:173` and `kitSurfaces.test.tsx:114`.

### Advisory Observations

ℹ️ No registry row: `usePartnerLinkListener.test.ts:84` checks "never subscribes" after a single `await Promise.resolve()`. If the hook subscribed one tick later, the test would still pass. This is the closest thing to a real flakiness risk in the set. `PhotoGridItem.recovery.test.tsx:101-103` and `PhotoUpload.autoClose.test.tsx:94-100` also flush a fixed number of microtask ticks. They are deterministic today, but extra awaits in the code under test will break them.
ℹ️ No registry row: in Vitest 5.0.2, `restoreMocks: true` only undoes `vi.spyOn` spies. `vi.fn()` implementations survive `vi.clearAllMocks()`. Two leaks are most sensitive to the seeded shuffle order (`vitest.config.ts`): `storeState.partner` is never reset in the first describe of `OwnDisplayName.test.tsx` (`:215`), and the `getUnviewedInteractions`/`markInteractionViewed` overrides in `PokeKissInterface.test.tsx` (`:258`, `:278`, `:345`, `:366`) outlive their test. Neither changes a result under any order today.
ℹ️ More leaks that cannot affect a result: four photo files reassign `URL.createObjectURL` and never restore it. `backgroundSync.test.ts` never restores `window`. `haptics.test.ts` leaves `navigator.vibrate` defined. `kitDialogs.test.tsx` writes to the real store and never resets it. `MessageInput.test.tsx` and `loveNoteImageService.test.ts` stub globals at module scope and never unstub them.
ℹ️ No registry row: these fixtures read the live clock, but no assertion depends on the value. `LoveNoteMessage.test.tsx:137` and `:781` set `expiresAt`, which the component never reads. `MoodTracker.draftPreservation.test.tsx:121` and `:163` set "today", which the store mock ignores. `InteractionHistory.test.tsx:38` sets a timestamp whose label is never asserted. Pin them with `vi.setSystemTime` if an assertion starts to depend on them.
ℹ️ Duplicated setup, no registry row: the same mock block appears in 5 `useRealtimeMessages` suites, the same store double in 11 `EventsSettings` suites, and `expectOnKit` in two files.
ℹ️ Comments that disagree with the code: the comment at `ImagePreview.test.tsx:83` says 500KB while the test asserts 512 KB (the assertion is right). `Settings.displayName.test.tsx:80-82` says it avoids substring matching and then uses `.toContain`.
ℹ️ Some assertions add little beyond sibling tests: `LoveNotes.realtimeStatus.test.tsx:192-202` only checks that two notice texts differ (siblings pin the exact strings). `backgroundSync.test.ts:165` and `:172` only check that a call does not throw; asserting that no sync was registered would pin the no-op.
ℹ️ `NoteRemoval.test.tsx:451` ends its test with `release?.()`, which lets a pending removal settle after the test returns. Whether that reaches a later test is UNVERIFIED.

### Summary

On the rows that decide whether a test can lie, the `src/` unit and component suite is clean. No test is disabled, focused, assertion-free or tautological, nothing sleeps, every promise is awaited, and no result depends on test order. The 2026-10-01 HIGH finding (a shape-only check on a retried-join callback) is fixed, and the determinism, isolation and performance workers each found zero violations.

The 21 findings are all about maintainability. Nine MEDIUM findings concern test data: six photo files hand-build the same partial row and hide the missing columns behind a double cast, and three EventsSettings suites build store results inline instead of using the kit's builders. Twelve LOW findings cover selectors, one test name and mixed matchers. The recommendation is computed, not chosen: with no Critical or High finding and an effective score of exactly 70, the rule gives Approve with Comments. That score sits on the boundary. Fixing any one MEDIUM moves it off the line.

---

## Quality Criteria Assessment

| Criterion                            | Status        | Violations   | Basis                                                       | Notes |
| ------------------------------------ | ------------- | ------------ | ----------------------------------------------------------- | ----- |
| BDD Format (Given-When-Then)         | ⚠️ WARN       | 1            | Convention: bddNaming (8 of 8 sampled)                      | L5 ×1 (`haptics.test.ts`, three names stating the `navigator.vibrate` call). The rest name the behavior. |
| Test IDs                             | ⚠️ WARN       | 3            | Convention: testIds (3 of 8 sampled)                        | `emerging`, so L3 drops one step, floored at LOW. Three elements located by text, then class-checked, with no test id. |
| Priority Markers (P0/P1/P2/P3)       | not scored    | 0            | Convention: priorityMarkers (7 of 8 sampled)                | No worker in this workflow owns registry row L2, so it produced no findings. 1 of the 78 files (`EventsSettings.errorIsolation`) carries `[P#]` markers. The baseline sample is mostly Playwright specs. |
| Disabled or Focused Tests            | ✅ PASS       | 0            | Absolute                                                    | No `.skip`, `.only`, `.todo`, `xit` or `xdescribe`. |
| Hard Waits (sleep, waitForTimeout)   | ✅ PASS       | 0            | Absolute                                                    | Every timer advance is on fake timers. |
| Determinism (no conditionals)        | ✅ PASS       | 0            | Absolute + Applicability: time-bounded values               | H2 0, H3 0, C6 0. The one `try/catch` (`authServices.test.ts:353`) captures the error and asserts on it. |
| Isolation (cleanup, no shared state) | ✅ PASS       | 0            | Absolute                                                    | H4 0, C5 0. Leaks that cannot change a result are listed under Advisory Observations. |
| Fixture Patterns                     | ⚠️ WARN       | 9            | Applicability: the file constructs payloads or dispatches events | M2 ×9, M5 ×0 (every raw dispatch carries a same-line reason, or is a connectivity event). |
| Data Factories                       | ⚠️ WARN       | 9            | Applicability: the file constructs domain payloads          | M2 ×9: six photo rows bypass `createPhotoInsert`, and three EventsSettings files bypass or lack kit builders. |
| Network-First Pattern                | ✅ PASS (n/a) | 0            | Applicability: the file navigates and then reads data       | No reviewed file navigates; network modules are `vi.mock`ed before render. |
| Playwright Utils Adoption            | ✅ PASS (n/a) | 0            | Convention: playwrightUtils (5 of 8 sampled)                | The precondition holds (flag on, package installed), but M9 and L9 apply only to Playwright specs and every reviewed file is Vitest. |
| Pact.js Utils Adoption               | ✅ PASS (n/a) | 0            | Applicability                                               | The flag is on but `@seontechnologies/pactjs-utils` is not installed, and no Pact artifacts are in scope. |
| Explicit Assertions                  | ✅ PASS       | 0            | Absolute                                                    | C3 0, C4 0, H10 0, M6 0. |
| Test Length (≤1000 lines)            | ✅ PASS       | 857          | Absolute                                                    | Largest is `LoveNoteMessage.test.tsx`; H5 0. |
| Test Duration (≤1.5 min)             | ✅ PASS       | not measured | Absolute                                                    | Static read only: no hard waits, no navigation, no real network, and timers are faked. |
| Flakiness Patterns                   | ✅ PASS       | 0            | Absolute + Applicability                                    | H1 0, H2 0, H3 0, H4 0, M6 0. M1 does not apply. |

Rows that fired with no criterion of their own in this table: L1 fragile selector (5) and L7 mixed assertion style (3). M3, M4, M7, H5 and L6 fired 0 times.

**Total Violations**: 0 Critical, 0 High, 9 Medium, 12 Low

**Convention Baseline**: 8 test files sampled outside the review set

Run-level lines:
- `tea_use_pactjs_utils` is true but `@seontechnologies/pactjs-utils` is not installed, so M10 did not exist for this run. Run the `framework` workflow only if contract tests are planned.
- `playwrightUtilsActive` is true, but its rows apply only to Playwright specs and cannot reach Vitest files.
- Step 2 evidence collection (playwright-cli) was skipped: the review set is unit and component tests with no browser flow to trace.

### Convention Baseline Detail

Corpus: **204** tracked test files outside `src/` whose names mark them as tests (`*.spec.*`, `*.test.*`, `*.cy.*`), with fixtures, mocks and testdata directories dropped. They were ranked closest-first by directory distance from the reviewed files, and the closest **40** were kept (distance 5–6). Of those, **8** were read, at index `floor(i × 40 / 8)`:

1. `tests/api/auth-bootstrap-identity.spec.ts`
2. `tests/api/empty-database-error-fallback.spec.ts`
3. `tests/api/interaction-authorization.spec.ts`
4. `tests/api/profile-name-email-ownership.spec.ts`
5. `tests/e2e-archive/home-view.spec.ts`
6. `tests/unit/App.eventsSession.test.tsx`
7. `tests/e2e/auth/bootstrap-notification-order.spec.ts`
8. `tests/e2e/auth/login-kit.spec.ts`

| Key               | Adopted | Status      | Form                                              |
| ----------------- | ------- | ----------- | ------------------------------------------------- |
| `priorityMarkers` | 7 of 8  | established | `[P0]`–`[P2]` in the test name                    |
| `testIds`         | 3 of 8  | emerging    | `getByTestId`                                     |
| `bddNaming`       | 8 of 8  | established | behavior sentence (verb phrase or "should …")     |
| `networkFirst`    | 0 of 8  | absent      | —                                                 |
| `playwrightUtils` | 5 of 8  | established | `log` from `@seontechnologies/playwright-utils`   |
| `dataFactories`   | 4 of 8  | established | `create*` builders (`tests/support/factories/`)   |
| `fixtures`        | 7 of 8  | established | `merged-fixtures` import                          |
| `assertionStyle`  | 7 of 8  | established | `expect` + Vitest/Playwright matchers             |

`home-view.spec.ts` contains only `test.skip()` bodies and no `expect` call, so it does not count toward `assertionStyle`. The 2026-10-01 run counted it, giving 8 of 8 there. Sampling caveat, stated rather than corrected: the distance rule lands mostly on Playwright specs, because the nearest test files outside `src/` sit in `tests/`.

---

## Quality Score Breakdown

```text
Starting Score:          100
Critical Violations:     -0 × 10 = -0
High Violations:         -0 × 5 = -0
Medium Violations:       -9 × 2 = -18
Low Violations:          -12 × 1 = -12

Bonus Points:
  Excellent BDD:         +0
  Comprehensive Fixtures: +0
  Data Factories:        +0
  Network-First:         +0
  Perfect Isolation:     +0
  All Test IDs:          +0
                         --------
Total Bonus:             +0

Raw Deduction Score:     70/100
Score Cap:               89/100 (MEDIUM)
Effective Score:         70/100
Grade:                   C
```

No bonus was earned. Excellent BDD loses to the L5 finding, Fixtures and Data Factories to the M2 findings, and All Test IDs to the L1 and L3 findings. Network-First does not apply because no file navigates. Perfect Isolation is withheld because the isolation worker found state that leaks between tests, even though none of it changes a result.

---

## Critical Issues (Must Fix)

No critical issues detected. ✅

---

## Recommendations (Should Fix)

### 1. Build photo rows with `createPhotoInsert` instead of a double-cast literal

**Severity**: P2 (Medium)
**Location**: `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:35`
**Row**: M2
**Criterion**: Data Factories
**Knowledge Base**: [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)

**Issue Description**:
Six files build a photos row by hand, each with a different subset of columns, and cast it `as unknown as PhotoWithUrls`. The cast hides every missing column (`file_size`, `filename`, `mime_type`, and in two files `user_id` or `created_at`). A component that starts reading one of those columns therefore gets `undefined` in tests and a value in production, and the typecheck cannot warn. `tests/support/factories/photos.ts` exports `createPhotoInsert`, whose own comment says that, given `id` and `created_at`, "it is a whole row as the gallery's read returns it, for a spec that fakes that read". `tests/unit/stores/photosSlice.localCopy.test.ts` already uses it this way.

**Current Code**:

```typescript
// ⚠️ Could be improved (current implementation)
function photo(index: number, isOwn = true): PhotoWithUrls {
  return {
    id: `photo-${index}`,
    user_id: isOwn ? 'me' : 'partner',
    storage_path: `${isOwn ? 'me' : 'partner'}/${index}.jpg`,
    caption: null,
    signedUrl: null,
    isOwn,
    created_at: '2026-09-01T10:00:00.000Z',
  } as unknown as PhotoWithUrls;
}
```

**Recommended Improvement**:

```typescript
// ✅ Better approach (recommended)
import { createPhotoInsert } from '../../../../tests/support/factories/photos';

function photo(index: number, isOwn = true): PhotoWithUrls {
  const owner = isOwn ? 'me' : 'partner';
  return {
    ...createPhotoInsert({
      id: `photo-${index}`,
      user_id: owner,
      storage_path: `${owner}/${index}.jpg`,
      file_size: 68,
      created_at: '2026-09-01T10:00:00.000Z',
    }),
    signedUrl: null,
    isOwn,
  } as PhotoWithUrls;
}
```

(`authServices.test.ts:3` reaches `tests/support` with the same relative form. The remaining cast is a single-step narrowing from the Insert type and no longer hides missing columns.)

**Benefits**:
A schema change to `photos` is then fixed in one factory instead of six literals. The fixtures also stop disagreeing with each other about which columns a photo has.

**Priority**:
P2. No test gives a wrong answer today; this is about drift.

**Related Violations**:
`PhotoGallery.pagination.test.tsx:87`, `PhotoGridItem.recovery.test.tsx:55`, `PhotoImageStates.test.tsx:40`, `PhotoViewer.focus.test.tsx:47`, `src/components/shared/__tests__/photoDialogsA11y.test.tsx:70`. Each is its own M2 finding.

---

### 2. Use the events kit's builders for store results

**Severity**: P2 (Medium)
**Location**: `src/components/Settings/__tests__/EventsSettings.errorIsolation.test.tsx:156`
**Row**: M2
**Criterion**: Data Factories
**Knowledge Base**: [data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)

**Issue Description**:
`errorIsolation` imports `loadOk`, `makeEvent` and `ok` from `eventsSettingsKit.tsx`, then hand-builds a refused write and casts it, although the same kit exports `writeFailure(code, error)`. `EventsSettings.test.tsx` builds the failed-load shape `{ status: 'failure', error }` inline 8 times (`:219`, `:239`, `:342`, `:393`, `:465`, `:473`, `:503`, `:511`) and writes `{ status: 'success' }` twice instead of the `loadOk` it imports. `EventsSettings.session.test.tsx` builds the failed-load shape 5 times (`:131`, `:174`, `:222`, `:232`, `:234`). The kit has no `loadFailure` builder for those two files to use.

**Current Code**:

```typescript
// ⚠️ errorIsolation.test.tsx:156
return { success: false, code: 'offline', error: saveMessage } as EventWriteResult;

// ⚠️ EventsSettings.test.tsx:219 (and seven more)
return { status: 'failure', error: 'Network error' } as const;
```

**Recommended Improvement**:

```typescript
// ✅ eventsSettingsKit.tsx — beside loadOk and writeFailure
export function loadFailure(error: string): EventLoadResult {
  return { status: 'failure', error };
}

// ✅ errorIsolation.test.tsx
return writeFailure('offline', saveMessage);

// ✅ EventsSettings.test.tsx / EventsSettings.session.test.tsx
return loadFailure('Network error');
```

**Benefits**:
The result type is then written down once, in the kit. A change to `EventLoadResult` or `EventWriteFailure` breaks one builder rather than 14 inline literals, and the casts go away.

**Priority**:
P2.

**Related Violations**:
`EventsSettings.test.tsx:219` and `EventsSettings.session.test.tsx:131` are separate M2 findings.

---

### 3. Locate elements by the role or test id they already have

**Severity**: P3 (Low)
**Location**: `src/components/love-notes/__tests__/MessageInput.test.tsx:502`
**Row**: L1
**Criterion**: Test IDs (selector resilience)
**Knowledge Base**: [selector-resilience.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/selector-resilience.md)

**Issue Description**:
Five lookups find an element by its text even though the element has a role or test id that sibling tests in the same file already use:
- `MessageInput.test.tsx:502` (and `:483` for the absence check): the failure message sits inside the `role="alert"` block that `:121` and `:176` query by role.
- `PartnerMoodView.search.test.tsx:122` (and `:144`, `:153`, `:163`): the file uses the `partner-search-empty` test id elsewhere.
- `DisplayNameSetup.test.tsx:338`: the heading is located by role two lines earlier.
- `PhotoGallery.pagination.test.tsx:145` (and `:157`, `:206`, `:295`): `PhotoViewer.tsx:699` renders `data-testid="photo-viewer-position"`.
- `EventCountdown.test.tsx:199` (and `:123`, `:138`, `:200`, `:210`): `CountdownCard` renders `countdown-label`, `countdown-value` and `countdown-description` ids.

**Current Code**:

```typescript
// ⚠️ MessageInput.test.tsx:502
expect(await screen.findByText('Failed to send. Try again.')).toBeInTheDocument();
```

**Recommended Improvement**:

```typescript
// ✅ the role the sibling tests already use, with the copy as the asserted value
expect(await screen.findByRole('alert')).toHaveTextContent('Failed to send. Try again.');
```

**Benefits**:
The element is found the same way throughout the file, and a copy edit then fails one assertion about the copy instead of every lookup.

**Priority**:
P3.

---

### 4. Give class-checked elements a test id

**Severity**: P3 (Low)
**Location**: `src/components/LoginScreen/__tests__/LoginScreen.kit.test.tsx:115`
**Row**: L3
**Criterion**: Test IDs
**Knowledge Base**: [selector-resilience.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/selector-resilience.md)

**Issue Description**:
Each of these elements is located by its rendered text and then asserted on its classes, and none has a role or test id. The "OR" divider in `LoginScreen.kit.test.tsx:115` is an `aria-hidden` div. The character counter in `MessageInput.test.tsx:108` is located by `'955/1000'`. In `LoveNotes.realtimeStatus.test.tsx:125`, the "Connected" line, the partner name and the avatar initial in the partner row are located by text; only the dot has an id. The convention is `emerging` (3 of 8 sampled), so the row is scored one step down, floored at LOW.

**Current Code**:

```typescript
// ⚠️
expect(screen.getByText('OR')).toHaveClass('text-muted', 'text-xs', 'font-semibold');
```

**Recommended Improvement**:

```typescript
// ✅ add data-testid="login-divider" in LoginScreen.tsx, then
expect(screen.getByTestId('login-divider')).toHaveClass('text-muted', 'text-xs', 'font-semibold');
```

**Benefits**:
A styling test then survives a copy change.

**Priority**:
P3. This needs one attribute each in `LoginScreen.tsx`, `MessageInput.tsx` and the partner row.

---

### 5. Name the haptics tests after the behavior

**Severity**: P3 (Low)
**Location**: `src/utils/__tests__/haptics.test.ts:60`
**Row**: L5
**Criterion**: BDD Format
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
`'calls navigator.vibrate with 50ms when supported'` (and the names at `:88` and `:114`) state the platform call rather than what the user gets.

**Current Code**:

```typescript
// ⚠️
it('calls navigator.vibrate with 50ms when supported', () => {
```

**Recommended Improvement**:

```typescript
// ✅
it('vibrates once for 50ms on a mood save', () => {
```

**Priority**:
P3. This is a rename only.

---

### 6. One matcher per check within a file

**Severity**: P3 (Low)
**Location**: `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx:173`
**Row**: L7
**Criterion**: Explicit Assertions (assertion style)
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Issue Description**:
Each of these files checks the same thing two different ways:
- `PhotoGallery.kit.test.tsx:164-181`: `className).toContain(...)` and `toHaveClass(...)` in the same test. A `className` substring check also passes on a partial class name, so `'h-5'` matches `'h-50'`.
- `kitSurfaces.test.tsx:113-114`: the same two styles on the same toast element.
- `OwnDisplayName.test.tsx:141`: `toHaveTextContent('Partner Name')`, a substring match, while every other name check in the file reads `.textContent).toBe(...)`. The comment at `:85-86` explains why the file avoids the substring matcher.

**Current Code**:

```typescript
// ⚠️ PhotoGallery.kit.test.tsx
expect(own.className).toContain('bg-fill');
expect(own.className).toContain('h-5');
// ...
expect(ownText).toHaveClass('sr-only');
```

**Recommended Improvement**:

```typescript
// ✅
expect(own).toHaveClass('bg-fill', 'text-white', 'h-5', 'w-5', 'left-1.5', 'bottom-1.5');
expect(ownText).toHaveClass('sr-only');
```

**Benefits**:
`toHaveClass` matches whole class tokens and reports every missing class at once.

**Priority**:
P3.

---

## Best Practices Found

### 1. Fake only what the test measures, and bridge user-event when `setTimeout` must be faked

**Location**: `src/components/PhotoUpload/__tests__/PhotoUpload.autoClose.test.tsx`
**Pattern**: Controlled clock with user-event
**Knowledge Base**: [timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md)

**Why This Is Good**:
It passes `userEvent.setup({ advanceTimers: vi.advanceTimersByTime })` and stubs the `jest` global, so Testing Library's internal `setTimeout(0)` advances on the faked clock. That avoids both a hard wait and a hang.

**Use as Reference**:
This file is the template AGENTS.md points to for any test that has to fake `setTimeout`.

### 2. Pinned negative-offset time zone

**Location**: `vitest.config.ts` (`env.TZ = 'America/New_York'`)
**Pattern**: Make a whole bug class visible
**Knowledge Base**: [timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md)

**Why This Is Good**:
Under UTC, the UTC-midnight date-only parse bug and the correct `parseEventDate` produce the same day, so a regression would pass on a UTC runner. Under this zone the bug shows the previous day and the assertions fail.

### 3. Raw event dispatches justified on the line

**Location**: across `src/**/__tests__` (every `fireEvent` call)
**Pattern**: User-level interaction by default
**Knowledge Base**: [test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)

**Why This Is Good**:
Every remaining raw dispatch either says on its own line why user-event cannot produce the state, or is a connectivity event rather than a user action. That keeps M5 at zero without banning raw dispatch.

---

## Test File Analysis

### File Metadata

- **File Path**: `src/` (78 files; see Reviewed Files)
- **File Size**: 21,981 lines in total; the largest is 857 lines (`LoveNoteMessage.test.tsx`) and the smallest 42 (`fieldFontSize.test.ts`)
- **Test Framework**: Vitest 5 + Testing Library (happy-dom)
- **Language**: TypeScript

### Test Structure

- **Describe Blocks**: 201 (grep of `describe(` across the 78 files)
- **Test Cases (it/test)**: 842 `it`/`test` declarations (grep at line start; an `.each` table counts once, so executed cases are higher)
- **Average Test Length**: ~26 lines per declaration (21,981 / 842, including setup)
- **Fixtures Used**: local kits (`eventsSettingsKit.tsx`, `fakePhotoStore`, shared store doubles); no Playwright fixtures
- **Data Factories Used**: `makeEvent`, `writeFailure`, `loadOk` (events kit), plus local builders; `createPhotoInsert` is not used under `src/`

### Test Scope

- **Test IDs**: not used under `src/`
- **Priority Distribution**:
  - P0 (Critical): 0 tests
  - P1 (High): 0 tests
  - P2 (Medium): 2 tests (`EventsSettings.errorIsolation.test.tsx`)
  - P3 (Low): 0 tests
  - Unknown: 840 declarations

### Assertions Analysis

- **Total Assertions**: 2,384 `expect(` calls (grep)
- **Assertions per Test**: ~2.8 per declaration (2,384 / 842)
- **Assertion Types**: `expect` with Vitest and jest-dom matchers (`toBe`, `toEqual`, `toHaveBeenCalledWith`, `toHaveClass`, `toHaveTextContent`, `toBeInTheDocument`, `resolves`/`rejects`)

---

## Context and Integration

### What the Context Said

No context was supplied, so nothing here checked the tests against a requirement. This run was invoked as `create src/` from a subagent, with no user available to name a story or test design. The verdict covers how the tests are built, not whether they match a requirement.

### Related Artifacts

None.

---

## Knowledge Base References

This review consulted the following knowledge base fragments:

- **[test-quality.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-quality.md)** - Definition of Done for tests
- **[data-factories.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/data-factories.md)** - Factory functions with overrides
- **[test-levels-framework.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-levels-framework.md)** - Unit vs component vs E2E appropriateness
- **[selective-testing.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/selective-testing.md)** - Priority tags and selection
- **[test-healing-patterns.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/test-healing-patterns.md)** - Failure signatures
- **[selector-resilience.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/selector-resilience.md)** - Selector hierarchy
- **[timing-debugging.md](../../../.claude/skills/bmad-testarch-test-review/resources/knowledge/timing-debugging.md)** - Live-clock fixtures, unawaited promises
- **[criteria-registry.md](../../../.claude/skills/bmad-testarch-test-review/steps-c/criteria-registry.md)** - Rows, severities and gates

For coverage mapping, consult `trace` workflow outputs.

---

## Next Steps

### Immediate Actions (Before Merge)

None required. The verdict is Approve with Comments.

### Follow-up Actions (Future PRs)

1. **Move the six photo fixtures onto `createPhotoInsert`** (Recommendation 1)
   - Priority: P2
   - Target: backlog
2. **Add `loadFailure` to `eventsSettingsKit.tsx` and use `writeFailure`/`loadOk` where they are bypassed** (Recommendation 2)
   - Priority: P2
   - Target: backlog
3. **Selector, naming and matcher cleanups** (Recommendations 3–6)
   - Priority: P3
   - Target: backlog
4. **Add a positive control to `usePartnerLinkListener.test.ts:84`** (Advisory)
   - Priority: P3
   - Target: backlog

### Re-Review Needed?

✅ No re-review needed. The findings can be addressed in follow-up PRs.

---

## Decision

**Recommendation**: Approve with Comments

**Rationale**:
No finding can make a test pass while the behavior is broken: there are no Critical or High findings, and the effective score is 70, so the computed verdict is Approve with Comments. The MEDIUM findings concern drift: hand-built test data that the type checker cannot see past, in files where a factory or kit builder already exists. The LOW findings are selector, naming and matcher consistency.

> Test quality is acceptable with 70/100 score. The data-factory recommendations should be addressed but don't block merge. No critical issues; the improvements would make fixtures follow schema changes automatically.

---

## Appendix

### Violation Summary by Location

| Location                                         | Severity | Criterion          | Issue                                                     | Fix                                   |
| ------------------------------------------------ | -------- | ------------------ | --------------------------------------------------------- | ------------------------------------- |
| `PhotoGallery.kit.test.tsx:35`                   | P2       | M2 Data Factories  | Partial photo row, double cast                            | `createPhotoInsert` + `signedUrl/isOwn` |
| `PhotoGallery.pagination.test.tsx:87`            | P2       | M2 Data Factories  | Partial photo row, double cast                            | `createPhotoInsert`                   |
| `PhotoGridItem.recovery.test.tsx:55`             | P2       | M2 Data Factories  | Partial photo row, double cast                            | `createPhotoInsert`                   |
| `PhotoImageStates.test.tsx:40`                   | P2       | M2 Data Factories  | Partial photo row, double cast                            | `createPhotoInsert`                   |
| `PhotoViewer.focus.test.tsx:47`                  | P2       | M2 Data Factories  | Partial photo row (no `user_id`/`created_at`)             | `createPhotoInsert`                   |
| `photoDialogsA11y.test.tsx:70`                   | P2       | M2 Data Factories  | Partial photo row (no `user_id`)                          | `createPhotoInsert`                   |
| `EventsSettings.errorIsolation.test.tsx:156`     | P2       | M2 Data Factories  | Hand-built write failure                                  | `writeFailure('offline', …)`          |
| `EventsSettings.test.tsx:219`                    | P2       | M2 Data Factories  | Failed-load shape inline ×8, success ×2                   | `loadFailure`, `loadOk`               |
| `EventsSettings.session.test.tsx:131`            | P2       | M2 Data Factories  | Failed-load shape inline ×5                               | `loadFailure`                         |
| `MessageInput.test.tsx:502`                      | P3       | L1 Selector        | Alert located by copy                                     | `findByRole('alert')`                 |
| `PartnerMoodView.search.test.tsx:122`            | P3       | L1 Selector        | Absence checked by copy                                   | `queryByTestId('partner-search-empty')` |
| `DisplayNameSetup.test.tsx:338`                  | P3       | L1 Selector        | Heading copy located by text                              | Assert on the role-located heading    |
| `PhotoGallery.pagination.test.tsx:145`           | P3       | L1 Selector        | Position line located by text                             | `getByTestId('photo-viewer-position')` |
| `EventCountdown.test.tsx:199`                    | P3       | L1 Selector        | Card parts located by text                                | `countdown-*` test ids                |
| `LoginScreen.kit.test.tsx:115`                   | P3       | L3 Test IDs        | Divider located by text, class-checked                    | Add `login-divider` id                |
| `MessageInput.test.tsx:108`                      | P3       | L3 Test IDs        | Counter located by text, class-checked                    | Add `message-input-counter` id        |
| `LoveNotes.realtimeStatus.test.tsx:125`          | P3       | L3 Test IDs        | Partner-row parts located by text                         | Add ids for status/name/avatar        |
| `haptics.test.ts:60`                             | P3       | L5 BDD Format      | Name states `navigator.vibrate` call                      | Name the behavior                     |
| `OwnDisplayName.test.tsx:141`                    | P3       | L7 Assertion style | Substring matcher where the file mandates exact           | `.textContent).toBe(...)`             |
| `PhotoGallery.kit.test.tsx:173`                  | P3       | L7 Assertion style | `className.toContain` mixed with `toHaveClass`            | `toHaveClass` throughout              |
| `kitSurfaces.test.tsx:114`                       | P3       | L7 Assertion style | `className.toContain` mixed with `toHaveClass`            | Fold into `toHaveClass`               |

### Quality Trends

| Review Date | Score  | Grade | Critical Issues | Trend |
| ----------- | ------ | ----- | --------------- | ----- |
| 2026-10-01  | 79/100 | C     | 0               | —     |
| 2026-10-03  | 70/100 | C     | 0               | ⬇️ Declined (scoring, not code) |

Read this trend with care. All 9 findings from 2026-10-01 were fixed in #386, including the only HIGH. Every finding in this run is in code that predates that review: since then, `PhotoGallery.kit.test.tsx` has changed by 4 lines and the other five photo files not at all. The lower score comes from this run's maintainability worker applying the registry's "a factory for that shape already exists in the repo and the file bypasses it" clause to `createPhotoInsert` and the events kit, which the earlier run did not. That is variance between reviewers, not regression. The raw score fell from 86 to 70, but the effective score fell only 9 points, because the earlier run had a HIGH cap of 79 and this one does not.

---

## Review Metadata

**Generated By**: BMad TEA Agent (Test Architect)
**Workflow**: testarch-test-review v5.0
**Review ID**: test-review-target-src-20261003
**Timestamp**: 2026-10-03 17:40:27 UTC (run id `2026-10-03T17-40-27-000Z`)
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
