---
title: 'The photo upload dialog has no Tags field'
type: bugfix
ticket: '9'
created: '2026-12-03'
status: done
baseline_revision: '2ca9c905629734fb326b1208059007f4cc3f159f'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: ['src/components/PhotoUpload/PhotoUpload.tsx']
warnings: ['oversized']
deferred:
  - summary: >-
      On a phone the photo upload dialog's two caption hints wrap side by side with no gap and read as one muddled sentence.
    evidence: |-
      `PhotoUpload.tsx:385` puts "Supports emoji and multiple lines" and "500 characters remaining" in one `flex items-center justify-between` row with no gap. At 390x844 with the 84 px side column the dialog's panel is 274 px wide, each hint wraps to two lines, and the two sit flush against each other, so the row reads "Supports emoji and 500 characters / multiple lines remaining". Seen in story 17.9's screenshot `upload-dialog-390.png`, both before and after the Tags field was removed.
      The two hints together need about 380 px on one line and the panel's inner width is 318 px on a plain 390 px phone (no side column), so they wrap there too (widths estimated from the screenshot, not measured).
      Not caused by story 17.9, which does not touch that row; its ticket says the caption field must not change (INV-9), so no fix was made here. A fix is a layout choice: a gap between the hints, or the countdown on its own line.
    location: >-
      src/components/PhotoUpload/PhotoUpload.tsx:385
    severity: low
---

<intent-contract>

## Intent

**Traces:** E17-REQ-38, E17-REQ-39, INV-5, INV-6, INV-8, INV-9

**Problem:** The photo upload dialog has a Tags field that is never saved with the photo, and a tag over 50 characters or an eleventh tag disables Upload.

**Approach:** Remove the Tags field with its hint, chips, error and state, so Upload is always enabled on the preview step; delete the one test of the removed field and add a component test and a measuring browser test that fail with the field back.

## Boundaries & Constraints

**Always:** INV-5 (nothing narrowed: every other assertion in the touched test files stays as it is); INV-6 (no changed test file passes 1,000 lines or waits on a fixed `setTimeout` pause); INV-8 (each changed behaviour has a test that fails with the change reverted, both runs recorded here); INV-9 (only the Tags field and the Upload gate that read it change). The overlay's four safe-area paddings and the panel's `max-h-full` stay. The break made for the red run is temporary and never committed.

**Never:** Change the caption field, its 500-character countdown, the preview, the picture check (`validateImageFile`), or what `uploadPhoto` is sent (the caption only). Change the Upload button's height, padding, icon or label. Add the upload-flow coverage tests of story 17.21 (PHOTO-03, PHOTO-04). Touch `tests/e2e/partner/partner-history.spec.ts`'s own inset call. Hard-code a pixel width for Upload in a test (see Design Notes).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E17-REQ-38, INV-8 | A picture is chosen | Component: dialog open, a valid file picked | No element labelled Tags, no `photo-upload-tags-input`, no hint "Comma-separated…", no `photo-upload-tag-0` chip, no `photo-upload-tag-error`, no text matching `/tag/i` in the dialog | No error expected |
| E17-REQ-39 | Preview step, caption empty, then caption filled | Component: same state; then type a caption | `photo-upload-submit-button` is enabled both times (a guard: it holds today when no tag is typed) | No error expected |
| E17-REQ-38, INV-8 | The dialog at phone size with the side column | Browser: 390x844, 84 px right safe-area inset, a 600x800 picture chosen, open animation finished | The panel's box is inside the viewport and left of the inset (`right <= 390 - 84`); Upload is 48 px tall and as wide as its own content; no Tags field | No error expected |

</intent-contract>

## Code Map

- `src/components/PhotoUpload/PhotoUpload.tsx` -- the dialog. Tags: state at line 43 (`tags`), reset at 150 (`setTags('')`), `parsedTags`/`tagErrors`/`tooLongTags`/`isFormValid` at 222-238, the field block at 415-471 (`{/* Tags */}` to its closing `</div>`), `disabled={!isFormValid}` at 508 with `disabled:cursor-not-allowed disabled:opacity-50` in the class at 509. The upload input at 110-118 already sends the caption only: do not change it. The Upload button renders only inside `step === 'preview' && selectedFile`, so `isFormValid` is always true once tags go.
- `src/components/shared/__tests__/photoDialogsA11y.test.tsx` -- `describe('DW-182: photo dialog errors are announced')` at 329: the `MAX_PHOTO_TAGS` constant with its comment (330-331) and `it('the upload tag error')` (333-345) test the removed field. `it('the upload failure')` in the same describe stays untouched.
- `src/components/PhotoUpload/__tests__/PhotoUpload.validation.test.tsx` -- already mocks `motion/react`, the store and `imageCompressionService` with a hoisted `validateImageFile`; a valid pick is `validateImageFile.mockReturnValueOnce({ valid: true })` then `user.upload(input, new File(['x'], 'beach.jpg', { type: 'image/jpeg' }))` (its third test does this). 105 lines.
- `tests/e2e/photos/photo-upload.spec.ts` -- has the local `openGallery(page, interceptNetworkCall)` and how the dialog is opened (`photo-gallery-upload-fab` or `photo-gallery-empty-upload-button`). 139 lines. Import `{ test, expect }` from `../../support/merged-fixtures`.
- `tests/support/helpers/love-notes-thread.ts` -- `openAt` (line 70) holds the inset emulation inline: `page.context().newCDPSession(page)` then `Emulation.setSafeAreaInsetsOverride` with `right: SIDE_COLUMN` (84). Four Love Notes specs call `openAt`.
- `tests/support/helpers/love-notes.ts` -- `solidPngFile(width, height, rgb)` returns a file for `setInputFiles`.
- `tests/support/helpers/streak-up.ts` -- `PHONE_VIEWPORT` (`{ width: 390, height: 844 }`) and, in `expectBarButton`, the pattern for measuring a box in the page and saving a screenshot with `testInfo.outputPath`.

## Tasks & Acceptance

**Execution:**
- [x] `tests/support/helpers/love-notes-thread.ts` -- export `emulateSideColumn(page)` holding the two CDP lines now inline in `openAt`, and call it from `openAt`; update the file's header comment to name the photo upload spec as a user -- the measuring test needs the same inset without opening Love Notes.
- [x] `tests/e2e/photos/photo-upload.spec.ts` -- add `[P1] 17.9-E2E-001`: call `emulateSideColumn`, set `PHONE_VIEWPORT`, `openGallery`, assert `nav-dock` has `data-form="column"`, open the dialog, choose `solidPngFile(600, 800, …)`, wait for the preview image to have loaded, the overlay's `transform` to be `none` and `document.fonts.ready`; measure the panel (`photo-upload-modal`) and Upload in the page; attach the measured sizes as `upload-size.json` with `testInfo.attach`; assert the matrix's third row (Upload: `|height - 48| < 0.5`, `|width - intrinsic width| < 0.5`, inside the panel's box); save `upload-dialog-390.png` with `testInfo.outputPath`; assert no Tags last, so the red run still measures and pictures the old dialog -- the layout proof, the screenshot and the before/after sizes.
- [x] Red run, before the app change -- run the new browser test: it must fail only on the no-Tags assertions. Read `upload-size.json` and open the screenshot; record Upload's size before in Implementation Notes.
- [x] `src/components/PhotoUpload/__tests__/PhotoUpload.validation.test.tsx` -- add a `describe` for the preview step with the matrix's first two rows, and extend the header comment; run it red (first row fails, second passes as a guard) and record the run.
- [x] `src/components/PhotoUpload/PhotoUpload.tsx` -- remove the `tags` state and its reset, `parsedTags`, `tagErrors`, `tooLongTags`, `isFormValid`, the whole Tags block, `disabled={!isFormValid}` and the two `disabled:` classes on Upload -- E17-REQ-38, E17-REQ-39.
- [x] `src/components/shared/__tests__/photoDialogsA11y.test.tsx` -- delete `MAX_PHOTO_TAGS`, its comment and `it('the upload tag error')`; change nothing else -- the test of a removed field goes with it.
- [x] Green run -- run every command under Verification; read `upload-size.json` again and record Upload's size after beside the size before; open `upload-dialog-390.png` with the Read tool, compare it with this plan (no Tags field, panel left of the side column, Cancel and Upload on one row) and name it in Implementation Notes.

**Acceptance Criteria:**
- E17-REQ-38: WHILE a picture is chosen, the photo upload dialog shall show no Tags label, field, hint, tag chip or tag error.
- E17-REQ-39: WHILE the dialog is on its preview step, the photo upload dialog shall enable Upload, with the caption empty and with it filled.
- E17-REQ-38: WHILE a picture is chosen at 390x844 with an 84 px side inset, the dialog's panel shall sit inside the screen and clear of the inset.
- E17-REQ-38: The Upload button shall measure the same height and width after the change as before it.
- INV-8: WHEN the app change is reverted, the first component test and the browser test shall fail.
- INV-9: The upload shall still send the caption only, and `git diff` of `PhotoUpload.tsx` shall hold removals only.

## Implementation Notes

Read at `2ca9c905`: the dialog, the three test files and the three helpers are as the Code Map says.

**App change (`src/components/PhotoUpload/PhotoUpload.tsx`, 548 to 469 lines).** Removed: the `tags` state and its reset in `handleClose`; `parsedTags`, `tagErrors`, `tooLongTags` and `isFormValid`; the whole `{/* Tags */}` block (label, field, hint, chips, error); `disabled={!isFormValid}` and the `disabled:cursor-not-allowed disabled:opacity-50` classes on Upload. Nothing was added: `git diff --word-diff` shows one "added" word, `focus-visible:ring-accent"`, which is the class that was already there now carrying the closing quote. The upload input (`caption: caption.trim() || undefined`, no tags) is untouched (INV-9).

**Tests.**
- `tests/support/helpers/love-notes-thread.ts`: new exported `emulateSideColumn(page)` holds the two CDP lines; `openAt` calls it; the header comment names the photo upload spec as a user.
- `tests/e2e/photos/photo-upload.spec.ts` (139 to 250 lines): `[P1] 17.9-E2E-001 a chosen picture shows no Tags field, and the dialog fits beside the side column`. The header's Test IDs line now lists all four ids in the file.
- `src/components/PhotoUpload/__tests__/PhotoUpload.validation.test.tsx` (105 to 152 lines): `describe('PhotoUpload: the preview step (story 17.9)')` with the matrix's first two rows, a local `pickPicture()` and an extended header comment.
- `src/components/shared/__tests__/photoDialogsA11y.test.tsx` (412 to 395 lines): `MAX_PHOTO_TAGS`, its comment and `it('the upload tag error')` deleted; nothing else changed (INV-5).

**Red runs, before the app change (INV-8).** Both ran against `PhotoUpload.tsx` as it stood at `2ca9c905`; the test files were not edited between the red and the green runs.

| Matrix row | Test | Failed with |
| --- | --- | --- |
| A picture is chosen (component) | "shows no Tags label, field, hint, chip or error once a picture is chosen" | `AssertionError: expected <input id="photo-tags" …> to be null`, at `dialog.queryByLabelText(/tags/i)` |
| Preview step, caption empty then filled (component) | "enables Upload with the caption empty and with it filled" | passed, as the matrix says (a guard) |
| The dialog at phone size with the side column (browser) | `[P1] 17.9-E2E-001` | `expect(locator).toHaveCount(expected) failed`, `Locator: getByTestId('photo-upload-modal').getByLabel(/tags/i)`, `Expected: 0`, `Received: 1`. Every measuring assertion before it passed, and `upload-size.json` and `upload-dialog-390.png` were written. |

- Component, `npx vitest run src/components/PhotoUpload/__tests__/PhotoUpload.validation.test.tsx`: `1 failed | 4 passed`.
- Browser, `npx playwright test tests/e2e/photos/photo-upload.spec.ts --project=chromium -g "17.9-E2E-001"`: `1 failed`; the row audit found no leftover rows.

**Upload's size before and after** (`upload-size.json`, this Mac, Chromium, 390x844 with the 84 px right inset, a 600x800 picture):

| | Before (Tags field present) | After |
| --- | --- | --- |
| Upload height | 48 | 48 |
| Upload width | 127.59375 | 127.59375 |
| Upload width as its own content | 127.59375 | 127.59375 |
| Upload left / right | 142.40625 / 270 | 142.40625 / 270 |
| Panel left / right | 16 / 290 | 16 / 290 |
| Panel top / bottom | 16 / 828 | 27.5 / 816.5 |
| Panel content height / visible height | 937 / 812 | 789 / 789 |

Upload measures the same height and width before and after. The panel ends at 290, 16 px left of the side column, which starts at 306 (390 - 84). Before the change the dialog's content (937 px) was taller than the room it has (812 px), so the panel scrolled and Upload was reached only by scrolling; after it the whole dialog (789 px) fits and nothing scrolls.

**Screenshots, opened with the Read tool.** After: `test-results/photos-photo-upload-Photo--2987c-fits-beside-the-side-column-chromium/upload-dialog-390.png` shows the header with Close, Preview with the picture, the two size lines, Caption with its field and hints, then Cancel and Upload on one row; no Tags field; the panel left of the dock's capsule in the side column. Before (the red run's file of the same name, since replaced by the green run's): the panel scrolled to its end, with "Tags (optional)", its field and "Comma-separated, max 10 tags, 50 characters each" between Caption and the action row. Both are gitignored and stay local. Colours did not change, so there is no dark-mode screenshot.

**Green runs, change in place.**
- `npx vitest run src/components/PhotoUpload src/components/shared/__tests__/photoDialogsA11y.test.tsx`: 4 files, 27 tests passed.
- `npx playwright test tests/e2e/photos --project=chromium`: 19 passed, first run, no leftover rows.
- `npx playwright test tests/e2e/notes/love-notes-row-heights.spec.ts tests/e2e/notes/love-notes-place-keeping.spec.ts tests/e2e/notes/love-notes-back-to-reply.spec.ts tests/e2e/notes/love-notes-first-frame.spec.ts --project=chromium`: 39 passed, first run, no leftover rows.
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:unit`: exit 0, 340 files, 6,518 tests passed. `npx knip`: exit 0.

## Plan Change Log

### 2026-12-03 — Build
- **Upload is scrolled into view before it is measured** (`upload.scrollIntoViewIfNeeded()`), which the task did not say. The dialog with the Tags field is 937 px tall in an 812 px panel, so on the red run Upload sat below the panel's visible box and "inside the panel's box" would have failed for a reason other than the Tags field, against "it must fail only on the no-Tags assertions". With the field gone nothing scrolls, so the call does nothing on the green run. The measured sizes also carry the panel's content and visible heights, which is where the 937 and 812 above come from.
- **`upload-size.json` is written to `testInfo.outputPath('upload-size.json')` and attached by that path**, not attached from memory, so the file is on disk beside the screenshot for this plan's before and after read.
- **The browser test's no-Tags assertions are the label, the field and the hint** (`getByLabel(/tags/i)`, `photo-upload-tags-input`, `/comma-separated/i`). The chip, the tag error and the dialog-wide `/tag/i` check of the matrix's first row are in the component test, where the dialog's other text is fixed (the browser's dialog can also show the store's storage warning).

## Review Triage Log

### 2026-12-03 — Review pass
- verdicts: 2 findings — high 0, medium 0, low 2, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` The browser test's width check cannot catch a change to Upload's width (E17-REQ-38, Upload's size kept): it compares the button with a copy of itself, so a change to its padding, gap, icon or label moves both numbers together — verified: the copy is `uploadElement.cloneNode(true)` and carries the same classes, so the check catches only a stretch. Patched in `tests/e2e/photos/photo-upload.spec.ts`: the test now also pins what the width is made of apart from the font (computed padding `24px` left and right, column gap `8px`, a 20x20 icon, the label `Upload`). Proven: with Upload's `px-6` changed to `px-5` (temporary, restored from a copy) the test failed with `Expected: "24px"`, `Received: "20px"`; restored, it passed. The finding's other point, that the red run's `upload-size.json` and screenshot were replaced by the green run's, changes nothing to fix: both are gitignored and the numbers are in Implementation Notes.
  - `[low]` `[defer]` The two caption hints run together at this size: "Supports emoji and multiple lines" and "500 characters remaining" each wrap to two lines and sit side by side with no gap — verified in the screenshot and at `PhotoUpload.tsx:385` (`flex items-center justify-between`, no gap). Not caused by this change: the row is untouched and shows the same in the red run's screenshot. The ticket forbids changing the caption field, and the ledger has no entry for it, so it is added to `deferred` for the loop to file.

## Design Notes

- **Upload's width in the test.** Inter is fetched from Google Fonts at run time (`src/index.css:1`, `display=swap`), so a pixel width measured on this Mac differs on CI's Linux runner or when the font has not arrived. The kept test therefore checks what "same size" means on any machine: 48 px tall, and exactly as wide as its own content (not squeezed by the 234 px action row, not stretched). The intrinsic width is read in the page from a hidden clone of the button appended to `<body>` with `position: absolute; width: max-content`, removed at once. The absolute before and after numbers, from this Mac, go in Implementation Notes.
- **Where the tests go.** The component tests join `PhotoUpload.validation.test.tsx` rather than a fourth file with a fourth copy of the same three mocks. The browser test joins `photo-upload.spec.ts`, which owns `openGallery`, so no helper has to move.
- **A tall picture.** 600x800 makes the preview reach its 300 px cap, the tallest the dialog gets.

## Verification

**Commands:**
- `npx vitest run src/components/PhotoUpload src/components/shared/__tests__/photoDialogsA11y.test.tsx` -- expected: all pass
- `npx playwright test tests/e2e/photos --project=chromium` -- expected: all pass (needs the local Supabase stack, which is running)
- `npx playwright test tests/e2e/notes/love-notes-row-heights.spec.ts tests/e2e/notes/love-notes-place-keeping.spec.ts tests/e2e/notes/love-notes-back-to-reply.spec.ts tests/e2e/notes/love-notes-first-frame.spec.ts --project=chromium` -- expected: all pass (they call `openAt`, which now calls the extracted helper)
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: all pass

**Manual checks (if no CLI):**
- Open `upload-dialog-390.png` under the test's `test-results/` folder: no Tags field, the panel left of the side column, Cancel and Upload on one row.

## Auto Run Result

Status: built

**Summary.** The photo upload dialog no longer has a Tags field: its label, field, hint, chips, error and state are removed, and with them the only thing that could disable Upload on the preview step. What is sent with an upload is unchanged (the caption only). The dialog is 148 px shorter, so at 390x844 with the side column it now fits without scrolling (content 789 px in 789 px; before, 937 px in an 812 px panel).

**Files changed.**
- `src/components/PhotoUpload/PhotoUpload.tsx` -- the Tags state, parsing, errors, field block and Upload's `disabled` gate removed; 80 lines out, one line rewritten (Upload's class without its two `disabled:` classes).
- `src/components/PhotoUpload/__tests__/PhotoUpload.validation.test.tsx` -- two new tests of the preview step: no Tags label, field, hint, chip or error; Upload enabled with the caption empty and filled.
- `src/components/shared/__tests__/photoDialogsA11y.test.tsx` -- `it('the upload tag error')` and its `MAX_PHOTO_TAGS` constant deleted. This is the one removed test: it tested the removed field, which the ticket says goes with it (INV-5 does not hold a test of a removed field). No other assertion in the diff is rewritten or removed.
- `tests/e2e/photos/photo-upload.spec.ts` -- new `[P1] 17.9-E2E-001` (the file is 271 lines after the review patch): at 390x844 with the 84 px side inset and a picture chosen, the panel is inside the screen and left of the side column, Upload is 48 px tall, as wide as its own content, with 24 px padding, an 8 px gap, a 20 px icon and the label "Upload", and there is no Tags field. Saves `upload-dialog-390.png` and `upload-size.json`.
- `tests/support/helpers/love-notes-thread.ts` -- `emulateSideColumn(page)` extracted from `openAt`, which calls it.
- this plan.

**Review.** One lens (quick), 2 findings: 1 patched (low), 1 deferred (low), 0 rejected.
- Patched (low): Upload's width check compared the button with a copy of itself; the test now also pins its padding, gap, icon size and label. Red with the padding broken, green restored.
- Deferred (low): the two caption hints wrap side by side with no gap on a phone; pre-existing, in `deferred` for the loop to file.
- Lint suppressions added by the diff: none.
- Follow-up review recommended: false (patched: high 0, medium 0, low 1).

**Verification.** Run by the main session after the review patch, on the local stack:
- `npx vitest run src/components/PhotoUpload src/components/shared/__tests__/photoDialogsA11y.test.tsx`: 4 files, 27 tests passed.
- `npx playwright test tests/e2e/photos --project=chromium`: 19 passed, no leftover rows.
- The four Love Notes specs that call `openAt`: 39 passed, no leftover rows.
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:unit`: 340 files, 6,518 tests passed.
- Red runs (INV-8): the builder's, before the app change, recorded under Implementation Notes: the component test failed on the Tags field, the browser test failed only on its no-Tags check. The Upload-enabled test is a guard and passed on both sides, as the ticket says.
- Upload's size, before and after: 48 x 127.59375 px both times (`upload-size.json`, read by the main session from both runs).
- Screenshot `upload-dialog-390.png` (under `test-results/photos-photo-upload-Photo--2987c-fits-beside-the-side-column-chromium/`, gitignored): opened by the main session and by the reviewer. It shows the header with Close, the preview, the caption field with its hints, and Cancel and Upload on one row; no Tags field; the panel left of the dock's capsule in the side column. The red run's screenshot, also opened by the main session, shows the same dialog scrolled to its end with "Tags (optional)", its field and its hint above the buttons. No colour changed, so light mode only.
- Matrix: every row has a test that ran and passed (rows 1 and 2 in `PhotoUpload.validation.test.tsx`, row 3 in `photo-upload.spec.ts`).

**Residual risks.**
- The caption hints' overlap on a phone (see `deferred`); the screenshot shows it, and this change neither caused nor fixed it.
- The browser test waits for `document.fonts.ready`; Inter comes from Google Fonts at run time. If the font does not arrive the test still holds, because Upload's width is compared with its own content and not with a fixed number.
