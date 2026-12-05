---
title: 'Your partner sees the edit in their thread'
type: feature
ticket: '2'
created: '2026-12-04'
status: done
baseline_revision: 'f05015d8e06aeabdf15a08f30bfc9db88d8d35e7'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - _bmad-output/initiative-my-love/tickets/epic-edit-a-sent-love-note/tickets/story-your-partner-sees-the-edit-in-their-thread.md
  - _bmad-output/initiative-my-love/tickets/epic-edit-a-sent-love-note/epic-edit-a-sent-love-note.md
  - _bmad-output/initiative-my-love/tickets/epic-edit-a-sent-love-note/tickets/story-you-edit-the-words-of-a-note-you-sent-inside-its-bubble-plan.md
warnings: [oversized]
closes_deferred: [DW-723]
deferred:
  - summary: >-
      A note above the partner's view that grows with an edit while it straddles the top of the thread pushes the note the partner was reading down by the whole growth.
    evidence: |-
      love-notes-partner-edit-place.spec.ts, case "mounted": the edited note half above the view, the partner stopped scrolling for 12 frames, the sender's edit makes it about 147px taller; the first note wholly in view moved down 147px (TOLERANCE 2px). Virtuoso 4.18.24 corrects a size change above the reader only through its "upward scrolling compensation", which runs only while scrollDirection is "up" (node_modules/react-virtuoso/dist/index.mjs, the `w === de` filter in the upward-scroll system; the direction falls back to "none" 50ms after the last scroll), and no prop turns it on for a reader who has stopped; the list sets overflow-anchor: none, so the browser's own anchoring is off too. The plan allows only a Virtuoso prop as a fix (epic 14 R4, no height or scroll code in MessageList), so the case is kept as test.fail and turns red the day the list keeps the reader still. The case where the edited note is wholly above the view (no row drawn) holds and is tested.
    location: >-
      src/components/love-notes/MessageList.tsx (Virtuoso config); tests/e2e/notes/love-notes-partner-edit-place.spec.ts (case "mounted")
    severity: low
  - summary: >-
      A partner edit that lands while an older page of the thread is being fetched leaves that page's note showing the old words until the next thread read.
    evidence: |-
      Held edits (editsOut) are handed only to fetchNotes reads. When a fetchOlderNotes read answered before the edit carries the edited note, the page lands with the old words and no "Edited"; applyPartnerEdit already returned false (note not shown), so the next fetchNotes corrects it. Rare: an edit names a note stored under 15 minutes ago, which sits on an older page only after more than a page of notes in those 15 minutes, and the older read must be in flight at that moment. Found by review (quick lens), read from the code, not run.
    location: >-
      src/stores/slices/notesSlice.ts (fetchOlderNotes; applyPartnerEdit, editsOut)
    severity: low
---

<intent-contract>

## Intent

**Traces:** E18-REQ-15, E18-REQ-16, E18-REQ-17, E18-REQ-18, E18-REQ-19, E18-REQ-20; INV-2, INV-4

**Problem:** Story 18.1 changes a note on the server and on the sender's device only. The partner's open thread listens for `new_message` alone, and `addNote` ignores a note id it already shows, so the partner sees the old words until a reload; a thread read sent before an edit and answered after it also puts the old words back (DW-723).

**Approach:** After `edit_love_note` accepts, the sender's `editNote` broadcasts a second event, `note_edited`, on the partner's existing `love-notes:<id>` topic through `sendEphemeralBroadcast`, carrying `{ id, content, edited_at }` only. The partner's `useRealtimeMessages` binds that event on the channel it already opens, parses it, and calls a new store action that patches the words and edited time of a loaded partner note and rewrites the copy. `fetchNotes` never moves a shown note's `edited_at` back, which closes DW-723 and keeps a live edit against a stale read.

## Boundaries & Constraints

**Always:**
- INV-2 Words only: the partner's device changes only `content` and `edited_at` on the note; id, sender, receiver, picture, `created_at`, `written_at`, `couple_day_id`, the reply box and the note's place stay. Fields on the wire other than `id`, `content`, `edited_at` are stripped by the schema and never read.
- INV-4 No alert: applying an edit plays no haptic, calls no `onNewMessage`, adds no bell line, changes no unread mark and sends no `notifications_changed`; the sender's `editNote` sends no push and no `announceNotificationsChanged`.
- An edit is applied only to a confirmed note in the store whose stored `from_user_id` is the partner snapshot the channel holds and whose `to_user_id` is the signed-in user (checked against the stored note, not the wire), and only when its `edited_at` is later than the note's current one (or the note has none).
- A live edit for a note not loaded, a note of the signed-in user, or a malformed body is ignored with a `logger.debug` line only: no `console.error`/`console.warn`, no throw out of the Realtime callback.
- Session re-check: the copy write after applying an edit is guarded by `userId` + `authSessionVersion` as every other copy write (`saveNotesCopy(userId, version)`).
- The broadcast is best effort and never fails a save: `editNote` resolves once the note is patched; a refused or failed send is a `logger.debug`/`console.warn` like `sendNote`'s, and the save is not held for it.

**Never:**
- No new `supabase.channel()` call, no new topic, no `realtime.send` in SQL, no migration, no change to `edit_love_note`, policies or triggers.
- No change to how a new note arrives live (`new_message`, `addNote`, haptic), the read marker, the bell, or the composer's draft.
- No height or scroll code in `MessageList` (epic 14 R4): the reader's place under a taller note is Virtuoso's own; only a Virtuoso prop may change if the measuring test shows it must.
- No live delivery to the sender's second device (epic Boundaries); no change to a delivered notification.
- Not here: the field's widening animation, keyboard and iPhone press and hold (story 18.3); Back after a width change (story 18.6); DW-724, DW-725, DW-726.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E18-REQ-15 | Partner's thread open, sender saves an edit | `note_edited` `{id, content, edited_at}` for a shown partner note | new words and "· Edited" in the caption, same sent time, same index, no reload, no thread read | none |
| E18-REQ-16 | Partner's app closed during the edit, opens Love Notes | saved copy has old words; server row edited | old words from the copy, then new words and "Edited" once `love_notes_visible` answers | none |
| E18-REQ-17 | Partner reloads offline after seeing the edit live | copy written by the live apply | edited words and "Edited" on every frame from start-up's end | none |
| E18-REQ-18 | Partner removed the note; sender edits it | note absent from the partner's store and view | edit ignored; note stays out live and after reload | debug log only |
| E18-REQ-19 | Partner scrolled up; an edit makes a note above the view taller | edited note above the first visible row | the row the reader was on keeps its top within 2 px | none |
| E18-REQ-20 | Edit for a note on a page not loaded | id not in store | nothing changes, no error logged; the note shows edited when its older page loads | debug log only |
| E18-REQ-20 | Malformed edit | missing id, non-uuid id, content `''`/whitespace/1,001 chars, bad `edited_at`, non-object | ignored, no note changes | debug log only |
| INV-2 | Edit carrying another sender, `image_url`, `created_at`, `couple_day_id` | wire extras | only `content` and `edited_at` change | stripped |
| INV-2 | Edit for the signed-in user's own note, or a note from someone other than the partner snapshot | stored note's sender ≠ partner | ignored | debug log only |
| INV-2 | Older edit arrives after a newer one | incoming `edited_at` ≤ current | ignored | none |
| INV-4 | Accepted edit, partner's session open | — | partner's bell lines and unread marks equal before and after; no haptic | none |
| DW-723 | Thread read sent before an edit, answered after it | row with old words, older or null `edited_at` | the shown note keeps its newer words and `edited_at`, in state and in the copy | none |
| E18-REQ-20 | Partner edit arrives while the thread's first read is out and the note is not yet shown | read answers with the pre-edit row | the note shows the edited words and "Edited" when the read lands | none |

</intent-contract>

## Code Map

- `src/stores/slices/notesSlice.ts` -- `editNote` 2718-2770 (add the broadcast after the patch, to `love-notes:${target.to_user_id}`, only while `get().userId === userId`, not awaited by the caller's outcome); `sendNote`'s broadcast 2285-2303 (pattern: `sendEphemeralBroadcast` in try/catch, `console.warn` non-fatal; do NOT copy its `announceNotificationsChanged`); `addNote` 1905-1932 (pattern for a copy write after a realtime change; leave it unchanged); `fetchNotes` page mapping 1580-1605 (`notesInChatOrder` from `rows`: add the never-move-`edited_at`-back merge against `current` by id); `ownsSession` ~756; `saveNotesCopy` ~765; `isConfirmedNote` ~482; slice interface ~244-259 (declare the new action).
- `src/api/validation/broadcastSchemas.ts` -- `LoveNoteBroadcastSchema` 156-178 and `parseLoveNoteBroadcast` 210-242: add `LOVE_NOTE_EDITED_EVENT = 'note_edited'`, `LoveNoteEditBroadcastSchema` (`id` UUID, `content` 1–1,000 chars and not only whitespace, `edited_at` `TimestampSchema`) and `parseLoveNoteEditBroadcast(raw, identity)` returning `{ id, content, edited_at } | null` (null when either identity id is missing, debug log on every refusal).
- `src/hooks/useRealtimeMessages.ts` -- the channel 654-660: chain a second `.on('broadcast', { event: LOVE_NOTE_EDITED_EVENT }, …)` on the same channel, guarded by `subscriptionActive`; a `handleNoteEdited` callback beside `handleNewMessage` 214-243 that unwraps the body, parses with `partnerIdRef.current`, and calls the store action; no `playHaptic`, no `onNewMessage`. The hook's header comment lists the events it handles: add the edit. Also used by `src/hooks/useLoveNotes.ts:175` (thread mounted only).
- `src/components/love-notes/LoveNoteMessage.tsx:491` -- caption already appends ` · Edited` for any note with `edited_at` (partner notes included); no change expected.
- `src/components/love-notes/MessageList.tsx:614-647` -- Virtuoso config (`skipAnimationFrameInResizeObserver`, `computeItemKey`, `followOutput`); read-only unless the REQ-19 test fails, then only a Virtuoso prop.
- `src/hooks/useLoveNotesReadMarker.ts` -- marks on the newest partner note's id; an edit keeps the id, so no mark. Read-only.
- Unit tests to extend or copy: `tests/unit/api/broadcastSchemas.test.ts`; `src/hooks/__tests__/useRealtimeMessages.messages.test.ts` (how the channel mock dispatches a broadcast payload); `tests/unit/stores/notesSlice.edit.test.ts` (mocks for the RPC; add the `ephemeralBroadcast` mock); `tests/unit/stores/notesSlice.staleRead.test.ts` (read-in-flight pattern for DW-723); `notesSliceCopyFixture.ts`.
- E2E helpers: `tests/e2e/notes/love-notes-realtime.spec.ts:145-200` (second context from `getStorageStatePath`, thread reads counted from before `goto`, `NOTES_SUBSCRIBED_LOG` console wait registered before `goto`); `tests/support/helpers/love-notes-edit.ts` (`seedOwnNoteAt`, `pressAndHold`, `openEdit`, `editField`, `saveEdit`, `noteInStore`, `bubbleOf`, `LOVE_NOTE_EDIT`); `tests/support/helpers/events.ts` (`resolveOwnPair`, `clockAnchor`); `tests/support/helpers/love-notes-thread.ts` (`seedThread`, `threadScroller`, `layout`, `expectNear`, `TOLERANCE`); `tests/support/helpers/first-frames.ts`, `love-notes-first-frame.ts`, `offline.ts`; `tests/e2e/notes/love-notes-edit-first-frame.spec.ts` (edit then offline reload, every frame checked); `tests/e2e/notes/love-notes-edit-layout.spec.ts` (caption one-line measure and screenshots); `tests/e2e/notes/notification-bell.spec.ts` (reading bell lines); `tests/support/helpers/reads.ts` (`LOVE_NOTES_READ`, `LOVE_NOTE_EDIT`).

## Tasks & Acceptance

**Execution:**
- [x] `src/api/validation/broadcastSchemas.ts` -- add `LOVE_NOTE_EDITED_EVENT`, `LoveNoteEditBroadcastSchema`, `parseLoveNoteEditBroadcast` as in the Code Map, and a doc line in the module header -- one door for the edit body, extras stripped (INV-2).
- [x] `src/stores/slices/notesSlice.ts` -- new action `applyPartnerEdit(edit: { id; content; edited_at }, partnerId: string): boolean`: capture `{ userId, authSessionVersion }`; find a confirmed note by id with stored `from_user_id === partnerId` and `to_user_id === userId`; skip unless incoming `edited_at` is later (`Date.parse`) than the note's or the note has none; patch `content` and `edited_at` only; `void saveNotesCopy(userId, authSessionVersion)`; return whether it applied. When the note is not shown, hand the edit to every `fetchNotes` read that is out (Design Notes) and change nothing else. `editNote`: after the patch, broadcast `LOVE_NOTE_EDITED_EVENT` with `{ edit: { id, content, edited_at } }` to `love-notes:${target.to_user_id}` while the same account holds the session, not awaited and failures logged non-fatally; no `announceNotificationsChanged`. `fetchNotes`: when mapping `rows`, a row whose id matches a note in `current` that carries a later `edited_at` than the row's (row null or older) takes the current note's `content` and `edited_at` -- DW-723 and the live edit vs a stale read.
- [x] `src/hooks/useRealtimeMessages.ts` -- bind `LOVE_NOTE_EDITED_EVENT` on the existing channel; `handleNoteEdited` parses with `{ currentUserId, partnerId: partnerIdRef.current }`, calls `applyPartnerEdit(edit, partnerId)`, debug-logs an ignored edit; no haptic, no callback -- REQ-15, REQ-20, INV-4.
- [x] Unit tests -- `tests/unit/api/broadcastSchemas.test.ts` (valid; each malformed case of the matrix; extras stripped; missing identity → null); `tests/unit/stores/notesSlice.partnerEdit.test.ts` (new: applies words + `edited_at` only, keeps every other field and the index; not loaded → no change, no `console.error`; own note / other sender → no change; older `edited_at` → no change; copy written with `edited_at`; stale session → no copy write; DW-723: a read in flight answered with the old row after an accepted `editNote` and after an applied partner edit keeps the new words in state and copy; a partner edit for an unshown note while a read is out is applied to that read's pre-edit row, and not to a row from another sender); `tests/unit/stores/notesSlice.edit.test.ts` (broadcast sent once with the three fields to the note's receiver after success, none on offline/too-late/failure, a rejected broadcast still resolves `editNote`); `src/hooks/__tests__/useRealtimeMessages.edits.test.ts` (new, same mock harness as `.messages`: an edit body reaches `applyPartnerEdit` with the snapshot partner; malformed body never does; no `playHaptic`, no `onNewMessage`, no `addNote`).
- [x] `tests/support/helpers/love-notes-partner.ts` (new) -- move the second-context opening of `love-notes-realtime.spec.ts` (context from storage state, page, `NOTES_SUBSCRIBED_LOG` wait registered before `goto`, thread-read counters attached before `goto`) into a shared helper and have that spec import it (AGENTS.md: a helper a sibling spec defines locally moves to `tests/support/helpers/`), keeping every check that spec makes.
- [x] `tests/e2e/notes/love-notes-partner-edit.spec.ts` (new, two sessions, every wait and check naming the page that acts) -- REQ-15 live (sender edits through the UI; `partnerPage` shows new words and "· Edited" after the same sent time, same index among the bubbles, and starts no thread read after the save); REQ-15 caption at 390x844 on `partnerPage` (one line, inside the screen; screenshot light and dark); INV-4 (partner's bell lines and unread state read from the store and `notifications` rows equal before and after, read after the edit shows); REQ-18 (partner removes the note first; after the sender's accepted edit it is absent on `partnerPage` live and after a reload); REQ-20 later load (the note sits on an older page than `partnerPage` loaded; after the sender's accepted edit `partnerPage` store holds no such note and logs no error; scrolling `partnerPage` to the top loads it with new words and "Edited").
- [x] `tests/e2e/notes/love-notes-partner-edit-place.spec.ts` (new) -- REQ-19: `partnerPage` scrolled so a known row is first in view and the edited note is above it (mounted or not); the sender's edit makes it taller (a long new text); after `partnerPage` shows the new words in its store, that row's top is within `TOLERANCE` of before. Fails if the row moves; if it fails on the current code, fix only through a Virtuoso prop and record why.
- [x] `tests/e2e/notes/love-notes-partner-edit-first-frame.spec.ts` (new) -- REQ-16: partner context closed during the edit (edit done by the sender, or by the RPC as the sender), then `partnerPage` opens Love Notes: old words from the copy are allowed until the read answers, then new words and "Edited". REQ-17: after the live edit shows, `partnerPage` reloads offline; every frame from start-up's end shows the edited words and "Edited" (`first-frames.ts`).
- [x] Revert check -- revert each covered change once (schema refine, identity check, `edited_at` ordering, event binding, broadcast, merge, copy write) and record which test goes red under Implementation Notes.
- [x] Screenshots -- open each with Read, compare with the epic Notes ("Casey · 9:14 PM · Edited", partner caption on the left), list them under Implementation Notes.

**Acceptance Criteria:**
- E18-REQ-15: WHEN the server accepts an edit while the partner's thread is open, the partner's thread shall show the new words and "Edited" without a reload, after the same sent time and at the same index.
- E18-REQ-15: WHILE the partner's caption shows "Edited" at 390x844, the caption shall stay on one line inside the screen.
- E18-REQ-16: WHEN the partner opens Love Notes after a missed edit, the thread shall show the new words and "Edited" once the thread read answers.
- E18-REQ-17: WHEN the partner reloads offline after the device showed an edit, every frame from start-up's end shall show the edited words and "Edited".
- E18-REQ-18: WHERE the partner removed the note, the partner's thread shall not show it after an edit, live or after a reload.
- E18-REQ-19: WHEN an edit makes a note above the reader's view taller, the row the reader was on shall stay within 2 px of where it was.
- E18-REQ-20: IF a live edit names a note not loaded, THEN no note shall change and no error shall be logged, and the note shall show edited when its page loads.
- INV-4: WHEN the partner's device applies an edit, the partner's bell lines and unread marks shall be unchanged and no haptic shall play.
- Each new test shall fail with the code it covers reverted (recorded under Implementation Notes).

## Implementation Notes

Built 2026-12-04 on `f05015d8`.

Wire: `broadcastSchemas.ts` adds `LOVE_NOTE_EDITED_EVENT = 'note_edited'`, `LoveNoteEditBroadcastSchema` (uuid id; words 1 to 1,000 characters and not only whitespace, as `edit_love_note` refuses; `edited_at` a `TimestampSchema` that also parses as a time) and `parseLoveNoteEditBroadcast` (null without both identity ids; a debug line on every refusal; every other key stripped).

Store: `notesSlice.ts` adds `NoteEdit` and `applyPartnerEdit(edit, partnerId)` as the task says (stored sender and receiver checked, later `edited_at` only, words and `edited_at` only, `void saveNotesCopy(userId, version)`), and `editsOut` (one map per `fetchNotes` read out) for an edit of a note not shown. `fetchNotes` maps each row through `withNewestWords`: a row older than the shown note's `edited_at`, or than an edit held for that read from the partner (row sent by that partner to this account), takes the newer words (DW-723). `editNote` broadcasts `{ edit: { id, content, edited_at } }` to `love-notes:<to_user_id>` through `broadcastEdit` (never rejects, `console.warn` on failure), not awaited, after the session re-check, beside the copy save; no `announceNotificationsChanged`. The module header documents both.

Hook: `useRealtimeMessages.ts` chains `.on('broadcast', { event: LOVE_NOTE_EDITED_EVENT })` on the same channel, guarded by `subscriptionActive`; `handleNoteEdited` reads the partner snapshot once, parses, calls `applyPartnerEdit`, debug-logs an ignored edit; no haptic, no `onNewMessage`. The header lists the two events. `useRealtimeMessages.retry.test.ts` "delivers a note that arrives immediately after the first SUBSCRIBED" captured whichever handler was bound last; it now takes the `new_message` one (the check itself is unchanged).

Tests: `broadcastSchemas.test.ts` (+19), `notesSlice.edit.test.ts` (+8), new `notesSlice.partnerEdit.test.ts` (19), new `useRealtimeMessages.edits.test.ts` (15). `holdRead` moved from `notesSlice.staleRead.test.ts` into `notesSliceCopyFixture.ts`, imported by it and the new partner-edit test. New `tests/support/helpers/love-notes-partner.ts` (`openPartnerContext`, `countThreadReads`, `openNotesUntilSubscribed`, `openPartnerNotes`); `love-notes-realtime.spec.ts` now opens its partner through it, with the same checks (storage state, closed at teardown, reads counted before the goto, SUBSCRIBED wait registered before the goto, first read 200, reads settled before the send, none started after). `expectEditedOnEveryFrame` and `expectEditShown` moved from `love-notes-edit-first-frame.spec.ts` into `love-notes-edit.ts`, imported by it and the new first-frame spec. New specs: `love-notes-partner-edit.spec.ts` (REQ-15 light and dark at 390x844, INV-4, REQ-18, REQ-20), `love-notes-partner-edit-place.spec.ts` (REQ-19, two cases), `love-notes-partner-edit-first-frame.spec.ts` (REQ-16, REQ-17).

Verification (all run 2026-12-04):
- `npm run typecheck`, `npm run lint`: pass. `npm run test:unit`: 366 files, 6,913 tests pass.
- The eight Playwright specs of the Verification list: 48 passed (2.3 min), the REQ-19 "mounted" case counted as its expected failure (Plan Change Log).

Each new test failing with its code reverted (checked once each, then restored):
- Schema: the whitespace refine removed (spaces-only and newline/tab cases in `broadcastSchemas.test.ts`, spaces-only in `useRealtimeMessages.edits.test.ts`); the time-parse refine removed (impossible-date case); the identity check removed (both missing-identity cases).
- Identity check in `applyPartnerEdit` removed (own note, other sender, other snapshot, other account); the receiver half alone removed (other account).
- `edited_at` ordering removed (older and equal cases).
- Event binding renamed (all 15 of `useRealtimeMessages.edits.test.ts`; e2e REQ-15, INV-4, REQ-17); the snapshot partner swapped for the user (two hook tests).
- Broadcast removed (four `notesSlice.edit.test.ts` cases; e2e REQ-15); the broadcast awaited (the not-held case); an `announceNotificationsChanged` added (the once-only cases; e2e INV-4); a haptic or `onNewMessage` added to the edit handler (hook test; the haptic also e2e INV-4).
- `fetchNotes` merge removed (the four DW-723 cases); made to keep the shown words always (e2e REQ-16).
- Copy write removed (copy case; e2e REQ-17).
- Held edits: not stored (pre-edit row case), sender check removed (other-sender case), ordering removed (later-row case).
- An unshown edit added to the thread as a note (e2e REQ-18 and REQ-20).
- The edit moving the note to the end of the thread (e2e REQ-15's order check and REQ-19 "not mounted").
- The partner's caption forced onto several lines (e2e REQ-15 dark, the one-line measure).

After review (2026-12-04):
- Merge: each `fetchNotes` read now also keeps `editedWhileOut`, the ids of shown notes edited while it was out (`noteEdited`, called by `editNote`'s patch and by `applyPartnerEdit`'s patch of a shown note). `withNewestWords` keeps the shown words only for those ids, so a read sent after an edit has the last word and a wrong live edit (one the server never accepted) goes at the next read; the held `editsOut` path is unchanged. New test "a read sent after the partner's edit has the last word": red with the old merge (shown words kept for every id); the four DW-723 cases stay green and go red with `noteEdited` removed from `editNote` (the two accepted-edit cases) or from `applyPartnerEdit` (the two partner-edit cases).
- `broadcastEdit` logs only a failure (the success debug line is gone). Every unit file that runs the real `editNote` (`notesSlice.edit.test.ts`, `notesSlice.partnerEdit.test.ts`) mocks `ephemeralBroadcast`; the refused-send case waits for its warn.
- New test "writes no copy when the session ends between the edit applying and its copy write": a store listener ends the session on the apply's own state change, before its copy write; red with `saveNotesCopy`'s session check removed. The other-account case is renamed for what it checks (the stored receiver refuses it before any copy write).
- `senderEdits` (with `broadcastTo` for the 202 wait), `editBroadcast` and `exactNoteText` moved into `love-notes-partner.ts`, imported by `love-notes-partner-edit.spec.ts` and `love-notes-partner-edit-first-frame.spec.ts`. REQ-15's order premise asserts the exact sequence of the three notes. New and changed code lines wrapped at 100 columns (test titles and the one-line `playwright-utils deviation` comments stay one line, as in the other specs).
- Rerun: the four partner specs and `love-notes-realtime.spec.ts`, 10 passed (the REQ-19 "mounted" case as its expected failure); the notes-slice, schema and retry unit files, 515 passed.

Screenshots (390x844, written by `love-notes-partner-edit.spec.ts` under each REQ-15 test's `test-results/` folder), each opened with Read:
- `partner-edited-caption-light.png`, `partner-edited-caption-dark.png`: the partner's thread, the sender's edited note on the left, its caption "Test Worker N · 11:03 PM · Edited" on one line above the bubble with the trash after it, the notes before and after in their places, composer and dock below. Compared with the epic Notes ("Casey · 9:14 PM · Edited", partner's caption on the left): they match.

## Plan Change Log

- 2026-12-04 E18-REQ-19: the "mounted" case (the edited note straddling the top of the partner's thread) fails on the current code: the note the partner was on moves down by the whole growth (147px measured). Virtuoso corrects a size change above the reader only while the list scrolls up, and no Virtuoso prop changes that; the plan allows no other fix (no height or scroll code in `MessageList`). Kept in `love-notes-partner-edit-place.spec.ts` as `test.fail` with the reason in its header, and filed in this plan's `deferred` list. The "not mounted" case (the note wholly above the view) holds and is tested.
- 2026-12-04 E18-REQ-16: "partner context closed" is built as the partner's page closed with its context kept, so the device's saved copy (IndexedDB, which a new context from the storage state does not carry) holds the old words, as on a phone whose app was closed. The reopened page's thread reads are held, so the copy's old words are seen before the read answers and the new words after it.
- 2026-12-04 (review) The merge rule in Design Notes is narrowed: the shown words win only over a read that was out when the edit was applied (`editedWhileOut`), not over every older row, so the next read corrects a wrong live edit, as the ticket's risk note relies on.
- 2026-12-04 INV-4 also counts the partner's vibrations (`navigator.vibrate` replaced by a counter before the goto), the love-notes and bell read marks sent after the edit, and the sender's `notifications_changed` pokes.

## Review Triage Log

### 2026-12-04 — Review pass
- verdicts: 8 findings — high 0, medium 1, low 7, false 0, maybe-false 0
- findings:
  - `[low]` `[defer]` E18-REQ-19 shipped with the straddling case as `test.fail`: an edited note half above the view pushes the reader's note down by its growth — real (Virtuoso 4.18.24 compensates only while scrolling up, `w === de` filter, read in `node_modules/react-virtuoso/dist/index.mjs`); rare (the reader must be scrolled off the bottom with a note stored under 15 minutes ago straddling the top); a fix needs place-keeping code of our own, which the epic's Boundaries forbid (epic 14 R4). The fully-above case holds and is tested. Already in this plan's `deferred` list from the build; not added twice.
  - `[medium]` `[patch]` A forged `note_edited` (the partner's own old note, `edited_at` now) stuck in state and copy for good, because the merge kept any shown words with a later `edited_at` over every server row; the ticket's risk note relies on the next read correcting it — fixed: each `fetchNotes` read keeps the ids edited while it was out (`editedWhileOut`, fed by `editNote` and `applyPartnerEdit`) and keeps shown words only for those; a read sent after the edit has the last word. New unit test red with the old merge; the four DW-723 cases stay green and go red without either feed.
  - `[low]` `[patch]` `broadcastEdit`, started fire-and-forget by `editNote`, logged on success, against AGENTS.md's rule that such work logs only failures — fixed: success debug line deleted; the failure warn stays and both unit files running the real `editNote` mock `ephemeralBroadcast`.
  - `[low]` `[patch]` `senderEdits` and the exact-text locator were defined in both new partner-edit specs, against AGENTS.md's shared-helper rule — fixed: `senderEdits` (with a `broadcastTo` option), `editBroadcast` and `exactNoteText` moved to `tests/support/helpers/love-notes-partner.ts`, imported by both.
  - `[low]` `[defer]` A partner edit landing while an older page is in flight leaves that page's note with the old words until the next thread read — real, rare (needs more than a page of notes inside 15 minutes and an older read out at that instant); the fix adds another hand-off path; deferred (plan `deferred` list).
  - `[low]` `[patch]` The "stale session → no copy write" unit case was refused by the receiver check before any copy write, so the copy write's session guard was untested — fixed: new case ends the session between the edit applying and its copy write, red with the guard removed; the old case renamed to what it checks.
  - `[low]` `[patch]` The premise "the three notes show in order" used `arrayContaining`, which ignores order — fixed: filters to the three and checks `toEqual([before, sent, newest])`.
  - `[low]` `[patch]` New lines over 100 columns (broadcastSchemas debug line, spec imports and checks, retry test `on` signature, helper type import) — fixed: wrapped by hand; test titles and one-line `playwright-utils deviation` comments left as the existing specs write them.
- own checks: no `eslint-disable` added. Rewritten tests keep what they checked: `love-notes-realtime.spec.ts` (partner context, token premise, SUBSCRIBED wait and its error, first read 200, reads settled before and none started after the send, all now in `love-notes-partner.ts`), `useRealtimeMessages.retry.test.ts` (takes the `new_message` handler; same assertion), `notesSlice.staleRead.test.ts` (`holdRead` moved to the fixture unchanged), `love-notes-edit-first-frame.spec.ts` (two frame checks moved to `love-notes-edit.ts`).

## Design Notes

- Same topic, new event, not the mood registry: the edit belongs to the thread and only matters while the thread is open (a closed thread catches up on its next read, REQ-16), and `love-notes:<id>` already carries the identity check for notes. Adding one `.on` to the channel `useRealtimeMessages` already opens creates no channel; the send side uses `sendEphemeralBroadcast` as AGENTS.md requires. `couple_broadcast_partner_can_send` restricts topic only, not event, so no policy change. The hook's re-join catch-up (`refreshLocalCopy(LOVE_NOTES_COPY_KIND)`) already re-reads edits missed while the channel was down.
- Trust: the wire names the note and the words; the stored note decides whether the partner may change it. `edited_at` from the wire is only an ordering key and a caption trigger; the next thread read replaces it with the server's.
- Merge rule in `fetchNotes` (example):
  ```ts
  const shown = currentById.get(row.id);
  const newerHere = shown?.edited_at &&
    (!row.edited_at || Date.parse(shown.edited_at) > Date.parse(row.edited_at));
  return newerHere ? { ...row, content: shown.content, edited_at: shown.edited_at } : row;
  ```
  Safe because every `edited_at` the device holds came from a server answer (the RPC's row, a read, or the partner's broadcast of the RPC's row), so a row older than it can only be a stale read.
- REQ-19 is expected to hold with Virtuoso as configured (DW-617's triage measured its upward scrolling compensation for a grown row); the test proves it and fails if it ever stops.
- A partner edit for a note the thread does not show while a `fetchNotes` read is out (the mount read, a re-join catch-up) is handed to that read, as `readsOut` hands it arrived notes: one map per read out, id → `{ content, edited_at, partnerId }`; when the read lands, a row with that id, `from_user_id === partnerId` and an older or null `edited_at` takes the held words. Without it a read sent before the edit and answered after it would show the old words until the next read. An edit for a note in no read and not shown is dropped (REQ-20); its page brings it edited.

## Verification

**Commands:**
- `npm run typecheck && npm run lint && npm run test:unit` -- expected: all pass.
- `npx playwright test tests/e2e/notes/love-notes-partner-edit.spec.ts tests/e2e/notes/love-notes-partner-edit-place.spec.ts tests/e2e/notes/love-notes-partner-edit-first-frame.spec.ts tests/e2e/notes/love-notes-realtime.spec.ts tests/e2e/notes/love-notes-edit.spec.ts tests/e2e/notes/love-notes-edit-first-frame.spec.ts tests/e2e/notes/love-notes-place-keeping.spec.ts tests/e2e/notes/love-notes-first-frame.spec.ts` -- expected: pass.

## Auto Run Result

Status: built

**Summary:** After `edit_love_note` accepts, the sender's `editNote` broadcasts `note_edited` (`{ edit: { id, content, edited_at } }`) on the partner's `love-notes:<id>` topic through `sendEphemeralBroadcast`, best effort, with no push or bell poke. The partner's `useRealtimeMessages` binds the event on its existing channel, parses it (`parseLoveNoteEditBroadcast`: uuid id, 1–1,000 non-blank words, a readable time, every other key stripped) and calls `applyPartnerEdit`, which changes only the words and `edited_at` of a confirmed note the partner sent to this account, only for a later edit, and rewrites the copy; no haptic, no new-message callback, no read mark. An edit of a note not shown is handed to any thread read out; otherwise dropped, and its page brings it edited. A thread read sent before an edit and answered after it no longer puts the old words back (DW-723), while a read sent after an edit always has the last word.

**Files changed:**
- `src/api/validation/broadcastSchemas.ts` — `LOVE_NOTE_EDITED_EVENT`, `LoveNoteEditBroadcastSchema`, `parseLoveNoteEditBroadcast`.
- `src/stores/slices/notesSlice.ts` — `applyPartnerEdit`, the edit broadcast in `editNote`, `editsOut` and `editedWhileOut` for reads in flight, the never-back merge in `fetchNotes`.
- `src/hooks/useRealtimeMessages.ts` — `note_edited` binding and `handleNoteEdited`.
- Unit: `notesSlice.partnerEdit.test.ts`, `useRealtimeMessages.edits.test.ts` (new); `broadcastSchemas.test.ts`, `notesSlice.edit.test.ts`, `notesSlice.staleRead.test.ts`, `notesSliceCopyFixture.ts`, `useRealtimeMessages.retry.test.ts`.
- E2E: `love-notes-partner-edit.spec.ts`, `love-notes-partner-edit-place.spec.ts`, `love-notes-partner-edit-first-frame.spec.ts` (new); `love-notes-realtime.spec.ts`, `love-notes-edit-first-frame.spec.ts`; helpers `love-notes-partner.ts` (new), `love-notes-edit.ts`.

**Review findings:** 8 (quick lens). Patched: 1 medium (forged edit sticking past the next read), 5 low (success log in fire-and-forget work, duplicated spec helpers, untested copy-write session guard, order premise, long lines). Deferred: 2 low (REQ-19 straddling case, already filed by the build; older-page read hand-off, added). Rejected: none.

**Follow-up review recommended:** false — this first pass patched no high and one medium.

**Verification (after patches):** `npm run typecheck` pass; `npm run lint` pass; `npm run test:unit` 366 files, 6,915 tests pass. The eight Playwright specs of `## Verification`: 48 passed (the REQ-19 straddling case counted as its expected failure, `test.fail`). Each new test checked red with its code reverted (Implementation Notes). Screenshots `partner-edited-caption-light.png` and `partner-edited-caption-dark.png` at 390x844 opened and compared with the epic's Notes.

**Residual risks:** E18-REQ-19 is met only where the edited note is wholly above the reader's view: when it straddles the top of the view and the reader is scrolled off the bottom, the reader's note moves down by the growth (deferred, low; a fix needs place-keeping code the epic forbids, so the PO may want to decide). A partner edit landing during an older-page fetch shows old words until the next thread read (deferred, low).

