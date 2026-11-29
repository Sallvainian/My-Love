---
title: "A text reply sent from the reveal shows with its question in both partners' Love Notes"
type: feature
ticket: '1'
created: '2026-11-28'
status: done
baseline_revision: 'cbdaadf4122870bc9bda2794fd2e640b96e2c9f2'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - '{project-root}/_bmad-output/initiative-my-love/tickets/epic-reply-in-love-notes/tickets/story-a-text-reply-sent-from-the-reveal-shows-with-its-question-in.md'
  - '{project-root}/_bmad-output/initiative-my-love/architecture-daily-question/architecture-daily-question.md'
warnings: [oversized]
deferred:
  - summary: >-
      A note's question box is budgeted at its two-line height, so a one-line box leaves a little empty space below the note in Love Notes.
    evidence: |-
      `calculateRowHeight` in MessageList.tsx adds `REPLY_BOX_HEIGHT` (128px, the `line-clamp-2` maximum) for every note with `replyDay`, because react-window needs a height before the row renders. A short question renders one line, about 20px shorter, so its row has that much extra space. Chosen in the first review pass of story 9.1 over overflow at narrow widths; a measured row height would remove it.
    location: >-
      src/components/love-notes/MessageList.tsx:243
    severity: low
---

<intent-contract>

## Intent

**Problem:** The reveal on Daily has no action, and a love note cannot point at a daily-question day, so partners cannot talk about the day's answers in Love Notes.

**Approach:** Add `love_notes.couple_day_id` (pair-checked in the insert policy through a definer helper), a full-width "Reply in Love Notes" button on the reveal that opens Love Notes with a reply bar, and a question box on every note that names a day, read through `get_daily_day_by_id` and kept in the `love-notes` local copy and the note queue for offline.

## Boundaries & Constraints

**Always:** Story Requirements 1–13 hold (story file in `context`). Spine AD-14/15/16: the note stores only the day id; the box's text and picks come only from a day snapshot (`get_daily_day_by_id`, or the draft built from Daily's snapshot); no client reads `couple_days`. Picks are named from the reader's side ("You: Coffee · Jessie: Tea"). Queued notes still send oldest first, exactly once; a refused queued reply is marked failed like any queued note and keeps its day on Retry. A note with no day shows no box. A failed or refused box read never breaks the thread. Every await in a store action re-checks `{ userId, authSessionVersion }`. `src/types/database.types.ts` only via `npm run db:types`.

**Never:** picture replies (story 9.2: the picture path sends no day and leaves the bar showing); tapping the box (story 9.3: render it as non-interactive, no link/button); replying from any screen but the reveal; any change to `send-push`, the +1, the milestone screen or the write-tomorrow prompt; a second permissive insert policy; persisting the draft in `partialize`; a new IndexedDB store or `DB_VERSION` bump (queue rows gain optional fields only); question text stored in the database.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Reply sent online | Bar showing, text sent | Note stored with `couple_day_id`; box on sender's note; bar cleared; partner gets it live with box | No error expected |
| X then send | Bar closed with X | Ordinary note, `couple_day_id` null | No error expected |
| Offline reply | Offline, bar showing | Queued note "Waiting to send" with box, also after reload; drains with day id on reconnect | Transient failure backs off as today |
| Refused queued reply | Server rejects the insert (e.g. 42501) | Row and note marked failed with Retry; day kept on the row | Accepted Retry shows the box |
| Day gone | `get_daily_day_by_id` raises P0002 (other pairing) | Note shows as ordinary note (`replyDay: null`), no re-fetch loop | Logged once, thread unaffected |
| Box read fails | Offline / network error | Keep any saved `replyDay`; unresolved stays without box until next successful read | No banner |
| Other couple's day | Insert naming a day of another pair | Refused by RLS (42501) | Queue marks it failed |
| Old saved copy / queue row | Entry without the new fields | Parses as today, no box | — |

</intent-contract>

## Code Map

- `supabase/migrations/20261128130000_love_notes_partner_only_insert.sql` -- policy to alter; new migration dated after it, e.g. `20261128140000_love_notes_reply_day.sql`.
- `supabase/migrations/20260924010000_love_notes_written_at.sql:77-99` -- the current `love_notes_visible` block (security_invoker, `select n.*`, comment, revoke/grant) to copy verbatim when recreating.
- `supabase/migrations/20261105030000_daily_question_days_and_picks.sql:97-109` -- `couple_days` (`user_a < user_b`); `20261106010000_daily_question_day_by_id.sql:31-70` -- pair check (`least`/`greatest`), P0002 on a foreign day, grant style to copy.
- `supabase/migrations/20260221000001_fix_function_search_paths.sql:15-27` -- `is_scripture_session_member`, template for a `language sql stable security definer set search_path = ''` boolean helper.
- `supabase/tests/database/18_function_execute_grants.sql:29,103-116,226-231` -- `plan(33)`; FN-GRANT-008 literal list (insert `couple_day_in_pair, ` after `claim_love_note_upload, `); add FN-GRANT-025, plan 34.
- `supabase/tests/database/53_love_notes_partner_only.sql` -- inline helpers and two couples (Alice↔Bob, Dave↔Erin); home for the pair-check tests. Seed `daily_questions`/`couple_days` as `40_daily_question_gate.sql:124,1022-1024` does.
- `supabase/tests/database/17_love_note_removals.sql:132-139` (LNR-DB-005 view-vs-table columns) and `26_love_notes_and_users_policies.sql:23-31` (`policies_are`, name unchanged) -- must stay green; touch them only if needed, in the migration's commit.
- `src/api/dailyQuestionApi.ts:243` -- `fetchDailyDayById`; map a P0002 error to `AccountDataError('not-found', …)` (its one caller `dailyDaySlice.readDayById` only logs, so unaffected).
- `src/types/models.ts:17-41` -- `LoveNote`: add `couple_day_id?: string | null` and client-only `replyDay?: NoteReplyDay | null` (undefined = not resolved, null = server gives no day).
- `src/services/dbSchema.ts:148-157`, `src/services/noteQueue.ts:71-81` -- `StoredQueuedNote` gains optional `coupleDayId`, `replyDay`; `enqueueNote` writes them (explicit field list today); `setQueuedNoteFailed` spreads, keeps them.
- `src/stores/slices/notesSlice.ts` -- `insertNoteOnce` (421-450, payload type), `queuedToNote` (223-235), `SavedLoveNote`/`toSavedNote`/`parseSavedNote` (246-307, explicit lists; follow `written_at`'s optional pattern), `confirmOptimisticNote` (323, drops client fields: carry `replyDay` over), `saveNotesCopy` (470), `drainOnce` (625-717, payload + broadcast), `fetchNotes` (807; server rows replace notes: carry `replyDay` by id when `couple_day_id` matches), `fetchOlderNotes` (1054), `addNote` (1131), `sendNote` text path (1236-1287), `retryFailedMessage` re-enqueue (1527-1534).
- `src/stores/slices/authSlice.ts:181-187` -- `signedOutState()`: add the draft field to the notesSlice group.
- `src/api/validation/broadcastSchemas.ts:144-163` -- add `couple_day_id: UUIDSchema.nullable().optional()`; tests at `tests/unit/api/broadcastSchemas.test.ts:91-104` pattern.
- `src/components/DailyQuestion/DailyQuestion.tsx:467-475` -- the reveal block inside private `DayCard` (:325); add the button there, handler passed from `DailyQuestion` (:538), which reads `partnerName` (:554); `navigateNotes` in `navigationSlice.ts:351`.
- `src/components/love-notes/LoveNotes.tsx:276-291` -- reply bar goes between the thread wrapper and `<MessageInput />`; `partnerName` local state (:108).
- `src/components/love-notes/LoveNoteMessage.tsx:311-361` -- question box above `love-note-bubble`, aligned to the bubble's side; `MessageList.tsx:230-257` `calculateRowHeight` -- add the box's height when `replyDay` is set.
- Tests to extend/copy: `tests/unit/stores/notesSlice.offlineQueue.test.ts:373-442` and `notesSliceQueueFixture.ts`; `notesSlice.localCopy.test.ts` + `notesSliceCopyFixture.ts`; `tests/unit/services/noteQueue.test.ts`; `src/components/love-notes/__tests__/` + `loveNotesTestKit.ts`; `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx` + `tests/unit/stores/dailyQuestionFixture.ts` (`revealSnapshot`), `dailyQuestionViewMocks.ts`.
- E2E patterns: `tests/e2e/daily/daily-question-pick-and-reveal.spec.ts:35-60` (partner context, `resolveWorkerPairIds`, `clearPairDays`), `seedPairDays(admin, pair, [{ daysAgo: 0, picks: 'both' }])` (`tests/support/factories/daily-question.ts:150`), `dismissStreakUp` (`tests/support/helpers/streak-up.ts:19`), `goOffline` (`tests/support/helpers/offline.ts:13`), note cleanup `deleteSentNote`/`deleteOwnPairNotes` (`tests/support/helpers/love-notes.ts`), `tests/e2e/offline/love-notes-offline-send.spec.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `supabase/migrations/20261128140000_love_notes_reply_day.sql` -- add column `couple_day_id uuid null references public.couple_days(id) on delete set null` (+ index); create `public.couple_day_in_pair(couple_day_id uuid, from_user_id uuid, to_user_id uuid) returns boolean` (definer, `search_path = ''`, `exists` on `couple_days` with `least`/`greatest`), revoke from public, anon, grant to authenticated; `alter policy "love_notes_sender_to_partner_insert" … with check (<existing two clauses> and (couple_day_id is null or public.couple_day_in_pair(couple_day_id, from_user_id, to_user_id)))`; recreate `love_notes_visible` with its comment and grants -- AD-14.
- [x] `supabase/tests/database/53_love_notes_partner_only.sql`, `18_function_execute_grants.sql` -- own-day insert lives, null-day insert lives, other couple's day throws 42501, `with_check` names `couple_day_in_pair`; `has_column` on `love_notes_visible.couple_day_id`; FN-GRANT-008 list + FN-GRANT-025; bump plans -- the ticket's pgTAP verify.
- [x] `src/types/database.types.ts` -- `npm run db:types` against the local stack with the migration applied -- generated file.
- [x] `src/api/dailyQuestionApi.ts` -- P0002 → `AccountDataError('not-found')` in `fetchDailyDayById` -- lets notes tell "day gone" from a failed read.
- [x] `src/types/models.ts`, `src/services/dbSchema.ts`, `src/services/noteQueue.ts` -- new optional fields and `NoteReplyDay` type -- carry the day through queue and model.
- [x] `src/stores/slices/notesSlice.ts` -- `noteReplyDraft` state + `startNoteReply(draft)`/`stopNoteReply()`; text `sendNote` attaches the draft (`couple_day_id`, `replyDay`) to queue row and optimistic note, then clears the draft; `drainOnce`/retry send `couple_day_id`; carry `replyDay` through confirm, fetch, older pages; resolve unresolved days with `fetchDailyDayById` (one read per distinct day id in flight, session-checked, `not-found` → `replyDay: null`, other failure → leave as is) after `fetchNotes`, `fetchOlderNotes` and `addNote`; save `couple_day_id`/`reply_day` in the copy -- R2, R3.
- [x] `src/stores/slices/authSlice.ts` -- `noteReplyDraft: null` in `signedOutState()` -- Requirement 4.
- [x] `src/api/validation/broadcastSchemas.ts` -- keep `couple_day_id` -- live copy keeps its box.
- [x] `src/components/DailyQuestion/DailyQuestion.tsx` -- full-width "Reply in Love Notes" button (`data-testid="daily-reply"`) as the reveal card's only action; tap → `startNoteReply` from the shown snapshot, then `navigateNotes()` -- R1.
- [x] `src/components/love-notes/NoteReplyBar.tsx` (new), `LoveNotes.tsx` -- bar above the composer while a draft exists: "Replying to today's question", question, chips "You: X" / "<partner>: Y", X (`aria-label="Stop replying to the question"`, 44px) → `stopNoteReply` -- R1.
- [x] `src/components/love-notes/NoteReplyBox.tsx` (new), `LoveNoteMessage.tsx`, `MessageList.tsx` -- box above the bubble when `replyDay` is set: "Daily question · Nov 5" (`parseEventDate`), question, both pick chips from the reader's side; row height includes it -- R2.
- [x] Unit/component tests (broadcastSchemas, noteQueue, notesSlice send/drain/refused-retry/copy round-trip/resolve not-found and failure, signedOutState clears draft, DailyQuestion reveal button, NoteReplyBar X, LoveNoteMessage box / no box) -- I/O matrix.
- [x] `tests/e2e/notes/love-notes-reply.spec.ts` (new) -- two partners, today's day seeded `both`: Reply on the reveal, bar with question and both picks, X → ordinary note on both sides, bar survives a view change and is gone after reload, reply shows the box on both sides live and after reload (picks named per side), a second reply to the day shows the full box, boxes shown offline after a load, an offline reply shows waiting with its box and arrives with it after reconnect -- the ticket's Playwright verify.

**Acceptance Criteria:**
- Given both partners picked today, when Daily shows the reveal, then "Reply in Love Notes" is the card's one action at full width, and tapping it opens Love Notes with the bar.
- Given a reply was sent, when either partner views Love Notes live, after reload, or offline after a load, then the note shows the box with date, question and both picks named from that reader's side.
- Given a queued reply the server refuses, when the queue sends it, then it is marked failed with Retry, and an accepted Retry shows the box.
- Given a signed-in partner, when they insert a note naming another couple's day, then it is refused, while their own day or no day inserts.
- Given the reply bar shows, when the person signs out (store `discardAccountState`), then the draft is gone, so no bar shows after signing back in (proved in a unit test: an E2E sign-out of a pooled account would revoke sessions other workers share).

## Implementation Notes

- 2026-11-28: Built by the step-03 subagent; files as in the plan, plus `src/services/noteReply.ts` (snapshot → box/draft, question line, "Nov 5" date) shared by the bar, the box, the slice and Daily.
- The new migration was applied to the shared local stack with `supabase migration up` (no reset) to run pgTAP, regenerate types and run E2E.
- `fetchDailyDayById` now maps P0002 to `AccountDataError('not-found')`; a missing pick in a snapshot leaves the note unresolved (re-read on the next load) rather than showing half a box.
- Offline, `getPartnerDisplayName()` fails and Love Notes shows "Partner"; the bar and boxes fall back to the store's `partner.displayName` (`replyPartnerName` in `LoveNotes.tsx`/`MessageList.tsx`). Found by the E2E offline leg. The thread's own sender names still show "Partner" offline, as before.
- `MessageList.calculateRowHeight` budgets 108px for a box (128px when the question line is over 30 characters); chips truncate so the box keeps a fixed height.
- `signOutClearsAccountState.test.ts` lists `noteReplyDraft` in its exact expected-reset list.

## Plan Change Log

## Review Triage Log

### 2026-11-28 — Review pass
- verdicts: 6 findings — high 0, medium 2, low 3, false 1, maybe-false 0
- findings:
  - `[medium]` `[patch]` The reply bar sat outside the element `useComposerClearance` measures, so the iOS shell's update toast (bottom at `--composer-clearance`) covered the bar and its X — fixed: `NoteReplyBar` now renders inside `MessageInput`'s measured `message-composer` element; bar tests moved to `MessageInput.test.tsx`, `LoveNotes.replyBar.test.tsx` checks the name handed to the composer.
  - `[low]` `[patch]` `calculateRowHeight` budgeted 108px for a question of 30 characters or fewer, which can wrap at narrow widths (side-column dock) and overflow its row by about 14px — fixed: every box is budgeted at the `line-clamp-2` maximum (`REPLY_BOX_HEIGHT` 128).
  - `[low]` `[patch]` The `replyPartnerName` block was inserted between the avatar-initial comment and the `partnerInitial` line it explains — fixed: block moved above that comment.
  - `[medium]` `[patch]` The [P1] E2E offline leg never reloaded, so the boxes it asserted came from memory and the saved copy's `reply_day` and the queued row's `replyDay` were never exercised in a browser — fixed: the test reloads while offline (as `love-notes-offline-copy.spec.ts` does) and asserts the sent reply's box and the queued reply's box with "Waiting to send", then reconnects with the existing arrival checks.
  - `[false]` `[reject]` A "day gone" answer is logged only in development (`logger.debug`), against the matrix's "Logged once" — refuted: it is logged once through the app's `logger`, the case is a normal outcome by the owner's 2026-11-28 decision (shown as an ordinary note), and nothing consumes a production log of it.
  - `[low]` `[patch]` `couple_day_in_pair` is an RPC `authenticated` can call with any two user ids, answering pair membership for pairs the caller is not in (day ids are random uuids, so impact is small) — fixed: the helper also requires `(select auth.uid())` to be one of the two users; LNP2-DB-016 proves a third user gets false; the policy's result is unchanged.

### 2026-11-28 — Review pass (follow-up)
- verdicts: 5 findings — high 0, medium 3, low 2, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` A box filled in after its note shows (a live reply, or a first load with no saved copy) grows the row by 128px with the same note ids, so `MessageList`'s scroll effect returned early and a reader at the end lost the reply's bubble below the fold with no "New message" button — fixed: the effect now scrolls a reader at the end back to it when a known note gains its box (`gainedReplyBox`); two tests in `MessageList.openAtEnd.test.tsx` (stays at the end; a reader scrolled up is left alone), the first fails without the fix.
  - `[low]` `[patch]` `fetchNotes` carried boxes over by note id only, so a refresh that brought a still-sending reply's row (uuid id, `idempotency_key` = the tempId) dropped the sender's box until a day read succeeded — fixed: the carry-over also matches the row's `idempotency_key`; test "a refresh that brings a still-sending reply's row keeps its box, with no read" fails without it.
  - `[medium]` `[patch]` The "read answered after sign-out writes nothing" test emptied `notes` before releasing the read, so it passed with the session re-check in `resolveReplyDays` removed — fixed: the next session holds a note naming the same day and the test asserts it stays unresolved and no copy is written; it fails with the re-check removed.
  - `[medium]` `[patch]` The [P1] E2E leg took only the sender offline, so AC 2's "either partner … offline after a load" was never run for the partner, whose box comes from `get_daily_day_by_id` and the saved `reply_day` — fixed: the partner waits for `reply_day` in the saved copy, reloads with the thread and the day read aborted, goes offline and shows the box from the copy, then rejoins the live feed.
  - `[low]` `[patch]` The picture-note test wrote fake `createObjectURL`/`revokeObjectURL` onto the real `URL` class, which `vi.unstubAllGlobals()` does not undo — fixed: `vi.spyOn` on both, restored by the file's `vi.restoreAllMocks()`.

## Design Notes

- Draft shape (reader-relative, built from Daily's snapshot): `{ dayId, day, question: { this, that }, myChoice, partnerChoice }`. `NoteReplyDay` is the same minus `dayId`; the sender's optimistic note copies it, so the box shows at once, offline included. The partner's copy comes from their own `get_daily_day_by_id` read, so "You" is always the reader.
- Per-note `replyDay` rather than a separate per-day map: the copy is already a list of notes and every renderer has the note. Carry over is safe because a both-picked day's question and picks never change.
- Chip colours follow the mock-up (own: pink tint, partner: violet tint; box: white card, orange label) using the app's existing Tailwind tokens; match surrounding style by hand, no `prettier --write`.
- Bar label "Replying to today's question": the reveal only shows the device date's day.

## Verification

**Commands:**
- `supabase test db` -- expected: all pgTAP files pass, 17/18/26/53 included.
- `npm run db:types && git diff --exit-code src/types/database.types.ts` (after committing the regenerated file) -- expected: no diff.
- `npm run typecheck && npm run lint && npm run test:unit` -- expected: green.
- `npx playwright test tests/e2e/notes/love-notes-reply.spec.ts tests/e2e/notes/love-notes.spec.ts tests/e2e/notes/love-notes-realtime.spec.ts tests/e2e/offline/love-notes-offline-send.spec.ts tests/e2e/offline/love-notes-offline-copy.spec.ts tests/e2e/daily/daily-question-pick-and-reveal.spec.ts` -- expected: green, one Playwright run at a time.

## Auto Run Result

Status: built

**Summary:** The reveal's one action is a full-width "Reply in Love Notes" button that opens Love Notes with a reply bar (today's question, "You: X" and the partner's pick, X to stop). A text note sent with the bar stores `love_notes.couple_day_id` (pair-checked in the partner-only insert policy through the definer helper `couple_day_in_pair`), and every note naming a day shows a question box ("Daily question · Nov 5", the question, both picks from the reader's side) read through `get_daily_day_by_id`, kept in the `love-notes` copy and on queued rows for offline, and carried on the live broadcast. A day the server no longer gives the reader shows an ordinary note. This follow-up pass keeps a reader at the end of the thread when a box fills in, keeps the sender's box through a refresh that lands mid-send, and tightens two tests and the E2E offline leg.

**Files changed:**
- `supabase/migrations/20261128140000_love_notes_reply_day.sql` — column, index, `couple_day_in_pair`, altered insert policy, recreated `love_notes_visible`.
- `supabase/tests/database/53_love_notes_partner_only.sql`, `18_function_execute_grants.sql` — pair-check, view-column and grant tests.
- `src/types/database.types.ts` — regenerated with `npm run db:types`.
- `src/api/dailyQuestionApi.ts` — P0002 from `get_daily_day_by_id` is `not-found`.
- `src/api/validation/broadcastSchemas.ts` — keeps `couple_day_id`.
- `src/types/models.ts`, `src/services/dbSchema.ts`, `src/services/noteQueue.ts` — reply day on the note and queue row.
- `src/services/noteReply.ts` (new) — snapshot to box/draft, question line, date.
- `src/stores/slices/notesSlice.ts` — draft state and actions, send/drain/retry with the day, box carry-over (by id or send key) and resolution, copy fields.
- `src/stores/slices/authSlice.ts` — draft reset on sign-out.
- `src/components/DailyQuestion/DailyQuestion.tsx` — the Reply button.
- `src/components/love-notes/NoteReplyBar.tsx`, `NoteReplyBox.tsx` (new), `MessageInput.tsx`, `LoveNotes.tsx`, `LoveNoteMessage.tsx`, `MessageList.tsx` — bar in the composer, box above the bubble, row height, end kept in view when a box fills in.
- Tests: `tests/unit/stores/notesSlice.reply.test.ts` (new), `tests/unit/services/noteReply.test.ts` (new), `noteQueue.test.ts`, `broadcastSchemas.test.ts`, `dailyQuestionApi.test.ts`, `signOutClearsAccountState.test.ts`, `notesSliceQueueFixture.ts`, `DailyQuestion.test.tsx`, `MessageInput.test.tsx`, `MessageList.openAtEnd.test.tsx`, `NoteReply.test.tsx` and `LoveNotes.replyBar.test.tsx` (new), `tests/e2e/notes/love-notes-reply.spec.ts` (new).

**Review findings:** First pass: 6 from the quick lens; 5 patched (medium 2, low 3), 0 deferred, 1 rejected (false: the "day gone" log is the app's `logger` and the case is a normal outcome by owner decision). Follow-up pass: 5 from the quick lens; 5 patched (medium 3, low 2), 0 deferred from findings, 0 rejected. One residual risk (a one-line box's extra row space) is filed in `deferred`.

**Follow-up review recommendation:** false — this follow-up pass patched no `high` (patched: medium 3, low 2), so the work has converged.

**Verification:** `supabase test db` — PASS (40 files, 1259 tests); `npm run db:types` — exit 0, no diff to the committed file; `npm run typecheck` — exit 0; `npm run lint` — exit 0; `npm run test:unit` — 287 files, 5648 tests passed; `npx playwright test` on the six specs in `## Verification` — 13 passed. Each new or rewritten unit test was run once with its fix removed and failed.

**Residual risks:** `MessageList` row heights remain estimates: every box is budgeted at its two-line height, so a one-line box leaves a little extra space (filed in `deferred`). A snapshot with a pick missing stays unresolved and is read again on each load; not reachable for a replied-to day, since replies start only from a both-picked reveal, so it is not a defect and is not filed.
