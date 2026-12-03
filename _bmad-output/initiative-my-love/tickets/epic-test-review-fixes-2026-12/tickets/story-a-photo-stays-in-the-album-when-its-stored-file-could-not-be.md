---
id: 8
type: story
title: "A photo stays in the album when its stored file could not be deleted"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-36, E17-REQ-37]
invariants: [INV-5, INV-6, INV-8, INV-9]
context: [src/services/photoService.ts]
after: []
refined: true
hitl: false
risk: low
---

# A photo stays in the album when its stored file could not be deleted

## Description

Today a photo's album row is deleted even when its stored file could not be, which leaves a file nobody can see or remove. The delete now fails as a whole, so the photo stays and the person can try again.

## Requirements

- **E17-REQ-36 — Row kept:** IF Storage answers the file delete with an error, THEN the photo delete shall leave the album row in place.
- **E17-REQ-36 — Failure reported:** IF Storage answers the file delete with an error, THEN the photo delete shall report failure to its caller.
- **E17-REQ-36 — Photo still shown:** IF the photo delete reports failure, THEN Photos shall keep the photo in the album and show "Failed to delete photo. Please try again."
- **E17-REQ-36 — Second try works:** WHEN the person confirms the delete again and Storage succeeds, the photo delete shall remove the file and the album row.
- **E17-REQ-37 — File already gone:** WHEN Storage answers the delete of a missing file with no error, the photo delete shall remove the album row.

## Invariants & Boundaries

- Binding invariants: `INV-5` (nothing narrowed), `INV-6` (file limits), `INV-8` (fix proven), `INV-9` (fix stays narrow)
- Must not change: a delete whose file delete succeeds, the ownership check, the offline refusal, or the saved picture's removal from the device after a successful delete.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E17-REQ-36, INV-8 | Storage answers the file delete with an error | The delete answers failed; no delete of the album row was asked for | Unit test of the photo service; fails with the fix reverted |
| E17-REQ-36, INV-8 | Browser: the file delete request is failed, then the delete is confirmed | The dialog stays with "Failed to delete photo. Please try again."; after a reload the photo is still in the album | Playwright; fails with the fix reverted |
| E17-REQ-36 | Same browser test, the request then let through and the delete confirmed again | The photo leaves the album; its file and row are gone from the local server | Same test |
| E17-REQ-37 | The file is removed from Storage first, then the photo is deleted | The delete answers done and the row is gone | Unit test with Storage's real answer for a missing file; holds today, so it is a guard |

Verify: run the commands below with the new tests; the plan records the red run (fix reverted) and the green run, and what the local Storage answers for a missing file and for a delete it refuses.

```bash
npx vitest run tests/unit/services tests/unit/stores/photosSlice.localCopy.test.ts
npx playwright test tests/e2e/photos --project=chromium
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- rule — AGENTS.md, section Known pitfalls (a test fails with its fix reverted; mock only answers the server can return)
- rule — AGENTS.md, section Conventions that differ from defaults (wait on the RPC, the store, then the UI)

## Notes

- Assumption: Storage answers a delete of a file already gone with no error. The builder confirms it on the local stack before writing the unit test's mocked answer, and records what Storage answers for a delete it refuses; if either differs, it goes to the ledger and E17-REQ-37's row stays open.
- Decision: 2026-12-03 (PO) risk low: one branch of one service function, with tests on both sides of it.
- Code, read at `48712296`: `src/services/photoService.ts:445-453` logs the file delete's error and goes on to delete the row; `src/stores/slices/photosSlice.ts:567-570` throws on a failed delete and `src/components/PhotoGallery/PhotoViewer.tsx:475` shows the message.
