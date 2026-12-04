---
title: 'Home tests cover the message pick, the Together card and Upcoming'
type: chore
ticket: '17'
created: '2026-12-03'
status: done
baseline_revision: '09e7928cd531b875fb9bd812ee96e803d54681d5'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: ['_bmad-output/test-artifacts/trace/traceability-matrix-system.md']
warnings: [oversized]
deferred:
  - summary: >-
      A custom message picked as today's and then made a draft stays today's message until the date changes: the remembered pick is honoured without checking it is still active.
    evidence: |-
      Read at 09e7928c, not run in the app. `updateCurrentMessage` (src/stores/slices/messagesSlice.ts:464) recomputes only when the remembered id is missing from `messages`; it never checks the id against `rotationPool`, the list with drafts (custom messages with `active: false`) left out. `updateCustomMessage` (messagesSlice.ts:702-750, reached from the edit form's active switch) sets `active` and reloads `messages`, and nothing removes the id from `messageHistory.shownMessages`; the only prune is the sign-out one (authSlice.ts:476-479). So a message shown today and then switched off is still today's message after a reload. Rare: the person must switch off the very message Home shows that day. Story 17.17's requirement says a draft is "never the day's message"; its new test ("updateCurrentMessage with a draft custom message > never picks the draft, on any of 30 days in a row", tests/unit/stores/updateCurrentMessageStaleCache.test.ts) covers the pick with nothing remembered, which is the trace's HOME-01 line "A custom message that is a draft is left out of the daily pick". Fix: test the remembered id against `rotationPool` at :464, with a unit test that remembers a draft's id for today and expects another message. Found by the story 17.17 review; an app change, so out of a test story (INV-1, INV-2).
    location: >-
      src/stores/slices/messagesSlice.ts:464
    severity: low
---

<intent-contract>

## Intent

**Traces:** E17-REQ-24, E17-REQ-31, E17-REQ-32, INV-1, INV-2, INV-5, INV-6, INV-7

**Problem:** The trace lists eight things Home does that no test proves (two "Missing" lines each for HOME-01, HOME-08, HOME-11 and HOME-13), so each can break with every test green.

**Approach:** Add one test per Missing line, in test files only: four unit or component tests on a faked clock, two screen tests of `App`, and two browser tests at 390x844. Prove each by breaking the app once, seeing its test go red, restoring and seeing green, with both runs recorded here.

## Boundaries & Constraints

**Always:** INV-1 (change test files, test support files and this plan only). INV-2 (an app change the work needs goes to this plan's `deferred` list, never into the diff). INV-5 (no existing assertion is rewritten or removed; every new check is a new test). INV-6 (no changed test file over 1,000 lines, no fixed `setTimeout` pause). INV-7 (each new test fails while its behaviour is broken). A break made for a proof is temporary: restore it with `git checkout -- <file>` before the next step and confirm `git status` shows no file under `src/` changed. The browser tests call `waitClearOfDailyTurns(testInfo)` before their first date-dependent seed, install the page clock at `clockAnchor()`, and build every seeded date from that anchor. An absence check runs only after a positive signal (the six cards on screen; the failed refresh settled).

**Never:** change anything under `src/` in the committed diff; install a page clock at a fixed date or ahead of real time; change a device clock; skip a test or commit one failing (E17-REQ-32: where the app differs from the trace, add no test for that line and add a `deferred` item); edit the ticket files; add the date page tests of ticket 17.18 or the dock and bell tests of ticket 17.22.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E17-REQ-24 HOME-01a | 365 messages | The built-in list as `loadDefaultMessages()` gives it | Exactly 365 messages | No error expected |
| E17-REQ-24 HOME-01b | Draft left out | Pool of built-in messages plus one custom message with `active: false`; days on which the pick over the whole pool lands on the draft | The day's message is never the draft; it is the pick over the pool without it | No error expected |
| E17-REQ-24 HOME-08a | Every second | Linked couple with a start; faked clock moved one second, twice | The card's clock reads one second more each time | No error expected |
| E17-REQ-24 HOME-08b | Not set yet | Linked couple, no start date | The card's value reads exactly "Not set yet" | No error expected |
| E17-REQ-24 HOME-11a | Two per row | Three upcoming events, Home at 390x844 | Cards 1 and 2 share a row, card 3 starts the next row under card 1 | No error expected |
| E17-REQ-24 HOME-11b | Nothing says more | Seven upcoming events, Home at 390x844 | Six cards; the Upcoming area holds only its heading row and those six cards; no "more" wording in Home outside the daily message | No error expected |
| E17-REQ-24 HOME-13a | Failed refresh | A card on Home; the next events read fails | The card stays; no error line, no empty line | The store records the failure; the screen keeps the rows |
| E17-REQ-24 HOME-13b | Whole sentence | First read fails with nothing to show | "Unable to load events — check your connection, then come back to Home." exactly | The error line is the handling |

</intent-contract>

## Code Map

Read at `09e7928c`.

- `src/data/defaultMessages.ts` -- `defaultMessages` (line 1660) joins five lists; `src/data/defaultMessagesLoader.ts` `loadDefaultMessages()` returns it. Break for HOME-01a: delete one entry.
- `src/stores/slices/messagesSlice.ts:434-444` -- `updateCurrentMessage` builds `rotationPool = messages.filter((m) => !m.isCustom || m.active !== false)`; a "draft" is a custom message with `active: false`. Break for HOME-01b: use `messages` unfiltered.
- `tests/unit/utils/messageRotation.test.ts` (224 lines) -- utils tests; HOME-01a goes here in a new `describe`.
- `tests/unit/stores/updateCurrentMessageStaleCache.test.ts` (105 lines) -- already mocks `supabaseClient` and has `message(id, text, isCustom)`, `seed(messages, shownMessages)`, `NOW`, `TODAY`; HOME-01b goes here in a new `describe`, reusing them (a draft is `{ ...message(id, text, true), active: false }`). Only `Date` is faked.
- `src/components/RelationshipTimers/TimeTogether.tsx` -- `TimeTogether` (74-97) shows `value="Not set yet"` with `description="Set your start date in Settings"`; `TimeTogetherCounter` (99-129) ticks with `setInterval(..., 1000)`. Breaks: remove the interval (HOME-08a); change the value's words (HOME-08b).
- `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` (557 lines) -- describe "Together for, from the couple start date" (268) has `renderTogether(start, now)`, `valueOf`, `clockOf`, `LINKED`; fake timers are on in `beforeEach`. The 29 February test (341) already advances one second once across an anniversary; the placeholder test (275) checks the description, not the value.
- `src/App.tsx:1050-1125` -- Home's Upcoming area: the heading row (`<h2>Upcoming</h2>` plus `data-testid="home-add-event"`), then the slot: `events-load-error` with `events-load-error-message` (1079-1081), `events-empty-placeholder`, or `<div className="grid grid-cols-2 gap-3">` (1100, no test id) holding `event-countdown-<label-in-kebab>` and `anniversary-countdown-<id>` cards, capped at `HOME_MAX_EVENT_CARDS = 6`. The next sibling is `data-testid="daily-message"`. Breaks: `grid-cols-1` (HOME-11a); a "1 more date" line after the grid (HOME-11b); a shorter sentence (HOME-13b).
- `src/stores/slices/eventsSlice.ts:519-530` -- a failed load sets `eventsError` and keeps `events`. Break for HOME-13a: add `events: []` to that `set`.
- `tests/unit/App.eventsSession.test.tsx` (890 lines) -- `renderHome()`, `controlHomeLoads()` (replaces `loadEvents`; `requests[n].resolve(failure)`), `event(label)`, mocked `eventsService.getEvents` behind the real slice (pattern at 656-677), `DailyMessage` and Settings mocked to null. Existing checks of the error line use `toHaveTextContent('Unable to load events')` (684, 843): leave them.
- `tests/e2e/home/events.spec.ts` (582 lines) -- patterns to copy, not to edit: seeding with `resolveOwnPair`, `clearPairEvents`, `seedEvent`, `isoDateDaysFromNow(n, anchor)`, `test.afterEach(clearOwnPairEvents)`; the six-card test (380) reads headings through `page.getByTestId(/^event-countdown-\w+-meetup-e2e$/).getByRole('heading', { level: 3 })`.
- `tests/e2e/home/together-card-years.spec.ts` -- the shape for a new Home spec: `dismissWelcomeSplash(page)`, `page.setViewportSize(PHONE_VIEWPORT)` (`tests/support/helpers/streak-up.ts`), `page.clock.install({ time: anchor })`, `openHome(page, interceptNetworkCall)` from `tests/support/helpers/home-screen.ts`.
- `tests/support/helpers/events.ts` -- `clockAnchor()` (217), `waitClearOfDailyTurns(testInfo)` (333), `seedEvent`, `clearOwnPairEvents`.

## Tasks & Acceptance

**Execution:**
- [x] `tests/unit/utils/messageRotation.test.ts` -- add describe "the built-in message list" with one test: `loadDefaultMessages()` resolves a list of exactly 365 -- HOME-01a
- [x] `tests/unit/stores/updateCurrentMessageStaleCache.test.ts` -- add describe "updateCurrentMessage with a draft custom message" with one test over 30 consecutive days from `NOW` (set the clock, seed the pool with an empty remembered map, call `updateCurrentMessage`): assert first, as the premise, that on at least one of those days `getDailyMessage` over the whole pool picks the draft; on every day `currentMessage` is `getDailyMessage` over the pool without the draft, and the remembered id is never the draft's -- HOME-01b
- [x] `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` -- in "Together for, from the couple start date" add (a) a test that renders with `renderTogether`, reads the clock, advances the faked clock 1,000 ms twice inside `act`, and asserts the exact clock text one second more each time with the value unchanged; (b) a test that a linked couple with no start reads `valueOf(card).textContent` exactly "Not set yet" -- HOME-08a, HOME-08b
- [x] `tests/unit/App.eventsSession.test.tsx` -- add describe "Home's Upcoming area around a failed read" with (a) the real events slice: `getEvents` answers one event, then rejects; render Home, see the card, leave Home and return so the load runs again, wait for the failure to settle (`getEvents` called twice and the store's `eventsError` set), then assert the card's heading is still shown and neither `events-load-error` nor `events-empty-placeholder` is; (b) a first load that fails with nothing to show: `events-load-error-message` and `events-load-error` each have exactly the whole sentence as `textContent`. Keep the file under 1,000 lines -- HOME-13a, HOME-13b
- [x] `tests/e2e/home/upcoming-layout.spec.ts` -- new spec, two `[P1]` tests at 390x844, each: `waitClearOfDailyTurns(testInfo)`, anchor from `clockAnchor()`, clear the pair's events, seed, install the page clock, `openHome`. (a) three events: the grid (the cards' parent) has exactly three cards in date order; from bounding boxes, cards 1 and 2 have the same top and card 2 starts right of card 1's right edge; card 3's top is at or below card 1's bottom and its left equals card 1's. (b) seven events: the six soonest headings show in order; then the seventh has no card, the grid has exactly six children, the grid's previous sibling is the heading row whose text is "Upcoming" and "Add" only, its next sibling is `daily-message`, and the text of `main` with the `daily-message` subtree left out matches no `/\bmore\b/i`. `test.afterEach` clears the pair's events -- HOME-11a, HOME-11b
- [x] Proof runs -- for each of the eight tests, make its break from the Code Map in `src/`, run that test's file and record the failing test's name and message, restore with `git checkout -- <file>`, and run it green; record all sixteen runs in a table under Implementation Notes, one row per Missing line (INV-7)
- [x] Final runs -- the commands under Verification, all green, with `git status` showing no change under `src/`

**Acceptance Criteria:**
- E17-REQ-24: The plan shall list each of the 8 Missing lines of HOME-01, HOME-08, HOME-11 and HOME-13 with the test that covers it, its failing run and its passing run.
- INV-7: WHEN a new test's behaviour is broken as the Code Map names, that test shall fail on an assertion about that behaviour, not on a timeout of an earlier step or a premise.
- E17-REQ-31: IF an existing test already covers a Missing line in full, THEN the plan shall name that test and the diff shall add none for that line.
- E17-REQ-32: IF the app differs from what a trace item states, THEN the plan's `deferred` list shall hold the difference and the diff shall add no test for that line.
- INV-1: The committed diff shall change files under `tests/` and `src/**/__tests__/` and this plan only.
- INV-5: The diff shall rewrite or remove no existing assertion or test setup.
- INV-6: No changed test file shall pass 1,000 lines or wait on a fixed `setTimeout` pause.

## Implementation Notes

Read at `09e7928c`. No app file is changed: `git diff --quiet HEAD -- src ':!src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx'` exits 0, and `git status --short src` lists only `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx`.

**Existing coverage searched first (E17-REQ-31).** None of the 8 lines had a test, so none was skipped. Checked before writing: `git grep` over `tests` and `src/**/__tests__` finds no `toHaveLength(365)` or `toBe(365)`, no "come back to Home", no test file that names both `updateCurrentMessage` and `active: false`, and no check of "Not set yet" on the `time-together` card (`homeDateEntryPoints.test.tsx:106` taps that card and never reads its value; the placeholder test at `CountdownCards.test.tsx:275` reads the description). The 29 February test (`CountdownCards.test.tsx:341`) is the single-tick check that already existed; the second HOME-08a break below passes it and fails the new test.

**No line differs from the app (E17-REQ-32).** All eight new tests pass on the untouched app. `deferred` stays empty.

**Files.**
- `tests/unit/utils/messageRotation.test.ts` (224 to 234 lines, 24 to 25 tests): one import line and the describe "the built-in message list".
- `tests/unit/stores/updateCurrentMessageStaleCache.test.ts` (105 to 150 lines, 2 to 3 tests): the describe "updateCurrentMessage with a draft custom message", and three lines added to the header comment to name it. The pool is three built-in messages with the draft third of four; on the 30 days from 22 September 2026 the pick over all four lands on the draft on some days (the premise the test asserts first).
- `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` (557 to 590 lines, 35 to 37 tests): two tests added at the end of "Together for, from the couple start date".
- `tests/unit/App.eventsSession.test.tsx` (890 to 956 lines, 38 to 40 tests): the describe "Home's Upcoming area around a failed read". Its `trackHomeLoads()` wraps the real `loadEvents` and keeps each call's promise: App attaches its `.then` as it calls, so the test's own `await loads[1]` resumes only after App has taken the failed result. The absence checks run after that, after `getEvents` was seen called twice, the store's `eventsError` read "Refresh refused" and the slice's `console.error` was seen with its message.
- `tests/e2e/home/upcoming-layout.spec.ts` (new, 226 lines, 2 tests): seeds through `resolveOwnPair`, `clearPairEvents`, `seedEvent` and `isoDateDaysFromNow(n, anchor)`, opens Home with `openHome`, and reads the grid as the parent of the first card. Beyond the plan's checks, the two-per-row test also asserts card 2 ends inside the 390 px screen, and the seven-event test asserts as premises that exactly one `daily-message` was left out of `main`'s text and that the text read holds the sixth card's label.

**The 8 Missing lines, each with its test, break, red run and green run (INV-7).** Each break was made alone in `src/`, the test's file run, the file restored with `git checkout -- <file>`, and `git status --short src` seen to list only `CountdownCards.test.tsx`. Trace line numbers are those of `traceability-matrix-system.md`.

| Missing line (trace line) | Test | Break | Red run | Green run, restored |
| --- | --- | --- | --- | --- |
| HOME-01a, exactly 365 built-in messages (1743) | `tests/unit/utils/messageRotation.test.ts` "the built-in message list > holds exactly 365 messages, as first start puts them on the device" | `src/data/defaultMessages.ts`: the last entry of `custom` deleted | `npx vitest run tests/unit/utils/messageRotation.test.ts`: `1 failed \| 24 passed (25)`. `AssertionError: expected [ Array(364) ] to have a length of 365 but got 364` | same command: `25 passed (25)` |
| HOME-01b, a draft is left out of the pick (1744) | `tests/unit/stores/updateCurrentMessageStaleCache.test.ts` "updateCurrentMessage with a draft custom message > never picks the draft, on any of 30 days in a row" | `src/stores/slices/messagesSlice.ts`: `rotationPool = messages` (the filter removed) in `updateCurrentMessage` | `npx vitest run tests/unit/stores/updateCurrentMessageStaleCache.test.ts`: `1 failed \| 2 passed (3)`. `AssertionError: on Tue Sep 22 2026: expected { id: 2, text: 'TWO', …(7) } to be { id: 3, text: 'THREE', …(7) }` (the pick over four where the pick over the three without the draft was due; the premise passed) | same command: `3 passed (3)` |
| HOME-08a, the count moves on every second (1993) | `CountdownCards.test.tsx` "Together for, from the couple start date > moves the clock on one second, every second" | `TimeTogether.tsx`: (1) the `setInterval` and its cleanup replaced by one `setNow(new Date())`. (2) Separately: `setInterval` became `setTimeout`, so the card ticks once and stops | `npx vitest run src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx`. (1) `2 failed \| 35 passed (37)`: this test, `expected '04h 30m 57s' to be '04h 30m 58s'`, and the existing 29 February test. (2) `1 failed \| 36 passed (37)`: this test alone, `expected '04h 30m 58s' to be '04h 30m 59s'` | same command: `37 passed (37)`, one run after the HOME-08b restore |
| HOME-08b, the value reads "Not set yet" (1994) | `CountdownCards.test.tsx` 'Together for, from the couple start date > reads exactly "Not set yet" as the value for a linked couple with no start date' | `TimeTogether.tsx`: `value="Not set yet"` became `value="Not set"` | same command: `1 failed \| 36 passed (37)`. `AssertionError: expected 'Not set' to be 'Not set yet'` | same command: `37 passed (37)` |
| HOME-11a, cards two per row (2100) | `tests/e2e/home/upcoming-layout.spec.ts` "[P1] should lay the cards out two per row" | `src/App.tsx`: the Upcoming grid's `grid-cols-2` became `grid-cols-1` | `npx playwright test tests/e2e/home/upcoming-layout.spec.ts --project=chromium`: `1 failed`, `1 passed`. `Error: cards 1 and 2 start level: …` `Expected: < 0.5` `Received: 143` at line 152 (card 1 top 632, card 2 top 775, both left 16) | same command: `2 passed`, and this test passed in every HOME-11b red run |
| HOME-11b, nothing says more dates exist (2101) | `tests/e2e/home/upcoming-layout.spec.ts` "[P1] should show six of seven events and nothing that says more exist" | `src/App.tsx`: a `<p>{upcomingCount - visibleCards.length} more date</p>` after the grid. Then three more, each alone: (i) "and more dates in Settings" after the daily message; (ii) a `<p>+1</p>` as a seventh cell of the grid; (iii) a `<span>6 of 7</span>` in the heading row | same command, each `1 failed`, `1 passed`. Main break: `Expected: "daily-message"` `Received: null` at line 210 (what follows the grid). (i) `Expected pattern: not /\bmore\b/i` at line 224, the received text ending "…Sixth Layout E2E37 days12h 00m 00sand more dates in Settings". (ii) the grid's children: `+ null` after the six card ids. (iii) the heading row's parts: an added `SPAN` | same command: `2 passed`, `[row-audit] no leftover rows` |
| HOME-13a, cards stay through a failed refresh (2190) | `tests/unit/App.eventsSession.test.tsx` "Home's Upcoming area around a failed read > keeps a card on screen, with no error or empty line, when the next read fails" | `src/stores/slices/eventsSlice.ts`: `events: []` added to the failed load's `set` | `npx vitest run tests/unit/App.eventsSession.test.tsx`: `1 failed \| 39 passed (40)`. `TestingLibraryElementError: Unable to find an element by: [data-testid="event-countdown-beach-trip"]` at line 941, the check after the failed refresh (the same check at line 924, before it, passed) | same command: `40 passed (40)`, one run after the HOME-13b restore |
| HOME-13b, the whole error sentence (2191) | `tests/unit/App.eventsSession.test.tsx` "Home's Upcoming area around a failed read > reads the whole error sentence when the first read fails with nothing to show" | `src/App.tsx`: ", then come back to Home" dropped from the sentence | same command: `1 failed \| 39 passed (40)`. `AssertionError: expected 'Unable to load events — check your co…' to be 'Unable to load events — check your co…'` | same command: `40 passed (40)` |

The two `CountdownCards.test.tsx` lines share one green run, and so do the two `App.eventsSession.test.tsx` lines: each file was run green once after its second break was restored, and again in the final runs below. The HOME-01a break was made twice (the first red run's output was cut short by the filter on it); the green run recorded is the one after the first restore.

**Verification, all with the app files restored.**
- `npx vitest run tests/unit/utils/messageRotation.test.ts tests/unit/stores/updateCurrentMessageStaleCache.test.ts tests/unit/App.eventsSession.test.tsx src/components/RelationshipTimers`: 7 files, 143 tests passed. The same command with `--sequence.shuffle` (`SEED=7`), the order CI uses: 7 files, 143 passed.
- `npx playwright test tests/e2e/home --project=chromium`: 55 passed (38.1 s, 4 workers), `[row-audit] no leftover rows: every pool-account count matches setup`.
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:unit`: exit 0, 345 files, 6,551 tests passed.
- `wc -l tests/unit/App.eventsSession.test.tsx`: 956. The other changed files: 590, 234, 150 and 226 lines. `grep -c setTimeout` gives 0 for each of the five.
- `git status --short src`: only `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx`.

## Plan Change Log

## Review Triage Log

### 2026-12-04 — Review pass
- verdicts: 4 findings — high 0, medium 1, low 2, false 1, maybe-false 0
- findings:
  - `[medium]` `[patch]` `tests/e2e/home/upcoming-layout.spec.ts` (HOME-11b, INV-7): the "more" word check read `textContent` of a copy of `main`, which joins neighbouring lines with no space, so a line starting or ending with "More" ("…00sMore dates in Settings") had no word boundary and passed — real: the regex was `/\bmore\b/i` over one joined string, and the builder's own red run shows the joining ("00sand more dates"). Fixed: the test now collects each run of text on its own (a `TreeWalker` over the copy's text nodes) and expects none to match; the premise checks the sixth card's label is one of the runs. Proven: with `<p>More dates in Settings</p>` added after the daily message in `src/App.tsx`, the test failed with `Expected: [] Received: ["More dates in Settings"]`; restored, `2 passed`. The reviewer's other point, that the structure checks do not cover a line above the heading row, after the daily message or inside a card, is what this word check is for: it reads all of `main` outside the daily message.
  - `[low]` `[defer]` `tests/unit/stores/updateCurrentMessageStaleCache.test.ts` (HOME-01b, E17-REQ-32): the new test seeds nothing remembered, and the app honours a remembered pick that has since become a draft — real, in the app and older than this change: `messagesSlice.ts:464` checks the remembered id against `messages`, not `rotationPool`, and nothing prunes `shownMessages` when a message is switched off. The trace's line is about the pick, which the test covers and the app gets right, so the line is closed; the remembered path is an app defect a test story may not fix (INV-1, INV-2). No open ledger entry describes it (searched `deferred-work.md` for "draft", "inactive", "shownMessages"). Added to `deferred`, severity low.
  - `[false]` `[reject]` `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` (HOME-08a, E17-REQ-31): the 29 February test already advances one second, so the new test should not have been added — refuted: the Missing line is "The count moves on every second", and the builder's second break (the interval made a one-shot timeout, so the card ticks once and stops) left the 29 February test green and failed the new test alone. The existing test does not cover the line, so E17-REQ-31 does not apply; the plan names it as the single-tick check (Design Notes, Implementation Notes).
  - `[low]` `[patch]` `tests/e2e/home/upcoming-layout.spec.ts:54-69` (AGENTS.md, shared test helpers): `seedLayoutEvents` looped over `seedEvent` where `seedEvents` in `tests/support/factories/events.ts` already seeds a list from an anchor in one statement — real: the factory takes `{ label, dayOffset }` rows and a caller's anchor, and `resolveWorkerPairIds` and `clearPairEvents(supabaseAdmin, pair)` sit beside it. Fixed: the helper is now those three factory calls; `resolveOwnPair`, `seedEvent` and `isoDateDaysFromNow` are no longer imported. The `coupleEvents` fixture is still not used, because it reads its anchor before the test's day-change wait.
- Lint suppressions: the diff adds no `eslint-disable` comment (0 matches in the diff).
- Rewritten assertions: none. `git diff --numstat` shows insertions only (0 deleted lines) in all five test files, so no existing assertion or setup was changed (INV-5).

## Design Notes

**HOME-08a is a new test although the 29 February test ticks once (E17-REQ-31 does not apply).** That test advances one second a single time, so it would also pass on a card that updated once and stopped. "Every second" is proven by two ticks in a row, each one second more. The plan records the 29 February test as the single-tick check that already existed.

**HOME-01b loops over days, with a premise.** One pinned day would prove one pick. Thirty days with a three- or four-message pool land on the draft's place several times, and the premise assertion fails the test loudly if they ever do not.

**HOME-11b checks structure and words.** "Nothing says more exist" cannot be proven by guessing a sentence, so the test pins that the Upcoming area holds only its heading row and six cards (a line added inside the grid, after it or in the heading row fails), and reads Home's text for "more" with the daily message left out, because the built-in messages use that word. The grid has no test id, so the test reaches it as the parent of a card; adding a test id is an app change (INV-1).

**HOME-13 goes in `App.eventsSession.test.tsx`,** which has the only mocks that render `App` with a controlled events read; two tests keep it under 1,000 lines. HOME-01b goes in the stale-cache file for the same reason: it holds the store seeding helpers, and a second file would copy them.

## Verification

**Commands:**
- `npx vitest run tests/unit/utils/messageRotation.test.ts tests/unit/stores/updateCurrentMessageStaleCache.test.ts tests/unit/App.eventsSession.test.tsx src/components/RelationshipTimers` -- expected: all pass
- `npx playwright test tests/e2e/home --project=chromium` -- expected: all pass on the local stack, no leftover rows
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: all pass
- `wc -l tests/unit/App.eventsSession.test.tsx` -- expected: under 1,000
- `git status --short src` -- expected: only `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx`

## Auto Run Result

Status: built

**Summary.** Eight tests added, one for each Missing line of HOME-01, HOME-08, HOME-11 and HOME-13: the built-in list holds 365 messages; a draft is never the day's pick; the Together card moves on every second; its value reads "Not set yet"; Upcoming's cards sit two per row at 390x844; with seven dates six cards show and nothing says more exist; cards stay on Home through a failed refresh; and the whole error sentence. No app file changed. Each test was seen red with its behaviour broken and green with the app restored (table under Implementation Notes).

**Files changed.**
- `tests/unit/utils/messageRotation.test.ts` -- describe "the built-in message list" (HOME-01a).
- `tests/unit/stores/updateCurrentMessageStaleCache.test.ts` -- describe "updateCurrentMessage with a draft custom message" (HOME-01b).
- `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` -- two tests in "Together for, from the couple start date" (HOME-08a, HOME-08b).
- `tests/unit/App.eventsSession.test.tsx` -- describe "Home's Upcoming area around a failed read" (HOME-13a, HOME-13b); 956 lines.
- `tests/e2e/home/upcoming-layout.spec.ts` -- new browser spec, two tests (HOME-11a, HOME-11b).

**Review.** Quick lens, 4 findings: 2 patched (medium 1, low 1, high 0), 1 deferred (low: a remembered pick that became a draft stays the day's message, an app defect), 1 rejected as false (the claim that the 29 February test already covers "every second": a card that ticks once and stops passes that test and fails the new one). Follow-up review recommended: false.

**Verification, on the patched tree.**
- `npx vitest run tests/unit/utils/messageRotation.test.ts tests/unit/stores/updateCurrentMessageStaleCache.test.ts tests/unit/App.eventsSession.test.tsx src/components/RelationshipTimers`: 7 files, 143 tests passed.
- `npx playwright test tests/e2e/home --project=chromium`: 55 passed, no leftover rows.
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:unit`: exit 0, 345 files, 6,551 tests passed.
- `wc -l tests/unit/App.eventsSession.test.tsx`: 956. `git status --short src`: only `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx`.
- Red after the review patch: `<p>More dates in Settings</p>` added after the daily message in `src/App.tsx`; `npx playwright test tests/e2e/home/upcoming-layout.spec.ts --project=chromium` gave `1 failed`, `1 passed`, the HOME-11b test with `Expected: [] Received: ["More dates in Settings"]`. Restored with `git checkout -- src/App.tsx`, then `2 passed`.
- Matrix audit: each of the eight matrix rows has a test that ran and passed in the runs above.

**Residual risks.** One defect, filed in `deferred`: a custom message shown today and then made a draft stays today's message until the date changes (`messagesSlice.ts:464`). No task is unfinished.

## Corrections

- 2026-12-04: Implementation Notes say `upcoming-layout.spec.ts` is 226 lines and seeds through `resolveOwnPair`, `clearPairEvents`, `seedEvent` and `isoDateDaysFromNow(n, anchor)`. After the review patches it is 229 lines and seeds through `resolveWorkerPairIds`, `clearPairEvents` and `seedEvents` of `tests/support/factories/events.ts`.
- 2026-12-04: Implementation Notes say the seven-event test's premise is "that the text read holds the sixth card's label" and give the red run (i) as `Expected pattern: not /\bmore\b/i` at line 224. After the review patch the test reads each run of text on its own, the premise is that the sixth card's label is one of the runs, and a matching run fails as `Expected: []` with the run received.
- 2026-12-04: the Code Map says `events.spec.ts`'s six-card test (380) seeds with `seedEvent`. It seeds through the `coupleEvents` fixture, which is built on `seedEvents` of `tests/support/factories/events.ts`; the tests of `events.spec.ts` before it use `seedEvent`.
