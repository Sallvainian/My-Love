---
id: 5
type: story
title: "Push API and send-push tests pin the exact value they name"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-10, E17-REQ-11, E17-REQ-12, E17-REQ-13, E17-REQ-17]
invariants: [INV-1, INV-2, INV-3, INV-5, INV-6]
context: [_bmad-output/test-artifacts/test-review/verified-findings-2026-12-02.md]
after: []
refined: true
hitl: false
risk: low
---

# Push API and send-push tests pin the exact value they name

## Description

Section E's three findings sit in two API tests that follow the server's own answer or accept any value, and section G's payload test checks only that a sound key exists. Each test asserts the exact value instead.

## Requirements

- **E17-REQ-10 — Held flag:** The daily-nudge API test shall assert the held flag equals "the host clock is before 08:00" before it branches.
- **E17-REQ-11 — Closing instant:** The daily-nudge API test shall assert that `closes_at` equals the host-local midnight after the seeded day.
- **E17-REQ-12 — Refusal code:** The love-note push API test shall assert the refusal's error code on the forged write and on the count call.
- **E17-REQ-12 — Not a permission refusal:** IF the wire returns a code that is no permission refusal, THEN the builder shall record it in the plan instead of asserting it.
- **E17-REQ-13 — Image note's sound:** The send-push payload test shall assert that a love note with an image carries the sound `default`.
- **E17-REQ-17 — Finding no longer true:** IF a finding no longer holds in the current code, THEN the builder shall record the evidence in the plan instead of changing the test.

## Invariants & Boundaries

- Binding invariants: `INV-1` (test files only), `INV-2` (app change needed), `INV-3` (red on break), `INV-5` (nothing narrowed), `INV-6` (file limits)
- Must not change: the client call the daily-nudge test exists for.
- Out of scope: the report's `record_daily_nudge` fix, the optional zone change, and the report's rename of the payload test.

## Verification

Database breaks are made on the local stack only and undone in the same step; no migration is added.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E1, INV-3 | `send_daily_nudge` gives the wrong held flag for the hour of the run (always held after 08:00, never held before) | The test fails | Break once, see red; restore, see green; both runs in the plan |
| E2, INV-3 | `closes_at` comes back one day late | The test fails | Same |
| E7, INV-3 | The count function is renamed | The count line fails | Same |
| E7 | First run of the changed test | The code seen over the wire is 42501, or the plan says what it was | The plan names the code seen |
| G1, INV-3 | `buildLoveNotePayload` gives a note with an image another sound | The payload test fails | Same as E1 |
| E2 | The file header's pointer to where exact instants are checked | It names the pgTAP file that checks them | Reviewer reads the header |

Verify: run the two commands below; the plan lists findings E1, E2, E7 and G1 with their red and green runs.

```bash
npx playwright test --project=api tests/api/push-daily-nudge.spec.ts tests/api/push-love-note-trigger.spec.ts
deno test --no-lock supabase/functions/send-push/
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- source — _bmad-output/test-artifacts/test-review/verified-findings-2026-12-02.md, sections E (items 1, 2, 7) and G (item 1)
- rule — AGENTS.md, section Known pitfalls

## Notes

- Decision: 2026-12-03 (PO) section G's one line is built here, not in a story of its own.
- Decision: 2026-12-03 (PO) risk low: four assertions; the breaks touch only the local database and are undone.
- E7's break is the rename: opening the function to signed-in users would fail the old check too, so it shows nothing about the fix. A code that means "function not found" must never be asserted: that is the dead check the finding describes.
- The held flag turns at 08:00, so a break must give a different flag at the hour of the run; the test already waits clear of 08:00 and midnight.
- Code (read at `749ae1dd`): `payload.test.ts` changed after the source was checked; its "default sound" test still checks only the key list.
