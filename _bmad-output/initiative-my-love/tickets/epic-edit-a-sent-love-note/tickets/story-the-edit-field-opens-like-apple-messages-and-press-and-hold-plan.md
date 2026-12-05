---
title: 'The edit field opens like Apple Messages, and press and hold works in the iPhone app'
type: feature
ticket: '3'
created: '2026-12-05'
status: done
baseline_revision: '7b08714c607cf90134c91347b2883d6362b9cdc5'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - scripts/sim-driver/README.md
  - _bmad-output/initiative-my-love/tickets/epic-edit-a-sent-love-note/tickets/story-the-edit-field-opens-like-apple-messages-and-press-and-hold.md
  - _bmad-output/initiative-my-love/tickets/epic-edit-a-sent-love-note/epic-edit-a-sent-love-note.md
  - _bmad-output/initiative-my-love/tickets/epic-edit-a-sent-love-note/tickets/story-you-edit-the-words-of-a-note-you-sent-inside-its-bubble-plan.md
warnings: [oversized]
closes_deferred: [DW-726]
deferred: []
---

<intent-contract>

## Intent

**Traces:** E18-REQ-21, E18-REQ-22, E18-REQ-25, E18-REQ-26, E18-REQ-27, E18-REQ-28; INV-4

**Problem:** Story 18.1's edit field appears and disappears at once, takes no focus, can sit under the on-screen keyboard or off screen, and in the iPhone app a press and hold on a note may start the system's text selection instead of (or beside) the app's Edit menu. The simulator driver cannot press and hold, so that cannot be checked.

**Approach:** Animate the edited bubble's width (bubble width → full row width on open, field width → the bubble's own width on close; a fade with no width change under Reduce Motion) with Motion; focus the field with the caret at the end; keep the edited note in view through Virtuoso's own `scrollIntoView` when the field opens and when the list's height changes while it is open; switch off text selection and the touch callout on bubbles that offer Edit while their 15 minutes run. Add `sim hold TEXT…` to the simulator driver and prove the shell's press and hold with it.

## Boundaries & Constraints

**Always:**
- INV-4 No alert: opening, cancelling and saving the field adds no push, banner, sound, badge change, bell line or unread change on either device; no new broadcast or request beyond story 18.1/18.2's save.
- Story 18.1's field keeps its words, buttons, 44 px sizes, 16 px text, disabled-save rules, refusals and server-first save exactly.
- Every move of the thread goes through Virtuoso's handle (`scrollIntoView`), never an offset, `scrollTop` or native `element.scrollIntoView` of ours; focusing the field uses `focus({ preventScroll: true })` so the browser does not scroll the list itself.
- The animation state that must survive a row remount (which note, from what width) lives in `LoveNotes` beside `editingNoteId`, not in the row (DW-724's pattern is not repeated).
- Reduce Motion is read with Motion's `useReducedMotion()`, as `StreakUp`/`UpdateToast` do.
- The driver's existing commands, their arguments and their output stay byte-for-byte; `hold` is additive.

**Never:**
- No change to the composer, to how notes arrive or older pages load (`followOutput`, `firstItemIndex`, `totalListHeightChanged`, restore), or to the place-keeping specs' results.
- No selection suppression on partner notes, unsent notes, picture-only notes, or own notes past their 15 minutes.
- No draft/saving-state lift for DW-724, no menu re-placement for DW-725, no fix for DW-727/728 (out of this ticket).
- Not here: Back after a width change (story 18.6).
- No simulator erase/delete; no device clock change; never uninstall the shell from a real phone.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E18-REQ-21 | Edit a one-line note at 390x844 | Edit chosen | bubble width grows monotonically over several frames from the bubble's width to the row's content width | none |
| E18-REQ-21 | Cancel; accepted save; too-late refusal (`LN001`) | field open | width shrinks over several frames from the field's width to the bubble's width for the words it now shows | none |
| E18-REQ-21 | Animation ended | field open | field + both 44 px buttons span the row width, inside 390x844, clear of the dock and all four safe areas | none |
| E18-REQ-22 | Same three cases, `reducedMotion: 'reduce'` | — | width identical on every sampled frame; opacity changes (fade in) | none |
| E18-REQ-25 | Edit chosen | — | `document.activeElement` is the field; `selectionStart === selectionEnd === value.length` | none |
| E18-REQ-26 | Fake keyboard 300 px up after open, on the newest note and on a mid-thread note the keyboard would cover | field open | field's and both buttons' bottom ≤ keyboard top | none |
| E18-REQ-27 | Open then cancel on the topmost wholly visible note, a middle note, the newest note | no keyboard | edited note inside the scroller's view after open and after close; after close the note two above it (where drawn) and the first wholly visible note are within `TOLERANCE` of their pre-open tops | none |
| E18-REQ-28 | Shell, `sim hold` on a fixture note stored < 15 min ago | Casey signed in | web view shows menu item Edit; `system menu: none`; screenshot shows no selection handles or callout | step fails with exit 1 if the element never shows |
| E18-REQ-28 | `sim hold` with no words | — | exit 2, usage message, nothing started | exit 2 |
| INV-4 | Open, cancel, open, save with the partner's session open | two sessions | partner's bell lines, unread marks, vibrations equal before and after; read after the save shows on `partnerPage` | none |

</intent-contract>

## Code Map

- `src/components/love-notes/NoteEditField.tsx` -- the editing bubble (`data-testid="love-note-bubble" data-editing="true"`, `w-full`); textarea `fieldRef`; `save()` calls `onClose()` on success/too-late. Becomes a `motion.div` widening from a given width; reports its own width when it closes.
- `src/components/love-notes/LoveNoteMessage.tsx` -- `canOfferEdit` ~L177, `holdHandlers` ~L185, `editing` ~L188; normal bubble `div` (`max-w-[78%]`, `{...holdHandlers}`) ~L470; `editing ? <NoteEditField …> : <div bubble>` ~L463; root is already a `motion.div` (`motion/react`). Props `isEditing`, `onCloseEdit`.
- `src/components/love-notes/LoveNotes.tsx` -- `EDIT_WINDOW_MS` L46, edit state L121-156 (`editMenu {noteId, rect}`, `editingNoteId`, `requestEdit`, `chooseEdit`, `closeEdit`, clean-up when a note leaves), passes `editingNoteId/onRequestEdit/onCloseEdit` to `MessageList` ~L386, renders `NoteEditMenu` ~L396. `editMenu.rect.width` is the held bubble's width: the open animation's start.
- `src/components/love-notes/MessageList.tsx` -- `ThreadContext` L207-226 and its build ~L548; `renderNote` L262; Virtuoso + `listRef` ~L614-650; wrapper `data-testid="virtualized-list"` ~L585. Header says every move goes through Virtuoso's props and handle: keep that true.
- `node_modules/react-virtuoso/dist/index.d.ts` L1602-1625 -- `VirtuosoHandle.scrollIntoView({ index, align?, behavior?, done?, calculateViewLocation? })` scrolls only if needed. Confirm in `dist/index.mjs` whether `index` is the 0-based data index or offset by `firstItemIndex` (1_000_000 here) before using it.
- `src/hooks/useKeyboardInset.ts` -- publishes `--keyboard-inset`; App's Love Notes `<main>` pads by it (`src/App.tsx` ~L1036), so the keyboard shrinks the list wrapper from the bottom.
- `src/components/love-notes/usePressAndHold.ts` -- `HOLD_MS`; header says the shell's selection is story 18.3's: update the comment.
- Reduce Motion pattern: `src/components/DailyQuestion/StreakUp.tsx:20,52`; unit mock pattern `src/components/DailyQuestion/__tests__/motionMockKit.tsx`.
- Tests to reuse: `tests/support/helpers/love-notes-edit.ts` (`openEdit`, `pressAndHold`, `seedOwnNoteAt`, `bubbleOf`, `editField`, `saveEdit`, `cancelEdit`, `EDIT_TOO_LATE`; every spec installs the page clock before `goto`, and Playwright's clock also fakes `requestAnimationFrame`, so frames advance only with `page.clock.runFor`); `tests/support/helpers/keyboard.ts` (`installFakeKeyboard`, `setKeyboard`); `tests/support/helpers/love-notes-thread.ts` (`seedThread`, `openAt`, `layout`, `expectNear`, `TOLERANCE`, `threadScroller`, `DUO`, `emulateSideColumn`); `tests/support/helpers/love-notes-partner.ts` (`openPartnerContext`, `openPartnerNotes`, `senderEdits`); `tests/e2e/notes/love-notes-partner-edit.spec.ts` INV-4 test (what it reads for bell lines, unread marks, vibrations); `tests/e2e/notes/love-notes-edit-layout.spec.ts` (`PHONE`, `INSETS`, `expectClear`, screenshots); `tests/e2e/notes/love-notes-edit-refusals.spec.ts` (real `LN001` setup); `tests/e2e/notes/love-notes-row-heights.spec.ts:75-88` (raising the keyboard).
- Simulator driver: `scripts/sim-driver/sim` -- `usage()` heredoc L46-252 (Page commands L102-121), `die` L257, `drive()` L467-473 (`start_step Drive "$*"` → `TEST_RUNNER_ACTION`), command `case` L1461-1510 (`press` L1490-1492: `(( $# )) || die 2 …`). `scripts/sim-driver/RunnerUITests/Drive.swift` -- header L3-34, `testDrive` switch L51-125, `press LABEL` L114-115/L132-143 (exact label, web-view buttons, 250 ms poll, 15 s, `isHittable`), `dump` L253-276 (web view only). No-simulator test pattern: `scripts/sim-driver/test-sandbox-push.zsh:31-34,69` (stub bins on `PATH`, `SIM_DRIVER_WORK`, run `zsh $SIM …`).
- Fixtures: `scripts/sim-driver/provision.ts` seeds Casey↔Jessie notes every 37 min from 5 min ago, alternating senders; exports `localConfig`, `profileId`, `FIXTURE_PAIR`, `check` (`dates.ts` imports them). Dock button label "Love Notes" (gains ", N new …" with unread notes, so `sim press Love Notes` can miss: dump first then).

## Tasks & Acceptance

**Execution:**
- [x] `src/components/love-notes/editWindow.ts` (new) -- move `EDIT_WINDOW_MS` here with `editWindowOpen(createdAt, now)` (`now - Date.parse(createdAt) <= EDIT_WINDOW_MS`, a negative age counts as open) and a hook `useEditWindowOpen(createdAt, enabled): boolean` that is true while open and re-renders once at the window's end (one `setTimeout`, cleared on unmount); `LoveNotes.tsx` imports both instead of its own constant/check -- one rule for the menu offer and the selection suppression.
- [x] `src/components/love-notes/LoveNotes.tsx` -- edit state gains the animation's start: `chooseEdit` keeps `{ noteId, fromWidth: editMenu.rect.width }`; `closeEdit(fromWidth?: number)` sets `editingNoteId` null and `shrinkFrom = { noteId, width }`; a `widened(noteId)` callback clears the start once its animation has begun; both cleared with the note leaving the thread as today. Pass `editFromWidth`, `shrinkFrom`, `onWidened` through `MessageList` → `ThreadContext` → `LoveNoteMessage`.
- [x] `src/components/love-notes/NoteEditField.tsx` -- outer bubble becomes `motion.div`: with `fromWidth` and no Reduce Motion, `initial={{ width: fromWidth }} animate={{ width: '100%' }}` (tween ~0.25 s, ease-out); with Reduce Motion, `initial={{ opacity: 0 }} animate={{ opacity: 1 }}` and no width animation; `data-animating="true"` from `onAnimationStart` until `onAnimationComplete` (the tests' positive signal); `onAnimationStart` calls `onWidened`. On mount, in a layout effect, `fieldRef.current.focus({ preventScroll: true })` and `setSelectionRange(len, len)`. `onClose` passes the bubble's current `getBoundingClientRect().width` -- REQ-21 open, REQ-22, REQ-25.
- [x] `src/components/love-notes/LoveNoteMessage.tsx` -- the normal bubble: when `shrinkFrom` names this note, animate from that width to its own width (`initial={{ width }} animate={{ width: 'auto' }}`, or measure-then-animate if `'auto'` misbehaves in the `items-end` column), or fade in under Reduce Motion; same `data-animating` signal and `onWidened` clear; only that bubble animates, every other bubble renders as today (no inline style). Add `select-none [-webkit-touch-callout:none]` to the bubble when `holdHandlers` is non-null and `useEditWindowOpen(message.created_at, canOfferEdit)` is true -- REQ-21 close, REQ-28, DW-726.
- [x] `src/components/love-notes/MessageList.tsx` -- when `editingNoteId` becomes non-null, and whenever the wrapper's height changes while it is non-null (a `ResizeObserver` on the `virtualized-list` div, set up only while editing, acting on the next frame), call `listRef.current?.scrollIntoView({ index, behavior: 'auto' })` for the edited note (index per the Code Map check); nothing else changes in the list -- REQ-26, REQ-27. Update the header's feature list.
- [x] `src/components/love-notes/usePressAndHold.ts` -- header comment only: the selection suppression lives on the bubble.
- [x] Unit tests -- `src/components/love-notes/__tests__/editWindow.test.ts` (open at 15:00 exactly, closed after, negative age open, the hook flips at the window's end with fake timers per AGENTS.md's user-event note); `LoveNoteMessage.edit.test.tsx` (select-none/touch-callout classes only on own confirmed notes with words inside the window, gone after it; none on partner/unsent/picture-only notes); `NoteEditField` test (focus and caret at end on mount; `onClose` receives a width). Existing unit tests keep passing (mock `useReducedMotion` where needed).
- [x] `tests/support/helpers/love-notes-edit.ts` -- `openEdit` runs the page clock until the bubble's `data-animating` is gone (positive signal) so every existing spec measures the settled field; add `sampleBubbleWidths(page, locator, frames)` stepping `page.clock.runFor(16)` and reading width and computed opacity each step; add `bubbleSettled(page)`.
- [x] `tests/e2e/notes/love-notes-edit-motion.spec.ts` (new) -- REQ-21 open + cancel/save/too-late (widths strictly between start and end on ≥ 3 sampled frames, non-decreasing on open, non-increasing on close, final ≈ row content width / bubble width); REQ-22 (`test.use({ reducedMotion: 'reduce' })` describe: width constant across frames, opacity rises); REQ-25; REQ-27 three positions; INV-4 two sessions (open, cancel, open, save; reuse `love-notes-partner.ts` and the INV-4 reads of `love-notes-partner-edit.spec.ts`; every wait names `partnerPage`).
- [x] `tests/e2e/notes/love-notes-edit-keyboard.spec.ts` (new) -- REQ-26 on the newest note and on a mid-thread note whose field bottom is below the future keyboard top before the keyboard rises (premise asserted), `installFakeKeyboard` + `setKeyboard(page, 300)`, then field and both buttons' bottoms ≤ keyboard top, retried with `toPass`.
- [x] `tests/e2e/notes/love-notes-edit-layout.spec.ts` -- after the animation settles, the editing bubble spans the row's content width (within `TOLERANCE`); screenshots `edit-field-half-open-light/dark.png` (clock stepped to mid-animation) and `edit-field-open-light/dark.png`; keep every existing check.
- [x] `scripts/sim-driver/RunnerUITests/Drive.swift` -- new verb `hold TEXT…`: find, polling 250 ms up to 15 s, the hittable web-view element (static text or button) whose label is exactly the words, `press(forDuration: 1.5)`, wait 1 s, then print `DRIVE held "<TEXT>"` and `DRIVE system menu: none` or `DRIVE system menu: <labels>` from the app's menu items outside the web view (`app.menuItems` minus `web.descendants(matching: .menuItem)`); fail naming the text when none shows. Header comment documents it.
- [x] `scripts/sim-driver/sim` -- `hold` case: `(( $# )) || die 2 "hold takes an element's TEXT"`, then `drive hold "$@"`; `usage()` Page entry with its limits (exact label; web-view elements only; the system menu read covers menu items, not selection handles, which only a screenshot shows).
- [x] `scripts/sim-driver/test-hold-args.zsh` (new) -- no simulator: `sim hold` with no words exits 2 with the message and empty stdout, and stub `xcrun`/`xcodebuild` on `PATH` leave no mark (copy `test-sandbox-push.zsh`'s stubs).
- [x] `scripts/sim-driver/README.md` -- describe `sim hold`, its output lines and limits, and `test-hold-args.zsh`.
- [x] Simulator proof -- check no other session uses a simulator (`xcrun simctl list devices booted`, `ps aux | grep -E 'sim-driver|xcodebuild'`); on a booted plain iPhone (one Duo story at a time): `sim provision`, then seed on the local stack a Casey→Jessie note with `created_at` now and a unique text (a scratch script importing `provision.ts`'s exports, kept out of the repo), `sim build`, `sim signin`, open Love Notes (`sim press Love Notes`, or the label `sim dump` shows), `sim hold <text>`, `sim screenshot <scratch>/hold-shell.png`, `sim dump` (menu item Edit present); open the PNG with Read; record outputs and the picture under Implementation Notes. Also run every no-simulator `test-*.zsh` the README names.
- [x] Revert checks and screenshots -- revert each covered change once (width animation, close animation, Reduce Motion branch, focus/caret, `scrollIntoView` call, resize trigger, select-none classes, `hold` verb/arg check) and record which test goes red; open every screenshot with Read and compare with the epic's Notes layout.

**Acceptance Criteria:**
- E18-REQ-21: WHEN the field opens, the edited bubble's measured width shall take at least three values strictly between the bubble's width and the row's content width on successive frames, never decreasing.
- E18-REQ-21: WHEN the field closes by cancel, accepted save or too-late refusal, the bubble's width shall take at least three values strictly between the field's width and the bubble's final width, never increasing.
- E18-REQ-22: WHERE Reduce Motion is asked for, the bubble's width shall be equal on every sampled frame of opening and closing while its opacity rises.
- E18-REQ-25: WHEN the field opens, the field shall have focus with the caret after the last character.
- E18-REQ-26: WHILE the on-screen keyboard is up, the field's and both buttons' bottom edges shall be at or above the keyboard's top, on the newest note and on a mid-thread note.
- E18-REQ-27: WHEN the field opens or closes on the top, middle or newest note, that note shall be inside the thread's view; WHEN it closes, the notes around it shall be within 2 px of where they were before it opened.
- E18-REQ-28: WHEN `sim hold` presses a note stored under 15 minutes ago in the shell, the web view shall show the Edit menu item, the step shall print `system menu: none`, and the screenshot shall show no selection handles or callout.
- E18-REQ-28: WHEN `sim hold` is given no words, it shall exit 2 and start nothing; `sim help` and the README shall describe it.
- INV-4: WHEN the sender opens, cancels and saves the field with the partner's thread open, the partner's bell lines, unread marks and vibrations shall be unchanged.
- Each new test shall fail with the code it covers reverted (recorded under Implementation Notes).

## Implementation Notes

- Code: `editWindow.ts` (new: `EDIT_WINDOW_MS`, `editWindowOpen`, `useEditWindowOpen`, one timer re-armed if it fires early); `bubbleMotion.ts` (new: `playBubbleResize`, `WidthStart`); `NoteEditField.tsx` (focus with `preventScroll` and caret at the end in a mount layout effect; widening from `fromWidth`, captured at mount; height read at the bubble's full width; `onClose(width)`); `LoveNoteMessage.tsx` (`NoteBubble`/`ShrinkingBubble`: only a bubble mounted with `shrinkFrom` narrows; `select-none [-webkit-touch-callout:none]` while `useEditWindowOpen(created_at, holdHandlers !== null)`); `LoveNotes.tsx` (`editFrom`, `shrinkFrom`, `widened`, cleared with a note leaving); `MessageList.tsx` (`scrollIntoView({ index, behavior: 'auto' })` on open and on the frame after each wrapper resize while editing; `index` is the 0-based data index: react-virtuoso 4.18.24 `dist/index.mjs` `Qn` clamps `t.index` to `[0, totalCount-1]` with no `firstItemIndex` offset); `usePressAndHold.ts` header.
- Tests: unit `editWindow.test.ts` (8), `LoveNoteMessage.edit.test.tsx` (+13: focus/caret, widening, remount with no start, Reduce Motion fade, Cancel's width, narrowing, plain bubbles untouched, selection on/off/flip, none on partner/sending/failed/picture-only). E2E `love-notes-edit-motion.spec.ts` (9 tests), `love-notes-edit-keyboard.spec.ts` (2), `love-notes-edit-layout.spec.ts` (span check, half-open/open screenshots). The partner INV-4 reads (vibration and read-mark counters, settled bell lines) moved from `love-notes-partner-edit.spec.ts` to `love-notes-partner.ts` (`countPartnerAlerts`, `partnerAlertsSettled`), and both specs import them (AGENTS.md shared-helper rule); the old INV-4 test keeps every check it had.
- `openEdit` now runs the page clock until `data-animating` is gone; `pauseClock` added because `page.clock.install` leaves the clock running at real speed (only a paused clock makes `sampleBubbleWidths` deterministic).
- Verification (2026-12-05): `npm run typecheck` clean; `npm run lint` clean; `npm run test:unit` 366 files / 6921 tests passed; the Verification Playwright list plus `love-notes-partner-edit-place.spec.ts`: 49 passed; `test-hold-args`, `test-badge-front`, `test-center-exit`, `test-only-flag`, `test-pending`, `test-supabase-pin` passed; `fnox exec -- zsh scripts/sim-driver/test-sandbox-push.zsh` passed.
- Simulator proof (iPhone 18 Pro Max, iOS 27.2, booted by this session after checking no simulator was booted and no `sim-driver`/`xcodebuild` process ran; shut down afterwards): `sim provision`, `sim build`, `sim signin`, a Casey→Jessie note "Hold me for the menu" seeded with `created_at` now by a scratch script outside the repo, `sim press Love Notes`, `sim hold Hold me for the menu` printed `held "Hold me for the menu"` / `system menu: none` (exit 0); `sim dump` listed `{"label":"Edit","type":"button"}` (the page's `role="menuitem"` reaches XCUITest as a button, so the page-items subtraction in `hold` removes nothing here and none was needed); the screenshot `hold-shell.png`, opened, shows the app's Edit panel above the note with no selection handles, highlight or callout. Revert run: with `select-none [-webkit-touch-callout:none]` taken out and the shell rebuilt, `sim hold Hold me without the fix` printed `system menu: Copy, Look Up, Translate` and the screenshot showed blue selection handles around the menu's "Edit" word with the system's Copy / Look Up / Translate bar; restored afterwards (the shell left installed on that simulator is the reverted build; run `sim build` before using it).
- Revert checks (each change reverted alone, then restored): widening removed → motion "opens, and closes on Cancel (full)" and layout light red; narrowing removed → all six cancel/save/too-late tests (full and reduce) red; Reduce Motion branch removed → the three reduce tests red; focus/caret removed → REQ-25 e2e and the unit focus test red; `scrollIntoView` call removed → keyboard "a note mid-thread" red; `ResizeObserver` trigger removed → keyboard "a note mid-thread" red; select-none classes removed → unit "is kept off a bubble…" red (and the simulator revert above); `hold` argument check removed, or the whole `hold` case removed → `test-hold-args.zsh` red. Not red under either list-move revert: keyboard "the newest note" (Virtuoso keeps a list at its end pinned as the view shrinks) and REQ-27 (every picked note is wholly visible, so `scrollIntoView` moves nothing by design); both stay as behaviour checks.
- Screenshots opened and compared with the epic's Notes layout (inside the bubble, round X left, round check right, composer below): `edit-field-half-open-light.png`, `edit-field-half-open-dark.png` (bubble mid-way between the held width and the row, words wrapping tighter and clipped at the bubble's bottom for those frames), `edit-field-open-light.png`, `edit-field-open-dark.png` (field spanning the row, both 44 px buttons, composer below), under each layout test's output folder in `test-results/`.
- Review fixes (2026-12-05): `NoteEditField` passes no width when its bubble is gone (a save answered after its row unmounted), so no `shrinkFrom` is set (`onClose`/`onCloseEdit` width optional); `useEditWindowOpen` caps its timer at 2,147,483,647 ms, so a stored time over ~24.8 days ahead no longer re-arms in a loop; `sim hold` joins the words with no separator before the empty check, so `sim hold '' ''` exits 2; `pauseClock` aims 250 ms ahead and reads the clock again on "Cannot fast-forward to the past" (one run hit that race at 16 ms ahead). New tests: unit "an accepted save gives the field's width" and "a save answered after the field left the screen gives no width" (red with `?? 0` restored); unit "for a stored time 30 days ahead, waits the longest a timer keeps" (red with the cap removed); `test-hold-args.zsh` "hold with two empty words" (the old check lets `'' ''` through, shown in zsh); e2e REQ-27 "opened on a note straddling the bottom of the view, the field comes wholly into view" (premise: one of my notes, not the newest, has its bubble's middle in view and its bottom below the view; red with the `scrollIntoView` call removed, and red with both open-time asks removed, the immediate `reveal()` and the observer's first report; green with only the immediate `reveal()` removed, because the observer's first report, one frame later, asks again — both are the open-time reveal). That case does not check the notes around it, since the reveal moves the list by design. Re-run after the fixes: the two unit files (49 tests), `love-notes-edit-motion.spec.ts` with `love-notes-edit-layout.spec.ts` (13 passed), `test-hold-args.zsh`, typecheck and lint of the edited files.
- Observation, not changed: in the reverted shell run iOS selected the text of the app's own menu panel (it appears under the finger during the hold). With the fix no selection showed anywhere; the panel itself has no `select-none`.

## Plan Change Log

- 2026-12-05: the widening and narrowing are played with Motion's `animate` on a plain number written to the element each frame (`playBubbleResize`), not a `motion.div` with `initial`/`animate`. Reasons: Motion runs an opacity animation given to an element on WAAPI (`supportsBrowserAnimation`, `motion-dom` 14.14.0), which Playwright's page clock cannot step, so REQ-22's frames could not be sampled deterministically; and the closing bubble's `max-w-[78%]` would cut the start of the narrowing from the field's 100% width, so its max-width is lifted while it runs and the end width is read from its classes first. Same behaviour, the same `data-animating` signal and `onWidened` call.
- 2026-12-05: the closing bubble is a `NoteBubble` child that reads `shrinkFrom` once at mount and stays a plain `div`, so clearing the start in `LoveNotes` never swaps the element mid-animation (which would remount the picture); other bubbles carry no inline style.
- 2026-12-05: the field's height is read with the bubble's width set aside (full width) before the widening starts, because at the held bubble's narrow width the textarea's `scrollHeight` was several lines tall and would have stayed so; overflow is hidden while the bubble animates.
- 2026-12-05: `sim hold` also refuses only-whitespace words (exit 2), since they would reach the runner as an empty label.

## Review Triage Log

### 2026-12-05 — Review pass
- verdicts: 5 findings — high 0, medium 1, low 4, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` `NoteEditField.close()` sent width 0 when a save or too-late refusal is answered after the row unmounted, so the bubble later grew from 0 instead of narrowing — confirmed: `bubbleRef.current` is null after unmount and `closeEdit` stored `{ width: 0 }`; fixed: no width is sent without a bubble, so no `shrinkFrom` is set (`onClose`/`onCloseEdit` width optional).
  - `[low]` `[patch]` `useEditWindowOpen` looped renders for a stored time over ~24.8 days ahead of the device clock (a `setTimeout` delay past 2^31-1 ms fires at once, `setNow` re-arms) — confirmed from the effect's dependencies; a one-line clamp is a direct correction; fixed: delay capped at 2,147,483,647 ms, unit test red without the cap.
  - `[medium]` `[patch]` The REQ-27 test passed with the open-time `scrollIntoView` removed (every picked note already wholly in view), against AGENTS.md's revert rule — confirmed by the build's own revert notes; fixed: new case on a note straddling the bottom of the view, red with the reveal removed. The finding's second half, the newest-note keyboard case, is refuted: that case covers the pre-existing `followOutput`, which pins a list at its end, and it goes red with that reverted; kept as is.
  - `[low]` `[patch]` `sim hold '' ''` passed the empty-words check (per-word substitution then a space join) and started a runner step — confirmed in zsh; fixed: words joined with no separator before the check; `hold '' ''` case added to `test-hold-args.zsh`.
  - `[low]` `[patch]` No unit test checked the width `onClose` gets on the accepted-save and too-late paths, which the plan's task named — confirmed (only Cancel was checked); fixed: unit tests for an accepted save (the field's width) and a save answered after unmount (no width), red with the `?? 0` fallback restored.
- own checks: no `eslint-disable` added. Rewritten test: `love-notes-partner-edit.spec.ts`'s INV-4 test keeps every check (vibrations, love-notes and bell read marks counted from before the goto, bell lines settled twice, partner items, sender pokes), now through `countPartnerAlerts`/`partnerAlertsSettled`. Timing patch `pauseClock` (aims 250 ms ahead, reads the clock again on "Cannot fast-forward to the past") is test-only and widens no exposure the plan names.

## Design Notes

- Width, not layout transforms: Motion's `layout`/`layoutId` animate with `scale`, which squashes the text, buttons and corners mid-animation; a `width` animation reflows them like Apple's bubble. The open start is the held bubble's box, already captured for the menu (`editMenu.rect.width`); the close start is the field's width measured as it closes; the close end is whatever width the bubble takes for the words it now shows (new words after a save), so it is measured, never computed.
- Example (open):
  ```tsx
  <motion.div
    initial={reduce ? { opacity: 0 } : fromWidth ? { width: fromWidth } : false}
    animate={reduce ? { opacity: 1 } : { width: '100%' }}
    transition={{ duration: 0.25, ease: 'easeOut' }}
    onAnimationStart={onWidened} …>
  ```
- Keeping the field in view uses Virtuoso's own `scrollIntoView`, which moves the list only when the item is not wholly visible, so a note already in view does not move (REQ-27's "around notes keep their place"). The `ResizeObserver` measures nothing: it only tells when to ask Virtuoso again, which is how the keyboard (a padding change on `<main>`) reaches the list. With the keyboard up the list may have moved to reveal the field; when it closes, notes come back down only where the list was at its end, as in Messages — REQ-27's "keep their place" is checked without a keyboard, as the ticket's row is.
- Selection suppression scoped to the 15 minutes (a timer flips it off), so old notes keep the system selection they have today. The same CSS covers iOS Safari and the Home Screen web app (DW-726); the shell's proof is the simulator, the same WebKit; Safari itself is not run (AGENTS.md: the simulator's Safari differs from the Duo).
- `sim hold` reads the system menu at app level because `dump` walks only the web view's snapshot; selection handles are not accessibility elements, so the screenshot is the proof for them.

## Verification

**Commands:**
- `npm run typecheck && npm run lint && npm run test:unit` -- expected: all pass.
- `npx playwright test tests/e2e/notes/love-notes-edit-motion.spec.ts tests/e2e/notes/love-notes-edit-keyboard.spec.ts tests/e2e/notes/love-notes-edit-layout.spec.ts tests/e2e/notes/love-notes-edit.spec.ts tests/e2e/notes/love-notes-edit-refusals.spec.ts tests/e2e/notes/love-notes-edit-first-frame.spec.ts tests/e2e/notes/love-notes-partner-edit.spec.ts tests/e2e/notes/love-notes-row-heights.spec.ts tests/e2e/notes/love-notes-place-keeping.spec.ts tests/e2e/notes/love-notes.spec.ts` -- expected: pass.
- `zsh scripts/sim-driver/test-hold-args.zsh && zsh scripts/sim-driver/test-badge-front.zsh && zsh scripts/sim-driver/test-center-exit.zsh && zsh scripts/sim-driver/test-only-flag.zsh && zsh scripts/sim-driver/test-pending.zsh && zsh scripts/sim-driver/test-supabase-pin.zsh` -- expected: pass (`test-sandbox-push.zsh` under `fnox exec --`).

**Manual checks (if no CLI):**
- Simulator proof task: `sim hold` output shows `system menu: none`, `sim dump` lists the Edit menu item, and the opened screenshot shows the app's menu with no selection handles or callout.
- Screenshots at 390x844, light and dark, of the field half open and fully open, opened and compared with the epic's Notes (inside the bubble, X left, check right, composer below).

## Auto Run Result

Status: built

**Summary:** Choosing Edit now widens the note's bubble into the field over 0.25 s, from the held bubble's width to the row's width. Closing the field (Cancel, an accepted save, the server's too-late refusal) narrows it back to the width of the words it then shows. Under Reduce Motion the bubble fades in at its final width instead. The field takes focus with the caret after the last character, and the browser does not scroll the thread to reach it. Virtuoso's own `scrollIntoView` keeps the edited note in view when the field opens and whenever the list's height changes while it is open, so the field and its buttons stay above the on-screen keyboard. While a note's 15 minutes run, a bubble that offers Edit turns off iOS text selection and the long-press callout, so a press and hold opens only the app's menu; older notes select as before. The simulator driver gains `sim hold TEXT…`, which presses and holds a web-view element and reports any system menu. The shell proof on the simulator showed `system menu: none` with the fix, and `Copy, Look Up, Translate` plus selection handles without it.

**Files changed:**
- `src/components/love-notes/editWindow.ts` (new): the 15-minute rule (`EDIT_WINDOW_MS`, `editWindowOpen`, `useEditWindowOpen`, which caps its timer).
- `src/components/love-notes/bubbleMotion.ts` (new): `playBubbleResize`, the width change or Reduce Motion fade, with the `data-animating` signal.
- `src/components/love-notes/NoteEditField.tsx`: widening on mount, focus and caret, height read at full width, `onClose(width?)`.
- `src/components/love-notes/LoveNoteMessage.tsx`: `NoteBubble`/`ShrinkingBubble` narrowing; selection and callout off while Edit is offered.
- `src/components/love-notes/LoveNotes.tsx`: `editFrom`, `shrinkFrom` and `widened` state; uses `editWindowOpen`.
- `src/components/love-notes/MessageList.tsx`: `scrollIntoView` on open and on wrapper resize while editing.
- `src/components/love-notes/usePressAndHold.ts`: header comment.
- `scripts/sim-driver/sim`, `RunnerUITests/Drive.swift`, `README.md`, `test-hold-args.zsh` (new): the `hold` step, its help, its manual and a no-simulator check.
- Tests: `editWindow.test.ts` (new) and `LoveNoteMessage.edit.test.tsx` (unit); `love-notes-edit-motion.spec.ts` and `love-notes-edit-keyboard.spec.ts` (new); `love-notes-edit-layout.spec.ts` (span check, half-open and open screenshots); `love-notes-partner-edit.spec.ts` (INV-4 reads moved to a helper); helpers `love-notes-edit.ts` and `love-notes-partner.ts`.

**Review findings:** 5 from the quick lens. Patched: 1 medium (the REQ-27 test could not fail; a case on a note straddling the view's bottom now does) and 4 low (width 0 after unmount, timer overflow loop, `sim hold '' ''`, unit tests for the save-path width). The newest-note keyboard half of the medium finding was refuted, with the reason in the Review Triage Log. Deferred: none. Rejected: none.

**Follow-up review recommended:** false. This first pass patched no high and one medium (patched by verdict: high 0, medium 1, low 4).

**Verification (after patches):** `npm run typecheck` passed; `npm run lint` passed; `npm run test:unit` 366 files, 6,924 tests passed. Playwright, the Verification list plus `love-notes-partner-edit-place.spec.ts`: 50 passed (that spec's REQ-19 straddling case counts as its expected `test.fail`). `test-hold-args`, `test-badge-front`, `test-center-exit`, `test-only-flag`, `test-pending` and `test-supabase-pin` passed; the builder also ran `test-sandbox-push.zsh` under `fnox exec --`. Simulator proof on an iPhone 18 Pro Max: `sim hold` printed `system menu: none` and `sim dump` listed Edit. The screenshot (`hold-shell.png`, opened) shows the app's menu with no selection handles or callout. Screenshots at 390x844 in light and dark, field half open and fully open, were opened and compared with the epic's Notes. Each new test was checked red with its code reverted (Implementation Notes).

**Residual risks:** The shell installed on the iPhone 18 Pro Max simulator is the build with the fix reverted; run `sim build` before using it. DW-726 is closed by the same CSS, proven in the shell (the same WebKit); iOS Safari itself was not run, because AGENTS.md says the simulator's Safari differs from the Duo.
