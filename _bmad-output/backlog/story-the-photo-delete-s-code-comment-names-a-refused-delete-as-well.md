---
id: 11
type: story
title: "The photo delete's code comment names a refused delete as well as a missing file"
parent:
covers: []
after: []
refined: false
hitl: false
risk: low
---

# The photo delete's code comment names a refused delete as well as a missing file

## Description

The comment beside the photo delete's Storage check says Storage answers `[]` with no error only for a file that is already gone. Story 17.8 and story 17.12 measured the same answer for a delete Storage refuses by policy (DW-670). The comment should say both, so the next reader does not take the check as covering a refused delete.

## Requirements

- **REQ-01 — Both causes named:** The comment at the photo delete's Storage error check shall name a file already gone as one cause of a `[]` answer with no error.
- **REQ-02 — Refusal named:** The same comment shall name a delete Storage refuses by policy as the other cause of that answer.
- **REQ-03 — Consequence stated:** The same comment shall state that the album row is then deleted in both cases.
- **REQ-04 — Ledger named:** The same comment shall name DW-670 as the open entry for the refused case.

## Invariants & Boundaries

- Must not change: what `photoService.deletePhoto` does; this story changes comment lines only.
- Out: fixing the refused-delete case, which the owner left deferred on 2026-12-04 (DW-670).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-01 to REQ-04 | The comment after the change | Names both causes, the row deletion and DW-670 | Read the diff |
| Boundary | `git diff` of the change | Only comment lines in `src/services/photoService.ts` change | `git diff --stat` and the diff itself |
| Boundary | `npm run typecheck`, `npm run lint`, `npm run test:unit` | Each exits 0 | CLI |

Verify: the diff touches only comment lines in `src/services/photoService.ts`, and the new comment names both causes of the `[]` answer and DW-670.

## References

- retrospective — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12-retrospective.md, Findings S1 and Action items 3
- ledger — _bmad-output/initiative-my-love/deferred-work.md, DW-670
- plan — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/tickets/story-a-photo-stays-in-the-album-when-its-stored-file-could-not-be-plan.md, deferred

## Notes

- Decision: 2026-12-04 (owner) filed from the epic 17 retrospective's action 3; DW-670 itself stays deferred (action 4).
- Assumption: risk low: a comment-only change with no effect on the app.
- The comment is at `src/services/photoService.ts:454-456` on main at `2da62a63`.
