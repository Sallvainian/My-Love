---
id: 19
type: story
title: "Love Notes tests run the real picture checks and read the dialog's words"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-26, E17-REQ-31, E17-REQ-32]
invariants: [INV-1, INV-2, INV-5, INV-6, INV-7]
context: [_bmad-output/test-artifacts/trace/traceability-matrix-system.md]
after: [7]
refined: true
hitl: false
risk: low
---

# Love Notes tests run the real picture checks and read the dialog's words

## Description

Love Notes has eleven behaviours no test proves: the counter's start, the real picture check and its 25 MB limit, the real shrinking, the uploading mark, a retry reusing the shrunk picture, the vibration on arrival, and three sets of words on screen.

## Requirements

Item ids and "Missing" lines are those of the trace's Gap Analysis.

- **E17-REQ-26 — NOTES-06, counter from 900:** A composer test shall assert that 899 typed characters show no counter and 900 show "900/1000".
- **E17-REQ-26 — NOTES-11, real check, types:** A unit test of the real picture check shall accept a JPEG, a PNG and a WebP and refuse a GIF.
- **E17-REQ-26 — NOTES-11, 25 MB:** A unit test of the real picture check shall accept a file of exactly 25 MB and refuse one a byte larger.
- **E17-REQ-26 — NOTES-11, no thumbnail:** A composer test shall assert that a file the real check refuses leaves no thumbnail in the box.
- **E17-REQ-26 — NOTES-12, real shrinking:** A browser test shall run the real shrinking code on a picture over 2048 pixels and assert a JPEG within 2048 pixels a side.
- **E17-REQ-26 — NOTES-12, quality:** A unit test with a stand-in canvas shall assert that the shrinking code asks for a JPEG at quality 0.8.
- **E17-REQ-26 — NOTES-12, uploading mark:** A store test shall hold a picture send's upload open and assert that the note in the thread is marked uploading.
- **E17-REQ-26 — NOTES-13, retry reuses the picture:** A store test shall retry a failed picture note and assert that the kept picture is uploaded and nothing is shrunk again.
- **E17-REQ-26 — NOTES-16, vibration:** A test shall assert one short vibration when the partner's note arrives and none for an outsider's.
- **E17-REQ-26 — NOTES-16, New message:** A test shall assert that the scrolled-up button reads "New message".
- **E17-REQ-26 — NOTES-20, dialog title:** A test shall assert the dialog title "Remove this message?".
- **E17-REQ-26 — NOTES-20, Remove for me:** A test shall assert the button label "Remove for me".
- **E17-REQ-31 — Line already covered:** IF an existing test already covers a Missing line, THEN the builder shall record that test in the plan instead of adding one.
- **E17-REQ-32 — App differs from the trace:** IF the app differs from what a trace item states, THEN the builder shall record it in the ledger and leave that line open.

## Invariants & Boundaries

- Binding invariants: `INV-1` (test files only), `INV-2` (app change needed), `INV-5` (nothing narrowed), `INV-6` (file limits), `INV-7` (new test red on break)
- Must not change: `imageCompressionService` or any app code; a break made for a proof is temporary and never committed.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| NOTES-06, INV-7 | The counter's start moved from 900 | Its test fails | Component test; break once, see red; restore, see green; both runs in the plan |
| NOTES-11, INV-7 | A type added to or dropped from the allowed list; the limit moved; a refused file left attached | Its 3 tests fail, each on its own break | Unit test of the real check, and Component test; break once, see red; restore, see green; both runs in the plan |
| NOTES-12, INV-7 | The 2048 limit raised or the output type changed; the quality changed; then the uploading mark not set | Its 3 tests fail, each on its own break | Playwright (`chromium`) for the shrinking; store test for the mark; break once, see red; restore, see green; both runs in the plan |
| NOTES-13, INV-7 | The retry made to shrink the picture again, or to upload a different one | Its test fails | Store test; break once, see red; restore, see green; both runs in the plan |
| NOTES-16, INV-7 | The vibration call removed; then the button's words changed | Its 2 tests fail, each on its own break | Unit test of the receiving hook, and Component test; break once, see red; restore, see green; both runs in the plan |
| NOTES-20, INV-7 | The title reworded; then the label reworded | Its 2 tests fail, each on its own break | Component test or Playwright (`chromium`); break once, see red; restore, see green; both runs in the plan |
| E17-REQ-31, E17-REQ-32 | A Missing line already covered, or the app differing from the item | No test added for that line | The plan names the existing test, or the ledger entry |

Verify: run the commands below, with any new file the story adds; the plan lists each of the 11 Missing lines with its test and its red and green runs.

```bash
npx vitest run src/components/love-notes src/hooks/__tests__ src/services/__tests__ tests/unit/stores
npx playwright test tests/e2e/notes --project=chromium
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- source — _bmad-output/test-artifacts/trace/traceability-matrix-system.md, sections Gap Analysis and Detailed Mapping (NOTES-06, NOTES-11, NOTES-12, NOTES-13, NOTES-16, NOTES-20)
- rule — AGENTS.md, section Known pitfalls

## Notes

- Decision: 2026-12-03 (PO) waits on story 7: it changes the love-note send code and its store and composer tests.
- Decision: 2026-12-03 (PO) risk low: new tests; no app change.
- The unit tests' browser stand-in has no canvas, and the shrinking code then returns the file untouched, so the real shrinking runs in a browser test. The 80% quality figure of NOTES-12 is not readable from a stored picture, so it has its own unit test; the plan lists both tests under NOTES-12's first Missing line.
- Story 21 reuses this story's tests of the shared picture check and shrinking code and waits on it.
- `src/hooks/__tests__/useRealtimeMessages.retry.test.ts` is 905 lines, `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` 894 and `tests/e2e/offline/needs-a-connection.spec.ts` 820; new tests go in new files if they would take any of them past 1,000 (INV-6).
- NOTES-16's absence check (no vibration for an outsider's note) runs only after the hook has handled that note.
