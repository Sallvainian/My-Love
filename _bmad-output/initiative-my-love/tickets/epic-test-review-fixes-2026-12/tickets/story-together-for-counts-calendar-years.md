---
id: 10
type: story
title: "\"Together for\" counts calendar years"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-40, E17-REQ-41]
invariants: [INV-5, INV-6, INV-8, INV-9]
context: [src/components/RelationshipTimers/TimeTogether.tsx]
after: []
refined: true
hitl: false
risk: low
---

# "Together for" counts calendar years

## Description

The Home card works out years as 365 days, so it turns a year one day early for every 29 February since the start. It counts by the calendar instead: a year on each anniversary of the start, and days since the latest one.

## Requirements

- **E17-REQ-40 — Calendar years:** The "Together for" card shall count one year for each anniversary of the start date and time that has passed.
- **E17-REQ-40 — 29 February start:** WHERE the start date is 29 February, the card shall count the anniversary on 28 February in a year without one.
- **E17-REQ-41 — Days since the anniversary:** The card shall count its days as whole 24-hour periods since the latest anniversary.
- **E17-REQ-41 — Before the first anniversary:** WHILE no anniversary has passed, the card shall count its days from the start date and time.
- **E17-REQ-41 — Clock in step:** The card's hours, minutes and seconds shall count the time left over after its whole days.

## Invariants & Boundaries

- Binding invariants: `INV-5` (nothing narrowed), `INV-6` (file limits), `INV-8` (fix proven), `INV-9` (fix stays narrow)
- Must not change: the card's layout and words, its once-a-second tick, "Not set yet" with no start date, or its absence with no partner.
- Must not change: the other countdown cards.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E17-REQ-40, INV-8 | Start 1 June 2020 10:00; clock at 1 June 2024 10:00:00 | "4 years 0 days" and "00h 00m 00s" | Component test with a controlled clock; fails with the fix reverted (today it reads "4 years 1 day") |
| E17-REQ-40, E17-REQ-41 | Same start; clock one second earlier | "3 years 365 days" and "23h 59m 59s" | Same test file; fails with the fix reverted (today it reads "4 years 0 days") |
| E17-REQ-40, INV-8 | Start 10 March 2019 09:00; clock at 10 March 2020 09:00 | "1 year 0 days" | Same test file; fails with the fix reverted (today it reads "1 year 1 day") |
| E17-REQ-40 | Start 29 February 2020 12:00; clock at 28 February 2021 12:00, and one second earlier | "1 year 0 days"; then "364 days", with no years part | Same test file; holds today, so it guards against a fix that lands on 1 March |
| E17-REQ-41 | Start 1 January 2026 08:00; clock at 1 March 2026 08:00 | "59 days", with no years part | Same test file; holds today, so it is a guard |
| Screen | Playwright at 390x844, a seeded start date | A screenshot of the card on Home | The builder opens it and names it in the plan; the reviewer opens it |

Verify: run the commands below; the plan records the red run (fix reverted) and the green run, and names the screenshot.

```bash
npx vitest run src/components/RelationshipTimers
npx playwright test tests/e2e/home --project=chromium
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- rule — AGENTS.md, section Known pitfalls (a test fails with its fix reverted; an E2E page clock is never a fixed date)
- rule — AGENTS.md, section Maintained by hand (a screenshot of each changed state at 390x844)

## Notes

- Decision: 2026-12-03 (owner) a start on 29 February has its anniversary on 28 February in other years, as the "Our anniversary" reminder counts it (`getNextAnniversaryDate` in `src/utils/countdownService.ts`).
- Assumption: days are whole 24-hour periods since the latest anniversary in the device's time zone, so the clock under them stays in step.
- Decision: 2026-12-03 (PO) risk low: one function behind one card, tested at each boundary.
- Code, read at `48712296`: `src/components/RelationshipTimers/TimeTogether.tsx:47-48` divides the total days by 365. The controlled clock is the component test's; the Playwright screenshot uses the live day.
