---
title: 'Photo upload tests run the real check, the limits and a whole upload'
type: chore
ticket: '21'
created: '2026-12-04'
status: done
baseline_revision: '058c73315c3d2baaca2655201683e3b0b07b537e'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: ['_bmad-output/test-artifacts/trace/traceability-matrix-system.md']
warnings: ['oversized']
deferred:
  - summary: >-
      The photo upload action refuses at 94.95 percent of 1 GB and warns at 79.95, a twentieth of a point before the 95 and 80 the trace states and the service's own level uses.
    evidence: |-
      `checkStorageQuota` judges its level on the unrounded percent (`src/services/photoService.ts:154-160`) and returns the percent rounded to one decimal (line 167). The store action compares that rounded figure: `quota.percent >= 95` refuses (`src/stores/slices/photosSlice.ts:340`) and `quota.percent >= 80` warns (line 351).
      Worked out with the service's own arithmetic on 2026-12-04: 1,019,517,862 bytes of own photos is 94.95000001 percent, which rounds to 95, so the action refuses with "Storage nearly full (95%) - delete photos to continue" while the service answers `approaching`; 1,019,517,861 bytes rounds to 94.9 and uploads. 858,456,589 bytes is 79.95000007 percent, rounds to 80 and raises "Storage 80% full - consider deleting old photos" while the service answers `none`. The refusal therefore starts about 537 KB before 95 percent of 1 GB.
      The trace's PHOTO-04 states "The refusal starts at exactly 95%, measured against 1 GB" (`_bmad-output/test-artifacts/trace/traceability-matrix-system.md:5547`). Recorded under E17-REQ-32: story 17.21's tests pin 94 and 95, and 79 and 80, at whole points, which pass on the app; no test names the twentieth of a point, and no failing test was written.
      Reach: a person whose own photos total between 94.95 and 95 percent of 1 GB is refused, shown 95%. A fix is one choice of figure for both places: the action reading the service's level, or both comparing the same percent.
    location: >-
      src/stores/slices/photosSlice.ts:340
    severity: low
---

<intent-contract>

## Intent

**Traces:** E17-REQ-28, E17-REQ-31, E17-REQ-32, INV-1, INV-2, INV-5, INV-6, INV-7

**Problem:** The trace's Gap Analysis lists 10 Missing lines for PHOTO-03 and PHOTO-04: the upload dialog's picture check, 25 MB limit, preview sizes, caption cap and storage warning are tested only through stand-ins, how full storage is has never been worked out in a test, and no browser test finishes an upload, checks the shrinking or retries a failed one.

**Approach:** Add tests in test files only: dialog tests with the real picture check, unit tests of the real storage check under the real upload action, and three browser tests that upload for real. Prove each by breaking the app once (temporary, never committed), seeing its test red, restoring, seeing green, and recording both runs here.

## Boundaries & Constraints

**Always:** INV-1 (only test files, test support files and this plan change). INV-2 (an app change a test would need goes to `deferred`, never into the diff). INV-5 (an existing assertion that is touched or moved keeps every check it made). INV-6 (no changed test file passes 1,000 lines or waits on a fixed `setTimeout`). INV-7 (each new test fails while the behaviour it names is broken; red and green runs in Implementation Notes). Expected values are literals (`25 * 1024 * 1024`, `500`, `1024 * 1024 * 1024`, 79, 80, 94, 95, the sentences), never the app's constants. An absence check (no preview, no banner, no second tile, no second row) runs only after a positive signal that the action finished. Mock only answers the server can return. Browser tests import `{ test, expect }` from `tests/support/merged-fixtures`, attach routes and listeners before the page loads, defer the removal of what they upload before they upload it, and remove only rows and files of the worker's own pair. E17-REQ-32: a test that fails on the unbroken app is not committed failing or skipped; its line goes to `deferred` and stays open.

**Never:** Change anything under `src/` outside `__tests__/` (a break is reverted before commit). Leave an uploaded photo, its stored file or its partner bell line behind. Link or unlink partners, or delete photos this test did not make. Test the dock, bell or offline strip (story 17.22). Add a screen-reader or keyboard check. `prettier --write`. A new `eslint-disable`. Repeat DW-671's layout as a test expectation (the two caption hints' wrapping is an open defect).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E17-REQ-28 PHOTO-03 check | Real check in the dialog | Dialog with the real `validateImageFile`; a GIF chosen (accept filter off), then a WebP | GIF: alert "Unsupported file format. Please select a JPEG, PNG, or WebP image.", still on the select step, no preview. WebP: preview shows, no alert | Red with `image/gif` allowed; red with `image/webp` dropped |
| E17-REQ-28 PHOTO-03 25 MB | Limit in the dialog | A JPEG of exactly 26,214,400 bytes; one of 26,214,401 | First: preview shows. Second: alert "File is too large (25.0 MB). Maximum file size is 25 MB.", no preview | Red with the limit raised; red with it lowered |
| E17-REQ-28 PHOTO-03 sizes | Preview sizes | A JPEG of 2,621,440 bytes chosen | The preview's size line reads "Original size: 2.50 MB" and "Will compress to ~256 KB", exactly | Red with either figure's formula changed |
| E17-REQ-28 PHOTO-03 caption | Cap and countdown | Preview step; 10 characters typed; then 600 pasted into an empty caption | "500 characters remaining" at first; "490 characters remaining" after 10; after the paste the caption holds 500 characters and reads "0 characters remaining" | Red with the cap at 501; red at 499 |
| E17-REQ-28 PHOTO-03 shrinking | Real shrinking in a browser | A PNG wider than 2048 px and larger in bytes than any JPEG of it, under 10 MB, uploaded through the dialog | The stored object starts FF D8 FF, is at most 2048 px a side, has fewer bytes than the chosen file, and the row's `file_size` equals the stored object's size | Red with the dialog sending the chosen file; red with the size limits raised |
| E17-REQ-28 PHOTO-03 whole upload | Finish an upload | An album seeded with 2 photos; a small picture with a caption no other photo has; Upload pressed once | "Photo uploaded!" shows; the store's first photo and the grid's first tile are the new one, ahead of the 2 seeded; the dialog closes with no further tap | Red with the new photo put last; red with the self-close removed |
| E17-REQ-28 PHOTO-04 worked out | Fullness from own sizes | Real `checkStorageQuota`; own rows of 300 MB and 212 MB, a partner's row of 900 MB | `used` 536,870,912, `quota` 1,073,741,824, `percent` 50, `warning` "none" | Red with the partner's rows counted; red with the 1 GB figure changed |
| E17-REQ-28 PHOTO-04 95 | 94 allows, 95 refuses | Real service under the real `uploadPhoto` action; own rows totalling 94 percent, then 95 | 94: `{ success: true }`, one more row and file. 95: `{ success: false, error: 'Storage nearly full (95%) - delete photos to continue' }`, the store's `error` the same, no row or file added | Red with either 95 figure (action, service) moved up or down a point |
| E17-REQ-28 PHOTO-04 80 unit | 79 no warning, 80 warning | Same setup at 79 percent, then 80; at 80 also with the row write failing | 79: after a finished upload `storageWarning` is null. 80: "Storage 80% full - consider deleting old photos", after a finished upload and after a failed one | Red with either 80 figure (action, service) moved up or down a point |
| E17-REQ-28 PHOTO-04 80 dialog | Warning shown in the dialog | Dialog rendered with the store's warning null, then "Storage 80% full - consider deleting old photos" | Null: the dialog's title shows and no `storage-warning-banner`. Set: the banner holds the sentence | Red with the banner removed |
| E17-REQ-28 PHOTO-04 retry | Retry in a browser | The first row write reaches the server and its answer is dropped; Retry, then Upload | The dialog shows the failure with Retry; after the second Upload exactly one tile with the caption, one photo with it in the store, one row and one stored file on the server | Red with Retry made to use a new key |
| E17-REQ-31 | Line already covered | A Missing line an existing test covers | No test added; the test named in Implementation Notes | Story 17.19's service tests recorded beside the two dialog tests (Code Map) |
| E17-REQ-32 | App differs from the trace | A new test fails on the unbroken app | Not kept; the line goes to `deferred` and stays open | Recorded in Implementation Notes |

</intent-contract>

## Code Map

App code, read only (line numbers at `058c7331`):

- `src/components/PhotoUpload/PhotoUpload.tsx` -- `maxCaptionLength = 500` (46); the real check at 58, the refusal stays on the select step (59-67); a file over 10 MB also sets a `photo-upload-warning`; `handleUpload` (82-135) loads the picture, calls `compressImage`, sends `result.blob` with `uploadKeyRef.current` (107-117); `handleRetry` (215-218) keeps the key; self-close 3 s after success (190-194); banner `storage-warning-banner` (295-306); select-step alert `photo-upload-error` (309); size line (356-363); caption `photo-upload-caption-input` with `maxLength` (374-384) and the countdown (387-391); `photo-upload-retry` (417-426); "Photo uploaded!" (458).
- `src/config/images.ts` -- `ALLOWED_MIME_TYPES`, `MAX_FILE_SIZE_BYTES`, `MAX_WIDTH`/`MAX_HEIGHT` 2048, `QUALITY` 0.8. The check reads `file.type` and `file.size` alone.
- `src/services/photoService.ts` -- `STORAGE_QUOTA` 1 GB, `WARNING_THRESHOLD` 0.8, `CRITICAL_THRESHOLD` 0.95 (99-101); `checkStorageQuota` (125-181) awaits `from('photos').select('file_size').eq('user_id', id)`, judges the warning on the unrounded percent and returns the percent rounded to one decimal; `uploadPhoto` (259-407) refuses on `critical`, uploads to `${userId}/${key}.${ext}` with `upsert: true`, upserts the row on `storage_path` with `ignoreDuplicates`, and after a failed row write looks the row up and keeps the file when a row points at it.
- `src/stores/slices/photosSlice.ts` -- `uploadPhoto` (318-413): clears `error` and `storageWarning`, refuses at `quota.percent >= 95` (340), warns at `>= 80` before the upload (351) and again after it when the service says `approaching` or `critical` (396-402); prepends the new photo (376-378). The gallery renders the store's order.
- Server: the `photos` bucket refuses a file over 10 MB (`20251203190800_create_photos_table.sql:85`); a `photos` insert adds the partner's bell line and push request (`20261031020000_push_moods_photos_interactions.sql`).

Tests and helpers to build on:

- `src/services/__tests__/imageCompressionService.test.ts` (story 17.19) -- the real check's types and 25 MB limit, and the shrink's quality. Recorded for E17-REQ-31; not changed.
- `src/components/PhotoUpload/__tests__/PhotoUpload.validation.test.tsx` (152 lines) -- mocks the check for the whole file; its `motion/react` and store mocks and `pickPicture` are the pattern. `PhotoUpload.offline.test.tsx`, `PhotoUpload.autoClose.test.tsx`, `src/components/shared/__tests__/photoDialogsA11y.test.tsx` -- every one mocks the store with `storageWarning: null`.
- `tests/unit/services/photoService.idempotency.test.ts` (331) -- a local in-memory `backend` and `photosQuery()` behind `vi.mock('@/api/supabaseClient')`, and `storeWithFailingInsert`, which runs the real `createPhotosSlice` over the real service. Its fake has no awaited list read, and its `describe` spies `checkStorageQuota`. `tests/unit/services/fakeEventsBackend.ts` is the pattern for a backend shared by two test files.
- `tests/unit/stores/loaderIdentityGuards.photos.test.ts:585-626` -- the quota cases with `checkStorageQuota` mocked (97, 85, 87 percent). Not changed.
- `tests/e2e/photos/photo-upload.spec.ts` (271) -- local `openGallery(page, interceptNetworkCall)`; the dialog opens from `photo-gallery-upload-fab` or `photo-gallery-empty-upload-button`.
- `tests/support/helpers/photos.ts` (157) -- `seedPhotos` (index 0 the partner's), `expectAlbumIsSeeded`, `tile`, `PHOTOS_REST`, `STORAGE`, `PHOTOS_BUCKET`. `tests/support/helpers/love-notes.ts` -- `solidPngFile`, `PNG_FILE`. `tests/support/helpers/jpeg.ts` -- `jpegSize`. Also `reads.ts` (`PHOTOS_LIST_READ`), `recurse.ts`, `events.ts` (`resolveOwnPair`), `welcome-splash.ts`, `teardown.ts` (`deleteRowById`).
- `tests/e2e/photos/photo-delete-file-failure.spec.ts` -- a route that aborts one request as a dropped connection, with its `playwright-utils deviation:` comment, and the store read through `window.__APP_STORE__`.

Checked at planning (E17-REQ-31): no dialog test runs the real check or reads "characters remaining", "Original size" or `storage-warning-banner`; no test calls the real `checkStorageQuota`; no browser test presses Upload while online. Story 17.19's `love-notes-picture-shrink.spec.ts` runs the shared shrink in a browser for a love note, not what the photo dialog sends, so the Photos browser test is still added.

## Tasks & Acceptance

**Execution:**
- [x] `src/components/PhotoUpload/__tests__/PhotoUpload.realCheck.test.tsx` (new) -- the dialog with `imageCompressionService` not mocked and the store mocked with a settable `storageWarning`: five tests, matrix rows check, 25 MB, sizes, caption and 80 dialog -- E17-REQ-28.
- [x] `tests/unit/services/fakePhotosBackend.ts` (new), `tests/unit/services/photoService.idempotency.test.ts` -- move the idempotency file's `backend`, `photosQuery` and Storage fake into the shared module and import them back, with no assertion changed; add an awaited list read that applies every `eq` filter, and rows that carry a `file_size` -- the storage tests need the same fake.
- [x] `tests/unit/services/photoService.storageQuota.test.ts` (new) -- the real `checkStorageQuota` and the real `createPhotosSlice` over the fake: matrix rows worked out, 95 and 80 unit, plus the service's own answer at 79, 80, 94 and 95 percent (`none`, `approaching`, `approaching`, `critical`) -- E17-REQ-28.
- [x] `tests/support/helpers/photos.ts`, `tests/e2e/photos/photo-upload.spec.ts` -- move `openGallery` to the helper file and import it back; add a helper that removes every row and stored file of the worker user whose caption is the one given, and one that reads those rows and the files in the user's folder -- shared by the new spec.
- [x] `tests/e2e/photos/photo-upload-flow.spec.ts` (new) -- three tests: matrix rows shrinking, whole upload and retry. Each waits for the upload's own responses, then the store, then the screen, then the server -- E17-REQ-28.
- [x] This plan's `## Implementation Notes` -- a table of the 10 Missing lines, each with its test (file and title), or the existing test (E17-REQ-31), or its `deferred` entry (E17-REQ-32); per break the file and edit, the command, the failing assertion, and the green run after `git checkout -- <file>` -- INV-7.

**Acceptance Criteria:**
- INV-7: WHEN a break of a matrix row's Error Handling column is in place, that row's test shall fail on its own assertion, not on a timeout elsewhere or a thrown stand-in.
- E17-REQ-28: WHEN the app code is restored, the commands under Verification shall pass, with a clean row audit.
- E17-REQ-31: The plan shall name, for each of the 10 Missing lines, the test that covers it.
- INV-1: `git diff --name-only 058c73315c3d2baaca2655201683e3b0b07b537e -- src ':!src/**/__tests__/**'` shall print nothing.
- INV-5: WHERE the idempotency test or `photo-upload.spec.ts` is edited, every assertion it had shall remain and pass.
- INV-6: No changed test file shall pass 1,000 lines or contain a fixed `setTimeout` pause.

## Implementation Notes

**What was added.** No app file changed. Four new test files, one new shared fake, and four existing test files edited.

- `src/components/PhotoUpload/__tests__/PhotoUpload.realCheck.test.tsx` (new, 171 lines, 5 tests): the dialog with `imageCompressionService` not mocked and the store mocked with a `storageWarning` a test can set.
- `tests/unit/services/fakePhotosBackend.ts` (new, 185 lines): the idempotency file's `backend`, `photosQuery` and Storage fake (`photosStorage`), moved, plus `PARTNER_ID`, `seedPhotoRow(user_id, file_size)` and an awaited list read (`then`) that applies every `eq` and answers only the columns named.
- `tests/unit/services/photoService.idempotency.test.ts` (331 to 219 lines): imports the fake back. Its 15 tests and every assertion are unchanged (INV-5); it still spies `checkStorageQuota`.
- `tests/unit/services/photoService.storageQuota.test.ts` (new, 228 lines, 10 cases): the real `checkStorageQuota` and the real `createPhotosSlice` over the fake.
- `tests/support/helpers/photos.ts` (157 to 266 lines): `openGallery` (moved from `photo-upload.spec.ts`), `deletePhotoBellLine` (moved from `tests/api/photos-bucket-rules.spec.ts`), `uploadedPhotos` (the worker user's rows with a caption, and every file in that user's folder) and `deferUploadedPhotoRemoval` (the teardown, deferred before the upload).
- `tests/support/helpers/love-notes.ts` (271 to 286 lines): `solidPngFile` takes an optional deflate level; 0 stores the pixels uncompressed. Its four earlier callers pass none and get the same bytes as before.
- `tests/e2e/photos/photo-upload.spec.ts` (271 to 256 lines): its local `openGallery` removed and imported; no assertion changed (INV-5), the helper's two checks moved with it.
- `tests/api/photos-bucket-rules.spec.ts` (232 to 214 lines): its local `deletePhotoBellLine` removed and imported; nothing else changed.
- `tests/e2e/photos/photo-upload-flow.spec.ts` (new, 305 lines, 3 tests).

No changed test file passes 1,000 lines (the longest is `photo-upload-flow.spec.ts`, 305) and none adds a `setTimeout` (INV-6).

**The 10 Missing lines (E17-REQ-28, E17-REQ-31).** Every line got a new test. For the first, second and fifth, story 17.19's service tests in `src/services/__tests__/imageCompressionService.test.ts` already cover the check and the shrink's quality on their own; they are named beside the new tests and were not changed.

| # | Missing line (trace, Gap Analysis) | Test |
|---|------------------------------------|------|
| 1 | PHOTO-03: the dialog refusing another type through the real validator; WebP never tried | `PhotoUpload.realCheck.test.tsx` "refuses a GIF with the reason and stays on the select step, and takes a WebP". Also 17.19's "accepts a JPEG, a PNG and a WebP, and refuses a GIF with the unsupported-format sentence" |
| 2 | PHOTO-03: the 25 MB limit | `PhotoUpload.realCheck.test.tsx` "takes a JPEG of exactly 25 MB and refuses one byte more". Also 17.19's "accepts a JPEG of exactly 25 MB and refuses one a byte larger with the too-large sentence" |
| 3 | PHOTO-03: the sizes shown in the preview | `PhotoUpload.realCheck.test.tsx` "shows the chosen picture's size and the size it will be shrunk to" |
| 4 | PHOTO-03: the dialog's cap on typing and its countdown | `PhotoUpload.realCheck.test.tsx` "counts the caption down from 500 and stops it at 500 characters" |
| 5 | PHOTO-03: the real shrinking | `photo-upload-flow.spec.ts` "[P1] a 2100 by 1400 PNG is stored as a smaller JPEG of 2048 by 1365". The quality asked of the canvas is 17.19's "asks the canvas once for a JPEG at quality 0.8, on a canvas at most 2048 pixels a side" |
| 6 | PHOTO-03: no browser test completes an upload and sees the photo first | `photo-upload-flow.spec.ts` "[P1] Upload pressed once puts the photo first in the album, and the dialog closes itself" |
| 7 | PHOTO-04: how full storage is, is never computed | `photoService.storageQuota.test.ts` "adds up the person's own photos against 1 GB, and leaves the partner's out" |
| 8 | PHOTO-04: the 95% boundary | `photoService.storageQuota.test.ts` "uploads at 94 percent", "refuses at 95 percent with the reason, and stores nothing", and "at 94 percent of 1 GB (1009317315 bytes) answers approaching", "at 95 percent of 1 GB (1020054733 bytes) answers critical" |
| 9 | PHOTO-04: the 80% boundary, and the banner in the dialog | `photoService.storageQuota.test.ts` "raises no warning at 79 percent", "warns at 80 percent after a finished upload", "warns at 80 percent when the upload then fails", and "at 79 percent … answers none", "at 80 percent … answers approaching"; `PhotoUpload.realCheck.test.tsx` "shows the store's warning in the dialog, and no banner without one" |
| 10 | PHOTO-04: no browser test covers a failed upload followed by Retry | `photo-upload-flow.spec.ts` "[P1] Retry after a row write whose answer was lost adds no second photo" |

**E17-REQ-32.** Every new test passes on the unbroken app, so no Missing line is deferred. The one `deferred` entry is a leftover found on the way, in a helper this story calls (below).

**Context file.** `traceability-matrix-system.md` is 7,212 lines. Read: the Missing lines at 380-409 and the PHOTO-03 and PHOTO-04 items whole (5485-5594). The rest, which covers other screens, was not read.

**Measured, not assumed.**
- The Supabase client does not send a failed row write again: `postgrest-js` 2.120.0 re-sends only GET, HEAD and OPTIONS (`fetchWithRetry.ts`), and the Retry test counts the page's own row writes: 1 after the dropped answer, 2 after Retry.
- The second row write of a retry is answered 201 with no row (the duplicate is ignored), not 406, so the network-error monitor stays on in all three browser tests.
- After the dropped answer the dialog reads "Upload failed - no photo returned": the client reports the lost answer with no error code, so the service gives the store no sentence of its own.
- The byte counts: `Math.ceil(percent / 100 * 1024 ** 3)` is 848,256,041 at 79, 858,993,460 at 80, 1,009,317,315 at 94 and 1,020,054,733 at 95. Each is written out in the service's four cases and checked against the helper that seeds it.
- The chosen PNG is 2100 by 1400 with its pixels stored uncompressed: over 8 MB and under the bucket's 10 MB, both asserted as the test's premise.

**Bell lines.** Counted on the local stack with the service client (`notifications` rows of kind `photo` whose `source_id` is no `photos` row): 945 before, 945 after the shrinking and Retry tests, so an upload through the dialog leaves no line. The whole-upload test left 2 more (947): they are the lines of the two photos `seedPhotos` seeds, which that helper has never removed. Recorded in `deferred`.

**Red and green (INV-7).** Each break was a temporary edit of one app file (line numbers at `058c7331`), run against the file named (`npx vitest run <file>`, or `npx playwright test tests/e2e/photos/photo-upload-flow.spec.ts --project=chromium -g <title>`), then undone with `git checkout -- <app file>`. Every red run failed only the tests named, each on the assertion quoted; the browser red runs also ended with a clean row audit. Green: after the last break was undone, `npx vitest run src/components/PhotoUpload tests/unit/services/photoService.storageQuota.test.ts tests/unit/services/photoService.idempotency.test.ts` passed (6 files, 40 tests) and `npx playwright test tests/e2e/photos --project=chromium` passed (23 tests, row audit clean). The ten storage breaks were run twice: the second time after the service's four cases were rewritten to carry their byte counts, with the same results.

| Row | Test | Break (temporary) | Red |
|-----|------|-------------------|-----|
| PHOTO-03 check | realCheck "refuses a GIF …, and takes a WebP" | `config/images.ts:37`: `'image/gif'` added to `ALLOWED_MIME_TYPES` | 1 failed: no element with the role "alert" at line 82 (the GIF was accepted) |
| PHOTO-03 check | same test | `config/images.ts:37`: `'image/webp'` dropped | 1 failed: no `photo-upload-preview-image` at line 92 (the WebP was refused) |
| PHOTO-03 25 MB | realCheck "takes a JPEG of exactly 25 MB and refuses one byte more" | `config/images.ts:31`: limit raised to `26 * 1024 * 1024` | 1 failed: no element with the role "alert" at line 109 |
| PHOTO-03 25 MB | same test | `config/images.ts:31`: limit lowered to `24 * 1024 * 1024` | 1 failed: no `photo-upload-preview-image` at line 101 |
| PHOTO-03 sizes | realCheck "shows the chosen picture's size and the size it will be shrunk to" | `PhotoUpload.tsx:358`: `toFixed(2)` to `toFixed(1)` | 1 failed: no element with the text "Original size: 2.50 MB" at line 119 |
| PHOTO-03 sizes | same test | `PhotoUpload.tsx:361`: `* 0.1` to `* 0.2` | 1 failed: no element with the text "Will compress to ~256 KB" at line 120 |
| PHOTO-03 caption | realCheck "counts the caption down from 500 and stops it at 500 characters" | `PhotoUpload.tsx:46`: `maxCaptionLength` 501 | 1 failed: no element with the text "500 characters remaining" at line 133 |
| PHOTO-03 caption | same test | `PhotoUpload.tsx:46`: `maxCaptionLength` 499 | 1 failed: the same assertion |
| PHOTO-04 80 dialog | realCheck "shows the store's warning in the dialog, and no banner without one" | `PhotoUpload.tsx:295`: `storageWarning &&` to `false &&` | 1 failed: no `storage-warning-banner` at line 168 |
| PHOTO-04 worked out | storageQuota "adds up the person's own photos against 1 GB, and leaves the partner's out" | `photoService.ts:137`: the `.eq('user_id', …)` removed | failed: `used` 1,480,589,312, expected 536,870,912 (line 117). All 10 cases of the file fail with it, each on its own total or answer |
| PHOTO-04 worked out | same test | `photoService.ts:99`: `STORAGE_QUOTA` doubled | failed: `quota` and `percent` at line 117; the four percent cases and three of the upload cases fail too |
| PHOTO-04 95 | storageQuota "refuses at 95 percent with the reason, and stores nothing" | `photosSlice.ts:340`: `>= 95` to `>= 96` | 1 failed: the answer at line 171, received "Upload failed - no photo returned" |
| PHOTO-04 95 | storageQuota "uploads at 94 percent" | `photosSlice.ts:340`: `>= 95` to `>= 94` | 1 failed: `{ success: false, … }` for `{ success: true }` at line 151 |
| PHOTO-04 95 | storageQuota "at 95 percent … answers critical" | `photoService.ts:101`: `CRITICAL_THRESHOLD` 0.96 | 1 failed: `warning` at line 135 |
| PHOTO-04 95 | storageQuota "at 94 percent … answers approaching" and "uploads at 94 percent" | `photoService.ts:101`: `CRITICAL_THRESHOLD` 0.94 | 2 failed: `warning` at line 135, and the answer at line 151 |
| PHOTO-04 80 unit | storageQuota "warns at 80 percent when the upload then fails" | `photosSlice.ts:351`: `>= 80` to `>= 81` | 1 failed: "expected null to be 'Storage 80% full - consider deleting …'" at line 224 |
| PHOTO-04 80 unit | storageQuota "raises no warning at 79 percent" | `photosSlice.ts:351`: `>= 80` to `>= 79` | 1 failed: "expected 'Storage 79% full - consider deleting …' to be null" at line 193 |
| PHOTO-04 80 unit | storageQuota "at 80 percent … answers approaching" | `photoService.ts:100`: `WARNING_THRESHOLD` 0.81 | 1 failed: `warning` at line 135 |
| PHOTO-04 80 unit | storageQuota "at 79 percent … answers none" and "raises no warning at 79 percent" | `photoService.ts:100`: `WARNING_THRESHOLD` 0.79 | 2 failed: `warning` at line 135, and the warning at line 193 |
| PHOTO-03 shrinking | flow "[P1] a 2100 by 1400 PNG is stored as a smaller JPEG of 2048 by 1365" | `PhotoUpload.tsx:110,113`: the dialog sends `selectedFile` and its type | 1 failed: "the stored file starts as a JPEG does" at line 148, received 137, 80, 78 (a PNG's first bytes) |
| PHOTO-03 shrinking | same test | `config/images.ts:18,20`: `MAX_WIDTH` and `MAX_HEIGHT` raised to 4096 | 1 failed: `toEqual({ width: 2048, height: 1365 })` at line 151, received 2100 by 1400 |
| PHOTO-03 shrinking | same test | `config/images.ts:18,20`: both lowered to 1024 | 1 failed: the same assertion, received 1024 by 682 |
| PHOTO-03 whole upload | flow "[P1] Upload pressed once puts the photo first in the album, and the dialog closes itself" | `photosSlice.ts:379`: the new photo put after the others | 1 failed: the store's order at line 189, the new caption last |
| PHOTO-03 whole upload | same test | `PhotoUpload.tsx:192`: the timer's `handleCloseRef.current()` removed | 1 failed: `expect(dialog).toBeHidden()` at line 200, received visible |
| PHOTO-04 retry | flow "[P1] Retry after a row write whose answer was lost adds no second photo" | `PhotoUpload.tsx:215`: `handleRetry` sets a new `crypto.randomUUID()` key | 1 failed: the store's photo at line 284 is a second row, not the one the first try stored. Teardown removed both rows and both files |

**Final verification (2026-12-04, local stack on CLI 3.4.0).**
- `npx vitest run src/components/PhotoUpload tests/unit/services tests/unit/stores/photosSlice.localCopy.test.ts`: 51 files, 906 tests passed.
- `npx playwright test tests/e2e/photos --project=chromium`: 23 passed, "[row-audit] no leftover rows".
- `npx playwright test tests/api/photos-bucket-rules.spec.ts --project=api` (its helper moved): 3 passed, row audit clean.
- `npx playwright test tests/e2e/notes/love-notes-picture-shrink.spec.ts tests/e2e/notes/love-notes-send-refused.spec.ts --project=chromium` (the other callers of `solidPngFile`): passed.
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npx knip`: exit 0.
- `npm run test:unit`: 352 files, 6,591 tests passed.
- `git diff --name-only 058c73315c3d2baaca2655201683e3b0b07b537e -- src ':!src/**/__tests__/**'`: no output (INV-1).
- `wc -l` on every changed test file: the longest is 305 lines (INV-6).

## Plan Change Log

- `tests/api/photos-bucket-rules.spec.ts` is edited though the tasks do not list it. The new teardown needs to delete a photo's bell line, that spec defined `deletePhotoBellLine` locally, and AGENTS.md says a helper a sibling spec defines locally moves to `tests/support/helpers/` and both import it. The function moved unchanged to `tests/support/helpers/photos.ts`.
- `tests/support/helpers/love-notes.ts` is edited though the tasks do not list it: `solidPngFile` gained an optional deflate level, for the stored-deflate picture Design Notes call for. The PNG chunk writer it needs is private to that file.
- The teardown helper removes more than the task's wording asks: besides every row of the worker user with the caption, each row's file and bell line, it removes any file the user's folder has gained since the helper was called, so an upload whose row was never written leaves no file. The read helper (`uploadedPhotos`) is the one the teardown uses.
- The shrinking test asserts the stored JPEG is exactly 2048 by 1365, which is stricter than the matrix's "at most 2048 px a side", so lowered limits fail it as well as raised ones (both run, above).
- The matrix names five dialog tests and "three tests" in the browser; the storage file has 10 cases where the task lists the rows: one for the sum, four for the service's own answers, two at 95 and three at 80.

## Review Triage Log

### 2026-12-04 — Review pass
- verdicts: 5 findings — high 0, medium 0, low 5, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` `deferUploadedPhotoRemoval` stops at the first bell-line delete that fails, leaving that photo row and every later one, and never reports a failed file removal (`tests/support/helpers/photos.ts`) — real: the loop awaited `deletePhotoBellLine`, which throws, ahead of `deleteRowById`. Patched by the main session (the builder can be re-engaged only by a message whose answer comes back after the turn ends, which an unattended run cannot wait for): every bell-line and row delete now runs under `Promise.allSettled`, and the first failure (the file removal's, else a delete's) is thrown after all were tried.
  - `[low]` `[patch]` The whole-upload test leaves two partner bell lines on every run, through `seedPhotos` (`tests/e2e/photos/photo-upload-flow.spec.ts`, `tests/support/helpers/photos.ts`) — real, and measured by the builder (945 to 947). The cause is one layer up from the test: `seedPhotos` never removed the line its insert creates. Patched at the cause: `seedPhotos` defers `deletePhotoBellLine` for each photo it seeds, so this story's test and the four other specs that seed photos leave none. Measured by the main session with the service client (`notifications` rows of kind `photo` whose `source_id` is no `photos` row): 976 before the flow spec, 976 after. The builder had put this defect in `deferred` before the review; with the helper fixed the entry described a defect that no longer exists, so it is taken out of `deferred` here and not filed (no ledger entry existed for it: searched `seedPhotos` and "bell line").
  - `[low]` `[defer]` The action refuses at 94.95 percent and warns at 79.95, not at the 95 and 80 the trace states, and E17-REQ-32 had no record of it — real: `checkStorageQuota` returns the percent rounded to one decimal and `photosSlice.ts:340` and `:351` compare that figure, while the service's own level uses the unrounded one. Checked with the service's arithmetic: 1,019,517,862 bytes rounds to 95 and is refused, 858,456,589 rounds to 80 and warns. Pre-existing app behaviour, which a test story may not change (INV-1, INV-2); no open ledger entry names it (searched `checkStorageQuota`, "storage quota", "nearly full"). Added to `deferred`. The story's tests at whole points stay: they are what the ticket's requirement names, and they pass.
  - `[low]` `[patch]` Helpers typed again where one exists: the flow spec wrote out `tile(page, caption)`'s locator, and `photoService.storageQuota.test.ts` repeated the idempotency file's `uploadInput` and store builder — real, against AGENTS.md's shared-helpers rule. Patched: the spec imports `tile`; `uploadInput` and `photosStore` live in `tests/unit/services/fakePhotosBackend.ts` and both test files import them (the idempotency file's `storeWithFailingInsert` calls `photosStore()`; no assertion changed, 15 tests pass).
  - `[low]` `[patch]` Three counts in this plan's record are wrong (new and edited files; `solidPngFile`'s earlier callers; the specs that call `seedPhotos`) — real, checked with `git status`, `git grep "solidPngFile(" 058c7331 -- tests` (3 callers) and `grep -rln "seedPhotos(" tests` (5 specs and the helper's own file). Fixed as this project's rule for a plan's wrong facts says: dated lines under `## Corrections`; the third count sat in the `deferred` entry that the second row removed.
- Checked by the main session, as this project's review rules ask: the diff adds no `eslint-disable` comment and no fixed pause (`grep` over the `src` and `tests` diff: 0). It rewrites or removes no existing assertion: `openGallery` moved from `photo-upload.spec.ts` to the helper file with both of its checks, `deletePhotoBellLine` moved from `photos-bucket-rules.spec.ts` unchanged, and the idempotency file lost only its fake, its `uploadInput` and four store-building lines, all imported back. The plan names no exposure, race or window, and no patch changes a wait, a reload, a retry or an order of steps a test depends on.

## Design Notes

**Repeated mocks.** The `motion/react` mock is written out in 57 test files and no kit holds it; the new dialog file repeats it, as its three siblings do. The Supabase fake is different: two files would need the same 100 lines, so it moves to one module, as `fakeEventsBackend.ts` did.

**Byte counts.** No whole percent of 1 GB is a whole number of bytes, so the unit tests name the smallest byte count at or above each percent (`Math.ceil(0.95 * 1024 ** 3)` is 1,020,054,733) and split it over two own rows; a partner's large row is always present and never counts. The upload itself adds about 1 KB, which moves no percent. The action decides on the percent rounded to one decimal, the figure it shows; the tests stay clear of that rounding edge.

**Two sites per figure.** The action warns at 80 before the upload and the service's `approaching` warns again after it, so a finished upload at 80 percent stays green with one of them moved up. The failed-upload case at 80 can only have been written before the upload, and the service's own answers pin its two thresholds; together each of the four sites fails a test when moved either way.

**Shrinking picture.** A one-colour PNG deflates to a few kilobytes, less than its JPEG, so the picture must be one whose PNG is large: stored (uncompressed) deflate or noise, about 2100 by 1400 so it stays under the bucket's 10 MB and the test fails on the size comparison, not on a refused upload, when the shrink is skipped.

**Retry.** The failure is the one the reused key exists for: the row write commits and its answer is lost (`route.fetch()` then `route.abort('failed')`, on the first `POST` to `PHOTOS_REST` only; check that the client does not re-send a failed `POST`). A write that never reached the server would pass with a new key too. The dialog then shows the store's failure with Retry; Retry returns to the preview and Upload is pressed again.

**Whole upload.** The seeded album makes "first" mean something: the new tile is ahead of two older ones. The dialog's close is awaited with no tap after Upload; the 3-second figure itself is `PhotoUpload.autoClose.test.tsx`'s subject.

## Verification

**Commands:**
- `npx vitest run src/components/PhotoUpload tests/unit/services tests/unit/stores/photosSlice.localCopy.test.ts` -- expected: all pass
- `npx playwright test tests/e2e/photos --project=chromium` -- expected: all pass, row audit clean (local Supabase running)
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: all pass
- `git diff --name-only 058c73315c3d2baaca2655201683e3b0b07b537e -- src ':!src/**/__tests__/**'` -- expected: no output (INV-1)
- `wc -l` on every changed test file -- expected: each under 1,000 (INV-6)

## Corrections

- 2026-12-04: Implementation Notes say "Four new test files, one new shared fake, and four existing test files edited". The change adds three new test files (`PhotoUpload.realCheck.test.tsx`, `photoService.storageQuota.test.ts`, `photo-upload-flow.spec.ts`) and one shared fake, and edits five existing files (`photoService.idempotency.test.ts`, `photo-upload.spec.ts`, `photos-bucket-rules.spec.ts`, `tests/support/helpers/photos.ts`, `tests/support/helpers/love-notes.ts`).
- 2026-12-04: Implementation Notes say `solidPngFile` has "four earlier callers". It has three: `love-notes-picture-shrink.spec.ts`, `love-notes-send-refused.spec.ts` and `photo-upload.spec.ts`.
- 2026-12-04: Implementation Notes ("Bell lines", "E17-REQ-32") say `seedPhotos` leaves its bell lines and that this is recorded in `deferred`. After the review `seedPhotos` removes them (Review Triage Log, second row), that entry is gone, and the one `deferred` entry is the rounding edge of the 95 and 80 percent lines.
- 2026-12-04: Implementation Notes give file lengths from before the review patch. After it: `tests/support/helpers/photos.ts` 279 lines, `tests/unit/services/fakePhotosBackend.ts` 212 (it also holds `uploadInput` and `photosStore`), `photoService.idempotency.test.ts` 210, `photoService.storageQuota.test.ts` 209, `photo-upload-flow.spec.ts` 302. The line numbers in the red-run table for the last two are from before the patch; the tests and their assertions are the same.
- 2026-12-04: The Plan Change Log says the read helper is "the one the teardown uses" and that the teardown removes rows in a loop. After the review the teardown tries every row and bell-line delete before it reports a failure.

## Auto Run Result

Status: built

**Summary.** The 10 behaviours of the photo upload that the whole-app trace of 2026-12-03 listed as proven by no test (its Missing lines under PHOTO-03 and PHOTO-04) each have a test now: 5 dialog tests with the real picture check, 10 unit cases of the real storage check under the real upload action, and 3 browser tests that upload for real on the local stack. Each was seen to fail with its behaviour broken and pass with the app restored. No app file changed. No human-only action is owed.

| Missing line | Test | Kind |
| --- | --- | --- |
| PHOTO-03: the dialog's real check; WebP | `PhotoUpload.realCheck.test.tsx` "refuses a GIF with the reason and stays on the select step, and takes a WebP" (the check alone: story 17.19's `imageCompressionService.test.ts`, E17-REQ-31) | new, dialog |
| PHOTO-03: the 25 MB limit | `PhotoUpload.realCheck.test.tsx` "takes a JPEG of exactly 25 MB and refuses one byte more" (the check alone: story 17.19's test, E17-REQ-31) | new, dialog |
| PHOTO-03: the sizes in the preview | `PhotoUpload.realCheck.test.tsx` "shows the chosen picture's size and the size it will be shrunk to" | new, dialog |
| PHOTO-03: the caption cap and countdown | `PhotoUpload.realCheck.test.tsx` "counts the caption down from 500 and stops it at 500 characters" | new, dialog |
| PHOTO-03: the real shrinking | `photo-upload-flow.spec.ts` "[P1] a 2100 by 1400 PNG is stored as a smaller JPEG of 2048 by 1365" | new, browser |
| PHOTO-03: a whole upload, first in the album | `photo-upload-flow.spec.ts` "[P1] Upload pressed once puts the photo first in the album, and the dialog closes itself" | new, browser |
| PHOTO-04: how full storage is | `photoService.storageQuota.test.ts` "adds up the person's own photos against 1 GB, and leaves the partner's out" | new, unit |
| PHOTO-04: the 95 percent line | `photoService.storageQuota.test.ts` "uploads at 94 percent", "refuses at 95 percent with the reason, and stores nothing", and the service's answers at 94 and 95 | new, unit |
| PHOTO-04: the 80 percent line and the banner | `photoService.storageQuota.test.ts` "raises no warning at 79 percent", "warns at 80 percent after a finished upload", "warns at 80 percent when the upload then fails", and the service's answers at 79 and 80; `PhotoUpload.realCheck.test.tsx` "shows the store's warning in the dialog, and no banner without one" | new, unit and dialog |
| PHOTO-04: a failed upload, then Retry | `photo-upload-flow.spec.ts` "[P1] Retry after a row write whose answer was lost adds no second photo" | new, browser |

E17-REQ-32: every new test passes on the unbroken app, so no line is left without a test. One difference from the trace was found and is in `deferred` for the ledger: the refusal and the warning start a twentieth of a point early (94.95 and 79.95 percent), because the action compares a rounded figure.

**Files changed.**
- `src/components/PhotoUpload/__tests__/PhotoUpload.realCheck.test.tsx` (new) -- 5 dialog tests with the picture check not mocked.
- `tests/unit/services/photoService.storageQuota.test.ts` (new) -- 10 cases: the real storage check, and uploads at 79, 80, 94 and 95 percent through the real store action.
- `tests/unit/services/fakePhotosBackend.ts` (new) -- the in-memory photos server the two service test files share, with their upload input and store builder.
- `tests/unit/services/photoService.idempotency.test.ts` -- imports the shared fake; its 15 tests and assertions unchanged.
- `tests/e2e/photos/photo-upload-flow.spec.ts` (new) -- 3 browser tests: the shrinking, a whole upload, Retry.
- `tests/support/helpers/photos.ts` -- `openGallery` and `deletePhotoBellLine` (moved in), `uploadedPhotos`, `deferUploadedPhotoRemoval`; `seedPhotos` now also removes each seeded photo's bell line.
- `tests/e2e/photos/photo-upload.spec.ts`, `tests/api/photos-bucket-rules.spec.ts` -- import the helper each used to define; no check changed.
- `tests/support/helpers/love-notes.ts` -- `solidPngFile` takes an optional compression level.
- This plan.

**Review (quick, one pass): 5 findings.**
- Patched, 4 (all low; high 0, medium 0): the upload teardown tries every delete before it reports a failure; `seedPhotos` removes the bell lines it used to leave; two helpers imported where they had been typed again; three wrong counts in this plan corrected under Corrections.
- Deferred, 1 (low, pre-existing app behaviour): the 95 and 80 percent lines act a twentieth of a point early.
- Rejected, 0.
- Taken out of `deferred`: the builder's entry on `seedPhotos` leaving bell lines, because the review fixed that defect in this change.
- Lint suppressions added by the diff: none. Fixed pauses added: none. Assertions rewritten or removed: none.
- Follow-up review recommended: false (patched: high 0, medium 0, low 4).

**Verification, run by the main session after the review patch.**
- `npx vitest run src/components/PhotoUpload tests/unit/services tests/unit/stores/photosSlice.localCopy.test.ts`: 51 files, 906 tests passed.
- `npx playwright test tests/e2e/photos --project=chromium`: 23 passed, row audit clean. With `tests/e2e/offline/photos-offline.spec.ts` (it also calls `seedPhotos`): 25 passed, row audit clean.
- `npx playwright test tests/api/photos-bucket-rules.spec.ts --project=api`: 3 passed, row audit clean.
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:unit`: 352 files, 6,591 tests passed. `npx knip`: exit 0.
- `git diff --name-only 058c73315c3d2baaca2655201683e3b0b07b537e -- src ':!src/**/__tests__/**'`: no output (INV-1).
- Changed test files are 171, 209, 210, 212, 214, 256, 279, 286 and 302 lines (INV-6).
- Bell lines with no photo, counted with the service client: 976 before the flow spec and 976 after.
- Red runs repeated by the main session after the review patch, each app file restored after (INV-7):
  - `image/gif` allowed: 1 failed (the GIF and WebP dialog test). Limit at 26 MB: 1 failed (the 25 MB dialog test).
  - Caption cap 501, the banner switched off and the size line's `toFixed(1)`, together: 3 failed (the caption, banner and sizes dialog tests), 2 passed.
  - The `.eq('user_id', …)` removed from the storage check: all 10 storage cases failed.
  - The action's 95 and 80 moved to 96 and 81: 2 failed ("refuses at 95 percent…", "warns at 80 percent when the upload then fails").
  - The service's 0.8 and 0.95 moved to 0.81 and 0.96: 2 failed (its answers at 80 and 95).
  - Retry given a new key, the dialog sending the chosen file, and the new photo put last, together: 3 failed in the browser (one each), row audit clean.
- Matrix audit: every matrix row has a test that ran and passed in the runs above.

**One slip, repaired.** The main session's last restore after the browser breaks was `git checkout -- src`, which also emptied the new `PhotoUpload.realCheck.test.tsx` (new files had been marked with `git add -N` to make the review diff, so the index held it empty). It was rebuilt line for line from the saved review diff (171 lines) and the unit command was run again: 906 passed. No review patch touched that file.

**Residual risks.**
- The deferred item above (the rounding edge), which names an app defect and goes to the ledger.
- The shrinking test proves the size, type and byte count of what Chromium stores; the 0.8 quality is proven only by story 17.19's unit test, since a stored JPEG does not carry it.
- The Retry test fails one step earlier than the matrix row describes when Retry uses a new key: at the store check (a second row's id), before the server's row count is read. Teardown still removed both rows and files in that red run.
