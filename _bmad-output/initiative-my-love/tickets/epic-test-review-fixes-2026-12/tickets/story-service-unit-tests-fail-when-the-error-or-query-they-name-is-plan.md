---
title: 'Service unit tests fail when the error or query they name is wrong'
type: chore
ticket: 4
created: '2026-12-03'
status: done
baseline_revision: '0e0eed6e3b95d671ebb59db6492e0594b80d0919'
route: oneshot
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - _bmad-output/test-artifacts/test-review/verified-findings-2026-12-02.md
warnings: []
deferred:
  - summary: >-
      No test pins the events page cap: a 500-page getEventsPage request cut down to one page still passes every unit test.
    evidence: |-
      tests/unit/services/eventsService.test.ts, "never asks one request for more rows than PostgREST returns", checks only an upper bound (range.to + 1 <= 1000). MAX_EVENTS_PAGES_PER_READ (src/services/eventsService.ts:276) is 19; lowered to 1, a 500-page request reads one page per window and the test stays green. A search of tests/ and src/ for the constant, "19 * PAGE_SIZE" and "to: 950" finds no assertion on the cap or its range. The fix the source names (verified-findings-2026-12-02.md, section D item 10): assert query.range equals { from: 0, to: 19 * PAGE_SIZE } in that test. Not done in story 17.4 because the story and the epic's Boundaries put that pin out of scope; found by the story's review and present before it. Low: a developer-only gap, and a wrongly lowered cap would only make a deep refresh read fewer rows, with Load more still continuing from the cursor.
    location: >-
      tests/unit/services/eventsService.test.ts:322
    severity: low
---

<intent-contract>

## Intent

**Traces:** E17-REQ-08, E17-REQ-09, E17-REQ-17, INV-1, INV-2, INV-3, INV-5, INV-6

**Problem:** Four unit tests of section D of the checked findings pass with the code they name removed. Two accept any thrown error (`getEvent`'s database error, `savePushPreference`'s refused write), and two check their queries only inside a loop that runs zero times when no query is sent (`getEventsPage`'s page-count cases and its over-cap case).

**Approach:** Give each test the exact value its finding names, in the two test files only: the mapped permission message for `getEvent`; the code `transport`, the permission message and the kept `AccountDataError` class for `savePushPreference`; and a count of two queries before each loop. Prove each by breaking the service once (red), restoring it (green), and recording both runs here.

</intent-contract>

## Implementation Notes

Oneshot: four assertions in two unit test files, well under 100 lines, with the fix for each named by the source.

Where each finding sits at the baseline (the source's line numbers still match):

- D4 — `tests/unit/services/eventsService.test.ts:367-370`, `.rejects.toThrow()` with no argument. The branch it names is `src/services/eventsService.ts:426-428`. The fake's `permissionDenied()` carries code `42501`, which `src/api/errorHandlers.ts:99` maps to "Permission denied - check Row Level Security policies".
- D7 — `tests/unit/services/pushPreferencesService.test.ts:214-220`, `.rejects.toBeInstanceOf(AccountDataError)`. The line it names is `src/services/pushPreferencesService.ts:155`; `toAccountDataError` (`src/services/accountDataError.ts:112-120`) gives a PostgREST error the code `transport` and the mapped message. The rewritten check keeps `toBeInstanceOf(AccountDataError)` beside the new `toMatchObject`, so nothing the old one checked is dropped (INV-5).
- D9 — `tests/unit/services/eventsService.test.ts:307-319`, six `it.each` cases whose only assertion is inside `for (const query of backend.queries)`.
- D10 — `tests/unit/services/eventsService.test.ts:321-327`, the same loop for a 500-page request.

Out of scope, as the story says: pinning the exact page range under D10.

### Built 2026-12-03

Files touched: `tests/unit/services/eventsService.test.ts` (830 to 834 lines) and `tests/unit/services/pushPreferencesService.test.ts` (230 to 234 lines). Nothing under `src/` changed; no fixed pause was added (INV-1, INV-6).

All four findings still hold at the baseline, so E17-REQ-17 records nothing: with each break below in place, the baseline's two test files passed, 89 of 89.

| Finding | Test | Change | Break made in the service (temporary, never committed) | Red run (new tests, service broken) | Green run (service restored) |
| --- | --- | --- | --- | --- | --- |
| D4 | `getEvent` › "throws any other PostgREST error, as getEventsPage does" | `.rejects.toThrow()` now takes `/Permission denied - check Row Level Security policies/` | The `if (isPostgrestError(error)) { throw handleSupabaseError(error, 'EventsService.getEvent'); }` branch removed from `getEvent` (`src/services/eventsService.ts:426-428`) | 1 failed, 88 passed: "expected [Function] to throw error matching /Permission denied - check Row Level S…/ but got 'Couldn't reach the server. Check you…'" | 89 passed |
| D7 | `savePushPreference` › "throws when the write is refused" | Keeps `toBeInstanceOf(AccountDataError)` and adds `toMatchObject({ code: 'transport', message: expect.stringMatching(/Permission denied/) })` on the same rejection | `if (error) throw error;` removed from `savePushPreference` (`src/services/pushPreferencesService.ts:155`) | 1 failed, 88 passed: "expected AccountDataError: Your push setting was n… { code: '…' } to match object { code: 'transport', …(1) }" | 89 passed |
| D9 | `getEventsPage` › "reads %s pages as %i per window" (six cases) | `expect(backend.queries).toHaveLength(2)` before the loop | `getEventsPage` returns an empty page with no read when `!(pages >= 1)`, so for 0, a negative and NaN | 3 failed, 86 passed: the cases for 0, -4 and NaN, each "expected [] to have a length of 2 but got +0" | 89 passed |
| D10 | `getEventsPage` › "never asks one request for more rows than PostgREST returns" | `expect(backend.queries).toHaveLength(2)` before the loop | `getEventsPage` returns an empty page with no read when the page count is finite and above `MAX_EVENTS_PAGES_PER_READ` | 1 failed, 88 passed: "expected [] to have a length of 2 but got +0" | 89 passed |

Each run was `npx vitest run tests/unit/services/eventsService.test.ts tests/unit/services/pushPreferencesService.test.ts`. After each break `git checkout -- src` restored the service, and `git status` then showed only the two test files and this plan.

Nothing narrowed (INV-5): D4 and D7 each replace a looser check with one that still requires a throw, and D7 keeps the class check; D9 and D10 only add a line.

Whole-suite checks after the change: `npm run typecheck` exit 0, `npm run lint` exit 0, `npm run test:unit` exit 0 (337 files, 6,488 tests passed).

## Plan Change Log

## Review Triage Log

### 2026-12-03 — Review pass
- verdicts: 1 findings — high 0, medium 0, low 1, false 0, maybe-false 0
- findings:
  - `[low]` `[defer]` `tests/unit/services/eventsService.test.ts:322` checks only an upper bound on the over-cap request, so a page cap cut from 19 to 1 passes — verified: `MAX_EVENTS_PAGES_PER_READ` is 19 at `src/services/eventsService.ts:276` and no test under `tests/` or `src/` asserts the cap or its range. Present before this change, and the story and the epic's Boundaries exclude the pin, so it is not patched here; the ledger had no entry for it, so it is added to `deferred`.

The lens reported no unmet requirement, invariant or rule and no bug in the diff.

## Verification

**Commands:**
- `npx vitest run tests/unit/services/eventsService.test.ts tests/unit/services/pushPreferencesService.test.ts` -- expected: both files pass
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: exit 0

**Manual checks (if no CLI):**
- Each of D4, D7, D9 and D10 has a red run (service broken as the story's Verification table says) and a green run (service restored) recorded under Implementation Notes; `git status` shows no change under `src/`.

## Auto Run Result

Status: built

- Summary: the four section D unit tests now fail when the error or query they name is wrong. `getEvent`'s database-error test asserts the mapped permission message; `savePushPreference`'s refused-write test asserts the code `transport` and the permission message and keeps its class check; the six `getEventsPage` page-count cases and the over-cap case each assert that two queries were sent before checking them.
- Files changed:
  - `tests/unit/services/eventsService.test.ts` — the exact message for D4, and a two-query count before the loop for D9 and D10.
  - `tests/unit/services/pushPreferencesService.test.ts` — the code and message for D7, beside the kept `AccountDataError` check.
  - this plan.
- Review findings: 1 finding from the quick lens. Patches applied: 0. Deferred: 1 (low: no test pins the events page cap; out of this story's scope by the story and the epic's Boundaries, added to `deferred` for the ledger). Rejected: 0.
- Follow-up review recommendation: false (patched: high 0, medium 0, low 0).
- Verification: `npx vitest run tests/unit/services/eventsService.test.ts tests/unit/services/pushPreferencesService.test.ts` passed, 89 of 89; `npm run typecheck` exit 0; `npm run lint` exit 0; `npm run test:unit` exit 0 (337 files, 6,488 tests). Findings 4, 7, 9 and 10 each have a red run with the service broken and a green run with it restored, in the table under Implementation Notes; the baseline tests passed under every break, so all four findings held (E17-REQ-17 records nothing). No file under `src/` changed.
- Residual risks: none beyond the deferred item.
