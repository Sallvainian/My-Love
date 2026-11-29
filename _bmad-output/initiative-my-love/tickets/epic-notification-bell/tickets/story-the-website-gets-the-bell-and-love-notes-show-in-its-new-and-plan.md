---
title: 'The website gets the bell, and love notes show in its New and Old list'
type: feature
ticket: '1'
created: '2026-11-29'
status: done
baseline_revision: '593f58bac73d4412f0daa5fcfaff15b1de9685b0'
route: full
route_source: auto
risk: high
review: thorough
review_source: pinned
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - '{project-root}/_bmad-output/initiative-my-love/ux-live-update-prompt/DESIGN.md'
  - '{project-root}/_bmad-output/initiative-my-love/ux-live-update-prompt/EXPERIENCE.md'
  - '{project-root}/_bmad-output/initiative-my-love/tickets/epic-notification-bell/tickets/story-the-website-gets-the-bell-and-love-notes-show-in-its-new-and.md'
warnings: [oversized]
deferred:
  - summary: >-
      A device clock set ahead marks love notes sent in the gap as read when an offline visit to Love Notes is sent later.
    evidence: |-
      An offline visit is kept with the device clock (`bell-pending-reads`) and sent as `p_seen_at` once online, so a note sent after the visit stays unread (epic 12, owner decision on offline opening). `mark_notifications_read` clamps `p_seen_at` to the server's now(), which stops a clock set into the future from reading notes that do not exist yet, but a clock running N minutes ahead still reads every note the partner sent in the N minutes after the visit's real moment. Those lines go to Old, read, without the person having opened them. Needs a wrong device clock and a note inside the gap. A fix would stamp the visit with an estimate of the server clock (the offset seen on the last server answer). The Love Notes marker and the badge keep the server clock and are unaffected.
    location: >-
      src/stores/slices/notificationsSlice.ts (markBellKindRead, sendPendingReads); supabase/migrations/20261129000000_notification_history.sql (mark_notifications_read, v_cutoff)
    severity: low
  - summary: >-
      AGENTS.md still calls the header bell native-only and lists neither the bell-lines nor the bell-pending-reads local-copy kind.
    evidence: |-
      Story 12.1 put the bell on every surface, but the "Maintained by hand" paragraph on the iOS shell still says "the header's native-only `Navigation/NotificationsBell.tsx`", and the data-model paragraph lists every local-copy kind without `bell-lines` (server answers of `get_notification_lines`) or `bell-pending-reads` (an offline visit's moment, kept until `mark_notifications_read` succeeds), and still says `daily-write-declined` and `daily-celebrated` are "the two kinds the server never fills" (`bell-pending-reads` is a third). An agent writing data-layer or bell code reads these as fact. The fix edits agent-context files, so it is deferred (follow-up review, blind hunter).
    location: >-
      AGENTS.md (Maintained by hand: the data-model paragraph and the native iOS shell paragraph)
    severity: medium
  - summary: >-
      public.notifications has no index on love_note_id or partner_id, so a love-note or account delete scans the table for its cascade.
    evidence: |-
      Both foreign keys cascade (`love_note_id` to love_notes, `partner_id` to auth.users), and the only indexes lead with `user_id` (`notifications_one_per_note (user_id, kind, love_note_id)`, `notifications_user_read_idx (user_id, read_at)`). Each love-note delete and each account delete therefore scans `notifications`. With two accounts the cost is nil today; Supabase's unindexed-foreign-key advisor will list both. Fix: a forward migration adding `(love_note_id)` and `(partner_id)` indexes.
    location: >-
      supabase/migrations/20261129000000_notification_history.sql:49-62
    severity: low
  - summary: >-
      Bell items from an earlier partner are never read, trimmed or deleted, so every re-pairing leaves rows nothing shows or removes.
    evidence: |-
      `mark_notifications_read` marks and trims only `partner_id = get_my_partner_id()`, and `get_notification_lines` shows only the current partner's items (NOTIF-030 pins both). Items an earlier partner caused stay until that note or that account is deleted (the cascades). Growth is bounded by the notes an old partner sent and needs a re-pairing, so it is rare. A fix would trim or delete another pairing's items, which changes the planned decision that a same-partner re-link shows that partner's earlier lines again.
    location: >-
      supabase/migrations/20261129000000_notification_history.sql (mark_notifications_read, the trim delete)
    severity: low
  - summary: >-
      A device clock set behind leaves love notes the person saw during an offline visit unread once the visit is sent.
    evidence: |-
      The mirror of DW-579. An offline visit, or an online one whose call failed, is kept with the device clock (`visitedAt` in `markBellKindRead`) and sent as `p_seen_at`; the server marks items with `created_at <= p_seen_at`. With the device N minutes behind, every note created in the N minutes before the visit's real moment stays unread on every device, though the person had Love Notes open. The online path sends no `p_seen_at` and is unaffected. Shares DW-579's fix: stamp the visit with an estimate of the server clock (follow-up review, edge-case hunter).
    location: >-
      src/stores/slices/notificationsSlice.ts (markBellKindRead visitedAt); supabase/migrations/20261129000000_notification_history.sql (mark_notifications_read, v_cutoff)
    severity: low
  - summary: >-
      Until the partner lookup answers, the bell shows every saved line, so an earlier partner's lines can show at an offline start.
    evidence: |-
      `bellLinesForPartner` returns the account's saved lines unfiltered while `partnerKnown` is false. The `bell-lines` copy is keyed by account and replaced by each server answer (which holds only the current partner's lines, or none when unlinked), so it holds an earlier partner's lines only when the unlink or re-link happened on another device and this device has not read since. Starting this device offline then shows those lines until the partner is known. Story R11 reads strictly as "only lines for the current partner". Rare: needs a pairing change on another device and an offline start here.
    location: >-
      src/stores/slices/notificationsSlice.ts (bellLinesForPartner); src/components/Navigation/NotificationsBell.tsx
    severity: low
---

<intent-contract>

## Intent

**Problem:** The header bell exists only in the iPhone app and lists only "Update now". Epic 12 makes it the one notification history on every surface; this story builds the history (server, per account), the New/Old list, the read rules, and its first kind of line, a partner's love note (story R1-R13).

**Approach:** A new `public.notifications` table holds one item per love note received, inserted by an AFTER INSERT trigger on `love_notes` (AD-10: same insert as the push). Two RPCs group items into lines (`get_notification_lines`) and mark a kind read up to a moment (`mark_notifications_read`), which also trims Old to 50 read lines. The client keeps the lines in `notificationsSlice` with a local copy, re-reads on start, on `online`, and on a new `notifications_changed` poke on the partner channel; Love Notes visits mark the kind read, an offline visit is saved and sent with its own time. The bell renders on the website too, with New/Old tabs.

## Boundaries & Constraints

**Always:**
- Risk is `high` (raised from the ticket's medium): the trigger sits in the love-note insert path, so a fault there stops notes from sending, and the trim deletes server rows.
- The trigger inserts with `on conflict do nothing` and never fails for a valid note; the push trigger (`notify_love_note_push`) and its order are untouched.
- RLS enabled in the creating migration; clients get `select` on their own rows only (`user_id = (select auth.uid())`, `to authenticated`); no client insert/update/delete. Both RPCs are `security definer`, `set search_path = ''`, check `auth.uid()`, scope to `public.get_my_partner_id()`; execute revoked from `public, anon` and granted to `authenticated`.
- `mark_notifications_read(p_kind text, p_seen_at timestamptz default null)`: marks the caller's unread items of `p_kind` from the current partner with `created_at <= least(coalesce(p_seen_at, now()), now())`, all with one `read_at = now()` and one new `read_batch` uuid; then deletes the current partner's read items outside the 50 newest batches. Unread items are never deleted.
- Lines: unread items group by kind and partner into one New line (count, latest time); read items group by `read_batch` into one Old line each, newest first, at most 50. Each line carries `partner_id` and the partner's `display_name`.
- Every async slice action captures `{ userId, authSessionVersion }` and re-checks before `set()` and before each copy write; new state fields go in `signedOutState()` and `EXPECTED_RESET` in the same commit.
- Broadcast poke only through `sendEphemeralBroadcast` / the refcounted registry (`announceNotificationsChanged`, mirroring `announceDatesChanged`); the existing `love-notes:<id>` `new_message` broadcast is sent first, unchanged.
- Copy from the story: "{partner} sent you a love note", "{partner} sent you {n} love notes"; no exclamation mark.
- Touch floor: the bell, each tab and each line at least 44px tall.

**Never:**
- Never change `mark_love_notes_read`, `unread_love_note_count`, the love-note push or its badge (epic-push-notifications R5), the bell's size/colours/dot (story 5), or Settings.
- Never add a dock dot or number.
- Never add other kinds of line (story 12.2), the pinned Daily line (story 12.3) or the late-answer line (story 12.4); no per-line read RPC (date lines, story 12.2).
- Never call `supabase.channel()` directly, add a table to the `supabase_realtime` publication, hand-edit `database.types.ts`, or run the whole Playwright suite.
- Never show "Update now" on the website or move it to Old.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| First note | partner sends 1 note, receiver on Home | New: "{partner} sent you a love note" with red dot; bell dot on; no reload | poke lost: next start/online/re-join re-reads |
| Batch | 3 unread notes | one New line "… 3 love notes" | — |
| Open list | open, switch tabs, close | both dots stay | — |
| Tap | tap the love-note line | list closes, Love Notes opens, line in Old, bell dot gone if nothing unread | RPC fails: line stays unread, logged |
| Dock/push visit | open Love Notes not via bell | every love-note line read | — |
| Offline visit | visit at T offline, note at T+1, back online | items ≤ T read on server; T+1 stays unread | pending visit kept until a mark succeeds |
| Second batch | read "3", 3 more arrive and are read | Old: two lines of 3 | — |
| Trim | 50 read lines, another read | oldest batch deleted, 50 remain; unread kept | — |
| Account switch / new partner | other account or old pairing's items | not shown | copy lines tagged with partner; hidden when it differs from the known partner |
| Sign-out | online or offline | lines and pending visit gone from the device | — |
| Update ready (shell) | `status.state === 'ready'` | "Update now" first in New; never in Old; website never | — |

</intent-contract>

## Code Map

- `supabase/migrations/20261101000000_love_notes_read_markers.sql` -- template for header comment, RLS, grants and a security-definer RPC.
- `supabase/migrations/20261031000000_push_devices.sql:159-216` -- `love_notes_push_after_insert`; the new trigger sits beside it, does not replace it.
- `supabase/tests/database/18_function_execute_grants.sql:105-116` -- FN-GRANT-008 exact list of authenticated RPCs: add both new names in alphabetical order.
- `supabase/tests/database/37_love_notes_read_markers.sql` -- pgTAP pattern (inline helpers, `policies_are`, grants).
- `src/services/loveNotesReadService.ts`, `src/hooks/useLoveNotesReadMarker.ts` -- where Love Notes marks read (mount, visible, newest partner note, push, online); add the bell's mark next to `markLoveNotesRead`, leaving it unchanged.
- `src/stores/slices/notificationsSlice.ts` -- extend with the bell's lines (keeps the slice count at 17); `profileSlice.ts:95-149` is the load/re-check/copy pattern.
- `src/services/localCopy.ts` -- `registerLocalCopy`, `readLocalCopy`, `writeLocalCopy`, `deleteLocalCopy`; sign-out's `deleteAccountCopies` already removes every kind.
- `src/stores/slices/authSlice.ts:156-290` + `tests/unit/stores/signOutClearsAccountState.test.ts:59` -- `signedOutState()` and `EXPECTED_RESET`.
- `src/api/validation/broadcastSchemas.ts:38-66,300-330` -- add `NOTIFICATIONS_CHANGED_EVENT` to `PARTNER_EVENTS`, `PartnerEvent`, `parsePartnerEvent` (empty payload, like `dates_changed`).
- `src/api/moodSyncService.ts:770-822,1153-1160` -- dispatch case and `announceNotificationsChanged`, a copy of `announceDatesChanged`.
- `src/hooks/useDatesChangedListener.ts` + `src/App.tsx:555-556` -- the listener to copy and where App mounts it.
- `src/stores/slices/notesSlice.ts:843,1687,1916` -- the three `new_message` broadcasts; poke the partner after each.
- `src/components/Navigation/AppNavigation.tsx:154-158` -- drop the native gate so the bell renders everywhere; keep the column-form spacer and gear.
- `src/components/Navigation/NotificationsBell.tsx` -- list, tabs, lines, dot; keep the portal, catcher, view-change and background close.
- `src/components/Navigation/__tests__/AppNavigation.test.tsx:106` -- "no bell on the website" becomes "bell on the website" (R1 reverses it; say so in the commit).
- `tests/support/harnesses/auth-bootstrap-notification-order.tsx:14-270`, `tests/e2e/auth/login.spec.ts:110-145` -- stub the new refresher and its RPC.
- `tests/e2e/notes/love-notes-realtime.spec.ts:68`, `love-notes-picture-only.spec.ts`, `love-notes-reply.spec.ts` -- they wait on `/realtime/v1/api/broadcast/`; confirm the added poke does not satisfy their wait in place of the note's broadcast.
- `tests/e2e/notes/love-notes-read-marker.spec.ts`, `tests/support/fixtures/auth.ts` (`partnerUserIdentifier`), `tests/support/helpers/{events,reads,navigation,offline,local-copy}.ts` -- pieces for the new spec.

## Tasks & Acceptance

**Execution:**
- [x] `supabase/migrations/20261129000000_notification_history.sql` -- table `notifications(id, user_id, partner_id, kind check in ('love_note'), love_note_id references love_notes on delete cascade, created_at, read_at, read_batch)`, unique `(user_id, kind, love_note_id)`, index `(user_id, read_at)`; RLS, select policy, revokes; trigger `love_notes_notification_after_insert`; `get_notification_lines()` and `mark_notifications_read()` per Always -- server history and read rules.
- [x] `supabase/tests/database/54_notification_history.sql` + `18_function_execute_grants.sql` -- pgTAP: RLS on, exact policies, no client writes, trigger adds/groups, a partner-skipped item hidden, mark respects `p_seen_at` and clamps to now, separate batches, trim keeps 50 and every unread, grants -- proves the server rules.
- [x] `src/types/database.types.ts` -- regenerate with `npm run db:types` after `supabase migration up` on the shared stack -- typed RPCs.
- [x] `src/services/notificationHistoryService.ts` -- `fetchNotificationLines()` (throws on error) and `markNotificationsRead(kind, seenAt?)` -- the API layer.
- [x] `src/stores/slices/notificationsSlice.ts` -- `bellLines`, `loadBellLines()` (copy first, then server; kind `bell-lines`), `markBellKindRead(kind)` (online: RPC then re-read; offline: save device time in kind `bell-pending-reads`), the refresher sends any pending read before reading; fields in `signedOutState()` and `EXPECTED_RESET`.
- [x] `src/api/validation/broadcastSchemas.ts`, `src/api/moodSyncService.ts`, `src/stores/slices/notesSlice.ts` -- `notifications_changed` event, `announceNotificationsChanged`, poke after each note broadcast.
- [x] `src/hooks/useBellListener.ts`, `src/App.tsx` -- app-wide listener: poke re-reads lines; re-join re-reads; mounted next to `useDatesChangedListener`.
- [x] `src/hooks/useLoveNotesReadMarker.ts` -- every mark also calls `markBellKindRead('love_note')`.
- [x] `src/components/Navigation/NotificationsBell.tsx`, `AppNavigation.tsx` -- bell everywhere with header; dot while update ready or any unread line; centred New/Old tabs, opens on New; New = "Update now" (shell) then unread lines; Old = read lines; line = tint tile with heart glyph, text, red dot when unread; tap closes and `setView('notes')`; list `w-max`, min `min(320px, avail)`, max avail, so lines show whole and wrap only past the screen; empty New "No new notifications", empty Old "No earlier notifications".
- [x] Unit tests: `NotificationsBell.test.tsx`, `AppNavigation.test.tsx`, slice test, listener test, `broadcastSchemas`/`moodSyncService` cases -- cover the matrix's client rows.
- [x] `tests/support/harnesses/auth-bootstrap-notification-order.tsx`, `tests/e2e/auth/login.spec.ts` -- stub the new kind and `get_notification_lines`.
- [x] `tests/e2e/notes/notification-bell.spec.ts` -- two partner contexts: live line on Home with both dots; open/tab/close keeps dots; tap opens Love Notes, line in Old, dots gone; a second context of the receiver shows it read after a reload; dock visit reads; offline visit then later note; 51st read line drops the oldest (seed via `supabaseAsUser` RPC); sign-out leaves no `bell-lines` copy and no lines.
- [x] `_bmad-output/initiative-my-love/ux-live-update-prompt/DESIGN.md`, `EXPERIENCE.md` -- replace "no unread mark"/"dot only while an update waits"/"website gets none" with the history model, tabs, line, empty strings, width rule (epic decision: story 1's builder updates them).

**Acceptance Criteria:**
- Given a signed-in website user on Home, when the partner sends a love note, then New shows "{partner} sent you a love note" with a red dot and the bell has its red dot without a reload, and both are there after a reload.
- Given an unread love-note line, when the user taps it, then Love Notes opens, the line is in Old without a dot, and the bell's dot is gone.
- Given unread lines on two devices, when one opens Love Notes from the dock, then the other shows them in Old after a refresh.
- Given the user signs out, when the device is inspected, then no line and no pending read of that account remain.

## Implementation Notes

- Built by the full-route subagent; migration `20261129000000_notification_history.sql` applied to the shared local stack and `database.types.ts` regenerated with `npm run db:types` (additions only).
- The love-note trigger swallows every error with `raise warning`, so a fault in the history never stops a note from sending (risk high: the note insert path).
- `mark_notifications_read` stamps `read_at` with `clock_timestamp()` rather than `now()`, so two marks in one transaction stay two ordered batches (pgTAP needs it; production behaves the same).
- The poke is sent after each of the three `new_message` broadcasts in `notesSlice`, fire-and-forget after review (was awaited).
- An offline visit shows the kind's lines read on this screen at once (only once the lines are loaded) and never writes the `bell-lines` copy; the kept visit goes to the server first on the next online read.
- `useBellListener` re-reads on start and `online` (through the local-copy refresher), on a poke, on a Realtime re-join and on a return to the front (throttled by `FOREGROUND_REREAD_GAP_MS`).
- New/Old empty strings: "No new notifications" and "No earlier notifications"; lines show no time; DESIGN.md and EXPERIENCE.md updated to the history model.
- The offline E2E opens Love Notes online first so its lazy chunk is cached; the dev server cannot load it offline.
- The implementer ran `supabase db reset --local` twice on the shared stack during the review fixes (to prove the clamp test fails without the clamp); the stack was left with every migration applied and `supabase test db` green, and Playwright global setup re-provisioned the pool accounts.
- The implementer wrote DW-579 straight into the ledger; under bmad-loop it was moved to this plan's `deferred` list instead and the ledger edit reverted.

## Plan Change Log

## Review Triage Log

### 2026-11-29 — Review pass
- verdicts: 10 findings — high 0, medium 5, low 5, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` NOTIF-019 never tests the clamp to now(): both items predate p_seen_at — added a future item marked with a future p_seen_at, NOTIF-019b asserts it stays unread; removing `least(..., now())` now fails 019, 019b, 021, 029.
  - `[medium]` `[patch]` offline `markBellKindRead` before the lines load writes `[]` over the saved copy (and writes non-server lines into it) — the branch now changes state only when `bellLinesLoaded`, never writes the copy; doc comment fixed; slice tests added.
  - `[low]` `[patch]` `clearPendingRead` deletes every kind's kept visit — now removes only the sent kind and deletes the copy when the map is empty.
  - `[medium]` `[patch]` the picture and retry pokes have no test — two tests in `notesSlice.reply.test.ts` assert the poke follows the note broadcast.
  - `[medium]` `[patch]` sends wait on the best-effort poke (composer, queue drain, retry) — the three calls are `void`, after the awaited `new_message`; checked against the plan's one exposure (offline visit clock), which this does not widen.
  - `[medium]` `[patch]` `useBellListener` lacks the return-to-front re-read its source hook has, so a poke missed in the background shows late — added the throttled `visibilitychange` re-read reusing `FOREGROUND_REREAD_GAP_MS`, with tests; widens no exposure the plan names.
  - `[low]` `[patch]` extra blank line in `useLoveNotesReadMarker.ts` — removed.
  - `[low]` `[patch]` `SNAPSHOT_EVENTS` comment names three events but says "neither", and overruns the width — reworded and rewrapped.
  - `[low]` `[patch]` pgTAP comment before NOTIF-025 says 2 items, code inserts 1 — corrected.
  - `[low]` `[patch]` DW-579 written to the ledger while the plan says `deferred: []` — under bmad-loop the plan's `deferred` list is the filing route: ledger edit reverted, entry moved to `deferred`.
- Own checks: no `eslint-disable` added. Rewritten assertions: `AppNavigation.test.tsx` "no bell on the website" and the column form's "no header button" flip because R1 puts the bell there (kept the slot, size and spacer checks); notesSlice and partner-event tests filter broadcasts to `new_message` because of the added poke, which a new test covers in order. Both reasons go in the commit message.

### 2026-11-29 — Review pass
- verdicts: 32 findings — high 0, medium 6, low 12, false 14, maybe-false 0
- findings:
  - `[medium]` `[defer]` AGENTS.md calls the bell native-only and lists neither new local-copy kind — confirmed at the iOS shell and data-model paragraphs; the fix edits agent-context files, so it is in `deferred`.
  - `[medium]` `[patch]` an offline visit is undone by an offline reload: the saved copy loads without the kept visit (group G1 with the edge-case cold-start and failed-send rows) — `loadBellLines` and `readBellLines` now show every kept visit on the lines they set (`withKeptVisits`/`showVisit`), the copy still holds server answers only; two slice tests.
  - `[low]` `[defer]` no index on `notifications.love_note_id` or `partner_id` for their cascades — confirmed; nil cost on a two-account table, fix is a new migration with two indexes; in `deferred` as rare but real.
  - `[medium]` `[patch]` no test that a failing history insert still lets a note through (group G2 with the verification-gap row) — NOTIF-037/038 add a `check (false) not valid` constraint, `lives_ok` a love-note insert, assert the note committed with no item; plan 37 → 39.
  - `[false]` `[reject]` AC3 (dock visit, other session after refresh) has no end-to-end test — E2E-003 proves a dock visit reads the server item and E2E-002 proves another session shows a server-read item in Old after a reload; the read is one server row either way, so the AC is shown at the page.
  - `[false]` `[reject]` the added poke can satisfy the realtime specs' broadcast waits, and love-notes-reply never ran — `love-notes-realtime.spec.ts` matches the `love-notes:<id>` topic path, the poke goes to `mood-updates:<id>`; the first pass ran love-notes-reply (22 passed) and this pass ran it again.
  - `[false]` `[reject]` a line tap marks twice and can split one visit into two Old lines — the second mark reads only notes that arrived after the first batch, which is R13's own rule (each read batch its own line); no wrong line results.
  - `[low]` `[patch]` `'love_note'` is checked by hand in three places with different unknown-kind handling — `isNotificationKind` is exported from the service and used by `isBellLine` and `parsePendingReads` (which now keeps every known kind).
  - `[low]` `[defer]` an earlier partner's items are never read, trimmed or deleted — confirmed (NOTIF-030); needs a re-pairing; in `deferred`.
  - `[low]` `[reject]` a queue drain of N notes sends N pokes and the receiver reads N times — real, but each is one small serialized RPC with no visible effect, a drain of many notes while the partner has the app open is uncommon, and coalescing adds a timer and a branch.
  - `[false]` `[reject]` the migration says every object is new without a hosted check — read the hosted catalog read-only: `public` has no `notifications` table (the old one was dropped by 20260923010000).
  - `[low]` `[patch]` EXPERIENCE.md's "It changes two things" lost its subject, and DESIGN.md's `line-text.fontWeight` holds prose — the epic-12 sentences moved after the two changes, and the token is `'600'` with `note: 400 once the line is read`; the unchanged mocks are stated in the spine, which wins over them.
  - `[false]` `[reject]` E2E-002's dot check before the second session's reload asserts what R7 does not require — it is the precondition that makes the reload the thing that clears the dot.
  - `[low]` `[patch]` `markBellKindRead` marks with no session re-check after `sendPendingReads`, so a session change there marks the next account's lines — `if (!isCurrent()) return;` before `markNotificationsRead`; a slice test fails without it.
  - `[medium]` `[patch]` an offline cold start onto Love Notes marks before the copy loads, so the bell shows the dot for notes just seen (G1) — fixed by G1's kept-visit display.
  - `[medium]` `[patch]` a failed send of the kept visit is followed by a read that shows the lines unread again (G1) — fixed by G1; the old test that expected the unread line now expects the visit shown and the copy unchanged.
  - `[low]` `[defer]` a device clock behind reads too little on an offline visit — confirmed; the mirror of DW-579 and the same fix (a server-clock estimate), which adds server surface; in `deferred`.
  - `[low]` `[patch]` a note sent between the start's read and the first join (or while a mid-session link is joining) shows only on a later trigger — every SUBSCRIBED, the first included, now re-reads; `onRetry` and `joinedOnce` dropped; the listener test flips to expect the first-join read. Widens no exposure the plan names.
  - `[medium]` `[patch]` (verification gap) the trigger's swallow block has no test (G2) — NOTIF-037/038.
  - `[low]` `[patch]` (verification gap) no test signs out while an offline visit is being saved — slice test holds the copy read open across `clearAuth()`; fails with the `!isCurrent()` term removed.
  - `[low]` `[patch]` (verification gap) no test that a failed kept-visit send in an online visit keeps the newer visit — slice test with faked `Date`: one call with T1, kept visit T2.
  - `[low]` `[patch]` (verification gap) `fetchNotificationLines`' mapping and kind filter are untested — new `tests/unit/services/notificationHistoryService.test.ts` (unknown kind, missing key or partner, blank name, `p_seen_at` omitted and sent, errors).
  - `[false]` `[reject]` (intent) R3's width is checked only as classes — `w-max` with `minWidth: min(320px, room)` and `maxWidth: room` and no `truncate` is the standard max-content rule: a line widens the list up to the room and wraps only past it.
  - `[false]` `[reject]` (intent) the shell's bell is unit-tested only — the shell path is unchanged apart from the native check now gating "Update now", which unit tests cover; the web pass is the surface this story adds.
  - `[false]` `[reject]` (intent) R7 is tested with two Chromium sessions, not phone and website — read state is one server row; the platform does not enter it.
  - `[false]` `[reject]` (intent) opening from a push is not exercised end to end — a push tap opens Love Notes, whose mount runs the same `markVisited` as the dock route E2E-003 covers.
  - `[false]` `[reject]` (intent) picture notes' live arrival is unit-only — the trigger fires for every love_notes insert, and the poke after the picture path is unit-tested; E2E-001 proves the live path.
  - `[false]` `[reject]` (intent) the offline E2E checks server rows, not a second device — a second device reads exactly those rows.
  - `[false]` `[reject]` (intent) R9/R13 are shown in the UI only by counts — pgTAP NOTIF-021/022 prove separate batches and E2E-005 the 50 in the UI; no defect named.
  - `[low]` `[defer]` (intent) an earlier partner's saved lines can show before the partner lookup answers — confirmed in `bellLinesForPartner`; needs a pairing change elsewhere and an offline start; in `deferred`.
  - `[false]` `[reject]` (intent) offline sign-out is unit-only — both sign-outs run the same `discardAccountState()`/`deleteAccountCopies`, and the unit test drives the offline one.
  - `[false]` `[reject]` (intent) no test that the badge is unchanged — `mark_love_notes_read`, `unread_love_note_count` and the push trigger are untouched by the diff.
- Own checks: no `eslint-disable` added. Rewritten assertions: `useBellListener.test.ts` "not on the first join" now expects the first-join read (E5 changes that behaviour); `notificationsSlice.bell.test.ts` "stays kept when sending fails" now expects the kept visit shown read and the copy unchanged (G1 changes it), still checking the visit stays kept. Exposures: neither timing change widens the plan's one exposure (the offline visit's device clock).

## Auto Run Result

Status: built

**Summary:** The header bell now shows on the website, the Home Screen web app and the iPhone app. Its list has New and Old tabs, centred, opening on New. A partner's love note adds an unread line naming the partner, with a red dot on the line and on the bell. Unread notes join one line that counts them, and the line arrives live on any view. A tap, or any visit to Love Notes, reads the line on every device. A visit made offline counts at its own moment and, after this follow-up pass, stays shown as read across an offline reload or a failed send. Old keeps the last 50 read lines, each read batch its own line, and an unread line is never dropped. "Update now" stays in New, in the iPhone app only. Sign-out leaves no lines on the device.

**Files changed:**
- `supabase/migrations/20261129000000_notification_history.sql` -- `notifications` table (RLS, owner select only), love-note trigger, `get_notification_lines`, `mark_notifications_read` with the 50-line trim
- `supabase/tests/database/54_notification_history.sql`, `18_function_execute_grants.sql` -- pgTAP for the table, trigger, read and trim rules, grants, and (follow-up) a history fault that never stops a note
- `src/types/database.types.ts` -- regenerated
- `src/services/notificationHistoryService.ts` -- the RPC layer and the one kind check (`isNotificationKind`)
- `src/stores/slices/notificationsSlice.ts`, `authSlice.ts` -- bell lines, the `bell-lines` and `bell-pending-reads` copies, kept visits shown on every load, the session re-checks, the sign-out reset
- `src/api/validation/broadcastSchemas.ts`, `src/api/moodSyncService.ts`, `src/stores/slices/notesSlice.ts` -- the `notifications_changed` poke after each note
- `src/hooks/useBellListener.ts`, `src/App.tsx` -- the app-wide re-read, on every join
- `src/hooks/useLoveNotesReadMarker.ts` -- each Love Notes visit reads the bell's love-note lines
- `src/components/Navigation/NotificationsBell.tsx`, `AppNavigation.tsx` -- the bell on every surface, the tabs, lines and dots, and the width rule
- `_bmad-output/initiative-my-love/ux-live-update-prompt/DESIGN.md`, `EXPERIENCE.md` -- the history model
- tests: `tests/e2e/notes/notification-bell.spec.ts` (6 tests); unit tests for the slice, the bell, the listener, the pokes and (follow-up) the service; the login and bootstrap stubs

**Review findings:** First pass (quick lens): 10 findings, all patched. Follow-up pass (blind, edge-case, verification-gap and intent lenses): 32 findings.
- Patched: 13 rows in 10 entries. By entry verdict: high 0, medium 2 (kept visits shown on every load; the trigger-fault pgTAP), low 8 (session re-check before the mark, the one kind check, the doc wording, the first-join re-read, and three verification-gap tests).
- Deferred: 5 (the AGENTS.md drift, the unindexed foreign keys, an earlier pairing's rows, a device clock behind, an earlier partner's saved lines before the lookup answers).
- Rejected, 14 rows:
  - 13 were false. Each refutation is in the Review Triage Log: the AC3 composition, the realtime waits, the double mark, the hosted check, E2E-002's precondition, and eight intent-surface rows.
  - 1 was low and rejected: the per-note pokes on a queue drain, which have no visible effect.

**Follow-up review recommendation:** false. This is a follow-up pass, and it patched no `high` (patched entries: high 0, medium 2, low 8).

**Verification:**
- `supabase test db` -- 41 files, 1298 tests, PASS
- `npm run typecheck` -- exit 0
- `npm run lint` -- exit 0
- `npm run test:unit` -- 290 files, 5753 tests, 0 failures
- `npx playwright test` on notification-bell, love-notes-read-marker, love-notes-realtime, love-notes-picture-only, love-notes-reply and auth/login -- 22 passed
- Red-checks: each new slice test fails with its fix removed (the session re-check, the kept-visit display, the save's re-check); NOTIF-037 logs the swallowed fault.
- Hosted catalog, read-only: no `public.notifications` table.

**Residual risks:**
- A device clock running ahead marks notes sent in that gap as read when an offline visit is sent later, and one running behind leaves seen notes unread. Both are in `deferred`.
- If the partner unlinks and later links again, that partner's earlier lines show again. This is a planned decision, not a defect.
- The list's width follows the current tab, so it can change size when switching between New and Old.

## Design Notes

- One item per note, grouped at read time: a batch can then be split at an offline visit's moment (story R8), and each read call makes exactly one Old line (R13).
- The offline visit uses the device clock, clamped to the server's `now()`; a device clock ahead marks notes sent in that gap as read. File it as a residual risk.
- The pending read is a local-copy kind (`bell-pending-reads`, `{ love_note?: ISO }`, latest wins), not a queue store: it is read state, not unsent content, and sign-out may drop it.
- The poke is a copy of `dates_changed`: empty payload, trusted for nothing, only prompts a re-read.
- Same-partner re-link shows that partner's earlier lines again; only another partner's or account's are hidden (R11).

## Verification

**Commands:**
- `supabase migration up && npm run db:types && git diff --stat src/types/database.types.ts` -- expected: only the new table and RPCs added
- `supabase test db` -- expected: all files pass
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: all pass
- `npx playwright test tests/e2e/notes/notification-bell.spec.ts tests/e2e/notes/love-notes-read-marker.spec.ts tests/e2e/notes/love-notes-realtime.spec.ts tests/e2e/notes/love-notes-picture-only.spec.ts tests/e2e/auth/login.spec.ts` -- expected: all pass (one run at a time)

## Corrections

- 2026-11-29: Implementation Notes say `useBellListener` re-reads "on a Realtime re-join"; since the follow-up review it re-reads on every SUBSCRIBED, the first join included.
