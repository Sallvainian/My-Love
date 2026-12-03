---
id: 17
type: story
title: "Home tests cover the message pick, the Together card and Upcoming"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-24, E17-REQ-31, E17-REQ-32]
invariants: [INV-1, INV-2, INV-5, INV-6, INV-7]
context: [_bmad-output/test-artifacts/trace/traceability-matrix-system.md]
after: [10]
refined: true
hitl: false
risk: low
---

# Home tests cover the message pick, the Together card and Upcoming

## Description

Home states eight things no test proves: how many built-in messages there are and that drafts are left out, the Together card ticking and its "Not set yet", Upcoming's two-per-row layout and silence about more dates, and cards and the error sentence around a failed refresh.

## Requirements

Item ids and "Missing" lines are those of the trace's Gap Analysis.

- **E17-REQ-24 — HOME-01, 365 messages:** A unit test shall assert that the built-in message list holds exactly 365 messages.
- **E17-REQ-24 — HOME-01, draft left out:** A unit test shall assert that a custom message marked as a draft is never the day's message.
- **E17-REQ-24 — HOME-08, every second:** A test shall move a controlled clock one second and assert that the Together card reads one second more.
- **E17-REQ-24 — HOME-08, Not set yet:** A test shall assert that a linked couple with no start date sees the value "Not set yet".
- **E17-REQ-24 — HOME-11, two per row:** A browser test at phone width shall assert that Upcoming's first two cards share a row and the third starts the next.
- **E17-REQ-24 — HOME-11, nothing says more:** A browser test with seven upcoming dates shall assert six cards and no text saying more exist.
- **E17-REQ-24 — HOME-13, cards through a failed refresh:** A screen test shall fail a refresh while cards are on Home and assert that the cards stay.
- **E17-REQ-24 — HOME-13, whole error sentence:** A test shall assert the whole sentence "Unable to load events — check your connection, then come back to Home."
- **E17-REQ-31 — Line already covered:** IF an existing test already covers a Missing line, THEN the builder shall record that test in the plan instead of adding one.
- **E17-REQ-32 — App differs from the trace:** IF the app differs from what a trace item states, THEN the builder shall record it in the ledger and leave that line open.

## Invariants & Boundaries

- Binding invariants: `INV-1` (test files only), `INV-2` (app change needed), `INV-5` (nothing narrowed), `INV-6` (file limits), `INV-7` (new test red on break)
- Must not: install a browser clock at a fixed date; use `clockAnchor()` and wait clear of the day change before a date-dependent seed.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| HOME-01, INV-7 | One built-in message removed; then drafts let into the pick | Its 2 tests fail, each on its own break | Unit test; break once, see red; restore, see green; both runs in the plan |
| HOME-08, INV-7 | The card's tick stopped; then the value's words changed | Its 2 tests fail, each on its own break | Component test; break once, see red; restore, see green; both runs in the plan |
| HOME-11, INV-7 | The grid made one card per row; then a "more" line added | Its 2 tests fail, each on its own break | Playwright (`chromium`) at 390x844; break once, see red; restore, see green; both runs in the plan |
| HOME-13, INV-7 | Cards cleared on a failed refresh; then the sentence shortened | Its 2 tests fail, each on its own break | Component test or Playwright (`chromium`); break once, see red; restore, see green; both runs in the plan |
| E17-REQ-31, E17-REQ-32 | A Missing line already covered, or the app differing from the item | No test added for that line | The plan names the existing test, or the ledger entry |

Verify: run the commands below, with any new file the story adds; the plan lists each of the 8 Missing lines with its test and its red and green runs.

```bash
npx vitest run tests/unit/utils/messageRotation.test.ts tests/unit/App.eventsSession.test.tsx src/components/RelationshipTimers
npx playwright test tests/e2e/home --project=chromium
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- source — _bmad-output/test-artifacts/trace/traceability-matrix-system.md, sections Gap Analysis and Detailed Mapping (HOME-01, HOME-08, HOME-11, HOME-13)
- rule — AGENTS.md, section Known pitfalls

## Notes

- Decision: 2026-12-03 (PO) waits on story 10: it changes the Together card and its tests, which HOME-08's tests read.
- Decision: 2026-12-03 (PO) risk low: new tests; no app change.
- `tests/unit/App.eventsSession.test.tsx` is 890 lines; a new screen test goes in a new file if it would take it past 1,000 (INV-6).
- HOME-11's absence check (nothing says more exist) runs only after the six cards are on screen.
