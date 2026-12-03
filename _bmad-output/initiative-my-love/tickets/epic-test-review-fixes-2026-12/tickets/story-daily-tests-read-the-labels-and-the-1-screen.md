---
id: 15
type: story
title: "Daily tests read the labels and the +1 screen"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-22, E17-REQ-31, E17-REQ-32]
invariants: [INV-1, INV-2, INV-5, INV-6, INV-7]
context: [_bmad-output/test-artifacts/trace/traceability-matrix-system.md]
after: []
refined: true
hitl: false
risk: low
---

# Daily tests read the labels and the +1 screen

## Description

Daily's tests find its buttons and cards by test id and never read their labels, and nothing looks at the +1 screen's flame or its rolling number. Eight component tests read them.

## Requirements

Item ids and "Missing" lines are those of the trace's Gap Analysis.

- **E17-REQ-22 — DAILY-04, Send my pick:** A Daily test shall assert that the send button reads "Send my pick".
- **E17-REQ-22 — DAILY-06, Your pick:** A Daily test shall assert the label "Your pick" over the pick on the waiting screen.
- **E17-REQ-22 — DAILY-06, dashed card:** A Daily test shall assert that the "Waiting on" card is drawn with a dashed outline.
- **E17-REQ-22 — DAILY-07, You:** A Daily test shall assert the label "You" over the person's own pick on the reveal.
- **E17-REQ-22 — DAILY-11, Your pick, unsent:** A Daily test shall assert the label "Your pick" on the card of a pick kept on the phone.
- **E17-REQ-22 — DAILY-14, loading line:** A Daily test shall assert that the loading line reads "Loading today's question…".
- **E17-REQ-22 — DAILY-28, orange flame:** A Daily test shall assert that the +1 screen's ring holds a filled orange flame, also with Reduce Motion on.
- **E17-REQ-22 — DAILY-28, number rolls:** A Daily test shall assert that the +1 screen's number slot holds the old total leaving and the new total arriving.
- **E17-REQ-31 — Line already covered:** IF an existing test already covers a Missing line, THEN the builder shall record that test in the plan instead of adding one.
- **E17-REQ-32 — App differs from the trace:** IF the app differs from what a trace item states, THEN the builder shall record it in the ledger and leave that line open.

## Invariants & Boundaries

- Binding invariants: `INV-1` (test files only), `INV-2` (app change needed), `INV-5` (nothing narrowed), `INV-6` (file limits), `INV-7` (new test red on break)

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| DAILY-04, INV-7 | The button's words changed | Its test fails | Component test; break once, see red; restore, see green; both runs in the plan |
| DAILY-06, INV-7 | The label removed; then the dashed outline removed | Its 2 tests fail, each on its own break | Component test; break once, see red; restore, see green; both runs in the plan |
| DAILY-07, INV-7 | The label removed | Its test fails | Component test; break once, see red; restore, see green; both runs in the plan |
| DAILY-11, INV-7 | The label removed | Its test fails | Component test; break once, see red; restore, see green; both runs in the plan |
| DAILY-14, INV-7 | The line's words changed | Its test fails | Component test; break once, see red; restore, see green; both runs in the plan |
| DAILY-28, INV-7 | The orange flame removed from the ring; then the outgoing number removed | Its 2 tests fail, each on its own break | Component test; break once, see red; restore, see green; both runs in the plan |
| E17-REQ-31, E17-REQ-32 | A Missing line already covered, or the app differing from the item | No test added for that line | The plan names the existing test, or the ledger entry |

Verify: run the commands below, with any new file the story adds; the plan lists each of the 8 Missing lines with its test and its red and green runs.

```bash
npx vitest run src/components/DailyQuestion
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- source — _bmad-output/test-artifacts/trace/traceability-matrix-system.md, sections Gap Analysis and Detailed Mapping (DAILY-04, DAILY-06, DAILY-07, DAILY-11, DAILY-14, DAILY-28)
- rule — AGENTS.md, section Known pitfalls

## Notes

- Decision: 2026-12-03 (PO) risk low: component tests of one screen.
- `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx` is 977 lines; DAILY-28's two tests go in a new file (INV-6).
- Story 1 changes the Daily browser specs; this story stays in the component tests, so it does not wait on it.
