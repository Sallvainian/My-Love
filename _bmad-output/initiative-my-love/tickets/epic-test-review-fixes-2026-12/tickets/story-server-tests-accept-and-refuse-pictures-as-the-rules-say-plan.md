---
title: 'Server tests accept and refuse pictures as the rules say'
type: chore
ticket: '12'
created: '2026-12-03'
status: done
baseline_revision: '9bae1e23d980fb3537da682e8d7e7b3e54dd65c9'
route: 'full'
route_source: 'auto'
risk: 'low'
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: ['_bmad-output/test-artifacts/trace/traceability-matrix-system.md']
warnings: ['oversized']
deferred:
  - summary: >-
      The Photos bucket has no list of accepted file types, so it stores a GIF, or a file of any type, sent straight to Storage; only the photo's album row refuses a type.
    evidence: |-
      Read on the local stack on 2026-12-03 (CLI 3.4.0, storage-api v1.98.8): `storage.buckets.allowed_mime_types` is NULL for `photos`; the bucket row carries only `file_size_limit` 10485760. No migration and no `supabase/config.toml` section sets a type list (`grep -rn allowed_mime_types supabase/migrations supabase/config.toml` finds only a commented-out sample). Measured the same day with a pool account signed in through supabase-js: `storage.from('photos').upload('<own id>/probe-<n>.gif', <14 bytes starting GIF89a>, { contentType: 'image/gif' })` answered with the stored path and no error, and the service client listed the file. The probe file was removed.
      The trace's PHOTO-10 recommendation and story 17.12's ticket say the bucket refuses a GIF. It does not: the type rule is the `valid_mime_type` check on `public.photos` (JPEG, PNG, WebP), which refuses the album ROW, already tested by `tests/api/check-constraint-error-mapping.spec.ts` (case `valid_mime_type`). Story 17.12 pins no acceptance of a GIF file, so the bucket can be given a type list without changing a test.
      Reach: the app itself never sends another type, since `imageCompressionService.ts:137` refuses a file outside `IMAGE_VALIDATION.ALLOWED_MIME_TYPES` before any upload and the file picker lists the same three types. A signed-in person calling Storage directly can store any file up to 10 MB in their own folder; it gets no album row, so the app never shows it, and only they and their partner can read it. UNVERIFIED: whether the hosted project's `photos` bucket has a type list (the hosted catalog was not read).
      Not fixed here: INV-1 keeps this story to test files and a fix is a migration (`update storage.buckets set allowed_mime_types = array['image/jpeg','image/png','image/webp'] where id = 'photos'`), with a test that a GIF file is then refused. `love-notes-images` has no type list and no size limit of its own either (both NULL on the local stack); its uploads go through the upload function, which checks both, but a direct upload to that bucket is held only to the file-name ending.
    location: >-
      supabase/migrations/20251203190800_create_photos_table.sql:85
    severity: low
  - summary: >-
      The love-notes-images bucket has no size cap or type list, so a direct upload to Storage skips the upload function's 5 MB cap, 10-a-minute limit and content check.
    evidence: |-
      Read on the local stack on 2026-12-03 (CLI 3.4.0, storage-api v1.98.8): `storage.buckets.file_size_limit` and `allowed_mime_types` are both NULL for `love-notes-images`. `supabase/migrations/20251205000001_add_love_notes_images.sql:12-14` creates the bucket with `id, name, public` only and no later migration changes it (`grep -rn "storage.buckets" supabase/migrations`). The bucket's INSERT policy (`20251205000002_add_mime_validation.sql`) checks only that the folder is the caller's own id and that the file name ends in jpg, jpeg, png or webp.
      Seen working: `tests/api/love-note-picture-access.spec.ts` (story 17.12) stores its picture with the uploader's own signed-in client, `storage.from('love-notes-images').upload('<own id>/….png', …)`, with no call to the upload function, and Storage accepts it.
      Reach: the app always uploads through the `upload-love-note-image` function, which checks sign-in, the 5 MB cap, the shared 10-a-minute count and the file's real contents. A signed-in person calling Storage directly is held only to the file-name ending and the stack-wide 50 MiB limit (`supabase/config.toml:106`), in their own folder; only they and their partner can read the file. UNVERIFIED: whether the hosted project's bucket has a size cap or type list (the hosted catalog was not read), and whether sign-up is open on the hosted project (`enable_signup = true` in the local config).
      Found by story 17.12's review. Pre-existing and not fixed there: INV-1 keeps that story to test files. A fix is a migration (a `file_size_limit` of 5242880 and `allowed_mime_types` on the bucket, or an INSERT policy that only the service role passes, since the function uploads with the caller's token today), with a test that a direct upload over the cap is refused. Story 17.12's two picture tests upload a 70-byte PNG named .png directly, so a size cap and a type list that includes PNG change neither; an INSERT policy that refuses direct uploads would need them to seed through the service client.
    location: >-
      supabase/migrations/20251205000001_add_love_notes_images.sql:12
    severity: medium
---

<intent-contract>

## Intent

**Traces:** E17-REQ-21, E17-REQ-31, E17-REQ-32, INV-1, INV-2, INV-5, INV-6, INV-7

**Problem:** The trace's 7 Missing lines of NOTES-14, NOTES-15 and PHOTO-10: every accepted love-note picture in the tests is a PNG, no test tries to edit a note or reach a note picture as the wrong person, and the Photos bucket's 10 MB cap, folder rule and accepted types have no server test.

**Approach:** Add tests only: three format steps in the upload function's Deno test, one database test for the note edit, and two `api` specs that sign in real accounts against local Storage. Prove each new test red with its rule broken once, then green with the rule restored, and record both runs here.

## Boundaries & Constraints

**Always:** INV-1 (test files only), INV-2 (an app change needed goes to the ledger), INV-5 (nothing narrowed), INV-6 (no changed test file over 1,000 lines, no fixed `setTimeout` pause), INV-7 (each new test fails while its rule is broken). A break made for a proof is temporary, on the local stack or the working tree only, undone in the same step and never committed; after each database break, read the catalog to confirm the original rule is back. A refusal is asserted only after a positive signal in the same test (the file exists and the allowed account reached it). Specs touch only this worker's own pair (`resolveOwnPair`) and a throwaway third account; every stored file and row is removed through `cleanup.defer`, registered before it is created.

**Never:** change a migration, `supabase/functions/upload-love-note-image/handler.ts` or any app file; add a migration; link, unlink or null a pool account's rows; assert the bucket's acceptance of a GIF file (the defect is filed, not pinned); reach into story 18.1's work (letting a sender edit a note's words).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E17-REQ-21 NOTES-14 | Three more formats | Handler gets a body starting with JPEG (`FF D8 FF`), WebP (`RIFF....WEBP`), GIF (`GIF89a`) bytes | Each answers 200, reports its own type, and is stored once with content type `image/jpeg`, `image/webp`, `image/gif` | No error expected |
| E17-REQ-21 NOTES-15 edit | Note edit refused | A stored note both partners can read; sender, then recipient, runs an UPDATE on it | The UPDATE returns no row and the stored row is unchanged, each time | No error: zero rows |
| E17-REQ-21 NOTES-15 read | Picture read | A file in the uploader's folder of `love-notes-images` | Partner's download returns the same bytes; a third account's download is refused | Storage error, no data |
| E17-REQ-21 NOTES-15 delete | Picture delete | Same file | Partner's delete leaves it in place; the uploader's delete removes it | Partner's delete answers no error and an empty list |
| E17-REQ-21 PHOTO-10 cap | 10 MB cap | Own-folder upload to `photos` of exactly 10,485,760 bytes, then one byte more | First stored; second refused and not stored | Storage answers 413 |
| E17-REQ-21 PHOTO-10 folder | Another person's folder | Own-folder upload accepted; then upload into the partner's folder; partner and third account read; partner and third account delete | Foreign-folder upload refused and nothing stored; partner's read served, third account's refused; both deletes leave the file | Storage errors / empty list |
| E17-REQ-21 PHOTO-10 types | WebP and PNG | WebP and PNG files uploaded to own folder, each with a `photos` row of that `mime_type` | File stored and row created (201) for both | No error expected |
| E17-REQ-31 | GIF row refused | `photos` row with `mime_type: image/gif` | Already covered: `tests/api/check-constraint-error-mapping.spec.ts` case `valid_mime_type` (lines 224-231, asserted at 262-290) | Recorded, no test added |
| E17-REQ-32 | Bucket has no type list | `storage.buckets.allowed_mime_types` is NULL for `photos` (read on the local stack 2026-12-03) | A GIF file is stored by the bucket; only the row's `valid_mime_type` check refuses GIF | Ledger entry through `deferred`; that part stays open |

</intent-contract>

## Code Map

- `supabase/functions/upload-love-note-image/handler.test.ts` (929 lines) -- add the format steps to the `format and content` test (line 565); reuse `fakeClient`, `uploadRequest`, `countedStream`, `chunked`; `pngBytes` (line 46) is the pattern for a padded body. Must stay under 1,000 lines.
- `supabase/functions/upload-love-note-image/handler.ts:144-180` -- `detectMimeType`, read-only; the red proof removes one branch at a time and restores it.
- `supabase/tests/database/53_love_notes_partner_only.sql` -- pattern for inline helpers (`tests.create_test_user`, `tests.authenticate_as`), linked users and inserting a note as its sender. New file: `supabase/tests/database/60_love_notes_no_edit.sql`.
- `public.love_notes` -- RLS on, policies SELECT and INSERT only, `authenticated` holds the UPDATE grant, so an UPDATE changes zero rows with no error.
- `supabase/migrations/20251205000001_add_love_notes_images.sql`, `20251205000002_add_mime_validation.sql` -- note-picture rules, read-only: own-folder INSERT (extension jpg, jpeg, png or webp), own and partner SELECT, own DELETE.
- `supabase/migrations/20251203190800_create_photos_table.sql:85-130` -- `photos` bucket (`file_size_limit` 10485760) and its own-folder INSERT, own and partner SELECT, own DELETE; `valid_mime_type` check on `public.photos`. Read-only.
- `tests/api/upload-love-note-image-limits.spec.ts` -- pattern for an `api` spec: `supabaseAdmin`, `cleanup`, `resolveOwnPair` (`tests/support/helpers/events.ts:74`), admin `list` of a prefix.
- `tests/support/helpers/rls-security.ts` -- `createUserClient(supabaseAdmin, userId)` signs in a pool account; `createOutsiderClient` + `deleteOutsider` make and delete the third account.
- `tests/support/check-constraint-envelopes.ts` `createCheckWritePayload('photos', …)` and `tests/support/factories/photos.ts` `createPhotoInsert` -- reuse for the `photos` rows.
- DW-670 (ledger): Storage answers a refused delete with HTTP 200 and `[]`; the delete tests assert the file is still there, not an error.
- DW-672 (ledger, open): `55_notification_kinds.sql` and `56_late_answer_notification.sql` fail on a stack browser tests have used; not this story's.

## Tasks & Acceptance

**Execution:**
- [x] `supabase/functions/upload-love-note-image/handler.test.ts` -- add one step per format (JPEG, WebP, GIF) asserting 200, `mimeType`, one upload and its `contentType` -- NOTES-14.
- [x] `supabase/tests/database/60_love_notes_no_edit.sql` -- new pgTAP file: both partners read the note, then each one's UPDATE returns no row and the row read back as the table owner is unchanged -- NOTES-15 edit.
- [x] `tests/api/love-note-picture-access.spec.ts` -- new spec, two tests: partner served and third account refused; partner's delete leaves the picture and the uploader's removes it -- NOTES-15 read and delete.
- [x] `tests/api/photos-bucket-rules.spec.ts` -- new spec, three tests: the 10 MB cap, another person's folder, WebP and PNG accepted -- PHOTO-10.
- [x] Red and green proofs -- for each of the 7 lines break its rule once (the three `detectMimeType` branches in turn; an UPDATE policy on `love_notes` inside the test's own transaction; a widened note-picture SELECT; a widened note-picture DELETE; the bucket cap raised; the `photos` folder rules loosened; `valid_mime_type` narrowed to JPEG), record the failing run, restore, record the passing run, under Implementation Notes -- INV-7.
- [x] This plan -- add the bucket's missing type list to `deferred` -- E17-REQ-32.

**Acceptance Criteria:**
- E17-REQ-21: WHEN the three Verification test commands run on the local stack with every rule in place, each new test shall pass.
- INV-7: WHILE one named rule is broken, the test for that rule shall fail on an assertion about that rule.
- INV-1: WHEN the build ends, `git diff --name-only 9bae1e23` shall list only files under `tests/`, `supabase/tests/`, `supabase/functions/upload-love-note-image/handler.test.ts` and this plan.
- E17-REQ-31, E17-REQ-32: The plan shall list each of the 7 Missing lines with its test and its red and green runs, the existing GIF test, and the ledger entry.

## Implementation Notes

Read at `9bae1e23`. Before the first break the rules on the local database were as the Code Map says: `public.love_notes` has a SELECT and an INSERT policy and no UPDATE policy; `storage.objects` has nine policies (four for `love-notes-images`, five for `photos`); the `photos` bucket has `file_size_limit` 10485760 and no type list; `valid_mime_type` allows JPEG, PNG and WebP. That reading (every policy with its expressions, both bucket rows, every constraint of `public.photos` with its validated flag) was saved as the baseline the proofs below are compared with. Local stack: CLI 3.4.0, storage-api v1.98.8, Deno 2.9.8.

**What was added (test files only).**
- `supabase/functions/upload-love-note-image/handler.test.ts`, 929 to 967 lines: three steps in `format and content` (lines 614-650), one per format, "a body whose contents are a JPEG / WebP / GIF is stored once as image/jpeg / image/webp / image/gif". Each sends a 2,048-byte body starting with that format's own bytes and asserts 200, `success`, `mimeType`, `size`, exactly one upload, and that upload's `contentType`, `size`, bucket and path. No existing line changed.
- `supabase/tests/database/60_love_notes_no_edit.sql`, new, 138 lines, `plan(6)`: LNE-DB-001 to 003 are the sender's half, 004 to 006 the recipient's. Each half reads the note as that person, runs the UPDATE and expects no row back, then reads every column of the row as the table owner and compares it with what was stored just before that attempt. The halves are independent, so story 18.1 can rewrite the sender's alone.
- `tests/api/love-note-picture-access.spec.ts`, new, 109 lines, two tests (lines 40 and 69).
- `tests/api/photos-bucket-rules.spec.ts`, new, 225 lines, three tests (lines 76, 109 and 177).
- `tests/support/helpers/storage-rules.ts`, new, 121 lines: what the two specs share (see "Where the build differs from the plan").

**The seven Missing lines.** Every break was made once, the run recorded, the break undone in the same step and the rules read back and compared with the baseline (`cmp`): identical after every one. The Deno breaks were edits to `handler.ts` in the working tree, undone with `git checkout`, after which `git diff` of that file was empty. The note-edit breaks lived inside the test's own transaction (`begin; <break>; <the file>`, undone by the file's `rollback`). The other breaks were on the local database, and each was run against all five `api` tests.

| Missing line | Tests | Break | Red run: what failed | Other tests under the break |
| --- | --- | --- | --- | --- |
| NOTES-14 three more formats | the three new steps of `format and content` | the JPEG, then the WebP, then the GIF branch of `detectMimeType` removed, one at a time | each time only that format's step: `handler.test.ts:639`, `assertEquals(response.status, 200)`, got 415. `FAILED \| 4 passed (53 steps) \| 1 failed (1 step)` | the other two format steps and every other step ok, in all three runs |
| NOTES-15 note edit | LNE-DB-001 to 006 | an UPDATE policy on `love_notes` for `authenticated`, `using (true)` | `not ok 2 - LNE-DB-002: the sender's UPDATE of the note returns no row` (unexpected record: the note, "changed by the sender"); `not ok 3`; `not ok 5 - LNE-DB-005: the recipient's UPDATE of the note returns no row`; `not ok 6` | LNE-DB-001 and 004 (the two reads) ok |
| the same, the sender alone | LNE-DB-002, 003 | the same policy with `using (from_user_id = (select auth.uid()))` | `not ok 2`, `not ok 3`; "failed 2 tests of 6" | LNE-DB-001, 004, 005, 006 ok |
| the same, the recipient alone | LNE-DB-005, 006 | the same policy with `using (to_user_id = (select auth.uid()))` | `not ok 5`, `not ok 6`; "failed 2 tests of 6" | LNE-DB-001 to 004 ok |
| NOTES-15 picture read | `love-note-picture-access.spec.ts:40` | a SELECT policy on `storage.objects` for the whole `love-notes-images` bucket | line 63, "a third account gets none of the picture": received the PNG's bytes | 4 passed |
| NOTES-15 picture delete | `love-note-picture-access.spec.ts:69` | a DELETE policy for the whole `love-notes-images` bucket | line 92, "the partner's delete removes nothing": received the deleted file's record | 4 passed |
| PHOTO-10 10 MB cap | `photos-bucket-rules.spec.ts:76` | the bucket's `file_size_limit` set to 20971520 | line 98, "one byte past 10 MB is refused": expected the 413 refusal, received null | 4 passed |
| PHOTO-10 another person's folder: upload | `photos-bucket-rules.spec.ts:109` | an INSERT policy for the whole `photos` bucket | line 136, "an upload into the partner's folder is refused": expected the 403 refusal, received null | 4 passed |
| the same: a third account's read | the same test | a SELECT policy for the whole `photos` bucket | line 171, "a third account gets none of the file": received the PNG's bytes | 4 passed |
| the same: the partner's delete | the same test | a DELETE policy for the whole `photos` bucket | line 163, "the partner's delete removes nothing": received the deleted file's record | 4 passed |
| the same: a third account's delete | the same test | the SELECT and the DELETE policy together | line 155, "a third account's delete removes nothing": received the deleted file's record | 4 passed |
| PHOTO-10 WebP and PNG | `photos-bucket-rules.spec.ts:177` | `valid_mime_type` replaced with JPEG only (added `not valid`, so rows already stored are not checked) | line 220, "a photos row of type image/webp is accepted": received code 23514, `violates check constraint "valid_mime_type"` | 4 passed |
| the same, PNG alone | the same test | `valid_mime_type` replaced with JPEG and WebP | line 220, "a photos row of type image/png is accepted": the same 23514 | 4 passed |

In every run the only failures were the broken rule's own test. The four folder breaks and the two type breaks are there because that test stops at its first failed check: each check has now been seen to fail by itself.

**Green runs, every rule in place.**
- `deno test --no-lock supabase/functions/upload-love-note-image/`: `ok | 5 passed (54 steps) | 0 failed` (51 steps before this story).
- `60_love_notes_no_edit.sql` alone through `psql`: 6 of 6. Inside `mise exec -- supabase test db`: `ok`.
- `npx playwright test tests/api/love-note-picture-access.spec.ts tests/api/photos-bucket-rules.spec.ts --project=api`: `5 passed (4.2s)`, and the run's row audit reports "no leftover rows".
- `npm run typecheck`: exit 0. `npm run lint`: exit 0.
- `wc -l`: 967, 138, 109, 225 and 121. No file waits on a fixed pause.
- `git diff --name-only 9bae1e23` lists `handler.test.ts`; `git status` adds the four new files and this plan, all untracked. Nothing else changed.

**`supabase test db` as a whole: 45 of 47 files pass.** The two that fail are DW-672's, `55_notification_kinds.sql` (tests 7, 16, 19, 20, then stops at line 333) and `56_late_answer_notification.sql` (test 3), for DW-672's reason: they count every account's rows in `public.notifications`, which this shared stack holds from browser runs. This story changes neither file.

**E17-REQ-31 (already covered).** The GIF refusal: `tests/api/check-constraint-error-mapping.spec.ts`, case `valid_mime_type` (the `REJECTIONS` entry at lines 223-230, run by the test at line 262 and asserted at lines 286-288), posts a `photos` row with `mime_type: image/gif` as a signed-in account and asserts 400, code 23514 and the constraint's name. No test was added for it.

**E17-REQ-32 (the app differs from the trace).** One item, in this plan's `deferred` list: the `photos` bucket has no list of accepted types, so the bucket itself stores a GIF file (measured once by hand, file removed); only the row's check refuses the type. No test pins the bucket accepting a GIF. That part of PHOTO-10 ("Storage refuses a GIF") stays open.

**Where the build differs from the plan.**
- A fifth file, `tests/support/helpers/storage-rules.ts`. Both specs need the same sign-in of the pair, third account, deferred file removal, service-client read of what the bucket holds, and download; AGENTS.md has a helper two specs share live in `tests/support/helpers/`. It is under `tests/`, so the INV-1 criterion holds. The Verification line "the four test files" is five.
- In the folder test the two deletes come before the third account's read (the plan lists the reads first). The checks are the same. The order is what lets the third account's delete be seen to fail: that delete is stopped by the read rule and the delete rule together, and with the read first a break of both would stop the test at the read.
- A third account is checked to hold a session (`auth.getUser()` answers its own id) before it is used, so a refusal it meets is the rule and not a missing sign-in.
- The `photos` rows are built with `createPhotoInsert` alone. `createCheckWritePayload` was not needed; it lives in `tests/support/factories/check-write-payloads.ts`, not in the file the Code Map names.
- A `photos` row's teardown also deletes the bell line its insert gave the partner (`add_photo_notification` writes one row to `public.notifications`), so the test leaves nothing.
- Refusals are compared through `refusalOf(error)`, which gives the error's `statusCode` and `message` or `null`. With a plain `toMatchObject` on the error, a rule that stopped refusing failed as "received value must be a non-null object" and dropped the check's own sentence.
- The new database test's users have `@example.com` addresses (AGENTS.md allows only reserved names), not `53_love_notes_partner_only.sql`'s `@test.local`.

**Storage's answers, measured on this stack before the specs were written** (a throwaway spec, deleted): a read the rules hide answers `statusCode` "404", "Object not found", the same as a missing file; an upload outside the own folder answers "403", "new row violates row-level security policy"; an upload over the cap answers "413", "The object exceeded the maximum allowed size"; a refused delete answers no error and `[]` (DW-670), and an allowed one lists the file it removed.

**The local stack after the last proof.** The rules equal the baseline (`cmp`). No stored file named by these specs or the measuring spec remains in either bucket, no third account, no `photos` row, and no session is left in an open transaction. The measuring spec had left one `public.notifications` row (a photo bell line, its `photos` row already deleted); it was deleted by its `source_id`, and the table's count of photo lines is back to the 1,327 DW-672 records. The upload function's `handler.ts` and every migration are unchanged.

`npm run test:unit` was not run: the diff holds a Deno test, a SQL test and Playwright `api` files, none of which Vitest reads.

Of the context file, `_bmad-output/test-artifacts/trace/traceability-matrix-system.md` (7,212 lines, 797 KB), the header, Coverage Summary, the P0 Gap Analysis and the three Detailed Mapping entries (NOTES-14, NOTES-15, PHOTO-10) were read; the other items' mappings were not.

### 2026-12-03 — after the review pass (appended; the text above is as first written)

Five review findings, each fixed. No assertion of any test changed.

- **Third account.** `signInThirdAccount` is deleted from `storage-rules.ts`: it repeated `createThrowaway` (`tests/support/helpers/throwaway-account.ts`). Both specs now take their third account from `createThrowaway(supabaseAdmin, cleanup, <role>)`, which makes the account, defers its delete, reads its session with `auth.getUser()` and has it name itself.
- **One `removeObjects`.** `storage-rules.ts` exports `removeObjects(supabaseAdmin, bucket, paths)`, with the early return on an empty list and the error text of the copy `tests/api/upload-love-note-image-limits.spec.ts` held locally; `deferObjectRemoval` is built on it. That spec imports it in place of its own copy. Its only other change is that its four calls pass `BUCKET`, which the shared function needs (three of them wrapped to stay within 100 columns).
- **Bucket name.** `tests/support/helpers/photos.ts` exports its bucket constant as `PHOTOS_BUCKET` (it was an unexported `BUCKET`, used twice in that file), and `photos-bucket-rules.spec.ts` imports it instead of typing `'photos'` again.
- **Row teardown.** `deletePhotoRow` is split: the bell line's delete (`deletePhotoBellLine`) and the row's delete (`deleteRowById`) are two separate `cleanup.defer` entries. The cleanup fixture runs every entry and reports every failure, so a failed bell-line delete is reported and the `photos` row is still deleted.
- **Header comment.** `photos-bucket-rules.spec.ts` now says the folder rule is four policies (INSERT, own SELECT, partner SELECT, DELETE), not three.

**Files and sizes now.** `git status` lists two more test files as modified, `tests/api/upload-love-note-image-limits.spec.ts` (413 to 406 lines) and `tests/support/helpers/photos.ts` (156 to 157); both are under `tests/`, so INV-1 holds. `storage-rules.ts` is 115 lines, `photos-bucket-rules.spec.ts` 232, `love-note-picture-access.spec.ts` 109.

**Line numbers moved.** In `photos-bucket-rules.spec.ts` the tests are now at lines 77, 110 and 178, and the checks the red-run table names at 99 (cap), 137 (upload into the partner's folder), 156 (third account's delete), 164 (partner's delete), 172 (third account's read) and 227 (row accepted). `love-note-picture-access.spec.ts` keeps lines 40, 63, 69 and 92.

**Runs after these fixes.** `npx playwright test tests/api/love-note-picture-access.spec.ts tests/api/photos-bucket-rules.spec.ts --project=api`: `5 passed (4.3s)`, row audit "no leftover rows". `npm run typecheck`: exit 0. `eslint` on the five edited files: clean. Afterwards the local stack holds no file, third account, `photos` row or extra photo bell line (1,327) from these specs.

**Not run after these fixes.**
- `tests/api/upload-love-note-image-limits.spec.ts`: it calls the upload Edge Function, and the local stack has no `edge-runtime` container running (`docker ps`), so every request would answer 503. Its change is checked by the typecheck and lint only.
- The browser specs that use `seedPhotos` from `photos.ts`: the change there is a renamed constant, checked by the typecheck.
- The red runs were not repeated. The checks they prove are unchanged; what changed under them is where the third account comes from and how teardown is registered.

## Plan Change Log

## Review Triage Log

### 2026-12-03 — Review pass
- verdicts: 5 findings — high 0, medium 1, low 4, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` The plan says `npm run test:unit` was skipped because Vitest reads none of the changed files, but `tests/unit/supabase/no-committed-bot-secret.test.ts` reads every `.sql` file under `supabase/tests/database` — true (lines 17 and 38-52 of that test list the folder and make one case per file). Fixed by running it: `npm run test:unit` exits 0, 6,525 passed; the wrong statement is corrected under `## Corrections`.
  - `[low]` `[patch]` `tests/support/helpers/storage-rules.ts` copies existing helpers: `signInThirdAccount` repeats `createThrowaway`, `deferObjectRemoval` has the body of the local `removeObjects` in `tests/api/upload-love-note-image-limits.spec.ts`, and `photos-bucket-rules.spec.ts` types the bucket name `tests/support/helpers/photos.ts` already holds — true on all three (AGENTS.md, Shared test helpers; a later test would pick one copy and drift from the other). Fixed by the builder: `signInThirdAccount` deleted and both specs use `createThrowaway`; one exported `removeObjects(supabaseAdmin, bucket, paths)` that the sibling spec now imports; `PHOTOS_BUCKET` exported from `photos.ts`. The inline removals in `photos.ts` and `love-notes.ts` that the finding also lists are older code, not a helper a sibling spec defines, and were left.
  - `[medium]` `[defer]` The `love-notes-images` bucket's missing size cap and type list is a second defect with no ledger entry of its own; it sat in the last sentence of the Photos bucket entry — true: both columns are NULL on the local stack and the INSERT policy checks only the folder and the file-name ending, so a direct upload skips the function's limits. Pre-existing, not caused by this change. Added as its own item in `deferred`; no open ledger entry names it (`grep -n -i "love-notes-images" deferred-work.md` finds none).
  - `[low]` `[patch]` `deletePhotoRow` in `tests/api/photos-bucket-rules.spec.ts` throws on a failed bell-line delete before it deletes the `photos` row, which would stay on the pool account and fail the row audit — true as written. Fixed by the builder: the two deletes are separate `cleanup.defer` entries, so each runs and each failure is reported.
  - `[low]` `[patch]` The header comment of `tests/api/photos-bucket-rules.spec.ts` says the folder rule is three policies and lists four — true (`20251203190800_create_photos_table.sql:97-129` creates four). Fixed by the builder: the comment says four and names them.
- lists the persistent facts ask for: the diff adds no `eslint-disable` comment (`grep -n "eslint-disable"` on the diff: none) and rewrites or removes no test assertion; the one changed existing spec, `upload-love-note-image-limits.spec.ts`, swaps its local teardown helper for the shared one with the same body.

## Design Notes

- The note edit is a database test because its break (an UPDATE policy) can live and die inside the test's own transaction, so the shared stack never holds it. The picture and bucket rules are `api` specs because "served", "refused" and the size cap are answers of the Storage service, which a SQL test cannot see.
- The two new specs call no Edge Function; they sit in `tests/api` because they are server-rule tests with no page.
- PHOTO-10's type rule lives on the `photos` row, not the bucket, so the type test stores the file and creates the row, and the red proof breaks the row's check. The GIF refusal is the existing test (E17-REQ-31).
- Each refused read or delete names the account that acts (`partner`, `outsider`), never a default client.

## Verification

**Commands:**
- `deno test --no-lock supabase/functions/upload-love-note-image/` -- expected: all pass, the three new steps included
- `mise exec -- supabase test db` -- expected: `60_love_notes_no_edit.sql` passes; the only failures are DW-672's two files, if the stack still holds old notification rows
- `npx playwright test tests/api/love-note-picture-access.spec.ts tests/api/photos-bucket-rules.spec.ts --project=api` -- expected: 5 passed
- `npm run typecheck` and `npm run lint` -- expected: exit 0
- `wc -l` of the four test files -- expected: each under 1,000
- `git diff --name-only 9bae1e23` -- expected: test files and this plan only

## Corrections

- 2026-12-03: Implementation Notes say `npm run test:unit` was not run because Vitest reads none of the changed files. Wrong: `tests/unit/supabase/no-committed-bot-secret.test.ts` reads every `.sql` file in `supabase/tests/database`, the new `60_love_notes_no_edit.sql` included. It was run after the review fixes: exit 0, 6,525 passed.
- 2026-12-03: "Not run after these fixes" says `tests/api/upload-love-note-image-limits.spec.ts` was not run and the red runs were not repeated. Both were done afterwards by the main session: with `supabase functions serve` started from this worktree (and stopped after), that spec's 7 tests passed in one run with the 5 new ones (`12 passed`); and with a SELECT policy for both buckets added once, `love-note-picture-access.spec.ts:63` and `photos-bucket-rules.spec.ts:172` failed (the third account received the PNG's bytes) while the other 3 tests passed, then the policy was dropped and `storage.objects` read back at 9 policies.
- 2026-12-03: Verification's "`wc -l` of the four test files" names four; the story changed seven test files (five at first, two more in the review fixes).

## Auto Run Result

Status: built

**Summary.** Tests only. The 7 Missing lines of NOTES-14, NOTES-15 and PHOTO-10 each have a test that passes on the local stack and was seen to fail with its rule broken: three format steps in the upload function's Deno test, a database test that neither the sender nor the recipient can change a stored note, and two `api` specs (note pictures; the Photos bucket) run as real signed-in accounts against local Storage. One part of PHOTO-10 stays open by E17-REQ-32: the Photos bucket itself stores a GIF file, since only the album row's type is checked; it is filed, not tested. The row's refusal of a GIF was already tested (E17-REQ-31).

**Files changed.**
- `supabase/functions/upload-love-note-image/handler.test.ts` -- three steps: JPEG, WebP and GIF contents are each stored once with their own content type (929 to 967 lines).
- `supabase/tests/database/60_love_notes_no_edit.sql` -- new, 6 checks: the sender's and the recipient's UPDATE of a note return no row and leave it unchanged.
- `tests/api/love-note-picture-access.spec.ts` -- new, 2 tests: partner served and third account refused; partner's delete leaves the picture and the uploader's removes it.
- `tests/api/photos-bucket-rules.spec.ts` -- new, 3 tests: the 10 MB cap, another person's folder, WebP and PNG stored with their rows.
- `tests/support/helpers/storage-rules.ts` -- new: what the two specs share (sign in the pair, remove files at teardown, read what a bucket holds, download, compare a refusal).
- `tests/api/upload-love-note-image-limits.spec.ts` -- its local `removeObjects` replaced by the shared one; no check changed.
- `tests/support/helpers/photos.ts` -- the bucket name exported as `PHOTOS_BUCKET`.
- this plan.

**Review.** Quick lens, 5 findings: 4 patched (all low), 1 deferred (medium), 0 rejected. Patched counts by verdict: high 0, medium 0, low 4. Follow-up review recommended: false.

**Deferred (2 items in `deferred`).** The Photos bucket has no type list (low, E17-REQ-32). The `love-notes-images` bucket has no size cap or type list, so a direct upload skips the upload function's limits (medium, from the review).

**Verification, run by the main session after the review fixes.**
- `deno test --no-lock supabase/functions/upload-love-note-image/`: `ok | 5 passed (54 steps) | 0 failed`.
- `mise exec -- supabase test db`: 45 of 47 files pass, `60_love_notes_no_edit.sql` ok; the two failures are DW-672's files (`55_notification_kinds.sql` tests 7, 16, 19, 20; `56_late_answer_notification.sql` test 3), which this story does not change.
- `npx playwright test tests/api/upload-love-note-image-limits.spec.ts tests/api/love-note-picture-access.spec.ts tests/api/photos-bucket-rules.spec.ts --project=api`: `12 passed`, row audit "no leftover rows".
- `tests/api/check-constraint-error-mapping.spec.ts -g valid_mime_type` (the existing GIF test of E17-REQ-31): 1 passed.
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:unit`: exit 0, 6,525 passed.
- `wc -l`: `handler.test.ts` 967, `60_love_notes_no_edit.sql` 138, `love-note-picture-access.spec.ts` 109, `photos-bucket-rules.spec.ts` 232, `storage-rules.ts` 115, `upload-love-note-image-limits.spec.ts` 406, `photos.ts` 157. No fixed pause in any.
- Changed files: test files and this plan only (INV-1). `handler.ts`, migrations and `src/` are unchanged.
- Local database read back after the last proof: 9 policies on `storage.objects`, SELECT and INSERT only on `love_notes`, the `photos` bucket at 10485760, `valid_mime_type` as JPEG, PNG and WebP. No function runtime left running.

**Residual risks.**
- The two filed bucket defects above; neither is caused by this story.
- The `api` specs compare Storage's refusal texts ("Object not found", "new row violates row-level security policy", "The object exceeded the maximum allowed size") as storage-api v1.98.8 answers them; a Supabase CLI bump that rewords one fails the test on the wording, with the rule still in force.
- `supabase test db` exits non-zero on this stack until DW-672 is fixed.
