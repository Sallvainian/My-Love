---
workflowType: 'testarch-test-review'
runScope: 'target'
runKey: 'target-tests'
workflowStatus: 'completed'
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03-quality-evaluation', 'step-03f-aggregate-scores', 'step-04-generate-report']
lastStep: 'step-04-generate-report'
lastSaved: '2026-12-02'
inputDocuments:
  - _bmad/config.toml
  - _bmad/custom/config.user.toml
  - package.json
  - playwright.config.ts
  - .claude/skills/bmad-tea-test-review/steps-c/criteria-registry.md
  - .claude/skills/bmod-tea/knowledge/test-quality.md
  - .claude/skills/bmod-tea/knowledge/timing-debugging.md
  - .claude/skills/bmod-tea/knowledge/test-healing-patterns.md
  - .claude/skills/bmod-tea/knowledge/recurse.md
  - .claude/skills/bmod-tea/knowledge/data-factories.md
  - .claude/skills/bmod-tea/knowledge/auth-session.md
  - .claude/skills/bmod-tea/knowledge/fixtures-composition.md
  - .claude/skills/bmod-tea/knowledge/network-error-monitor.md
  - .claude/skills/bmod-tea/knowledge/playwright-utils-mandate.md
  - .claude/skills/bmod-tea/knowledge/overview.md
  - .claude/skills/bmod-tea/knowledge/api-request.md
  - .claude/skills/bmod-tea/knowledge/intercept-network-call.md
  - .claude/skills/bmod-tea/knowledge/log.md
  - .claude/skills/bmod-tea/knowledge/selective-testing.md
  - .claude/skills/bmod-tea/knowledge/test-levels-framework.md
  - .claude/skills/bmod-tea/knowledge/selector-resilience.md
  - .claude/skills/bmod-tea/knowledge/file-utils.md
  - .claude/skills/bmod-tea/knowledge/network-recorder.md
  - .claude/skills/bmod-tea/knowledge/burn-in.md
---

# Test Quality Review: tests/api + tests/integration

**Quality Score**: 36/100 (F - Critical Issues)
**Raw Deduction Score**: 36/100
**Score Cap**: 79/100
**Score Override Rule**: Highest severity HIGH caps effective score at 79: min(raw deduction score 36, 79) = 36.
**Review Date**: 2026-12-02
**Review Mode**: full-file
**Reviewer**: Sallvainian (run by Claude Fable 5.2)

---

Note: This review audits existing tests; it does not generate tests.
Coverage mapping and coverage gates are out of scope here. Use `trace` for coverage decisions.

## Executive Summary

**Overall Assessment**: Critical Issues

**Recommendation**: Request Changes
**Verdict Rule**: Critical = 0 and High > 0 => Request Changes (7 High).

**Context Basis**: none

**Context Waivers Applied**: 0

**Execution Mode**: subagent

### Key Strengths

✅ No hard waits, no disabled or focused tests, no shared state between tests and no unawaited calls in any of the 31 files.
✅ 23 of the 31 files have no finding, including all four under `tests/integration`.
✅ All 97 test declarations carry a priority marker, and no file exceeds 780 lines.

### Advisory Observations

ℹ️ `tests/api/push-daily-nudge-held.spec.ts` lines 178, 189, 190, 207 and 235 call `release_held_daily_nudges` and never check the result. If the call failed, the "nothing was sent" assertions after it would pass without the release having run. Lines 154-155 in the same file check `.error`.
ℹ️ Teardown that puts shared rows back does not check whether it worked: `tests/api/push-love-note-trigger.spec.ts:277` (the one global sender URL) and `tests/api/push-partner-activity-trigger.spec.ts:289-293` (the pool pair's dates and birthday). supabase-js returns `{ error }` and does not throw.
ℹ️ `awaitRequests` in `tests/support/helpers/push-requests.ts:62` wraps a bare `expect.poll`, and `postToSender` in the same file a raw `fetch`. Moving `awaitRequests` onto `recurseUntil` fixes every caller and gives the two trigger specs a ready replacement for their thirteen bare polls.
ℹ️ `tests/api/push-partner-activity-trigger.spec.ts:395-418` declares its own `createParty`, `Party` and `registerDevice`, which `tests/support/helpers/push-requests.ts:143-164` already exports.
ℹ️ The test-design id `DE.5-API-004` names two different tests: `tests/api/events-wire-contract.spec.ts:330` and `tests/api/events-write-wire-shape.spec.ts:237`.
ℹ️ The header of `tests/api/events-write-wire-shape.spec.ts` lists four ids, then says "Those three IDs are new" and records "3 passed"; the file holds four tests.

### Summary

The verdict is Request Changes because seven assertions in four push and streak specs can pass while the behaviour is wrong: four are skipped or chosen by the server's own answer, one compares an expiry only with the live clock, and two accept any error as a refusal. The rest of the deductions are upkeep costs in eight push specs: tests that cover several rules at once, polling and payloads written by hand where a shared helper exists, and three unnamed values. The score adds up findings across all 31 files, and 23 of them have none. No story or test design was supplied, so the tests were judged against the rubric alone.

---

## Quality Criteria Assessment

| Criterion                            | Status          | Violations | Basis                                                | Notes                                                              |
| ------------------------------------ | --------------- | ---------- | ---------------------------------------------------- | ------------------------------------------------------------------ |
| Priority Markers (P0/P1/P2/P3)       | ✅ PASS         | 0          | Convention: priorityMarkers (7 of 8 sampled)         | All 97 test declarations carry `[P#]`                              |
| Disabled or Focused Tests            | ✅ PASS         | 0          | Absolute                                             | One conditional skip, with its reason recorded                     |
| Hard Waits (sleep, waitForTimeout)   | ✅ PASS         | 0          | Absolute                                             | Every wait polls a condition                                       |
| Determinism (assertions always run)  | ❌ FAIL         | 5          | Absolute + Applicability                             | Four conditional assertions, one live-clock bound                  |
| Isolation (cleanup, no shared state) | ✅ PASS         | 0          | Absolute                                             | Every shared row written has a reset                               |
| Data Factories                       | ⚠️ WARN         | 2          | Applicability: the file constructs domain payloads   | Insert rows repeated inline in two push specs                      |
| Playwright Utils Adoption            | ⚠️ WARN         | 3          | Convention: playwrightUtils (5 of 8 sampled)         | Bare `expect.poll` in two files, one raw `fetch`                   |
| Explicit Assertions                  | ❌ FAIL         | 2          | Absolute                                             | Refusals asserted only as a non-null error                         |
| Test Length (≤1000 lines)            | ✅ PASS         | 0          | Absolute                                             | Longest file 780 lines; 7,397 lines in all                         |
| Test Duration (≤1.5 min)             | ➖ Not measured | -          | Not measured                                         | A static read cannot time a run                                    |
| Flakiness Patterns                   | ❌ FAIL         | 5          | Absolute + Applicability                             | The five Determinism findings; no hard wait or unawaited call      |

**Total Violations**: 0 Critical, 7 High, 13 Medium, 3 Low

**Convention Baseline**: 8 test files sampled outside the review set

---

## Quality Score Breakdown

```text
Starting Score:          100
Critical Violations:     -0 × 10 = -0
High Violations:         -7 × 5 = -35
Medium Violations:       -13 × 2 = -26
Low Violations:          -3 × 1 = -3

Bonus Points:
  Comprehensive Fixtures: +0
  Data Factories:        +0
  Network-First:         +0
  Perfect Isolation:     +0
  All Test IDs:          +0
                         --------
Total Bonus:             +0

Raw Deduction Score:     36/100
Score Cap:               79/100 (HIGH)
Effective Score:         36/100
Grade:                   F
```

---

## Critical Issues (Must Fix)

No critical issues detected. ✅

---

## Recommendations (Should Fix)

### 1. A nudge's push is checked only when the server says it was not held

**Severity**: P1 (High)
**Location**: `tests/api/push-daily-nudge.spec.ts:117`
**Row**: H3

**Issue**: The test branches on `rows[0].held`, which the server sets from the clock (held when the nudge arrives before 08:00 on the partner's clock). The held path expects no push and the other path expects two. A run before 08:00 never checks that a nudge pushes the partner, and a regression that holds every nudge passes at any hour.

**Fix**: Record the nudge through `record_daily_nudge(viewer, day_id, source, at)` with an instant after the partner's 08:00, as `push-daily-nudge-held.spec.ts` does. Assert `rows[0].held` is `false`, then assert the two push rows with no branch. Keep `send_daily_nudge` for the refusal rules (DQ010, DQ007, 22023), which do not depend on the hour.

---

### 2. The closing instant is compared only with the live clock

**Severity**: P1 (High)
**Location**: `tests/api/push-daily-nudge.spec.ts:110`
**Row**: H2

**Issue**: `closes_at`, the instant the question stops taking nudges, is asserted only to be later than `Date.now()`. The server computes it as the midnight that ends the day in the partner's zone (UTC with no stored zone), so the exact instant is known. A value in the wrong zone, or a day late, still passes.

**Fix**: Store the partner's zone for the throwaway pair, as the Kathmandu specs do with `storeZone`, and assert `closes_at` equals the midnight after the seeded day in that zone. `waitClearOfDailyTurns` already keeps the seeded day stable for the test.

---

### 3. The column check is skipped when the account has no saved row

**Severity**: P1 (High)
**Location**: `tests/api/push-preferences-old-build.spec.ts:39`
**Row**: H3

**Issue**: `if (read.data)` with no `else` guards the only check of the twelve column names on the old build's first read. When the pool account has no `push_preferences` row, that step asserts only that the read returned no error.

**Fix**: Make the starting state known instead of branching on it: upsert the row before the first read (or delete it and assert `read.data` is `null`), then assert `Object.keys(read.data!).sort()` equals the twelve columns with no `if`.

---

### 4. Each calendar day's expected state is chosen from the server's own answer

**Severity**: P1 (High)
**Location**: `tests/api/couple-streak-old-build.spec.ts:62`
**Row**: H3

**Issue**: The loop decides between "upcoming" and "done, missed or open" by comparing `entry.day` with `today`, and `today` is `week[6].day` from the same answer. Nothing ties that date to the real one, so an answer whose viewer date is a day off moves the split with it and still passes.

**Fix**: Compute the viewer's expected date outside the answer (the stored zone from `user_time_zones`, UTC with no row, read after `waitClearOfDailyTurns`) and assert `week[6].day` equals it. Then compare the upcoming flags as one array: `expect(calendar.map((e) => e.state === 'upcoming')).toEqual(calendar.map((_, i) => i > weekday(expectedToday)))`.

---

### 5. The state comparison is skipped for any day with no match

**Severity**: P1 (High)
**Location**: `tests/api/couple-streak-old-build.spec.ts:72`
**Row**: H3

**Issue**: `if (same) expect(same.state).toBe(entry.state)` has no `else`, and nothing asserts how many days were compared. The earlier assertions fix which dates overlap today, so the risk is small, but the guard alone decides how many comparisons run.

**Fix**: Assert the overlap, then compare it whole: take the week entries whose day is in the calendar, assert there are `weekday(today) + 1` of them, and `expect` their states to equal the calendar's states for the same days in one `toEqual`.

---

### 6. Two refusals are asserted only as "some error"

**Severity**: P1 (High)
**Location**: `tests/api/push-love-note-trigger.spec.ts:422`
**Row**: H10

**Issue**: `expect(forge.error).not.toBeNull()` passes on any error: a network failure, a renamed column, or a refusal for another reason. Line 433 (`del.error`, the owner deleting its own row) has the same shape and no read after it showing the row is still there. Other specs in this folder assert the exact error code of a refusal.

**Fix**: Assert the code each refusal carries, through the constants in `tests/support/sqlstate.ts` (for example `expect(forge.error?.code).toBe(INSUFFICIENT_PRIVILEGE)`), and after the delete at line 433 read the row with `supabaseAdmin` and assert it still exists.

---

### 7. The read-marker refusals are asserted only as "some error"

**Severity**: P1 (High)
**Location**: `tests/api/push-love-note-trigger.spec.ts:521`
**Row**: H10

**Issue**: `expect(forge.error).not.toBeNull()` is the only check that no client can write `love_notes_read_markers`, and no read confirms the marker was left alone. Line 523 (`count.error` from `unread_love_note_count`) has the same shape: if that function were renamed, the "function not found" error would pass it.

**Fix**: Assert the error code on both calls, and after the forged upsert read the marker with `supabaseAdmin` and assert `last_opened_at` is not `2000-01-01T00:00:00Z`.

---

### 8. Thirteen waits use a bare `expect.poll` (love notes: 8)

**Severity**: P2 (Medium)
**Location**: `tests/api/push-love-note-trigger.spec.ts:83`
**Row**: M9

**Issue**: The file waits for push request rows with a bare `expect.poll` at lines 83, 139, 175, 376, 399, 438, 471 and 499, none with a `// playwright-utils deviation:` note. The project's rule is to poll through playwright-utils' `recurse`.

**Fix**: Use the house wrapper in `tests/support/helpers/recurse.ts`: `await recurseUntil(async () => (await requestsFor(supabaseAdmin, note!.id)).length, (n) => { expect(n, message).toBe(2); }, { timeout: 20_000 })`.

---

### 9. A raw `fetch` repeats a helper the file already imports

**Severity**: P2 (Medium)
**Location**: `tests/api/push-love-note-trigger.spec.ts:189`
**Row**: M9

**Issue**: Lines 184-198 read the sender secret, POST to `/functions/v1/send-push` with `fetch`, and check the status and `.json()` by hand, with no deviation note. The block repeats `postToSender` from `tests/support/helpers/push-requests.ts`, which this file already uses.

**Fix**: Replace the block with `postToSender(supabaseAdmin, { note_id: noteId })`, or call the `apiRequest` fixture, which returns `{ status, body }` already parsed.

---

### 10. Bare `expect.poll` beside the shared wait helper (partner activity: 5)

**Severity**: P2 (Medium)
**Location**: `tests/api/push-partner-activity-trigger.spec.ts:93`
**Row**: M9

**Issue**: Lines 93, 169, 221, 350 and 376 wait with a bare `expect.poll` and no deviation note, while the same file waits for the same thing through `awaitRequests` further down. The file waits in two different ways.

**Fix**: Use `recurseUntil` from `tests/support/helpers/recurse.ts` at the five lines, as in finding 8.

---

### 11. The love-note insert row is written inline six times

**Severity**: P2 (Medium)
**Location**: `tests/api/push-love-note-trigger.spec.ts:77`
**Row**: M2

**Issue**: `{ from_user_id, to_user_id, content, idempotency_key }` is written out at lines 77, 128, 164, 293, 339 and 466, and the two local `sendNote` closures are near copies. A change to the note shape means six edits.

**Fix**: Hoist one `sendNote(key, content)` helper for the file, building the row with `createCheckWritePayload('love_notes', userId, partnerId, { content, idempotency_key })` from `tests/support/factories/check-write-payloads.ts`.

---

### 12. The mood row is written inline three times and two factories are bypassed

**Severity**: P2 (Medium)
**Location**: `tests/api/push-partner-activity-trigger.spec.ts:85`
**Row**: M2

**Issue**: The moods upsert row is written out at lines 85, 113 and 369, and no mood factory exists. The interactions insert at line 214 and the photos row at line 159 are also written inline although `createInteractionInsert` and `createPhotoInsert` exist under `tests/support/factories/`.

**Fix**: Add `createMoodInsert(userId, overrides)` under `tests/support/factories/` and use it at the three lines. Use `createInteractionInsert` at line 214 and `createPhotoInsert` at line 159.

---

### 13. One test runs three separate held-nudge scenarios

**Severity**: P2 (Medium)
**Location**: `tests/api/push-daily-nudge-held.spec.ts:161`
**Row**: M3

**Issue**: The test covers a partner who already answered, a release window the job missed, and a one-way link, each on its own day with its own assertions. A failure in any of them reports the same test name.

**Fix**: Split into three tests that share `setUpHeldPair`, one per scenario.

---

### 14. One test covers six nudge rules

**Severity**: P2 (Medium)
**Location**: `tests/api/push-daily-nudge.spec.ts:90`
**Row**: M3

**Issue**: The test asserts the day snapshot, the stored nudge row, the push records, the repeat refusal (DQ010), the button source, the unknown-source refusal (22023) and the not-yet-picked refusal (DQ007). Its title lists five outcomes.

**Fix**: Keep `setUpDailyPair` and split by rule: the nudge and its push; a repeat refused while the other source is taken; an unknown source refused; a partner who has not picked refused.

---

### 15. The file's only test covers four pick outcomes

**Severity**: P2 (Medium)
**Location**: `tests/api/push-daily-picks.spec.ts:54`
**Row**: M3

**Issue**: One test covers a late second pick's push, a first pick pushing nobody, a retried pick storing no second row, and the switched-off kind recording nothing. Any failure reports the same name.

**Fix**: Split along the existing `// ---- N.` banners into one test per outcome.

---

### 16. The reminder test also tests a different push

**Severity**: P2 (Medium)
**Location**: `tests/api/push-daily-reminders.spec.ts:79`
**Row**: M3

**Issue**: After the morning tick, the 8 PM tick and the repeat tick, the test goes on to assert the both-answered push after a late pick (lines 147-171), which its title does not mention.

**Fix**: Split into the morning window, the 8 PM tick and the repeat tick, and leave the both-answered push to `push-daily-picks.spec.ts` and `push-daily-sender.spec.ts`, which already cover it.

---

### 17. One 140-line test covers five sender subjects

**Severity**: P2 (Medium)
**Location**: `tests/api/push-daily-sender.spec.ts:93`
**Row**: M3

**Issue**: The test asserts the reminder's recorded copy, the two removed kinds (a 23514 refusal and a 400), the nudge's recorded copy, the nudge switch off and the reminder switch off. The removed-kinds checks are not in its title.

**Fix**: Split into four tests on the shared `setUpDailyPair`: reminder copy, nudge copy, removed kinds, and a switch off.

---

### 18. The switch test also tests who may touch the row

**Severity**: P2 (Medium)
**Location**: `tests/api/push-love-note-trigger.spec.ts:316`
**Row**: M3

**Issue**: One 125-line test covers a one-column switch write, push suppression and restoration, another account being unable to read or write the row, and the owner being unable to delete it.

**Fix**: Split into three tests: the one-column write, off and on, and the access rules.

---

### 19. The badge-count test ends with two access checks

**Severity**: P2 (Medium)
**Location**: `tests/api/push-love-note-trigger.spec.ts:444`
**Row**: M3

**Issue**: After the badge arithmetic the test asserts who can read and write `love_notes_read_markers` and who can call `unread_love_note_count` (lines 514-523). A failed access check would be reported under a badge-count title.

**Fix**: Move lines 514-523 into their own test.

---

### 20. One test covers request, acceptance, decline and forged posts

**Severity**: P2 (Medium)
**Location**: `tests/api/push-partner-activity-trigger.spec.ts:431`
**Row**: M3

**Issue**: A 95-line test over four throwaway accounts asserts the request push, the acceptance push, a decline and an auto-decline recording nothing, and the sender's answers to a replayed and a forged post.

**Fix**: Split into four tests that share the party setup, one per outcome.

---

### 21. A bare error code and environment name

**Severity**: P3 (Low)
**Location**: `tests/api/push-love-note-trigger.spec.ts:231`
**Row**: L6

**Issue**: `'23514'` and the `'staging'` environment that provokes it appear with no name or comment. `tests/support/sqlstate.ts` exports `CHECK_VIOLATION_CODE` for this.

**Fix**: Import `CHECK_VIOLATION_CODE` and add a one-line comment that an environment other than sandbox or production is refused.

---

### 22. Bare time-zone offsets

**Severity**: P3 (Low)
**Location**: `tests/api/push-daily-nudge-held.spec.ts:71`
**Row**: L6

**Issue**: `345` and `840` (line 70) are passed as bare numbers with nothing saying they are offset minutes. `tests/support/helpers/daily-clock.ts` exports `KATHMANDU_OFFSET_MINUTES = 345`.

**Fix**: Import `KATHMANDU_OFFSET_MINUTES`, and name the other value, for example `const KIRITIMATI_OFFSET_MINUTES = 14 * 60`.

---

### 23. Account prefixes must match a helper's list and are typed by hand

**Severity**: P3 (Low)
**Location**: `tests/api/push-daily-stale-pairs.spec.ts:46`
**Row**: L6

**Issue**: `'dailyrem'` (line 46) and `'dailyheld'` (lines 85-86) must match `KATHMANDU_PAIR_PREFIXES` in `tests/support/helpers/daily-clock.ts`, or the cleanup under test never finds the pair and "a fresh pair is kept" passes for the wrong reason. Nothing at these lines says so.

**Fix**: Import `KATHMANDU_PAIR_PREFIXES` and build both pairs from it.

---

## Decision

**Recommendation**: Request Changes

---

## Reviewed Files

- tests/api/auth-bootstrap-identity.spec.ts
- tests/api/check-constraint-error-mapping.spec.ts
- tests/api/check-error-write-boundaries.spec.ts
- tests/api/claude-bot-config-exposure.spec.ts
- tests/api/couple-broadcast-authorization.spec.ts
- tests/api/couple-streak-old-build.spec.ts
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
- tests/api/push-daily-nudge-held.spec.ts
- tests/api/push-daily-nudge.spec.ts
- tests/api/push-daily-picks.spec.ts
- tests/api/push-daily-reminders.spec.ts
- tests/api/push-daily-sender.spec.ts
- tests/api/push-daily-stale-pairs.spec.ts
- tests/api/push-love-note-trigger.spec.ts
- tests/api/push-partner-activity-trigger.spec.ts
- tests/api/push-preferences-old-build.spec.ts
- tests/api/upload-love-note-image-limits.spec.ts
- tests/integration/claude-bot-config-forward-migration.spec.ts
- tests/integration/daily-nudge-per-question-migration.spec.ts
- tests/integration/example-rpc.spec.ts
- tests/integration/three-daily-pushes-migration.spec.ts

## Review Context

- none
