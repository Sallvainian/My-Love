---
title: 'Server tests refuse what the partner-request, bell and Daily rules forbid'
type: chore
ticket: '11'
created: '2026-12-03'
status: done
baseline_revision: '76160cc9edcbe7b33eaba02c9a159308d1ea55cc'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: ['_bmad-output/test-artifacts/trace/traceability-matrix-system.md']
warnings: [oversized]
deferred:
  - summary: >-
      Two database test files fail on a local stack that browser tests have used, because they count every account's notification rows instead of only their own.
    evidence: |-
      `supabase test db` (CLI 3.4.0) on the loop's shared local stack, 2026-12-03, with story 17.11's files in place: 44 of 46 files pass. `55_notification_kinds.sql` fails NOTIF-KIND-007 (have 1327, want 0), NOTIF-KIND-016 (have 426, want 0), NOTIF-KIND-019 (have 3, want 2) and NOTIF-KIND-020 (have 278, want 0), then stops at line 333 with "more than one row returned by a subquery used as an expression" after 23 of its 60 tests. `56_late_answer_notification.sql` fails NOTIF-LATE-003 (have 126, want 0).
      Cause, measured: `public.notifications` on that stack held 2,250 committed rows, the oldest from 2026-11-29, left by browser test runs. The failing checks count the table by kind with no account filter (55: lines 141-146, 218-222, 269-273 and 278-282, and line 333 reads "the" event row of every account; 56: line 134). With the table emptied inside the test's own transaction (`begin; delete from public.notifications; \i <file>`, rolled back, 2,250 rows still there afterwards) 55 passes 60 of 60 and 56 passes 26 of 26.
      Not caused by story 17.11: it changes neither file and commits no row. Not fixed here because INV-1 limits this story's diff to its three test files. A stack built fresh from the migrations has an empty table, so these checks pass there; that CI is green on them is UNVERIFIED (no CI run was read). A fix scopes each count to the file's own users, as line 153 of `56_late_answer_notification.sql` does.
    location: >-
      supabase/tests/database/55_notification_kinds.sql:143
    severity: medium
---

<intent-contract>

## Intent

**Traces:** E17-REQ-20, E17-REQ-31, E17-REQ-32, INV-1, INV-2, INV-5, INV-6, INV-7

**Problem:** Ten server rules the whole-app trace states (items AUTH-29, AUTH-30, SHELL-12, SHELL-23, DAILY-02) are proven by no test: who may create and read a partner request, who may accept or decline one and when, a request reaching a linked account's bell, a Daily answer surviving a failed push call, and the question pool's size and random pick.

**Approach:** Add one pgTAP assertion group per Missing line, in database test files only (`supabase/tests/database`), each run on the local server. Prove each new test red once with its rule broken on the local stack, then green with the break undone, and record both runs here. A line an existing test already covers is recorded instead of tested (E17-REQ-31); a line where the app differs from the trace goes to the ledger and stays open (E17-REQ-32).

## Boundaries & Constraints

**Always:** INV-1 (test files only), INV-2 (a needed app change goes to the ledger, not into the diff), INV-5 (no existing assertion narrowed or removed; new assertions are added beside old ones), INV-6 (no changed file over 1,000 lines, no fixed pause), INV-7 (each new test fails while its rule is broken). Helpers are declared inline in each file. Every refusal test asserts the exact code or message, and is paired with a positive signal that the same act succeeds when allowed, so it cannot pass on a missing grant or an empty table. A break is made on the local stack only, inside the transaction that runs the test file, so it is never committed.

**Never:** No migration, no app or Edge Function change, no API spec change. No change to the committed `push_sender_settings` row (the sender setting is changed only inside a test's rolled-back transaction). No `policies_are` array edited (no policy is added). No test that can pass or fail by chance. Story 17.12 owns the picture rules (NOTES-14, NOTES-15, PHOTO-10).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E17-REQ-20 AUTH-29a | Request as someone else | Signed in as A, insert with `from_user_id` = B | Refused, code 42501, the row-level-security message; no row added | A's own insert to C succeeds (positive signal) |
| E17-REQ-20 AUTH-29b | Second pending request | A already has a pending request to B; A inserts another | Refused, code 23505, naming `idx_partner_requests_unique`; one row remains | — |
| E17-REQ-20 AUTH-29c | Third person's read | A→B pending; C has its own request to D | C reads exactly its own row and none of A–B's; A and B each read theirs | — |
| E17-REQ-20 AUTH-30a | Stranger's decline | A→B pending; signed-in C declines | 'Only the recipient can decline a partner request'; still pending | B's decline of another request succeeds |
| E17-REQ-20 AUTH-30b | Settled request | One accepted and one declined request | Accept gives 'Partner request is not pending'; decline gives 'Partner request not found or already processed'; statuses and links unchanged | — |
| E17-REQ-20 AUTH-30c | Already linked | Pending request whose sender has a partner; another whose recipient has one | 'One or both users already have a partner'; no partner_id changed; both still pending | — |
| E17-REQ-20 SHELL-12 | Request to a linked account | A and B linked; C (not a partner) requests A | `get_notification_lines()` as A returns one unread `partner_request` line from C | — |
| E17-REQ-20 SHELL-23 | Answer saved without the sender | Sender URL `''` (the push call raises); first pick stored; second pick recorded | The call does not raise; both `daily_picks` rows exist; nothing queued for it | The same `net.http_post` call raises when made directly (shows the call fails) |
| E17-REQ-20 DAILY-02a | 520 questions | The seeded pool (`id` starts `da11e000-`) | Exactly 520 rows | — |
| E17-REQ-20 DAILY-02b | Random pick | The same pair's first days drawn under `setseed` twice with one seed, then with another seed | Same seed: same questions. Different seed: different questions | — |

</intent-contract>

## Code Map

- `supabase/tests/database/59_partner_request_rules.sql` -- NEW. AUTH-29 (3 lines), AUTH-30 (3 lines) and SHELL-12. Copy the inline helpers and `t_ids` pattern of `55_notification_kinds.sql:28-70` (`tests.create_test_user(email, name)`, `tests.authenticate_as`, `grant select on t_ids to authenticated`). Emails at `example.com`.
- `supabase/tests/database/18_function_execute_grants.sql:270-379` -- read only: the existing guard tests (signed-out accept/decline, signed-in non-recipient ACCEPT, no-update rule). Do not duplicate them.
- `supabase/tests/database/49_daily_pick_pushes.sql` -- add SHELL-23 as a new section before "No settings row" (line 135), with its own pair and day (as lines 139-147 do), then set the sender URL back; raise `plan(15)`. `35_push_devices.sql:354-366` is the pattern: `update public.push_sender_settings set sender_url = ''` makes `net.http_post` raise `invalid URL ""`.
- `supabase/tests/database/43_daily_question_pool.sql` -- add DAILY-02a beside POOL-001 (line 69; POOL-001 stays) and DAILY-02b after POOL-011; raise `plan(11)`; add both to the header list.
- Live rules read from the local database on 2026-12-03 (do not change): policies "Users can create partner requests" (INSERT, `auth.uid() = from_user_id`) and "Users can view their requests" (SELECT, sender or recipient); unique index `idx_partner_requests_unique (from_user_id, to_user_id) where status = 'pending'`; `accept_partner_request` raises, in order, 'Partner request not found', 'Partner request is not pending', 'Only the recipient can accept a partner request', 'One or both users already have a partner'; `decline_partner_request` selects `where id = … and status = 'pending'` and raises 'Partner request not found or already processed', then 'Only the recipient can decline a partner request'; `get_notification_lines` filters `(n.kind = 'partner_request' or n.partner_id = v_partner)`; `notify_push` wraps `net.http_post` in `exception when others` (a warning, never an error); `assign_couple_day` draws with `order by random() limit 1` (two places).
- Measured: `setseed(0.1)` twice gave the same five questions, `setseed(0.9)` five others (Postgres 17.12, 520 seeded rows).

## Tasks & Acceptance

**Execution:**
- [x] `supabase/tests/database/59_partner_request_rules.sql` -- write the AUTH-29, AUTH-30 and SHELL-12 tests of the matrix -- seven Missing lines, no test today
- [x] `supabase/tests/database/49_daily_pick_pushes.sql` -- add the SHELL-23 section -- the trace rejected DAILY-PICK-011 because with no settings row no call is made
- [x] `supabase/tests/database/43_daily_question_pool.sql` -- add the exact-520 and seeded-draw tests -- POOL-001 is "at least 500" and a fixed order passes POOL-009
- [x] this plan, Implementation Notes -- for each of the 10 Missing lines record its test id, the break, the red run's `not ok` line and the green run -- INV-7 and the story's Verify line
- [x] local database -- after the last proof, show the policies, the index, and the five functions are unchanged (compare `pg_policies`, `pg_indexes` and `md5(pg_get_functiondef(...))` with values saved before the first break) -- a break must never outlive its step

**Acceptance Criteria:**
- E17-REQ-20: WHEN `supabase test db` runs with every break undone, every file shall pass, the three changed or new files included.
- INV-7: WHILE one rule is broken (the ten breaks under Design Notes, one at a time), the test of that rule shall fail and the tests of the other nine rules shall pass.
- INV-7: The random-pick test shall give the same result on every run: its draws follow `setseed`, and it compares draws, never a single value against chance.
- E17-REQ-31: IF an existing test already covers a Missing line, THEN the plan shall name that test and no test is added for the line.
- E17-REQ-32: IF the app differs from what a trace item states, THEN the line shall be recorded in the plan's `deferred` list and no failing or skipped test is committed for it.
- INV-1, INV-6: The diff shall hold only the three test files and this plan, each test file under 1,000 lines, with no fixed pause.

## Implementation Notes

Read at `76160cc9`: the five functions, the two policies and the index on the local database are as the Code Map says (definitions saved with `pg_get_functiondef` before the first break). The seeded pool held 520 rows.

**What was added (test files only).**
- `supabase/tests/database/59_partner_request_rules.sql`, new, 370 lines, `plan(26)`: REQ-RULE-001 to 026. Every case has its own users (26 in all, emails `reqrule-…@example.com`) and its own requests (fixed ids `59000000-0000-4000-8000-00000000000N`).
- `supabase/tests/database/49_daily_pick_pushes.sql`, 189 to 241 lines, `plan(15)` to `plan(19)`: DAILY-PICK-016 to 019, a new section before "No settings row" with its own pair (`e`, `f`) and day (`pg_temp.day3()`); the sender URL is set to `''` and then back to `http://sender.test/send-push`. No existing line changed except the plan count and the header list.
- `supabase/tests/database/43_daily_question_pool.sql`, 198 to 253 lines, `plan(11)` to `plan(14)`: POOL-012 beside POOL-001 (which stays), POOL-013 and POOL-014 after POOL-011. No existing assertion changed.

**The ten Missing lines.** Each red run was `begin; <break>; \i <file>` in one `psql` session against `127.0.0.1:54322`; the file's closing `rollback` undid the break. Every break was run against all three files (30 runs); the "other files" column is what the two files that do not hold the rule gave.

| Missing line | Tests | Break | Red run: the `not ok` lines | Other tests under the break |
| --- | --- | --- | --- | --- |
| AUTH-29a request as someone else | REQ-RULE-001 (own request succeeds), 002, 003 | INSERT policy recreated `with check (true)` | `not ok 2 - REQ-RULE-002: a request in someone else's name is refused` (caught: no exception, wanted: 42501); `not ok 3 - REQ-RULE-003: and no request from that person was added` (have 1, want 0) | 59: 24 of 26 ok; 49: 19 ok; 43: 14 ok |
| AUTH-29b second pending request | REQ-RULE-004 (first request succeeds), 005, 006 | `drop index public.idx_partner_requests_unique` | `not ok 5 - REQ-RULE-005: a second pending request to the same person is refused`; `not ok 6 - REQ-RULE-006: and one request remains` | 59: 24 of 26 ok; 49: 19 ok; 43: 14 ok |
| AUTH-29c third person's read | REQ-RULE-007, 008, 009 | SELECT policy recreated `using (true)` | `not ok 7 - REQ-RULE-007: a third person reads their own request and none of another pair's`; `not ok 8 - REQ-RULE-008: the sender reads the request they sent and no other`; `not ok 9 - REQ-RULE-009: the recipient reads the request they received and no other` | 59: 23 of 26 ok; 49: 19 ok; 43: 14 ok |
| AUTH-30a stranger's decline | REQ-RULE-010, 011, 012 (recipient's decline succeeds), 013 | `decline_partner_request` without its recipient check | `not ok 10 - REQ-RULE-010: a stranger's decline is refused` (caught: no exception); `not ok 11 - REQ-RULE-011: and the request is still pending` | 59: 24 of 26 ok; 49: 19 ok; 43: 14 ok |
| AUTH-30b settled request | REQ-RULE-014 and 017 (accept and decline of a pending request succeed), 015, 016, 018, 019, 020, 021 | `accept_partner_request` without its pending check and `decline_partner_request` without `AND status = 'pending'` | `not ok 15 - REQ-RULE-015: accepting an accepted request is refused` (caught "One or both users already have a partner", wanted "Partner request is not pending"); `not ok 16 - REQ-RULE-016: declining an accepted request is refused`; `not ok 18 - REQ-RULE-018: accepting a declined request is refused`; `not ok 19 - REQ-RULE-019: declining a declined request is refused`; `not ok 20 - REQ-RULE-020: …` (have "declined, declined", want "accepted, declined"); `not ok 21 - REQ-RULE-021: …` | 59: 20 of 26 ok; 49: 19 ok; 43: 14 ok |
| AUTH-30c already linked | REQ-RULE-022, 023, 024, 025 (the accept that succeeds when neither has a partner is REQ-RULE-014) | `accept_partner_request` without its already-linked check | `not ok 22 - REQ-RULE-022: accepting is refused when the sender has a partner`; `not ok 23 - REQ-RULE-023: accepting is refused when the recipient has a partner`; `not ok 24 - REQ-RULE-024: neither refused accept changed anyone's partner`; `not ok 25 - REQ-RULE-025: and both requests are still pending` | 59: 22 of 26 ok; 49: 19 ok; 43: 14 ok |
| SHELL-12 request to a linked account | REQ-RULE-026 | `get_notification_lines` with `(n.kind = 'partner_request' and v_partner is null)` in all four places | `not ok 26 - REQ-RULE-026: a linked account's lines are the one unread partner request from a person who is not its partner` (have NULL, want "partner_request from Bell C, 1 item, unread") | 59: 25 of 26 ok; 49: 19 ok; 43: 14 ok |
| SHELL-23 answer saved without the sender | DAILY-PICK-016 (the call raises when made directly), 017, 018, 019 | `notify_push` without its `exception when others` block | `not ok 12 - DAILY-PICK-017: a second pick is recorded when its push call raises` (died: XX000: invalid URL ""); `not ok 13 - DAILY-PICK-018: and both picks are stored, the second as the one that makes the call` (have "1 picks, 0 second", want "2 picks, 1 second") | 49: 17 of 19 ok; 59: 26 ok; 43: 14 ok |
| DAILY-02a 520 questions | POOL-012 | one seeded question that no day asks deleted | `not ok 2 - POOL-012: the seed holds exactly 520 questions` | 43: 13 of 14 ok (POOL-001 still ok); 59: 26 ok; 49: 19 ok |
| DAILY-02b random pick | POOL-013, POOL-014 | both `order by random()` replaced with `order by q.id` | `not ok 14 - POOL-014: another seed draws other questions, so the order is not fixed` (have ids …001 to …005, want anything else) | 43: 13 of 14 ok (POOL-013 still ok); 59: 26 ok; 49: 19 ok |

In every one of the 30 runs the only `not ok` lines were those of the broken rule's own tests.

**Green runs.** With no break: `59_partner_request_rules.sql` 26 of 26, `49_daily_pick_pushes.sql` 19 of 19, `43_daily_question_pool.sql` 14 of 14, each run alone through `psql` and again inside `supabase test db` (CLI 3.4.0), where all three report `ok`.

**The random-pick test gives one result.** `43_daily_question_pool.sql` ran 11 times without the DAILY-02b break (the green run, nine runs under the other breaks, `supabase test db`): POOL-013 and POOL-014 passed in all 11. Under the DAILY-02b break POOL-013 passed and POOL-014 failed. Both compare one draw with another draw, never a value with chance.

**E17-REQ-31 (already covered).** None. A search of `supabase/tests`, `tests/api` and `tests/e2e` for the four refusal messages, the index name, `setseed` and a 520 count found no existing test of any of the ten lines; `18_function_execute_grants.sql` FN-GUARD-006 is the non-recipient ACCEPT, which is not one of them.

**E17-REQ-32 (app differs from the trace).** None. All ten rules hold on the local database, so no line stays open.

**The local database after the last proof.** A fingerprint (the two `partner_requests` policies with their expressions, its three indexes, `md5(pg_get_functiondef(...))` of `accept_partner_request`, `decline_partner_request`, `get_notification_lines`, `notify_push` and `assign_couple_day`, the seeded pool's count, and the `push_sender_settings` row) was saved before the first break, read again after each of the ten breaks and once more at the end: identical every time (`cmp`). No user with a test email of these files remains, and no session was left in an open transaction.

**`supabase test db` as a whole: 44 of 46 files pass; two files this story does not touch fail on this stack.** `55_notification_kinds.sql` and `56_late_answer_notification.sql` count every account's rows in `public.notifications`, and the shared local stack holds 2,250 rows left by browser test runs. Both pass when that table is emptied inside the test's own rolled-back transaction (60 of 60 and 26 of 26). The finding is in this plan's `deferred` list; the first acceptance criterion ("every file shall pass") is therefore met for the three files of this story and not for those two on this stack.

`npm run typecheck`, `npm run lint` and `npm run test:unit` were not run: the diff holds SQL test files only, which none of the three reads.

### 2026-12-03 — after the review pass (appended; the text above is as first written)

**Added.** `59_partner_request_rules.sql` is now 384 lines, `plan(27)`: REQ-RULE-027 (after REQ-RULE-026 the linked account reads its request lines with `mark_notifications_read('partner_request')`, the call the app makes, and its lines must still hold that one request, now read). `43_daily_question_pool.sql` is now 303 lines, `plan(16)`: POOL-015 and POOL-016 (the pair's first cycle is filled with one day for every pool question, so the next day is drawn by the cycle-opening query; it is drawn twice under seed 0.1 and once each under 0.3, 0.5, 0.7 and 0.9), and one comment line above POOL-013. `49_daily_pick_pushes.sql` is unchanged in this pass. With no break: 59 gives 27 of 27 and 43 gives 16 of 16.

**Red runs of this pass.** Same method as above (`begin; <break>; \i <file>`, undone by the file's `rollback`); each break was run against the one file that holds its tests.

| Test | Break (inside the transaction) | The `not ok` lines of that run |
| --- | --- | --- |
| POOL-016 | ONLY the second `order by random()` of `assign_couple_day` (the cycle-opening pick) replaced with `order by q.id` | `not ok 16 - POOL-016: and five seeds do not all open cycle 2 with one question, so that pick is not a fixed order`. 15 of 16 ok; POOL-013, 014 and 015 ok. |
| POOL-014 | ONLY the first `order by random()` replaced with `order by q.id` | `not ok 14 - POOL-014: another seed draws other questions, so the order is not fixed`. 15 of 16 ok; POOL-015 and 016 ok. |
| POOL-013 | ONLY the first `order by random()` replaced with `order by gen_random_uuid()`, a draw that does not follow `setseed` | `not ok 13 - POOL-013: the same seed draws the same five questions again, so the draw follows the random generator`. 15 of 16 ok. |
| POOL-015 | ONLY the second `order by random()` replaced with `order by gen_random_uuid()` | `not ok 15 - POOL-015: with the cycle full, the same seed opens the next cycle with the same question again`. 15 of 16 ok. |
| REQ-RULE-027 | ONLY the last of the four filters in `get_notification_lines` (read lines that are not notes or photos) changed to `(n.kind = 'partner_request' and v_partner is null)` | `not ok 27 - REQ-RULE-027: and once that account has read it, its lines still hold that one request, now read`. 26 of 27 ok; REQ-RULE-026 ok. |
| REQ-RULE-026 | ONLY the second of the four filters (unread lines that are not notes or photos) changed the same way | `not ok 26 - REQ-RULE-026: a linked account's lines are the one unread partner request from a person who is not its partner`. 26 of 27 ok; REQ-RULE-027 ok. |
| REQ-RULE-001, REQ-RULE-004 | INSERT policy recreated `with check (false)`, so nobody can create a request as themselves | `not ok 1 - REQ-RULE-001: a signed-in person creates a request as themselves`; `not ok 4 - REQ-RULE-004: the first request to a person is created`; also `not ok 5 - REQ-RULE-005` and `not ok 6 - REQ-RULE-006`, which build on the first request. 23 of 27 ok. |
| REQ-RULE-012, REQ-RULE-017 | `decline_partner_request` with its recipient check reversed (`IS NOT DISTINCT FROM`), so it refuses the recipient | `not ok 12 - REQ-RULE-012: the recipient declines another request sent to them`; `not ok 17 - REQ-RULE-017: the recipient declines a pending request`; also 010, 011, 013, 018, 020 and 021, which the same function decides. 19 of 27 ok. |
| REQ-RULE-013 | `decline_partner_request` without its final `UPDATE`, so a decline succeeds and changes nothing | `not ok 13 - REQ-RULE-013: and that request is declined` (REQ-RULE-012 ok in this run); also 018, 020 and 021, which need the declined state. 23 of 27 ok. |
| REQ-RULE-014 | `accept_partner_request` with its recipient check reversed, so it refuses the recipient | `not ok 14 - REQ-RULE-014: the recipient accepts a pending request`; also 015, 016, 020 and 021, which need the accepted state, and 022 and 023, which then meet the recipient refusal first. 20 of 27 ok. |
| DAILY-PICK-016, DAILY-PICK-019 | The test's own empty-URL setup undone: a `before update` trigger on `push_sender_settings` (a `pg_temp` function, rolled back with the rest) puts `http://sender.test/send-push` back when the URL is set to `''` | `not ok 11 - DAILY-PICK-016: with an empty sender URL the push call itself raises`; `not ok 14 - DAILY-PICK-019: with no call queued for them`. 17 of 19 ok; DAILY-PICK-017 and 018 ok. |

All nine tests the review named, and the three added in this pass, failed under a break; none had to be left as unable to fail. POOL-013 and POOL-015 are the two red runs that rest on an unseeded draw differing from the one before it: five draws for POOL-013, and one draw out of 520 questions for POOL-015, so that one red run (not the test itself) had a 1 in 520 chance of not showing.

**The local database after this pass.** The same fingerprint was read after each of the eleven breaks: identical to the one saved before the first break every time. `push_sender_settings` has no trigger, no test user remains and no session is in an open transaction.

## Plan Change Log

### 2026-12-03 — build
- **POOL-013 and POOL-014 also set `plan_cache_mode = force_generic_plan`**, beside the planned `max_parallel_workers_per_gather = 0`. The order rows reach `random()` in depends on the query plan; one cached plan for all fifteen draws keeps a re-plan between two draws from changing it. Both settings are `set local`, so they end with the file's transaction.
- **DAILY-PICK-016 matches the start of the error (`throws_like 'invalid URL ""%'`), not the whole message.** The call raises `XX000: invalid URL "": Malformed input to a URL function`; the words after the colon come from the URL library inside pg_net and can change with a CLI bump. This check is the positive signal that the call fails, not a refusal the app states.
- **A broken rule turns its whole group red, not one line.** The Design Notes say to read "the one `not ok`"; each refusal is followed by a check that nothing changed, so a break gives between one and six `not ok` lines, all in the broken rule's group (table above).
- **The first acceptance criterion is not met for two files outside this story** (`55_notification_kinds.sql`, `56_late_answer_notification.sql`); see Implementation Notes and `deferred`.

## Review Triage Log

### 2026-12-03 — Review pass
- verdicts: 4 findings — high 0, medium 1, low 3, false 0, maybe-false 0
- findings:
  - `[medium]` `[defer]` `supabase test db` does not pass every file on the stack it was checked on: `55_notification_kinds.sql` and `56_late_answer_notification.sql` fail — real and not caused by this change: re-run here after the review patches, 44 of 46 files pass and only those two fail (NOTIF-KIND-007, 016, 019, 020 and the stop at line 333; NOTIF-LATE-003), on counts of `public.notifications` with no account filter; neither file is in this diff. Already in this plan's `deferred` list from the build, so no second item is added. On a fresh stack they pass: the Database Tests job of the push run on main at `d61cfc3d` (run 47222884421) succeeded. The reviewer's two side points are handled under Corrections (the reason named the wrong rule) and by the loop, which files the `deferred` list in the ledger when the story commits (`BMAD_LOOP_RUN_DIR` is set).
  - `[low]` `[patch]` `43_daily_question_pool.sql`: POOL-013 and POOL-014 reach only the first of the two random picks in `assign_couple_day`; the pick that opens a new cycle could become a fixed order and stay green — real (the five draws start from an empty history, so the second query never runs). Patched: POOL-015 and POOL-016 fill the pair's first cycle and draw the next day under six seeds (one repeated); red with only the second `order by random()` replaced, and POOL-014 red with only the first replaced.
  - `[low]` `[patch]` `59_partner_request_rules.sql`: REQ-RULE-026 checks the linked account's request line only while unread; the read-lines filter is a second place — real (`get_notification_lines` filters read lines separately). Patched: REQ-RULE-027 reads the line with `mark_notifications_read('partner_request')` and asserts it is still returned, now read; red with only the read-lines filter changed, and 026 red with only the unread one changed.
  - `[low]` `[patch]` Nine added tests had no recorded failing run (REQ-RULE-001, 004, 012, 013, 014, 017, DAILY-PICK-016, 019, POOL-013), and INV-7 covers each test added — real as a gap in the proof; no test was wrong. Patched: each was shown red once under a break of what it names (runs under Implementation Notes, "after the review pass"), and a comment above POOL-013 says it fails when the draw stops following `setseed`. The reviewer's point that POOL-013 pins how the server is random is as the ticket's Notes ask: the pick is shown without chance only if the function draws from the seeded generator.

## Design Notes

- **Files.** The partner-request rules get their own file because `18_function_execute_grants.sql` is about grants and the signed-out guard; SHELL-12's line is a partner request, so it sits with them. SHELL-23 and DAILY-02 extend the files that already hold their subject's setup.
- **Red runs never commit a break.** Run the break and the test file in one `psql` session against the local database (`127.0.0.1:54322`): `begin; <break>; \i supabase/tests/database/<file>`. The file's own `begin` only warns inside the open transaction, and its closing `rollback` undoes the break with the test's rows. Read the TAP lines for the one `not ok`. If a file cannot run this way, commit the break, run `supabase test db`, and restore from the saved definition in the same step.
- **The ten breaks.** AUTH-29a: recreate the INSERT policy `with check (true)`. AUTH-29b: `drop index idx_partner_requests_unique`. AUTH-29c: recreate the SELECT policy `using (true)`. AUTH-30a: `decline_partner_request` without its recipient check. AUTH-30b: `accept_partner_request` without its pending check and `decline_partner_request` without `and status = 'pending'`. AUTH-30c: `accept_partner_request` without its already-linked check. SHELL-12: `get_notification_lines` with `(n.kind = 'partner_request' and v_partner is null)` in place of `n.kind = 'partner_request'`. SHELL-23: `notify_push` without its `exception when others` block. DAILY-02a: delete one seeded question no day asks. DAILY-02b: `order by q.id` in place of both `order by random()`.
- **Random pick without chance.** `random()` follows `setseed`, so the test fixes the seed, draws the pair's first few days, deletes them, and draws again: once with the same seed (the draws must repeat, which shows they follow the seeded generator) and once with another seed (they must differ, which a fixed order cannot do). Set `max_parallel_workers_per_gather = 0` locally so row order under one seed cannot vary.
- **Each refusal on its own break.** Wrap every act in `throws_ok` or `lives_ok` with the exact code and message, and build each case from its own users or requests, so one break turns one group red and an error never aborts the file.

## Verification

**Commands:**
- `supabase test db` -- expected: every file passes (CLI 3.4.0, the version `.mise.toml` pins)
- `wc -l supabase/tests/database/59_partner_request_rules.sql supabase/tests/database/49_daily_pick_pushes.sql supabase/tests/database/43_daily_question_pool.sql` -- expected: each under 1,000
- `git status --short` -- expected: the three test files and this plan only

## Auto Run Result

Status: built

**Summary:** The ten server rules the trace found no test for now each have a database test that runs on the local server, and each test was seen failing with its rule broken and passing with the break undone. A person can create a partner request only as themselves, cannot hold two pending requests to the same person, and reads only requests they sent or received (AUTH-29); a stranger cannot decline, a settled request can be neither accepted nor declined, and an accept is refused while either person has a partner (AUTH-30); a linked account's bell holds a request from a non-partner, unread and after it is read (SHELL-12); a second Daily pick is saved when its push call raises (SHELL-23); the built-in pool holds exactly 520 questions and both of the server's picks are random (DAILY-02). No existing test already covered a line (E17-REQ-31) and the app matched the trace on all ten (E17-REQ-32).

**Files changed:**
- `supabase/tests/database/59_partner_request_rules.sql` -- new, 384 lines, 27 checks: AUTH-29, AUTH-30 and SHELL-12.
- `supabase/tests/database/49_daily_pick_pushes.sql` -- 4 checks added (DAILY-PICK-016 to 019): SHELL-23. 241 lines.
- `supabase/tests/database/43_daily_question_pool.sql` -- 5 checks added (POOL-012 to 016): DAILY-02. 303 lines.
- this plan.

**Review (quick, one lens):** 4 findings. Patched: 3 low (the cycle-opening pick was untested, a read request line was untested, nine added tests had no recorded failing run). Deferred: 1 medium, already in the `deferred` list from the build (two untouched test files fail on a used local stack). Rejected: 0. Patched counts by verdict: high 0, medium 0, low 3. Follow-up review recommended: false.

**Verification (after the review patches, every break undone):**
- `supabase test db` (CLI 3.4.0) -- 46 files, 1,428 tests: 44 files pass, the three of this story included (`59` 27 of 27, `49` 19 of 19, `43` 16 of 16). `55_notification_kinds.sql` and `56_late_answer_notification.sql` fail on this stack's leftover notification rows; this story changes neither, and both pass in CI on a fresh stack (Database Tests, run 47222884421 on main).
- `wc -l` -- 384, 241 and 303 lines, each under 1,000. No fixed pause.
- `git status --short` -- the three test files and this plan only.
- Matrix audit: every row of the I/O matrix has a passing test (table under Implementation Notes).
- Local database read after the last proof: the two `partner_requests` policies, the unique index, the five functions (both `order by random()`, the four bell filters, the `exception when others` block, the pending, recipient and already-linked checks), 520 seeded questions and the `push_sender_settings` row are as before; no trigger on `push_sender_settings`, no test user and no open transaction remain.
- `npm run typecheck`, `npm run lint` and `npm run test:unit` were not run: the diff holds SQL test files only, which none of the three reads.

**Residual risks:** One names a defect and is in the `deferred` list: on a local stack that browser tests have used, `supabase test db` fails in `55_notification_kinds.sql` and `56_late_answer_notification.sql`, so a real failure in those two files would be hidden there. No other: the seeded-draw checks (POOL-013 to 016) compare draws under fixed seeds with one worker and one cached plan, and gave the same result on every run.

## Corrections

- 2026-12-03: the `deferred` item's evidence and the Implementation Notes say the two failing files were not fixed "because INV-1 limits this story's diff to its three test files". Wrong rule: INV-1 allows any test file; it is this plan's last acceptance criterion that limits the diff to the three files, and the two files are outside the ten Missing lines this story covers.
- 2026-12-03: the `deferred` item's evidence says "that CI is green on them is UNVERIFIED (no CI run was read)". Read since: the Database Tests job of the push run on main at `d61cfc3d` (run 47222884421, 2026-12-03) succeeded, so both files pass on a fresh stack.
