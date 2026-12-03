---
id: 11
type: story
title: "Server tests refuse what the partner-request, bell and Daily rules forbid"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-20, E17-REQ-31, E17-REQ-32]
invariants: [INV-1, INV-2, INV-5, INV-6, INV-7]
context: [_bmad-output/test-artifacts/trace/traceability-matrix-system.md]
after: [5]
refined: true
hitl: false
risk: low
---

# Server tests refuse what the partner-request, bell and Daily rules forbid

## Description

Ten server rules are stated in the trace and proven by no test: who may create, read, accept and decline a partner request, a request reaching a linked account's bell, a Daily answer surviving a push failure, and the question pool's size and random pick. Each gets a test that runs the rule on the local server.

## Requirements

Item ids and "Missing" lines are those of the trace's Gap Analysis.

- **E17-REQ-20 — AUTH-29, request as someone else:** A database test shall assert that a partner request inserted with another person as its sender is refused.
- **E17-REQ-20 — AUTH-29, second pending request:** A database test shall assert that a second pending request from the same sender to the same person is refused.
- **E17-REQ-20 — AUTH-29, third person's read:** A database test shall assert that a third person reading the requests table sees none of another pair's requests.
- **E17-REQ-20 — AUTH-30, stranger's decline:** A database test shall assert that a decline by a signed-in person who is not the recipient is refused.
- **E17-REQ-20 — AUTH-30, settled request:** A database test shall assert that accepting or declining an already accepted or declined request is refused.
- **E17-REQ-20 — AUTH-30, already linked:** A database test shall assert that an accept is refused, with no link made, when the sender or the recipient already has a partner.
- **E17-REQ-20 — SHELL-12, request to a linked account:** A database test shall give a linked account a partner request from a non-partner and assert that the bell's read returns that request's line.
- **E17-REQ-20 — SHELL-23, answer saved without the sender:** A server test shall record the second Daily pick while the push call raises and assert that both picks are saved.
- **E17-REQ-20 — DAILY-02, 520 questions:** A database test shall assert that the built-in question pool holds exactly 520 questions.
- **E17-REQ-20 — DAILY-02, random pick:** A database test shall assert that the pool's pick is random, failing for a fixed order and never by chance.
- **E17-REQ-31 — Line already covered:** IF an existing test already covers a Missing line, THEN the builder shall record that test in the plan instead of adding one.
- **E17-REQ-32 — App differs from the trace:** IF the app differs from what a trace item states, THEN the builder shall record it in the ledger and leave that line open.

## Invariants & Boundaries

- Binding invariants: `INV-1` (test files only), `INV-2` (app change needed), `INV-5` (nothing narrowed), `INV-6` (file limits), `INV-7` (new test red on break)
- Must not change: any migration; a break made for a proof is on the local stack only and undone in the same step.
- Must not: leave the one global `push_sender_settings` row changed after a test; the `api` push specs depend on it.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| AUTH-29, INV-7 | On the local stack only: the insert rule, the one-pending-request rule, then the read rule, each loosened in turn | Its 3 tests fail, each on its own break | Database test (`supabase/tests/database`); break once, see red; restore, see green; both runs in the plan |
| AUTH-30, INV-7 | The recipient check, the pending check, then the already-linked check taken out of the accept and decline functions in turn | Its 3 tests fail, each on its own break | Database test (`supabase/tests/database`); break once, see red; restore, see green; both runs in the plan |
| SHELL-12, INV-7 | The bell's read made to drop partner-request lines for a linked account | Its test fails | Database test (`supabase/tests/database`); break once, see red; restore, see green; both runs in the plan |
| SHELL-23, INV-7 | The pick function made to fail when its push call raises | Its test fails | Database test (`supabase/tests/database`), so the changed sender setting rolls back; break once, see red; restore, see green; both runs in the plan |
| DAILY-02, INV-7 | One built-in question removed; then the pick made to follow a fixed order | Its 2 tests fail, each on its own break | Database test (`supabase/tests/database`); break once, see red; restore, see green; both runs in the plan |
| E17-REQ-31, E17-REQ-32 | A Missing line already covered, or the app differing from the item | No test added for that line | The plan names the existing test, or the ledger entry |

Verify: run the commands below, with any new file the story adds; the plan lists each of the 10 Missing lines with its test and its red and green runs.

```bash
supabase test db
npx playwright test tests/api --project=api   # only if an api spec changes
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- source — _bmad-output/test-artifacts/trace/traceability-matrix-system.md, sections Gap Analysis and Detailed Mapping (AUTH-29, AUTH-30, SHELL-12, SHELL-23, DAILY-02)
- rule — AGENTS.md, section Known pitfalls (Supabase policy work; pgTAP helpers are declared inline; `policies_are` arrays)

## Notes

- Decision: 2026-12-03 (PO) waits on story 5: both may change the push API specs, which rewrite the one global `push_sender_settings` row.
- Decision: 2026-12-03 (PO) risk low: new tests on the local server; no migration.
- The refusals the trace expects, for the builder to confirm in the migrations: code 42501 for a request in another person's name, 23505 for a second pending request, the messages 'Only the recipient can decline a partner request' and 'One or both users already have a partner'.
- DAILY-02's existing count check is "at least 500" (`43_daily_question_pool.sql`, POOL-001). The random pick is shown without chance, for example by two seeded draws that differ, if the function draws from the seeded generator; if it does not, the builder records the method in the plan.
