---
title: 'Every other notification shows in the bell'
type: feature
ticket: '2'
created: '2026-11-29'
status: done
baseline_revision: 'd047802adb3a6d77ab5803b2295ea2a159fcff8d'
route: full
route_source: auto
risk: high
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - '{project-root}/_bmad-output/initiative-my-love/ux-live-update-prompt/DESIGN.md'
  - '{project-root}/_bmad-output/initiative-my-love/ux-live-update-prompt/EXPERIENCE.md'
  - '{project-root}/_bmad-output/initiative-my-love/tickets/epic-notification-bell/tickets/story-every-other-notification-shows-in-the-bell.md'
  - '{project-root}/_bmad-output/initiative-my-love/tickets/epic-notification-bell/tickets/story-the-website-gets-the-bell-and-love-notes-show-in-its-new-and-plan.md'
warnings: [oversized]
closes_deferred: [DW-581]
deferred:
  - summary: >-
      A day on which no device opens the app gets no date-reminder line.
    evidence: |-
      Date reminders are planned on the devices, so the history gets a row only when some device is open at or after 9:00 and sends it (`sendDueDateReminders`: the launch refresh, a return to visible, `online`, and the 9:00 timer). The window is the device's local day (midnight up to now), so a reminder whose day passes with no device open is never written, and the next day's start does not look back. This is the design's choice (design notes: "a day on which no device opens the app gets no line"), recorded as a residual risk. A fix would send the last N days' due reminders and let the server's two-day window and unique index drop the repeats.
    location: >-
      src/services/bellDateReminders.ts (dueDateReminders); supabase/migrations/20261129010000_notification_kinds.sql (add_date_reminder_notifications)
    severity: low
  - summary: >-
      Devices in different time zones write one date reminder twice, because the dedupe key includes the due instant.
    evidence: |-
      `add_date_reminder_notifications` stores one row per (user, text, due time) through a partial unique index. Two devices of the same person whose local 9:00 is a different instant (a phone and a laptop in different zones, or one with a wrong zone) send the same text with different due times, so the history shows the reminder twice. Same-zone devices (the normal case) send identical instants and collapse to one row. A fix would key on the text and the local calendar day the device planned for, sent with the reminder.
    location: >-
      supabase/migrations/20261129010000_notification_kinds.sql (notifications_one_date_reminder, add_date_reminder_notifications)
    severity: low
---

<intent-contract>

## Intent

**Problem:** Story 12.1's bell history holds only love notes. Every other notification the person can get (a photo, a partner request and its acceptance, an added event or anniversary, a 9:00 date reminder, a nudge, both partners answered) must become a line worded after its push, arriving live, read by a tap or a visit to its place (story R1-R5).

**Approach:** One forward migration widens `public.notifications` to the new kinds and adds an AFTER trigger beside each push trigger (AD-10: same insert), plus two RPCs: one for date reminders (planned on the device, as the local reminders are, and written to the server so every device shows them) and one to read a single date line. The client renders each kind's text and target, reads kinds on visits to Photos, Partner and Daily, re-reads on the existing partner events, a foreground push and a 30 s timer while visible, and writes due date reminders at 9:00.

## Boundaries & Constraints

**Always:**
- Risk `high` (raised from the ticket's low): the triggers sit in the insert paths of photos, partner requests, events, anniversaries, daily picks and daily nudges; a fault there stops an upload, a request, a date or an answer. Every new trigger function swallows every error with `raise warning` and inserts `on conflict do nothing`, as `add_love_note_notification` does; never touch `notify_push`, `notify_love_note_push`, the push triggers or `send-push`.
- Lines mirror the push triggers' conditions exactly: photo on insert (recipient = owner's `users.partner_id`, none → no item); partner request on insert `when status = 'pending'` (item for `to_user_id`, from `from_user_id`); acceptance on update `pending → accepted` (item for `from_user_id`, from `to_user_id`); event and anniversary on insert (owner's partner); nudge on insert `when not held` and on update `released_at null → set` (item for `to_user`, from `from_user`); both answered on `daily_picks` insert `when is_second` (item for the pair's other member, from the picker). No line for moods, interactions or `daily_reminders` (8 PM).
- Lines show whatever the push switches say (owner): no `push_preferences` read anywhere in the line path.
- Kinds: `love_note`, `photo`, `partner_request`, `partner_accept`, `event`, `anniversary`, `date_reminder`, `daily_nudge`, `daily_both_answered`. `love_note` and `photo` group (unread from the partner → one New line counting them; each read batch one Old line); every other kind is one line per item, in New and Old. Old's 50 and the trim count lines by that same key.
- A line is shown when the item is the caller's and (`kind = 'partner_request'` or `partner_id` = current partner); unlinked, only `partner_request` lines show and can be read. Server and client (`bellLinesForPartner`) apply the same rule.
- Copy (no exclamation mark): "{partner} added a photo" / "{partner} added {n} photos"; "{name} sent you a partner request" ("Someone" with no name); "{partner} accepted your partner request"; "{partner} added an event: {title}" / "{partner} added an anniversary: {title}"; the reminder's own text; "{partner} nudged you"; "You both answered today's question" / "You both answered {Weekday}'s question" (the question's date is before the recipient's current date, `user_local_date(recipient, now())`, decided at insert).
- Taps: love note → Love Notes, photo → Photos, partner kinds → Partner, date kinds → Home, daily kinds → Daily. A tap on a date line reads that one line only; opening Home never reads a date line. A visit by any route (the dock, a push, the bell) reads Photos → `photo`, Partner → both partner kinds, Daily → both daily kinds, while the view is current and the page visible: on entering it, on a return to visible, on `online`, and when a new unread line key of those kinds appears; other kinds stay unread.
- Date reminders: each device, the website included, plans with `planDateReminders` from the six saved date copies (events, anniversaries, couple-settings, profile, partner, reminders-off) with `remindersOn: true`, keeps those with `fireAt` from the device's local midnight today up to now, and sends them (text, fire time). Triggers: signed-in start after the launch refresh, a return to visible, `online`, and a timer at the next local 9:00 (re-armed after it fires). Nothing when a copy is missing or no partner is linked. The text comes from the same planner as the local notification, never a second copy.
- Session rules: every async action captures `{ userId, authSessionVersion }` and re-checks before `set()` and each copy write; new account-owned state goes in `signedOutState()` and `EXPECTED_RESET`.
- Touch floor: every line at least 44px tall.

**Never:**
- Never change a push, its wording, timing, Settings switch, `notify_push`, `send-push`, or the date-reminder scheduling (`scheduleDateReminders`, `replanDateReminders`).
- Never add the pinned Daily line (story 12.3) or the late-answer line "{partner} answered {weekday}'s question" (story 12.4); never a line for a mood, Poke, Kiss or Fart.
- Never add a dock dot, call `supabase.channel()` directly, add a table to the `supabase_realtime` publication, change a Realtime policy, hand-edit `database.types.ts`, or run the whole Playwright suite.
- Never a foreign key from the new kinds to their source rows: the history keeps a line when its photo, event or request is later deleted (the love-note cascade stays as it is).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Photo batch | partner adds 3 photos | one New line "{partner} added 3 photos", unread | trigger fault: warning, photo saved, no line |
| Photos visit | unread photo and love-note lines; open Photos from the dock | photo line to Old; love-note line stays unread | offline: kept visit (story 1 path) |
| Event | partner adds "Paris trip" | "{partner} added an event: Paris trip"; tap → Home, that line to Old | tap offline: shown read, item kept, sent later |
| Home visit | unread event and reminder lines; open Home | both stay unread | — |
| Long title | title wider than the screen | the line wraps, whole text visible | — |
| Request, unlinked | outsider sends a request to an unlinked account | "{name} sent you a partner request" within 30 s, no reload | no name → "Someone" |
| Accept | the recipient accepts | requester gets "{partner} accepted your partner request" | — |
| Nudge | not held → line at insert; held → line at release only | "{partner} nudged you"; Daily visit reads it | — |
| Both answered | second pick, same date / earlier date than recipient's | "…today's question" / "…Monday's question", to the first picker only | — |
| Reminder | website open across 9:00, event tomorrow | "Tomorrow: {name}" line at 9:00 on every device, one row however many devices send it | copy missing or unlinked: nothing sent |
| Stale shell | saved copy from 12.1 (no `detail`) | copy parses (missing `detail` = null); unknown kinds dropped | — |

</intent-contract>

## Code Map

- `supabase/migrations/20261129000000_notification_history.sql` -- story 1's table, trigger and both RPCs; the new migration `create or replace`s both RPCs (same signatures) and extends the table. Header-comment, grant and swallow patterns to copy.
- `supabase/migrations/20261031020000_push_moods_photos_interactions.sql:128-140`, `20261031040000_push_partner_requests.sql:96-106`, `20261105010000_push_added_dates.sql:69-79`, `20261126010000_daily_pick_pushes.sql:39-44`, `20261127000000_daily_nudge_per_question.sql:719-731` -- the push triggers whose `when` conditions the line triggers copy; they stay untouched.
- `supabase/functions/send-push/handler.ts:388-540` -- recipient rules per kind (read only); `payload.ts` the wording the lines follow.
- `supabase/migrations/20261125000000_daily_push_sender.sql:196-216` -- `user_local_date(user_id, at)` for the both-answered weekday; `couple_days.day`, `user_a`/`user_b`.
- `supabase/tests/database/54_notification_history.sql` -- pgTAP patterns and the assertions the new migration must keep green (NOTIF-0xx); `18_function_execute_grants.sql` FN-GRANT-008 list (add the two new RPC names alphabetically).
- `src/services/notificationHistoryService.ts` -- `NotificationKind`, `isNotificationKind`, `BellLine`, `fetchNotificationLines`, `markNotificationsRead`; add `detail`, the kinds, `markNotificationItemRead`, `addDateReminderNotifications`.
- `src/stores/slices/notificationsSlice.ts:110-490` -- `isBellLine` (accept a missing `detail` as null), `parsePendingReads` (add `items: string[]`), `sendPendingReads`, `markBellKindRead` (reuse as is for visit kinds), `bellLinesForPartner` (pass `partner_request`); add `markBellLineRead(line)` beside it.
- `src/components/Navigation/NotificationsBell.tsx` -- `lineText`, `handleLineTap`, `renderLine` (icon per kind); add `break-words` to the text span so one long word wraps too.
- `src/hooks/useBellListener.ts` -- add handlers `dates_changed`, `daily_pick`, `daily_nudge` (all re-read), `onForegroundPush` re-read, and a 30 s visible-only re-read while signed in (also unlinked: the foreground and timer parts must not need `hasPartner`).
- `src/hooks/useLoveNotesReadMarker.ts` -- the visit-marking pattern (mount, visible, online, new id) to copy into the new visit hook.
- `src/services/dateReminders.ts` (`planDateReminders`, `reminderDatesFrom`, `remindedKeys`, `REMINDER_HOUR`) and `src/services/dateRemindersAtLaunch.ts:117-160` (`planOnce`'s copy reads) -- reuse; do not change their behaviour. The copy readers come from `datesSlice`, `eventsSlice`, `profileSlice`, `partnerSlice`.
- `src/stores/slices/photosSlice.ts:224-300` (`uploadPhoto`) -- after a successful upload, `void moodSyncService.announceNotificationsChanged(partnerId)` (photos send no partner event today).
- `src/App.tsx:499,530,545-558` -- the launch owner and refresh promise, `onPushTap`, where `useBellListener` mounts; mount the visit hook and the reminder writer there.
- `tests/support/helpers/throwaway-account.ts`, `partner-requests.ts` (`seedRequest`, `acceptFromPartnerTab`), `events.ts` (`seedEvent`, `clockAnchor`, `isoDateDaysFromNow`), `tests/e2e/notes/notification-bell.spec.ts` -- pieces for the new specs; `tests/support/harnesses/auth-bootstrap-notification-order.tsx`, `tests/e2e/auth/login.spec.ts` -- stub the new RPC if the start calls it.

## Tasks & Acceptance

**Execution:**
- [x] `supabase/migrations/20261129010000_notification_kinds.sql` -- widen the kind check; add `source_id uuid` (no FK) with unique `(user_id, kind, source_id)`, `detail text`; partial unique index `(user_id, detail, created_at) where kind = 'date_reminder'`; indexes `(partner_id)` and `(love_note_id)` (DW-581); one swallowing trigger function per source (`add_photo_notification`, `add_partner_request_notification`, `add_partner_accept_notification`, `add_date_added_notification(kind arg)`, `add_daily_nudge_notification`, `add_both_answered_notification`) with triggers named `<table>_notification_after_<insert|accept|release>`; replace `get_notification_lines` (adds `detail`; per-kind line key; partner-request scope; unlinked returns request lines) and `mark_notifications_read` (request scope works unlinked; trim by line key); new `mark_notification_item_read(p_item_id uuid)` (one unread shown date item, own batch, same trim) and `add_date_reminder_notifications(p_items jsonb)` (needs a partner; at most 64 items; text 1-200 chars; `due_at` within the last 2 days and at most 5 minutes ahead of `now()`; stored as `created_at = due_at`, `detail = text`; returns rows inserted); factor the trim into one internal function; grants per Always; header notes the hosted check (no `notifications` table hosted, nothing to drop).
- [x] `supabase/tests/database/55_notification_kinds.sql` + `18_function_execute_grants.sql` -- each trigger adds the right item (recipient, from, detail) and respects its condition (pending only, accept only, not-held insert vs release, second pick only, no partner → none); a failing history insert never stops the source insert (`check (false) not valid` pattern from NOTIF-037); photo grouping and Old per batch; single-kind lines one per item; weekday vs today; unlinked caller sees and reads only request lines; item read; reminder RPC limits, dedupe across two calls, unlinked → 0; trim counts lines; grants.
- [x] `src/types/database.types.ts` -- `supabase migration up` on the shared stack, then `npm run db:types`.
- [x] `src/services/notificationHistoryService.ts` -- kinds, `detail`, `markNotificationItemRead(id)`, `addDateReminderNotifications(items)` (both throw on error).
- [x] `src/stores/slices/notificationsSlice.ts` -- `markBellLineRead(line)` (online: RPC then re-read; offline or failed: keep the id in `bell-pending-reads.items` and show the line read; sent first by `sendPendingReads`), `isBellLine`/`parsePendingReads`/`withKeptVisits` updates, `bellLinesForPartner` rule; reset in `signedOutState()`/`EXPECTED_RESET` if a field is added.
- [x] `src/hooks/useBellVisitReads.ts` + `src/App.tsx` -- the visit rule for Photos, Partner and Daily (Always); mounted once in App.
- [x] `src/services/bellDateReminders.ts` + `src/App.tsx` -- the due-reminder writer and its triggers (Always), single-flight, session-checked, never throws; re-reads the lines when it inserted any.
- [x] `src/hooks/useBellListener.ts`, `src/stores/slices/photosSlice.ts` -- the extra re-read triggers; the photo poke.
- [x] `src/components/Navigation/NotificationsBell.tsx` -- per-kind text, icon, target and tap read; `break-words`; file comment updated.
- [x] Unit tests: service, slice (`markBellLineRead`, kept items, partner rule, old copy without `detail`), bell (every kind's text and fallbacks, tap targets, date tap reads one line), visit hook, reminder writer (window, missing copy, unlinked, 9:00 timer, `remindersOn` ignored), listener additions -- cover the matrix's client rows.
- [x] `tests/support/harnesses/auth-bootstrap-notification-order.tsx`, `tests/e2e/auth/login.spec.ts` -- stub `add_date_reminder_notifications` if the start sends it.
- [x] `tests/e2e/notes/notification-bell-kinds.spec.ts` -- (1) partner adds an event with a long title through the app: the receiver on Home sees the line live, at 360px wide it wraps and is whole; opening Home leaves it unread; a tap moves it to Old. (2) partner photo rows (seeded as that partner) give one counted line; opening Photos from the dock reads it while an unread love-note line stays. (3) throwaway accounts: an unlinked account gets "{name} sent you a partner request" live (no reload), Partner visit reads it; after the accept the requester gets the acceptance line. (4) website with the page clock at 09:05 yesterday (behind real time, `clockAnchor` rules) and an event dated today: "Tomorrow: {label}" shows. Clean every seeded row.
- [x] `_bmad-output/initiative-my-love/ux-live-update-prompt/EXPERIENCE.md` -- the "Other kinds of entries" part lists the kinds, their text and where a tap goes.

**Acceptance Criteria:**
- Given a website user on Home, when the partner adds an event, then New shows "{partner} added an event: {title}" with a red dot without a reload, and opening Home from the dock leaves it unread while a tap on it moves it to Old.
- Given unread photo and love-note lines, when the user opens Photos from the dock, then the photo line is in Old and the love-note line is still in New.
- Given an account with no partner, when someone sends it a partner request, then "{name} sent you a partner request" shows in New without a reload.
- Given the website open at 9:00 on the device's clock with a date reminder due, when 9:00 passes, then its line shows in New on that device and on the person's other devices once they read.
- Given each trigger's source insert, when the history insert fails, then the source row is still saved.

## Implementation Notes

- The `reminders-off` copy is written only in a shell with the local-notifications plugin (`loadCountdownMarks` returns at once on the web), so the website never has it and the plan's "nothing when a copy is missing" would have kept the website from writing any reminder (E2E 4). `dueDateReminders` therefore plans once with every Remind me on when that copy is missing, and only when that finds a reminder due does it read the switches from the server (`countdownMarksService.fetchRemindersOff`, never saved) and plan again. The other five copies still gate it as planned.
- `break-words` is `wrap-break-word` in the code: Tailwind 4's class, as `SwitchRow` and `ProfilePage` use.
- Three existing pgTAP files (`35_push_devices.sql`, `49_daily_pick_pushes.sql`, `50_daily_nudges.sql`) asserted the exact trigger set of `partner_requests`, `daily_picks` and `daily_nudges`; each now filters on `notify_push`, so the new `*_notification_after_*` triggers beside them do not fail them. The push triggers themselves are untouched.
- `login.spec.ts`: the "successful login" test signs in with a fake token, so it now stubs `get_notification_lines` and `add_date_reminder_notifications` (the first was stubbed only in the invalid-credentials test, which never signs in).
- Other unit-test mocks gained what the new code calls: `onForegroundPush` (`App.pushRegistration`), `readLocalCopyStatus` and `supabase.rpc` (`App.localCopyRefresh`, whose fake clock now reaches the bell's 30 s re-read), `announceNotificationsChanged` (`loaderIdentityGuards.photos`).

## Plan Change Log

## Review Triage Log

### 2026-11-29 — Review pass
- verdicts: 6 findings — high 0, medium 0, low 6, false 0, maybe-false 0
- findings:
  - `[low]` `[reject]` E2E-001 can pass on the 30 s re-read even if the `dates_changed` handler were removed — real: the timer can fire inside the 15 s wait. The handler is guarded by `useBellListener.test.ts` (it fails without the handler), and the E2E proves the acceptance criterion (line arrives without a reload) by either path; separating the two paths needs a page clock or websocket-frame timing, more than a direct correction, for a regression no user meets.
  - `[low]` `[patch]` E2E-004 installs its page clock by hand instead of `clockAnchor()` (AGENTS.md) — now installs at `clockAnchor()` and seeds the event at `isoDateDaysFromNow(1, anchor)`; E2E-004 passes.
  - `[low]` `[patch]` `NotificationsBell.tsx` header still says only the current partner's lines show — reworded: a partner request shows whoever sent it and while unlinked.
  - `[low]` `[patch]` DESIGN.md describes only the love-note line (Heart glyph, one sentence) while EXPERIENCE.md and the code give each kind its own — the glyph token and the Notification line paragraph now say per kind, pointing to EXPERIENCE.md's "Other kinds of entries".
  - `[low]` `[patch]` `isGroupedKind` exported with no production caller — deleted with its test assertions.
  - `[low]` `[patch]` the built reminder writer differs from the plan's "nothing when a copy is missing" with no Plan Change Log entry — verified the plan stated a fact wrong (`reminders-off` is loaded only natively, `datesSlice.ts:656`), so the code is right; one dated line appended to `## Corrections`.
- Own checks: no `eslint-disable` added. Rewritten assertions: pgTAP `35_push_devices.sql`, `49_daily_pick_pushes.sql`, `50_daily_nudges.sql` narrow their exact-trigger-set checks to `notify_push` triggers because this story adds a notification trigger beside each, pinned in `55_notification_kinds.sql` (NOTIF-KIND-001/002); `useBellListener.test.ts` "registers no handler for the other events" and `notificationHistoryService.test.ts` "knows love_note only" were removed because the story adds those handlers and kinds (each new one is tested). Reasons go in the commit message. Exposures: no review patch changes timing.

## Auto Run Result

Status: built

**Summary:** Every other notification now has a line in the bell, worded after its push: a partner's photo (grouped and counted like love notes), a partner request (shown even with no partner linked, "Someone" with no name) and its acceptance, an added event or anniversary with its title, the 9:00 date reminders (on every device, the website included), a nudge (a held one at its release) and both partners answering ("today's" or the earlier question's weekday). A tap opens each kind's place. Opening Photos, Partner or Daily by any route reads that place's kinds and leaves the others unread. Date lines are read only by a tap, never by opening Home. A line too wide for the screen wraps and shows whole. Lines arrive live: from the partner's existing events, a photo poke, a push while the app is in front, and a 30-second re-read while the page is visible.

**Files changed:**
- `supabase/migrations/20261129010000_notification_kinds.sql` -- nine kinds, `source_id`/`detail`, six swallowing triggers beside the push triggers, the new lines/read/trim rules, `mark_notification_item_read`, `add_date_reminder_notifications`, and the DW-581 indexes
- `supabase/tests/database/55_notification_kinds.sql` (70 assertions), `18`, `35`, `49`, `50` -- triggers, lines, reads, reminder limits, faults, trim, grants
- `src/types/database.types.ts` -- regenerated
- `src/services/notificationHistoryService.ts`, `src/stores/slices/notificationsSlice.ts` -- the kinds, `detail`, single-line reads kept offline, the partner-request rule
- `src/services/bellDateReminders.ts` -- the device's due-reminder writer and its triggers
- `src/hooks/useBellVisitReads.ts`, `src/hooks/useBellListener.ts`, `src/App.tsx`, `src/stores/slices/photosSlice.ts` -- visit reads, the extra re-reads, the photo poke
- `src/components/Navigation/NotificationsBell.tsx` -- each kind's sentence, icon, tap target and wrapping
- `_bmad-output/initiative-my-love/ux-live-update-prompt/DESIGN.md`, `EXPERIENCE.md` -- the other kinds
- tests: `tests/e2e/notes/notification-bell-kinds.spec.ts` (4 tests), unit tests for the service, slice, bell, both hooks and the writer; the login stubs and three unit mocks

**Review findings:** Quick lens, 6 findings, all low.
- Patched: 5 (the `clockAnchor` rule in E2E-004, the bell's header comment, DESIGN.md, the unused `isGroupedKind`, and a `## Corrections` line for the plan's wrong copy count).
- Deferred: 0 from review. The build filed 2 residual risks in `deferred`: a day with no device open gets no reminder line, and devices in different time zones write a reminder twice.
- Rejected: 1, low. E2E-001 can also pass on the 30 s re-read. The handler is unit-tested, the criterion holds by either path, and the fix is more than a direct correction.

**Follow-up review recommendation:** false. Patched entries: high 0, medium 0, low 5.

**Verification:**
- `supabase test db` -- 42 files, 1368 tests, PASS
- `npm run typecheck` -- exit 0
- `npm run lint` -- exit 0
- `npm run test:unit` (vitest) -- 292 files, 5848 tests passed
- `npx playwright test` on notification-bell-kinds, notification-bell and auth/login -- 14 passed
- `deno test --no-lock supabase/functions/send-push/` -- 124 passed, unchanged
- Matrix audit: every row covered by a test that ran (pgTAP NOTIF-KIND-*, unit, E2E-001 to 004)

**Residual risks:**
- A day on which no device opens the app gets no date-reminder line; devices in different time zones can write one reminder twice (both in `deferred`).
- An unlinked account's request line, a held nudge's release and a reminder another device wrote arrive by the 30-second re-read (or a foreground push in the iPhone app), not at once.
- Other Playwright specs were not run locally (CI runs them). A partner's event now also re-reads the bell, so a spec that counts RPC calls could see one more.

## Design Notes

- Why the device writes date reminders: the planner (`planDateReminders`) owns the text, ages and the wedding's wording; a SQL copy would drift from the local notification. Every device sends the same (text, 9:00) pair, so the partial unique index makes one row. Window "today only" means no line for a reminder that never fired (an event added after its reminder's moment); a day on which no device opens the app gets no line — file that as a residual risk in `deferred` when the build writes it.
- Why a 30 s re-read: a request from someone who is not yet a partner, a held nudge's release (server cron) and a reminder sent by another device have no sender who may poke this account's topic (`couple_broadcast_partner_can_send` allows only the partner). The existing partner events and the foreground push give the fast path; the timer covers the rest. One small RPC per open tab.
- Repetition: six trigger functions repeat story 1's swallow block; keep them separate (each reads a different row shape; one generic function would branch on `tg_table_name` and hide each rule).
- Line key: `case when kind in ('love_note','photo') then read_batch::text else id::text end` for Old, `kind:partner` for grouped New lines, `id::text` for single New lines; used by the lines query and the trim alike.

## Verification

**Commands:**
- `supabase migration up && npm run db:types && git diff --stat src/types/database.types.ts` -- expected: additions for the new RPCs and columns only
- `supabase test db` -- expected: all files pass
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: all pass
- `npx playwright test tests/e2e/notes/notification-bell-kinds.spec.ts tests/e2e/notes/notification-bell.spec.ts tests/e2e/auth/login.spec.ts` -- expected: all pass (one run at a time)
- `deno test --no-lock supabase/functions/send-push/` -- expected: pass, unchanged

## Corrections

- 2026-11-29: Boundaries (Always, date reminders) and the reminder-writer task name six saved date copies on every device; the `reminders-off` copy is loaded only in a shell with the local-notifications plugin (`loadCountdownMarks`, `src/stores/slices/datesSlice.ts:656`), so the writer gates on the other five and, where `reminders-off` is missing, reads the Remind me switches from the server only when something is due.
