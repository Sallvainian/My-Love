---
id: 10
type: bug
title: "Database tests fail on a local stack that browser tests have used"
parent:
covers: []
after: []
refined: false
hitl: false
risk: low
severity: P2
---

# Database tests fail on a local stack that browser tests have used

## Description

`supabase test db` fails in two older database test files, `55_notification_kinds.sql` and `56_late_answer_notification.sql`, on the shared local stack once browser test runs have left notification rows behind. The same files pass on CI's fresh stack. Every database test file must pass on a used local stack, so a failure there means a broken rule and not leftover rows.

## Reproduction

1. Use the shared local stack after browser test runs (`supabase start`, CLI version pinned in `.mise.toml`).
2. Run `supabase test db`.
3. Actual, on main at `2da62a63` with CLI 3.5.0, 2026-12-04: 45 of 47 files pass. `55_notification_kinds.sql` fails tests 7 (have 77, want 0), 16 (have 50, want 0), 19 (have 3, want 2) and 20 (have 300, want 0), then stops at line 333 with "more than one row returned by a subquery used as an expression" after 23 of its 60 tests. `56_late_answer_notification.sql` fails test 3 (have 92, want 0). Result: FAIL.
4. Expected: all 47 files pass.

Story 17.11 measured the same failure on 2026-12-03; with `public.notifications` emptied inside the test's own rolled-back transaction, 55 passed 60 of 60 and 56 passed 26 of 26.

## Cause Hypothesis

The failing checks count `public.notifications` rows by kind for every account, not only the accounts the test file creates, and line 333 of `55_notification_kinds.sql` expects one event row across all accounts. Rows that browser runs leave in the table then change the counts. Line 153 of `56_late_answer_notification.sql` already counts only its own users.

## Acceptance Criteria

- **BUG-01 — Used stack passes:** WHEN `supabase test db` runs on a local stack holding other accounts' notification rows, `55_notification_kinds.sql` shall pass all 60 of its tests.
- **BUG-02 — Used stack passes, late answer:** WHEN `supabase test db` runs on a local stack holding other accounts' notification rows, `56_late_answer_notification.sql` shall pass all 26 of its tests.
- **BUG-03 — Rules still caught:** IF a covered notification trigger adds a forbidden row, THEN the matching test shall fail on both a used and a fresh stack.
- **BUG-04 — Fresh stack unchanged:** WHEN CI's Database Tests job runs on a fresh stack, every database test file shall pass.
- **BUG-05 — No rows left:** WHEN either file finishes, the stack's `public.notifications` row count shall equal its count before the run.
- **BUG-06 — No-change proof:** IF the reproduction passes on current code, THEN the implementer shall record proof in `Notes` (superseding `BUG-01` to `BUG-05`).

## References

- parent — none
- ledger — _bmad-output/initiative-my-love/deferred-work.md, DW-672
- retrospective — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12-retrospective.md, Findings S2 and Action items 2
- plan — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/tickets/story-server-tests-refuse-what-the-partner-request-bell-and-daily-plan.md, deferred

## Notes

- Decision: 2026-12-04 (owner) filed from the epic 17 retrospective's action 2 as its own ticket; CI passes, so only local runs are affected.
- Assumption: risk low: only the two test files change, and the worst wrong fix is a weaker notification check, which BUG-03 guards. Severity P2: local `supabase test db` is broken, and the workaround is reading CI's Database Tests job.
- Note for the build: proving BUG-03 means breaking a notification trigger once and watching the test go red on the used stack, then restoring it; AGENTS.md's one-shared-stack rule allows no stack reset, so the trigger break goes in a rolled-back transaction or is reverted by hand.
