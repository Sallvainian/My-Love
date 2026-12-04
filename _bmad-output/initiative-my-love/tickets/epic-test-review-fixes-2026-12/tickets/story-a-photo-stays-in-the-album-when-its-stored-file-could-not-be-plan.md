---
title: 'A photo stays in the album when its stored file could not be deleted'
type: bugfix
ticket: '8'
created: '2026-12-03'
status: done
baseline_revision: 'bd540a4d08ffb84782664192d033447f279a7363'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: [src/services/photoService.ts]
warnings: [oversized]
deferred:
  - summary: >-
      deletePhoto still deletes a photo's album row when Storage refuses the file delete by policy, because a refusal answers with no error, the same as a file already gone.
    evidence: |-
      Measured on the local stack on 2026-12-03 (storage-api v1.98.8, CLI 3.4.0, supabase-js `storage.from('photos').remove([path])`, two throwaway accounts): a delete of another account's file answers HTTP 200 `[]`, which supabase-js gives as `{ data: [], error: null }`, and the file stays. A delete of a file already gone answers exactly the same. `photoService.deletePhoto` stops only on `error` (story 17.8's fix), so after a refused file delete it goes on to delete the row and the stored file is left with no row, the outcome story 17.8 fixes for a delete that answers an error.
      Pre-existing, not caused by story 17.8: the code before it deleted the row after any file delete. Not fixed there because E17-REQ-37 requires that a file already gone still removes the row, and the two answers cannot be told apart without another read, which E17-REQ-36 and E17-REQ-37 do not name (INV-9).
      Reachability UNVERIFIED. On a stack built from the migrations an owner's delete is not refused: `deletePhoto` checks `photo.user_id` first and the one `storage.objects` DELETE policy for the bucket (`20251203190800_create_photos_table.sql`) allows the owner's own folder, where uploads go. Would settle it: a read of the hosted project's `storage.objects` policies for the `photos` bucket, and of whether any `photos.storage_path` sits outside its owner's folder. A fix would list the file after a delete that removed nothing, and keep the row when the file is still there.
      Filed rather than rejected as an unlikely low: it is the same lost-file outcome as the bug this story fixes.
    location: >-
      src/services/photoService.ts:452
    severity: low
---

<intent-contract>

## Intent

**Traces:** E17-REQ-36, E17-REQ-37, INV-5, INV-6, INV-8, INV-9

**Problem:** `photoService.deletePhoto` logs a failed Storage delete and still deletes the album row, leaving a stored file nobody can see or remove.

**Approach:** Stop the delete when Storage answers the file delete with an error, so the row stays, the caller is told it failed and the person can confirm again. Prove it with a unit test of the service and a browser test, both red with the fix reverted.

## Boundaries & Constraints

**Always:** INV-5 (nothing narrowed: no existing assertion is rewritten or removed). INV-6 (no changed test file passes 1,000 lines or waits on a fixed `setTimeout`). INV-8 (each behaviour the fix changes has a test that fails with the fix reverted; the red and green runs go in Implementation Notes). INV-9 (the app diff is the one branch in `deletePhoto`). Mock only answers Storage really gives (Design Notes). In the browser test attach request trackers before sign-in, and run every absence check only after a positive signal. Import `{ test, expect }` from `tests/support/merged-fixtures`; seed and clean up through `tests/support/helpers/photos.ts`.

**Never:** Change a delete whose file delete succeeds, the ownership check, the offline refusal, the removal of the saved picture after a successful delete, `photosSlice.deletePhoto`, `PhotoViewer.tsx` or its message. No special case for a missing file. No new album or viewer tests beyond these (story 17.20 covers PHOTO-01, PHOTO-02 and PHOTO-07). No commit of a reverted fix. No `prettier --write`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E17-REQ-36 | File delete fails | `storage.remove` answers `{ data: null, error }` | `deletePhoto` resolves `false`; no `photos` row delete is asked for | The Storage error is logged with `[PhotoService] Storage delete error:` |
| E17-REQ-36 | Photo still shown | Browser: the file delete request fails, Delete confirmed | Dialog stays with "Failed to delete photo. Please try again."; row and file still on the server; photo in the album after a reload | Dialog stays open for another try |
| E17-REQ-36 | Second try works | Same test, request let through, Delete confirmed again | Photo leaves the album; row and file gone from the local server | No error expected |
| E17-REQ-37 | File already gone | `storage.remove` answers `{ data: [], error: null }` | `deletePhoto` resolves `true`; the row delete is asked for with the photo's id | No error expected (guard: holds today) |

</intent-contract>

## Code Map

- `src/services/photoService.ts` -- `deletePhoto` (about lines 417-468). The `if (storageError)` branch logs and falls through to `supabase.from('photos').delete().eq('id', photoId)`; it must return `false` there. Fix its comment and the method's doc line. Nothing else in the file changes.
- `src/stores/slices/photosSlice.ts` -- `deletePhoto` already turns a `false` into a failed delete and keeps the list, the saved copy and the cached image. Read-only.
- `src/components/PhotoGallery/PhotoViewer.tsx` -- `handleDeleteConfirm` already keeps the dialog (`role="dialog"`, title "Delete Photo?") and shows `photo-viewer-delete-error`. Trash button: `aria-label="Delete photo"`. Read-only.
- `tests/unit/services/photoService.listAllPhotos.test.ts` -- pattern for `vi.hoisted` state plus `vi.mock('@/api/supabaseClient')`; reuse the pattern, not the file.
- `tests/support/helpers/photos.ts` -- `seedPhotos` (index 0 is the partner's, the rest the worker user's own), `tile`, `STORAGE` glob. `tests/support/helpers/reads.ts` -- `PHOTOS_LIST_READ`. `tests/support/helpers/read-after-navigation.ts` -- `observeReadAfterNavigation` for the reload.
- `tests/e2e/photos/photos-saved-tiles.spec.ts` -- a seeded Photos spec to copy the fixture shape from (`dismissWelcomeSplash`, `seedPhotos`, `expectAlbumIsSeeded`).

## Tasks & Acceptance

**Execution:**
- [x] `src/services/photoService.ts` -- in `deletePhoto`, return `false` when the Storage delete answers an error, before the row delete -- E17-REQ-36.
- [x] `tests/unit/services/photoService.deletePhoto.test.ts` (new) -- unit tests of the matrix's service rows: the measured `StorageApiError`, a network failure, the missing file's `{ data: [], error: null }`, and a file delete that succeeds; assert the answer, whether the row delete was asked for (and with which id), and the logged message with `toHaveBeenCalledWith` -- E17-REQ-36, E17-REQ-37, INV-8.
- [x] `tests/e2e/photos/photo-delete-file-failure.spec.ts` (new) -- one browser test of the matrix's two browser rows on a seeded own photo -- E17-REQ-36, INV-8.
- [x] Plan `## Implementation Notes` -- record the red run (fix reverted) and the green run of the unit and browser tests, with the failing assertion's text -- INV-8.

**Acceptance Criteria:**
- E17-REQ-36: IF Storage answers the file delete with an error, THEN the photo delete shall leave the album row in place.
- E17-REQ-36: IF Storage answers the file delete with an error, THEN the photo delete shall report failure to its caller.
- E17-REQ-36: IF the photo delete reports failure, THEN Photos shall keep the photo in the album and show "Failed to delete photo. Please try again."
- E17-REQ-36: WHEN the person confirms the delete again and Storage succeeds, the photo delete shall remove the file and the album row.
- E17-REQ-37: WHEN Storage answers the delete of a missing file with no error, the photo delete shall remove the album row.
- INV-8: WHEN the fix is reverted, the E17-REQ-36 unit test and the browser test shall fail.

## Implementation Notes

Read at `bd540a4d`: `deletePhoto`'s `if (storageError)` branch logged and fell through to the row delete, as the Code Map says.

**Fix (`src/services/photoService.ts`).** The branch now ends with `return false;`, after the same `console.error('[PhotoService] Storage delete error:', storageError)`. Its comment and the method's doc lines say that the row is deleted only once Storage has answered the file delete with no error. Nothing else in the file changed (INV-9).

**Storage's answers, measured again on 2026-12-03** (local stack, CLI 3.4.0, supabase-js 2.120.0, the service role and one throwaway object, removed by the first delete): an existing file answers 200 with the removed object, `{ data: [object], error: null }`; the same file again answers 200 `[]`, `{ data: [], error: null }`; a token with a bad signature answers 400 with `{"statusCode":"403","error":"Unauthorized","message":"signature verification failed","code":"AccessDenied"}`, which supabase-js gives as `{ data: null, error: StorageApiError }` (`status` 400, `statusCode` `'403'`); a request that gets no answer gives `{ data: null, error: StorageUnknownError('Failed to fetch') }`. These match the Design Notes. The delete a policy refuses was not measured again.

**New tests.**
- `tests/unit/services/photoService.deletePhoto.test.ts` (6 tests, 222 lines): `vi.hoisted` state and `vi.mock('@/api/supabaseClient')`, as in `photoService.listAllPhotos.test.ts`. The mocked `storage.remove` answers what supabase-js's real Storage client makes of each measured HTTP answer: the test runs the HTTP status and body (or a rejected fetch) through a real `createClient(...).storage.from('photos').remove(...)` whose fetch never leaves the test, checks that answer as a premise, and hands it to the mock. So the `StorageApiError` and the `StorageUnknownError` are the library's own objects, with no import from the undeclared `@supabase/storage-js`. The mock records every delete the service asks for, file and row, in one ordered list. For each of the two failures: one test that `deletePhoto` resolves `false`, and one that the error is logged with `[PhotoService] Storage delete error:` and that the list holds the file delete alone. For `{ data: [], error: null }` (E17-REQ-37) and for a file delete that succeeds: resolves `true`, the list is the file delete then the row delete with `id` = the photo's id, and no error logged.
- `tests/e2e/photos/photo-delete-file-failure.spec.ts` (1 test, 179 lines): two seeded photos, the partner's and the worker's own. Before the page loads, a listener records the path of every `DELETE` the page sends and a route on `STORAGE` aborts only `DELETE`s (every other Storage request falls back). First try on the own photo: the aborted request is awaited, then the dialog shows `photo-viewer-delete-error` with "Failed to delete photo. Please try again.", stays open and has Delete enabled; then the recorded deletes are the file delete alone (no `DELETE` on `rest/v1/photos`), and the row and the file are both on the server. Reload (`observeReadAfterNavigation`): the list read answers 200 with the photo's id and its tile shows. Second try with the route taken off: the row delete answers 204, then the store's `photos` list holds the partner's photo alone (review fix: response, store, then screen), the dialog closes, the viewer is closed, the partner's tile is still there and the own tile is gone; the recorded deletes are file, file, row; the own photo's row and file are gone from the server and the partner's are both still there.

**Test support, not in the Code Map (`tests/support/helpers/photos.ts`).** `seedPhotos` defers `deleteRowById` for each row, which fails the test at teardown unless it deletes exactly one row, and no spec had deleted a seeded photo through the app before. `SeededPhoto` has a new optional `deletedInTest`; a test sets it before the app's delete, and teardown then still deletes whatever is left without expecting to find the row (`deleteRowById`'s existing `committed` argument). Unset, teardown is as before, so the three specs that already seed through it are unchanged (INV-5). The file's teardown already answers no error for a file that is gone.

**Red runs with the fix reverted (INV-8).** `src/services/photoService.ts` put back to `HEAD` (temporary, never committed), the two runs below, then the fixed file copied back; `git diff src/services/photoService.ts` was identical before and after.

| Matrix row | Test | Failed with |
| --- | --- | --- |
| E17-REQ-36, file delete fails (`StorageApiError`, and `StorageUnknownError`) | unit "answers false (E17-REQ-36)" | `AssertionError: expected true to be false // Object.is equality` |
| | unit "asks for no row delete, so the row stays in the album (E17-REQ-36)" | `expected [ { delete: 'file', …(2) }, …(1) ] to deeply equal [ { delete: 'file', …(2) } ]`, the extra entry being `{ "column": "id", "delete": "row", "value": "photo-1" }` |
| E17-REQ-36, photo still shown | browser "[P1] stays in the album with the failure shown, and is deleted on the next try" | `Error: expect(locator).toBeVisible() failed`, `Locator: getByTestId('photo-viewer-delete-error')`, `Error: element(s) not found` (the delete went through and the dialog closed) |

- Unit, `npx vitest run tests/unit/services/photoService.deletePhoto.test.ts`: `4 failed | 2 passed`. The two that pass are the E17-REQ-37 guard and the successful delete, which hold with or without the fix, as the matrix says.
- Browser, `npx playwright test tests/e2e/photos/photo-delete-file-failure.spec.ts --project=chromium`: `1 failed`. The row audit after it found no leftover rows.

**Green runs, fix in place.**
- `npx vitest run tests/unit/services/photoService.deletePhoto.test.ts`: 6 passed.
- `npx playwright test tests/e2e/photos/photo-delete-file-failure.spec.ts --project=chromium`: 1 passed, first run.
- `npx vitest run tests/unit/services tests/unit/stores/photosSlice.localCopy.test.ts`: 46 files, 881 tests passed.
- `npx playwright test tests/e2e/photos tests/e2e/offline/photos-offline.spec.ts --project=chromium` (the Photos folder plus the other spec that seeds through `seedPhotos`): 20 passed, no leftover rows.
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:unit`: exit 0, 340 files, 6,517 tests passed. `npx knip`: exit 0.

**Not covered, as the Design Notes say.** A delete Storage refuses by policy answers `{ data: [], error: null }`, the same as a missing file, so the row is still deleted in that case.

## Plan Change Log

## Review Triage Log

### 2026-12-03 — Review pass
- verdicts: 2 findings — high 0, medium 0, low 2, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` `tests/e2e/photos/photo-delete-file-failure.spec.ts`, second try: after the row delete's 204 the test went straight to the screen checks and never waited on the store, against AGENTS.md's response, store, then UI rule — real: the spec read no store state, so a delete that answered 204 and left the store's list unchanged would have been caught only by the tile check. Patched by the builder: after the 204 the test waits (`recurseUntil`) until the store's `photos` ids are exactly the partner's photo, then reads the screen. The spec passed after the patch.
  - `[low]` `[defer]` A delete Storage refuses by policy answers `{ data: [], error: null }`, so `deletePhoto` still deletes the row, and that was recorded only in this plan, not the ledger — real and pre-existing (the code before this story deleted the row after any file delete); reachability UNVERIFIED on the hosted project. No open ledger entry describes it (searched `deferred-work.md` for the delete, refused Storage answers and stored files). Added to `deferred`, which the loop files in the ledger. Deferred rather than rejected as an unlikely low because it is the same lost-file outcome this story fixes.

## Design Notes

Measured on the local stack on 2026-12-03 (Storage `storage-api:v1.98.8`, CLI 3.4.0), with two throwaway accounts through supabase-js `storage.from('photos').remove([path])`:

| Delete of | HTTP | supabase-js answer |
| --- | --- | --- |
| own file that exists | 200, the removed object | `{ data: [object], error: null }` |
| own file already gone | 200 `[]` | `{ data: [], error: null }` |
| another account's file (refused by policy) | 200 `[]`, file still there | `{ data: [], error: null }` |
| any file, token with a bad signature | 400 `{"statusCode":"403","error":"Unauthorized","message":"signature verification failed","code":"AccessDenied"}` | `{ data: null, error: StorageApiError { message: 'signature verification failed', status: 400, statusCode: '403' } }` |

So the ticket's assumption holds: a file already gone answers with no error, and E17-REQ-37 needs no special case. A delete Storage refuses also answers with no error, the same as a missing file, so the service cannot tell them apart; this fix does not cover it.

The unit test mocks only these answers, plus the `StorageUnknownError` supabase-js gives when the request never gets an answer. The browser test fails the request the same way a dropped connection does: `page.route` on `STORAGE`, aborting only `DELETE` requests and letting every other one fall back; `page.unroute` lets the second try through. `interceptNetworkCall` cannot abort or be taken off mid-test, so the route carries a `playwright-utils deviation:` comment. Order of waits: the aborted request seen, then the dialog's message, then the server reads (row and file still there, no `DELETE` on `rest/v1/photos` sent); on the second try the `photos` row delete's response, then the tile gone, then the server reads.

## Verification

**Commands:**
- `npx vitest run tests/unit/services tests/unit/stores/photosSlice.localCopy.test.ts` -- expected: all pass
- `npx playwright test tests/e2e/photos --project=chromium` -- expected: all pass (local Supabase running)
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: all pass
- With the `deletePhoto` fix reverted: the first two commands -- expected: the new E17-REQ-36 unit test and the new browser test fail; restore the fix after

## Auto Run Result

Status: built

**Summary.** A photo delete now stops when Storage answers the file delete with an error: the album row stays, `deletePhoto` answers `false`, and Photos keeps the photo with "Failed to delete photo. Please try again." so the person can confirm again. A file that is already gone still answers with no error, so that delete removes the row as before. No human-only action is owed.

**Files changed.**
- `src/services/photoService.ts` -- the fix: `deletePhoto` returns `false` after logging a failed file delete; its comment and doc lines.
- `tests/unit/services/photoService.deletePhoto.test.ts` (new, 6 tests) -- both failures (the measured `StorageApiError`, a request with no answer), the file already gone, and a delete that succeeds.
- `tests/e2e/photos/photo-delete-file-failure.spec.ts` (new, 1 test) -- the failed file delete on screen and on the server, a reload, then the second try.
- `tests/support/helpers/photos.ts` -- `SeededPhoto.deletedInTest`, so teardown does not expect a row the app deleted; unset, teardown is as before.

**Review (quick, one pass): 2 findings.**
- Patched, 1 (low; high 0, medium 0): the browser test now waits on the store between the row delete's answer and the screen checks.
- Deferred, 1 (low, pre-existing, in `deferred`): a file delete Storage refuses by policy answers with no error, so the row is still deleted.
- Rejected, 0.
- Follow-up review recommended: false (no high and fewer than two medium entries patched).

**Verification, run by the main session after the review patch.**
- `npx vitest run tests/unit/services tests/unit/stores/photosSlice.localCopy.test.ts`: 46 files, 881 tests passed.
- `npx playwright test tests/e2e/photos --project=chromium`: 18 passed, row audit clean.
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:unit`: 340 files, 6,517 tests passed.
- Red run by the main session, fix reverted (before the review patch, which changed only a later wait in the browser test): `npx vitest run tests/unit/services/photoService.deletePhoto.test.ts` gave 4 failed, 2 passed (`expected true to be false`, and the extra row delete in the list); `npx playwright test tests/e2e/photos/photo-delete-file-failure.spec.ts --project=chromium` gave 1 failed (`getByTestId('photo-viewer-delete-error')` not found). The fix was restored to a byte-identical diff.
- Matrix audit: the two service rows pass in `photoService.deletePhoto.test.ts`, the two browser rows in `photo-delete-file-failure.spec.ts`.
- Storage's answers for a missing file and for a refused delete are in Design Notes, measured by the main session; the builder measured the missing file and the two errors again.
- No changed test file passes 1,000 lines (179, 222 and 156) or waits on a fixed `setTimeout`; the diff adds no `eslint-disable` and rewrites or removes no existing assertion.

**Residual risks.**
- The deferred item above: a refused file delete looks like a missing file, so its row is still deleted. Reachability UNVERIFIED on the hosted project.
