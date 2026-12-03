---
id: 6
type: story
title: "Component and Daily API unit tests hold at any hour and pin what they name"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-14, E17-REQ-15, E17-REQ-16, E17-REQ-17]
invariants: [INV-1, INV-2, INV-3, INV-4, INV-5, INV-6]
context: [_bmad-output/test-artifacts/test-review/verified-findings-2026-12-02.md]
after: []
refined: true
hitl: false
risk: low
---

# Component and Daily API unit tests hold at any hour and pin what they name

## Description

Five component tests in section F read the real clock twice and fail on a working app when midnight, or a minute change, falls between the two reads. Two groups of Daily API tests pass with the code they name removed. The first five pin the clock; the rest assert the exact timeout and error code.

## Requirements

- **E17-REQ-14 — Pinned clock:** Each test of items 1 to 5 shall fake only `Date`, set to a fixed moment.
- **E17-REQ-14 — Literal dates:** Each test of items 1 to 4 shall assert literal dates in place of dates read from the clock.
- **E17-REQ-14 — Real timers back:** WHEN a test of items 1 to 5 ends, its file shall restore real timers.
- **E17-REQ-15 — Timeout bound:** Each of the seven "bounds the request" sites shall assert that the request carries the signal `AbortSignal.timeout` gave for `REQUEST_TIMEOUT_MS`.
- **E17-REQ-16 — Transport code:** The `fetchDailyDay` and `fetchCoupleStreak` error tests shall assert the error's name and its code `transport`.
- **E17-REQ-17 — Finding no longer true:** IF a finding no longer holds in the current code, THEN the builder shall record the evidence in the plan instead of changing the test.

## Invariants & Boundaries

- Binding invariants: `INV-1` (test files only), `INV-2` (app change needed), `INV-3` (red on break, items 8 and 9), `INV-4` (faked-clock proof, items 1 to 5), `INV-5` (nothing narrowed), `INV-6` (file limits)
- Must not change: `setTimeout` stays real in every file, so Testing Library waits and user-event keep working.
- Must not change: the three item 9 sites the source lists as already guarded.

## Verification

For items 1 to 5 the demonstration runs once, before the fix, with app code untouched: set a faked clock just before the boundary, move it across the boundary between the fixture and the check, and see the old test fail. No demonstration test is kept.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| F1, INV-4 | Clock moved across local midnight between the fixture read and the click | Old test fails; fixed test passes | Both runs in the plan |
| F2, INV-4 | Clock moved across local midnight between the render and the click | Old test fails; fixed test passes | Both runs in the plan |
| F3, INV-4 | Clock moved across a minute change between the page's last render and the test's own clock read | Old test fails; fixed test passes | Both runs in the plan |
| F4, INV-4 | Clock moved across local midnight between building the fixture and the page's last render | The two edge tests of the old file fail; the fixed file passes | Both runs in the plan |
| F5, INV-4 | Clock moved across local midnight between the fixture and the event page's last render | Old test fails; fixed test passes | Both runs in the plan |
| F8, INV-3 | The request's timeout signal replaced with one that never aborts, at each of the seven call sites | Each site's test fails | Break once each, see red; restore, see green; runs in the plan |
| F9, INV-3 | `if (error) throw error` removed from `fetchDailyDay` and from `fetchCoupleStreak` | Each test fails | Same |
| INV-6 | The three files that start at 980 or 981 lines | None passes 1,000 lines; a file that would is split by subject with its tests moved unchanged | `wc -l` on every changed file, in the plan |

Verify: run the command below; the plan lists findings 1, 2, 3, 4, 5, 8 and 9 with their runs.

```bash
npx vitest run src/components/love-notes/__tests__/NoteReply.test.tsx src/components/love-notes/__tests__/NoteReplyBox.keepPlace.test.tsx src/components/Settings/__tests__/Settings.datePages.test.tsx src/components/Settings/__tests__/Settings.dates.test.tsx src/components/Settings/__tests__/Settings.eventPages.test.tsx src/api/__tests__/dailyQuestionApi.test.ts
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- source — _bmad-output/test-artifacts/test-review/verified-findings-2026-12-02.md, section F (items 1, 2, 3, 4, 5, 8, 9)
- rule — AGENTS.md, section Known pitfalls

## Notes

- Decision: 2026-12-03 (owner) proof for items 1 to 5 is the faked-clock demonstration above, not red on break: these tests already go red on a broken app, so breaking the app proves nothing about the fix.
- Decision: 2026-12-03 (PO) risk low: unit tests only.
- Code (read at `749ae1dd`): `Settings.datePages.test.tsx` is 981 lines, `Settings.eventPages.test.tsx` 980 and `dailyQuestionApi.test.ts` 980. Item 8 adds lines at seven sites of the last one, so it may need the split INV-6 names.
