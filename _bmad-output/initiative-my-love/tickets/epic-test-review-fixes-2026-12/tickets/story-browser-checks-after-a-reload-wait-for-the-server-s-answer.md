---
id: 3
type: story
title: "Browser checks after a reload wait for the server's answer"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-07, E17-REQ-17]
invariants: [INV-1, INV-2, INV-3, INV-5, INV-6]
context: [_bmad-output/test-artifacts/test-review/verified-findings-2026-12-02.md]
after: [1, 2]
refined: true
hitl: false
risk: low
---

# Browser checks after a reload wait for the server's answer

## Description

After a reload the app draws the copy saved on the device first, so thirteen checks in section C can pass before the server has answered. Nine fixes make each check wait for the reloaded page's own read, so a wrong server answer fails the test every time.

## Requirements

- **E17-REQ-07 — Read armed:** WHEN a section C test loads or reloads a page, the test shall arm that page's read before the load.
- **E17-REQ-07 — Answer awaited:** WHEN a section C test has loaded or reloaded a page, the test shall see the armed read answer before its checks run.
- **E17-REQ-07 — Thread settled:** WHEN a love-notes reply test reloads a page, the test shall wait until that page's thread has finished loading before its box checks.
- **E17-REQ-07 — Dot checked after a signal:** The bell test of item 68 shall check the dot is hidden only after a signal that the reloaded page has read the bell.
- **E17-REQ-07 — Wedding page settled:** The Wedding page test shall wait until the date row is enabled before each heading and address check.
- **E17-REQ-17 — Finding no longer true:** IF a finding no longer holds in the current code, THEN the builder shall record the evidence in the plan instead of changing the test.

## Invariants & Boundaries

- Binding invariants: `INV-1` (test files only), `INV-2` (app change needed), `INV-3` (red on break), `INV-5` (nothing narrowed), `INV-6` (file limits)
- Must not change: the checks themselves; each keeps what it asserts and only runs later.
- Out of scope: the 43 network-first findings the source lists as not holding.

## Verification

Each break is an answer the server can return, or the page leaving, made once and never committed. Paired findings get one break each, because a run stops at its first failure. Where the read's answer alone does not give three reds, the builder may also wait for the store to settle, as items 51 to 56 do.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| C28 | The reload's daily-day answer takes the pinned line and the dot away | "a reload keeps them" fails | Red on three runs in a row; green restored |
| C34 | The event is gone from the server before the reload, so the list read and the read by id both answer without it | The date-page reload test fails | Red on three runs in a row; green restored |
| C51+52, C53+54, C55+56 | The reload's thread answer comes back without a reply's box, once on the own page alone and once on the partner's alone | Each of the three reload steps fails for each page | Red on three runs in a row for each break; green restored |
| C64 | A second line arrives in the reloaded page's bell answer | The one-line check fails | Red on three runs in a row; green restored |
| C65 | The server holds the line as read after the list was opened | The still-unread check fails | Red on three runs in a row; green restored |
| C68 | The dot stays on after the reload (a temporary app-code break is allowed for this row) | The hidden-dot check fails | Red on three runs in a row; green restored |
| C76+77 | The Wedding page leaves for the Dates list once its data arrives: once on the first load, and once on the reload alone | The test fails at the first-load check, then at the reload check | Red on three runs in a row for each break; green restored |
| C64, C65, C68 | The bell's read glob | One `*_READ` constant in `tests/support/helpers/reads.ts`, imported by every spec that names the read | A search finds the glob's text in `reads.ts` only |
| INV-5 | Every moved or delayed check | Same locator, same assertion as before | Reviewer compares the diff |

Verify: run the command below; the plan lists all thirteen findings under their nine fixes, each with its red and green runs.

```bash
npx playwright test tests/e2e/auth/login.spec.ts tests/e2e/daily/daily-late-answer.spec.ts tests/e2e/daily/daily-pinned-line.spec.ts tests/e2e/navigation/settings-navigation-rules.spec.ts tests/e2e/notes/love-notes-reply.spec.ts tests/e2e/notes/notification-bell-kinds.spec.ts tests/e2e/notes/notification-bell.spec.ts tests/e2e/settings/date-pages.spec.ts
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- source — _bmad-output/test-artifacts/test-review/verified-findings-2026-12-02.md, section C (items 28, 34, 51 to 56, 64, 65, 68, 76, 77)
- rule — AGENTS.md, section Known pitfalls

## Notes

- Decision: 2026-12-03 (PO) "three runs in a row" for the red proof: before the fix a broken build passed some runs and failed others, so one red run would not show the fix.
- Decision: 2026-12-03 (PO) risk low: the checks do not change, only when they run.
- Waits on stories 1 and 2: they change `daily-late-answer.spec.ts`, `love-notes-reply.spec.ts`, both notification-bell specs and `date-pages.spec.ts` first.
- The bell's read glob is defined locally in `daily-late-answer.spec.ts` (`NOTIFICATION_LINES_READ`) and typed in `login.spec.ts`. AGENTS.md keeps read globs in `tests/support/helpers/reads.ts` as `*_READ` constants and moves a helper a sibling spec defines locally, so the constant moves there and those two specs import it; no check in them changes.
- C34: the event page reads the event by id after the list answers and leaves only when both answer without it, so a list answer alone without the event changes nothing.
- Code (read at `749ae1dd`): `daily-pinned-line.spec.ts` changed after the source was checked; its "a reload keeps them" step still reloads with no read armed.
