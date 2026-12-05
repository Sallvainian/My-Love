---
title: 'You edit the words of a note you sent, inside its bubble'
type: feature
ticket: '1'
created: '2026-12-04'
status: done
baseline_revision: 'adb73d110db51afe21c3ff4acb97bb2264c03d2f'
route: full
route_source: auto
risk: high
review: thorough
review_source: pinned
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - _bmad-output/initiative-my-love/tickets/epic-edit-a-sent-love-note/tickets/story-you-edit-the-words-of-a-note-you-sent-inside-its-bubble.md
  - _bmad-output/initiative-my-love/tickets/epic-edit-a-sent-love-note/epic-edit-a-sent-love-note.md
warnings: [oversized]
deferred:
  - summary: >-
      A thread read sent before an accepted edit and answered after it puts the note's old words back.
    evidence: |-
      editNote patches the note and rewrites the love-notes copy once edit_love_note answers. A thread read already out (the mount fetch, the refresher on reconnect) was answered from a row written before the edit, and when it lands it replaces the thread and the copy with the note's old words and no edited_at, until the next read. readsOut keeps notes that arrived while a read was out, not edits. Needs a thread read in flight while the save is answered. Read from the code, UNVERIFIED in a run. A merge that never moves a note's edited_at back would close it; story 18.2 changes how an edit reaches a thread and is the natural place.
    location: >-
      src/stores/slices/notesSlice.ts (fetchNotes replaces the thread and the copy; editNote patches the note by id)
    severity: low
  - summary: >-
      The open edit field keeps its typed words and saving flag only while its row stays mounted, so scrolling it away loses them.
    evidence: |-
      NoteEditField holds draft, saving and error in its own state; Virtuoso unmounts a row scrolled out of range and remounts it with the stored words and no saving flag. Typed words are lost, and Save can be re-enabled after retyping while the first save is still out. Rare: the person must scroll the edited note out of view while editing; story 18.3 keeps the edited note on screen (E18-REQ-27). A fix lifts the draft and saving flag into LoveNotes beside editingNoteId. Found by review (blind hunter, edge case hunter), read from the code.
    location: >-
      src/components/love-notes/NoteEditField.tsx (useState draft, saving, error)
    severity: low
  - summary: >-
      The Edit menu stays where it was first drawn when the thread moves or the window resizes while it is open.
    evidence: |-
      NoteEditMenu places its panel once from the bubble's box taken at the hold (useLayoutEffect keyed on rect) and has no resize or scroll handling. A partner note arriving while the list follows the end, a resize, or the Duo folding moves the bubble while the panel stays; Edit still opens the right note (the id is kept). Rare and cosmetic. A fix closes the menu on resize and on a thread scroll, or re-measures the bubble. Found by review (blind hunter), read from the code.
    location: >-
      src/components/love-notes/NoteEditMenu.tsx (placement effect)
    severity: low
  - summary: >-
      Press and hold on a note in iOS Safari or the Home Screen web app may start the system's text selection or callout alongside the Edit menu.
    evidence: |-
      usePressAndHold prevents only the context menu; nothing sets -webkit-user-select or -webkit-touch-callout on holdable bubbles, and every browser test drives the hold with a desktop mouse. Whether iOS Safari's long-press selection shows, or cancels the pointer press first, is UNVERIFIED. Settle it with a WebKit touch run or the simulator's Safari; story 18.3 adds the same suppression for the iPhone app (E18-REQ-28) and is the natural place. Found by review (intent alignment).
    location: >-
      src/components/love-notes/usePressAndHold.ts; src/components/love-notes/LoveNoteMessage.tsx (love-note-bubble)
    severity: medium (unverified)
---

<intent-contract>

## Intent

**Traces:** E18-REQ-01, E18-REQ-02, E18-REQ-03, E18-REQ-04, E18-REQ-05, E18-REQ-06, E18-REQ-07, E18-REQ-08, E18-REQ-09, E18-REQ-10, E18-REQ-11, E18-REQ-12, E18-REQ-13, E18-REQ-14, E18-REQ-23, E18-REQ-24, E18-REQ-34; INV-1, INV-2, INV-3, INV-4

**Problem:** A stored love note can never change: `love_notes` has no UPDATE policy on purpose and no function writes `content`. The owner wants the sender to fix a note's words for 15 minutes after the server stored it.

**Approach:** One server write path: a `SECURITY DEFINER` RPC `edit_love_note(p_note_id, p_content)` that sets `content` and a new `edited_at` column only, for the sender, inside 15 minutes of `created_at` (server clock). No UPDATE policy is added. The client opens a one-item menu on press and hold of an own stored note with words, turns the words into a field inside the bubble, saves server-first, then patches the note by id and rewrites the `love-notes` copy.

## Boundaries & Constraints

**Always:**
- INV-1 Sender only: the RPC acts only on a row whose `from_user_id = auth.uid()`; partner, missing note and signed-out caller are refused; direct table UPDATE stays refused for everyone (no UPDATE policy).
- INV-2 Words only: the RPC writes exactly `content` and `edited_at`; refuses words empty after trim or over 1,000 characters.
- INV-3 Fifteen minutes: refused when the edit's instant is later than `created_at + interval '15 minutes'`; repeat edits allowed, the window never restarts (counted from `created_at`, never `edited_at` or `written_at`).
- INV-4 No alert: the edit adds no trigger; the existing `love_notes_push_after_insert` and `love_notes_notification_after_insert` are AFTER INSERT only and stay so. No broadcast is sent for an edit in this story.
- Server first: the thread shows new words only after the RPC answers success; no optimistic change.
- Session re-check (`userId` + `authSessionVersion`) after the RPC's await, before any `set()` or copy write.
- Offline refusal via `offlineMessage('Edits', 'save')` ("You are offline. Edits need a connection to save."), before any request.

**Never:**
- No UPDATE/DELETE policy on `love_notes`, no grant change, no new trigger; `policies_are` in `26_love_notes_and_users_policies.sql` stays as is.
- No edit queue, no edit while offline; no `edited_at` set by the client.
- Do not touch: trash button behaviour, Retry, tapping a picture (a quick tap still opens the viewer), the reply question box, the composer, how a note is sent or queued, `send-push`.
- No widening animation, keyboard/caret handling, or iPhone-shell press-and-hold / system-selection suppression (story 18.3). No partner live update, `addNote` change or edit broadcast (story 18.2). No MessageList height/scroll code (epic 14 R4).
- No `supabase.channel()`; no hand edit of `src/types/database.types.ts`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E18-REQ-01, E18-REQ-04 | Hold own text note stored 1 min ago; tap outside | hold ≥ `HOLD_MS` | menu with one item "Edit"; outside tap closes it, note unchanged, no request | none |
| E18-REQ-02, E18-REQ-03 | Hold partner note / stored 16 min ago / sending or queued or failed / picture with no words | hold ends | no menu | none |
| E18-REQ-02 | 15 min pass with thread open | page clock moves past `created_at + 15 min` | next hold shows no menu, no reload | none |
| E18-REQ-02 | Field open on note A; hold note B | hold ends | no menu | none |
| E18-REQ-05..07 | Edit chosen; words unchanged / emptied / 1,001 chars; cancel | field | field holds words between cancel (left) and save (right); save disabled each case; cancel restores note, no request | none |
| E18-REQ-08, E18-REQ-09 | Save new words, answer held | RPC pending, then 200 | old words + open field while held; then field closes, new words, caption "You · <time> · Edited", same sent time and place | none |
| E18-REQ-10 | Reload after edit, online then offline | saved copy | edited words + "Edited" on every frame from start-up's end | none |
| E18-REQ-11 | Edit words of a picture note | picture + words | new words + "Edited"; same picture | none |
| E18-REQ-12 | Save offline | `navigator.onLine` false | offline sentence in the field, field open with typed words, no request | refused before request |
| E18-REQ-13 | Server refuses as too late | RPC → `LN001` | field closes, old words stay, banner "This note can no longer be edited." | `notesError` banner |
| E18-REQ-14 | Other failure (transport abort, 5xx) | RPC fails | field open with typed words, inline error "Couldn't save your edit. Try again." | inline `role="alert"` |
| INV-1 | Partner RPC; anon RPC; partner and sender PATCH `/rest/v1/love_notes` | — | refused (P0002 / not executable / 0 rows); row unchanged | — |
| INV-2 | Edit words to '' or '   ' or 1,001 chars | — | refused `22023`; row unchanged | — |
| INV-3 | Instants `created_at+14:59` / `+15:01`; edits at +5 min, +10 min then +15:01 | internal fn with instant | accepted / refused `LN001`; first two stored, third refused | — |
| INV-4 | Accepted edit, then a new note | — | no new `notifications` row; edited note's `push_requests` only those its sending made | — |

</intent-contract>

## Code Map

- `supabase/migrations/20261128140000_love_notes_reply_day.sql:81-103` -- current `love_notes_visible` (`select n.*`, `security_invoker`, revoke/grant); copy verbatim when recreating it after adding the column.
- `supabase/migrations/20261127000000_daily_nudge_per_question.sql:153-290` -- pattern to copy: internal `record_daily_nudge(..., at timestamptz)` granted to `service_role` only + thin `send_daily_nudge` wrapper (`security definer`, `set search_path = ''`, `(select auth.uid())`, `revoke ... from public, anon; grant ... to authenticated`).
- `supabase/migrations/20260727000000_love_notes_idempotency.sql:15-19` -- "deliberately no UPDATE policy" comment; the new migration explains the RPC keeps that true.
- `supabase/tests/database/60_love_notes_no_edit.sql` -- story 17.12's no-edit test. Sender half stays true (direct UPDATE still refused); update only its header comment to say edits go through `edit_love_note`.
- `supabase/tests/database/18_function_execute_grants.sql:103-116` -- FN-GRANT-008 exact list; add `edit_love_note` (alphabetical, after `decline_partner_request`). The internal function must not be executable by `authenticated`/`anon`.
- `supabase/tests/database/17_love_note_removals.sql:132-138` -- view columns must equal table columns (satisfied by recreating the view).
- `supabase/tests/database/50_daily_nudges.sql:105-107` -- example of passing an instant to an internal function in pgTAP; `60_...:28-44` inline `create_test_user`/`authenticate_as` helpers.
- `src/types/models.ts:38-69` -- `LoveNote`; add `edited_at?: string | null`.
- `src/stores/slices/notesSlice.ts` -- `isConfirmedNote` 482-484; `SavedLoveNote`/`toSavedNote` 462-502; `parseSavedNote(s)` 532-582 (one bad entry drops the copy: keep `edited_at` optional so old copies parse); `saveNotesCopy` 765-777; `ownsSession` 756-757; `knownOffline` 354-356; `bannerSentence` 405-409; `removeNote` 2514-2656 (model for a server-first write); offline constants ~282; fetch `select('*')` 1490 picks up `edited_at` once the view is recreated.
- `src/components/love-notes/LoveNoteMessage.tsx` -- caption 392-421 (`love-note-caption` span, `note-remove-button`, `flex-row-reverse` for own); bubble 441-452 (`love-note-bubble`, `max-w-[78%]`); picture button 454-506; words `love-note-text` 509-515; memoized 561.
- `src/components/love-notes/MessageList.tsx` -- `ThreadContext` 193-209 built 533-544; `renderNote` 262-281; stand-in rows drawn with `drawOnly` 545, 578-588 (no handlers there).
- `src/components/love-notes/LoveNotes.tsx:95-99,287-305,332` -- `notePendingRemoval` state pattern (overlay kept out of the row's transform); `notes-error-banner`.
- `src/services/accountDataError.ts:43-66` -- `offlineMessage`; `src/api/errorHandlers.ts:66-68` `isOnline`.
- `src/components/love-notes/MessageInput.tsx:34,137,161` -- `MAX_CHARACTERS = 1000`, `content.trim()`, `sanitizeMessageContent` (reuse for the edit's draft).
- `src/components/shared/kitClasses.ts:45-107` -- scrim/panel/field classes; `src/index.css` -- `--dock-clearance`, `--dock-top`, `--dock-left`, `--dock-right`.
- Tests: `tests/support/helpers/love-notes-thread.ts:48,79,104-133` (`seedThread`, `emulateSideColumn` CDP safe-area override, `layout`/`expectNear`); `tests/support/helpers/first-frames.ts:170,437,442,581` and `love-notes-first-frame.ts:55,140,149`; `tests/support/helpers/offline.ts:20,30`; `tests/support/helpers/events.ts:74,217` (`resolveOwnPair`, `clockAnchor`); `tests/support/helpers/reads.ts:45-71` (add `LOVE_NOTE_EDIT = '**/rest/v1/rpc/edit_love_note'`); `tests/support/helpers/push-requests.ts:38-72`; `tests/e2e/notes/love-notes-realtime.spec.ts:145-152` (partner context); `tests/e2e/notes/notes-kit.spec.ts:223-238,374` (dock measuring, screenshots); `tests/e2e/notes/love-notes-thread-top.spec.ts:98-107` (holding a response); `tests/api/interaction-authorization.spec.ts:54` (PATCH with a JWT); `tests/unit/stores/notesSliceCopyFixture.ts`, `notesSliceQueueFixture.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `supabase/migrations/20261205000000_love_notes_edit.sql` -- add `edited_at timestamptz null` (comment: server time of the last accepted edit); recreate `love_notes_visible` exactly as 20261128140000 (with its comment, revoke/grant); add internal `record_love_note_edit(p_editor uuid, p_note_id uuid, p_content text, p_at timestamptz) returns table (id uuid, content text, edited_at timestamptz)` (`security definer`, `set search_path = ''`, `select ... for update` on `id = p_note_id and from_user_id = p_editor` else `P0002`; `char_length(btrim(p_content)) = 0 or char_length(p_content) > 1000` → `22023`; `p_at > created_at + interval '15 minutes'` → errcode `LN001` message `'love note can no longer be edited'`; update `content`, `edited_at = p_at` only), executable by `service_role` only; wrapper `edit_love_note(p_note_id uuid, p_content text)` (null `auth.uid()` → `42501`, calls internal with `now()`), executable by `authenticated` only -- one write path, testable instant.
- [x] apply locally (`supabase migration up` on the shared stack, CLI from `.mise.toml`), then `npm run db:types` -- regenerated types carry the column and both functions.
- [x] `supabase/tests/database/62_love_notes_edit.sql` (new) -- INV-1 (partner, anon, missing note via wrapper; row unchanged as jsonb), INV-2 (only `content`/`edited_at` differ in the full-row jsonb; empty, blank, 1,001 refused), INV-3 (instants +14:59 accepted, +15:01 refused; +5, +10 stored then +15:01 refused), INV-4 (`notifications` rows and `net.http_request_queue` rows for the note unchanged by an edit), grants (internal fn not executable by `authenticated`/`anon`; wrapper not by `anon`). `18_function_execute_grants.sql` -- add `edit_love_note` to FN-GRANT-008. `60_love_notes_no_edit.sql` -- header comment only.
- [x] `src/types/models.ts`, `src/stores/slices/notesSlice.ts` -- `edited_at` on `LoveNote`, `SavedLoveNote`, `toSavedNote`, `parseSavedNote` (optional, string or null); new action `editNote(noteId, content): Promise<void>`: refuse unconfirmed notes; offline → throw `NotesEditError('offline', offlineMessage('Edits','save'))` before any request; `supabase.rpc('edit_love_note', ...)`; re-check session; success → patch the note by `id` (`content`, `edited_at`) and `saveNotesCopy`; `LN001` → set `notesError` to the too-late sentence and throw `NotesEditError('too-late')`; other → throw `NotesEditError('failed', bannerSentence(error, "Couldn't save your edit. Try again."))`. Export the error class and sentences.
- [x] `src/components/love-notes/usePressAndHold.ts` (new) -- pointer-based hold: `pointerdown` starts `HOLD_MS` (500) timer; `pointerup`/`pointercancel`/`pointerleave`/move > 10 px cancel; on fire calls `onHold(bubbleRect)` and swallows the next `click` so a hold on a picture does not open the viewer; `contextmenu` default prevented only on holdable bubbles.
- [x] `src/components/love-notes/LoveNoteMessage.tsx`, `MessageList.tsx` (`ThreadContext`), `LoveNotes.tsx` -- edit state in `LoveNotes` (`menuFor: {noteId, rect} | null`, `editingNoteId`), passed through `ThreadContext`. Holdable = own, `isConfirmedNote`, sanitized words non-empty, `Date.now() - Date.parse(created_at) < 15 min` evaluated at the hold (so the window ends with no reload; a negative age counts as inside), no field open, not `drawOnly`. Caption appends ` · Edited` inside `love-note-caption` when `edited_at`. Editing row: bubble full row width, `[X 44px round, aria-label "Cancel edit"] [textarea data-testid="love-note-edit-field", 16px text, no maxLength] [check 44px round, aria-label "Save edit", disabled when sanitized draft trimmed is empty, equal to the stored words, or > 1,000]`; picture stays above the field; inline `role="alert"` for offline/failure; too-late closes the field.
- [x] `src/components/love-notes/NoteEditMenu.tsx` (new) -- rendered by `LoveNotes` outside rows: fixed transparent full-screen dismiss layer (tap outside closes, changes nothing) and a small panel with one `role="menuitem"` "Edit" ≥ 44 px tall, placed next to the bubble rect and clamped inside a box built from `env(safe-area-inset-*)`, `--dock-left`, `--dock-right` and the dock's top (`--dock-clearance`/`--dock-top`), never hard-coded offsets.
- [x] Unit tests -- `tests/unit/stores/notesSlice.edit.test.ts` (offline no request; success patches by id, keeps `created_at` and order, writes copy with `edited_at`; `LN001` path; failure path; stale session writes nothing; old copy without `edited_at` still parses); `src/components/love-notes/__tests__/usePressAndHold.test.tsx` (fire, cancel by move/up, click swallowed); `LoveNoteMessage.edit.test.tsx` (no hold handler on partner/unconfirmed/picture-only notes; save disabled cases; "Edited" caption; existing aria-label unchanged).
- [x] `tests/api/love-note-edit-authorization.spec.ts` -- INV-1/INV-3 on the local stack: partner RPC and PATCH, anon RPC, sender PATCH, sender RPC on a note seeded 16 min ago → refused, row unchanged (read with `supabaseAdmin`); sender RPC inside window → accepted. `tests/api/love-note-edit-no-alert.spec.ts` -- INV-4 as in the story's Verification table.
- [x] `tests/support/helpers/love-notes-edit.ts` (new) and `reads.ts` -- `seedOwnNoteAt` (admin insert with set `created_at`, optional `image_url`, cleanup), `pressAndHold(page, locator)` that drives the hold with `page.clock.runFor(HOLD_MS + 50)` after `mouse.down` (positive signal the hold ended; every spec using it installs the page clock before its first navigation), `LOVE_NOTE_EDIT`.
- [x] `tests/e2e/notes/love-notes-edit.spec.ts` (menu, no-menu cases, window end, one field at a time, field/disabled/cancel, held save, picture note, offline, failure) and `love-notes-edit-refusals.spec.ts` (too late, the real `LN001`: note seeded 20 min before real time, page clock installed at `created_at + 1 min`; failure via `route.abort`) and `love-notes-edit-layout.spec.ts` (measuring: Edit ≥ 44 px, buttons 44 px, field font ≥ 16 px, menu/field/buttons inside 390x844, above the dock, inside all four non-zero safe-area insets set by CDP; caption one line with "Edited" and trash inside the screen, not overlapping; screenshots light/dark of menu, field enabled and disabled save, "Edited" caption) and `love-notes-edit-first-frame.spec.ts` (edit, then reload online, then offline, every frame checked with `first-frames.ts`). Specs that let a 400/5xx through carry the `skipNetworkMonitoring` annotation. Clocks: `clockAnchor()`-derived, at or behind real time; seed `created_at` relative to the page clock for client-only window checks.
- [x] Screenshots -- open every screenshot with Read, compare with the epic's Notes layout (inside the bubble, X left, check right, composer below), list them under Implementation Notes.

**Acceptance Criteria:**
- E18-REQ-09: WHEN the server answers the RPC with success, the sender's thread shall show the new words and "Edited" while the note keeps its `created_at`, its caption time and its index in the thread.
- E18-REQ-10: WHEN Love Notes opens after an accepted edit, online or offline, every frame from start-up's end shall show the edited words and "Edited".
- INV-1: WHILE the migration is applied, `love_notes` shall have exactly the two policies it had and `authenticated` shall be able to execute `edit_love_note` and not `record_love_note_edit`.
- Each new test shall fail with the code it covers reverted (checked once per test and recorded under Implementation Notes).

## Implementation Notes

Built 2026-12-04 on `adb73d11`.

Server: `supabase/migrations/20261205000000_love_notes_edit.sql` adds `love_notes.edited_at`, recreates `love_notes_visible` as 20261128140000 left it, and adds `record_love_note_edit` (internal, `service_role` only) and the `edit_love_note` wrapper (`authenticated` only), as the task says. No policy, grant on the table or trigger changed. Applied to the shared local stack with `supabase migration up` (CLI 3.5.0); `npm run db:types` regenerated `src/types/database.types.ts` (the column and both functions, nothing else) and a second run reproduces it byte for byte.

Client: `edited_at` on `LoveNote` and the saved copy (optional, so an older copy parses); `editNote` with `NotesEditError` (`offline` / `too-late` / `failed`) and its three sentences exported from `notesSlice.ts`; `usePressAndHold.ts` (500 ms, 10 px); `NoteEditMenu.tsx` (rendered by `LoveNotes`, clamped inside a box built from the four safe-area insets, `--dock-left`/`--dock-right` and `--dock-top`); `NoteEditField.tsx` (the editing bubble, full row width, picture above, X / field / check); the caption's ` · Edited`; edit state (`editMenu`, `editingNoteId`) in `LoveNotes` through `ThreadContext`.

Verification (all run 2026-12-04):
- `npm run typecheck`, `npm run lint`: pass. `npm run test:unit`: 363 files, 6844 tests pass.
- `supabase test db`: 49 files, only the known local-stack failures in 55 (NOTIF-KIND-007, 016, 019, 020) and 56 (NOTIF-LATE-003); 17, 18, 26, 60 and 62 pass, also run on their own.
- `npx playwright test` on the seven e2e specs of the Verification list: 61 passed. `--project=api` on `love-note-edit-authorization`, `love-note-edit-no-alert` and `push-love-note-trigger`: 14 passed (the edge runtime was started for it with `supabase functions serve` and stopped after; the shared stack runs without it).
- The thread prints more `ResizeObserver loop completed with undelivered notifications` lines while a field opens and closes (one in `love-notes.spec.ts` before this change, about 20 in `love-notes-edit.spec.ts`); Virtuoso's `skipAnimationFrameInResizeObserver` gives them, nothing fails on them.

Each new test failing with its code reverted (checked once each, then restored):
- `62_love_notes_edit.sql`: sender check removed (005, 009, 013 fail); window 16 min (022, 023, 026, 027); trim check removed (010, 011, 013); window from `edited_at` (026, 027); `written_at` also written (015); internal granted to `authenticated` and wrapper to `anon` (001, 004, and 18's FN-GRANT-001/002/008); an alerting AFTER UPDATE trigger (020). After review: whitespace check back to `btrim` (028: newlines and tabs); a sender UPDATE policy (029); a trigger that marks the bell line read (019, now a whole-row comparison: `notifications` is unique per note, so the earlier count could not fail).
- `love-note-edit-authorization.spec.ts`: sender check removed (partner test), window 20 min (16-minute test), wrapper granted to `anon` with its null-user check removed (signed-out test), a sender UPDATE policy (sender PATCH test); the accepted-edit test fails on any of the server changes above.
- `love-note-edit-no-alert.spec.ts` passes with the alerting AFTER UPDATE triggers added: `push_requests` is unique per note and device and `notifications` per note, so an alert for an edit cannot add a row either table shows. It follows the story's Verification row; the discriminating check is pgTAP LNED-DB-020.
- `notesSlice.edit.test.ts`: offline check, session re-check, too-late branch, copy save, server first (patch before the RPC), confirmed-note refusal, `edited_at` parse, `edited_at` save shape, `edited_at` required in the parser: each fails its test.
- `usePressAndHold.test.tsx`: move cancel, click swallow, leave cancel, context menu, null with no `onHold`: each fails its test.
- `LoveNoteMessage.edit.test.tsx`: own-note, words, draw-only conditions; caption; each Save-disabled case; too-late closing: each fails its test.
- `love-notes-edit.spec.ts`: window check (REQ-02/03 and window-end tests), one-field check, tap-outside close, Cancel, Save-disabled rule, server first, slice offline check, picture dropped from the field, repeat edits refused in the database (two-edits test): each fails.
- `love-notes-edit-refusals.spec.ts`: `LN001` treated as any failure (too-late test); the field closing on failure (both failure tests).
- After review, `usePressAndHold.test.tsx`: click swallowed after a hold that opened nothing, context menu always prevented, no press check, no opened check, the reset after the button check: each fails its new test. `NoteEditMenu.test.tsx`: the clamp removed (bottom and side cases), the below rule removed (below case). `love-notes-edit.spec.ts`: the window from `written_at` (stored-time test), no clearing of a removed note's field (removal test), Save and Cancel enabled while saving (held-save test).
- `love-notes-edit-layout.spec.ts`: 36 px Save, 14 px field text, 36 px Edit item, a caption forced onto several lines, the menu unclamped and placed past the bubble (all three tests).
- `love-notes-edit-first-frame.spec.ts`: the saved copy's `edited_at` dropped when read.

Screenshots (390x844, all four safe-area insets non-zero; written by `love-notes-edit-layout.spec.ts` under each test's `test-results/` folder), each opened with Read:
- `edit-menu-light.png`, `edit-menu-dark.png`: the menu's one item, Edit, just above the held bubble at its right edge, over the caption line, clear of the dock.
- `edit-field-save-disabled-light.png`, `edit-field-save-disabled-dark.png`: the bubble at full row width, round X on the left, the words in a 16 px field, round check on the right, faded while the words are unchanged; the composer stays below.
- `edit-field-save-enabled-light.png`, `edit-field-save-enabled-dark.png`: the same with the check solid white.
- `edit-caption-edited-light.png`, `edit-caption-edited-dark.png`: "<name> · <time> · Edited" on one line, the trash button before it.
- `edit-menu-duo-column.png`, `edit-field-duo-column.png`: at the Duo's folded size with the side column, both end at the column.
Compared with the epic's Notes layout (Decision 2026-12-03: inside the bubble, X left, check right, the check grey while unchanged, the composer below): they match. The widening animation is story 18.3's.

## Plan Change Log

- 2026-12-04 E18-REQ-14: the matrix row names "Couldn't save your edit. Try again." for a transport abort, while the task has `editNote` choose the sentence through `bannerSentence`, which gives the app's connection sentence ("Couldn't reach the server. Check your connection and try again.") for a request that got no answer, as every other love-note action does. Built as the task says; `love-notes-edit-refusals.spec.ts` checks both: a dropped connection shows the connection sentence, a 503 `PGRST002` (an answer PostgREST gives) shows "Couldn't save your edit. Try again."
- 2026-12-04 Save is also disabled while a save is out, so a second tap cannot send the edit twice. Cancel is disabled then too.
- 2026-12-04 No separate `queued` check: a queued note always carries its `tempId` (`queuedToNote`), which the confirmed-note check already refuses; a check no test could fail was dropped.
- 2026-12-04 The 1,000-character limit is counted as the composer counts it (`String.length`, UTF-16 units). The server counts characters (`char_length`), never fewer, so the app never offers a save the server refuses for length.
- 2026-12-04 The layout test measures the menu, the field and its two buttons against the four insets, not the editing bubble's edge: in the bottom-dock form the thread does not pad by side insets (nor do the other bubbles or the composer), and the test's 20 px side insets are an emulation only; an iPhone in portrait has none.
- 2026-12-04 The menu's clamp only matters if a layout puts a bubble near the box's edge, which no browser test reaches; `NoteEditMenu.test.tsx` gives it the boxes by hand (no room above, room neither above nor below, a bubble past the box's side).
- 2026-12-04 Review fixes: a hold now answers whether it opened the menu; only then is the release's click swallowed, and the context menu is kept closed only while a press runs or after such a hold (a right-click and a hold that offered nothing keep the browser's). Edit stays offered at exactly 15:00, as the server accepts it. A field or menu whose note leaves the thread is closed. The server refuses words made only of whitespace (newlines, tabs), not only of spaces; the function was re-applied on the shared stack and `npm run db:types` gives no change. `alignEnd` dropped from `NoteEditMenu`.
- 2026-12-04 Deferred (plan `deferred` list, filed by the loop): a thread read out during an accepted edit can put the old words back until the next read.

## Review Triage Log

### 2026-12-04 — Review pass
- verdicts: 34 findings — high 0, medium 1, low 26, false 6, maybe-false 1
- findings:
  - `[medium]` `[patch]` Hold handlers and the context-menu block stayed on own notes past 15 minutes (right-click Copy blocked for good; a long press on an old picture note swallowed the viewer click) — deviation from the plan's "holdable bubbles"; fixed: `requestEdit` returns whether it opened the menu, the click is swallowed and the context menu blocked only for a running press or a hold that opened the menu; five new hook tests.
  - `[low]` `[patch]` Removing the note being edited left `editingNoteId` stuck, so every later hold offered nothing — fixed: `LoveNotes` clears the field and the menu when their note leaves the thread; new e2e removal test, red with the fix reverted.
  - `[low]` `[defer]` The field's draft and saving flag are lost when Virtuoso unmounts the row — real, rare (the edited row must be scrolled away; Save stays disabled on remount until retyped); fix lifts state, more than a direct correction; deferred.
  - `[low]` `[patch]` No test checked Save and Cancel disabled while a save is out — fixed: held-save test asserts both disabled while held.
  - `[low]` `[patch]` The no-alert checks could not fail (counts on tables unique per note) — LNED-DB-019 now compares the bell line as whole rows (red with a trigger that marks it read); LNED-DB-020 (push queue) remains the push check; the API test follows the story's row and compares whole bell rows.
  - `[low]` `[patch]` The picture-only hold test passed whether or not the release opened the viewer — fixed: asserts the viewer visible before Escape.
  - `[low]` `[reject]` REQ-11's picture-hold e2e never exercises the click swallow (the menu layer takes the release) — the outcome asserted (no viewer) is right; the swallow is covered by the unit tests; a touch hold is not drivable in this spec.
  - `[low]` `[reject]` The edit field shows no counter or over-limit sentence at 1,001 characters — the story asks only that Save stay disabled (owner: the check is grey); adding UI is more than a correction and rarely met.
  - `[low]` `[defer]` The Edit menu does not follow its bubble when the thread moves or the window resizes — real, rare, cosmetic (Edit still opens the right note); fix adds listeners; deferred.
  - `[low]` `[reject]` `editNote`'s missing-row and no-user branches are untested and `row.id` is not compared — the RPC returns the row of the id it was given; testing the missing row would mock an answer the server cannot give.
  - `[low]` `[patch]` The menu's "below the bubble" placement is untested — fixed with the new `NoteEditMenu.test.tsx` (grouped with the clamp gap below).
  - `[low]` `[patch]` The Duo layout test checks only the right edge — the new `NoteEditMenu.test.tsx` covers the clamp at the box's bottom and side, red with the clamp removed (grouped with the clamp gap).
  - `[low]` `[patch]` `alignEnd` was a dead prop — removed.
  - `[low]` `[patch]` (edge case) Removed edited note leaves the field state stuck — same root as above; same fix.
  - `[low]` `[defer]` (edge case) Field state lost on row remount — same root as the deferred field-state entry; deferred once.
  - `[low]` `[defer]` (edge case) A thread read landing after an accepted edit restores the old words — already in the plan's `deferred` list; not added again.
  - `[false]` `[reject]` (edge case) A clamped panel under the finger opens Edit on the hold's release — a click needs press and release on the same element (else it goes to their common ancestor), and a touch pointer is captured to the bubble it started on, so the item's onClick cannot run on that release.
  - `[low]` `[patch]` (edge case) `btrim` strips only spaces, so newline- or tab-only words passed the server — fixed: refuses `p_content ~ '^[[:space:]]*$'`; LNED-DB-028 added, red with the old rule; function re-applied locally, types unchanged.
  - `[low]` `[patch]` (edge case claim) INV-2's "empty after trim" claim was untrue for tabs and newlines — same root and fix as above.
  - `[low]` `[defer]` (edge case claim) The "Save disabled while saving" guarantee breaks on remount — same root as the deferred field-state entry.
  - `[low]` `[patch]` (verification gap) No client test proves the window counts from the stored time, not the written time — fixed: `seedOwnNoteAt` takes `writtenAt`; new e2e test, red with the window measured from `written_at`.
  - `[low]` `[patch]` (verification gap) The menu's keep-inside clamp is never exercised — fixed: `NoteEditMenu.test.tsx`, four placement cases.
  - `[low]` `[patch]` (verification gap, other) The app stopped offering Edit at exactly 15:00 while the server accepts it — fixed: `>` on both sides.
  - `[maybe-false]` `[defer]` (intent alignment) iOS Safari's long-press selection may show alongside the menu; holds are tested only with a mouse — would be medium; settle with a WebKit touch run or the simulator's Safari; deferred, naming story 18.3.
  - `[false]` `[reject]` (intent alignment) A menu open when the window ends is not withdrawn — the story's row is a hold after the window, which offers nothing; a save from an open menu gets the server's too-late refusal (REQ-13), tested.
  - `[low]` `[patch]` (intent alignment) Server's time not proven on the client — same as the verification-gap finding; same fix.
  - `[low]` `[patch]` (intent alignment) The INV-2 row "the edit also names other fields" never runs — fixed: LNED-DB-029, the sender's direct UPDATE of sender, receiver, picture, stored time and reply day returns no row and the row is unchanged.
  - `[false]` `[reject]` (intent alignment) The offline first frame is stood in by aborted reads then offline — the dev server has no service worker, so an offline reload cannot load; `love-notes-first-frame.spec.ts` uses the same pattern.
  - `[low]` `[patch]` (intent alignment) The no-alert proof sits a layer lower than the story's row — same root as the no-alert finding; same fix.
  - `[low]` `[reject]` (intent alignment) The refused third edit runs only in pgTAP, not Playwright — a browser leg needs the real 15 minutes to pass (the server uses its own clock) and the repo forbids fixed waits; pgTAP LNED-DB-024..027 and the real `LN001` browser test together cover it.
  - `[false]` `[reject]` (intent alignment) REQ-14's dropped connection is not a server answer — the same test also runs a 503 `PGRST002`, an answer PostgREST gives.
  - `[low]` `[defer]` (intent alignment) `supabase test db` fails 55/56 locally — pre-existing, already filed (backlog bug 10 and the ledger); not re-added.
  - `[false]` `[reject]` (intent alignment) `database.types.ts` is not in the reviewed diff — left out of the lens diff for size only; `npm run db:types` reproduces the committed file byte for byte.
  - `[false]` `[reject]` (intent alignment) The hosted-catalog read is missing — it runs after the deploy (epic Done when), never pre-merge.

## Design Notes

- RPC, not an UPDATE policy: a policy would have to restrict columns (RLS cannot) and would rewrite `60_love_notes_no_edit.sql`'s sender half; the definer function keeps every direct write refused and writes two columns by construction. The 60 file's sender half therefore stays; only its comment changes.
- Too-late code `LN001` (custom SQLSTATE, as the `DQ0xx` codes are); client checks `error.code === 'LN001'`.
- Client window check reads the device clock at hold time only; the server's `now()` is the authority, so a device clock off by minutes ends in REQ-13's refusal, never a wrong save.
- `edited_at` is the server instant of the last edit; repeat edits overwrite it; the window keys on `created_at` alone.
- Local stack: `supabase test db` files 55/56 fail on a stack holding browser-test `notifications` rows (backlog bug 10, ledger); that is pre-existing. Run changed files on their own too (`supabase test db supabase/tests/database/62_love_notes_edit.sql` etc.).

## Verification

**Commands:**
- `npm run typecheck && npm run lint && npm run test:unit` -- expected: all pass.
- `supabase test db` -- expected: pass, except the known 55/56 local-stack failures (pre-existing); 17, 18, 26, 60, 62 pass.
- `npm run db:types && git diff --exit-code src/types/database.types.ts` (after committing the regenerated file) -- expected: no diff.
- `npx playwright test tests/e2e/notes/love-notes-edit.spec.ts tests/e2e/notes/love-notes-edit-refusals.spec.ts tests/e2e/notes/love-notes-edit-layout.spec.ts tests/e2e/notes/love-notes-edit-first-frame.spec.ts tests/e2e/notes/love-notes-first-frame.spec.ts tests/e2e/notes/love-notes.spec.ts tests/e2e/notes/notes-kit.spec.ts` -- expected: pass.
- `npx playwright test --project=api tests/api/love-note-edit-authorization.spec.ts tests/api/love-note-edit-no-alert.spec.ts tests/api/push-love-note-trigger.spec.ts` -- expected: pass.

## Auto Run Result

Status: built

**Summary:** The sender presses and holds an own stored note with words (under 15 minutes old by the device clock at the hold, counted from `created_at`), chooses Edit from a one-item menu, edits the words in a field inside the bubble (X left, check right, 44 px, 16 px text) and saves server-first through the new `edit_love_note` RPC. The thread then shows the new words and "· Edited" after the time, keeps the note's time and place, and the `love-notes` copy keeps the edit for the first frame online and offline. The server allows only the sender, only `content` and `edited_at`, 1–1,000 non-blank characters, up to 15 minutes after `created_at` (`LN001` after), adds no policy, grant or trigger, so no push or bell line.

**Files changed:**
- `supabase/migrations/20261205000000_love_notes_edit.sql` — `edited_at`, recreated `love_notes_visible`, internal `record_love_note_edit` (service role) and `edit_love_note` (authenticated).
- `src/types/database.types.ts` — regenerated.
- `src/types/models.ts`, `src/stores/slices/notesSlice.ts` — `edited_at` on notes and the saved copy; `editNote` and `NotesEditError`.
- `src/components/love-notes/usePressAndHold.ts`, `NoteEditMenu.tsx`, `NoteEditField.tsx` (new); `LoveNoteMessage.tsx`, `MessageList.tsx`, `LoveNotes.tsx` — the hold, menu, field, caption and edit state.
- `supabase/tests/database/62_love_notes_edit.sql` (new), `18_function_execute_grants.sql`, `60_love_notes_no_edit.sql` (comment).
- `tests/api/love-note-edit-authorization.spec.ts`, `love-note-edit-no-alert.spec.ts` (new).
- `tests/e2e/notes/love-notes-edit.spec.ts`, `-refusals`, `-layout`, `-first-frame` (new); `tests/support/helpers/love-notes-edit.ts` (new), `reads.ts`, `love-notes-thread.ts`, `love-notes-first-frame.ts`.
- Unit: `notesSlice.edit.test.ts`, `usePressAndHold.test.tsx`, `LoveNoteMessage.edit.test.tsx`, `NoteEditMenu.test.tsx` (new); `notesSlice.localCopyWrites.test.ts`, `notesSliceCopyFixture.ts`.

**Review findings:** 34 findings. Patched: 1 medium, 17 low (some grouped by shared cause). Deferred: 3 new plan `deferred` items (field state on remount, low; menu not following its bubble, low; iOS Safari long-press selection, medium unverified), plus the earlier stale-read item; two more were already filed and not re-added. Rejected: 4 low (picture-hold e2e not exercising the swallow; no length counter; untested defensive branches; third refused edit only in pgTAP), 6 false (release opening Edit; menu open past the window; offline first-frame pattern; dropped connection not a server answer; types file outside the lens diff; hosted-catalog read after deploy), each with its reason in the Review Triage Log.

**Follow-up review recommended:** false — this first pass patched no high and one medium.

**Verification (after patches):** `npm run typecheck` pass; `npm run lint` pass; `npm run test:unit` 6,852 pass. `supabase test db`: 17, 18, 26, 60 and 62 pass (also run on their own). The known 55/56 local-stack failures remain. 35, 45 and 46 failed on different full runs while another checkout (`bug-12`) ran browser tests on the same stack, and each passes on its own. `npm run db:types` reproduces the committed file byte for byte. The seven Playwright specs: 63 passed. The three `api` specs with the edge runtime served: 14 passed. Screenshots at 390x844 in light and dark (menu, field with Save off and on, "Edited" caption, Duo column) were opened and compared (Implementation Notes).

**Residual risks:** The deferred items above. The no-alert API test follows the story's row; the database push-queue check LNED-DB-020 is the one that fails on an alerting trigger. After the deploy, a read-only read of the hosted catalog (epic Done when) should confirm `love_notes` has no wider write policy or grant.
