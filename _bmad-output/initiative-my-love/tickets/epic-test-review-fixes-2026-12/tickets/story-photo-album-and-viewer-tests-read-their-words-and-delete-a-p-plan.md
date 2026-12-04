---
title: 'Photo album and viewer tests read their words and delete a photo'
type: chore
ticket: '20'
created: '2026-12-04'
status: done
baseline_revision: '567636410f450921085d4a7348469f66259642b0'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: [_bmad-output/test-artifacts/trace/traceability-matrix-system.md]
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E17-REQ-27, E17-REQ-31, E17-REQ-32, INV-1, INV-2, INV-5, INV-6, INV-7

**Problem:** The trace's Gap Analysis lists 7 Missing lines for PHOTO-01, PHOTO-02 and PHOTO-07: three sets of words no test reads (the end message, the failed-load heading and its "Try Again" button, the permanent-delete warning), no check that a partner's photo has no bin, and no browser test of the placeholders, the error card or a plain online delete.

**Approach:** Add one test per Missing line: five component tests in the existing PhotoGallery test files and two browser tests in new `tests/e2e/photos` specs. Prove each by breaking the app once (temporary, never committed), seeing its test red, restoring, seeing green, and recording both runs here.

## Boundaries & Constraints

**Always:** INV-1 (only test files, test support files and ticket files change). INV-2 (an app change a test would need goes to the ledger, not into the diff). INV-5 (no existing assertion is rewritten, narrowed or removed; new tests are added beside the old). INV-6 (no changed test file passes 1,000 lines or waits on a fixed `setTimeout`). INV-7 (each new test fails while the behaviour it names is broken; red and green runs go in Implementation Notes). E17-REQ-32: a test that fails because the app differs from the trace is not committed failing or skipped; its line goes to `deferred` and stays open. An absence check runs only after a positive signal. Browser tests import `{ test, expect }` from `tests/support/merged-fixtures`, attach routes and listeners before the page loads, seed through `tests/support/helpers/photos.ts`, and delete only a photo they seeded on the worker's own pair.

**Never:** Change anything under `src/` outside `__tests__/` (breaks for proofs are reverted before commit). Delete or null another worker's photos. Upload tests, the picture check or shrinking (story 17.21). `prettier --write`. A new `eslint-disable`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E17-REQ-27 PHOTO-01 | End message | Component: 45 photos, scrolled past the last tile | The end marker's text is exactly "You've reached the end of your memories" | No error expected |
| E17-REQ-27 PHOTO-02a | Failed-load heading | Component: nothing saved, the list read rejects | A level-2 heading named "Failed to load photos" inside the error state | The read's own message stays in the alert |
| E17-REQ-27 PHOTO-02b | Try Again | Component: same state, the next read answers 12 photos | A button named "Try Again"; pressing it removes the error state and shows the 12 tiles | Second read asked for once |
| E17-REQ-27 PHOTO-02c | Placeholders and error card in a browser | Browser: nothing saved, the list read held, then failed | While held: the 9 grey placeholder tiles, no grid, empty or error state. After the failure: the error card with its heading and "Try Again", no placeholders | The read fails as a dropped connection |
| E17-REQ-27 PHOTO-07a | No bin on a partner's photo | Component: viewer opened on a partner's photo (`isOwn: false`) | After the photo and "Close viewer" show, no "Delete photo" button exists | No error expected |
| E17-REQ-27 PHOTO-07b | Permanent warning | Component: own photo, bin pressed | The "Delete Photo?" dialog holds "This photo will be permanently deleted. This action cannot be undone." | No error expected |
| E17-REQ-27 PHOTO-07c | Delete in a browser | Browser: a seeded own photo and a partner's, online, Delete confirmed once | Row delete answers 204; the store holds the partner's photo alone; the own tile is gone and the partner's stays; row and file gone from the server; still gone after a reload | No error expected |
| INV-7 | Each behaviour broken once | The 8 breaks listed in Tasks | The matching test fails, and passes with the code restored | Break reverted; `git diff -- src ':!src/**/__tests__'` empty |

</intent-contract>

## Code Map

- `src/components/PhotoGallery/PhotoGallery.tsx` -- read-only. Error state `photo-gallery-error-state` (line 177: `<h2>Failed to load photos</h2>`, `role="alert"` with the read's message, button `photo-gallery-error-retry-button` "Try Again"); loading branch renders `PhotoGridSkeletonGrid` inside `photo-gallery` when `!photosLoaded && photos.length === 0`; end marker `photo-gallery-end-message` (line 283).
- `src/components/PhotoGallery/PhotoGridSkeleton.tsx` -- read-only. `photo-gallery-skeleton` > `photo-gallery-skeleton-grid` > 9 `photo-grid-skeleton` tiles.
- `src/components/PhotoGallery/PhotoViewer.tsx` -- read-only. Bin rendered only under `currentPhoto.isOwn` (line 574, `aria-label="Delete photo"`); "Close viewer"; dialog `role="dialog"` named "Delete Photo?" with the warning `<p>` (line 743).
- `src/stores/slices/photosSlice.ts` -- read-only. `loadPhotos` (422): a failed read sets only `photosLoadError`. The `photos` copy's refresher also calls `loadPhotos` on every signed-in start, so more than one list read can go out on a load of `/photos`.
- `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx` (358 lines) -- `ControlledObserver`, `scrollToTrigger`, `page(45)`; the existing "reveals 20 more tiles per scroll step" test checks the marker's presence only. Add the PHOTO-01 test in `describe('PhotoGallery: revealing the list')`.
- `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx` (338) -- `describe('PhotoGallery load error')` presses retry by test id. Add the PHOTO-02a and PHOTO-02b tests there. `fakePhotoStore`'s fallback error text is also "Failed to load photos", so reject with another message (`new Error('Network down')`) and find the heading by role.
- `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` (419) -- already holds the viewer's delete cases ("failed delete", "offline delete") and the mocks. Add a `describe` with PHOTO-07a and PHOTO-07b. `createPhotoWithUrls(input, false)` (`tests/support/factories/photos.ts`) makes a partner's photo.
- `tests/e2e/photos/photo-delete-file-failure.spec.ts` (story 17.8) -- defines `onServer` and `openDeleteConfirmation` locally. Its second try deletes online after a failed try.
- `tests/support/helpers/photos.ts` -- `seedPhotos` (index 0 the partner's, the rest own), `expectAlbumIsSeeded`, `tile`, `savedPhotoIds`, `PHOTOS_REST`, `STORAGE`, `SeededPhoto.deletedInTest` (set before an app delete so teardown does not expect the row).
- `tests/support/helpers/abort-reads.ts` -- `holdReads` (holds, then lets through), `abortReads`, `readsPast`. Neither holds and then fails.
- `tests/support/helpers/reads.ts` (`PHOTOS_LIST_READ`), `read-after-navigation.ts` (`observeReadAfterNavigation` for a reload), `recurse.ts` (`recurseUntil`), `welcome-splash.ts` (`dismissWelcomeSplash`).

## Tasks & Acceptance

**Execution:**
- [x] `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx` -- add the PHOTO-01 test -- matrix row PHOTO-01.
- [x] `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx` -- add the PHOTO-02a (heading) and PHOTO-02b ("Try Again" by its name, pressing it loads the list) tests -- matrix rows PHOTO-02a, PHOTO-02b.
- [x] `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` -- add the PHOTO-07a (no bin on a partner's photo) and PHOTO-07b (warning) tests -- matrix rows PHOTO-07a, PHOTO-07b.
- [x] `tests/support/helpers/photos.ts`, `tests/e2e/photos/photo-delete-file-failure.spec.ts` -- move `onServer` (as `photoOnServer`) and `openDeleteConfirmation` to the helper file and import them in the story 17.8 spec, with no change to any check there -- AGENTS.md: a helper a sibling spec defines locally moves to `tests/support/helpers/`.
- [x] `tests/e2e/photos/photo-delete.spec.ts` (new) -- the PHOTO-07c browser test -- matrix row PHOTO-07c.
- [x] `tests/e2e/photos/photo-album-loading-and-error.spec.ts` (new) -- the PHOTO-02c browser test; a held-then-failed read helper goes in `tests/support/helpers/abort-reads.ts` if a route helper is needed -- matrix row PHOTO-02c.
- [x] This plan's `## Implementation Notes` -- red and green runs, one break at a time in `src/` (temporary): (1) end message reworded; (2) heading reworded; (3) "Try Again" reworded; (4) placeholders removed from the loading branch; (5) error card removed; (6) bin shown on a partner's photo; (7) warning reworded; (8) the delete made to leave the photo in the album. Record per break the command, the failing test and its assertion text, then the green run, in `## Implementation Notes` as a table of the 7 Missing lines -- INV-7.

**Acceptance Criteria:**
- E17-REQ-27: WHEN each of breaks 1 to 8 is in place, the test of its matrix row shall fail.
- E17-REQ-27: WHEN the app code is restored, `npx vitest run src/components/PhotoGallery` and `npx playwright test tests/e2e/photos --project=chromium` shall pass.
- E17-REQ-31: The plan shall name, for each of the 7 Missing lines, the test that covers it.
- E17-REQ-32: IF the app differs from a trace item, THEN the plan's `deferred` list shall hold that line and no failing or skipped test shall be committed.
- INV-1: The committed diff shall change only test files, test support files and this plan.
- INV-6: No changed test file shall pass 1,000 lines or wait on a fixed `setTimeout`.

## Implementation Notes

Read at `56763641`. No app file is changed: `git diff --stat 567636410f450921085d4a7348469f66259642b0 -- src ':!src/**/__tests__/**'` prints nothing (see the Plan Change Log for the pattern).

**Existing coverage searched first (E17-REQ-31).** Six of the 7 lines had no test. The seventh, "no browser test deletes a photo while online", was partly covered by story 17.8's `tests/e2e/photos/photo-delete-file-failure.spec.ts`, whose second try deletes online after a failed one; the new test covers the plain first-confirm delete and the reload, and both are named in the table.

**No line differs from the app (E17-REQ-32).** All seven new tests pass on the untouched app. `deferred` stays empty; no test is skipped.

**Files.**
- `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx` (358 to 372 lines, 15 to 16 tests): 1 test added in `describe('PhotoGallery: revealing the list')`.
- `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx` (338 to 371 lines, 20 to 22 tests): 2 tests added in `describe('PhotoGallery load error')`.
- `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` (419 to 469 lines, 17 to 19 tests): a new `describe('PhotoViewer bin (trace PHOTO-07)')` with 2 tests.
- `tests/support/helpers/photos.ts` (157 to 185 lines): `photoOnServer` and `openDeleteConfirmation`, moved from the story 17.8 spec word for word (`onServer` renamed; its bucket name is now the file's `PHOTOS_BUCKET` constant, the same `'photos'`).
- `tests/e2e/photos/photo-delete-file-failure.spec.ts` (179 to 153 lines): the two local helpers removed and imported; the three `onServer(` calls renamed. No check changed.
- `tests/support/helpers/abort-reads.ts` (57 to 84 lines): `holdReadsThenFail`, which holds every `GET` to a URL, then aborts each one (`route.abort('failed')`) and every later one.
- `tests/e2e/photos/photo-delete.spec.ts` (new, 102 lines, 1 test) and `tests/e2e/photos/photo-album-loading-and-error.spec.ts` (new, 66 lines, 1 test).

No existing assertion was rewritten, narrowed or removed (INV-5): the diff of the three component files is 97 added lines and no removed one.

**The 7 Missing lines, each with its test, break, red run and green run (INV-7).** Each break was made alone in the app file, its test run, and the file restored with `git checkout -- <file>` before the next. Component red runs are `npx vitest run <file> -t "<test name>"`; browser red runs are `npx playwright test <file> --project=chromium --retries=0`. Green runs: `npx vitest run src/components/PhotoGallery` gave 6 files, 82 tests passed before the breaks and again after the last restore; `npx playwright test tests/e2e/photos --project=chromium` gave 21 passed with a clean row audit after the last restore (one green run before and one after all breaks, not one after each).

| Missing line (trace) | Test | Break | Red run | Green, restored |
| --- | --- | --- | --- | --- |
| PHOTO-01: the end message's words | `PhotoGallery.pagination.test.tsx` 'ends the album with "You've reached the end of your memories"' | 1. `PhotoGallery.tsx`: the end message reworded to "You have seen every photo" | `1 failed \| 15 skipped`: `AssertionError: expected 'You have seen every photo' to be 'You've reached the end of your memories'` | 82 passed |
| PHOTO-02: the heading "Failed to load photos" | `PhotoGallery.kit.test.tsx` 'heads the error card "Failed to load photos"' (also read in the browser test below) | 2. `PhotoGallery.tsx`: the `<h2>` reworded to "Could not load photos" | `1 failed \| 21 skipped`: `AssertionError: expected 'Could not load photos' to be 'Failed to load photos'` | 82 passed |
| PHOTO-02: the button label "Try Again" | `PhotoGallery.kit.test.tsx` 'offers a "Try Again" button, which reads the list again and shows it' (also read in the browser test below) | 3. `PhotoGallery.tsx`: the button's words changed to "Retry" | `1 failed \| 21 skipped`: `TestingLibraryElementError: Unable to find an accessible element with the role "button" and name "Try Again"` | 82 passed |
| PHOTO-02: no browser test shows the placeholders or the error state | `photo-album-loading-and-error.spec.ts` "[P1] shows nine grey placeholders while the list read is out, then the error card when it fails" | 4. `PhotoGallery.tsx`: `<PhotoGridSkeletonGrid />` removed from the loading branch. 5. Separately: the error branch's condition made false (`if (false && …)`) | 4. `1 failed`: `expect(locator).toHaveCount(expected)`, locator `getByTestId('photo-gallery-skeleton-grid').getByTestId('photo-grid-skeleton')`, expected 9, received 0 (line 46). 5. `1 failed`: `expect(locator).toBeVisible()` on `getByTestId('photo-gallery-error-state')`, element(s) not found after 30 s (line 59) | 21 passed |
| PHOTO-07: a partner's photo has no bin | `PhotoViewer.focus.test.tsx` "shows no bin on a partner's photo" | 6. `PhotoViewer.tsx`: `{currentPhoto.isOwn && (` became `{true && (` | `1 failed \| 18 skipped`: `AssertionError: expected <button …>…</button> to be null` | 82 passed |
| PHOTO-07: the dialog's permanent-delete warning | `PhotoViewer.focus.test.tsx` 'warns in "Delete Photo?" that the delete is permanent' | 7. `PhotoViewer.tsx`: the warning reworded to "This photo will be removed." | `1 failed \| 18 skipped`: `TestingLibraryElementError: Unable to find an element with the text: This photo will be permanently deleted. This action cannot be undone.` | 82 passed |
| PHOTO-07: no browser test deletes a photo while online | `photo-delete.spec.ts` "[P1] leaves the album and the server on the first confirm, and is still gone after a reload"; story 17.8's `photo-delete-file-failure.spec.ts` deletes online only as its second try | 8. `photosSlice.ts`: the `set(…)` that filters the photo out of `photos` removed from `deletePhoto`, so the delete succeeds on the server and the photo stays in the album | `1 failed`: `expect(received).toEqual(expected)` on the store's photo ids, the deleted photo's id still received beside the partner's (line 77) | 21 passed |

Each of the three browser red runs still ended with `[row-audit] no leftover rows`.

**Verification, all with the app files restored.**
- `npx vitest run src/components/PhotoGallery`: 6 files, 82 tests passed.
- `npx playwright test tests/e2e/photos --project=chromium`: 21 passed (7 files), `[row-audit] no leftover rows: every pool-account count matches setup`. The new loading-and-error test takes 9 to 10 s (see the Plan Change Log).
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:unit`: exit 0, 350 files, 6,576 tests passed.
- `git status --short`: the three component test files, `photo-delete-file-failure.spec.ts`, `abort-reads.ts` and `photos.ts` modified; the two new specs and this plan new; nothing else.
- `wc -l`: 372, 371, 469, 185, 84, 153, 102 and 66, each under 1,000. `grep -c setTimeout` gives 0 for both new specs and 0 in the whole diff.

## Plan Change Log

### 2026-12-04 — build
- **The browser loading test holds `PHOTOS_LIST_READ`, not every `PHOTOS_REST` GET.** Design Notes route `PHOTOS_REST`. `PHOTOS_LIST_READ` (`reads.ts`) matches the gallery's list read alone, so the count `readsPast` waits on is a list read the signed-in app sent, never another read of the photos table. `holdReadsThenFail` still lets every method but `GET` pass.
- **The error card is waited for with a 30 s limit.** postgrest-js 2.120.0 sends a failed `GET` again three times, 1 s, 2 s and 4 s apart, before the read fails, so the card shows about 7 s after the gate opens (the test ran in 9.0 and 10.0 s). The gate, once open, aborts each of those. `tests/e2e/home/events-empty-first-frame.spec.ts:367` waits the same way for the same reason.
- **The no-bin test also steps to the person's own photo.** After the partner's photo is seen with "Close viewer" and no "Delete photo" button, the test presses "Previous photo" and finds the bin on the own photo. The absence check could otherwise pass on a renamed button; the same query now has to find it once.
- **Break 8 is in the store, not the service.** `photosSlice.deletePhoto` keeps its server call and loses only the `set` that drops the photo, so the row delete still answers 204 and the test goes red on the store check, not on a request that never comes.
- **The Verification pattern `':!src/**/__tests__'` does not exclude the test files.** As written, `git diff --stat 5676364… -- src ':!src/**/__tests__'` lists the three changed component test files (97 added lines), because the pattern matches the folder and not the files in it. With `':!src/**/__tests__/**'` the output is empty, which is the INV-1 result recorded above.

## Review Triage Log

### 2026-12-04 — Review pass
- verdicts: 2 findings — high 0, medium 0, low 2, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` `tests/e2e/photos/photo-delete.spec.ts` repeated story 17.8's online delete, against E17-REQ-31, and its reload half had no failing run of its own — real: the second try of `photo-delete-file-failure.spec.ts` already confirms Delete online, takes the row delete's 204 and checks the store, the tile and the server, and break 8 turns that test red on the same store assertion (run by the main session, see Corrections). The ticket's Verification row for E17-REQ-31 says no test is added for a covered line; its Note that this story's delete test "sits beside" story 17.8's gives the reason for the build order and does not set the requirement aside. Patched by the main session, because the builder can be re-engaged only by a message whose answer comes back after the turn ends, which an unattended run cannot wait for: `photo-delete.spec.ts` deleted, and story 17.8's test recorded for the Missing line.
  - `[low]` `[patch]` `tests/e2e/photos/photo-delete.spec.ts` copied the `album` fixture, the store-ids poll and the after-delete checks from `photo-delete-file-failure.spec.ts`, against AGENTS.md's shared-helpers rule — real, and the same defect as the row above (a second delete spec), so the same deletion fixes it. With one spec using them again, `photoOnServer` and `openDeleteConfirmation` went back: `tests/e2e/photos/photo-delete-file-failure.spec.ts` and `tests/support/helpers/photos.ts` are restored to the baseline (`git diff 5676364 --` on both prints nothing).

## Design Notes

**PHOTO-07c and story 17.8's test (E17-REQ-31).** `photo-delete-file-failure.spec.ts` already deletes a photo online, but only as the second try after a failed one, with the failure message on screen. The ticket's Notes place this story's delete test beside that one, so a test is added, and it covers what the other does not: a delete that works on the first confirm, and the photo still gone after a reload. Implementation Notes name both tests against the Missing line.

**PHOTO-07c order of waits.** List read (200, both ids) and both tiles; set `own.deletedInTest = true`; open the confirmation; `interceptNetworkCall({ method: 'DELETE', url: PHOTOS_REST })` before Delete; the 204; the store's `photos` ids equal `[theirs.id]` (`recurseUntil` on `window.__APP_STORE__`); then the screen (dialog gone, viewer closed with "Close viewer", partner's tile visible, own tile count 0); then the server (`photoOnServer`: own gone, partner's intact); then a reload observed with `observeReadAfterNavigation` whose answer lacks `own.id`, the partner's tile visible, the own tile count 0.

**PHOTO-02c.** A fresh context has no `photos` copy. Before `page.goto('/photos')`, route `PHOTOS_REST` GETs to a gate that holds every match and, when opened, aborts it (`route.abort('failed')`, the dropped connection story 17.8 used; an aborted request is no HTTP error for the network monitor). While held, after `readsPast` shows a read was taken: 9 visible `photo-grid-skeleton` tiles, and counts of 0 for `photo-gallery-grid`, `photo-gallery-empty-state` and `photo-gallery-error-state`; `savedPhotoIds(page)` is `null` (the premise). Open the gate: `photo-gallery-error-state` is visible with the level-2 heading "Failed to load photos" and the button "Try Again", and `photo-gallery-skeleton` count is 0. The test stops there: pressing "Try Again" is the component test's subject. No photo is seeded. The route carries a `playwright-utils deviation:` comment, as `abort-reads.ts` does. If supabase-js re-sends the read, the gate (now open) aborts each one.

**Component tests.** Text is asserted exactly (`toHaveTextContent` with an anchored pattern or `textContent` `toBe`), so a reworded string fails. PHOTO-07a renders the viewer with an own and a partner's photo, selected on the partner's; its positive signal is the partner's image by alt text and the "Close viewer" button, then `queryByRole('button', { name: 'Delete photo' })` is null.

**Breaks.** Each is the smallest edit that breaks one behaviour: a changed word for 1, 2, 3 and 7; `currentPhoto.isOwn &&` removed for 6; for 4 the loading branch rendering the header alone; for 5 the error branch's condition made false; for 8 `photosSlice.deletePhoto` (or the service) answering success without removing the photo. Break 4 and 5 are run one after the other against the one PHOTO-02c test.

## Verification

**Commands:**
- `npx vitest run src/components/PhotoGallery` -- expected: all pass
- `npx playwright test tests/e2e/photos --project=chromium` -- expected: all pass, row audit clean (local Supabase running)
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: all pass
- `git diff --stat 567636410f450921085d4a7348469f66259642b0 -- src ':!src/**/__tests__'` -- expected: empty (INV-1)
- `wc -l` on every changed test file -- expected: each under 1,000 (INV-6)

## Corrections

- 2026-12-04: Implementation Notes (its Files list and the last row of its table), the matrix row PHOTO-07c and the Design Notes name `tests/e2e/photos/photo-delete.spec.ts` as the test of the Missing line "No browser test deletes a photo while online". After the review that file does not exist. The line is covered by an existing test (E17-REQ-31): `tests/e2e/photos/photo-delete-file-failure.spec.ts` "[P1] stays in the album with the failure shown, and is deleted on the next try" (story 17.8), whose second try deletes an own photo online and checks that it leaves the store, the album and the server. Red run with break 8 (`photosSlice.deletePhoto` no longer drops the photo), `npx playwright test tests/e2e/photos/photo-delete-file-failure.spec.ts --project=chromium --retries=0`: `1 failed`, `expect(received).toEqual(expected)` on the store's photo ids at line 162, one id more than expected. Green with the file restored: 20 passed. No test checks a delete that works on the first confirm, or a reload after a successful delete; the Missing line and the ticket's requirement name neither.
- 2026-12-04: Implementation Notes say `tests/support/helpers/photos.ts` and `tests/e2e/photos/photo-delete-file-failure.spec.ts` changed. After the review both are unchanged from the baseline. The story adds six tests, not seven: five component tests and one browser test.
- 2026-12-04: Implementation Notes give the browser folder as 21 passed in 7 files. After the review it is 20 passed in 6 files.

## Auto Run Result

Status: built

**Summary.** Six new tests cover six of the seven Missing lines of PHOTO-01, PHOTO-02 and PHOTO-07, and the seventh (a browser test that deletes a photo online) is recorded as already covered by story 17.8's browser test (E17-REQ-31). No app file changed, no trace line differs from the app (E17-REQ-32), and no human-only action is owed.

| Missing line | Test | Kind |
| --- | --- | --- |
| PHOTO-01: the end message's words | `PhotoGallery.pagination.test.tsx` 'ends the album with "You've reached the end of your memories"' | new, component |
| PHOTO-02: the heading "Failed to load photos" | `PhotoGallery.kit.test.tsx` 'heads the error card "Failed to load photos"' | new, component |
| PHOTO-02: the button label "Try Again" | `PhotoGallery.kit.test.tsx` 'offers a "Try Again" button, which reads the list again and shows it' | new, component |
| PHOTO-02: placeholders and error card in a browser | `photo-album-loading-and-error.spec.ts` "[P1] shows nine grey placeholders while the list read is out, then the error card when it fails" | new, browser |
| PHOTO-07: no bin on a partner's photo | `PhotoViewer.focus.test.tsx` "shows no bin on a partner's photo" | new, component |
| PHOTO-07: the permanent-delete warning | `PhotoViewer.focus.test.tsx` 'warns in "Delete Photo?" that the delete is permanent' | new, component |
| PHOTO-07: a browser test deletes a photo online | `photo-delete-file-failure.spec.ts` "[P1] stays in the album with the failure shown, and is deleted on the next try" | existing (story 17.8) |

**Files changed.**
- `src/components/PhotoGallery/__tests__/PhotoGallery.pagination.test.tsx` -- 1 test added (end message).
- `src/components/PhotoGallery/__tests__/PhotoGallery.kit.test.tsx` -- 2 tests added (heading; "Try Again").
- `src/components/PhotoGallery/__tests__/PhotoViewer.focus.test.tsx` -- 2 tests added (no bin on a partner's photo; the warning).
- `tests/e2e/photos/photo-album-loading-and-error.spec.ts` (new) -- 1 browser test: the placeholders while the list read is held, then the error card.
- `tests/support/helpers/abort-reads.ts` -- `holdReadsThenFail`: holds a read, then fails it as a dropped connection.
- This plan.

**Review (quick, one pass): 2 findings.**
- Patched, 2 (both low; high 0, medium 0), one root cause: the new browser delete spec repeated story 17.8's test and copied its fixture and checks. The spec was deleted, the two helpers it had caused to move were put back, and story 17.8's test is recorded for the line.
- Deferred, 0. Rejected, 0.
- Follow-up review recommended: false (no high and no medium entry patched).

**Verification, run by the main session after the review patch.**
- `npx vitest run src/components/PhotoGallery`: 6 files, 82 tests passed.
- `npx playwright test tests/e2e/photos --project=chromium`: 20 passed, row audit clean.
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:unit`: 350 files, 6,576 tests passed.
- `git diff --stat 567636410f450921085d4a7348469f66259642b0 -- src ':!src/**/__tests__/**'`: empty (INV-1). The pattern in `## Verification` lacks the final `/**` and so lists the three test files.
- Changed test files are 371, 372, 469, 66 and 84 lines (INV-6); the diff adds no `setTimeout` and no `eslint-disable`, and removes or rewrites no existing assertion (INV-5).
- Red runs repeated by the main session, one break at a time, each app file restored after (INV-7): breaks 1, 2, 3, 6 and 7 each gave `1 failed` in the component test of its row, with the assertion texts the Implementation Notes table records; break 4 gave `1 failed` in the browser test (9 placeholders expected, 0 received) and break 5 `1 failed` (`photo-gallery-error-state` not found); break 8 gave `1 failed` in story 17.8's test (Corrections).
- Matrix audit: rows PHOTO-01, PHOTO-02a, PHOTO-02b, PHOTO-02c, PHOTO-07a and PHOTO-07b each have a test that ran and passed. Row PHOTO-07c is met by story 17.8's test for the online delete, the store, the album and the server; its "confirmed once" and "still gone after a reload" are not asserted (Corrections).
- Tasks: the two Execution boxes for the helper move and `photo-delete.spec.ts` stay ticked as work that was done and then taken out by the review.

**Residual risks.**
- None that names a defect. The browser test of the error card takes about 10 seconds, because the Supabase client re-sends a failed read three times before the app shows the card.
