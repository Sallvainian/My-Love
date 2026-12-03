---
id: 21
type: story
title: "Photo upload tests run the real check, the limits and a whole upload"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-28, E17-REQ-31, E17-REQ-32]
invariants: [INV-1, INV-2, INV-5, INV-6, INV-7]
context: [_bmad-output/test-artifacts/trace/traceability-matrix-system.md]
after: [9, 19, 20]
refined: true
hitl: false
risk: low
---

# Photo upload tests run the real check, the limits and a whole upload

## Description

The upload dialog's picture check, limits, preview, countdown and storage warning are tested only through stand-ins, and no browser test finishes an upload or retries a failed one. Ten tests cover them.

## Requirements

Item ids and "Missing" lines are those of the trace's Gap Analysis.

- **E17-REQ-28 — PHOTO-03, real check in the dialog:** A dialog test with the real picture check shall refuse a GIF with its reason and accept a WebP.
- **E17-REQ-28 — PHOTO-03, 25 MB:** A dialog test shall accept a file of exactly 25 MB and refuse one a byte larger.
- **E17-REQ-28 — PHOTO-03, preview sizes:** A dialog test shall assert the sizes shown in the preview for a chosen picture.
- **E17-REQ-28 — PHOTO-03, caption countdown:** A dialog test shall assert that the caption stops at 500 characters and the countdown reads the characters remaining.
- **E17-REQ-28 — PHOTO-03, real shrinking:** A browser test shall upload a large picture and assert that the stored file is smaller than the one chosen.
- **E17-REQ-28 — PHOTO-03, whole upload:** A browser test shall finish an upload and assert the photo is first in the album and the dialog closes itself.
- **E17-REQ-28 — PHOTO-04, storage worked out:** A unit test shall work out fullness from the person's own photo sizes against 1 GB, leaving the partner's photos out.
- **E17-REQ-28 — PHOTO-04, 95 percent:** A unit test shall assert that 94 percent allows an upload and 95 percent refuses it.
- **E17-REQ-28 — PHOTO-04, 80 percent:** Unit and dialog tests shall assert no storage warning at 79 percent and the warning at 80 percent, shown in the dialog.
- **E17-REQ-28 — PHOTO-04, retry in a browser:** A browser test shall fail an upload, press Retry, and assert exactly one new photo in the album.
- **E17-REQ-31 — Line already covered:** IF an existing test already covers a Missing line, THEN the builder shall record that test in the plan instead of adding one.
- **E17-REQ-32 — App differs from the trace:** IF the app differs from what a trace item states, THEN the builder shall record it in the ledger and leave that line open.

## Invariants & Boundaries

- Binding invariants: `INV-1` (test files only), `INV-2` (app change needed), `INV-5` (nothing narrowed), `INV-6` (file limits), `INV-7` (new test red on break)
- Must not change: any app code; a break made for a proof is temporary and never committed.
- Must not: leave uploaded photos behind; a browser test removes what it uploaded from its worker's own pair.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| PHOTO-03, INV-7 | Each rule or figure changed in turn: the allowed types, the limit, the sizes shown, the caption cap, the shrinking, the place of a new photo | Its 6 tests fail, each on its own break | Component test with the real check, and Playwright (`chromium`); break once, see red; restore, see green; both runs in the plan |
| PHOTO-04, INV-7 | The partner's photos counted; the 95 and 80 percent figures moved; the warning removed; a retry made to add a second photo | Its 4 tests fail, each on its own break | Unit test of the real storage check, Component test, and Playwright (`chromium`); break once, see red; restore, see green; both runs in the plan |
| E17-REQ-31, E17-REQ-32 | A Missing line already covered, or the app differing from the item | No test added for that line | The plan names the existing test, or the ledger entry |

Verify: run the commands below, with any new file the story adds; the plan lists each of the 10 Missing lines with its test and its red and green runs.

```bash
npx vitest run src/components/PhotoUpload tests/unit/services tests/unit/stores/photosSlice.localCopy.test.ts
npx playwright test tests/e2e/photos --project=chromium
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- source — _bmad-output/test-artifacts/trace/traceability-matrix-system.md, sections Gap Analysis and Detailed Mapping (PHOTO-03, PHOTO-04)
- rule — AGENTS.md, section Known pitfalls

## Notes

- Decision: 2026-12-03 (PO) waits on story 9 (it removes the Tags field from this dialog and its tests), story 19 (its tests of the picture check and shrinking code that Photos shares) and story 20 (the Photos test files and helpers).
- Decision: 2026-12-03 (PO) risk low: new tests; no app change.
- Where story 19's unit tests of the shared picture check already cover a line here (the 25 MB limit, the types), the builder records them (E17-REQ-31) and adds only the dialog's own test.
- The real shrinking runs in a browser test: the unit tests' browser stand-in has no canvas.
- A retryable upload reuses one key, so PHOTO-04's Retry test asserts one row on the server as well as one tile.
