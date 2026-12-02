---
workflowType: 'testarch-test-review'
runScope: 'target'
runKey: 'target-src'
workflowStatus: 'completed'
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03-quality-evaluation', 'step-03f-aggregate-scores', 'step-04-generate-report']
lastStep: 'step-04-generate-report'
lastSaved: '2026-10-29'
inputDocuments:
  - '.claude/skills/bmod-tea/knowledge/test-quality.md'
  - '.claude/skills/bmod-tea/knowledge/data-factories.md'
  - '.claude/skills/bmod-tea/knowledge/test-levels-framework.md'
  - '.claude/skills/bmod-tea/knowledge/selective-testing.md'
  - '.claude/skills/bmod-tea/knowledge/test-healing-patterns.md'
  - '.claude/skills/bmod-tea/knowledge/selector-resilience.md'
  - '.claude/skills/bmod-tea/knowledge/timing-debugging.md'
---

# Test Quality Review: src/

**Quality Score**: 81/100 (B - Good)
**Raw Deduction Score**: 81/100
**Score Cap**: 89/100
**Score Override Rule**: Highest severity MEDIUM caps effective score at 89: min(raw deduction score 81, 89) = 81.
**Review Date**: 2026-10-29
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

✅ No test in the 78 files is skipped or focused, uses a hard wait, or has an assertion that can be skipped, swallowed or never reached.

✅ Expiries, cooldowns, countdowns and day boundaries are pinned with fake timers or `setSystemTime`, never derived from the live clock.

✅ No test depends on another's leftovers. Every mutated mock, store, timer and global is either reset per test or never read by a later test.

### Advisory Observations

ℹ️ Eight raw dispatches model events `user-event` cannot produce, and each carries its reason on the line: the poke animation ending on its own (`PokeKissInterface.test.tsx:378`, `:398`), two activations before React commits (`EventsSettings.addEdit.test.tsx:403`, `EventsSettings.delete.test.tsx:244`, `EventsSettings.reconciliation.test.tsx:295`), an activation that never takes focus (`EventsSettings.pagination.test.tsx:380`), a submit inside one microtask (`EventsSettings.reconciliation.test.tsx:231`), and a submit with no submit button (`EventsSettings.reconciliation.test.tsx:250`). The three double-activation sites repeat one construction that could live in a single documented `eventsSettingsKit.tsx` helper.

ℹ️ `src/hooks/__tests__/usePartnerLinkListener.test.ts:66` wraps a negative assertion in `waitFor`, which passes on its first poll and so waits for nothing.

ℹ️ `src/utils/__tests__/backgroundSync.test.ts:261` and `src/hooks/__tests__/useNetworkStatus.test.ts:150-151` assert `removeEventListener` with `expect.any(Function)`, so a cleanup that removed the wrong listener would still pass. Compare against the handler that was added.

ℹ️ `src/components/shared/__tests__/fieldFontSize.test.ts:33` resolves its input from `process.cwd()`, so it only passes when run from the repository root.

ℹ️ `src/utils/__tests__/backgroundSync.test.ts:88` replaces the global `window` in `beforeEach` and never restores it.

ℹ️ `src/components/shared/__tests__/kitDialogs.test.tsx:97` writes an anniversary into the real store with no rollback.

ℹ️ `PhotoUpload.*.test.tsx` and `photoDialogsA11y.test.tsx` reassign `URL.createObjectURL` instead of spying on it, so the global `restoreMocks` never puts it back.

ℹ️ `src/utils/__tests__/haptics.test.ts:21` branches in `beforeEach` on whether an earlier test left `navigator.vibrate` set; the tests restore it inline rather than in a `finally`.

ℹ️ The hoisted Supabase mock block is copied verbatim into five `useRealtimeMessages.*.test.ts` files, and the store double is re-declared in nine `EventsSettings.*.test.tsx` files although `eventsSettingsKit.tsx` exists.

ℹ️ `src/components/love-notes/__tests__/ImagePreview.test.tsx:83` says the estimate is 500KB while line 84 asserts `~512.0 KB`.

ℹ️ `src/hooks/__tests__/useRealtimeMessages.retry.test.ts:212-214` restates `1000`, `30000` and a `+100` slack that `useRealtimeMessages.closes.test.ts` already names as `BASE_BACKOFF_MS`, `BACKOFF_CAP_MS` and `TIMER_SLACK_MS`.

### Summary

The `src/` tests are sound where it matters most: nothing that decides whether a test can fail or fails at random was found, so determinism, isolation and performance are clean. What remains is maintainability work worth doing but not blocking: inline payloads that a builder or an existing factory should own, two raw submits that a real click could replace, and locators that read copy instead of a test id or role.

---

## Quality Criteria Assessment

| Criterion                            | Status          | Violations | Basis                                                                            | Notes                                                    |
| ------------------------------------ | --------------- | ---------- | -------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Test IDs                             | ⚠️ WARN         | 5          | Convention: testIds (3 of 8 sampled)                                             | Emerging convention, stepped to LOW; text lookups remain |
| Disabled or Focused Tests            | ✅ PASS         | 0          | Absolute                                                                         | No `.skip`, `.only`, `.todo`, `xit` or `fit`             |
| Hard Waits (sleep, waitForTimeout)   | ✅ PASS         | 0          | Absolute                                                                         | Delays use fake timers or condition waits                |
| Determinism (assertions always run)  | ✅ PASS         | 0          | Absolute + Applicability: the file builds or asserts a time-bounded value        | Time boundaries pinned                                   |
| Isolation (cleanup, no shared state) | ✅ PASS         | 0          | Absolute                                                                         | Hygiene gaps listed as advisories only                   |
| Fixture Patterns                     | ⚠️ WARN         | 5          | Applicability: the file constructs domain payloads; `user-event` is a dependency | 2 raw submits, 3 repeated payloads                       |
| Data Factories                       | ⚠️ WARN         | 3          | Applicability: the file constructs domain payloads                               | One bypasses `createPartnerRequestRow`                   |
| Explicit Assertions                  | ✅ PASS         | 0          | Absolute                                                                         | Type checks always sit beside value checks               |
| Test Length (≤1000 lines)            | ✅ PASS         | 0          | Absolute                                                                         | 862 lines (largest file)                                 |
| Test Duration (≤1.5 min)             | ➖ Not measured | -          | Not measured                                                                     | A static read cannot time a run                          |
| Flakiness Patterns                   | ✅ PASS         | 0          | Absolute + Applicability                                                         | No unawaited async, races or order dependence            |

**Total Violations**: 0 Critical, 0 High, 5 Medium, 9 Low

**Convention Baseline**: 8 test files sampled outside the review set

---

## Quality Score Breakdown

```text
Starting Score:          100
Critical Violations:     -0 × 10 = -0
High Violations:         -0 × 5 = -0
Medium Violations:       -5 × 2 = -10
Low Violations:          -9 × 1 = -9

Bonus Points:
  Comprehensive Fixtures: +0
  Data Factories:        +0
  Network-First:         +0
  Perfect Isolation:     +0
  All Test IDs:          +0
                         --------
Total Bonus:             +0

Raw Deduction Score:     81/100
Score Cap:               89/100 (MEDIUM)
Effective Score:         81/100
Grade:                   B
```

---

## Critical Issues (Must Fix)

No critical issues detected. ✅

---

## Recommendations (Should Fix)

### 1. Raw form submit in the display-name helper

**Severity**: P2 (Medium)
**Location**: `src/components/DisplayNameSetup/__tests__/DisplayNameSetup.test.tsx:90`
**Row**: M5

**Issue**: `submitPastNativeValidation` calls `fireEvent.submit` to get past the native `required`/`minLength` check, so the two tests that use it never go through the real submit sequence.

**Fix**: Type `'ab '`, which passes the native `minLength={3}` and fails the component's trimmed 3-30 rule, then submit with `user.click`; the error, ring and no-network assertions stay as they are.

### 2. Raw submit to get past happy-dom's minLength

**Severity**: P2 (Medium)
**Location**: `src/components/shared/__tests__/kitSurfaces.test.tsx:409`
**Row**: M5

**Issue**: `fireEvent.submit` on `display-name-form` works around happy-dom applying `minLength` to a prefilled 2-character name, so the click-driven submit is never exercised.

**Fix**: Prefill a name that passes native `minLength` but fails the component's rule, then `user.click` the submit button.

### 3. Anniversary payload built inline three times

**Severity**: P2 (Medium)
**Location**: `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx:120`
**Row**: M2

**Issue**: `{ id, date, label }` anniversaries are constructed inline at lines 120, 234 and 255, so a schema change means editing every site.

**Fix**: Add an `anniversary(id, date, label)` builder at the top of the file (or in `tests/support/factories/`) and use it at all three sites.

### 4. Auth user payload built inline six times

**Severity**: P2 (Medium)
**Location**: `src/components/love-notes/__tests__/OwnDisplayName.test.tsx:118`
**Row**: M2

**Issue**: `{ id: 'user-a', email: ... }` is rebuilt at lines 118, 135, 141, 151, 207 and 226, which hides which field each case actually changes.

**Fix**: Extract `authUser(overrides)` and pass only the field each case varies (`email: null`, `user_metadata`).

### 5. Local request builder duplicates an existing factory

**Severity**: P2 (Medium)
**Location**: `src/components/PartnerMoodView/__tests__/PartnerMoodView.requests.test.tsx:19`
**Row**: M2

**Issue**: `request()` re-declares every partner-request column that `createPartnerRequestRow` in `tests/support/factories/partner-requests.ts` already builds; the only difference is `status`.

**Fix**: Build rows as `{ ...createPartnerRequestRow(overrides), status: 'pending' }`, or give the factory an optional `status`.

### 6. Summary read by copy although a test id exists

**Severity**: P3 (Low)
**Location**: `src/components/MoodTracker/__tests__/moodArrayGuards.test.tsx:591`
**Row**: L1

**Issue**: `getByText(/^Selected:/)` locates the summary by presentation text, but `MoodTracker.tsx:438` renders `data-testid="mood-selected-summary"` on that span.

**Fix**: Use `screen.getByTestId('mood-selected-summary').textContent`.

### 7. Textarea located by placeholder copy

**Severity**: P3 (Low)
**Location**: `src/components/love-notes/__tests__/MessageInput.test.tsx:74`
**Row**: L1

**Issue**: `getByPlaceholderText(...)` at lines 74 and 214 breaks on a copy change, while `getByRole('textbox')` is already used elsewhere in the file.

**Fix**: Locate with `getByRole('textbox')` and assert the placeholder with `toHaveAttribute('placeholder', ...)`.

### 8. Timestamp labels looked up by text

**Severity**: P3 (Low)
**Location**: `src/components/InteractionHistory/__tests__/InteractionHistory.test.tsx:92`
**Row**: L3

**Issue**: Lines 92-131 find labels with `getByText` inside the test-id row, with neither a test id nor a role. The test-id convention is emerging (3 of 8 sampled files) and not yet house-wide.

**Fix**: Assert on the row directly: `expect(row).toHaveTextContent('Yesterday')`.

### 9. Month summary located by copy

**Severity**: P3 (Low)
**Location**: `src/components/MoodHistory/__tests__/MoodHistoryCalendar.storeReload.test.tsx:69`
**Row**: L3

**Issue**: `'1 mood logged this month'` is found by text at lines 69, 75, 96, 103 and 111, and the footer carries no test id.

**Fix**: Add a `data-testid` to the calendar footer summary and assert its text.

### 10. Header date located by text

**Severity**: P3 (Low)
**Location**: `src/components/MoodTracker/__tests__/MoodTracker.todayLabel.test.tsx:114`
**Row**: L3

**Issue**: `getByText('Tuesday, September 22')` at lines 114 and 122 has no stable locator behind it.

**Fix**: Give the subtitle `<p>` at `MoodTracker.tsx:297` a test id and assert `toHaveTextContent` on it.

### 11. Request names looked up by text

**Severity**: P3 (Low)
**Location**: `src/components/PartnerMoodView/__tests__/PartnerMoodView.requests.test.tsx:75`
**Row**: L3

**Issue**: Names are found with `getByText` inside the list test ids at lines 75, 76 and 78.

**Fix**: Assert `expect(list).toHaveTextContent('Harper')`, or add per-request test ids.

### 12. In-flight search state located by copy

**Severity**: P3 (Low)
**Location**: `src/components/PartnerMoodView/__tests__/PartnerMoodView.search.test.tsx:175`
**Row**: L3

**Issue**: `getByText('Searching...')` targets a paragraph (`PartnerMoodView.tsx:492`) with no test id or role.

**Fix**: Add `role="status"` or a `data-testid` to that paragraph and locate by it.

### 13. Unnamed selection haptic duration

**Severity**: P3 (Low)
**Location**: `src/components/love-notes/__tests__/MessageInput.test.tsx:197`
**Row**: L6

**Issue**: `toHaveBeenCalledWith(30)` asserts a bare number while the error pattern beside it is named `ERROR_HAPTIC` (line 59).

**Fix**: Name it next to `ERROR_HAPTIC`, e.g. `const SELECTION_HAPTIC_MS = 30`.

### 14. Unnamed success haptic duration

**Severity**: P3 (Low)
**Location**: `src/components/love-notes/__tests__/MessageInput.test.tsx:429`
**Row**: L6

**Issue**: `toHaveBeenCalledWith(50)` carries no name or comment.

**Fix**: Name it, e.g. `const SUCCESS_HAPTIC_MS = 50`.

---

## Decision

**Recommendation**: Approve with Comments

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
