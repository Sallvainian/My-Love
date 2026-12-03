---
id: 20
type: story
title: "Photo album and viewer tests read their words and delete a photo"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-27, E17-REQ-31, E17-REQ-32]
invariants: [INV-1, INV-2, INV-5, INV-6, INV-7]
context: [_bmad-output/test-artifacts/trace/traceability-matrix-system.md]
after: [8]
refined: true
hitl: false
risk: low
---

# Photo album and viewer tests read their words and delete a photo

## Description

The album and the viewer show words no test reads, two states no browser test shows, and a delete no browser test finishes. Seven tests cover them.

## Requirements

Item ids and "Missing" lines are those of the trace's Gap Analysis.

- **E17-REQ-27 — PHOTO-01, end message:** A test shall scroll past the last tile and assert "You've reached the end of your memories".
- **E17-REQ-27 — PHOTO-02, failed-load heading:** A test shall assert the heading "Failed to load photos" when the read fails with nothing saved.
- **E17-REQ-27 — PHOTO-02, Try Again:** A test shall assert the button label "Try Again" and that pressing it loads the list.
- **E17-REQ-27 — PHOTO-02, placeholders and error in a browser:** A browser test shall show the grey placeholder tiles while the list is held, and the error card when the read fails.
- **E17-REQ-27 — PHOTO-07, no bin on a partner's photo:** A viewer test shall open a partner's photo and assert that it has no delete button.
- **E17-REQ-27 — PHOTO-07, permanent warning:** A test shall assert "This photo will be permanently deleted. This action cannot be undone." in the delete dialog.
- **E17-REQ-27 — PHOTO-07, delete in a browser:** A browser test shall delete an own photo online and assert that it leaves the album.
- **E17-REQ-31 — Line already covered:** IF an existing test already covers a Missing line, THEN the builder shall record that test in the plan instead of adding one.
- **E17-REQ-32 — App differs from the trace:** IF the app differs from what a trace item states, THEN the builder shall record it in the ledger and leave that line open.

## Invariants & Boundaries

- Binding invariants: `INV-1` (test files only), `INV-2` (app change needed), `INV-5` (nothing narrowed), `INV-6` (file limits), `INV-7` (new test red on break)
- Must not: delete or null another worker's photos; a browser test deletes only a photo it uploaded.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| PHOTO-01, INV-7 | The end message's words changed | Its test fails | Component test; break once, see red; restore, see green; both runs in the plan |
| PHOTO-02, INV-7 | The heading reworded; the button reworded; the placeholders or the error card removed | Its 3 tests fail, each on its own break | Component test, and Playwright (`chromium`); break once, see red; restore, see green; both runs in the plan |
| PHOTO-07, INV-7 | The bin shown on a partner's photo; the warning reworded; the delete made to leave the photo | Its 3 tests fail, each on its own break | Component test, and Playwright (`chromium`); break once, see red; restore, see green; both runs in the plan |
| E17-REQ-31, E17-REQ-32 | A Missing line already covered, or the app differing from the item | No test added for that line | The plan names the existing test, or the ledger entry |

Verify: run the commands below, with any new file the story adds; the plan lists each of the 7 Missing lines with its test and its red and green runs.

```bash
npx vitest run src/components/PhotoGallery
npx playwright test tests/e2e/photos --project=chromium
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- source — _bmad-output/test-artifacts/trace/traceability-matrix-system.md, sections Gap Analysis and Detailed Mapping (PHOTO-01, PHOTO-02, PHOTO-07)
- rule — AGENTS.md, section Known pitfalls

## Notes

- Decision: 2026-12-03 (PO) waits on story 8: it changes the photo delete and adds a browser test of a failed delete, which this story's delete test sits beside.
- Decision: 2026-12-03 (PO) risk low: new tests; no app change.
- PHOTO-07's absence check (no bin) runs only after the partner's photo is open in the viewer.
- The first-frame specs list the placeholders and the error card only as things that must not appear with a saved list; PHOTO-02's browser test shows them with nothing saved.
