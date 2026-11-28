---
title: 'A love note with only a picture never sends, though the composer clears as if it had'
type: bugfix
ticket: '3'
created: '2026-11-28'
status: built
baseline_revision: '70d865a7df2c490c836b58bbfd67e867be9ef77c'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** A picture sent with no text goes to the server with an empty `content`, which `love_notes_content_check` (1–1000 characters) refuses with 23514; `sendNote` swallows the refusal, so the composer clears with the success vibration while the note shows failed, and Retry resends the same refused row.

**Approach:** Change the database rule so a note needs text, a picture, or both, loosen the live-message check to match, and make a definite database refusal of a picture note hand the note back to the composer.

**Decisions (owner, 2026-11-28):**
- 1b: `love_notes_content_check` becomes "text, a picture, or both"; a note with neither is still refused. `LoveNoteBroadcastSchema` (`src/api/validation/broadcastSchemas.ts:151`) is loosened the same way. No stand-in text: a picture-only note stores `''`.
- 1b: find out, by test or by reading the code, what an older installed app does with a picture-only note: whether it drops it live, whether it shows after Love Notes is reopened, and whether it can read the saved thread. Put the answer in the report.
- 1b: the push for a note with no text still reads "Sent you a picture" (`send-push/payload.ts` `hasCaption`).
- 2a: only a definite database refusal (`isServerRejection`) of a picture note puts it back: it leaves the thread, the composer keeps text and picture, the error vibration plays, the banner shows the reason. A dropped connection keeps today's failed note with Retry; story 9.2 relies on a failed picture reply keeping Retry. Text notes keep their queue.

## Boundaries & Constraints

**Always:** One idempotency key per note across attempts (unchanged). A captioned note sends and shows as today. Offline refusals keep their behaviour and message. One message per failure: when the banner shows the reason, the composer shows none.

**Never:** Hand-edit `src/types/database.types.ts`. Change the text-note queue (`note-queue`, `drainQueuedNotes`) or the Edge Function upload's failure handling. Build reply work (story 9.2, epic-reply-in-love-notes).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Picture only | picture, no text (or only spaces) | saved with `content ''`, shows in both threads live and after reload with no text line, not failed; partner push "Sent you a picture" | none |
| Picture + caption | picture, "Look!" | unchanged | none |
| Neither | `content ''`, `image_url` null or `''` | database refuses (23514) | not reachable from the composer |
| Database refuses a picture note | insert answers a non-transient SQLSTATE | note leaves the thread; composer keeps text + picture; error vibration; banner reason; no composer message | uploaded object removed (existing `discardUnreferencedImage`) |
| Connection drops on a picture note | insert or upload fails transiently | failed note with Retry, as today | Retry resends under the same key |

</frozen-after-approval>

## Code Map

- `supabase/migrations/20251206024345_remote_schema.sql:113` -- current constraint; hosted matches (read 2026-11-28: `CHECK ((char_length(content) <= 1000) AND (char_length(content) >= 1))`, plus `different_users`).
- `src/stores/slices/notesSlice.ts` -- `NoteNotAcceptedError` / `NoteRefusedOfflineError` (~150); `isServerRejection` (~202, reuse); `sendNote` picture path insert failure (~1380) marks failed and returns; outer catch (~1440) re-throws only `NoteNotAcceptedError` and rate limits. `retryFailedMessage` needs no change.
- `src/components/love-notes/MessageInput.tsx` -- `handleSend` (~118): sends `''` for no text; clears + success vibration whenever `sendNote` resolves; `NoteRefusedOfflineError` → no composer message.
- `src/components/love-notes/LoveNoteMessage.tsx:426` -- text line already hidden for `''`; alt text falls back to "Photo shared by" (~134). No change.
- `src/api/validation/broadcastSchemas.ts:144-158` -- schema and its comment quoting the constraint.
- `supabase/functions/send-push/payload.ts:116` -- `hasCaption` trims; its comment speaks of a stand-in. `payload.test.ts:35` and `tests/api/push-love-note-trigger.spec.ts:109` use `content: ' '`.
- Older-app evidence so far: on the baseline `parseLoveNoteBroadcast` returns null for `content ''` (scratch run 2026-11-28; `' '` is kept); `fetchNotes` reads `love_notes_visible` with no content check (~846); `parseSavedNote` checks only `typeof content === 'string'` (~274). Fetch, copy and render code are untouched here, so tests on the new code prove the old app's reopen and copy paths.
- Tests to extend, after searching `tests/support/` and `*Fixture*.ts`: `src/components/love-notes/__tests__/MessageInput.test.tsx` (~429), `tests/unit/stores/notesSlice.localCopyWrites.test.ts`, `tests/unit/api/broadcastSchemas.test.ts`, `tests/e2e/notes/love-notes-realtime.spec.ts` (two partners), `tests/e2e/offline/needs-a-connection.spec.ts:401-520` (`UPLOAD_FUNCTION`, `PNG_FILE`, `attachPicture`).

## Tasks & Acceptance

**Execution:**
- [x] `supabase/migrations/20261128120000_love_notes_text_or_picture.sql` -- `drop constraint if exists love_notes_content_check`, re-add as `char_length(content) <= 1000 AND (char_length(content) >= 1 OR coalesce(char_length(image_url), 0) >= 1)` -- a bare `OR image_url IS NOT NULL` would let `''` count as a picture, and a NULL result passes a CHECK.
- [x] `supabase/tests/database/52_love_notes_text_or_picture.sql` -- pgTAP: `''`+picture accepted; `''`+null and `''`+`''` refused with 23514; 1001 characters refused; caption+picture accepted.
- [x] `src/api/validation/broadcastSchemas.ts` -- `content` max 1000 plus the same text-or-picture rule; update the comment; extend its test (picture-only kept, neither dropped).
- [x] `src/stores/slices/notesSlice.ts` -- add `NoteRefusedError extends NoteNotAcceptedError` ("refused; the reason is already in `notesError`"), make `NoteRefusedOfflineError` extend it; on the picture insert failing with `isServerRejection(error)`: after `discardUnreferencedImage` and the session check, remove the optimistic note, revoke its preview URL, set `notesError` to `handleSupabaseError(error).message`, throw `NoteRefusedError`. Other failures unchanged.
- [x] `src/components/love-notes/MessageInput.tsx` -- `instanceof NoteRefusedError` replaces the offline-only check.
- [x] `supabase/functions/send-push/payload.ts`, `payload.test.ts`, `tests/api/push-love-note-trigger.spec.ts` -- comment no longer speaks of a stand-in; add a `content: ''` case; the api spec inserts `''`.
- [x] Unit tests -- slice: picture-only insert sends `''` and confirms; a 23514 answer removes the note, sets the banner and rejects with `NoteRefusedError`; a transient answer keeps a failed note and resolves. `MessageInput`: a `NoteRefusedError` keeps text and picture, error vibration, no success vibration, no composer message. Copy: a picture-only `''` note survives the saved-copy round trip.
- [x] `tests/e2e/notes/love-notes-picture-only.spec.ts` -- upload answered by `page.route`, the fake storing the file through the admin client: a picture-only note shows in the sender's thread (not failed, no Retry, no banner) and live in the partner's, and in both after a reload; the stored row has `content ''` and the path. A refusal (insert answered 400 with code 23514): composer keeps text and picture, no bubble, banner shows. An aborted insert: failed note with Retry.

**Acceptance Criteria:**
- Given the baseline, when the picture-only E2E runs, then it fails; on the fix it passes.
- Given a new app sending a picture-only note to a partner on an older app, when the report is written, then it says, with the evidence, whether the older app shows it live, after reopening Love Notes, and from the saved thread.

## Implementation Notes

- Work in the worktree `/Users/sallvain/Projects/My-Love-picture-only-note` (branch `fix/picture-only-love-note`); every path in this plan is relative to it, never the main checkout `/Users/sallvain/Projects/My-Love`. Before Playwright, check port 5173 is free, since `reuseExistingServer` would test another checkout's server.

- Step-03 matrix audit: added `MessageInput.test.tsx` "sends a picture whose caption is only spaces as a picture with no text" for the matrix's "(or only spaces)" row; 31/31 pass.

- Red checks (orchestrator, 2026-11-28): with the old constraint restored in the local stack, the P0 spec fails at the composer (the refusal keeps the picture); with the baseline `notesSlice.ts`/`MessageInput.tsx` against the new constraint, P0 passes (an older app's picture-only send works once the migration ships) and the refusal spec fails (composer cleared). Constraint restored and confirmed afterwards.
- Owner follow-up 2026-11-28: every Love Notes refusal banner (picture send, retry and the text-note drain's CHECK case) shows "Something went wrong and this note couldn't be sent." (`NOTE_REFUSED_MESSAGE`) instead of `handleSupabaseError` wording; the success paths clear that sentence, so the per-reason tracking is gone. The shared map and other features are unchanged. The planned DW-572 entry was dropped as resolved here.

## Plan Change Log

## Review Triage Log

Pass 1 (quick): high 0, medium 3, low 3, false 1, maybe-false 0.

| # | Finding | Verdict | Route | Evidence / action |
|---|---------|---------|-------|-------------------|
| 1 | P0 absence checks run before the send settles; the confirmed sender bubble is never re-checked | medium | patch | Absence counts pass on the optimistic bubble; patched to wait for preview gone + stored row, then check the bubble |
| 2 | P0 "no banner" only rules out two texts | low | patch | Any other notesError passed; patched to assert store notesError null |
| 3 | Hand-rolled thread-read counter duplicates `trackReads` | low | patch | `request-tracker.ts:27` is the same code; spec now uses it |
| 4 | `NOTE_INSERT`, `SUBSCRIBED_LOG`, upload route, PNG fixture, `attachPicture` copied | low | patch + defer | `LOVE_NOTE_SEND` imported; the rest moved to `tests/support/helpers`; older specs' copies are DW-571 |
| 5 | A non-CHECK refusal's banner is never cleared by a later success; developer wording | medium | patch + defer | Success cleared only `CHECK_CONSTRAINT_MESSAGE`; slice now clears the reason it set, unit test added; wording: owner chose (2026-11-28) one plain sentence, `NOTE_REFUSED_MESSAGE`, for every Love Notes refusal banner |
| 6 | AC "baseline red" not recorded | medium | patch | Red checks run and recorded under Implementation Notes |
| 7 | Older-app answers not in the change | false | — | The AC places them in the report, not the code; delivered in step 5 |

## Design Notes

One refusal class covers both "reason already shown" cases, so the composer has one check, and `NoteRefusedOfflineError`'s callers keep working. The upload's 4xx answers stay a failed note: the decision names the database only. An older installed app that sends a picture-only note also starts working once the migration ships, since it already sends `''`.

## Verification

**Commands:**
- `npm run typecheck`, `npm run lint`, `npm run test:unit` -- expected: exit 0
- `deno test --no-lock supabase/functions/send-push/` -- expected: pass
- `supabase migration up` then `supabase test db` -- expected: pass (pinned CLI)
- `npm run db:types && git diff --exit-code src/types/database.types.ts` -- expected: no diff
- `npx playwright test tests/e2e/notes/love-notes-picture-only.spec.ts`, then `npx playwright test --project=api tests/api/push-love-note-trigger.spec.ts` -- expected: pass, one run at a time
