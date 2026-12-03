---
id: 1
type: story
title: "Browser tests no longer fail when a run crosses a day change"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-01, E17-REQ-02, E17-REQ-03, E17-REQ-17]
invariants: [INV-1, INV-2, INV-5, INV-6]
context: [_bmad-output/test-artifacts/test-review/verified-findings-2026-12-02.md]
after: []
refined: true
hitl: false
risk: medium
---

# Browser tests no longer fail when a run crosses a day change

## Description

Section A's eleven findings name ten browser specs that fail on a working app when a run crosses a day change. Nine specs get a one-line wait before their first date-dependent step; the late-answer spec also needs the wait helper to take the midnights of the two zones its pages use.

## Requirements

- **E17-REQ-03 — Helper takes the turns:** WHERE a caller names the turns to avoid, the day-change wait helper shall wait clear of those turns.
- **E17-REQ-03 — Default kept:** WHERE a caller names no turns, the day-change wait helper shall wait clear of 00:00 and 08:00 as it does today.
- **E17-REQ-02 — Two zones' midnights:** WHEN a late-answer browser test starts, the test shall wait clear of 10:00 UTC and 11:00 UTC before it reads a zone's day.
- **E17-REQ-01 — Day-change guard:** WHEN a test of items 3 to 12 starts, the test shall call `waitClearOfDailyTurns(testInfo)` before its first date-dependent seed, clear or read.
- **E17-REQ-17 — Finding no longer true:** IF a finding no longer holds in the current code, THEN the builder shall record the evidence in the plan instead of changing the test.

## Invariants & Boundaries

- Binding invariants: `INV-1` (test files only), `INV-2` (app change needed), `INV-5` (nothing narrowed), `INV-6` (file limits)
- Must not change: what the 20 spec files that already call the wait get from it.
- Must not change: any device's clock; the helper is proven with a faked clock in its unit test.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| A2, E17-REQ-03 | Helper given 10:00 and 11:00 UTC as turns; clock faked just before each, and on a clear clock | Wait ends 10 s past the turn; 0 on a clear clock | New unit cases in `tests/unit/helpers/events.test.ts`; they fail with the helper change taken out and pass with it back, both runs in the plan |
| A2, E17-REQ-03 | Helper called with no turns | Same answers as before the change | The file's existing unit cases pass unchanged |
| A2, E17-REQ-02 | Each of the three late-answer tests | The wait is its first step, before `zoneDay()` | Reviewer reads the place; the spec passes |
| A3, A4, A8 | The setup fixture of each spec | The wait runs before `clearPairDays` | Reviewer reads the place; the spec passes |
| A7 | The `thread` fixture | The wait runs before `clearPairDays` | Reviewer reads the place; the spec passes |
| A5, A6 | `daily-streak.spec.ts`'s `beforeEach` | One wait there covers both findings | Reviewer reads the place; the spec passes |
| A9, A10 | Each bell spec's `beforeEach` | The wait runs before `clearPairDays` | Reviewer reads the place; the spec passes |
| A11, A12 | Each test | The wait runs right after `test.setTimeout(120_000)`, before `clearPairDays` | Reviewer reads the place; the spec passes |
| E17-REQ-17 | A finding already fixed in the current code | Plan names the commit or line that fixed it; no change made | Reviewer reads the plan |

Verify: run the two commands below; the plan lists all eleven findings, each with its guard's place or its unit-case runs.

```bash
npx vitest run tests/unit/helpers/events.test.ts
npx playwright test tests/e2e/daily/daily-late-answer.spec.ts tests/e2e/daily/daily-streak-milestone.spec.ts tests/e2e/daily/daily-streak-up.spec.ts tests/e2e/daily/daily-streak.spec.ts tests/e2e/notes/love-notes-reply-open.spec.ts tests/e2e/notes/love-notes-reply.spec.ts tests/e2e/notes/notification-bell-kinds.spec.ts tests/e2e/notes/notification-bell.spec.ts tests/e2e/partner/partner-past-questions.spec.ts tests/e2e/partner/partner-streak.spec.ts
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- source — _bmad-output/test-artifacts/test-review/verified-findings-2026-12-02.md, section A (items 2 to 12)
- rule — AGENTS.md, section Known pitfalls

## Notes

- Decision: 2026-12-03 (owner) proof for items 3 to 12 is the guard's place, read by the reviewer, and the spec still passing: a browser run cannot be pinned to midnight and nobody changes the Mac's clock. Breaking the app proves nothing here, since these tests already go red on a broken app.
- Decision: 2026-12-03 (owner) proof for item 2 is the helper's new unit cases, which fail with the helper change taken out.
- Decision: 2026-12-03 (PO) risk medium: the helper is shared by 20 spec files, and a wrong change would let their runs cross a day change again.
- Neither zone has daylight saving, so their midnights are fixed: Pacific/Kiritimati at 10:00 UTC and Pacific/Pago_Pago at 11:00 UTC.
- Code (read at `749ae1dd`): `tests/support/helpers/events.ts` already has a private `msUntilClearOf(now, windowMs, turns)` that `msUntilClearOfDailyTurns` feeds with 00:00 and 08:00. The source's line numbers for the four `tests/e2e/daily` specs have moved since it was checked. `daily-streak.spec.ts` calls the wait in one newer test only; its `beforeEach` still has none, so findings 5 and 6 are open.
