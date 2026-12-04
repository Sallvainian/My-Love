---
title: 'Dock, bell and offline strip tests measure and read what shows'
type: chore
ticket: '22'
created: '2026-12-04'
status: done
baseline_revision: 'b0cb1ae142e0729f463b67d50c3698954dfdc993'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - _bmad-output/test-artifacts/trace/traceability-matrix-system.md
warnings: [oversized]
deferred:
  - summary: >-
      The start-up screen does not wait for the bell's saved lines, so the bell's dot is on the first frame after a reload only by a device read finishing about 2 ms earlier.
    evidence: |-
      `initializeApp` clears the start-up screen after awaiting the saved copies of eight things (`src/stores/slices/settingsSlice.ts:157-166`: notes, partner, own profile, daily day, streak, past questions, photos, events). The bell's saved lines are not among them: they are read by `loadBellLines` step 1 (`src/stores/slices/notificationsSlice.ts:654-661`), which the local-copy refresher and `useBellListener` start on their own and nothing awaits. AGENTS.md's first-frame rule (Maintained by hand, last item) says every screen shows the data saved on the device on its first frame, and the bell's dot is in the header of every screen but Settings and Past questions.
      Measured once on 2026-12-04 on the local stack with a temporary probe in story 17.22's new browser test (a store subscription added by an init script, removed before the commit), on the reload with the bell's read aborted: the saved line reached the store at 474.6 ms and the start-up screen cleared at 476.7 ms, 2.1 ms later; the first frame with the dock was sampled at 487.4 ms. So the dot was on that frame, and the test's check that every frame from the first one with the dock has the dot passed on the three green runs made (42 frames counted on the measured run). No frame without the dot was seen. UNVERIFIED: whether the order can turn on a slower machine, with the 50 read lines the server keeps, or with a visit kept offline (a second device read in `withKeptVisits`).
      If it turns, the bell shows no dot for a frame or more after start-up. No test checks that frame: story 17.22's browser test (`tests/e2e/notes/notification-bell.spec.ts`, "[P1] SHELL-18 after a reload whose read of the lines gets no answer, and then offline, the saved line and both dots show") first asserted the dot in every frame from the first one with the dock, and with step 1 delayed by 300 ms on purpose that assertion reported 17 of 53 frames. Its review (2026-12-04) took the assertion out, because it could fail on a working app, so the first frame is unguarded until the app awaits the read. When it does, add the every-frame check back (`installFirstFrames` with `watch: ['nav-notifications-dot']`, `firstCountedFrame(recording, true)`).
      Not fixed in story 17.22: the fix is app code (INV-1, INV-2). It would be an action that runs step 1 alone, awaited in the same `Promise.all` as the other eight.
    location: >-
      src/stores/slices/settingsSlice.ts:157
    severity: low
---

<intent-contract>

## Intent

**Traces:** E17-REQ-29, E17-REQ-31, E17-REQ-32, INV-1, INV-2, INV-5, INV-6, INV-7

**Problem:** The whole-app trace of 2026-12-03 lists 8 "Missing" lines in five items of the app's frame (SHELL-03, SHELL-05, SHELL-10, SHELL-18, SHELL-33): no test fails when page content runs under the side dock, when the 1 second wait of a step back changes, when a bell line's weight is wrong, when the bell's saved lines are not shown or are cleared by a failed read, or when the reconnecting strip's words, its 1.5 seconds or its place on Past questions change.

**Approach:** Add one test for each of the 8 lines, in the test files that already hold the subject (one new component test file for the strip), and prove each by breaking the app code once, seeing the test fail, and restoring it. No app code is committed.

## Boundaries & Constraints

**Always:**
- INV-1: change only test files, test support files and ticket files.
- INV-2: a change needed outside those files goes in this plan's `deferred` list, not the diff.
- INV-5: no existing assertion is narrowed; existing tests are left as they are, apart from the one inline inset call named in the tasks, whose checks do not change.
- INV-6: no changed test file passes 1,000 lines or waits on a fixed `setTimeout` pause.
- INV-7: each added test fails while the behaviour it names is broken; the failing run and the passing run are recorded in Implementation Notes.
- E17-REQ-31: a Missing line an existing test already covers gets that test's name in Implementation Notes and no new test.
- E17-REQ-32: where the app differs from what the trace item states, the difference goes in `deferred`, the line stays open, and no failing or skipped test is committed.
- A break made for a proof is temporary: `git status --short src` is empty before the commit.
- In browser tests, routes, recorders and counters are installed before the navigation they serve; an "unchanged" or "still shown" check runs only after a positive signal that the action finished.

**Never:**
- No app code change, migration or stack reset in the commit. No `prettier --write`; match the surrounding style by hand, 100 columns.
- Never read the dock's form from the user agent, the screen size or `display-mode`; the only input is the emulated safe-area inset.
- Never fake `setTimeout` in a test that drives user-event without the set-up AGENTS.md names.
- No third copy of the safe-area inset call: use `emulateSideColumn`.
- Not story 17.23's work (the simulator checks of AUTH-15 and SHELL-25), and not SHELL-19 (left out of the epic).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E17-REQ-29 (SHELL-03) | Content stops at the strip | 390x844 page, 84 px inset on the right, then on the left; Home and Love Notes | The page's content box ends at the strip's edge on the column's side and at 0 on the other; the dock capsule is inside the strip | Red with `<main>`'s side padding removed |
| E17-REQ-29 (SHELL-05) | One second | A step back that gets no `popstate`, faked clock | Not landed at 999 ms, landed at 1,000 ms | Red with the wait at 999 and at 1,001 |
| E17-REQ-29 (SHELL-10) | Bold and plain | One unread and one read line | The unread line's text is `font-semibold`, the read line's `font-normal` | Red with the unread weight made plain |
| E17-REQ-29 (SHELL-18 a) | Saved lines first | One unread line saved; reload with the bell's read aborted, then offline | The dot and the saved line show, with no server answer | Red with the saved-copy step skipped |
| E17-REQ-29 (SHELL-18 b) | Failed refresh | A line shows; the next bell read fails | The line and both dots stay | Red with the lines cleared on a failed read |
| E17-REQ-29 (SHELL-33 a) | Reconnecting words | Strip offline, then the `online` event | "Connecting..." and "Reconnecting to the network..." | Red with either text changed |
| E17-REQ-29 (SHELL-33 b) | 1.5 seconds | The same, faked clock | Shown at 1,499 ms, gone at 1,500 ms | Red with the wait at 1,499 and at 1,501 |
| E17-REQ-29 (SHELL-33 c) | Under Past questions | Past questions page rendered offline | The strip is the element right after the page's own bar and reads "Offline" | Red with the strip removed from the page |
| E17-REQ-31 | Line already covered | None found at planning (read at `b0cb1ae1`) | The existing test named, no test added | n/a |
| E17-REQ-32 | App differs | None found at planning | A `deferred` entry, the line left open | n/a |

</intent-contract>

## Code Map

- `tests/support/helpers/love-notes-thread.ts:30,77-82` -- `SIDE_COLUMN = 84` and `emulateSideColumn(page)`: a CDP `Emulation.setSafeAreaInsetsOverride` with the inset on the right only. Used by `openAt` (same file) and `tests/e2e/photos/photo-upload.spec.ts`. Give it an optional side (`'right'` default) so current callers do not change.
- `tests/e2e/partner/partner-history.spec.ts:175-181` -- the inline left-inset call (the second copy).
- `tests/e2e/navigation/dock.spec.ts` (266 lines) -- has `PHONE_VIEWPORT` (390x844), `dismissWelcomeSplash` in `beforeEach`, `VIEW_WITNESS`. SHELL-03's test goes here.
- `src/App.tsx:1033-1040` -- `<main id="main-content">` with `pr-(--dock-right) pl-(--dock-left)`; `src/index.css:302-329` sets those from `env(safe-area-inset-*)` under `:root[data-dock='column-right|left']`. `AppNavigation.tsx:149` sets `data-dock` on `<html>`; the dock is `nav-dock` with `data-form="column"`. Break for SHELL-03: delete the two padding classes.
- `src/stores/slices/navigationSlice.ts:126,309` -- `WALK_TIMEOUT_MS = 1000`, the walk's safety-net timer. `tests/unit/stores/navigationSlice.dockWalk.test.ts:98-120` is the existing test, which advances by the constant; it fakes only `setTimeout`/`clearTimeout` and swallows `history.go`.
- `src/components/Navigation/NotificationsBell.tsx:343-347` -- the line's text span: `font-normal` when read, `font-semibold` when not. `src/components/Navigation/__tests__/NotificationsBell.test.tsx:262-278` (453 lines) renders `UNREAD` and `READ_BATCH`, opens New then Old; the kit is `NotificationsBellKit.tsx`.
- `src/stores/slices/notificationsSlice.ts:648-674` -- `loadBellLines`: step 1 shows the saved copy while nothing is loaded, step 2 returns when offline, step 3 reads the server. `:450-460` `readBellLines`: a failed read is caught and logged (`[Notifications] Failed to load the bell lines:`) and keeps state.
- `tests/e2e/notes/notification-bell.spec.ts` (419 lines) -- `bell`, `bellDot`, `lines`, `openBell`, `closeBell`, `seedPartnerNote`, `sentOne`, the pair set-up; test 12.1-E2E-004 already goes offline with `goOffline`. Both SHELL-18 tests go here.
- `tests/support/helpers/abort-reads.ts` -- `abortReads(page, url)` (counts and aborts), `readsPast(read, before)`. `tests/support/helpers/reads.ts` -- `NOTIFICATION_LINES_READ`. `tests/support/helpers/offline.ts` -- `goOffline`, and `startUpCodeLoaded(page)`: start before a reload, await before going offline. `tests/support/helpers/local-copy.ts` -- `savedLocalCopy`, `BELL_LINES_KIND`.
- `tests/support/helpers/first-frames.ts` -- `installFirstFrames(page, { watch: [...] })` before the first navigation, `startFramesOnNextLoad`, `letFramesPass`, `stopRecording`, `firstCountedFrame(recording, true)` (first frame with the dock); a frame's `present` lists the watched test ids drawn. `tests/e2e/navigation/views-first-frame.spec.ts:199-245` is the reload pattern.
- `tests/support/merged-fixtures.ts:29-40` -- the network-error monitor fails a test on a 4xx/5xx answer; an aborted request is not one.
- `src/hooks/useNetworkStatus.ts:26,64-78,92-112` -- `CONNECTING_DEBOUNCE_MS = 1500`; `online` sets connecting and a timer; the effect re-reads `navigator.onLine` whenever `isOnline` changes. `src/hooks/__tests__/useNetworkStatus.test.ts` runs all timers. `src/components/shared/NetworkStatusIndicator.tsx:72-83` holds the words; test ids `network-status-indicator` (`data-status`), `network-status-banner`, `network-status-label`. `src/components/shared/__tests__/kitSurfaces.test.tsx` mocks the hook, so the reconnect tests need their own file.
- `src/components/PartnerView/PastQuestionsPage.tsx:214,234-235` -- `partner-history-bar`, then `<NetworkStatusIndicator showOnlyWhenOffline />`. `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx` (878 lines) mocks only the store; `renderPage()`; its `afterEach` does not restore spies. `src/components/Settings/__tests__/SettingsStack.test.tsx:717-724` is the same check for Settings.

## Tasks & Acceptance

**Execution:**
- [x] `tests/support/helpers/love-notes-thread.ts` -- give `emulateSideColumn` an optional `side: 'left' | 'right' = 'right'` and update its doc comment -- SHELL-03 needs both sides from the one helper.
- [x] `tests/e2e/partner/partner-history.spec.ts` -- replace the inline CDP call with `emulateSideColumn(page, 'left')`; no check changes -- one copy of the inset call.
- [x] `tests/e2e/navigation/dock.spec.ts` -- SHELL-03: one test per side. Emulate the inset before `page.goto`, set `PHONE_VIEWPORT`, check the premise (`nav-dock` `data-form="column"`, `<html>` `data-dock="column-<side>"`), then on Home and on Love Notes measure in the page and assert as Design Notes says.
- [x] `tests/unit/stores/navigationSlice.dockWalk.test.ts` -- SHELL-05: a new test beside the existing one: swallow `history.go`, pick a screen, advance 999 ms and expect the address and `currentView` unchanged, advance 1 ms and expect the pick landed. Literal numbers, never the constant.
- [x] `src/components/Navigation/__tests__/NotificationsBell.test.tsx` -- SHELL-10: a new test in "tabs and lines": the unread line's text element has `font-semibold` and not `font-normal`; under Old the read line's has `font-normal` and not `font-semibold`.
- [x] `tests/e2e/notes/notification-bell.spec.ts` -- SHELL-18 a and b: two new tests, as Design Notes says.
- [x] `src/components/shared/__tests__/NetworkStatusIndicator.reconnect.test.tsx` (new) -- SHELL-33 a and b: the real component and hook, `navigator.onLine` stubbed, only `setTimeout`/`clearTimeout` faked, as Design Notes says.
- [x] `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx` -- SHELL-33 c: rendered with `navigator.onLine` false, `partner-history-bar`'s next element sibling is `network-status-indicator`, it holds `network-status-banner`, and its label reads "Offline"; restore the spy when the test ends. A new file if this takes the file past 1,000 lines.
- [x] This plan, `## Implementation Notes` -- proof runs: for each break in Design Notes: make it alone, run the one test, record the failing line and error, restore the file, run it green. Record all 8 Missing lines with test, red run and green run in a table in Implementation Notes; then the Verification commands.

**Acceptance Criteria:**
- E17-REQ-29: WHILE an 84 px side inset is emulated on one side, the SHELL-03 test shall assert that the page's content box ends at the strip's edge on that side, on Home and on Love Notes.
- E17-REQ-29: The SHELL-03 test shall run once with the inset on the right and once with it on the left.
- E17-REQ-29: The SHELL-05 test shall assert the chosen screen is not landed at 999 ms and is landed at 1,000 ms.
- E17-REQ-29: The SHELL-10 test shall assert an unread line's text is bold and a read line's text is plain.
- E17-REQ-29: WHEN the page reloads with the bell's read aborted and then goes offline, the first SHELL-18 test shall assert the saved line, its dot and the bell's dot show.
- E17-REQ-29: WHEN the bell's read fails while a line shows, the second SHELL-18 test shall assert the line and both dots stay.
- E17-REQ-29: WHEN the connection returns, the strip test shall assert "Connecting..." and "Reconnecting to the network...".
- E17-REQ-29: The strip test shall assert the strip shows at 1,499 ms and is gone at 1,500 ms.
- E17-REQ-29: WHILE offline, the Past questions test shall assert the strip is the element right after the page's own bar.
- INV-7: WHILE its named break is in the app code, each of the 8 tests shall fail.
- INV-1: WHEN the build ends, `git status --short src` shall list only files under `__tests__` folders.

## Implementation Notes

Read at `b0cb1ae1`. No app file is changed: `git diff --stat b0cb1ae142e0729f463b67d50c3698954dfdc993 -- src ':!src/**/__tests__/**'` prints nothing, and `git status --short src` lists two changed files and one new file, all under `__tests__` folders.

**Existing coverage searched first (E17-REQ-31).** None of the 8 lines had a test at `b0cb1ae1`. Searched with `git grep` on the baseline's test files: "Reconnecting to the network" and "Connecting..." (no hit), `1499` (only `tests/unit/App.signInWait.test.tsx`, the sign-in wait), `font-semibold`/`font-normal` under `src/components/Navigation/__tests__` (only the pinned Daily line, `NotificationsBell.pinned.test.tsx:176`), `partner-history-bar` (no hit), `main-content` and `SIDE_COLUMN` (only `photo-upload.spec.ts`, which measures its dialog, not the page), `999` in the `navigationSlice` tests (no hit), and `NOTIFICATION_LINES_READ` (never aborted; every use lets the read answer). So 8 tests are added and no line is closed by naming an existing test.

**One thing found in the app (E17-REQ-32, INV-2).** No trace line differs from the app: all 8 new tests pass on the untouched app and none is skipped. The first-frame check of SHELL-18 a holds, but by a device read that nothing awaits finishing about 2 ms before the start-up screen clears; that is filed in `deferred` with the measurement.

**Files.**
- `tests/support/helpers/love-notes-thread.ts` (249 to 259 lines): `emulateSideColumn(page, side = 'right')`; its two callers that pass no side are unchanged.
- `tests/e2e/partner/partner-history.spec.ts` (194 to 192 lines): the inline CDP call replaced by `emulateSideColumn(page, 'left')`. No check changed.
- `tests/e2e/navigation/dock.spec.ts` (266 to 348 lines): the `acrossTheScreen` measure and one test per side.
- `tests/unit/stores/navigationSlice.dockWalk.test.ts` (172 to 205 lines, 6 to 7 tests).
- `src/components/Navigation/__tests__/NotificationsBell.test.tsx` (453 to 472 lines, 22 to 23 tests): 1 test in "tabs and lines".
- `tests/e2e/notes/notification-bell.spec.ts` (419 to 519 lines, 6 to 8 tests).
- `src/components/shared/__tests__/NetworkStatusIndicator.reconnect.test.tsx` (new, 91 lines, 2 tests).
- `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx` (878 to 895 lines, 61 to 62 tests): a new `describe('offline strip')` with 1 test.

No existing assertion was rewritten, narrowed or removed (INV-5). The whole diff removes 12 lines: the 4 of the inline inset call, 2 import lines in `notification-bell.spec.ts` (each re-added with one more name) and 6 lines of `love-notes-thread.ts` (the helper's signature, its inset line and its doc comment).

**The 8 Missing lines, each with its test, break, red run and green run (INV-7).** Each break was made alone in the app file, its one test run, and the file restored with `git checkout -- <file>` before the next. Unit and component red runs are `npx vitest run <file> -t "<test name>"`; browser red runs are `npx playwright test <file> --project=chromium -g "<test name>"`. The green column is the same test on the untouched app, in the Verification runs below (made after the last restore).

| Missing line (trace) | Test | Break | Red run | Green, restored |
| --- | --- | --- | --- | --- |
| SHELL-03: page content stops at the strip's edge | `dock.spec.ts` "[P1] should end the page's content at the side column's edge, column on the right" and "…, column on the left" | `App.tsx`: `pr-(--dock-right) pl-(--dock-left)` removed from `<main>` | `2 failed`. Right: `home: <main>'s content`, `toBeLessThanOrEqual`, expected <= 306, received 390 (line 310). Left: `home: <main>'s content`, `toBeGreaterThanOrEqual`, expected >= 84, received 0 (line 320) | 72 passed |
| SHELL-05: the wait is 1 second | `navigationSlice.dockWalk.test.ts` "waits one second for the step back: nothing lands at 999 ms, the pick lands at 1,000 ms" | `navigationSlice.ts`: `WALK_TIMEOUT_MS` 999, then 1001 | 999: `1 failed \| 6 skipped`, `expected '/photos' to be '/mood'` (line 140, the 999 ms check). 1001: `1 failed \| 6 skipped`, `expected '/mood' to be '/photos'` (line 148, the 1,000 ms check) | 658 passed |
| SHELL-10: unread lines bold, read lines plain | `NotificationsBell.test.tsx` "draws an unread line's text bold and a read line's text plain" | `NotificationsBell.tsx`: the unread line's class made `font-normal` | `1 failed \| 22 skipped`: `expect(element).toHaveClass("font-semibold")` (line 288) | 658 passed |
| SHELL-18: the saved lines show first, offline too | `notification-bell.spec.ts` "[P1] SHELL-18 after a reload whose read of the lines gets no answer, and then offline, the saved line and both dots show" | `notificationsSlice.ts`: step 1 of `loadBellLines` skipped (`if (false && …)`) | `1 failed`: `expect(locator).toBeVisible()` on `getByTestId('nav-notifications-dot')`, element(s) not found after 15 s (line 456) | 72 passed |
| SHELL-18: a failed refresh keeps what is shown | `notification-bell.spec.ts` "[P1] SHELL-18 a failed read of the lines keeps the line and both dots on screen" | `notificationsSlice.ts`: `set({ bellLines: [] })` added to `readBellLines`' catch | `1 failed`: `expect(locator).toHaveCount(expected)` on `getByTestId('notification-line')`, expected 1, received 0 (line 510) | 72 passed |
| SHELL-33: the reconnecting words | `NetworkStatusIndicator.reconnect.test.tsx` 'reads "Connecting..." and "Reconnecting to the network..." when the connection returns' | `NetworkStatusIndicator.tsx`: the label made "Connecting"; then, separately, the description made "Reconnecting..." | Label: `1 failed \| 1 skipped`, `expected 'Connecting' to be 'Connecting...'` (line 67). Description: `1 failed \| 1 skipped`, `Unable to find an element with the text: Reconnecting to the network...` (line 68) | 658 passed |
| SHELL-33: the 1.5 seconds | `NetworkStatusIndicator.reconnect.test.tsx` "keeps the reconnecting strip for 1.5 seconds: shown at 1,499 ms, gone at 1,500 ms" | `useNetworkStatus.ts`: `CONNECTING_DEBOUNCE_MS` 1499, then 1501 | 1499: `1 failed \| 1 skipped`, `toHaveAttribute` received null, the strip already gone at 1,499 ms (line 83). 1501: `1 failed \| 1 skipped`, `expect(element).not.toBeInTheDocument()`, the strip still there at 1,500 ms (line 88) | 658 passed |
| SHELL-33: the strip under Past questions' own bar | `PastQuestionsPage.test.tsx` "has the offline banner right under the page's own bar, where the app header would have it" | `PastQuestionsPage.tsx`: the `<NetworkStatusIndicator showOnlyWhenOffline />` line removed | `1 failed \| 61 skipped`: `Unable to find an element by: [data-testid="network-status-indicator"]` (line 596) | 658 passed |

**One more red run, for the every-frame check of SHELL-18 a.** The break in the table stops that test at its first check, before the frames are read. With step 1 of `loadBellLines` delayed by 300 ms instead (`await new Promise((resolve) => setTimeout(resolve, 300))`, temporary, restored), the dot and the line still show and the test fails on its last assertion: `frames with the dock and no bell dot, of 53`, expected 0, received 17 (line 481).

Each browser red run, the three in the table and this one, still ended with `[row-audit] no leftover rows`.

**Verification, all with the app files restored.**
- `npx vitest run src/components/Navigation src/components/PartnerView src/hooks/__tests__ src/components/shared/__tests__ tests/unit/stores/navigationSlice.dockWalk.test.ts`: 43 files, 658 tests passed.
- `npx playwright test tests/e2e/notes/notification-bell.spec.ts tests/e2e/navigation tests/e2e/partner/partner-history.spec.ts tests/e2e/photos/photo-upload.spec.ts --project=chromium`: 72 passed in 43.3 s with 4 workers, `[row-audit] no leftover rows: every pool-account count matches setup`.
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:unit`: exit 0, 353 files, 6,596 tests passed.
- `git status --short src`: `NotificationsBell.test.tsx` and `PastQuestionsPage.test.tsx` modified, `NetworkStatusIndicator.reconnect.test.tsx` new; all three under `__tests__`.
- `wc -l`: 348, 519, 192, 259, 205, 472, 895 and 91, each under 1,000. The only `setTimeout` in the diff is the name in `vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })` in the new strip test; no test waits on a pause.

No screen changed, so no screenshot was taken.

**Review patch, 2026-12-04.** Three changes to the tests, made by the parent session; where they differ, these replace what is written above and in Design Notes.
- `tests/e2e/notes/notification-bell.spec.ts`, SHELL-18 a: the every-frame check and its recorder (`installFirstFrames`, `startFramesOnNextLoad`, `letFramesPass`, `stopRecording`, `firstCountedFrame`) are gone. The app does not make the saved lines arrive before the first frame with the dock (the `deferred` entry), so that check could fail on a working app. The test still proves the trace's line: after a reload whose own read was aborted, and then offline, the bell's dot, the line and the line's dot show. The file is 496 lines.
- `tests/e2e/navigation/dock.spec.ts`, SHELL-03: the edges are compared with the width the page is laid out in (`document.documentElement.clientWidth`), not `window.innerWidth`, which also counts a classic scrollbar (`src/index.css:252-255` gives every scroller an 8 px one; `partner-streak.spec.ts:66-69` records the same trap). The premise still checks the viewport is 390 wide. The file is 357 lines.
- `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx`, SHELL-33 c: the `try/finally` and `mockRestore()` are gone; `vitest.config.ts:32` sets `restoreMocks: true`, which puts every spy back before each test. The file is 890 lines.

Red runs again for the three changed tests, each break made alone and the app file restored with `git checkout` after it:

| Line | Break | Red run |
| --- | --- | --- |
| SHELL-03 | `App.tsx`: the two padding classes removed from `<main>` | `2 failed`. Right: `home: <main>'s content`, expected <= 306, received 390 (`dock.spec.ts:319`). Left: expected >= 84, received 0 (`dock.spec.ts:329`) |
| SHELL-18 a | `notificationsSlice.ts`: step 1 of `loadBellLines` skipped | `1 failed`: `getByTestId('nav-notifications-dot')` expected visible, element(s) not found (`notification-bell.spec.ts:445`) |
| SHELL-33 c | `PastQuestionsPage.tsx`: the `<NetworkStatusIndicator />` line removed | `1 failed \| 61 skipped`: unable to find `[data-testid="network-status-indicator"]` (`PastQuestionsPage.test.tsx:595`) |

Both browser red runs ended with `[row-audit] no leftover rows`. Green after, app files restored: the named vitest command 43 files, 658 tests passed; the browser command `72 passed`, row audit clean; `npm run typecheck`, `npm run lint` and `npm run test:unit` exit 0 (353 files, 6,596 tests); `git status --short src` lists the same three files under `__tests__`.

## Plan Change Log

### 2026-12-04 — build
- **SHELL-05 asserts the address and the history entry at 999 ms, not `currentView`.** The task says "expect the address and `currentView` unchanged". `setView` sets `currentView` to the pick before anything else (`navigationSlice.ts:252`), so the store shows the picked screen from the tap itself; what the one-second timer lands is the pick's history entry (`stackOnFirstEntry`, called from the timer at line 300). The trace's line is about that landing ("the chosen screen is landed anyway"), so the app does not differ from it and nothing is deferred. The test asserts, at 999 ms, the address still `/mood`, the entry's state and the history's length unchanged, no warning and one timer pending; at 1,000 ms, the address `/photos`, the entry `{ view: 'photos', inApp: true, depth: 1 }`, the warning and no timer. It also states that `currentView` is `photos` right after the tap, so the next reader is not misled.
- **SHELL-18 a counts only the reloaded page's own read.** Design Notes give `readsPast(aborted, 0)`. The route counts every request it takes, and the page a reload leaves can still send one (the bell re-reads on a channel join and every 30 seconds), so 0 could be passed by the old page. The test starts `countAtNextDocument(page, aborted)` (`tests/support/helpers/read-after-navigation.ts`) before the reload and passes its answer to `readsPast`, which then passes only on a request the loaded document sent. That wait runs before the device goes offline, since offline the app asks for nothing.
- **SHELL-18 a's premise names the saved line.** The wait for the `bell-lines` copy checks that it holds one unread line, not only that a copy exists: a copy saved from an answer with no line would make the reload show nothing for a reason other than the break.
- **SHELL-18 b also waits for the app's own failure line.** Beside the route's count, the test waits for the console line `[Notifications] Failed to load the bell lines:`, which only `readBellLines`' catch writes, so the "stays" checks run after the failure was handled. The list is left open through the failed read, so the line is on screen the whole time, and the store's line count is read last.
- **SHELL-03 measures after a dock tap for Love Notes.** Home is opened by `goto('/')` and Love Notes by its button in the column, so the one page keeps its inset and the measure is taken on the same document. The premise (`data-form="column"`, `data-dock="column-<side>"`) is checked before any measure, and the column form again on Love Notes.
- **SHELL-33 a also reads the whole strip.** Beside the two texts, the banner's whole text is asserted to be the two joined, so a third text added to the strip fails too.
- **`love-notes-thread.ts`'s header comment** now names the dock and Partner history specs as users of `emulateSideColumn`.

## Review Triage Log

### 2026-12-04 — Review pass
- verdicts: 4 findings — high 0, medium 1, low 3, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` SHELL-18 a's every-frame check can fail on an unchanged app (`notification-bell.spec.ts`, the last assertion) — real: `initializeApp` awaits nine device reads before the start-up screen clears (`settingsSlice.ts:157-166`) and the bell's saved lines are not among them; `loadBellLines` step 1 is started by the refresher and `useBellListener` and nothing awaits it, and the builder measured the lines landing 2.1 ms before the screen cleared. CI's burn-in repeats this changed spec. Patched: the every-frame assertion and its recorder are removed, as Design Notes direct when the app does not hold the first frame; the dot, line and line-dot checks after the aborted read and offline stay. The app difference stays filed in `deferred`, reworded to say no test guards the frame. Checked against the exposure the plan names: the patch removes it from the test and widens none. Red again with step 1 skipped (`:445`). Applied by the parent session: the builder could not be continued in a blocking call.
  - `[low]` `[patch]` SHELL-03 takes the screen width from `window.innerWidth` and asserts exact edges against it (`dock.spec.ts`, `acrossTheScreen`) — real: `innerWidth` counts a classic scrollbar while `<main>` and the fixed dock are laid out inside it, `src/index.css:252-255` gives every scroller an 8 px bar, and `partner-streak.spec.ts:66-69` records the trap; a headed run on a scrolling Home would fail on a working app. UNVERIFIED by a run that headed Chromium draws the bar there. Patched as a direct correction: the edges use `document.documentElement.clientWidth`, the premise still checks the viewport is 390. Red again on both sides (`:319`, `:329`).
  - `[low]` `[patch]` SHELL-33 c's `try/finally` rests on a wrong reason (`PastQuestionsPage.test.tsx`) — real: `vitest.config.ts:32` sets `restoreMocks: true`, so the spy cannot leak and the comment misleads; the Settings test it copies has no restore. Patched by deletion. Red again (`:595`).
  - `[low]` `[reject]` The plan's "Always" line says `git status --short src` is empty before the commit, while its acceptance criterion and Verification say it lists only files under `__tests__` — a finding about this plan's own text that names no defect in the code (the diff changes no app file), so it is rejected as a finding. The command's expectation is stated wrong in the record, so it is corrected by a dated line under `## Corrections`.
- Lint suppressions added by the diff: none (`git diff b0cb1ae1 -- src tests | grep -c eslint-disable` is 0).
- Rewritten, moved or removed assertions and test setup, each checked against "keep everything the old one checked":
  - `partner-history.spec.ts`, "in the column form the dock lights Partner on the history page": the inline CDP call (`left: 84`, the rest 0) became `emulateSideColumn(page, 'left')`, which sends the same four insets. No check changed.
  - `love-notes-thread.ts`, `emulateSideColumn`: a second, optional argument; a call with no side sends the insets it sent before (`right: 84`, the rest 0), so `openAt` and `photo-upload.spec.ts` are unchanged.
  - Nothing else was rewritten or removed; every other change adds a test.

## Design Notes

**SHELL-03 measurement.** Read boxes in one `page.evaluate`: the viewport width, `main#main-content`'s box and its computed side paddings, the box of the view inside it (`home-view`; `love-notes-view`), and `nav-dock`'s box. With the column on the right: `main`'s content-box right edge (box right minus padding right) and the view's right edge are at most `width - 84`; `main`'s content-box right edge equals `width - 84` within 1 px (content ends at the strip, not short of it) and its left edge is 0; the dock's left edge is at least `width - 84` and its right edge at most `width`. Mirrored for the left. Checking the view's own box as well as `main`'s catches content that escapes the padding.

**SHELL-18 a (saved lines first).** `installFirstFrames(page, { watch: ['nav-notifications-dot'] })` before the first `goto`. Seed one partner note, open Home, wait for the dot and for the `bell-lines` copy. Then `abortReads(page, NOTIFICATION_LINES_READ)`, start `startUpCodeLoaded(page)`, `startFramesOnNextLoad`, reload. Wait for the dot, await the code load, `goOffline(page, true)`, expect the strip's "Offline". `readsPast(aborted, 0)` is the positive signal that the reloaded page's own read was tried and got no answer. Open the bell: one line, `sentOne()`, its dot. Stop the recording and assert every frame from `firstCountedFrame(recording, true)` has the dot in `present`. If frames with the dock but no dot exist before the saved copy is read, that is the app differing from the first-frame rule: keep the checks that hold, drop only the every-frame assertion, and file the difference in `deferred` (E17-REQ-32, INV-2) with the frame count measured.

**SHELL-18 b (failed refresh).** Seed a note, open Home, see the dot and the line. Install `abortReads` on the bell's read, then `await page.evaluate(() => window.__APP_STORE__!.getState().loadBellLines())`: it resolves after the read was tried and caught. Assert the route's count rose, then the dot, the line's text and the line's dot. A dropped connection is used, not a 500: both take `readBellLines`' catch, and a 4xx/5xx would need the network monitor turned off for the test.

**SHELL-33 a and b.** Stub `navigator.onLine` to false, render `<NetworkStatusIndicator showOnlyWhenOffline />`, then set the stub to true and dispatch `online` in `act`, as a browser does: the hook re-reads `navigator.onLine` when the timer lands, so a stub left at false would put the strip back to offline. No user-event is used, so faking `setTimeout`/`clearTimeout` alone is safe.

**Breaks, one at a time, each restored before the next.**

| Line | Break (temporary, app code) |
|---|---|
| SHELL-03 | `App.tsx`: remove `pr-(--dock-right) pl-(--dock-left)` from `<main>` |
| SHELL-05 | `navigationSlice.ts`: `WALK_TIMEOUT_MS` 999, then 1001 |
| SHELL-10 | `NotificationsBell.tsx`: the unread line's class `font-normal` |
| SHELL-18 a | `notificationsSlice.ts`: skip step 1 of `loadBellLines` |
| SHELL-18 b | `notificationsSlice.ts`: `set({ bellLines: [] })` in `readBellLines`' catch |
| SHELL-33 a | `NetworkStatusIndicator.tsx`: change the label, then the description |
| SHELL-33 b | `useNetworkStatus.ts`: `CONNECTING_DEBOUNCE_MS` 1499, then 1501 |
| SHELL-33 c | `PastQuestionsPage.tsx`: remove the `<NetworkStatusIndicator />` line |

## Verification

**Commands:**
- `npx vitest run src/components/Navigation src/components/PartnerView src/hooks/__tests__ src/components/shared/__tests__ tests/unit/stores/navigationSlice.dockWalk.test.ts` -- expected: every test passes.
- `npx playwright test tests/e2e/notes/notification-bell.spec.ts tests/e2e/navigation tests/e2e/partner/partner-history.spec.ts tests/e2e/photos/photo-upload.spec.ts --project=chromium` -- expected: every test passes on the local stack (`photo-upload.spec.ts` is added because it calls the changed helper).
- `npm run typecheck` -- expected: exit 0.
- `npm run lint` -- expected: exit 0.
- `npm run test:unit` -- expected: exit 0.
- `git status --short src` -- expected: only files under `__tests__` folders.
- `wc -l` on every changed or added test file -- expected: none over 1,000.

## Auto Run Result

Status: built

**Summary.** Each of the 8 "Missing" lines of SHELL-03, SHELL-05, SHELL-10, SHELL-18 and SHELL-33 now has a test that passes on the untouched app and fails with its behaviour broken: page content ending at the side column on either side, the 1 second wait of a step back (999 and 1,000 ms), bold unread and plain read bell lines, the bell's saved line and dots after a reload with no answer and then offline, the line and dots kept through a failed read, the reconnecting words, the 1.5 seconds (1,499 and 1,500 ms), and the offline strip right under the Past questions bar. No existing test already covered a line (E17-REQ-31), and no trace line differs from the app (E17-REQ-32). No app file changed.

**Files changed.**
- `tests/support/helpers/love-notes-thread.ts` -- `emulateSideColumn` takes a side, right by default.
- `tests/e2e/partner/partner-history.spec.ts` -- uses the helper in place of its own inset call; no check changed.
- `tests/e2e/navigation/dock.spec.ts` -- SHELL-03, one test per side, on Home and Love Notes.
- `tests/unit/stores/navigationSlice.dockWalk.test.ts` -- SHELL-05.
- `src/components/Navigation/__tests__/NotificationsBell.test.tsx` -- SHELL-10.
- `tests/e2e/notes/notification-bell.spec.ts` -- SHELL-18, two tests.
- `src/components/shared/__tests__/NetworkStatusIndicator.reconnect.test.tsx` (new) -- SHELL-33, the words and the 1.5 seconds.
- `src/components/PartnerView/__tests__/PastQuestionsPage.test.tsx` -- SHELL-33, the strip under the page's bar.
- This plan.

**Review findings.** One lens (quick), 4 findings: medium 1, low 3. Patched: 3 (a first-frame check that could fail on a working app, removed; the dock test measured against a width that counts a scrollbar; a needless `try/finally` with a wrong reason). Deferred: 0 from the review; 1 from the build (the start-up screen does not wait for the bell's saved lines). Rejected: 1 (the plan's own "Always" line states the `git status` expectation wrong; no code defect, corrected under `## Corrections`).

**Follow-up review recommended:** false. Patched by verdict: high 0, medium 1, low 2.

**Verification.** Run by the parent session after the review patch:
- `npx vitest run src/components/Navigation src/components/PartnerView src/hooks/__tests__ src/components/shared/__tests__ tests/unit/stores/navigationSlice.dockWalk.test.ts`: 43 files, 658 tests passed.
- `npx playwright test tests/e2e/notes/notification-bell.spec.ts tests/e2e/navigation tests/e2e/partner/partner-history.spec.ts tests/e2e/photos/photo-upload.spec.ts --project=chromium`: `72 passed`, row audit clean (also 72 passed before the review).
- `npm run typecheck` exit 0. `npm run lint` exit 0. `npm run test:unit` exit 0: 353 files, 6,596 tests.
- `git status --short src`: three files, all under `__tests__`. Largest changed test file: `PastQuestionsPage.test.tsx`, 890 lines. No fixed pause and no `eslint-disable` added.
- Red runs: 11 breaks by the builder for the 8 lines (the table under Implementation Notes), and one more for the every-frame check the review later removed; the three tests the review changed were broken again by the parent session, each red.

**Residual risks.**
- The bell's dot on the first frame after start-up is not guarded by a test and holds by about 2 ms; filed in `deferred` with the measurement and the check to add back.
- SHELL-03's scrollbar correction was not run in a headed browser; in the headless run both widths are 390.
- SHELL-18 b fails the read as a dropped connection, not a server error; both take the same catch in `readBellLines`.

## Corrections

- 2026-12-04: Boundaries & Constraints, "Always", says "`git status --short src` is empty before the commit". That is wrong for this story, whose component tests live under `src`: the command lists three files, all under `__tests__` folders, and no app file, as the acceptance criterion and Verification say.
- 2026-12-04: The Code Map says `PastQuestionsPage.test.tsx`'s "`afterEach` does not restore spies", and its task says to restore the spy when the test ends. `vitest.config.ts:32` sets `restoreMocks: true`, which puts every `vi.spyOn` back before each test, so no restore is needed and the test has none.
- 2026-12-04: The `deferred` entry's evidence says the start-up screen waits for "the saved copies of eight things". The `Promise.all` at `settingsSlice.ts:157-166` holds nine device reads: the message data and the eight `showSaved…` actions it lists.
