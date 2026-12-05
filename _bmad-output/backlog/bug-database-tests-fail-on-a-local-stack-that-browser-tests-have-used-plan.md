---
title: "Database tests fail on a local stack that browser tests have used"
ticket: 10
status: done
---

# Database tests fail on a local stack that browser tests have used

Fixed by the deferred-work build [plan-dw-notification-db-tests-own-rows](../initiative-my-love/plan-dw-notification-db-tests-own-rows.md) (DW-672): `55_notification_kinds.sql` and `56_late_answer_notification.sql` now count only their own test users' notification rows. Proof, 2026-12-05, CLI 3.5.0 on the shared local stack holding 751 other accounts' rows: before the change 55 failed tests 7, 16 and 20 and stopped at line 333 after 23 of 60, and 56 failed test 3; after it 55 passes 60 of 60, 56 passes 26 of 26, all 49 files pass (1,513 tests), and the table still holds 751 rows (BUG-01, BUG-02, BUG-05). With each covered trigger broken in turn inside a rolled-back transaction (photo, date, acceptance, nudge release, both-answered and late-answer), the matching check (NOTIF-KIND-007, 016, 014, 019, 020, NOTIF-LATE-003) fails on the used stack and on the table emptied in the same transaction, a stand-in for a fresh stack (BUG-03). BUG-04 rests on CI's Database Tests job.
