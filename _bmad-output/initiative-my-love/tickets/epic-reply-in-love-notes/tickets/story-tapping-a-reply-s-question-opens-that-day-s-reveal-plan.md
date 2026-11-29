---
title: "Tapping a reply's question opens that day's reveal"
type: feature
ticket: '3'
created: '2026-11-28'
status: done
baseline_revision: '07ac25587ca71723817c66b2f5f1376830123913'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
closes_deferred: [DW-573]
context:
  - '{project-root}/_bmad-output/initiative-my-love/tickets/epic-reply-in-love-notes/tickets/story-tapping-a-reply-s-question-opens-that-day-s-reveal.md'
warnings: [oversized]
deferred:
  - summary: >-
      Past questions opened from a reply's box while offline can jump to that day's row later, when the connection returns, even after the reader scrolled.
    evidence: |-
      The target effect in PastQuestionsPage waits, rather than giving up, while an offline refusal is set and the list has not ended (review patch for Requirement 4). When the copy has no older row, nothing sets dailyHistoryEnd, so the target stays pending; when the device comes back online on the page, PartnerView re-reads, the error clears, the effect pages on and scrolls to the row however far the reader has scrolled since. UNVERIFIED in a browser; found by reading the effect. Clearing the target on the reader's own scroll, or giving up when the offline wait ends without the row, would remove it.
    location: >-
      src/components/PartnerView/PastQuestionsPage.tsx
    severity: low
---

<intent-contract>

## Intent

**Problem:** A reply's question box (stories 9.1, 9.2) is not interactive, so a partner reading a reply cannot get from it to the day it answers.

**Approach:** Make the box a button. A box whose `replyDay.day` equals the device's date (`formatDateISO(new Date())`, the day Daily shows) pushes Daily on top of Love Notes; any other pushes the Past questions page (`openPartnerPage('history', …)`) with a scroll target that `PastQuestionsPage` scrolls to, paging older days until its row is there or the list ends. Both are pushed history entries, so Back lands on Love Notes.

## Boundaries & Constraints

**Always:** Story Requirements 1–5 hold (story file in `context`). Both opens push exactly one history entry with `inApp: true` and `depth: historyDepth() + 1`, so Back (browser, shell swipe, the page's back arrow) returns to `/notes`. The target row is matched by `day_id` (`message.couple_day_id`). The page gives up on the target, leaving the scroll where it is (the top), when the list ends, when its oldest loaded day is older than the target's day, or when a read fails; it waits while `dailyHistory` is `null` (the offline first read fills it from the copy a moment later). Paging uses the slice's own `loadMoreDailyHistory`, only when no first-page or "more" read is in flight. React's `StrictMode` runs effects twice in dev, so the target is never cleared in an effect cleanup.

**Never:** a page showing one past day's reveal; any change to See all (opens the page at its top, no target), the dock (a dock pick still walks to Home, so Back from Daily opened from the dock still goes to Home), the picture viewer or a note with no box; a new view, route or `ViewType`; reading `couple_days` or calling a new RPC; changes to `dailyHistorySlice` paging, the copy, `MessageList` row heights or the reply bar; persisting the target across reloads.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Today's box | `replyDay.day` = device date | `/daily` pushed, Daily shows that day's reveal; Back → Love Notes | — |
| Earlier day in first page | Day among the first 30 loaded | `/partner/history` pushed, that row scrolled into view; Back → Love Notes | — |
| Older than first page | Day older than the 30th row | Page loads more until the row exists, then scrolls to it | A failed "more" gives up, page stays at top with its Retry |
| Offline, day saved | First read refused, copy has the day | List filled from the copy, row scrolled into view | No banner beyond the existing offline one |
| Offline, day not saved | Copy lacks the day (list ends) | Page at its top | — |
| Day never shown | Oldest loaded day already older than target | Gives up, stays at top, no further paging | — |
| No box / no day id | Note without `replyDay`, or `couple_day_id` null | Box absent / rendered as before, not a button | — |
| Picture reply | Box above a picture bubble | Box tap navigates; image tap still opens the viewer | — |
| History restore | Popstate / reload lands on `/partner/history` | No target: page opens at its top, as today | `showPartnerPage` clears the target |

</intent-contract>

## Code Map

- `src/stores/slices/navigationSlice.ts` -- `openPartnerPage(path)` (pushes one entry; add an optional `{ scrollToDay?: { dayId: string; day: string } }` and a `partnerHistoryTarget` state field, set by it, `null` when not given); `showPartnerPage` and non-skip `setView` clear it. Add `openViewAbove(view: ViewType)`: sets `currentView` and resets `settingsPath`/`settingsFromHome`/`partnerPath`/`partnerHistoryTarget` like `setView`, then `pushState({ view, inApp: true, depth: historyDepth() + 1 }, '', withBasePath(pathMap[view]))`. Update the module doc. `historyDepth`, `pathMap`, `withBasePath` are in the file.
- `src/stores/slices/authSlice.ts:~190` `signedOutState()` -- add `partnerHistoryTarget: null` (it names an account's day); `tests/unit/stores/signOutClearsAccountState.test.ts` lists the exact reset fields, add it there.
- `src/App.tsx:218-284` -- popstate and initial load already map `/daily`, `/notes`, `/partner/history` and call `showPartnerPage`; no change expected, read only.
- `src/components/love-notes/NoteReplyBox.tsx` -- `NoteReplyBox({ replyDay, partnerName })`; add a `dayId?: string | null` prop; with a day id render the same card as a `<button type="button">` (keep `data-testid="note-reply-box"`, classes, a text-left/full-width reset, `aria-label` like "Open the daily question of Nov 5"), tap → today ? `openViewAbove('daily')` : `openPartnerPage('history', { scrollToDay: { dayId, day } })`. Fix the "Not interactive" doc line. `PickChips` unchanged.
- `src/components/love-notes/LoveNoteMessage.tsx:359` -- pass `dayId={message.couple_day_id}`.
- `src/utils/dateUtils.ts:150` `formatDateISO` -- the device date, as `dailyDaySlice.ts:569` and `DailyQuestion.tsx:675` use it.
- `src/components/PartnerView/PastQuestionsPage.tsx` -- rows (`data-testid="partner-history-row"`, keyed by `day.day_id`): add `data-day-id`. Read `partnerHistoryTarget`; one effect after the existing `window.scrollTo(0, 0)` one, on `[target, days, history, dailyHistoryEnd, dailyHistoryLoading, dailyHistoryLoadingMore, dailyHistoryError]`, applying the Always rules: row found → `scrollIntoView({ block: 'center' })` (centre keeps it clear of the 4rem sticky bar) and clear the target; else wait/give up/`loadMoreDailyHistory()`. Clearing is a store action (e.g. `clearPartnerHistoryTarget`). Update the component doc.
- `src/components/PartnerView/PartnerView.tsx:143` -- renders the page only once the partner is loaded; no change expected.
- Unit tests to extend: `src/components/love-notes/__tests__/NoteReply.test.tsx:80` ("is not a control: no link or button inside it" asserts the behaviour this story reverses: rewrite it to a no-`dayId` case that still asserts no button, and add tap cases); `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx` (target found, paging until found, give-up cases); navigation slice tests (`grep -rl openPartnerPage tests/unit src/**/__tests__`).
- E2E: `tests/e2e/partner/partner-history.spec.ts` (seeds 35 days with `seedPairDays`, page-of-30 patterns, back checks); `tests/e2e/notes/love-notes-reply.spec.ts` (two partners, `startReply`, `expectBox`, `openNotesJoined`, offline helpers); `tests/support/factories/daily-question.ts` (`seedPairDays`, `readPairDayIdsByDate`, `clearPairDays`); `tests/support/helpers/love-notes.ts` (`deleteOwnPairNotes`); `tests/support/helpers/offline.ts` `goOffline`; `tests/e2e/partner/partner-past-questions-offline.spec.ts` for the offline reload pattern.

## Tasks & Acceptance

**Execution:**
- [x] `src/stores/slices/navigationSlice.ts`, `src/stores/slices/authSlice.ts` -- `partnerHistoryTarget` field + `clearPartnerHistoryTarget`, `openPartnerPage` option, `openViewAbove`, clears in `showPartnerPage`/`setView`/`signedOutState` -- Requirements 1, 2, 5.
- [x] `src/components/love-notes/NoteReplyBox.tsx`, `LoveNoteMessage.tsx` -- box as a button when it has a day id; today vs earlier decision -- Requirements 1, 2.
- [x] `src/components/PartnerView/PastQuestionsPage.tsx` -- `data-day-id` on rows; scroll-to-target effect with paging and give-up -- Requirements 2, 3, 4.
- [x] Unit tests: navigation slice (`openViewAbove` pushes one entry with depth+1, `openPartnerPage` with/without target, `showPartnerPage`/`setView` clear it), `signOutClearsAccountState.test.ts`, `NoteReply.test.tsx` (today → Daily push, earlier → history push with target, no `dayId` → no button), `PastQuestionsPage.test.tsx` (row in list scrolled and target cleared; target older than the list calls `loadMoreDailyHistory` until found; end / oldest-passed / failed read gives up with no scroll; `null` history waits) -- I/O matrix.
- [x] `tests/e2e/notes/love-notes-reply-open.spec.ts` (new) -- one signed-in user, `seedPairDays` 35 days `both` plus today, `love_notes` rows inserted with the admin client naming chosen days, today's sent by the user (an own note) and the earlier ones by the partner (received notes), so both sides of the thread are tapped (today, ~day 20 inside the first page and deep enough to start below the fold, ~day 33 older than 30); [P0] today's box → `/daily`, reveal shown, Back → Love Notes; [P0] day-20 box → `/partner/history`, its row `toBeInViewport()`, Back → Love Notes; [P0] day-33 box → row reached and in viewport; [P1] offline, saved: visit Past questions online once and wait for the day in the `daily-days` copy (as `partner-past-questions-offline.spec.ts` waits), back to Love Notes, go offline and reload, tap the day-20 box → its row in viewport; [P1] offline, missing: Love Notes loaded online only (the box reads through `get_daily_day_by_id` never write the `daily-days` copy, and Past questions is never opened, so no history day is saved), wait for `reply_day` in the saved `love-notes` copy, go offline and reload, tap the day-20 box → `/partner/history` at its top (`window.scrollY` 0); [P1] See all still opens at its top. Teardown deletes the seeded notes and days -- the ticket's Playwright verify.

**Acceptance Criteria:**
- Given a reply whose day is the device's date, when the reader taps its box, then Daily shows that day's reveal, and Back shows Love Notes.
- Given a reply to an earlier day, inside or older than the first 30 loaded, when the reader taps its box, then `/partner/history` shows with that day's row on screen, and Back shows Love Notes.
- Given the reader is offline, when they tap an earlier day's box, then the page shows that row when the day is in the saved history and its top when it is not.
- Given the Partner page, when See all is tapped, then Past questions opens at its top as before; given Daily opened from the dock, Back still goes to Home.

## Implementation Notes

- 2026-11-28: Built by the step-03 subagent; files as in the plan, plus `days` memoised in `PastQuestionsPage` so the target effect's dependencies are complete without a lint suppression.
- The 9.1 unit test "is not a control: no link or button inside it" asserted the behaviour this story reverses; it now covers a box with no day id (still no button) and the tap cases sit beside it.
- E2E offline legs reload online with the thread, box and history reads aborted, load the Partner view's lazy chunk while online, then go offline (dev mode has no service worker). In the "not saved" leg the copy still holds today's day, which the app saves itself, so the page shows that row; the test asserts the target row is absent and `scrollY` is 0.
- Review patches: the target effect waits on an offline refusal (the saved older rows land after the error) and gives up or pages only once the page's own first-page read has settled, seen through a `useAppStore.subscribe` listener (a child's effect runs before `PartnerView` starts that read). `PartnerView.test.tsx`'s store mock gained a no-op `subscribe` for it.

## Plan Change Log

## Review Triage Log

### 2026-11-28 — Review pass
- verdicts: 3 findings — high 0, medium 2, low 1, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` Offline, a saved day older than the rows already in memory is dropped: the refusal sets `dailyHistoryError` and clears loading in one `set` before `appendSavedOlder` appends the saved rows, and the effect gave up on the error — fixed: an offline error neither gives up nor pages; the effect waits for the saved rows and the end flag; unit test "an offline refusal waits for the saved older rows" added.
  - `[medium]` `[patch]` The effect's first run judged stale store state: as a child its effect runs before `PartnerView` calls `loadDailyHistory`, so a list left from an earlier visit (oldest day older than a day completed since, or a copy-filled list with the end flag) made it give up although the fresh read would return the row — fixed: give-up and paging wait for a component-local `firstReadSettled`, set by a `useAppStore.subscribe` listener seeing `dailyHistoryLoading` go true to false; two unit tests added, existing give-up and paging tests settle first.
  - `[low]` `[patch]` `reloadFromCopyThenOffline` hand-typed the thread and day-by-id read globs that `tests/support/helpers/reads.ts` exports, against AGENTS.md's shared-helper rule — fixed: imports `LOVE_NOTES_READ` and `DAILY_DAY_BY_ID_READ`.

### 2026-11-28 — Review pass (follow-up)
- verdicts: 4 findings — high 0, medium 1, low 3, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` `reloadFromCopyThenOffline` in `love-notes-reply-open.spec.ts` still hand-copied the `abortReads` helper (counter, `route.abort()`, its deviation comment) for the thread read, against AGENTS.md's shared-helper rule — fixed: the thread and day-by-id reads go through `abortReads`, the wait reads `notes.count()`.
  - `[medium]` `[patch]` The "offline, a saved day" browser test never met the unloaded list: its online Partner visit aborted the history read, so `loadDailyHistory`'s catch filled the list from the copy with the end flag while still online, and the offline tap found the row on the first effect run; the wait on a `null` history was proved only by a mocked unit test — fixed: that visit's history read is held open (never answers), so the list is still `null` at the offline tap, and the test asserts that premise before tapping.
  - `[low]` `[patch]` The "offline, a day that is not saved" browser test proved only `scrollY` 0, which a target left waiting (the DW-573 state) also gives — fixed: it polls the store's `partnerHistoryTarget` to `null`, so it proves the page gave up.
  - `[low]` `[patch]` Offline with an empty copy the refused first read leaves the history `null`, so the target effect waits forever and the reconnect re-read later scrolls to the row: a second path into DW-573, whose entry names the fix (give up when the offline wait ends without the row) — fixed: `PastQuestionsPage` clears a pending target when the device comes back online, covering both paths; two unit tests (null list, saved rows short of the day) fail without it, one keeps a target while online; `closes_deferred: [DW-573]`. Exposure check: this narrows the DW-573 window and widens none the plan names.

## Design Notes

- The scroll target lives in the store, not the URL: the ticket asks for no reload behaviour, and a URL parameter would make `isPartnerRoute`'s exact matches and App's two ternaries change. A reload on `/partner/history` opens at its top, as today.
- `openViewAbove` exists because `setView` deliberately walks back to Home; Requirement 5 (owner decision) wants Back from this Daily to land on Love Notes, so it pushes instead. Only the box uses it.
- Target effect shape:
  ```ts
  if (!target) return;
  const row = document.querySelector(`[data-day-id="${target.dayId}"]`);
  if (row) { row.scrollIntoView({ block: 'center' }); clearTarget(); return; }
  if (history === null || dailyHistoryLoading || dailyHistoryLoadingMore) return;
  const oldest = days.at(-1)?.day;
  if (dailyHistoryEnd || dailyHistoryError || (oldest && oldest < target.day)) { clearTarget(); return; }
  void loadMoreDailyHistory();
  ```
  Query inside the page's own container ref rather than `document` if convenient; `day_id` is a uuid, safe in the selector.

## Verification

**Commands:**
- `npm run typecheck && npm run lint && npm run test:unit` -- expected: green.
- `npx playwright test tests/e2e/notes/love-notes-reply-open.spec.ts tests/e2e/partner/partner-history.spec.ts tests/e2e/notes/love-notes-reply.spec.ts` -- expected: green, one Playwright run at a time, on the shared local `supabase start` stack.


## Auto Run Result

Status: built

**Summary:** A reply's question box is a button. A box whose day is the device's date pushes Daily on top of Love Notes (`openViewAbove('daily')`, one history entry, so Back returns to Love Notes while a dock pick still walks down to Home); any other day pushes Past questions (`openPartnerPage('history', { scrollToDay })`), which scrolls that row to the middle of the screen, paging older days with `loadMoreDailyHistory` until it is there, and gives up at the top when the list ends, the day was passed, or an online read fails. Offline it waits for the saved rows, and gives up if the device comes back online first. The target lives in the store, is cleared by a history restore, a dock pick and sign-out, and is never in the URL. A box with no day id stays a plain box; See all still opens at the top.

**Files changed:**
- `src/stores/slices/navigationSlice.ts` — `partnerHistoryTarget`, `clearPartnerHistoryTarget`, `openPartnerPage`'s `scrollToDay`, `openViewAbove`.
- `src/stores/slices/authSlice.ts` — target reset on sign-out.
- `src/components/love-notes/NoteReplyBox.tsx`, `LoveNoteMessage.tsx` — the box as a button with the day id; today vs earlier.
- `src/components/PartnerView/PastQuestionsPage.tsx` — `data-day-id` on rows; scroll-to-target effect; a pending target given up on reconnect (follow-up pass).
- Tests: `NoteReply.test.tsx`, `PastQuestionsPage.test.tsx`, `PartnerView.test.tsx` (mock `subscribe`), `navigationSlice.partnerPage.test.ts`, `signOutClearsAccountState.test.ts`, new `tests/e2e/notes/love-notes-reply-open.spec.ts`.

**Review findings:** first pass: 3 patched (medium 2, low 1). Follow-up pass: 4 findings, 4 patched (medium 1, low 3), 0 deferred, 0 rejected; the fourth applies DW-573's named fix, declared in `closes_deferred`.

**Follow-up review recommendation:** false — a follow-up pass that patched no `high`.

**Verification:** after the follow-up patches: `npm run typecheck` — exit 0; `npm run lint` — exit 0; `npm run test:unit` — 287 files, 5684 tests passed; the two new reconnect unit tests fail with the fix disabled; `npx playwright test tests/e2e/notes/love-notes-reply-open.spec.ts tests/e2e/partner/partner-history.spec.ts tests/e2e/notes/love-notes-reply.spec.ts` — 18 passed.

**Residual risks:** none new. A target stays pending while the device stays offline with no saved row for the day (the page sits at its top, as the plan asks); the reconnect give-up removes the later jump DW-573 recorded.
