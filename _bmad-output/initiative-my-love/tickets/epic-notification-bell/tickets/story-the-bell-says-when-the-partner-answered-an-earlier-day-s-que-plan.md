---
title: "The bell says when the partner answered an earlier day's question"
type: feature
ticket: '4'
created: '2026-11-29'
status: done
baseline_revision: '7fd691ce8c246f1dd5c8695bdc64cc72ffd36209'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - '{project-root}/_bmad-output/initiative-my-love/ux-live-update-prompt/DESIGN.md'
  - '{project-root}/_bmad-output/initiative-my-love/ux-live-update-prompt/EXPERIENCE.md'
  - '{project-root}/_bmad-output/initiative-my-love/tickets/epic-notification-bell/tickets/story-the-bell-says-when-the-partner-answered-an-earlier-day-s-que.md'
  - '{project-root}/_bmad-output/initiative-my-love/tickets/epic-notification-bell/tickets/story-every-other-notification-shows-in-the-bell-plan.md'
warnings: [oversized]
deferred:
  - summary: >-
      Tapping a late-answer bell line while already on Past questions pushes a second /partner/history history entry.
    evidence: |-
      `handleLineTap`'s late-answer branch always calls `openPartnerPage('history', ...)`, which always `pushState`s (`navigationSlice.ts` openPartnerPage). The app header, and so the bell, shows over `/partner/history` only while the partner is loading or failed to load (`App.tsx:917`, `hasPartnerOwnBar`), so a tap there adds a duplicate entry and Back lands on the same page once. Rare: needs a tap during the loading block or a load error. A fix needs a new store action that sets `partnerHistoryTarget` without pushing when `partnerPath` is already `history` (quick review, story 12.4).
    location: >-
      src/components/Navigation/NotificationsBell.tsx (handleLineTap, late-answer branch); src/stores/slices/navigationSlice.ts (openPartnerPage)
    severity: low
---

<intent-contract>

## Intent

**Problem:** When the partner answers a question whose date the person has already moved past (a clock or zone behind, or a pick that reached the server after midnight), Daily shows the new day, so the person never learns the earlier result is ready. Epic R6 and story R1-R4: a bell line "{partner} answered {weekday}'s question", one per question, whose tap opens Past questions at that day; none for the person's current date.

**Approach:** One forward migration adds the kind `daily_late_answer` and a new swallowing AFTER INSERT trigger on `daily_picks` (when `is_second`), beside story 12.2's both-answered trigger, that adds the item for the first picker when the question's date is before their current date. The item keys on the day (`source_id` = `couple_days.id`) and carries the date (`detail` = `YYYY-MM-DD`). The client words the line with the weekday, and a tap reads the kind and opens `/partner/history` scrolled to that date. A visit to Past questions reads the kind.

## Boundaries & Constraints

**Always:**
- Risk `medium` (raised from the ticket's low): the trigger sits in the insert path of every answer. It swallows every error with `raise warning` and inserts `on conflict do nothing`, as `add_both_answered_notification` does, so a fault never loses an answer.
- Item rule, decided at insert: for a `daily_picks` row with `is_second`, recipient = the pair's other member (`couple_days.user_a`/`user_b`, as `add_both_answered_notification` computes it). An item is added only when `couple_days.day < public.user_local_date(recipient, now())`. It holds `user_id` = recipient, `partner_id` = the picker, `kind` = `'daily_late_answer'`, `source_id` = `new.day_id` and `detail` = `couple_days.day::text`. `(user_id, kind, source_id)` is already unique, so there is one per question.
- The both-answered item and its push stay exactly as they are (story Boundary). A late answer therefore adds two lines, "You both answered {Weekday}'s question" (opens Daily) and the new one (opens Past questions).
- Copy: "{partner} answered {Weekday}'s question" (the name falls back to "Your partner", as other lines do). The weekday is the English long name of `detail`, parsed with `parseEventDate` and never with `new Date(string)`. An unparseable or missing `detail` reads "{partner} answered an earlier question". No exclamation mark.
- Tap: close the list, `markBellKindRead('daily_late_answer')`, then `openPartnerPage('history', { scrollToDay: { dayId: null, day: detail } })`. Without a parseable date, open the page with no target. When the current view is already `partner`, also `void loadDailyHistory()`: `PartnerView`'s load effect runs only on mount, so without that read the page's "first read of this visit" never settles.
- Visit: while `currentView === 'partner'` and `partnerPath === 'history'`, `useBellVisitReads` reads `daily_late_answer` together with the two partner kinds. Partner's top page (`partnerPath ''`) keeps reading only the partner kinds. Kind arrays are module constants, so the effect dependencies stay stable.
- Scroll target: `PartnerHistoryTarget.dayId` becomes `string | null`. `PastQuestionsPage` matches a row by `data-day-id` when `dayId` is set, else by a new `data-day` attribute equal to `target.day`. Every give-up rule stays as it is. `couple_days_pair_day_key` makes a date unique within the current pair's list.
- Session rules: no new store field. If one turns out to be needed, it goes in `signedOutState()` and `EXPECTED_RESET`.
- Touch floor: the line is at least 44px tall, as every `ROW` is.

**Never:**
- Never change the both-answered trigger function or its push, `notify_push`, `send-push`, `record_daily_pick`, `submit_daily_pick`, or Past questions' rule that it lists only days both partners answered (epic-streak-and-partner-page R7).
- Never add a dot to Daily, the dock or the Past questions card for a late answer (owner Decision 2026-11-29).
- Never change `get_notification_lines`, `mark_notifications_read` or the trim: `daily_late_answer` is a one-line-per-item kind, which they already handle.
- Never call `supabase.channel()` directly, hand-edit `database.types.ts`, or run the whole Playwright suite.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Late answer | the person picked day D, and the partner's pick for D lands when the person's date is after D | New: "{partner} answered {Weekday of D}'s question", unread, with the bell dot, live (`daily_pick` poke re-read) | history insert fault: warning, pick saved, no line |
| Two late answers | D-1 and D answered late | two lines, two weekdays | — |
| Today's question | partner's second pick for the person's current date | no `daily_late_answer` line ("You both answered today's question" still comes) | — |
| First pick | the partner picks first, on any date | no line | — |
| Tap | tap D's line | list closes, `/partner/history`, D's row scrolled into view with both picks; every late line is in Old; the bell dot stays only while another line or the pinned line is unread | mark fails: line stays unread (story 1 path) |
| Tap on Partner | already on the Partner view | same, and the history is re-read so D's row is there | — |
| Visit | open Past questions by See all | late lines read; Partner top page reads none | offline: kept visit (story 1 path) |
| Bad detail | `detail` null or not `YYYY-MM-DD` | "{partner} answered an earlier question"; tap opens the page at its top | — |
| Older shell | a build without the kind | the server row is dropped by `isNotificationKind` | — |

</intent-contract>

## Code Map

- `supabase/migrations/20261129010000_notification_kinds.sql` -- story 12.2's kind check (`notifications_kind_check`), `add_both_answered_notification` (copy its recipient lookup, swallow block, grants and comment style; do not modify it), and the trigger `daily_picks_notification_after_insert`. The new migration drops and re-adds the check with `'daily_late_answer'` added, then creates `add_late_answer_notification()` and the trigger `daily_picks_late_answer_notification_after_insert` (`when (new.is_second)`). Its header notes the hosted check: no hosted-only names, since the table is story 12.1's.
- `supabase/migrations/20261125000000_daily_push_sender.sql:196-216` -- `user_local_date(user_id, at)`: the recipient's stored zone, UTC when none.
- `supabase/tests/database/55_notification_kinds.sql:80-84` -- NOTIF-KIND-001 pins the exact set of `%_notification_after_%` triggers. Add the new name in order (a widening; say so in the commit). Lines 255-312 hold the pick-seeding pattern (`pg_temp.day_of`, `t_days`, direct `daily_picks` inserts) to copy into the new file. NOTIF-037/038 in `54_notification_history.sql` show the `check (false) not valid` fault pattern.
- `src/services/notificationHistoryService.ts` -- add `'daily_late_answer'` to `NOTIFICATION_KINDS` and the `BellLine.detail` doc (the date of an earlier question).
- `src/components/Navigation/NotificationsBell.tsx` -- `LINE_TARGET` (Record: `'partner'`), `LINE_ICON` (a lucide icon not used by another kind, e.g. `History`), `lineText`, `handleLineTap` (the late-answer branch per Always), and the file header's kind list.
- `src/stores/slices/navigationSlice.ts:165-170,354-366` -- `PartnerHistoryTarget`, `openPartnerPage`.
- `src/components/PartnerView/PastQuestionsPage.tsx:137-178,248-256` -- the target effect and the row element (add `data-day={day.day}`). `src/components/love-notes/NoteReplyBox.tsx:98` keeps passing its `dayId`.
- `src/hooks/useBellVisitReads.ts` -- `VISIT_KINDS` and `kinds` (add `partnerPath`).
- `src/stores/slices/dailyHistorySlice.ts:199` -- `loadDailyHistory` (newest read wins; sets `dailyHistoryLoading`, which the page watches).
- `src/hooks/useBellListener.ts` -- already re-reads on `daily_pick`, on SUBSCRIBED, on a foreground push and every 30 s while visible. No change expected.
- Tests to extend: `src/components/Navigation/__tests__/NotificationsBell.test.tsx`, `src/hooks/__tests__/useBellVisitReads.test.ts`, `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx`, `tests/unit/services/notificationHistoryService.test.ts`.
- E2E pieces: `tests/e2e/daily/daily-question-live-pick.spec.ts` (a partner context picking through the app, `closeAfterPickSheet`, the SUBSCRIBED wait), `tests/support/factories/daily-question.ts` (`pairDaySql`, `storeZoneSql`, `clearPairDays`, `readPairDayIdsByDate`), `tests/support/helpers/daily-clock.ts` (`storeZone`, `runPsql` use), `tests/e2e/daily/daily-pinned-line.spec.ts:73-80` (`clearPair` also deletes both partners' `notifications`: move it to a shared helper if the new spec needs it, rather than copying it).

## Tasks & Acceptance

**Execution:**
- [x] `supabase/migrations/20261129020000_late_answer_notification.sql` -- the kind check, `add_late_answer_notification()` (security definer, `search_path = ''`, swallow, `on conflict do nothing`, execute revoked from `public, anon, authenticated`) and its trigger, per Always -- the server writes the line with the answer (AD-10).
- [x] `supabase/tests/database/56_late_answer_notification.sql` + `55_notification_kinds.sql` (NOTIF-KIND-001 list) -- pgTAP: an earlier-date second pick adds the recipient's item (from, `source_id` = day id, `detail` = date); none for the recipient's current date, decided by the recipient's stored zone (one case where a `user_time_zones` row puts the recipient a day ahead of UTC); none for a first pick; both directions of seats; two days give two New lines from `get_notification_lines` and a third, identical insert adds nothing; `mark_notifications_read('daily_late_answer')` reads them; a failing history insert still saves the pick; the function is not executable by clients -- proves R1, R2, R4 at the server.
- [x] `src/types/database.types.ts` -- `supabase migration up` on the shared stack, then `npm run db:types`. Expect no diff, since the kind is text. Commit only what the script writes.
- [x] `src/services/notificationHistoryService.ts` -- the kind and its doc.
- [x] `src/stores/slices/navigationSlice.ts`, `src/components/PartnerView/PastQuestionsPage.tsx` -- nullable `dayId`, date match, `data-day`.
- [x] `src/components/Navigation/NotificationsBell.tsx` -- target, icon, text, tap, header comment.
- [x] `src/hooks/useBellVisitReads.ts` -- Past questions reads `daily_late_answer`, and the file comment says so.
- [x] Unit tests: the bell (text with the weekday and both fallbacks; the tap closes the list, marks the kind and opens the history with `{ dayId: null, day }`; with a bad detail no target; already on Partner it calls `loadDailyHistory`), the visit hook (history page reads the late kind; Partner top page does not), the Past questions page (a date-only target scrolls to the row with that date and clears; the `dayId` target still works), the service (the kind is kept).
- [x] `tests/e2e/daily/daily-late-answer.spec.ts` -- on this worker's pair, with listeners attached before sign-in. The worker's page uses `test.use({ timezoneId: 'Pacific/Kiritimati' })`, its zone is stored as that, and the partner context uses `timezoneId: 'Pacific/Pago_Pago'`, so the partner's date is always before the worker's. (1) Seed with psql: the worker's pick on D-1 and D (D = the partner's current date), the partner's second pick on D-1 (its line is written at seed time), and the worker's pick on the worker's own date (so no pinned line). The worker sits on Home with the partner channel joined. The partner answers D through Daily in its context. The worker's New tab then shows "{partner} answered {Weekday D}'s question" live, unread, with the bell dot, and two `daily_late_answer` lines with distinct weekdays. A tap on D-1's line closes the list, opens `/partner/history` with D-1's row in the viewport and both picks shown, and both late lines are in Old with no dot. The bell dot stays while the both-answered lines are unread, and goes once Daily is opened from the dock. (2) Both contexts in one zone: the partner answers the worker's current question; "You both answered today's question" arrives, and no `daily_late_answer` line is in New or Old. Teardown clears the pair's days and both partners' bell items, and restores both zones to the host zone (`seedPairDays` keeps an existing zone row).
- [x] `_bmad-output/initiative-my-love/ux-live-update-prompt/EXPERIENCE.md` -- the "Other kinds of entries" table gets the late-answer row (line, Past questions at that day, a visit to Past questions or a tap), and the "No line for" bullet drops "a late answer (story 12.4)".

**Acceptance Criteria:**
- Given the worker answered an earlier day's question and the partner had not, when the partner answers it from a zone whose date is still that day, then the worker's bell shows the red dot and New holds "{partner} answered {weekday}'s question", unread, without a reload.
- Given two such late answers, when the worker opens the list, then it holds two late-answer lines, one per weekday.
- Given an unread late-answer line, when the worker taps it, then the list closes, Past questions opens with that day's row on screen showing both picks, the line is in Old with no dot, and the bell's dot goes once nothing else is unread.
- Given the partner answers the worker's current day's question, when the answer arrives, then no late-answer line is added.

## Implementation Notes

- Built by the full-route subagent. Migration `20261129020000_late_answer_notification.sql` applied to the shared local stack; `npm run db:types` left `database.types.ts` unchanged (the kind is text).
- `55_notification_kinds.sql` widens three assertions: NOTIF-KIND-001 lists the new trigger, and NOTIF-KIND-024 (8 to 9) and NOTIF-KIND-031 (7 to 8) count one more unread line, because that file's seed already makes a second pick on an earlier day, which now also adds a late-answer line.
- NOTIF-LATE-019 expects 4 unread both-answered lines: that item is keyed on the pick's id, so the file's delete-and-reinsert of a pick (NOTIF-LATE-011) adds a second one. That is story 12.2's behaviour, left unchanged.
- The pinned-line spec's local `clearPair` moved to `clearPairDaysAndBellItems` in `tests/support/factories/daily-question.ts`, beside a new `replaceZoneSql` (an upsert; `storeZoneSql` keeps or fails on an existing row), so both specs share them.
- Unit tests that count kinds (the bell's every-kind test, the service's kind list) count ten.

## Plan Change Log

## Review Triage Log

### 2026-11-29 — Review pass
- verdicts: 4 findings — high 0, medium 1, low 3, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` the E2E teardown clears days and restores zones while the worker's page is still open, so a late `get_daily_day` can write `Pacific/Kiritimati` back into `user_time_zones` (and `seedPairDays` keeps an existing row) — confirmed: `cleanup` is torn down before `page` (`tests/support/fixtures/cleanup.ts` header); both tests now defer `page.context().close()` right after the clear-and-restore defer, so it runs first (LIFO), as `love-notes-reply-open.spec.ts:74` does. Test teardown only; widens no exposure the plan names.
  - `[low]` `[patch]` E2E-001's bell-dot check after the pick passes on the seeded D-1 lines, so nothing shows a lone late-answer line turning the dot on — added a bell unit test: a lone unread `daily_late_answer` line shows `nav-notifications-dot`, a lone read one does not.
  - `[low]` `[defer]` a late-line tap while already on `/partner/history` pushes a duplicate history entry — confirmed reachable only while the partner loads or failed to load (the only times the header shows there, `App.tsx:917`); the fix needs a new store action, so it is in `deferred` as rare but real.
  - `[low]` `[patch]` the bell's header comment line (~140 columns) and `PastQuestionsPage`'s new `.find(...)` line (112) exceed the surrounding width — rewrapped by hand, no Prettier run.
- Own checks: no `eslint-disable` added. Rewritten assertions, all widening: NOTIF-KIND-001 lists the new trigger; NOTIF-KIND-024 (8 to 9) and NOTIF-KIND-031 (7 to 8) count the late-answer line that file's earlier-day seed now also writes; the bell's every-kind test and the service's kind list count ten. The pinned-line spec's `clearPair` moved to the shared `clearPairDaysAndBellItems`, which throws on a failed delete where it had `expect(error).toBeNull()` (same check, still fails the test). Exposures: the plan names none; the one timing change is test teardown order.

## Design Notes

- Why a separate trigger, not one more insert in `add_both_answered_notification`: the boundary keeps the both-answered line as it is, and its own swallow block means a fault in either insert never affects the other. Same row shape, but a different rule (an earlier date only) and kind.
- Why `detail` holds the date, not the weekday: the tap needs the date to scroll, and the weekday comes from it on the device (`parseEventDate(detail).toLocaleDateString('en-US', { weekday: 'long' })`, the same English names as the server's `FMDay`). A day id would need a new `get_notification_lines` column. The date is unique within the pair's list (`couple_days_pair_day_key`), so the page matches by it.
- The tap reads the whole kind, and so does a visit to Past questions (epic R3: only date lines are read by a tap alone). Two late lines both go to Old on one tap, because the page that opens shows both days.
- Why the E2E uses two zones 25 hours apart: `record_daily_pick` accepts only a pick on the day's date in the zone sent, within five minutes of now. A device clock moved back a day is refused, and a page clock is never set ahead. Kiritimati (UTC+14) and Pago Pago (UTC-11) have no daylight saving, so the partner's date is always before the worker's.

## Verification

**Commands:**
- `supabase migration up && npm run db:types && git diff --stat src/types/database.types.ts` -- expected: no change
- `supabase test db` -- expected: all files pass
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: all pass
- `npx playwright test tests/e2e/daily/daily-late-answer.spec.ts tests/e2e/notes/notification-bell-kinds.spec.ts tests/e2e/partner/partner-history.spec.ts tests/e2e/daily/daily-pinned-line.spec.ts` -- expected: all pass (one run at a time)

## Auto Run Result

Status: built

**Summary:** When the partner answers a question whose date the person has already moved past, the bell's New tab gets "{partner} answered {Weekday}'s question", unread, with its red dot and the bell's. It arrives live, and there is one line per question. A tap closes the list, reads the late-answer lines and opens Past questions scrolled to that day, showing both picks. A visit to Past questions reads them too. An answer to the person's current day adds no such line. The both-answered line and its push are unchanged, so a late answer gives two lines.

**Files changed:**
- `supabase/migrations/20261129020000_late_answer_notification.sql` -- the `daily_late_answer` kind and a swallowing AFTER INSERT trigger on second picks (date before the recipient's current date; `source_id` = day id, `detail` = date)
- `supabase/tests/database/56_late_answer_notification.sql` (26 assertions), `55_notification_kinds.sql` -- the trigger rule, seats, zones, lines, read, fault, grants; the widened trigger list and counts
- `src/services/notificationHistoryService.ts` -- the kind
- `src/components/Navigation/NotificationsBell.tsx` -- the line's sentence, icon and tap (scroll target by date; re-read when already on Partner)
- `src/stores/slices/navigationSlice.ts`, `src/components/PartnerView/PastQuestionsPage.tsx` -- a date-only scroll target and the row's `data-day`
- `src/hooks/useBellVisitReads.ts` -- Past questions reads the kind
- `_bmad-output/initiative-my-love/ux-live-update-prompt/EXPERIENCE.md` -- the late-answer row and rules
- tests: `tests/e2e/daily/daily-late-answer.spec.ts` (2 tests, two zones 25 hours apart), unit tests for the bell, visit hook, Past questions and service; `clearPairDaysAndBellItems` and `replaceZoneSql` in `tests/support/factories/daily-question.ts`, used by the pinned-line spec too

**Review findings:** Quick lens, 4 findings (medium 1, low 3).
- Patched: 3 (the E2E teardown closes the worker page before restoring zones; a unit test for a lone late line's bell dot; two over-wide lines rewrapped).
- Deferred: 1 (a tap while already on Past questions pushes a duplicate history entry; only reachable while the partner loads or failed to load).
- Rejected: 0.

**Follow-up review recommendation:** false. Patched entries: high 0, medium 1, low 2.

**Verification:**
- `supabase migration up && npm run db:types` -- no change to `database.types.ts`
- `supabase test db` -- 43 files, 1394 tests, PASS
- `npm run typecheck` -- exit 0
- `npm run lint` -- exit 0
- `npm run test:unit` -- 293 files, 5896 tests passed
- `npx playwright test` on daily-late-answer, notification-bell-kinds, partner-history and daily-pinned-line -- 15 passed (run before and after the review patches)
- Matrix audit: every row covered by a test that ran (pgTAP NOTIF-LATE-*, bell/visit/page/service unit tests, E2E-001/002; the failed-mark and offline-visit rows by story 12.1's slice tests in the same unit run)

**Residual risks:**
- A tap while already on Past questions (partner loading or load error) adds a duplicate history entry; in `deferred`.
- The E2E's live arrival can come from the `daily_pick` poke or the 30-second re-read; both are "without a reload", and the poke handler is unit-tested (story 12.2).
- Other Playwright specs were not run locally (CI runs them).
