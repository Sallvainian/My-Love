---
id: 9
type: story
title: "The photo upload dialog has no Tags field"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-38, E17-REQ-39]
invariants: [INV-5, INV-6, INV-8, INV-9]
context: [src/components/PhotoUpload/PhotoUpload.tsx]
after: []
refined: true
hitl: false
risk: low
---

# The photo upload dialog has no Tags field

## Description

The upload dialog's Tags field is never saved with the photo, and a tag over 50 characters or an eleventh tag disables Upload. The field goes, with its hint, its chips and its error.

## Requirements

- **E17-REQ-38 — No Tags field:** The photo upload dialog shall show no Tags label, field, hint, tag chip or tag error.
- **E17-REQ-39 — Upload enabled:** WHILE the dialog is on its preview step, the photo upload dialog shall enable Upload.
- **E17-REQ-38 — Dialog fits:** WHILE a picture is chosen at 390x844, the dialog's panel shall sit inside the screen and clear of the four safe areas.
- **E17-REQ-38 — Upload's size kept:** The Upload button shall keep the height and width it has before this change.

## Invariants & Boundaries

- Binding invariants: `INV-5` (nothing narrowed), `INV-6` (file limits), `INV-8` (fix proven), `INV-9` (fix stays narrow)
- Must not change: the caption field, its 500-character countdown, the preview, the picture check, or what is sent with an upload (the caption only).
- The tests of the Tags field are deleted with it; INV-5 does not hold a test of a removed field.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E17-REQ-38, INV-8 | The dialog with a picture chosen | No element labelled Tags, no tags field, hint, chip or tag error | Component test; fails with the change reverted |
| E17-REQ-39 | The dialog with a picture chosen, caption empty and caption filled | Upload is enabled | Component test; holds today when no tag is typed, so it is a guard |
| E17-REQ-38, INV-8 | Playwright at 390x844 with an 84 px side inset emulated (the helper in `tests/support/helpers/love-notes-thread.ts`), a picture chosen | The panel's box lies inside the viewport and clear of the inset; Upload's height and width equal the values measured before the change; no Tags field | A measuring test; fails with the change reverted |
| Screen | Same state | A screenshot of the dialog | The builder opens it and names it in the plan; the reviewer opens it |

Verify: run the commands below; the plan records the red run (change reverted) and the green run, Upload's measured size before and after, and names the screenshot.

```bash
npx vitest run src/components/PhotoUpload src/components/shared/__tests__/photoDialogsA11y.test.tsx
npx playwright test tests/e2e/photos --project=chromium
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- rule — AGENTS.md, section Maintained by hand (a screenshot of each changed state at 390x844; a layout check measures size and position)
- rule — AGENTS.md, section Known pitfalls (an overlay keeps its panel clear of all four safe areas)

## Notes

- Decision: 2026-12-03 (PO) no UX run: a field is removed and nothing is added (epic Notes).
- Decision: 2026-12-03 (PO) risk low: one dialog loses one field that nothing reads.
- Code, read at `48712296`: `src/components/PhotoUpload/PhotoUpload.tsx` keeps `tags` at line 43, works out the tag errors at 222-238, draws the field at 415-470 and disables Upload on a tag error at 508; the upload at 113 sends the caption only. `src/components/shared/__tests__/photoDialogsA11y.test.tsx:333-345` tests the tag error.
