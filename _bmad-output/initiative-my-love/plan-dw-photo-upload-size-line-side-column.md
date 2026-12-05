---
title: 'Upload pop-up size line keeps each part on one line beside the side column'
type: bugfix
ticket: ''
created: '2026-12-05'
status: built
baseline_revision: '83fbd8a55c70fd3e82cd93e0ff01c511434de1af'
route: oneshot
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
deferred: []
closes_deferred: [DW-707]
---

<intent-contract>

## Intent

**Problem:** In the photo upload pop-up's preview step, the size line under the preview ("Original size: … MB" / "Will compress to ~… KB", `src/components/PhotoUpload/PhotoUpload.tsx:368`) is a `flex justify-between` row with no wrap and no gap. When the iPhone Duo side column narrows the pop-up, each part breaks into a cramped two-line column flush against the other (DW-707, seen in DW-671's `caption-hints-390-side-column.png`).

**Approach:** Give the row the class change 2e58c786 (DW-671) gave the caption hints row: `flex flex-wrap items-center justify-between gap-x-4 gap-y-1`, with the same one-line comment, so where the two do not fit side by side the second wraps under the first and each stays one line. Add `data-testid`s to the two parts (`photo-upload-original-size`, `photo-upload-compressed-size`) and a Playwright test in `tests/e2e/photos/photo-upload.spec.ts` that, at 390×844 with the side column (`emulateSideColumn`), measures each part as one line and inside the row, reusing the dialog-opening steps of `measureCaptionHints` (extracted into a shared `openPreview` helper in that spec rather than copied). Screenshots of the preview step at 390×844 with and without the side column are taken and opened.

**Acceptance:**
- WHEN the preview step shows at 390×844 with an 84 px side column, each part of the size line shall be one line of text and end inside its row.
- WHEN the class change is reverted, the new test shall fail.
- The existing DW-671 caption-hint tests and the rest of `photo-upload.spec.ts` shall still pass.

</intent-contract>

## Implementation Notes

Oneshot: one class string, two test ids and one test in an existing spec, well under 100 lines.

- `src/components/PhotoUpload/PhotoUpload.tsx`: size-line row now `mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-muted`, with a one-line comment as DW-671's row has; the two spans carry `photo-upload-original-size` and `photo-upload-compressed-size`.
- `tests/e2e/photos/photo-upload.spec.ts`: `measureCaptionHints`' opening steps moved into `openPreview` (returns the modal), used by it and by the new `measureSizeLine`; new test `DW-707-E2E-001` (side column, 390×844). The spec is 427 lines.
- Red first: with the class unchanged the new test failed on '"Original size" is one line' (height 40, limit 30, i.e. two 20 px lines); with the fix all 8 tests in the spec pass. Reverted the class once more after the last test edit: red again on the same assertion, then restored.
- Screenshots opened: `size-line-390-side-column.png` (DW-707-E2E-001, side column: "Original size: 0.00 MB" and "Will compress to ~0 KB" each on one line, the second under the first, like the caption hints below) and `caption-hints-390.png` (DW-671-E2E-001, 390×844 without the column: both parts share one line with a gap). No colour changed, so no dark-mode shot.
- No test for the no-column form was added: there the row already fit on one line before the fix, so such a test would pass with the fix reverted.

## Plan Change Log

## Review Triage Log

### 2026-12-05 — Review pass
- verdicts: 3 findings — high 0, medium 0, low 3, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` Implementation Notes say the spec is 427 lines; `wc -l` gave 457 — a wrong fact in the plan's record, fixed by a line under `## Corrections` (the spec is 463 lines after the review patch below).
  - `[low]` `[reject]` The screenshots are named under Implementation Notes, not under `## Verification` — names no defect in the code, and the fix would edit this build's plan, which triage rejects; the screenshots are named in `## Auto Run Result`'s verification instead.
  - `[low]` `[patch]` `DW-707-E2E-001` checked only one-line height and the right edge, so overlapping parts or a second part off the row's left would pass, though its model `DW-671-E2E-002` checks stacking and left edges — `measureSizeLine` now collects top, bottom and left, and the test asserts "Will compress to" starts at or below the bottom of "Original size", both share a left edge, and that edge is the row's. Spec still 8/8 green; with the class reverted the test still fails ("Original size" height 40, limit 30).

## Verification

**Commands:**
- `npx playwright test tests/e2e/photos/photo-upload.spec.ts` -- expected: all pass; with the class change reverted, the new DW-707 test fails
- `npm run typecheck && npm run lint && npm run test:unit` -- expected: clean

**Manual checks (if no CLI):**
- Open the preview-step screenshots at 390×844 with and without the side column; the size line's two parts each sit on one line.

## Auto Run Result

Status: built

**Summary:** The upload pop-up's size line ("Original size" / "Will compress to") now wraps the way the caption hints row does since DW-671: beside the iPhone Duo side column the second part drops onto its own line under the first, and each stays one line; on a wider pop-up they still share a line, with a gap.

**Files changed:**
- `src/components/PhotoUpload/PhotoUpload.tsx` — size-line row gets `flex-wrap gap-x-4 gap-y-1` and a one-line comment; its two parts get test ids.
- `tests/e2e/photos/photo-upload.spec.ts` — shared `openPreview` helper (from `measureCaptionHints`), new `measureSizeLine` and test `DW-707-E2E-001`.

**Review:** quick lens, 3 findings: 2 patched (plan line count, via `## Corrections`; the new test's stacking and left-edge checks), 1 rejected (screenshots named outside `## Verification`: a plan-only edit with no code defect; they are named below). Nothing deferred.

**Follow-up review recommended:** false (patched: 0 high, 0 medium, 2 low).

**Verification:**
- `npx playwright test tests/e2e/photos/photo-upload.spec.ts` — 8 passed. With the class change reverted, `DW-707-E2E-001` fails on '"Original size" is one line' (height 40, limit 30); checked before the fix, after the first test edit and after the review patch.
- `npm run typecheck` — exit 0. `npm run lint` — exit 0. `npm run test:unit` — 367 files, 6950 tests passed.
- Screenshots opened with Read, at 390×844, light mode (no colour changed): `size-line-390-side-column.png` (from `DW-707-E2E-001`: with the side column, "Original size: 0.00 MB" and "Will compress to ~0 KB" each on one line, the second under the first, matching the caption hints below) and `caption-hints-390.png` (from `DW-671-E2E-001`: without the column, both parts on one line with a gap between).

**Residual risks:** none known.

## Corrections

- 2026-12-05: Implementation Notes say "The spec is 427 lines"; it was 457 lines at that point and is 463 after the review patch.
