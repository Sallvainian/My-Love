---
id: 4
type: story
title: "Service unit tests fail when the error or query they name is wrong"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-08, E17-REQ-09, E17-REQ-17]
invariants: [INV-1, INV-2, INV-3, INV-5, INV-6]
context: [_bmad-output/test-artifacts/test-review/verified-findings-2026-12-02.md]
after: []
refined: true
hitl: false
risk: low
---

# Service unit tests fail when the error or query they name is wrong

## Description

Four unit tests in section D pass with the code they name removed: two accept any error, and two check queries in a loop that may run zero times. Each gets the exact value to assert.

## Requirements

- **E17-REQ-08 — getEvent's database error:** The `getEvent` database-error test shall assert the mapped permission message.
- **E17-REQ-08 — Refused push setting:** The `savePushPreference` refused-write test shall assert the error's code `transport` and its permission message.
- **E17-REQ-09 — Queries counted:** Each of the two `getEventsPage` page-count tests shall assert that two queries were sent before it checks them.
- **E17-REQ-17 — Finding no longer true:** IF a finding no longer holds in the current code, THEN the builder shall record the evidence in the plan instead of changing the test.

## Invariants & Boundaries

- Binding invariants: `INV-1` (test files only), `INV-2` (app change needed), `INV-3` (red on break), `INV-5` (nothing narrowed), `INV-6` (file limits)
- Out of scope: adding the exact page-range pin the source calls optional under item 10.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| D4, INV-3 | `getEvent`'s database-error branch removed | The test fails | Break once, see red; restore, see green; both runs in the plan |
| D7, INV-3 | `if (error) throw error` removed from `savePushPreference` | The test fails | Same |
| D9, INV-3 | `getEventsPage` returns early with no read for a page count of 0, a negative or NaN | All three cases fail | Same |
| D10, INV-3 | `getEventsPage` sends no query for an over-cap page count | The test fails | Same |

Verify: run the command below; the plan lists findings 4, 7, 9 and 10 with their red and green runs.

```bash
npx vitest run tests/unit/services/eventsService.test.ts tests/unit/services/pushPreferencesService.test.ts
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- source — _bmad-output/test-artifacts/test-review/verified-findings-2026-12-02.md, section D (items 4, 7, 9, 10)
- rule — AGENTS.md, section Known pitfalls

## Notes

- Decision: 2026-12-03 (PO) risk low: four assertions in two unit test files.
