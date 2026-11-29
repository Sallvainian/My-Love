---
title: "A picture reply shows with its question in both partners' Love Notes"
type: feature
ticket: '2'
created: '2026-11-28'
status: done
baseline_revision: '8862639acc8107d65d369d3a970de3050af2c668'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - '{project-root}/_bmad-output/initiative-my-love/tickets/epic-reply-in-love-notes/tickets/story-a-picture-reply-shows-with-its-question-in-both-partners-lov.md'
  - '{project-root}/_bmad-output/initiative-my-love/tickets/epic-reply-in-love-notes/tickets/story-a-text-reply-sent-from-the-reveal-shows-with-its-question-in-plan.md'
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Problem:** Story 9.1's reply bar attaches the day only to text notes: a picture sent while the bar shows goes out as an ordinary note with no question box, and the bar stays.

**Approach:** In `notesSlice`, the picture path of `sendNote` takes the bar's draft the way the text path does (day id on the insert, `replyDay` on the optimistic note, draft cleared once the note shows), and `retryFailedMessage`'s picture path re-sends the failed note's `couple_day_id`. Story 9.1's box, copy, broadcast check and day reads then show it on both sides unchanged.

## Boundaries & Constraints

**Always:** Story Requirements 1–5 hold (story file in `context`). The draft is read once, before the first await of the picture path, and cleared only if the store still holds that same draft (as the text path does). Every await keeps its existing `ownsRequest()` re-check. A picture reply still needs a connection: the offline refusal stays first, before anything is shown, uploaded or cleared. Picture upload, compression, validation, limits, cleanup of unreferenced objects and the broadcast are unchanged. A picture note sent with no bar carries no `couple_day_id` and no `replyDay`.

**Never:** tapping the box (story 9.3); any change to `send-push`, the upload Edge Function, the migration or the database types; queuing picture notes offline; a new copy field, store or `DB_VERSION` bump; UI changes in `MessageInput`/`LoveNoteMessage`/`MessageList` (they already render the bar, the box above a picture bubble, and both heights).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Picture reply online | Bar showing, picture + text | Insert carries `couple_day_id`; optimistic note shows the box at once; bar cleared; confirmed note keeps the box; partner gets it live with the box | No error expected |
| Picture-only reply | Bar showing, picture, no text | As above with `content ''` | No error expected |
| Picture with no bar | No draft | Insert has no `couple_day_id`, note has no `replyDay` (as today) | — |
| Offline | Offline, bar showing | Refused with `IMAGE_NOTE_NEEDS_CONNECTION`, nothing sent or shown | Bar and composer picture stay |
| Upload or insert drops | Network failure | Note failed with Retry, keeps `couple_day_id` and `replyDay` | Retry that succeeds inserts with the day; box on both sides |
| Definite refusal | `isServerRejection` (e.g. 42501, 23514) | Note leaves the thread, composer keeps text and picture, the draft is put back if no other draft was started | Banner shows `NOTE_REFUSED_MESSAGE` |
| Session ends mid-send | Sign-out during upload | No insert, no draft restored into the new session | Existing orphan cleanup |

</intent-contract>

## Code Map

- `src/stores/slices/notesSlice.ts:1400-1700` -- `sendNote`. Text path's draft handling at 1451-1490 is the pattern to copy (`get().noteReplyDraft`, `replyDayFromDraft`, conditional spread, `state.noteReplyDraft === draft` clear). Picture path: `optimisticNote` at 1527, its `set` at 1540, `insertNoteOnce` payload at 1598, definite-refusal branch at 1614-1627 (restore the draft there), success uses `confirmOptimisticNote` (390), which already carries `replyDay` when `couple_day_id` matches.
- `src/stores/slices/notesSlice.ts:1703-1915` -- `retryFailedMessage`; the non-queued (picture) insert at 1829 needs `...(failedNote.couple_day_id ? { couple_day_id: failedNote.couple_day_id } : null)`. The failure `set`s spread the note, so `couple_day_id`/`replyDay` survive a failure already.
- `src/stores/slices/notesSlice.ts:74-84` (module doc) and the comment at 1451-1452 ("A picture note never takes it") -- update to say picture notes take the day too.
- `insertNoteOnce` (510) already accepts `couple_day_id?: string`; `broadcastSchemas.ts` already keeps `couple_day_id`; the partner's `addNote` already resolves the day (story 9.1).
- `tests/unit/stores/notesSlice.reply.test.ts:188-200` -- "a picture note sends no day and leaves the bar showing" asserts the old behaviour this story reverses; rewrite it to the new behaviour and add the matrix cases beside it, reusing the file's mocks (`uploadCompressedBlob`, `imageCompressionService`, `server`, `DRAFT`, `createTestStore`).
- `tests/e2e/notes/love-notes-picture-only.spec.ts:60-125` -- spec-local `fakeUpload(page, supabaseAdmin, path)`, `rowsAt`, `deleteNoteAndObject`, `BUCKET`; move `fakeUpload` and `deleteNoteAndObject` (with `BUCKET`) into `tests/support/helpers/love-notes.ts` and import them in both specs. `attachPicture`, `UPLOAD_FUNCTION`, `PNG_FILE` already live there.
- `tests/e2e/notes/love-notes-reply.spec.ts` -- story 9.1's two-partner spec: `pick`, `startReply` (209), `compose` (216), `expectBox` (224), `openNotesJoined` (236), partner context set-up, `seedPairDays`/`clearPairDays`, `dismissStreakUp`, `goOffline`. New picture tests go in a new describe here, reusing its helpers.
- `tests/e2e/offline/needs-a-connection.spec.ts:401-530` -- existing offline picture refusal check and its message text to reuse.

## Tasks & Acceptance

**Execution:**
- [x] `src/stores/slices/notesSlice.ts` -- picture path of `sendNote`: read the draft before the first await, add `couple_day_id`/`replyDay` to the optimistic note, clear the draft in the same `set` that adds it, send `couple_day_id` in `insertNoteOnce`, put the draft back on a definite refusal when `ownsRequest()` and `noteReplyDraft` is null; `retryFailedMessage` picture insert sends the failed note's `couple_day_id`; update the two comments -- R4, Requirements 1–3, 5.
- [x] `tests/unit/stores/notesSlice.reply.test.ts` -- rewrite the picture test (day on the row, box on the optimistic and confirmed note, bar cleared); add: picture-only reply; picture with no draft has no day; offline picture reply refused with the draft kept and nothing inserted; failed upload keeps day and box, and a successful Retry inserts with the day and keeps the box; definite refusal puts the draft back; a draft replaced during the upload is not cleared -- I/O matrix.
- [x] `tests/support/helpers/love-notes.ts`, `tests/e2e/notes/love-notes-picture-only.spec.ts` -- move `fakeUpload` and `deleteNoteAndObject` (and the bucket name) to the helper unchanged; the picture-only spec imports them -- shared helper for both specs.
- [x] `tests/e2e/notes/love-notes-reply.spec.ts` -- new describe "a picture reply": (a) [P0] picture + text reply shows the box on the sender's note, arrives live in the partner's thread with the box named from the partner's side, both after a reload still show picture and box, and the bar is gone and the next note has no box; (b) [P0] picture-only reply shows its box on both sides; (c) [P1] offline with the bar, sending a picture is refused with "Notes with a picture need a connection to send", no row is stored, and the bar still shows; (d) [P1] upload aborted → failed with Retry; with the fake installed, Retry shows picture and box in both threads. Upload answered by the shared `fakeUpload` with a per-test path; teardown deletes the note and object by path -- the ticket's Playwright verify.

**Acceptance Criteria:**
- Given both partners are online and the reply bar shows, when a picture reply (with or without text) is sent, then both partners see the picture note with the question box (picks named from each reader's side), live and after a reload, and the bar is gone.
- Given the person is offline with the bar showing, when they send a picture, then the standard picture-needs-a-connection message shows, nothing is stored, and the bar remains.
- Given a picture reply whose upload failed, when Retry succeeds, then the note shows its picture and box in both threads.
- Given no reply bar, when a picture note is sent, then it shows no box and uploads and shows as before (the picture-only spec stays green).

## Implementation Notes

- 2026-11-28: Built by the step-03 subagent; files as in the plan. `fakeUpload`, `deleteNoteAndObject` and a new `LOVE_NOTE_IMAGES_BUCKET` constant moved unchanged into `tests/support/helpers/love-notes.ts`.
- The unit test "a picture note sends no day and leaves the bar showing" (9.1) asserted the behaviour this story reverses; it is replaced by the "a picture reply" group, whose no-bar case keeps the old test's no-day check.
- A captioned picture's alt text is "Image from <name>: <caption>", a picture-only one "Photo shared by <name>"; the new E2E locators match both.
- With the store fix reverted, 6 of the 10 new unit tests fail; the offline and definite-refusal ones pass either way and are regression guards.

## Plan Change Log

## Review Triage Log

### 2026-11-28 — Review pass
- verdicts: 5 findings — high 0, medium 3, low 2, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` The unit test "a reply started during the upload survives a send that succeeds" swapped the draft after the optimistic `set` had already cleared it, so it passed with the `state.noteReplyDraft === draft` guard removed — fixed: the test holds the mocked `getPartnerId` on a deferred and starts `OTHER_DRAFT` while it waits; it fails with the guard removed.
  - `[medium]` `[patch]` In the picture-with-text E2E test, the partner's "next note has no box" check passed vacuously if the next note never arrived — fixed: the test first asserts the next note is visible on the partner, before and after the reload.
  - `[medium]` `[patch]` The picture-only E2E test reloaded only the sender, leaving AC 1's "after a reload" unproven for the partner's box on a no-text reply (a different path: the partner's own day read) — fixed: the partner reloads and shows one picture reply with its box from their side.
  - `[low]` `[patch]` `rowsAtPath` in the reply spec duplicated `rowsAt` in the picture-only spec, against AGENTS.md's shared-helper rule — fixed: one `notesAtPath` in `tests/support/helpers/love-notes.ts`, imported by both specs; both local copies deleted.
  - `[low]` `[patch]` The rewritten module-doc line in `notesSlice.ts` broke the block's wrap and the next sentence still said "The text note", and the unit file's header named only text replies — fixed: rewrapped by hand, "The note sent with it", header covers stories 1 and 2.

## Design Notes

- Clear the draft when the optimistic note appears, not after the insert, matching the text path and Requirement 3 ("once sent"), so a second note typed during the upload is not also a reply. A definite refusal hands the note back to the composer (bug 3), so the reply goes back with it; a dropped connection leaves a failed note that already carries its day, so nothing is restored then.
- Golden shape for the picture path, mirroring the text path:
  ```ts
  const draft = get().noteReplyDraft;
  const replyDay = draft ? replyDayFromDraft(draft) : null;
  const reply = draft && replyDay ? { couple_day_id: draft.dayId, replyDay } : null;
  // optimisticNote: { ...existing, ...reply }
  // set: ...(reply && state.noteReplyDraft === draft && { noteReplyDraft: null })
  // insertNoteOnce: ...(reply && { couple_day_id: reply.couple_day_id })
  ```
- `fakeUpload` moves to the shared helper rather than being copied, per AGENTS.md's shared-helper rule; its body is moved unchanged.

## Verification

**Commands:**
- `npm run typecheck && npm run lint && npm run test:unit` -- expected: green.
- `npx playwright test tests/e2e/notes/love-notes-reply.spec.ts tests/e2e/notes/love-notes-picture-only.spec.ts tests/e2e/offline/needs-a-connection.spec.ts` -- expected: green, one Playwright run at a time, with the shared local `supabase start` stack.

## Auto Run Result

Status: built

**Summary:** A picture sent while the reply bar shows now carries the day's question. The picture path of `sendNote` reads the bar's draft once, before its first await, puts `couple_day_id` and `replyDay` on the optimistic note, clears the bar in the same update (unless another reply was started meanwhile) and sends `couple_day_id` on the insert; a definite database refusal hands the note back to the composer and puts the reply back with it. `retryFailedMessage` re-sends a failed picture reply's day, so Retry keeps the box. Story 9.1's box, saved copy, broadcast check and day reads then show it on both sides unchanged. Offline, a picture reply is refused before anything changes, so the bar stays.

**Files changed:**
- `src/stores/slices/notesSlice.ts` — picture path takes the reply draft; Retry sends the day; module doc.
- `tests/unit/stores/notesSlice.reply.test.ts` — "a picture reply" group (10 tests) replaces 9.1's "a picture note sends no day and leaves the bar showing", whose no-bar check survives as its own case.
- `tests/support/helpers/love-notes.ts` — shared `fakeUpload`, `deleteNoteAndObject`, `notesAtPath`, `LOVE_NOTE_IMAGES_BUCKET`.
- `tests/e2e/notes/love-notes-picture-only.spec.ts` — imports the shared helpers.
- `tests/e2e/notes/love-notes-reply.spec.ts` — "a picture reply" describe: captioned and picture-only replies live and after a reload on both sides, bar closed and next note boxless, offline refusal with the bar kept, failed upload then Retry.

**Review findings:** 5 from the quick lens; 5 patched (medium 3, low 2), 0 deferred, 0 rejected.

**Follow-up review recommendation:** false — the three medium patches were test-only (one unit test retargeted at the guard it was meant to prove, two E2E checks made non-vacuous) and were each verified by the rerun; the guarded test was run with its guard removed and failed. No unverified risk can be named.

**Verification:** `npm run typecheck` — exit 0; `npm run lint` — exit 0; `npm run test:unit` — 287 files, 5657 tests passed; `npx playwright test tests/e2e/notes/love-notes-reply.spec.ts tests/e2e/notes/love-notes-picture-only.spec.ts tests/e2e/offline/needs-a-connection.spec.ts` — 21 passed, before and after the review patches. With the store fix reverted, 6 of the 10 new unit tests failed.

**Residual risks:** none new. Story 9.1's filed row-height item (a one-line box's extra space) applies to picture replies too and is already in the ledger through 9.1's `deferred`.
