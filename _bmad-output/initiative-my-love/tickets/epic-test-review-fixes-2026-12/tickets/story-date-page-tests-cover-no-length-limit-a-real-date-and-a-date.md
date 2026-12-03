---
id: 18
type: story
title: "Date page tests cover no length limit, a real date and a date already deleted"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-25, E17-REQ-31, E17-REQ-32]
invariants: [INV-1, INV-2, INV-5, INV-6, INV-7]
context: [_bmad-output/test-artifacts/trace/traceability-matrix-system.md]
after: [6]
refined: true
hitl: false
risk: low
---

# Date page tests cover no length limit, a real date and a date already deleted

## Description

Four date-page behaviours have no test on a screen: the New anniversary form taking long text, a Date page refusing an empty date, deleting an anniversary the partner already deleted, and the sentence shown when the start date is set with no partner.

## Requirements

Item ids and "Missing" lines are those of the trace's Gap Analysis.

- **E17-REQ-25 — HOME-18, no length limit:** A test shall type a 300-character name and a 600-character note into the New anniversary form and assert both are sent whole.
- **E17-REQ-25 — HOME-20, empty date:** A test shall empty the Date page of an event and of an anniversary and assert that Save stays disabled.
- **E17-REQ-25 — HOME-21, anniversary already deleted:** A test shall delete an anniversary the partner already deleted and assert a return to the Dates list with no error.
- **E17-REQ-25 — HOME-24, whole link sentence:** A screen test shall run the real save with no partner and assert "Link a partner first to set your start date" on the page.
- **E17-REQ-31 — Line already covered:** IF an existing test already covers a Missing line, THEN the builder shall record that test in the plan instead of adding one.
- **E17-REQ-32 — App differs from the trace:** IF the app differs from what a trace item states, THEN the builder shall record it in the ledger and leave that line open.

## Invariants & Boundaries

- Binding invariants: `INV-1` (test files only), `INV-2` (app change needed), `INV-5` (nothing narrowed), `INV-6` (file limits), `INV-7` (new test red on break)

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| HOME-18, INV-7 | A length limit added to the New anniversary form | Its test fails | Component test; break once, see red; restore, see green; both runs in the plan |
| HOME-20, INV-7 | The Date pages' check for a date removed | Its test fails | Component test; break once, see red; restore, see green; both runs in the plan |
| HOME-21, INV-7 | An already-deleted anniversary treated as a failed delete | Its test fails | Component test or Playwright (`chromium`); break once, see red; restore, see green; both runs in the plan |
| HOME-24, INV-7 | The sentence reworded in the store's save | Its test fails | Component test; break once, see red; restore, see green; both runs in the plan |
| E17-REQ-31, E17-REQ-32 | A Missing line already covered, or the app differing from the item | No test added for that line | The plan names the existing test, or the ledger entry |

Verify: run the commands below, with any new file the story adds; the plan lists each of the 4 Missing lines with its test and its red and green runs.

```bash
npx vitest run src/components/Settings
npx playwright test tests/e2e/settings --project=chromium   # only the specs the story changes
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- source — _bmad-output/test-artifacts/trace/traceability-matrix-system.md, sections Gap Analysis and Detailed Mapping (HOME-18, HOME-20, HOME-21, HOME-24)
- rule — AGENTS.md, section Known pitfalls

## Notes

- Decision: 2026-12-03 (PO) waits on story 6: it changes `Settings.datePages.test.tsx` and `Settings.eventPages.test.tsx`.
- Decision: 2026-12-03 (PO) risk low: new tests; no app change.
- `Settings.datePages.test.tsx` is 981 lines and `Settings.eventPages.test.tsx` 980; new tests there go in new files (INV-6).
- HOME-24's sentence shows on the Date page under Together since, and the store's save writes it. The existing wedding test hands the page a mocked refusal carrying the sentence, so a copy of it could not go red; this test runs the real save. If no screen state reaches that save with no partner (the Together since page leaves for Dates when no couple is loaded), the builder records it (E17-REQ-32).
- HOME-20 names an empty or impossible date. A date field hands an impossible value on as empty, so the page test is the empty one; the builder records the parser's existing test for the impossible date (E17-REQ-31).
