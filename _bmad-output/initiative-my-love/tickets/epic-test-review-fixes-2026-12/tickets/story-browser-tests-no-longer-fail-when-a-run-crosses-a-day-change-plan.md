---
title: 'Browser tests no longer fail when a run crosses a day change'
type: chore
ticket: 1
created: '2026-12-03'
status: done
baseline_revision: 'd61cfc3d2a3f29d25f3aa98bd4e8d4a14ec5522b'
route: oneshot
route_source: auto
risk: medium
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
      AGENTS.md's day-change wait rule does not say waitClearOfDailyTurns takes the turn hours to avoid, so a spec whose pages sit in fixed zones has no pointer to it.
    evidence: |-
      Story 17.1 gave `waitClearOfDailyTurns(testInfo, timeZone?, turnHours?)` and `msUntilClearOfDailyTurns` an optional list of whole wall-clock hours that replaces 00:00 and 08:00 (`tests/support/helpers/events.ts`); `tests/e2e/daily/daily-late-answer.spec.ts` passes 10 and 11 on UTC, the midnights of Pacific/Kiritimati and Pacific/Pago_Pago. AGENTS.md, Known pitfalls ("A test that seeds or reads a date from the host clock calls `waitClearOfDailyTurns(testInfo)`...") still names only "midnight and 08:00; pass 'UTC' where the data turns on UTC". The story could not edit AGENTS.md: INV-1 keeps it to test files and INV-2 sends any other change to the ledger. Fix: add to that rule that a test whose data turns at other hours passes them as the third argument. Found by the story's review (2026-12-03, quick lens).
    location: >-
      AGENTS.md, section Known pitfalls
    severity: low
---

<intent-contract>

## Intent

**Traces:** E17-REQ-01, E17-REQ-02, E17-REQ-03, E17-REQ-17, INV-1, INV-2, INV-5, INV-6

**Problem:** Section A's eleven findings (items 2 to 12) name ten browser specs that read or seed a date from a clock and check it later with no day-change wait, so a run that crosses the day change fails on a working app. The late-answer spec's days turn at 10:00 and 11:00 UTC (midnight in Pacific/Kiritimati and Pacific/Pago_Pago), turns the wait helper cannot be given today.

**Approach:** `msUntilClearOfDailyTurns` and `waitClearOfDailyTurns` in `tests/support/helpers/events.ts` take the turn hours to avoid as an optional last argument, defaulting to 00:00 and 08:00, proven by new unit cases in `tests/unit/helpers/events.test.ts`. Each of the ten specs calls the wait before its first date-dependent seed, clear or read, at the place its finding names; the late-answer spec names 10:00 and 11:00 UTC.

</intent-contract>

## Implementation Notes

Oneshot: about 95 changed lines, one optional argument on a helper plus the same one-line call in ten specs, all mechanical.

Read at `d61cfc3d`: none of the ten specs calls the wait at the place its finding names (`daily-streak.spec.ts` calls it in one test only), so all eleven findings are open and E17-REQ-17 applies to none.

**Helper (E17-REQ-03).** `tests/support/helpers/events.ts`: `msUntilClearOfDailyTurns(now, windowMs, timeZone?, turnHours = [0, 8])` and `waitClearOfDailyTurns(testInfo, timeZone?, turnHours?)`. The hours are whole wall-clock hours on the clock `timeZone` picks (host, or UTC), and named hours replace 00:00 and 08:00 rather than add to them. A call with no `turnHours` builds the same turns as before, so the 20 spec files that already call the wait get what they got.

**Unit cases (finding 2's proof).** `tests/unit/helpers/events.test.ts` gains the describe `msUntilClearOfDailyTurns with the turns named` (6 cases) and 2 cases in `waitClearOfDailyTurns`; no existing case changed.
- With the helper change taken out (test file as committed, helper as at the baseline): `npx vitest run tests/unit/helpers/events.test.ts` gave `Tests 7 failed | 59 passed (66)`. The 7 are the new cases; each fails on its named-turn answer (0 where 40,000 is expected, or a wait where none is). The eighth new case, "does not wait on a clock clear of the named turns", expects 0 on a clear clock and passes either way, as the ticket's row says.
- With it back: `Tests 66 passed (66)`. The 58 earlier cases pass unchanged in both runs.

**The eleven findings, each guard's place** (line numbers as committed):

| Finding | Spec | The wait | First date-dependent step after it |
| --- | --- | --- | --- |
| 2 | `tests/e2e/daily/daily-late-answer.spec.ts` | first statement of each of the three tests, lines 144, 272, 347, as `waitClearOfDailyTurns(testInfo, 'UTC', ZONE_MIDNIGHT_UTC_HOURS)` with the hours 10 and 11 | `zoneDay()` at 150, 276, 349 |
| 3 | `tests/e2e/daily/daily-streak-milestone.spec.ts` | first statement of the `setup` fixture, line 125 | `clearPairDays` at 130 |
| 4 | `tests/e2e/daily/daily-streak-up.spec.ts` | first statement of the `setup` fixture, line 123 | `clearPairDays` at 128 |
| 5, 6 | `tests/e2e/daily/daily-streak.spec.ts` | first statement of the describe's `beforeEach`, line 112; it runs for every test, the nested describe's included | each test's `clearPairDays` |
| 7 | `tests/e2e/notes/love-notes-reply-open.spec.ts` | first statement of the `thread` fixture, line 69 | `clearPairDays` at 72 |
| 8 | `tests/e2e/notes/love-notes-reply.spec.ts` | first statement of the `setup` fixture, line 133 | `clearPairDays` at 139 |
| 9 | `tests/e2e/notes/notification-bell-kinds.spec.ts` | first statement of the first describe's `beforeEach`, line 100 | `clearPairDays` at 125 |
| 10 | `tests/e2e/notes/notification-bell.spec.ts` | first statement of `beforeEach`, line 65 | `clearPairDays` at 88 |
| 11 | `tests/e2e/partner/partner-past-questions.spec.ts` | line 58, right after `test.setTimeout(120_000)` | `clearPairDays` at 63 |
| 12 | `tests/e2e/partner/partner-streak.spec.ts` | line 194, right after `test.setTimeout(120_000)` | `clearPairDays` at 199 |

**Decisions.**
- `daily-streak.spec.ts`: the one test that already called the wait itself ("a saved blue streak shown a week later...") no longer does, because the `beforeEach` now runs the same call with the same 120 s window before it. That is the only line removed from any spec; no assertion or setup changed anywhere (INV-5).
- `notification-bell-kinds.spec.ts`: the second describe ("a partner request") is untouched; it has no `beforeEach` seed and finding 9 names the first describe's.
- The late-answer spec waits clear of 10:00 and 11:00 UTC only. It reads no date from the host clock (its days come from `zoneDay()` and its pages run in the two zones), so the host's 00:00 and 08:00 are no turns for it.
- AGENTS.md's line about `waitClearOfDailyTurns` is not updated to name the third argument: INV-1 keeps this story to test files.

**Verification runs** (2026-12-03, local stack):
- `npx vitest run tests/unit/helpers/events.test.ts`: 66 passed.
- The ticket's Playwright command (ten specs): 47 passed, 0 failed, 0 flaky, in 1.0 minute; per spec 3, 4, 5, 5, 6, 7, 4, 6, 1, 6 in the table's order.
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:unit`: 337 files, 6,488 tests passed.

**Files touched:** `tests/support/helpers/events.ts`, `tests/unit/helpers/events.test.ts` and the ten specs above. Largest changed file: `love-notes-reply.spec.ts`, 670 lines (INV-6). No fixed `setTimeout` pause added.

**After review (2026-12-03).** The review found that the eighth new case, "does not wait on a clock clear of the named turns", could not fail with the helper change taken out. It is now "waits for a named turn the window ends on, not one beyond it or on a clear clock": it first expects a 160,000 ms wait for a 150 s window that ends exactly on 10:00 UTC, then 0 for a window one second shorter of it and 0 at 14:00 UTC. Runs with the final test file: helper change taken out, `Tests 8 failed | 58 passed (66)`, the 8 being all the new cases; helper change back, `Tests 66 passed (66)`. This replaces the 7-of-8 figures above. All five verification commands were run again after the fix: 66 unit cases, 47 browser tests, type check and lint exit 0, 337 files and 6,488 unit tests passed.

The review also listed, as the build's rules ask: no `eslint-disable` comment is added by the diff; one test setup line is removed (the in-test wait in `daily-streak.spec.ts`, decision above), which narrows nothing because the `beforeEach` makes the same call with the same window.

## Plan Change Log

## Review Triage Log

### 2026-12-03 — Review pass
- verdicts: 2 findings — high 0, medium 0, low 2, false 0, maybe-false 0
- findings:
  - `[low]` `[defer]` The plan records that AGENTS.md's line about `waitClearOfDailyTurns` does not name the new third argument, but nothing files it in the ledger (INV-2) — real: AGENTS.md's Known pitfalls line still names only midnight, 08:00 and 'UTC', and `deferred` was empty. The fix edits an agent-context file, which this test story may not change (INV-1), so it is deferred: added to the frontmatter `deferred` list, which the loop files in the ledger. No open ledger entry covers it (`grep -c "turnHours" deferred-work.md` is 0).
  - `[low]` `[patch]` `tests/unit/helpers/events.test.ts`, "does not wait on a clock clear of the named turns", cannot fail with the helper change taken out — real: both of its clocks are clear of 00:00 and 08:00 UTC too, and it passed in the first run without the change. Patched: the case now starts with a window that ends exactly on 10:00 UTC and expects a 160,000 ms wait, then keeps the two zero checks (a window one second shorter, and 14:00 UTC). With the helper change taken out all 8 new cases fail; with it back all 66 pass.

## Verification

**Commands:**
- `npx vitest run tests/unit/helpers/events.test.ts` -- expected: every case passes; the new named-turn cases fail with the helper change taken out (both runs recorded above)
- `npx playwright test tests/e2e/daily/daily-late-answer.spec.ts tests/e2e/daily/daily-streak-milestone.spec.ts tests/e2e/daily/daily-streak-up.spec.ts tests/e2e/daily/daily-streak.spec.ts tests/e2e/notes/love-notes-reply-open.spec.ts tests/e2e/notes/love-notes-reply.spec.ts tests/e2e/notes/notification-bell-kinds.spec.ts tests/e2e/notes/notification-bell.spec.ts tests/e2e/partner/partner-past-questions.spec.ts tests/e2e/partner/partner-streak.spec.ts` -- expected: every test passes
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: every test passes

**Manual checks (if no CLI):**
- In each of the ten specs the wait sits before the first date-dependent seed, clear or read, at the place listed in Implementation Notes.

## Auto Run Result

Status: built

**Summary.** The day-change wait helper takes the turn hours to avoid as an optional last argument (00:00 and 08:00 when none is named), with 8 new unit cases. Each of the ten section A specs now calls the wait before its first date-dependent seed, clear or read; the late-answer spec names 10:00 and 11:00 UTC, the midnights of its two zones. All eleven findings (items 2 to 12) were open and are fixed; E17-REQ-17 applied to none.

**Files changed.**
- `tests/support/helpers/events.ts` -- `msUntilClearOfDailyTurns` and `waitClearOfDailyTurns` take optional `turnHours`; the default is unchanged.
- `tests/unit/helpers/events.test.ts` -- 8 new cases for named turns (6 on the calculation, 2 on the wait).
- `tests/e2e/daily/daily-late-answer.spec.ts` -- the wait, on 10:00 and 11:00 UTC, first in each of the three tests (finding 2).
- `tests/e2e/daily/daily-streak-milestone.spec.ts`, `tests/e2e/daily/daily-streak-up.spec.ts`, `tests/e2e/notes/love-notes-reply.spec.ts` -- the wait first in the `setup` fixture (findings 3, 4, 8).
- `tests/e2e/daily/daily-streak.spec.ts` -- the wait first in `beforeEach`; one test's own, now duplicate, call removed (findings 5, 6).
- `tests/e2e/notes/love-notes-reply-open.spec.ts` -- the wait first in the `thread` fixture (finding 7).
- `tests/e2e/notes/notification-bell-kinds.spec.ts`, `tests/e2e/notes/notification-bell.spec.ts` -- the wait first in `beforeEach` (findings 9, 10).
- `tests/e2e/partner/partner-past-questions.spec.ts`, `tests/e2e/partner/partner-streak.spec.ts` -- the wait right after `test.setTimeout(120_000)` (findings 11, 12).

**Review findings.** 2 findings from the quick lens, both low. Patched: 1 (a new unit case that could not fail without the helper change). Deferred: 1 (AGENTS.md's wait rule does not name the new argument; outside what this story may change). Rejected: 0.

**Follow-up review recommended:** false. Patched by verdict: high 0, medium 0, low 1.

**Verification.** After the review fix: `npx vitest run tests/unit/helpers/events.test.ts` 66 passed (8 failed, 58 passed with the helper change taken out); the ticket's Playwright command 47 passed, 0 failed, 0 flaky; `npm run typecheck` exit 0; `npm run lint` exit 0; `npm run test:unit` 337 files, 6,488 tests passed. Guard places are in the table under Implementation Notes for the reviewer to read.

**Residual risks.** None that names a defect beyond the deferred item. A browser run cannot be pinned to a day change, so findings 3 to 12 are proven by the guard's place and the passing specs, as the owner decided on 2026-12-03.
