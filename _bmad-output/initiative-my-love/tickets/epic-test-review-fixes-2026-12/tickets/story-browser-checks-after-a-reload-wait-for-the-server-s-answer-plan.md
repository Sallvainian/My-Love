---
title: "Browser checks after a reload wait for the server's answer"
type: bugfix
ticket: '3'
created: '2026-12-03'
status: done
baseline_revision: '5ebc2f26c26e621aadb77af639c00c3ed630b0d1'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - _bmad-output/test-artifacts/test-review/verified-findings-2026-12-02.md
warnings: [oversized]
deferred:
  - summary: >-
      Specs that arm a plain read observer just before a reload can fail with "No response received" when the page being left starts the same read.
    evidence: |-
      `interceptNetworkCall`'s observe mode (and the standalone `observeOn`) takes the first matching request whichever document sent it, and throws when the reload cuts that request off. Story 17.3 met it in `tests/e2e/daily/daily-pinned-line.spec.ts`, test 12.3-E2E-004: 1 failed of 37 on the first full run of the ticket's eight-spec command, then 3 of 3 with the order forced (a held day read started on the page being left after the observer was armed). That test now uses `observeReadAfterNavigation` (`tests/support/helpers/read-after-navigation.ts`), which takes only a read the loaded document sent. The same pattern is left in the same file's second-session reload (`observeOn` on `DAILY_DAY_READ`, then `second.reload()` at line 184): Daily re-reads the day on every channel join (`useDailyPickListener.ts:81-82`), and `second` joined long before, so the exposure there is small and it was not reproduced. No other spec was swept. UNVERIFIED: how many other sites arm a plain observer before a `reload` or `goto` on a read the page being left starts by itself (the bell's lines on every channel join and every 30 seconds, the daily day on every channel join). Fix: sweep `tests/e2e` for that pattern and switch each site to `observeReadAfterNavigation`. Found by story 17.3's build and its review (2026-12-03, quick lens).
    location: >-
      tests/e2e/daily/daily-pinned-line.spec.ts:178
    severity: low
---

<intent-contract>

## Intent

**Traces:** E17-REQ-07, E17-REQ-17, INV-1, INV-2, INV-3, INV-5, INV-6

**Problem:** After a reload the app draws the copy saved on the device first, so thirteen checks of section C (items 28, 34, 51 to 56, 64, 65, 68, 76, 77) can pass before the reloaded page's own read has answered. A wrong server answer then passes some runs and fails others.

**Approach:** Nine fixes in six specs: each arms the reloaded page's read before the load, waits for its answer and for the store to hold it, and only then runs the checks it already had. The bell's read glob moves into `tests/support/helpers/reads.ts`.

## Boundaries & Constraints

**Always:**
- INV-1: change only test files, test support files and ticket files.
- INV-2: a change needed outside those files goes in the plan's `deferred` list, not the diff.
- INV-3: each changed test fails while its named behaviour is broken, three runs in a row for each break.
- INV-5: every moved or delayed check keeps its locator and its assertion.
- INV-6: no changed test file passes 1,000 lines or waits on a fixed `setTimeout`.
- Arm every read before the `goto` or `reload` that sends it; in a two-page step each wait names the page that reloads.
- A break made for a proof (a routed answer, an admin write, app code) is temporary: `git status --short src` is empty and no break line is left in a spec before the commit.

**Never:**
- No app code change, migration or stack reset in the commit. No `prettier --write`; match the surrounding style by hand, 100 columns.
- No new test, and no check removed or reworded.
- Not the 43 network-first findings the source lists as not holding.
- Not story 17.22's work (new dock, bell and offline-strip tests in the notification-bell specs).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E17-REQ-07 (C28) | Pinned line, "a reload keeps them" | Reload's `get_daily_day` answers today as answered by this user | Fails at the dot or line check | Red 3 of 3 |
| E17-REQ-07 (C34) | Event page reload | Event deleted on the server before the reload | Fails at the page, heading or URL check | Red 3 of 3 |
| E17-REQ-07 (C51+52, C53+54, C55+56) | Three reload steps of the reply spec | Reloaded thread answer has no `couple_day_id` on a reply, own page alone, then partner's alone | Each step fails on the page that got the answer | Red 3 of 3 for each of 6 breaks |
| E17-REQ-07 (C64) | Reminder line after a second start | Reloaded bell answer holds a second "Tomorrow" line | `toHaveCount(1)` fails | Red 3 of 3 |
| E17-REQ-07 (C65) | Line still unread after a reload | Reloaded bell answer holds the line as read | The dot or line check fails | Red 3 of 3 |
| E17-REQ-07 (C68) | Second session after the tap | Dot stays on (temporary app break) | The hidden-dot check fails | Red 3 of 3 |
| E17-REQ-07 (C76+77) | Wedding page | Page leaves once the couple-settings answer lands: on every load, then on a reload only (temporary app break) | Fails at the first-load check, then at the reload check | Red 3 of 3 for each |
| E17-REQ-17 | A finding no longer true | None found at planning (read at `5ebc2f26`) | Evidence recorded, test unchanged | n/a |

</intent-contract>

## Code Map

- `tests/support/helpers/reads.ts` -- read globs. Add `NOTIFICATION_LINES_READ = '**/rest/v1/rpc/get_notification_lines'` with a doc line (a POST, `notificationHistoryService.fetchNotificationLines`), beside the other RPC globs.
- `tests/e2e/daily/daily-late-answer.spec.ts:59` -- local `NOTIFICATION_LINES_READ`; used at 199 and 310. Import the shared one instead.
- `tests/e2e/auth/login.spec.ts:149` -- types the glob in `page.route`. Use the constant.
- `tests/support/helpers/local-copy.ts` -- `savedLocalCopy` reads a copy's `value`. Each row also has `savedAt` (`src/services/localCopy.ts:132`, `Date.now()` at every write), and a copy is written right after the store takes a server answer.
- `tests/e2e/daily/daily-pinned-line.spec.ts:127-132` (reload at 128) -- C28: `page.reload()` with no read armed. Lines 167-175 show the armed pattern. Store signal: `dailyDayAnswers` (`dailyDaySlice.ts:177`), 0 at start, +1 for each server answer shown.
- `tests/e2e/navigation/settings-navigation-rules.spec.ts:125-129` -- C34. Store signal: `eventsIsLoading` (`eventsSlice.ts:461`, cleared at 517 with the server's rows). `EventPages.tsx:236` renders nothing once the store has no such event; it leaves after the by-id read (`:221`).
- `tests/e2e/notes/love-notes-reply.spec.ts:362-363, 555-556, 591-592` -- C51 to C56: `own.reload(); partner.reload();`. `observeOn`, `LOVE_NOTES_READ`, `SECOND_CONTEXT_READ_TIMEOUT` already imported. Store signal: `notesIsLoading` (`notesSlice.ts:1235` raised, `:1378` cleared with the server's rows), as `openingSettled` in `tests/support/helpers/love-notes-first-frame.ts:149` polls.
- `tests/e2e/notes/notification-bell-kinds.spec.ts:389-393` -- C64 (test 12.2-E2E-004). No `interceptNetworkCall` in its fixtures yet.
- `tests/e2e/notes/notification-bell.spec.ts` -- C65: test 12.1-E2E-001, `page.reload()` at 183 under "both are there after a reload". C68: test 12.1-E2E-002, `second.reload()` at 232 then `bellDot(second)` `toBeHidden`, then the Old tab line. `closeBell` and `BELL_LINES_KIND` exist in the file.
- `src/stores/slices/notificationsSlice.ts:449-459` -- the bell's read: sets `bellLines`, then saves the `bell-lines` copy. No loading flag, so the copy's `savedAt` is the signal.
- `tests/e2e/settings/date-pages.spec.ts:109-120` -- C76+77. `DatePages.tsx:177,205`: `settings-date-row` is enabled once `coupleSettings.status === 'linked'`; on a first load nothing is saved, on a reload the saved copy enables it at once. `datesSlice.ts:567-568` sets the store, then saves the `couple-settings` copy (`COUPLE_SETTINGS_COPY_KIND`, `:150`).

## Tasks & Acceptance

**Execution:**
- [x] `tests/support/helpers/reads.ts`, `tests/e2e/daily/daily-late-answer.spec.ts`, `tests/e2e/auth/login.spec.ts` -- add the constant, delete the local one, import it in both specs -- one `*_READ` constant for the bell's read; no check changes.
- [x] `tests/support/helpers/local-copy.ts` -- add `localCopySavedAt(page, kind)` returning the row's `savedAt` or `null`, sharing the row read with `savedLocalCopy` -- the settle signal where the store has no flag.
- [x] `tests/e2e/daily/daily-pinned-line.spec.ts` -- C28: arm `interceptNetworkCall({ method: 'POST', url: DAILY_DAY_READ })` before `page.reload()`, expect 200, poll `dailyDayAnswers` above 0, then the three existing checks.
- [x] `tests/e2e/navigation/settings-navigation-rules.spec.ts` -- C34: arm `UPCOMING_EVENTS_READ` before the date page's `page.reload()`, expect 200, poll `eventsIsLoading` false, expect `settings-event-page` visible, then the URL and heading checks as they are.
- [x] `tests/e2e/notes/love-notes-reply.spec.ts` -- C51 to C56: a spec-local `reloadThread(page)` arms `observeOn({ page, method: 'GET', url: LOVE_NOTES_READ, timeout: SECOND_CONTEXT_READ_TIMEOUT })`, reloads, expects 200 and polls that page's `notesIsLoading` false; call it for `own` then `partner` in place of the three reload pairs.
- [x] `tests/e2e/notes/notification-bell-kinds.spec.ts` -- C64: take the page's `Date.now()`, arm `NOTIFICATION_LINES_READ` (POST) before `page.reload()`, expect 200, poll `localCopySavedAt(page, 'bell-lines')` above that time, then the four existing lines.
- [x] `tests/e2e/notes/notification-bell.spec.ts` -- C65: the same wait before the three checks after `page.reload()`. C68: arm the read on `second` with `observeOn` before `second.reload()`, expect 200, and move `bellDot(second)` `toBeHidden` to after the Old-tab line check, with `closeBell(second)` before it.
- [x] `tests/e2e/settings/date-pages.spec.ts` -- C76+77: arm `COUPLE_SETTINGS_READ` (GET) before `page.goto` and again before `page.reload()`, expect 200 each time; after the reload also poll the `couple-settings` copy's `savedAt` above the page's time taken before the reload; expect `settings-date-row` enabled before the heading check each time. Add to the header that the Wedding test waits for its reads.
- [x] Proof runs -- for each break in Design Notes: make it, run the one test three times, one single run after another (`--workers=1 --retries=0`), record each run's failing line, undo it; a break that is not red all three times means the wait is wrong, so fix what the test waits on; then the green runs. Record all thirteen findings under their nine fixes in Implementation Notes.

**Acceptance Criteria:**
- E17-REQ-07: WHEN a changed test loads or reloads a page, the test shall arm that page's read before the load.
- E17-REQ-07: WHEN a changed test has loaded or reloaded a page, the test shall see the armed read answer 200 before its checks run.
- E17-REQ-07: WHEN a reply test reloads a page, the test shall wait until that page's `notesIsLoading` is false before its box checks.
- E17-REQ-07: The test of item 68 shall check the dot hidden only after the Old-tab line of the reloaded page is shown.
- E17-REQ-07: The Wedding page test shall wait until `settings-date-row` is enabled before each heading and address check.
- E17-REQ-07: WHEN the tests tree is searched for `**/rest/v1/rpc/get_notification_lines`, the search shall find it in `tests/support/helpers/reads.ts` only.
- INV-5: Each moved or delayed check shall keep its locator and assertion.
- E17-REQ-17: IF a finding no longer holds, THEN the evidence shall be recorded here and the test left unchanged.

## Implementation Notes

Read at `5ebc2f26`: each of the thirteen sites still reloaded (or loaded) with no read armed and checked at once, so all thirteen findings hold and E17-REQ-17 applies to none.

**Shared pieces.**
- `tests/support/helpers/reads.ts:153` now holds `NOTIFICATION_LINES_READ`. `daily-late-answer.spec.ts` imports it in place of its local constant (its two uses are unchanged) and `login.spec.ts` passes it to the `page.route` that typed the glob. No check changed in either file.
- `tests/support/helpers/local-copy.ts` has `localCopySavedAt(page, kind)`: the row's `savedAt`, or `null`. It and `savedLocalCopy` both read through one private `savedCopyRow`, so the store is opened the same way for both. `savedLocalCopy` answers what it answered before.

**The nine fixes.** Each arms the read before the load, expects 200, waits on a sign that the store took the answer, then runs the checks it already had. Every locator and assertion is the one the test had (INV-5); the only check that moved is the hidden-dot check of item 68.

| Fix | Findings | Test | Read armed before | Store signal after the 200 | Checks that follow |
| --- | --- | --- | --- | --- | --- |
| 1 | 28 | `daily-pinned-line.spec.ts`, 12.3-E2E-001, "a reload keeps them" | `page.reload()` (line 134) | `dailyDayAnswers` above 0 | dot, list, pinned line (139 on) |
| 2 | 34 | `settings-navigation-rules.spec.ts`, "should reload a list page and a date page to themselves" | the date page's `page.reload()` (128) | `eventsIsLoading` false | `settings-event-page` visible (135, added as the plan says), then URL and heading as they were |
| 3 | 51, 52 | `love-notes-reply.spec.ts`, text reply test | `reloadThread(own)`, `reloadThread(partner)` (382, 383) | that page's `notesIsLoading` false | the box checks of both pages (388 on) |
| 4 | 53, 54 | same file, picture with text | the same (575, 576) | the same | box, picture, next note (581 on) |
| 5 | 55, 56 | same file, picture with no text | the same (611, 612) | the same | 613 to 615 |
| 6 | 64 | `notification-bell-kinds.spec.ts`, 12.2-E2E-004 | `page.reload()` (402) | `bell-lines` copy's `savedAt` above the page's `Date.now()` taken before the reload | dot, list, one line, one row (405 on) |
| 7 | 65 | `notification-bell.spec.ts`, 12.1-E2E-001 | `page.reload()` (194) | the same | dot, line text, line dot (197 on) |
| 8 | 68 | same file, 12.1-E2E-002 | `second.reload()` (250), on `second` | the Old-tab line of `second` (254), which the saved copy cannot show | `closeBell(second)`, then the dot hidden (258), now last |
| 9 | 76, 77 | `date-pages.spec.ts`, Wedding | `page.goto` (124) and `page.reload()` (133) | `settings-date-row` enabled (126); after the reload the `couple-settings` copy's `savedAt` above the page's time, then the row enabled (140) | heading, then URL |

`reloadThread` is local to `love-notes-reply.spec.ts` (line 282). The header of `date-pages.spec.ts` says the Wedding test waits for its reads.

**Which observer each fix uses** (see the Plan Change Log for why two kinds):
- Fixes 1, 6, 7 and 8 use `observeReadAfterNavigation` (`tests/support/helpers/read-after-navigation.ts`), which takes only a read the loaded page sent. The page being left can start these reads by itself: the bell re-reads on every channel join and every 30 seconds (`useBellListener.ts:70-72, 88`), and the day is re-read on every channel join (`useDailyPickListener.ts:81-82`).
- Fixes 2, 3, 4, 5 and 9 use `interceptNetworkCall` / `observeOn` as planned. The page being left starts none of these reads by itself: the thread and the couple settings are read at start, on reconnect and when the view opens (the saved-copy refreshers, run from `App.tsx:565` and `:663`, and `useLoveNotes.ts:140-144`), and an event page that holds its event asks for nothing (`EventPages.tsx:187-201`; the first channel join does not re-read, `useDatesChangedListener.ts:70-76`). Fix 2's glob also pins a query parameter, which the navigation helper refuses.

**Red runs (INV-3).** Each break was made alone and the one test run three times, one run after another: `npx playwright test <spec> -g <title> --project=chromium --workers=1 --retries=0`. Every run ended `1 failed` at the line shown (line numbers are the committed file's). The spec or app file was restored from a copy after each; `git status --short src` was empty after each app break, and `grep -rn PROOF-BREAK tests src` finds nothing.

| Break | How it was made | Failed at, 3 of 3 | Error |
| --- | --- | --- | --- |
| C28 | route on the reload's `get_daily_day`: `state` `me`, a choice and a pick time | `daily-pinned-line.spec.ts:139` | bell dot expected visible, not found |
| C34 | the seeded event deleted with `supabaseAdmin` before the reload | `settings-navigation-rules.spec.ts:135` | `settings-event-page` expected visible, not found |
| C51+52, own page | route on `own`'s thread read: `couple_day_id` null | `love-notes-reply.spec.ts:388`, loop on `own` | reply one's box not found |
| C51+52, partner's page | the same route on `partner` | `:388`, loop on `partner` | reply one's box not found |
| C53+54, own page | the same on `own` | `:581`, loop on `own` | the picture reply's box not found |
| C53+54, partner's page | the same on `partner` | `:581`, loop on `partner` | the picture reply's box not found |
| C55+56, own page | the same on `own` | `:613` | box not found on `own` |
| C55+56, partner's page | the same on `partner` | `:614` | `toHaveCount(1)` received 0 on `partner` |
| C64 | route on the reload's bell read: a copy of the reminder row under a new `line_key` | `notification-bell-kinds.spec.ts:407` | `toHaveCount(1)` received 2 |
| C65 | route on the reload's bell read: `is_read` true and a `read_at` | `notification-bell.spec.ts:197` | bell dot expected visible, not found |
| C68 | app code, `NotificationsBell.tsx:264`: the dot also shown when the page was reloaded | `notification-bell.spec.ts:258` | dot expected hidden, received visible |
| C76+77, every load | app code, `datesSlice.ts:567`: the store gets `{ status: 'unlinked' }` in place of the server's row | `date-pages.spec.ts:126` | `settings-date-row` expected enabled, not found |
| C76+77, reload only | the same, only when the navigation type is `reload` | `date-pages.spec.ts:140` | `settings-date-row` expected enabled, not found |

- The routed breaks are `page.route` handlers that fetch the real answer, edit it and fulfil. Both observers watch the request, not a route of their own, so the answer they see is the one the page got.
- The reply route set `couple_day_id` null on every row of the answer: the step's reply rows are the only rows that had one. In the two looped steps one extra temporary line printed which page the loop was on, since both pages fail at the same line; the last line printed before each failure named the page whose answer was changed, 3 of 3.
- C28, C64, C65 and C68 were proven twice: first with the planned observer, then again, three runs each, after the observer changed (the lines above are from the second set).
- The old tests were not run against these breaks. That they could pass is read from the source's findings and from the code: the saved copy is laid before the server answers.

**Green runs, app code restored.**
- The Verification command on the eight specs, 4 workers: first run `36 passed, 1 failed` (12.3-E2E-004, see the Plan Change Log); after that test's wait was fixed, `37 passed` and the row audit reported no leftover rows.
- `npm run typecheck` exit 0. `npm run lint` exit 0. `npm run test:unit` exit 0: 337 files, 6,488 tests.
- `grep -rnF "**/rest/v1/rpc/get_notification_lines" tests src scripts`: one line, `tests/support/helpers/reads.ts:153`.
- `git status --short src`: empty.
- Sizes: `login.spec.ts` 209, `daily-late-answer.spec.ts` 404, `daily-pinned-line.spec.ts` 338, `settings-navigation-rules.spec.ts` 288, `love-notes-reply.spec.ts` 690, `notification-bell-kinds.spec.ts` 485, `notification-bell.spec.ts` 417, `date-pages.spec.ts` 165, `reads.ts` 175, `local-copy.ts` 181. None waits on a `setTimeout` (INV-6).

Nothing was needed outside test files, test support files and this plan, so `deferred` stays empty (INV-1, INV-2).

**Limit of the `savedAt` signal.** The page's time is taken a few milliseconds before the reload. A bell or couple-settings write the page being left makes inside those milliseconds also passes the `savedAt` check; the test then relies on the 200 alone for that run. A healthy run is not affected.

**Review patch, 2026-12-03: the saved-copy wait reads its time from the loaded page.** This replaces the wait of fixes 6, 7 and 9 (reload) described above, and the limit in the paragraph just above no longer applies.
- `tests/support/helpers/local-copy.ts` now exports `savedByLoadedDocument(page, kind)` in place of `localCopySavedAt`, which is gone. It answers `true` when the copy's `savedAt` is later than the moment the document now showing finished parsing. That moment is read in the loaded page after the reload, from its own navigation timing (`domInteractive`), and put on the `Date.now()` clock `savedAt` uses. The page being left stops running when the new document is committed, which is before it is parsed, so none of its writes can pass; the loaded page's scripts run only after it is parsed, so each of its writes does.
- The three specs poll `savedByLoadedDocument(...)` to be `true` after the 200: `notification-bell-kinds.spec.ts:403`, `notification-bell.spec.ts:198`, `date-pages.spec.ts:135`. None reads a time on the old page any more. No check changed.
- `BELL_LINES_KIND` moved to `tests/support/helpers/local-copy.ts`; both bell specs import it and neither types `'bell-lines'`. `BELL_PENDING_KIND` stays in `notification-bell.spec.ts`, its only user.

The gap the review named, shown once with temporary lines in 12.2-E2E-004 (removed): the page being left ran `loadBellLines()` and saved the copy just before the reload, and the loaded page's bell read was held by a route. With the loaded page drawn and its read waiting, the old comparison (`savedAt` above the old page's time) was already true and `savedByLoadedDocument` was false, 3 runs of 3. Once the read was released it turned true and the test passed.

Red runs again, since the wait changed. Each break made as before, three runs one after another with `--workers=1 --retries=0`, every run `1 failed`:

| Break | Failed at, 3 of 3 | Error |
| --- | --- | --- |
| C64, a second reminder row in the reload's bell answer | `notification-bell-kinds.spec.ts:406` | `toHaveCount(1)` received 2 |
| C65, the line read in the reload's bell answer | `notification-bell.spec.ts:199` | bell dot expected visible, not found |
| C76+77, reload only (app code, `datesSlice.ts:567`) | `date-pages.spec.ts:138` | `settings-date-row` expected enabled, not found |

Breaks undone; `git status --short src` empty and `grep -rn PROOF-BREAK tests src` finds nothing. Green after: `npx playwright test tests/e2e/notes/notification-bell-kinds.spec.ts tests/e2e/notes/notification-bell.spec.ts tests/e2e/settings/date-pages.spec.ts`, `14 passed`, row audit clean. Test-project typecheck and eslint on the four edited files exit 0. Sizes now: `notification-bell-kinds.spec.ts` 484, `notification-bell.spec.ts` 419, `date-pages.spec.ts` 163, `local-copy.ts` 197.

## Plan Change Log

### 2026-12-03 — build
- **Fixes 1, 6, 7 and 8 use `observeReadAfterNavigation`, not `interceptNetworkCall` / `observeOn`.** The planned observer takes the first matching request whichever document sent it, and throws "No response received" when the reload cuts that request off. Measured in one run with temporary request logging (removed): in 12.2-E2E-004 the page being left started its channel-join bell read 99 ms before the observer was armed, and the window between arming and the reload is about 20 ms, so a slower join lands in it. The shared helper was written for this fault (DW-524, DW-280) and is armed before the reload as the plan requires. The acceptance criteria are met unchanged. Because of this, 12.2-E2E-004 and 12.1-E2E-001 did not need `interceptNetworkCall` added to their fixtures, and `notification-bell.spec.ts` did not need `observeOn`.
- **12.3-E2E-004 of `daily-pinned-line.spec.ts` changed its observer the same way (lines 322-324), though it is not one of the nine fixes.** It failed in the first full run of the Verification command with `NetworkInterceptError: No response received for the request` at its `page.reload()`. Cause, measured with the same temporary logging: sign-in starts two day reads, the second about 20 ms after the first ends; in a passing run the second started 15 ms before the observer was armed and the reload aborted it (`net::ERR_ABORTED`); when it starts after the arming the observer takes it and fails. The fault was in the file before this story (`signIn` returns once `app-container` shows, `tests/support/helpers/throwaway-account.ts:51`). Proof: with a temporary line that starts a held day read on the page being left after the arming, the old observer failed 3 of 3 with that same error and the new one passed. No check in the test changed.
- **C68's break is "the dot shown when the page was reloaded", not "always shown".** An always-shown dot fails the test earlier, on the first page's own hidden-dot check after the tap (line 234), and never reaches the check this story moved. Only `second` reloads in that test.
- **C76+77's break replaces the store's value only; the copy is still saved as the server's row.** The page then leaves exactly when the answer lands, with the copy's `savedAt` moving as it does in the real app, so the red run fails at the row check and not at the wait.
- **The copy kinds are written as literals in two specs** (`'bell-lines'` in `notification-bell-kinds.spec.ts`, `'couple-settings'` in `date-pages.spec.ts`), as the specs that already read those copies do; `notification-bell.spec.ts` uses its existing `BELL_LINES_KIND`.

## Review Triage Log

### 2026-12-03 — Review pass
- verdicts: 4 findings — high 0, medium 0, low 4, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` The saved-time wait of C64, C65 and C76+77 could pass on a write made by the page being left (`notification-bell-kinds.spec.ts`, `notification-bell.spec.ts`, `date-pages.spec.ts`, and the doc comment of `localCopySavedAt`) — real: the time it compared with was read on the old page, which runs until the reload commits and re-reads the bell on every channel join and every 30 seconds (`useBellListener.ts:70-72, 88`), each read saving the copy with `Date.now()` (`notificationsSlice.ts:449-455`). The checks then ran on the 200 alone, which is the gap the wait exists to close. Patched by the builder: `savedByLoadedDocument(page, kind)` replaces `localCopySavedAt` and compares `savedAt` with the moment the loaded document finished parsing, read in that document after the reload; all three specs use it. The gap was shown once (old comparison already true, new helper false, 3 of 3), and the C64, C65 and C76+77 reload-only breaks were made again: red 3 of 3 each (Implementation Notes, "Review patch"). Checked against the exposure the notes named ("Limit of the `savedAt` signal"): the patch closes it and widens none.
  - `[low]` `[patch]` `'bell-lines'` typed as a literal in `notification-bell-kinds.spec.ts` while `notification-bell.spec.ts` defined `BELL_LINES_KIND` — real: AGENTS.md moves a constant a sibling spec defines locally into `tests/support/helpers/`. Patched: `BELL_LINES_KIND` is exported from `tests/support/helpers/local-copy.ts` and both specs import it; `grep -n "'bell-lines'"` on the two specs finds nothing.
  - `[low]` `[defer]` A test outside the thirteen findings was changed (12.3-E2E-004 of `daily-pinned-line.spec.ts`, observer swapped), the same pattern is left at the second-session reload of the same file, and nothing was filed — the swap stays: it traces to the ticket's own Verify command, which failed on that test in the build's first full run (36 passed, 1 failed), it changes a test file only, no check in it changed, and the fault was reproduced 3 of 3 before the fix and passed after. What holds is the last part: the fault was in the file before this story and the same pattern remains at `daily-pinned-line.spec.ts:178-185` and in specs nobody swept, with no ledger entry (`grep -n "No response received" deferred-work.md` finds only DW entries already resolved). Filed in `deferred`.
  - `[low]` `[reject]` The plan contradicts itself about the observer (Design Notes: "registers its own route"; Implementation Notes: watches the request), and its ticked tasks and example name `interceptNetworkCall` / `observeOn` where the diff uses `observeReadAfterNavigation` — a finding about this plan's own text that names no defect in the code, so it is rejected as a finding. The facts it names are wrong in the record (observe mode is `page.waitForRequest` then `request.response()`, `observe-network-call.js`), so each is corrected by a dated line under `## Corrections`; the earlier text is left as written.
- Lint suppressions added by the diff: none (`git diff 5ebc2f26 -- tests | grep -c eslint-disable` is 0).
- Rewritten, moved or removed assertions and test setup, each checked against "keep everything the old one checked":
  - `notification-bell.spec.ts`, 12.1-E2E-002: `await expect(bellDot(second)).toBeHidden()` moved from right after `second.reload()` to the test's last line, after the Old-tab line and `closeBell(second)`. Same locator and assertion, with the list closed as it was before; it no longer passes on a page with no bell drawn (finding 68).
  - `love-notes-reply.spec.ts`: the three `own.reload(); partner.reload();` pairs became `reloadThread(own); reloadThread(partner);`. Each page is still reloaded once, own first; the partner's reload now starts after own's thread has loaded. Every box check is unchanged.
  - `daily-pinned-line.spec.ts`, 12.3-E2E-004: the set-up observer `observeOn({ page, method: 'POST', url: DAILY_DAY_READ, timeout: SECOND_CONTEXT_READ_TIMEOUT })` became `observeReadAfterNavigation(page, { method: 'POST', url: DAILY_DAY_READ })`. Same read and the same 15 s default; it now accepts only the loaded document's request, which is stricter. The check on the answer (`{ status: 'unlinked' }`) is unchanged.
  - `daily-late-answer.spec.ts` and `login.spec.ts`: the glob's text became the shared constant with the same value.
  - Nothing else was rewritten or removed. Added waits and the added `settings-event-page` and `settings-date-row` checks narrow nothing.

## Design Notes

Waiting for the response alone leaves a gap of a few milliseconds before the app applies it, in which the old checks still pass from the saved copy. The story says a wrong answer must fail every time, so each fix also waits on a signal that the store took the answer: a store field where one exists, else the copy's `savedAt` passing the page's own clock read before the reload (both clocks are the page's, so they compare).

```ts
const before = await page.evaluate(() => Date.now());
const read = interceptNetworkCall({ method: 'POST', url: NOTIFICATION_LINES_READ });
await page.reload();
expect((await read).status).toBe(200);
await expect.poll(() => localCopySavedAt(page, BELL_LINES_KIND)).toBeGreaterThan(before);
```

Breaks, one at a time, each undone before the next. Prefer a routed answer (`page.route` that fetches the real answer, edits it and fulfils). The observer registers its own route, so check the break's answer is the one the page gets; if the two cannot coexist, change the answer in app code for that one page instead, and say so.

| Break | How |
|---|---|
| C28 | Route the reload's `get_daily_day`: today answered by this user |
| C34 | Delete the seeded event with `supabaseAdmin` before the reload |
| C51+52, C53+54, C55+56 | Route one page's thread read: `couple_day_id` null on the step's reply rows; own alone, then partner alone |
| C64 | Route the reload's bell read: add a copy of the reminder row under a new `line_key` |
| C65 | Route the reload's bell read: the line with `is_read` true and a `read_at` |
| C68 | App code: the bell's dot always shown |
| C76+77 first load | App code: `loadCoupleSettings` sets `{ status: 'unlinked' }` in place of the server's row |
| C76+77 reload alone | The same, only when the navigation type is `reload` |

## Verification

**Commands:**
- `npx playwright test tests/e2e/auth/login.spec.ts tests/e2e/daily/daily-late-answer.spec.ts tests/e2e/daily/daily-pinned-line.spec.ts tests/e2e/navigation/settings-navigation-rules.spec.ts tests/e2e/notes/love-notes-reply.spec.ts tests/e2e/notes/notification-bell-kinds.spec.ts tests/e2e/notes/notification-bell.spec.ts tests/e2e/settings/date-pages.spec.ts` -- expected: every test passes on the local stack.
- `grep -rnF "**/rest/v1/rpc/get_notification_lines" tests src scripts` -- expected: one line, in `tests/support/helpers/reads.ts`.
- `npm run typecheck` -- expected: exit 0.
- `npm run lint` -- expected: exit 0.
- `npm run test:unit` -- expected: exit 0.
- `git status --short src` -- expected: empty.
- `wc -l` on the eight specs and two helpers -- expected: none over 1,000.

## Auto Run Result

Status: built

**Summary.** The thirteen section C findings (items 28, 34, 51 to 56, 64, 65, 68, 76, 77) all held at `5ebc2f26` and are fixed by nine changes in six specs. Each changed test arms the reloaded page's own read before the load, waits for its 200 and for a sign that the store took the answer (a store field, or the saved copy written by the loaded document), and only then runs the checks it already had. The hidden-dot check of item 68 now runs last, after the reloaded page shows the line under Old. The bell's read glob is one constant, `NOTIFICATION_LINES_READ`, in `tests/support/helpers/reads.ts`. E17-REQ-17 applied to none.

**Files changed.**
- `tests/support/helpers/reads.ts` -- new `NOTIFICATION_LINES_READ`.
- `tests/support/helpers/local-copy.ts` -- new `savedByLoadedDocument` and `BELL_LINES_KIND`; `savedLocalCopy` answers as before.
- `tests/e2e/daily/daily-late-answer.spec.ts`, `tests/e2e/auth/login.spec.ts` -- use the shared glob constant; no check changed.
- `tests/e2e/daily/daily-pinned-line.spec.ts` -- item 28's reload waits for the day read and the store; 12.3-E2E-004's observer takes only the loaded page's read.
- `tests/e2e/navigation/settings-navigation-rules.spec.ts` -- item 34's reload waits for the events read and the store.
- `tests/e2e/notes/love-notes-reply.spec.ts` -- `reloadThread` for items 51 to 56.
- `tests/e2e/notes/notification-bell-kinds.spec.ts` -- item 64's reload waits for the bell read and its save.
- `tests/e2e/notes/notification-bell.spec.ts` -- items 65 and 68.
- `tests/e2e/settings/date-pages.spec.ts` -- items 76 and 77.
- This plan.

**Review findings.** One lens (quick), 4 findings, all low. Patched: 2 (the saved-time wait could pass on the old page's write; a copy kind typed as a literal beside a sibling's constant). Deferred: 1 (plain observers armed before a reload elsewhere, a fault from before this story). Rejected: 1 (the plan's own text states two facts wrong; no code defect, corrected under `## Corrections`).

**Follow-up review recommended:** false. Patched by verdict: high 0, medium 0, low 2.

**Verification.** Run by the parent session after the review patch:
- The ticket's eight-spec Playwright command: `37 passed`, and the row audit reported no leftover rows (also 37 passed before the review).
- `grep -rnF "**/rest/v1/rpc/get_notification_lines" tests src scripts`: one line, `tests/support/helpers/reads.ts:153`.
- `npm run typecheck` exit 0. `npm run lint` exit 0. `npm run test:unit` exit 0: 337 files, 6,488 tests.
- `git status --short src`: empty. Largest changed file: `love-notes-reply.spec.ts`, 690 lines. No `setTimeout` and no `eslint-disable` added by the diff.
- Red runs by the builder: 13 breaks, each red 3 runs of 3 at the line in the table under Implementation Notes; the three breaks whose wait the review changed were made again, red 3 of 3.

**Residual risks.**
- Plain observers armed before a reload in other specs, filed in `deferred`.
- The old tests were not run against the breaks; that they could pass is read from the findings and the code.
- `savedByLoadedDocument` reads the page's real clock and navigation timing, so it is not for a page with a faked clock; none of its three callers installs one.

## Corrections

- 2026-12-03: Design Notes says "The observer registers its own route". That is wrong: `interceptNetworkCall`'s observe mode watches the request (`page.waitForRequest`, then its response) and installs no route, so a routed break and the observer work together.
- 2026-12-03: The Execution tasks for fixes 1, 6, 7 and 8 and the Design Notes example name `interceptNetworkCall` / `observeOn` and a `localCopySavedAt` compared with a time read before the reload. The code uses `observeReadAfterNavigation` for those four fixes and `savedByLoadedDocument(page, kind)` for the saved-copy wait; `localCopySavedAt` does not exist.
- 2026-12-03: The Intent says "Nine fixes in six specs". There is a tenth change in one of the six: the set-up observer of test 12.3-E2E-004 in `daily-pinned-line.spec.ts` (Plan Change Log).
