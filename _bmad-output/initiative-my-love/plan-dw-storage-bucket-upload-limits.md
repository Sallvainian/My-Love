---
title: 'Give both picture buckets their own upload limits (DW-673, DW-674)'
type: bugfix
ticket: ''
created: '2026-12-05'
status: built
baseline_revision: '160fa9b21474f743c0ab142ee1dd9385018b75ea'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
deferred: []
closes_deferred: [DW-673, DW-674]
---

<intent-contract>

## Intent

**Problem:** A signed-in account calling Storage directly can store a file of any type in the `photos` bucket (up to its 10 MiB), and a file of any type up to the stack-wide 50 MiB in `love-notes-images`, skipping the type and size rules the app and the `upload-love-note-image` function hold (DW-673, DW-674).

**Approach:** Bring the already-built and reviewed fix from local branch `fix/dw-upload-limits` (commit `0bf5e85e3ebb0551745a7db252957d7f1c5024a5`) onto this branch, renaming its migration so its version sorts after the newest migration here. The hosted settings were read on 2026-12-05 (read-only): `love-notes-images` has both columns NULL and `photos` only `file_size_limit` 10485760, matching the local stack, so the migration applies as written.

## Boundaries & Constraints

**Always:** The migration's version sorts after `20261205020000_love_note_edit_needs_stored_words.sql` (no branch or sibling worktree has a newer one as of planning); use `20261205030000_storage_bucket_upload_limits.sql`. Keep the migration body, both spec files and the helper additions as reviewed in `0bf5e85e`, except where current code forces a change. Keep the current `storedObject` top-level-path fix in `tests/support/helpers/storage-rules.ts` (added after `0bf5e85e`). `photos` keeps its 10 MiB limit. `love-notes-images` types stay the function's own four (`CONFIG.ALLOWED_MIME_TYPES` in `supabase/functions/upload-love-note-image/handler.ts:97`) and its cap the function's 5 MiB (`handler.ts:78`).

**Never:** No policy changes (so no pgTAP `policies_are` edits). No refusal of direct uploads, no rate-count or content inspection for direct uploads (larger change, out of scope as both ledger entries say). Do not edit the deferred-work ledger. No hosted database command (`--remote`); `deploy.yml` applies the migration.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| DW-673 | GIF to `photos` | Signed-in account uploads a GIF stated `image/gif` to its own folder, after its PNG is stored | PNG stored; GIF refused, nothing stored | Storage error returned to the caller |
| DW-674a | Size cap on `love-notes-images` | Direct upload of exactly 5242880 bytes, then 5242881 | First stored, second refused | Storage error |
| DW-674b | Types on `love-notes-images` | Direct uploads stated JPEG, PNG, WebP, GIF, and another type | Four stored, the other refused | Storage error |

</intent-contract>

## Code Map

- `fix/dw-upload-limits` @ `0bf5e85e` -- source of the change: migration `supabase/migrations/20261204191000_storage_bucket_upload_limits.sql`, new `tests/api/love-notes-bucket-rules.spec.ts`, edited `tests/api/photos-bucket-rules.spec.ts` (GIF refusal test, header), `tests/support/helpers/storage-rules.ts` (adds `WEBP_BYTES`, `GIF_BYTES`, `jpegBody`; header lists the new spec).
- `tests/support/helpers/storage-rules.ts` -- changed since `0bf5e85e^` only in `storedObject` (top-level path); the cherry-pick's hunks touch other lines.
- `tests/api/photos-bucket-rules.spec.ts`, `tests/api/love-notes-bucket-rules.spec.ts` -- `api` Playwright project (no Edge Function call, but kept with the other storage-rule specs there).
- `supabase/migrations/20251205000001_add_love_notes_images.sql:12`, `supabase/migrations/20251203190800_create_photos_table.sql:85` -- where the buckets are created; not edited.
- `src/services/photoService.ts:74,292` -- app uploads photos only as `image/jpeg|png|webp`, so the new `photos` list refuses nothing the app sends.

## Tasks & Acceptance

**Execution:**
- [x] `fix/dw-upload-limits` -- `git cherry-pick -n 0bf5e85e3ebb0551745a7db252957d7f1c5024a5`; resolve any conflict in `storage-rules.ts` keeping both the new exports and the current `storedObject` -- brings the reviewed change over unchanged.
- [x] `supabase/migrations/20261204191000_storage_bucket_upload_limits.sql` -- `git mv` to `supabase/migrations/20261205030000_storage_bucket_upload_limits.sql`, body unchanged -- a version older than applied migrations is refused by a hosted push.
- [x] local stack -- apply the new migration (`supabase migration up` on the pinned CLI; no reset) and confirm `npm run db:types` leaves `src/types/database.types.ts` unchanged (bucket values are data, not schema) -- types must stay in step.
- [x] tests -- run the Verification commands; revert the migration's two `update`s on the local stack once (set the columns back to their old values), watch the three new tests fail, then re-apply -- proves the tests cover the fix.

**Acceptance Criteria:**
- WHEN the migration has been applied, the `storage.buckets` row for `photos` shall have `allowed_mime_types` `{image/jpeg,image/png,image/webp}` and `file_size_limit` 10485760, and the row for `love-notes-images` `file_size_limit` 5242880 and `allowed_mime_types` `{image/jpeg,image/png,image/webp,image/gif}`.
- WHEN the bucket limits are reverted on the local stack, the three new tests shall fail.
- WHEN `supabase test db` runs, every file shall pass.

## Implementation Notes

- The cherry-pick of `0bf5e85e` applied without conflict; `storedObject`'s top-level-path fix is kept. The migration was renamed to `20261205030000_storage_bucket_upload_limits.sql` with its body unchanged.
- Before `migration up` the local stack's two bucket rows already held the new values, with no migration recording them (left over from testing the source branch). `supabase migration up` applied `20261205030000`; `npm run db:types` left `src/types/database.types.ts` unchanged.
- Revert check: with `photos.allowed_mime_types` and `love-notes-images`' two columns set back to NULL, the three new tests failed (`one byte past 5 MiB is refused`, `a type outside the list is refused`, `a GIF is refused`); after the values were restored, all 8 tests in the three specs passed, with no rows left over.
- `supabase test db`: 47 of 49 files pass. `55_notification_kinds.sql` (tests 7, 16, 20, then a "more than one row" error at line 333) and `56_late_answer_notification.sql` (test 3) fail because they count every row of `public.notifications` and the shared local stack holds rows left by other runs (photo 144, event 77 + anniversary 18 = 95, daily_both_answered 347, daily_late_answer 221: the exact surplus each failure reports). Neither file touches storage, and this migration changes only `storage.buckets` rows. The rows were not deleted and the stack was not reset, because the stack is shared while the loop runs.
- This is open ledger entry DW-672 (the two files count every account's notification rows). Confirmed here: each file run inside `begin; delete from public.notifications; \i <file>; rollback;` passes (55: 60 of 60, 56: 26 of 26), and the 846 rows are still there afterwards. Not re-filed.
- The rename left both spec headers naming the old file `20261204191000_storage_bucket_upload_limits.sql`; both now name `20261205030000_storage_bucket_upload_limits.sql`. Re-ran the three specs (8 passed), `npm run typecheck` and `npm run lint` (both exit 0).

## Plan Change Log

## Review Triage Log

### 2026-12-05 — Review pass
- verdicts: 1 findings — high 0, medium 0, low 0, false 1, maybe-false 0
- findings:
  - `[false]` `[reject]` Acceptance criterion "every `supabase test db` file passes" not met: `55_notification_kinds.sql` and `56_late_answer_notification.sql` fail on the shared local stack — the failure is not this change's: neither file reads `storage.buckets`, the migration updates only two bucket rows, the same two files failed the same way on main at `2da62a63` on 2026-12-04 (DW-672), and run here inside `begin; delete from public.notifications; ...; rollback;` they pass 60 of 60 and 26 of 26. DW-672 is open and is its own bundle in this loop run (`notification-db-tests-own-rows`), so it is neither fixed nor re-filed here.

## Design Notes

Cherry-pick rather than retype: the change was reviewed as written. The only planned difference from `0bf5e85e` is the migration's file name. Applying with `migration up` (not `db reset`) follows the one-shared-stack rule while the loop runs.

## Verification

**Commands:**
- `npx playwright test --project=api tests/api/photos-bucket-rules.spec.ts tests/api/love-notes-bucket-rules.spec.ts tests/api/love-note-picture-access.spec.ts` -- expected: all pass
- `supabase test db` -- expected: all files pass
- `npm run typecheck` and `npm run lint` -- expected: exit 0

## Auto Run Result

Status: built

**Summary:** Brought the reviewed fix from `fix/dw-upload-limits` (`0bf5e85e3ebb0551745a7db252957d7f1c5024a5`) onto this branch, with its migration renamed to sort after the newest one. `photos` now refuses any type but JPEG, PNG and WebP (DW-673); `love-notes-images` now refuses a file over 5 MiB or of a type other than JPEG, PNG, WebP or GIF (DW-674), the upload function's own limits.

**Files changed:**
- `supabase/migrations/20261205030000_storage_bucket_upload_limits.sql` -- sets the two buckets' `allowed_mime_types`, and `love-notes-images`' `file_size_limit`.
- `tests/api/love-notes-bucket-rules.spec.ts` -- new: the 5 MiB cap (inclusive) and the four accepted types beside a refused one.
- `tests/api/photos-bucket-rules.spec.ts` -- new test that a GIF is refused after the same account's PNG is stored; header describes the bucket's type list.
- `tests/support/helpers/storage-rules.ts` -- `WEBP_BYTES`, `GIF_BYTES` and `jpegBody` shared by both specs.

**Review:** quick lens, 1 finding: 0 patched, 0 deferred, 1 rejected (`false`: the two failing database files are pre-existing DW-672, bundled separately in this run; see the triage log). Follow-up review recommended: false (no patched entries: high 0, medium 0, low 0).

**Verification:**
- `npx playwright test --project=api tests/api/photos-bucket-rules.spec.ts tests/api/love-notes-bucket-rules.spec.ts tests/api/love-note-picture-access.spec.ts` -- 8 passed, row audit clean.
- With the bucket limits set back to NULL on the local stack, the three new tests failed; restored, they passed.
- `supabase migration up` applied `20261205030000`; `npm run db:types` left the generated types unchanged.
- `supabase test db` -- 47 of 49 files pass; 55 and 56 fail on leftover notification rows (DW-672), and pass 60/60 and 26/26 with those rows hidden in a rolled-back transaction.
- `npm run typecheck` and `npm run lint` -- exit 0.

**Residual risks:** none named. A direct upload to either bucket is still not counted against the function's 10 a minute and its contents are not inspected (Storage compares the stated type only); both ledger entries call that out of scope.
