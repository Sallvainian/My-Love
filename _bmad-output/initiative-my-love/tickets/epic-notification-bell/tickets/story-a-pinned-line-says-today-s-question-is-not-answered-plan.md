---
title: "A pinned line says today's question is not answered"
type: feature
ticket: '3'
created: '2026-11-29'
status: done
baseline_revision: 'a29750eea94bbf3c4704cba9b42789ba40727f49'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - '{project-root}/_bmad-output/initiative-my-love/ux-live-update-prompt/DESIGN.md'
  - '{project-root}/_bmad-output/initiative-my-love/ux-live-update-prompt/EXPERIENCE.md'
  - '{project-root}/_bmad-output/initiative-my-love/tickets/epic-notification-bell/tickets/story-a-pinned-line-says-today-s-question-is-not-answered.md'
warnings: [oversized]
deferred: []
---

<intent-contract>

## Intent

**Problem:** Nothing in the bell tells the person that today's question still waits for their answer (epic R5). Daily's midnight re-read (`useDailyDayRereads`) mounts only on Daily, so no other view learns that a new day has begun.

**Approach:** The line is derived on the device, not stored: it shows while the shown day (`dailyDay`) lacks the person's own pick and no pending queued pick covers it, or while the device's date has moved past the shown day. The bell pins it at the top of New with its red dot and keeps the bell's dot on. `useDailyDayRereads` moves from `DailyQuestion` to `App`, so the midnight and foreground re-reads run on every view (story 13.3 reuses it).

## Boundaries & Constraints

**Always:**
- Copy: "You haven't answered today's question", no exclamation mark; the dock's Daily glyph (`Flame`) on the tint tile; at least 44px tall; semibold with a 10px danger dot, like an unread line.
- Order in New: the pinned line first, then "Update now" (shell only), then the unread lines. Never in Old, never counted as a bell line.
- A tap closes the list and calls `setView('daily')`; it marks nothing and the line stays. Opening the list or Daily never clears it.
- No partner, no line: hidden when `dailyDay` is null or `unlinked`, or when `partnerKnown` is true and `partner` is null.
- The re-read hook keeps its behaviour unchanged; it is mounted once, in `App.tsx` next to `useBellListener`, and removed from `DailyQuestion.tsx`.

**Never:**
- No migration, RPC, push, history row or Realtime change; the 8 PM reminder and every push stay as they are.
- Never touch Daily's dock flame (story 13.3) or the late-answer line (story 12.4).
- Never install an E2E page clock ahead of real time; never link, unlink or reset a pool account; never run the whole Playwright suite.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Unanswered | shown day = device date, state `none` or `partner` | pinned line + its dot, bell dot on | — |
| Answered online | state `me`/`both` | no line; bell dot only for unread lines/update | — |
| Answered offline | pending (not `failed`) queued pick for the shown `day_id` | line goes at once | refused (`failed`) pick: line shows again |
| Midnight passes | device date > shown day (read not yet answered, or offline) | line shows | read answers new day unanswered: still one line |
| Day ahead | shown day > device date | no line | — |
| No partner | `unlinked`, null day, or partner known null | no line | — |
| Other device | answered elsewhere | line stays until this page reloads | — |

</intent-contract>

## Code Map

- `src/hooks/useDailyDayRereads.ts` -- midnight (00:00:05) and `visibilitychange` re-reads of day and streak; unchanged, only its doc comment ("`DailyQuestion` mounts this" becomes `App`).
- `src/components/DailyQuestion/DailyQuestion.tsx:72,119,824-825` -- drop the import, the call and fix the doc sentence that names it.
- `src/App.tsx:562-565` -- mount `useDailyDayRereads()` beside `useBellListener()`/`useBellVisitReads()`.
- `src/stores/slices/dailyDaySlice.ts` -- `dailyDay` (`DailyDayAnswer`), `dailyQueuedPicks` (`day_id`, `failed`); `loadDailyDay` is a local-copy refresher, so it already runs on every signed-in start and `online`, and its read sets `dailyDayLoading` first (so store subscribers re-evaluate at midnight).
- `src/api/validation/dailyQuestionSchemas.ts:16-35` -- snapshot `day`, `day_id`, `state`.
- `src/stores/slices/partnerSlice.ts:114` -- `partner`, `partnerKnown`.
- `src/utils/dateUtils.ts` -- `formatDateISO` (device date).
- `src/components/Navigation/NotificationsBell.tsx` -- `showDot`, the New panel, its empty state, `ROW`, `GROUP_TILE`; keep every existing line test id (`notification-line`, `notification-line-dot`) for bell lines only.
- `src/components/Navigation/__tests__/NotificationsBell.test.tsx` -- existing bell tests and store setup to extend.
- `src/hooks/__tests__/useDailyDayRereads.test.ts` -- fake-timer pattern for the midnight read.
- `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx:346-358` -- "a return to the front re-reads the day" renders `DailyQuestion` alone and relies on the hook being inside it.
- `tests/e2e/notes/notification-bell.spec.ts`, `tests/e2e/notes/notification-bell-kinds.spec.ts` -- assert `nav-notifications-dot` hidden; the pool pair's day is unanswered, so the new line would keep the dot on.
- `tests/support/factories/daily-question.ts` -- `clearPairDays`, `seedPairDays(admin, pair, [{ daysAgo, picks }])` (seeding as `postgres`; a `both` seed can add a `daily_both_answered` bell item, so clear `notifications` after seeding).
- `tests/e2e/daily/daily-question-offline-pick.spec.ts` -- offline pick pattern (`goOffline`, `trace: 'off'`, queue read); `daily-question-offline-and-invite.spec.ts` -- throwaway unlinked account; `tests/e2e/home/events-read-window.spec.ts:160-225` -- page clock five minutes before the live day's midnight, then `fastForward`.

## Tasks & Acceptance

**Execution:**
- [x] `src/stores/dailyUnanswered.ts` -- pure `isTodayUnanswered(state, today)` per the matrix (string compare of `YYYY-MM-DD`) -- one rule the bell and story 13.3 can share.
- [x] `src/App.tsx`, `src/components/DailyQuestion/DailyQuestion.tsx`, `src/hooks/useDailyDayRereads.ts` -- move the hook's mount to App; update both doc comments.
- [x] `src/components/Navigation/NotificationsBell.tsx` -- select `isTodayUnanswered(state, formatDateISO(new Date()))`; render the pinned line (`data-testid="notification-pinned-line"`, dot `notification-pinned-dot`) first in New; include it in `showDot` and the empty-state check; update the header comment.
- [x] `tests/unit/stores/dailyUnanswered.test.ts` -- every matrix row.
- [x] `src/components/Navigation/__tests__/NotificationsBell.test.tsx` -- pinned first above Update now and a love-note line; bell dot with only the pinned line; tap opens Daily, marks nothing, line stays; never in Old; hidden for `unlinked` and for a known null partner; goes when the day turns `me` or a pending queued pick lands; with fake `Date`/`setTimeout` and the hook mounted beside the bell, `fetchDailyDay` mocked: an answered day D shows the line at D+1 00:00:05 and, once the read answers D+1 `none`, exactly one pinned line; offline at midnight (fetch rejects offline) the line still shows.
- [x] `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx` -- render `DailyQuestion` with the hook mounted beside it (as App does), keeping every assertion; say why in the commit.
- [x] `tests/e2e/notes/notification-bell.spec.ts`, `notification-bell-kinds.spec.ts` -- in setup, `clearPairDays` then `seedPairDays([{ daysAgo: 0, picks: 'both' }])` before the existing `notifications` clear, and `clearPairDays` at teardown, so the pinned line stays out of their dot checks; keep every assertion.
- [x] `tests/e2e/daily/daily-pinned-line.spec.ts` -- (A) real clock, pair days cleared: on Home the pinned line is first in New with its dot and the bell dot; open/close keeps both; a tap opens `/daily` and both stay; a reload keeps them; a second context of the same user shows the line; answering on Daily removes line and bell dot at once and Old never holds it; the second context still shows it until a reload, then not. (B) offline on Daily, a pick is queued (no `submit_daily_pick`): line and dot go at once, and stay gone after the drain online. (C) page clock five minutes before the live day's local midnight (behind real time), pair days cleared, on Home: no line (server's day is the device's tomorrow); `fastForward` past 00:00:05: the line and bell dot appear without a reload, and no request to `/functions/v1/` was made. (D) throwaway unlinked account: no pinned line. Clear pair days at teardown.
- [x] `_bmad-output/initiative-my-love/ux-live-update-prompt/EXPERIENCE.md`, `DESIGN.md` -- add the pinned line (row, order, read rule, glyph) and drop "story 12.3" from the "No line for" and follow-up bullets.
- [x] `AGENTS.md` -- the page-clock pitfall names `events-read-window.spec.ts` as "the one exception": name the new spec beside it (docs-only commit).

**Acceptance Criteria:**
- Given a linked person whose question is unanswered, when the device's midnight passes, then "You haven't answered today's question" shows first in New with a red dot and the bell has its dot, with no reload and no push.
- Given the pinned line, when the person taps it or opens Daily without answering, then Daily opens and the line and both dots stay, through a reload.
- Given the pinned line, when the person answers online or queues an answer offline, then the line and its dot go at once, never reach Old, and another device drops it after a reload.
- Given an account with no partner, when the list opens, then there is no pinned line.

## Implementation Notes

- Built by the full-route subagent; no server change, no migration.
- `isTodayUnanswered` lives in `src/stores/dailyUnanswered.ts`; the bell selects it with `formatDateISO(new Date())`. `useDailyDayRereads` is mounted once in `App.tsx`; story 13.3 (epic-backlog-fixes, another epic, so no `tickets.py note`) reuses that mount.
- Scenario C first passed with the hook removed from App (other re-renders turned the line on), so it now also asserts that a `get_daily_day` read starts after the clock passes midnight; it fails without the hook.
- Scenario B closes the after-pick sheet once the queued pick is sent, as it covers the header.
- Verification: the combined Playwright run failed once (2 of 4 runs) on `notification-line` count 0 in 12.3-E2E-001: a date-reminder line ("Tomorrow: Bell reminder …") left on the worker's pair by `notification-bell-kinds.spec.ts`. The spec now clears the pair's `notifications` rows with its days before and after each pool test; 3 combined runs then passed 16/16.

## Plan Change Log

## Review Triage Log

### 2026-11-29 — Review pass
- verdicts: 2 findings — high 0, medium 1, low 1, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` 12.3-E2E-001 waits on the first session's `app-container` after `second.reload()` and never waits for `second`'s day read, so the "another device drops it after a reload" step could pass before `second` drew anything — confirmed at the spec; fixed: a `get_daily_day` observer on `second` armed before the reload (200 awaited), the wait moved to `second`, and a poll until `second`'s `dailyDay.snapshot.state` is `me` or `both` before the dot and line checks; every assertion kept.
  - `[low]` `[patch]` EXPERIENCE.md's new `## The pinned Daily line` heading was inserted inside the "Other kinds of entries" list and carried off its "No line for" bullet — confirmed; the bullet is back as that list's last item, followed by a blank line and the new section.
- Own checks: no `eslint-disable` added. Rewritten tests: `DailyQuestion.nudge.test.tsx` "a return to the front re-reads the day" renders `DailyQuestion` with the hook beside it, as App now mounts it, every assertion kept; `notification-bell.spec.ts` and `notification-bell-kinds.spec.ts` seed today answered by both before their bell-item clear so the pinned line stays out of their dot checks, every assertion kept. Exposures: neither patch changes app timing.

## Design Notes

- Derived, not a server row: the answer state already lives in `dailyDay` and the pick queue, and the epic says it is not a history line; no server change means no push.
- `device date > shown day` counts as unanswered so the line appears exactly at midnight, offline included; a pick needs the device date to equal the shown day, so nothing can have been answered on this device for a day it has not read.
- The selector reads `new Date()`; it re-evaluates on any store change, and the hook's midnight read always sets `dailyDayLoading` first, so the line updates at midnight with no second timer.

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: all pass
- `npx playwright test tests/e2e/daily/daily-pinned-line.spec.ts tests/e2e/notes/notification-bell.spec.ts tests/e2e/notes/notification-bell-kinds.spec.ts tests/e2e/daily/daily-question-offline-pick.spec.ts` -- expected: all pass (one run at a time, `supabase start` on the pinned CLI)

## Auto Run Result

Status: built

**Summary:** While today's question waits for the person's answer, the bell's New list now starts with a pinned line, "You haven't answered today's question", on the Daily flame tile with a red dot, and the bell keeps its red dot. The line is worked out on the device from the day it shows and the offline pick queue; nothing is stored and no push is sent. It appears at the device's midnight without a reload (offline too), stays through a tap (which opens Daily) and a reload, goes at once on an answer or a queued offline answer, never moves to Old, and is absent with no partner. Daily's midnight and return-to-front re-reads now run on every view, mounted once in App, for story 13.3 to reuse.

**Files changed:**
- `src/stores/dailyUnanswered.ts` -- the one rule, `isTodayUnanswered`
- `src/components/Navigation/NotificationsBell.tsx` -- the pinned line first in New, the bell dot, the empty state
- `src/App.tsx`, `src/components/DailyQuestion/DailyQuestion.tsx`, `src/hooks/useDailyDayRereads.ts` -- the re-read hook moved to App
- `tests/unit/stores/dailyUnanswered.test.ts`, `src/components/Navigation/__tests__/NotificationsBell.test.tsx`, `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx` -- unit and component tests, the midnight turn-on included
- `tests/e2e/daily/daily-pinned-line.spec.ts` -- four end-to-end tests (line, tap, reload, answer, other session; offline queue; midnight with a page clock; no partner)
- `tests/e2e/notes/notification-bell.spec.ts`, `notification-bell-kinds.spec.ts` -- today seeded answered so the pinned line stays out of their dot checks
- `_bmad-output/initiative-my-love/ux-live-update-prompt/DESIGN.md`, `EXPERIENCE.md`, `AGENTS.md` -- the pinned line documented; the new spec named as a page-clock exception

**Review findings:** Quick lens, 2 findings, both patched: medium 1 (the second-session reload check in 12.3-E2E-001 waited on the wrong page), low 1 (a misplaced bullet in EXPERIENCE.md). Deferred 0. Rejected 0.

**Follow-up review recommendation:** false. Patched entries: high 0, medium 1, low 1.

**Verification:**
- `npm run typecheck` -- exit 0
- `npm run lint` -- exit 0
- `npm run test:unit` -- 5870 tests, 0 failures
- `npx playwright test` on daily-pinned-line, notification-bell, notification-bell-kinds and daily-question-offline-pick -- 16 passed in each of the last 5 combined runs (one earlier combined run failed on a leftover bell item from another spec; fixed by clearing the pair's bell items, see Implementation Notes)
- Scenario C fails with `useDailyDayRereads()` removed from App (implementer's check).

**Residual risks:**
- The line's midnight turn-on rides on the store change the hook's midnight read makes (`dailyDayLoading`); a future change that stops that read from setting state would leave the line late until the next store change. Covered by the component test and scenario C.
- The rollover to a later day ("returns at the next midnight") is shown in component tests with a faked clock only, since an end-to-end page clock may not run ahead of real time.
