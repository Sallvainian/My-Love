---
id: 16
type: story
title: "Partner linking tests read the request rows and their messages"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-23, E17-REQ-31, E17-REQ-32]
invariants: [INV-1, INV-2, INV-5, INV-6, INV-7]
context: [_bmad-output/test-artifacts/trace/traceability-matrix-system.md]
after: []
refined: true
hitl: false
risk: low
---

# Partner linking tests read the request rows and their messages

## Description

Linking a partner has six behaviours on screen that no test reads: the offline card on the Partner tab, the whole search-failure sentence, what a sent request's row shows, and Decline taking a row away.

## Requirements

Item ids and "Missing" lines are those of the trace's Gap Analysis.

- **E17-REQ-23 — AUTH-21, Partner tab offline:** A test shall draw the Partner tab offline with nothing saved and assert "You're offline. Connect to load your partner." with no "Try again".
- **E17-REQ-23 — AUTH-22, whole search sentence:** A test shall assert the whole sentence "Couldn't search just now. Check your connection and try again."
- **E17-REQ-23 — AUTH-23, sent row:** A test shall assert that a sent request's row reads "Pending" and shows the date it was sent.
- **E17-REQ-23 — AUTH-23, box emptied:** A test shall assert that the email box is empty after a request is sent.
- **E17-REQ-23 — AUTH-23, no withdraw:** A test shall assert that a sent request's row has no button.
- **E17-REQ-23 — AUTH-26, decline online:** A test shall tap Decline online and assert that the row leaves Received Requests with no error line.
- **E17-REQ-31 — Line already covered:** IF an existing test already covers a Missing line, THEN the builder shall record that test in the plan instead of adding one.
- **E17-REQ-32 — App differs from the trace:** IF the app differs from what a trace item states, THEN the builder shall record it in the ledger and leave that line open.

## Invariants & Boundaries

- Binding invariants: `INV-1` (test files only), `INV-2` (app change needed), `INV-5` (nothing narrowed), `INV-6` (file limits), `INV-7` (new test red on break)
- Must not: link or unlink the pool couples in a browser spec; those rows belong to other workers.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| AUTH-21, INV-7 | The Partner tab made to tell its load-error card it is online while offline | Its test fails | Component test; break once, see red; restore, see green; both runs in the plan |
| AUTH-22, INV-7 | The sentence's second half removed | Its test fails | Component test; break once, see red; restore, see green; both runs in the plan |
| AUTH-23, INV-7 | The "Pending" word or the date removed; the box left filled; a withdraw button added | Its 3 tests fail, each on its own break | Component test or Playwright (`chromium`); break once, see red; restore, see green; both runs in the plan |
| AUTH-26, INV-7 | The lists not reloaded after a decline | Its test fails | Component test or Playwright (`chromium`); break once, see red; restore, see green; both runs in the plan |
| E17-REQ-31, E17-REQ-32 | A Missing line already covered, or the app differing from the item | No test added for that line | The plan names the existing test, or the ledger entry |

Verify: run the commands below, with any new file the story adds; the plan lists each of the 6 Missing lines with its test and its red and green runs.

```bash
npx vitest run src/components/PartnerView tests/unit/api
npx playwright test tests/e2e/partner/partner-connect.spec.ts --project=chromium   # only if the spec changes
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- source — _bmad-output/test-artifacts/trace/traceability-matrix-system.md, sections Gap Analysis and Detailed Mapping (AUTH-21, AUTH-22, AUTH-23, AUTH-26)
- rule — AGENTS.md, section Known pitfalls

## Notes

- Decision: 2026-12-03 (PO) risk low: new tests of one screen.
- The existing search check looks only for the words "Couldn't search" (`PartnerConnect.search.test.tsx:149`); rewriting it keeps what it checked (INV-5).
