---
id: 2
type: story
title: "Settings date tests check dates they seeded themselves"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-04, E17-REQ-05, E17-REQ-06, E17-REQ-17]
invariants: [INV-1, INV-2, INV-3, INV-5, INV-6]
context: [_bmad-output/test-artifacts/test-review/verified-findings-2026-12-02.md]
after: []
refined: true
hitl: false
risk: low
---

# Settings date tests check dates they seeded themselves

## Description

Two Settings date tests in section B expect whatever dates earlier tests left on the couple. On a clean run they expect "Not set" and pass even if the page cannot show a stored date. Each test seeds the dates it expects and checks their exact text.

## Requirements

- **E17-REQ-04 — Partner birthday seeded:** The partner-birthday test of `date-pages.spec.ts` shall seed the partner's birthday before sign-in.
- **E17-REQ-04 — List dates seeded:** The dates-list test shall seed the start date, the wedding date and both birthdays for its worker's pair before sign-in.
- **E17-REQ-05 — Literal text:** Each of the two tests shall assert the literal formatted text of each date it seeded.
- **E17-REQ-05 — Fixed earlier year:** Each seeded start date and wedding date shall fall in a fixed earlier year, so its literal text never changes.
- **E17-REQ-06 — Rows restored:** WHEN either test ends, the test shall restore the rows it seeded on its worker's own pair.
- **E17-REQ-17 — Finding no longer true:** IF a finding no longer holds in the current code, THEN the builder shall record the evidence in the plan instead of changing the test.

## Invariants & Boundaries

- Binding invariants: `INV-1` (test files only), `INV-2` (app change needed), `INV-3` (red on break), `INV-5` (nothing narrowed), `INV-6` (file limits)
- Must not change: rows of any pair but the worker's own; no partner link, password or other worker's row is touched.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| B19 | Partner birthday seeded | The row reads the seeded date's literal text | The spec passes |
| B19, INV-3 | The page made unable to show or format the stored partner birthday | The test fails | Break once, see red; restore, see green; both runs in the plan |
| B20, B21, B22 | Start date, wedding date and both birthdays seeded | The four rows read the four literal strings | The spec passes |
| B20 to B22, INV-3 | The list made unable to show or format a stored date, one break for each of the three kinds of row | The test fails each time | Break once each, see red; restore, see green; runs in the plan |
| E17-REQ-06 | After each test, pass or fail | The pair's seeded rows are back as they were | A read of the rows after the spec ends, recorded in the plan |
| B19 | The header of `date-pages.spec.ts`, which says it seeds and writes nothing | It says what the test now seeds and restores | Reviewer reads the header |

Verify: run the command below; the plan lists findings 19 to 22 with their red and green runs.

```bash
npx playwright test tests/e2e/settings/date-pages.spec.ts tests/e2e/settings/dates-list.spec.ts
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- source — _bmad-output/test-artifacts/test-review/verified-findings-2026-12-02.md, section B (items 19 to 22)
- rule — AGENTS.md, section Known pitfalls

## Notes

- Decision: 2026-12-03 (PO) risk low: two tests and their own pair's rows.
- One change in the dates-list test covers findings 20, 21 and 22 (source).
- The Dates list writes a one-time date as `Sat 14 Nov` in the current year and `3 Feb 2022` in another (`tests/support/helpers/dates-list-format.ts`), so a date seeded in the current year would change its text at the new year.
- No stack reset is needed or wanted: the tests seed their own dates, and the local stack is shared.
- The pair is the worker's own pool pair, as `birthdays-wedding.spec.ts` treats it when it resets the same rows.
- Story 3 changes `date-pages.spec.ts` after this story.
