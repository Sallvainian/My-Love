---
epic: epic-notification-bell
date: 2026-11-29
verdict: accepted-with-open-items
criteria: declared
headless: true
---

# Retrospective: Every Notification in the Bell

All five stories are done, and every `Done when` item is met. The browser tests show each item working. One wording bug from where story 12.2 meets story 12.4, a missing request timeout and a few low items are proposed below for later work. None of them blocks acceptance.

## Epic summary

- **Epic:** [epic-notification-bell.md](epic-notification-bell.md), run `20261129-043149-d250` of bmad-loop on `loop/integration`.
- **Tickets, in build order** (`tickets.py status`): every one is `done`. None is still at `built`. `pending_tickets` is empty.

| Ref | Ticket | Status | Plan baseline | Range | Files | +/- |
|---|---|---|---|---|---|---|
| 12.5 | [The update bell's dot turns red](tickets/story-the-update-bell-s-dot-turns-red.md) | done | `f66ba6cd` | `f66ba6cd..593f58ba` | 3 | +89/-2 |
| 12.1 | [The website gets the bell, and love notes show in its New and Old list](tickets/story-the-website-gets-the-bell-and-love-notes-show-in-its-new-and.md) | done | `593f58ba` | `593f58ba..d047802a` | 36 | +3555/-160 |
| 12.2 | [Every other notification shows in the bell](tickets/story-every-other-notification-shows-in-the-bell.md) | done | `d047802a` | `d047802a..a29750ee` | 31 | +4042/-129 |
| 12.3 | [A pinned line says today's question is not answered](tickets/story-a-pinned-line-says-today-s-question-is-not-answered.md) | done | `a29750ee` | `a29750ee..7fd691ce` | 15 | +1025/-23 |
| 12.4 | [The bell says when the partner answered an earlier day's question](tickets/story-the-bell-says-when-the-partner-answered-an-earlier-day-s-que.md) | done | `7fd691ce` | `7fd691ce..45ef54f7` (inferred: last range runs to HEAD) | 18 | +1297/-46 |

- **Ranges:** every baseline is on `HEAD`'s history, and each is older than the next (`git merge-base --is-ancestor`). Each range has one story commit and one loop merge (`merges_measured` = `merge_count` = 1). No revision is binary. The 12.2 range also holds `c91992ed`, a hand commit that fixed AGENTS.md for DW-580. Across the whole epic, 68 files changed, +9831/-183; 59 of them are code, database or test files, +8714/-137 (`git diff --shortstat`).
- **Evidence read:** the epic file; all five story files and plans (frontmatter, `<intent-contract>`, Design Notes, Implementation Notes, Corrections, Auto Run Result); `git_evidence.py` for each range; the run's `ATTENTION` and `journal.jsonl`; `.bmad-loop/policy.toml`; the previous retrospective.
- **Companions:** `ux-live-update-prompt/DESIGN.md` and `EXPERIENCE.md`. They were read only through the stories' diffs (12.1 to 12.4 updated them to the history model), not in full.
- **Run folders:** none in the epic folder.
- **Session logs:** `.bmad-loop/runs/20261129-043149-d250/logs/` holds one dev log per story and `12.1-review-1.log`, 12.3 MB in all. They are gitignored and could be lost. They were not read line by line. Process lessons come from the plans, the journal and `ATTENTION`, so this part has a narrower scope.

## Findings

Two sub-agents produced the findings: an aggregate-views pass and a `bmad-review` pass (adversarial, edge-case and verification-gap lenses over `f66ba6cd..45ef54f7`, weighted toward the boundaries between stories). The parent re-checked each finding marked ✓ at its source. The others are carried as reported and are only deferred.

### Where one story builds on another

| # | Finding | Source | Disposition | Prevention |
|---|---|---|---|---|
| B1 ✓ | **The both-answered line freezes "today's" into its text.** 12.2's trigger stores `detail = null` (shown as "today's") when the question is the person's current date at insert time. Old shows no time, so the next day the line still reads "You both answered today's question". 12.4 solved the same problem the other way: it stores the date and words the weekday on the device. By the owner's 12.2 rule ("today's" only while it is the current date), the line should read the weekday once that day passes. | `supabase/migrations/20261129010000_notification_kinds.sql:313-318`; `src/components/Navigation/NotificationsBell.tsx:145-148` vs `:149-151`; story 12.2 Decision (both-answered wording) | fix now (action 1) | one rule for date wording across kinds (G2) |
| B2 ✓ | **Comments still say only a love note sends the bell's `notifications_changed` poke.** 12.2 also sends it after a photo upload. | `src/api/validation/broadcastSchemas.ts:50`; `src/api/moodSyncService.ts:61-62`; sender at `src/stores/slices/photosSlice.ts:298` | fix now (action 4, comments only) | — |
| B3 ✓ | **The bell's header comment has a garbled sentence.** It reads: 'New holds "Update now" while the pinned Daily line while today's question is unanswered, "Update now" while…'. | `NotificationsBell.tsx:7-9` | fix now (action 4) | — |
| B4 ✓ | **A both-answered line for an earlier day opens Daily, which now shows the new day's question.** The late-answer line beside it opens Past questions at that day. This follows the 12.2 table ("A tap opens: Daily"), so it is built as specified, but the tap lands where that day's result is not shown. | `NotificationsBell.tsx:93` (`LINE_TARGET`); story 12.2 R1 table; story 12.4 Description | open question (Q1) | — |
| B5 | **One tap on a late-answer line reads every late-answer line.** The tap opens Past questions, and epic R3 says a visit to a place reads every line of that kind, so two late lines go to Old together. Story 12.4 R3 says only "the line moves to Old". | `NotificationsBell.tsx:233`; `src/hooks/useBellVisitReads.ts:37-41`; 12.4 plan Design Notes | accept as-is (consistent with epic R3) | — |
| B6 | **Back after a late-answer tap returns to the screen the bell was opened from.** Other lines go through `setView`, which puts Home under the view. Back to the previous screen is the expected behavior. The duplicate entry when Past questions is already open is DW-587. | `NotificationsBell.tsx:235` vs `:246`; `src/stores/slices/navigationSlice.ts:358-371` | accept as-is; DW-587 already open | — |

### Edge cases and robustness

| # | Finding | Source | Disposition |
|---|---|---|---|
| E1 ✓ | **None of the four bell server calls has a request timeout,** unlike the rest of the account-data layer. Every bell read and mark waits on one shared chain (`serializeBell`), so a single stuck call holds up every later read and mark. An online mark also sends no visit moment: the server marks up to the moment the call finally runs, so a queued mark can read lines that arrived after the visit. | `src/services/notificationHistoryService.ts:81,110,124,144` (no `.abortSignal(requestTimeout())`); compare `src/api/dailyQuestionApi.ts:187,205`; `src/stores/slices/notificationsSlice.ts:316-323`, `:580`, `:591` | fix now (action 2) |
| E2 ✓ | **A date-reminder line can be written for a reminder that never fired.** The writer plans from local midnight and keeps every reminder with `fireAt <= now`. A date added after 9:00, with a reminder due that day, therefore gets a line that no local notification matches. The file's own comment says this cannot happen, and the epic's Constraint says a notification and its line never disagree. | `src/services/bellDateReminders.ts:19-21` vs `:99-108` | fix now (action 3) |
| E3 ✓ | **The late-answer date is stored with `v_day.day::text`,** whose format follows the session's `DateStyle` (ISO on Supabase today). `to_char(v_day.day, 'YYYY-MM-DD')` does not depend on that setting. | `supabase/migrations/20261129020000_late_answer_notification.sql:87` | defer (action 5) |
| E4 ✓ | **If the device clock is more than 5 minutes fast, the server drops the reminder without a word.** The app reads 0 inserted as "already stored" and sends again only on the next return, `online` or 9:00. | `20261129010000_notification_kinds.sql:655-659`; `bellDateReminders.ts:125-131` | defer (action 5) |
| E5 | Two open tabs can overwrite each other's kept offline reads, because the read-modify-write has no lock between tabs. | `notificationsSlice.ts:377-441` | defer (action 5) |
| E6 | A kept offline visit carries no partner, so after a re-link before it is sent, it can mark the new partner's older items read. | `notificationsSlice.ts:132-135,448-474` | defer (action 5) |
| E7 | A read date reminder can come back unread: once trimmed out of the newest 50, a same-day resend inserts it again. | `20261129010000_notification_kinds.sql:93-95,350-376` | defer (action 5) |
| E8 | A partner-request line stays after the request is declined or cancelled, and a repeat request adds a line each time. | `20261129010000_notification_kinds.sql:149-178` | defer (action 5) |
| E9 | The 30-second re-read rewrites the lines and their saved copy even when nothing changed. Also, Daily's re-reads now run on every view, including for an account with no partner. | `src/hooks/useBellListener.ts:71-82`; `notificationsSlice.ts:364-374`; `src/App.tsx:570` | accept (12.3 requires the re-read on every view; cost is one small call per visible tab) |

The review's claim that a fast device clock lets a kept visit read the future duplicates DW-579, which already describes it. It is not counted again.

### Verification gaps

| # | Finding | Source | Disposition |
|---|---|---|---|
| V1 | No unit test runs a mark while a read is still loading, so `serializeBell` could be deleted with every test green. There is also no test for "server marked 0 but the screen shows unread" (`|| showsUnread`), and none for a line newer than a kept visit staying unread. | `notificationsSlice.ts:316-323,593-594,214-221`; `tests/unit/stores/notificationsSlice.bell.test.ts` | defer (action 5, one test entry) |
| V2 | No end-to-end test covers the nudge line, and no test covers the dock staying free of dots or "Update now" leaving New once applied. The 8 PM reminder adding no line is shown only by NOTIF-KIND-001 pinning the exact trigger set. | `55_notification_kinds.sql:80-84,258,265`; `src/components/Navigation/AppNavigation.tsx:117,213` (badge code still present, `App.tsx` passes none) | defer (action 5) |
| V3 ✓ | Three existing pgTAP checks that pinned a table's exact trigger set now filter on `notify_push`. The new triggers are pinned by NOTIF-KIND-001/002 instead, and the 12.2 plan explains the change (`:131`, `:148`). The loop's commit `13cc56eb` says "implemented and reviewed via bmad-loop" and nothing more, so AGENTS.md's "say in the commit why it narrows" was not met. | `35_push_devices.sql:700-707`; `49_daily_pick_pushes.sql:74-80`; `50_daily_nudges.sql:191` | accept the coverage; process lesson (action 10) |

### Aggregate views

| # | Finding | Source | Disposition |
|---|---|---|---|
| G1 | **Architecture:** madge finds the same 18 circular imports at both ends, so the epic adds none. New modules: `notificationHistoryService`, `bellDateReminders`, `useBellListener`, `useBellVisitReads`, `dailyUnanswered`. `bellDateReminders` reads the store from a service, as `dateRemindersAtLaunch.ts` already does. Realtime goes through the shared registry and `sendEphemeralBroadcast`, with no new `supabase.channel()` and no `realtime.send` in SQL. | aggregate pass; `moodSyncService.ts:1176-1183`; `useBellListener.ts:89` | accept |
| G2 | **Duplication:** the list of kinds exists in the client (`NOTIFICATION_KINDS`) and in the database check, and the check was re-created in each of the three migrations. The kind-to-place rule lives in four places: `LINE_TARGET`, `VISIT_KINDS`/`PARTNER_HISTORY_KINDS`, `useLoveNotesReadMarker`, and `isDateKind` mirroring the server's date-kind test. Read-marking is written twice on each side (`markBellKindRead`/`markBellLineRead`; `mark_notifications_read`/`mark_notification_item_read`). Date wording follows two rules (B1). The eight swallowing trigger blocks were kept separate on purpose (12.2 Design Notes). | `notificationHistoryService.ts:22-40`; `NotificationsBell.tsx:84-96`; `useBellVisitReads.ts:30-41`; `notificationsSlice.ts:575-652`; `20261129010000_notification_kinds.sql:510-607` | defer (action 5, a refactor candidate: one kind table drives the target, the visit reads and the date test) |
| G3 | **Size:** `NotificationsBell.tsx` went 160 → 305 → 392 → 432 → 462 lines across 12.1-12.4. Its test went 224 → 949 and grew in all five stories. `notificationsSlice.ts` went 183 → 654. Each is still one component or one slice; neither has become a god class yet. The next bell kind should go through the kind table in G2 rather than more branches in `lineText`/`handleLineTap`. | `wc -l` at each merge (aggregate pass) | accept; watch |
| G4 | **Conventions held:** session re-checks after every await; `bellLines` in `signedOutState()`, and both new kinds deleted by `deleteAccountCopies`; the refresher stubbed in both fake-login tests; RLS on, with a single `TO authenticated` SELECT policy pinned by `policies_are`; grants pinned; `parseEventDate` for the late-answer date; fixtures from `merged-fixtures`; the page clock at or behind real time. | `authSlice.ts:255-256`; `localCopy.ts:159`; `54_notification_history.sql:74`; `18_function_execute_grants.sql:114` | accept |
| G5 ✓ | **The ledger lags the code:** DW-580 (AGENTS.md calls the bell native-only) is still `status: open`, but the hand commit `c91992ed` fixed it, and AGENTS.md now names the bell on every surface and both new kinds. | `_bmad-output/initiative-my-love/deferred-work.md:4691-4697`; `c91992ed` | fix now (action 5, close DW-580) |

### Spec-to-implementation reconciliation

- **Met as written:** R1, R2, R4, R5 and R6 and their `Done when` items. Each has an end-to-end test, listed under Behavior verification. Every Boundary held: `supabase/functions/` is unchanged across the range (`git diff --stat` empty), NOTIF-KIND-002 asserts every push trigger still exists, `App.tsx` passes no dock badge, and no trigger sits on `moods` or `interactions`.
- **Beyond the spec, accepted:** R3 says another device shows a read "once its page is refreshed". The build also re-reads every 30 s while the page is visible (`useBellListener.ts:75`), so it shows sooner. B5 is an accepted reading of R3.
- **Not shown end to end:** 12.3 R4 (a missed day rolls over) and 12.1 R6 (a visit opened from a push). Both are covered by component tests only; the plans give the reasons (a page clock may not run ahead; same code path as the dock).

### Process

| # | Finding | Source | Prevention |
|---|---|---|---|
| P1 ✓ | **The riskiest story got the lightest review.** 12.2's plan raised its risk from the ticket's low to high, because the triggers sit in the insert paths of photos, partner requests, events, anniversaries, picks and nudges. It still ran one quick lens. `thorough_review = "high-risk"` reads the ticket's risk, and `trigger = "recommended"` runs a second review only when the dev pass recommends one. The dev pass recommends one only after patching a high finding. Only 12.1 got the four-lens review, through its follow-up session. B1, E2, E4, E7 and E8 all sit in 12.2's code. | 12.2 plan frontmatter (`risk: high`, `review: quick`, `lenses_ran: [quick]`) and Boundaries ("Risk `high` (raised from the ticket's low)"); `.bmad-loop/policy.toml` (`trigger`, `thorough_review`); `journal.jsonl` (one review session, `12.1-review-1`) | action 6 |
| P2 | **Defects sit at story boundaries again, and nothing in the slicing looked for them.** The epic had no refactor-sweep story and no whole-epic review. The previous retrospective's action 7 asked for one; this retrospective's review filled that role again (B1, B2). | epic Notes (five stories, no sweep); previous retro P1 and action 7 | action 7 |
| P3 | **Stories ran large.** Plans 12.1-12.4 carry `warnings: [oversized]`. 12.1 passed the 8,000,000 weighted-token cap at 8,231,834, and the run used 23,052,208 weighted tokens for five stories. | plan frontmatter; run `ATTENTION` | action 8 |

## Behavior verification

Everything ran on `loop/integration` at `45ef54f7`, against the shared local Supabase stack (CLI 3.4.0, the pinned version), with migrations up to `20261129020000` applied. Results:

- `supabase test db`: 43 files, 1394 tests, PASS. This includes `54_notification_history.sql`, `55_notification_kinds.sql` and `56_late_answer_notification.sql`. The `t_reject_every_row` warnings in the output come from the fault-injection tests: they prove a history fault never stops the source insert.
- `npx playwright test` on `tests/e2e/notes/notification-bell.spec.ts`, `notification-bell-kinds.spec.ts`, `tests/e2e/daily/daily-pinned-line.spec.ts` and `daily-late-answer.spec.ts` (Chromium): 16 passed, and the row audit found no leftover rows. The runs drove two partner accounts in real browsers. Observed: a love note's line arrives unread with no reload, and a tap or a dock visit reads it on both sessions. An offline visit counts at its own moment. Old keeps 50 read lines and drops the oldest, and sign-out leaves no lines. The event, photo, date-reminder, partner-request and acceptance lines each arrive. A date line stays unread on a Home visit and wraps at 360 px. The pinned line appears at the device's midnight with no reload and no push, stays through a tap and a reload, goes on an answer (an offline queued answer included), and is absent with no partner. A late answer from a partner one zone-day behind adds its line, and its tap opens Past questions at that day.
- `npm run typecheck` exit 0, `npm run lint` exit 0, `npm run test:unit` 293 files and 5896 tests passed.
- **Not exercised:** the iPhone shell (no native code changed; the bell is web code the shell loads), Safari/WebKit, a real push arriving on a device, and the hosted project.

## Previous-retro follow-through

Source: [epic-reply-in-love-notes-retrospective.md](../epic-reply-in-love-notes/epic-reply-in-love-notes-retrospective.md), Action items (7).

| # | Item (owner) | Landed? | Evidence |
|---|---|---|---|
| 1 | Fix the three comments that say only a text note clears the reply bar (dev loop) | yes | `c88fb550`; `notesSlice.ts:125,129` and `NoteReplyBar.tsx:7-8` now say "text or picture" |
| 2 | Ledger, in one change: new low entries R1-R5, R7 (a)-(c); R7 (d) on DW-572 (PO) | yes | `9a893110`; five entries with `origin: epic 9 retrospective, 2026-11-28` (`deferred-work.md:4644-4676`); DW-572 `progress:` (`:4631`) |
| 3 | A refactor story for `notesSlice.ts`: the reply-day resolution and box carry-over in their own module (PO, then dev loop) | no evidence found | no ticket or ledger entry names it (grep of `tickets.toml` files and `deferred-work.md`) |
| 4 | A story: Back from a question box keeps the half-written note and the place in the thread (PO, then dev loop) | yes, as a ticket | story 13.4, "Back from a reply's question keeps the half-written love note and the place in the thread" (`epic-backlog-fixes`, backlog); not built yet |
| 5 | Remove "and `send-push` joins the day only within the note's pair" from AD-14 (PO with the architect) | yes | the phrase is absent from `architecture-daily-question.md` (grep); `9a893110` edited the file |
| 6 | Optional: "change in the same commit" → "stay green in the same commit" (PO) | yes | `epic-reply-in-love-notes.md:41` |
| 7 | Lesson: an epic with no refactor sweep gets one whole-epic review aimed at story boundaries before closing (PO) | no evidence found | epic 12 has no sweep or whole-epic review story; this retrospective stood in again (P2) |

## Action items

All items are proposed. This run applied nothing.

| # | Action | Owner | Kind | Source |
|---|---|---|---|---|
| 1 | Store the question's date on the both-answered line, as the late-answer line does, and word "today's" or the weekday when the line is shown, so a line in Old never says "today's" after that day. | PO, then dev loop | remediation | B1, G2 |
| 2 | Give the four bell calls `.abortSignal(requestTimeout())`, and send the visit's moment on an online mark (`markNotificationsRead(kind, visitedAt)`), so one stuck call cannot hold the bell's chain or read lines that arrived after the visit. | dev loop | remediation | E1 |
| 3 | Make `bellDateReminders` write a line only for a reminder that could have fired (for example, skip one whose date was created after its `fireAt`), and keep its header comment true. | dev loop | remediation | E2 |
| 4 | Correct the poke comments in `broadcastSchemas.ts:50` and `moodSyncService.ts:61-62` (photos send it too) and the garbled sentence at `NotificationsBell.tsx:7-9`. | dev loop | remediation (comments) | B2, B3 |
| 5 | Ledger, in one change: close DW-580 citing `c91992ed`. Add low entries for E3, E4, E5, E6, E7 and E8. Add one test entry for V1, one for V2, and one refactor candidate for G2 (one kind table drives tap targets, visit reads and the date test). | PO (`bmad-agent-po`) | ledger | G5, E3-E8, V1, V2, G2 |
| 6 | Loop policy: a plan that raises its risk to high gets the thorough review. Either `thorough_review` reads the plan's risk, or the build sets `followup_review_recommended: true` whenever it raises the risk to high. | owner | process | P1 |
| 7 | Slicing: an epic with no refactor-sweep story gets a whole-epic review aimed at story boundaries before it closes. Second time this lesson has come up (epic 9 action 7). | PO | process | P2 |
| 8 | Slicing: when a story's plan is likely oversized (here, a story adding several kinds through new triggers in six insert paths), split it before the build, for example one story per group of kinds. | PO | process | P3 |
| 9 | Decide Q1 (where an earlier day's both-answered line opens). | owner | decision | B4 |
| 10 | Either accept "the plan in the same commit says why" for AGENTS.md's narrowed-assertion rule, or have the loop put the plan's reason in its commit body. | owner | process | V3 |

**Status update (2026-11-29, owner):** actions 1, 2, 3 and 4 are done on PR #542 (action 3 by moving the date-reminder writer to the server, which also removes E4 and fixes E7), as are E5, E6 and Q1 (an earlier day's both-answered line opens Past questions at that day). Action 6: declined by the owner (the setting stays `trigger = "recommended"`); a story whose plan raises its risk is to be caught by the epic retrospective instead, as this one was. Action 10: AGENTS.md now accepts the reason in the plan committed with the change. Actions 5, 7 and 8 remain with the PO.

**Status update (2026-11-29, PO, at closure):** action 5 is done: DW-580, DW-585 and DW-586 are closed, and E3, E8, V1, V2 and G2 are DW-588 to DW-592 (E4 and E7 went with the server-written reminders, E5 and E6 were fixed). Actions 7 and 8 are slicing rules in the initiative's Notes (Decisions 2026-11-29). The epic is closed.

## Decision records

No `adr-*.md` or decisions folder exists in the repository. These decisions pass the test (hard to reverse, surprising without context, a real trade-off). Headless, so they are proposed only and none was written. AGENTS.md's Policy says not to generate repository documentation, so writing any of them needs the owner's yes and a place.

1. **The server, not the devices, writes the date-reminder lines** (updated 2026-11-29; superseded the 12.2 design). The scheduled job `date-reminder-lines` (every 5 minutes) writes each reminder's line at 9:00 in the person's stored zone, whether or not a device opens the app, and records each in the server-only `date_reminder_lines_written` so a zone change or the 50-line trim never writes it twice. The cost: the reminder wording now lives in two places, the phone's `planDateReminders` and the SQL planner `plan_date_reminder_lines`, kept equal by `tests/e2e/notes/date-reminder-parity.spec.ts`; "added or last changed" uses the row's whole `updated_at`. This resolves DW-585 and DW-586. Originally (12.2 plan, Design Notes; `13cc56eb`) devices wrote them, so a day with no device open got no line. Source: PR #542, migrations `20261129030000_server_date_reminder_lines.sql` and `20261129060000_date_reminder_lines_once.sql`.
2. **One history row per source item, grouped into lines when read.** Love notes and photos group by `read_batch`, so an offline visit can split a batch at its own moment and each read call makes exactly one Old line. Source: 12.1 plan, Design Notes; `9097b727`.
3. **Every history trigger swallows its own errors with `raise warning`,** so a fault in the bell never stops a note, photo, request, date or answer from saving. The trade-off: a history fault is silent apart from a database warning. Source: 12.1 Implementation Notes and 12.2 Boundaries; `9097b727`, `13cc56eb`.

## Acceptance verdict

**accepted-with-open-items** (criteria declared in the epic file; machine verdict, no human decision).

- Every ticket is finished, and `pending_tickets` is empty.
- Each `Done when` item has a passing end-to-end test from this run, plus database and unit tests (Behavior verification):
  1. bell and list on the website: `notification-bell.spec.ts`; iPhone app: unit tests only;
  2. each kind adds an unread line, live, that turns read on a tap or a visit: `notification-bell.spec.ts`, `notification-bell-kinds.spec.ts`; the nudge kind by pgTAP and unit tests only (V2);
  3. Old keeps the last 50: `notification-bell.spec.ts`, NOTIF-026..029, NOTIF-KIND-068/069;
  4. the pinned line: `daily-pinned-line.spec.ts`;
  5. a late answer: `daily-late-answer.spec.ts`.
- Boundaries held (Findings, spec reconciliation).
- The open items are B1, E1, E2 and B2/B3 (actions 1-4, proposed fixes), the ledger entries in action 5, and Q1. None stops a requirement from being met. B1 is a wording error in Old, E1 shows only on a stuck network call, and E2 adds an extra reminder line.

## Open questions

- **Q1:** a both-answered line for an earlier day ("You both answered Monday's question") opens Daily, which shows the new day's question. Should it open Past questions at that day, as the late-answer line beside it does? (B4)
- Should the proposed decision records be written, and where, given AGENTS.md's rule against generated repository documentation?
- The session logs were not read line by line, so how each build session handled its dead ends is unknown.

## Assumptions

- The headless argument `epic-notification-bell` matched the `epics` slug, and its folder is `_bmad-output/initiative-my-love/tickets/epic-notification-bell/`. `pending_tickets` was empty.
- The last range (12.4) runs to `HEAD` `45ef54f7`, inferred. No later work had landed.
- The verdict `accepted-with-open-items` is the machine verdict on the evidence alone. No human decision was taken.
- Findings come from two sub-agents. Items marked ✓ were re-checked at their sources. The rest are routed only as deferred ledger entries or accepted observations.
- B5, B6, E9, G1, G3, G4 and V3's coverage were accepted as-is, without the owner.
- Every action item and all three decision records are proposals. Nothing in the tree was changed except this file.
