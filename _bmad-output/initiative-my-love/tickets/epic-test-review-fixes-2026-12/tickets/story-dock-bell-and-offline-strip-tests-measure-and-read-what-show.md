---
id: 22
type: story
title: "Dock, bell and offline strip tests measure and read what shows"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-29, E17-REQ-31, E17-REQ-32]
invariants: [INV-1, INV-2, INV-5, INV-6, INV-7]
context: [_bmad-output/test-artifacts/trace/traceability-matrix-system.md]
after: [3]
refined: true
hitl: false
risk: low
---

# Dock, bell and offline strip tests measure and read what shows

## Description

Eight behaviours of the app's frame have no test: page content stopping at the side dock, the 1 second wait of a step back, bold and plain bell lines, the bell's saved lines offline and after a failed refresh, and the reconnecting strip.

## Requirements

Item ids and "Missing" lines are those of the trace's Gap Analysis.

- **E17-REQ-29 — SHELL-03, content stops at the strip:** A browser test with an 84 px side inset shall assert that page content ends at the strip's edge, on either side.
- **E17-REQ-29 — SHELL-05, one second:** A store test shall assert that the chosen screen is not landed at 999 ms and is landed at 1,000 ms.
- **E17-REQ-29 — SHELL-10, bold and plain:** A bell test shall assert that an unread line's text is bold and a read line's text is plain.
- **E17-REQ-29 — SHELL-18, saved lines first:** A browser test shall reload with the bell's read aborted, then offline, and assert the saved line and its dot show.
- **E17-REQ-29 — SHELL-18, failed refresh:** A browser test shall fail the bell's read while a line shows and assert that the line and dot stay.
- **E17-REQ-29 — SHELL-33, reconnecting words:** A strip test shall assert "Connecting..." and "Reconnecting to the network..." after the connection returns.
- **E17-REQ-29 — SHELL-33, 1.5 seconds:** A strip test shall assert the strip still shows at 1,499 ms and is gone at 1,500 ms.
- **E17-REQ-29 — SHELL-33, under Past questions:** A test shall assert the offline strip under the Past questions page's own bar.
- **E17-REQ-31 — Line already covered:** IF an existing test already covers a Missing line, THEN the builder shall record that test in the plan instead of adding one.
- **E17-REQ-32 — App differs from the trace:** IF the app differs from what a trace item states, THEN the builder shall record it in the ledger and leave that line open.

## Invariants & Boundaries

- Binding invariants: `INV-1` (test files only), `INV-2` (app change needed), `INV-5` (nothing narrowed), `INV-6` (file limits), `INV-7` (new test red on break)
- Must not: read the dock's form from anything but the emulated safe-area inset; no user agent or screen size tricks.
- Must not: fake `setTimeout` under user-event without the set-up AGENTS.md names.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| SHELL-03, INV-7 | The side padding removed from the page | Its test fails | Playwright (`chromium`) with an emulated side inset; break once, see red; restore, see green; both runs in the plan |
| SHELL-05, INV-7 | The wait changed from 1,000 ms | Its test fails | Store test with a faked clock; break once, see red; restore, see green; both runs in the plan |
| SHELL-10, INV-7 | An unread line's weight made plain | Its test fails | Component test; break once, see red; restore, see green; both runs in the plan |
| SHELL-18, INV-7 | The saved lines not shown until the server answers; then the lines cleared on a failed read | Its 2 tests fail, each on its own break | Playwright (`chromium`); break once, see red; restore, see green; both runs in the plan |
| SHELL-33, INV-7 | The words changed; the 1.5 seconds changed; the strip removed from the Past questions page | Its 3 tests fail, each on its own break | Component test with a faked clock; break once, see red; restore, see green; both runs in the plan |
| E17-REQ-31, E17-REQ-32 | A Missing line already covered, or the app differing from the item | No test added for that line | The plan names the existing test, or the ledger entry |

Verify: run the commands below, with any new file the story adds; the plan lists each of the 8 Missing lines with its test and its red and green runs.

```bash
npx vitest run src/components/Navigation src/components/PartnerView src/hooks/__tests__ src/components/shared/__tests__ tests/unit/stores/navigationSlice.dockWalk.test.ts
npx playwright test tests/e2e/notes/notification-bell.spec.ts tests/e2e/navigation tests/e2e/partner/partner-history.spec.ts --project=chromium
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- source — _bmad-output/test-artifacts/trace/traceability-matrix-system.md, sections Gap Analysis and Detailed Mapping (SHELL-03, SHELL-05, SHELL-10, SHELL-18, SHELL-33)
- rule — AGENTS.md, section Known pitfalls
- rule — AGENTS.md, section Maintained by hand (the dock and `--dock-left`/`--dock-right`; user-event under a faked clock; saved data on the first frame)

## Notes

- Decision: 2026-12-03 (PO) waits on story 3: it changes the notification-bell specs and moves the bell's read glob into `tests/support/helpers/reads.ts`, which SHELL-18's tests use.
- Decision: 2026-12-03 (PO) risk low: new tests; no app change.
- A side inset is already emulated by the shared helper in `tests/support/helpers/love-notes-thread.ts` (`SIDE_COLUMN`, 84 px) and by an inline call in `tests/e2e/partner/partner-history.spec.ts`; SHELL-03 uses the shared helper and makes no third copy.
- `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx` is 878 lines; SHELL-33's strip test goes in a new file if it would take it past 1,000 (INV-6).
- SHELL-18's listeners and counters are attached before sign-in, and its checks start from the first frame after start-up ends.
