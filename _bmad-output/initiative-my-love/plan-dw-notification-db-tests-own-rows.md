---
title: 'Notification database tests count only their own rows'
type: bugfix
ticket: ''
created: '2026-12-05'
status: built
baseline_revision: '80431a827ec09d8bb19cccb547c54c9557477801'
route: oneshot
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
deferred: []
closes_deferred: [DW-672]
---

<intent-contract>

## Intent

**Traces:** DW-672; backlog bug 10 (`_bmad-output/backlog/bug-database-tests-fail-on-a-local-stack-that-browser-tests-have-used.md`) BUG-01 to BUG-05

**Problem:** `supabase/tests/database/55_notification_kinds.sql` (NOTIF-KIND-007, 014, 016, 019, 020, 066 and the `t_items` reads at lines 332-333) and `56_late_answer_notification.sql` (NOTIF-LATE-003, 022) read `public.notifications` across every account, so rows left by browser test runs on the shared local stack change their counts and make the `t_items` subqueries return more than one row; CI's fresh stack hides it.

**Approach:** Scope each of those reads to the file's own test users (as 56's NOTIF-LATE-006 at line 153 already does), keeping what every check asserts and the plan counts (60 and 26); then close backlog bug 10 with `tickets.py mark backlog <bug file> done`.

</intent-contract>

## Tasks & Acceptance

- `supabase/tests/database/55_notification_kinds.sql` -- add a `pg_temp.own_notifications()` helper (rows whose `user_id` is one of `t_ids`' five users) and read it in place of `public.notifications` at NOTIF-KIND-007, 014, 016, 019, 020, the `t_items` event and love-note ids, and both sides of NOTIF-KIND-066.
- `supabase/tests/database/56_late_answer_notification.sql` -- the same helper over its four users, read at NOTIF-LATE-003 and both sides of NOTIF-LATE-022.
- Close backlog bug 10: `uv run _bmad/method/scripts/tickets.py --project-root . mark backlog bug-database-tests-fail-on-a-local-stack-that-browser-tests-have-used.md done`, then add a pointer to this plan in the backlog plan it writes.

Acceptance (bug 10):
- BUG-01/02: WHEN `supabase test db` runs on the shared local stack holding other accounts' notification rows, 55 shall pass 60 of 60 and 56 shall pass 26 of 26.
- BUG-03: IF the scoping is reverted, THEN the same run shall fail the original checks (proof that the stack holds foreign rows); IF a covered trigger adds a forbidden row for one of the file's users, THEN the scoped check shall still fail (checked by a rolled-back injection).
- BUG-05: WHEN the run finishes, `public.notifications`' row count shall equal its count before.

## Implementation Notes

Oneshot: about 30 changed lines in two test files, no app code. Risk low: only tests change; the worst wrong fix is a weaker check, which the injection proof guards. `update public.partner_requests set status = 'accepted' where status = 'accepted'` (55:196) also reaches other accounts' rows, but adds no item and fails nothing; left as is (scope).

Built 2026-12-05:
- Files: `supabase/tests/database/55_notification_kinds.sql` (helper `pg_temp.own_notifications()` after `pg_temp.items`; read at NOTIF-KIND-007, 014, 016, 019, 020, `t_items`, 066 before and after), `supabase/tests/database/56_late_answer_notification.sql` (same helper over four users; NOTIF-LATE-003, 022 before and after). Plan counts unchanged (60, 26). Closed bug 10 with `tickets.py mark`, which wrote `_bmad-output/backlog/bug-database-tests-fail-on-a-local-stack-that-browser-tests-have-used-plan.md`; added a proof paragraph there.
- Left unscoped on purpose: 55:408 (NOTIF-KIND-035) and 55:497 (NOTIF-KIND-055) run as user A, and the table's only SELECT policy is `user_id = auth.uid()`, so they already read A's rows alone; 55:590 (`detail = 'fresh event'`) reads no count and no other account writes that detail.
- Baseline on the shared stack (751 foreign rows, no `daily_nudge` or `partner_accept` among them): 55 failed 7 (have 145), 16 (93), 20 (299), then stopped at line 333 after 23 of 60; 56 failed 3 (have 128). After: both pass, full suite 49 files, 1,513 tests, PASS; row count 751 before and after.
- Why the narrower counts lose nothing (AGENTS.md rewritten-assertion rule): every trigger these checks cover writes its item for the source row's owner or that owner's partner, and every source row the files insert belongs to their own users, so an item a broken trigger adds can only land on a file user; the scoped counts drop only rows on accounts the files never touch.
- Injection proof (scratch copies run through `psql`, rolled back by the files' own `begin`/`rollback`): a forbidden row for a file user before each scoped check fails NOTIF-KIND-007, 014, 016, 019, 020, 066 and NOTIF-LATE-003, 022.
- Review patch, 2026-12-05: the setup updates at 55:204 (repeat acceptance), 55:269 and 55:276 (nudge release) had no account filter; the release updates freed every account's held nudges, so the release trigger wrote `daily_nudge` items for other accounts inside the run (the likely cause of DW-672's NOTIF-KIND-019 "have 3, want 2"). Each now names the file's own row (`from_user_id = c_id`, `to_user = a_id`). Full suite again PASS, 49 files, 1,513 tests; 751 rows before and after.
- Trigger-break proof (BUG-03), scratch copies run through `psql`, each break made inside the file's own rolled-back transaction, once on the used table and once with `delete from public.notifications` first (a fresh stack stand-in, since AGENTS.md allows one shared stack): photo trigger also writing the owner's item fails NOTIF-KIND-007; date trigger the same fails 016; acceptance trigger firing on any update to accepted fails 014; nudge release trigger firing on every change of `released_at` fails 019; both-answered trigger firing on a first pick fails 020; late-answer trigger firing on a first pick fails NOTIF-LATE-003. Same failures on both tables; the unbroken files pass on both.

## Plan Change Log

## Review Triage Log

### 2026-12-05 — Review pass
- verdicts: 2 findings — high 0, medium 0, low 2, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` BUG-03 was proven by inserting rows by hand, not by breaking a trigger, and with no fresh-stack run — real: the injection only showed the scoped helper counts file users' rows. Fixed by the trigger-break proof in Implementation Notes (six covered triggers broken one at a time inside rolled-back transactions, each matching check red on the used table and on the table emptied in-transaction); backlog plan proof paragraph updated.
  - `[low]` `[patch]` The nudge-release updates at 55:269 and 55:276 (and the repeat-acceptance update at 55:204) still reach every account's rows, and the plan's note on them and on the baseline was wrong — real: `where held` alone released other accounts' held nudges, firing the release trigger for them. Fixed by scoping each update to the file's own row; plan record corrected under `## Corrections`.

## Verification

**Commands:**
- `supabase test db` (pinned CLI, shared local stack, no reset) -- expected: 55 and 56 pass all tests; record the foreign `public.notifications` row count beforehand.
- With the edits reverted (`git stash`-free: run the baseline files from `git show <baseline>:<path>` in a scratch folder through `psql` in one rolled-back transaction) -- expected: the original failures reproduce.
- `psql` rolled-back injection of a forbidden row for a file user before a scoped check -- expected: that check fails.
- Row count of `public.notifications` before and after the runs -- expected: equal.

## Auto Run Result

Status: built

- Summary: `55_notification_kinds.sql` and `56_late_answer_notification.sql` now count, and read the `t_items` ids from, only their own test users' notification rows through a `pg_temp.own_notifications()` helper, and 55's three setup updates touch only the file's own rows; backlog bug 10 closed through `tickets.py mark` (its plan carries the proof).
- Files: `supabase/tests/database/55_notification_kinds.sql` (helper; NOTIF-KIND-007, 014, 016, 019, 020, `t_items`, 066 scoped; updates at 204, 269, 276 scoped); `supabase/tests/database/56_late_answer_notification.sql` (helper; NOTIF-LATE-003, 022 scoped); `_bmad-output/backlog/bug-database-tests-fail-on-a-local-stack-that-browser-tests-have-used-plan.md` (bug 10 done, with proof); this plan.
- Review: quick lens, 2 findings, both `low`, both patched (trigger-break proof added; setup updates scoped). None deferred, none rejected. Follow-up review recommended: false (patched: high 0, medium 0, low 2).
- Verification: baseline files on the shared stack (751 foreign rows) failed 55 tests 7, 16, 20 and stopped at line 333 after 23 of 60, and 56 test 3; after the change `supabase test db` (CLI 3.5.0) passes 55 (60/60), 56 (26/26) and all 49 files (1,513 tests); row count 751 before and after every run; injection and trigger-break proofs as in Implementation Notes.
- Residual risks: BUG-04 (CI's fresh stack) is not run here; the fresh case was simulated by emptying the table inside a rolled-back transaction.
- Artifact only: not claimed (the change edits tracked test files).

## Corrections

- 2026-12-05: Implementation Notes said the repeat-acceptance update (55:196, now 204) was the only setup statement reaching other accounts' rows and that the baseline had "no `daily_nudge` ... among them"; wrong: the nudge-release updates (55:269, 55:276) also reached other accounts, and what decided NOTIF-KIND-019 was other accounts' unreleased held nudges, not existing `daily_nudge` rows. All three updates are now scoped.
