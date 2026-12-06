---
title: 'The Love Notes thread runs on TanStack Virtual and keeps a stopped reader still'
type: refactor
ticket: '1'
created: '2026-12-05'
status: done
baseline_revision: '0cab9494665ecd7487e97c1e60762e93d1e85cfe'
route: full
route_source: auto
risk: high
review: thorough
review_source: pinned
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - src/components/love-notes/MessageList.tsx
  - _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-tanstack-virtual/prototype-messagelist-tanstack.patch
  - tests/e2e/notes/love-notes-partner-edit-place.spec.ts
  - _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-tanstack-virtual/tickets/story-the-love-notes-thread-runs-on-tanstack-virtual-and-keeps-a-s.md
  - _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-tanstack-virtual/epic-love-notes-thread-on-tanstack-virtual.md
warnings: [oversized]
deferred:
  - summary: >-
      With an edit field open, a one-line love note that arrives is not followed even when it would fit with the whole field in view; the New message button shows instead.
    evidence: |-
      E19-REQ-05 asks the thread to follow a note arriving at the end; E19-REQ-22 keeps an open edit field wholly in view. TanStack Virtual's followOnAppend follows any appended note from the end and has no option that follows only while the field stays wholly in view; judging that is a measurement of the list's own (epic 19 INV-1). So MessageList passes followOnAppend false while editingNoteId is set, and a note arriving meanwhile shows the button: the fallback story 19.1 names. tests/e2e/notes/love-notes-edit-arrival.spec.ts "one line" cases assert it, keyboard down and up. Not tried (review, intent lens): follow, then scrollToIndex(field, { align: 'auto' }) in a layout effect after the library's, then isAtEnd() to decide the button; would settle whether the library can do both, and whether a frame with the field out of view is painted between the two writes.
    location: >-
      src/components/love-notes/MessageList.tsx (followOnAppend); tests/e2e/notes/love-notes-edit-arrival.spec.ts
    severity: low
  - summary: >-
      The New message button guard pins the button's width to 150.5 px measured on the owner's Mac, which may differ on CI's Linux Chromium if the Inter web font renders differently.
    evidence: |-
      tests/e2e/notes/love-notes-new-message-button.spec.ts compares height 36, width 150.5 and gap 32 within 1 px. Height and gap are fixed by CSS (line height, padding, bottom-8); the width follows the "New message" text. src/index.css:1 loads Inter from Google Fonts on every platform, so the width should match where the font loads before the button is measured (seconds after page load). Unverified: settled by the spec's first CI run (e2e shard and PR burn-in). If it fails there, compare width with the label's own width plus padding, gap and icon instead.
    location: >-
      tests/e2e/notes/love-notes-new-message-button.spec.ts (BUTTON)
    severity: medium (unverified)
  - summary: >-
      Every Love Notes thread render re-measures each drawn row, because each row's ref is a new function per render.
    evidence: |-
      MessageList.tsx passes ref={(row) => virtualizer.measureElement(row)} so a sent note's row is measured again when its id changes on confirmation. React then calls the old ref with null (dropDisconnected walks elementsCache, queues a microtask) and the new one with the node; when the list is not scrolling, virtual-core's measureElement reads each drawn row's size synchronously (a layout read per render). Renders while idle: onChange reports, at-end changes, button toggles, notes changes. Never seen slow; a ref cached per size key would keep the confirmation re-measure without paying on every render.
    location: >-
      src/components/love-notes/MessageList.tsx (row ref)
    severity: low
  - summary: >-
      The insert-and-broadcast of a partner's love note is now written twice in tests/e2e, with no shared helper.
    evidence: |-
      tests/e2e/notes/love-notes-new-message-button.spec.ts defines partnerNoteArrives (insert into love_notes, httpSend('new_message') on love-notes:<userId>); tests/e2e/notes/love-notes-first-frame.spec.ts does the same inline (around its httpSend line). AGENTS.md wants shared test code in tests/support/helpers (love-notes-partner.ts is the natural home); not among DW-702's nine kinds, so story 19.3 does not cover it.
    location: >-
      tests/e2e/notes/love-notes-new-message-button.spec.ts; tests/e2e/notes/love-notes-first-frame.spec.ts
    severity: low
  - summary: >-
      LoveNoteMessage's drawOnly prop has no caller in the app since the thread stand-in was deleted, and its branches stay as dead code.
    evidence: |-
      ThreadStandIn.tsx (deleted in story 19.1) was the only caller passing drawOnly. src/components/love-notes/LoveNoteMessage.tsx still reads it at about ten places (edit, picture loading, signed URLs, shrinkFrom), kept alive only by LoveNoteMessage.test.tsx and LoveNoteMessage.edit.test.tsx cases. Removing it touches the picture-loading path, so it was not done inside the library move.
    location: >-
      src/components/love-notes/LoveNoteMessage.tsx (drawOnly)
    severity: low
  - summary: >-
      With an edit field open on an older note and the thread at its end, a newest note that grows (a picture loading, a partner's edit) scrolls the list and can push the field out of view.
    evidence: |-
      Pre-existing: on react-virtuoso, totalListHeightChanged called autoscrollToBottom whenever no restored place was held, editing or not. On TanStack Virtual, anchorTo 'end' keeps an at-end list at the end when a row there grows (virtual-core resizeItem, wasAtEnd), moving everything above, the field included, up by the growth; MessageList reveals the field again only on its opening and on the list's height changing. Not bound by E19-REQ-17 (the list's height) or E19-REQ-22 (a note arriving). Found by review (edge-case lens), read from the code, not run.
    location: >-
      src/components/love-notes/MessageList.tsx (anchorTo end; revealEditedNote)
    severity: low
  - summary: >-
      Love Notes' first frame at the newest note relies on a 128 px row estimate and 3 extra rows drawn, so rows much taller than the estimate might leave the newest note out of the first frame.
    evidence: |-
      Residual risk named by the build: estimateSize is HEADER_HEIGHT + 8 (DW-577) and overscan 3 (the first-frame specs failed with 1). Rows drawn before measurement are placed by the estimate; several tall rows (large pictures, reply boxes) at the end could push the newest row out of the range drawn in the first commit. Every current first-frame and saved-pictures spec passes. Unverified: settled by a first-frame test whose newest notes are all tall picture rows. Related open entry DW-784 (rechecked by the epic retrospective).
    location: >-
      src/components/love-notes/MessageList.tsx (ESTIMATED_ROW_HEIGHT, OVERSCAN)
    severity: low
  - summary: >-
      The thread's unit-test ResizeObserver stand-in never sends the first report a browser sends on observe, so "does not scroll to the end again after mount" holds only in the test DOM.
    evidence: |-
      A real ResizeObserver reports each element once when observation starts. MessageList observes its wrapper in a layout effect (listResizes.observe), so onListResize runs once on every opening with isAtEnd true and calls scrollToEnd() a second time; at the end that moves nothing, and a restored opening is not at the end, so users see no difference. threadListKit.ts's stubResizeObserver fires only through resizeThread(), which is why MessageList.openAtEnd.test.tsx "does not scroll to the end again after mount" can assert one scrollToEnd call. Fix: have the stand-in report on observe (as browsers do) and say in that test that the observer's first report is the second call; it changes a kit every MessageList test shares, so it was not done in the review. Found by review (blind lens), read from the code.
    location: >-
      src/components/love-notes/__tests__/threadListKit.ts (stubResizeObserver); src/components/love-notes/__tests__/MessageList.openAtEnd.test.tsx
    severity: low
  - summary: >-
      love-notes-edit-arrival.spec.ts checks the open edit field once, 12 frames after a note arrives, so a frame with the field pushed out of view and pulled back would pass.
    evidence: |-
      The spec reads the field's box before the arrival only as a premise and checks it is wholly in view once after the arrival (love-notes-edit-arrival.spec.ts, after its 12-frame wait). Today's list never follows while a field is open, so no such frame occurs and the spec's red run (follow left on) is real. A follow-then-reveal build (the untried route in the one-line limitation entry) could paint the field out of view for a frame and stay green. Settled by recording every frame from the arrival with tests/support/helpers/first-frames.ts and checking the field in each, or comparing its top with the premise's. Found by review (blind lens).
    location: >-
      tests/e2e/notes/love-notes-edit-arrival.spec.ts
    severity: low
  - summary: >-
      AGENTS.md does not say that playwright.config.ts now has a webkit project, which runs love-notes-partner-edit-place.spec.ts in any local run that names no project.
    evidence: |-
      Story 19.1 added the webkit project (testMatch love-notes-partner-edit-place.spec.ts); CI names its projects and never runs it. npm run test:p1, test:e2e and the "npx playwright test <files>" command AGENTS.md's Running and verifying section tells agents to use run that spec in WebKit too, which needs the WebKit browser installed, and that section's "Only tests/e2e (the chromium project) is safe side by side" does not mention it. The fix edits AGENTS.md, an agent-context file, so it is deferred. Found by review (blind lens).
    location: >-
      AGENTS.md (Running and verifying); playwright.config.ts (webkit project)
    severity: low
closes_deferred: [DW-727]
---

<intent-contract>

## Intent

**Traces:** E19-REQ-01, E19-REQ-02, E19-REQ-03, E19-REQ-04, E19-REQ-05, E19-REQ-06, E19-REQ-07, E19-REQ-08, E19-REQ-09, E19-REQ-10, E19-REQ-11, E19-REQ-12, E19-REQ-13, E19-REQ-14, E19-REQ-15, E19-REQ-16, E19-REQ-17, E19-REQ-18, E19-REQ-19, E19-REQ-22, E19-REQ-30; INV-1, INV-2, INV-3, INV-4

**Problem:** On react-virtuoso 4.18.24 a note half off the top of a stopped partner's view that grows with an edit pushes what they read down by the whole growth (147 px, DW-727); no Virtuoso prop fixes it. A note arriving while an edit field is open can also push the field out of view.

**Approach:** Rewrite `MessageList` on `@tanstack/react-virtual` 3.14.32 (core 3.19.17) with the documented `shouldAdjustScrollPositionOnItemSizeChange` callback, making the half-off-the-top case green first, then port every behaviour of today's list onto the library's options, callback and methods, move every test that named Virtuoso, and uninstall react-virtuoso.

## Boundaries & Constraints

**Always:** INV-1 (library only: no scroll position, offset, row height or distance from the end computed, stored or written by our code; only the library's options, its size-change callback `item.start < (instance.scrollOffset ?? 0)` as the docs show, and its methods called from the app's own events; the library's `isAtEnd()` replaces any end check of ours). INV-2 (the "mounted" case passes as a normal test from the first green run to the end). INV-3 (each moved test keeps every check). INV-4 (a test that checked only react-virtuoso is deleted, named with its reason in Implementation Notes). How the thread looks stays the same, the 120 px box above the oldest note and the 40 px from the newest bubble to the text field included. PR #615's work stays: `NoteEditDraftProvider` keeps typed words (DW-724); `onRequestEdit`'s third argument, the bubble element, reaches `LoveNotes.requestEdit` and is declared in the list's prop type (DW-725).

**Never:** patch or fork TanStack Virtual; a scroll listener that computes `scrollHeight - clientHeight - scrollTop` (the prototype's) or any other measurement of ours; react-router; touching the Photos grid or the mood Timeline; the iPhone touch/glide proof (story 19.2); de-duplicating shared test code beyond what the move needs (story 19.3); fixing DW-712, DW-716, DW-753, DW-773 or DW-784 (out, stay open); changing the button's or thread's look; CI workflow changes (the `webkit` project stays out of CI).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E19-REQ-01 | Half off the top grows | Partner stopped, edited note straddles the view's top, sender's edit adds ~147 px | First note wholly in view moves ≤ 2 px | No error expected |
| E19-REQ-02 | Wholly above grows | Edited note above the view, row not drawn | Same, ≤ 2 px | No error expected |
| E19-REQ-03/04 | Opening | Love Notes opened by URL, folded/unfolded, keyboard up/down | Newest bubble 40 px above the field; rows 12 px apart, no overlap | No error expected |
| E19-REQ-05/06/07/08 | Arrival | Reader at end / above end | At end: follows (also a picture loading). Above: still, "New message" shows; tap → newest note, button hides | No error expected |
| E19-REQ-09/10 | Older pages | Reader near the top; offline with nothing saved; all loaded | One ask per page, reader's note still; no ask offline unless `olderSaved`; beginning line in the 120 px box | Failed read: no repeat ask until the reader scrolls away |
| E19-REQ-11/12/13 | Back from a reply box | Same width / other width; older page lands before a scroll | Reply where it was / its box wholly in view; reply stays where Back showed it | Tapped note gone: the kept offset |
| E19-REQ-14/16 | First frame, no replayed entrance | Saved notes and pictures, open by dock, Back, reload | Notes at the newest note on the first frame; no spinner, fade, dim or entrance | No error expected |
| E19-REQ-15 | New note | Note arrives while open | Its bubble entrance plays | No error expected |
| E19-REQ-17 | Field open, list height changes | Keyboard rises | Whole field stays in view | No error expected |
| E19-REQ-22/30 | Note arrives, field open | Partner sends a note taller than the gap above the field; thread at end | Whole field in view (2 px), typed words kept; "New message" shows | No error expected |
| E19-REQ-05 + 22 | One-line note, field open | Note would fit with the field in view | Field in view; the note shows, or, since the library cannot judge "fits" without our own measurement, the button shows — recorded here and in `deferred` | No error expected |
| INV-1 | Diff read | MessageList and helpers | No offset, height or end distance of ours | Review finding |

</intent-contract>

## Code Map

- `src/components/love-notes/MessageList.tsx` (780 lines) -- the list. Keep: `MessageListProps` (fix `onRequestEdit` to `(note, rect, anchor?: HTMLElement) => boolean` in both prop types, lines 101 and 242), `compareNotes`/`rowKeyOf`/`composedKey` (entrance keys, arrivals), `THREAD_END_INSET` (exported), `HEADER_HEIGHT` 120, `LOAD_THRESHOLD`, older-page ask logic (`askForOlderNotes`, `olderAskedFrom`, `askWhenLoaded`, back-online ask), empty and loading states, the `new-message-indicator` button markup (unchanged classes), `KeepThreadPlaceContext.Provider`, `data-testid="virtualized-list"` wrapper, `data-row-key`, `flow-root` rows. Drop: `FIRST_ITEM_INDEX`/`firstItemIndex` (the library's `anchorTo: 'end'` keeps the reader's row on a prepend, keyed by `getItemKey`), the `scrollTop: 1` quirk, `THREAD_COMPONENTS`, `ThreadList` placing report.
- `_bmad-output/.../prototype-messagelist-tanstack.patch` -- starting point only. Its `onScroll` end check is forbidden (INV-1); its `scrollToIndex(last, {align:'end'})` is why it left 19.5 px: core's `getOffsetForIndex` for the last index with `align:'end'` subtracts `paddingEnd`. Use `scrollToEnd()` (targets the max scroll, `paddingEnd` included).
- `node_modules/@tanstack/virtual-core/src/index.ts` (after install) -- the reference for 3.19.17: `setOptions` (followOnAppend decided from the new options against `isAtEnd(prevThreshold)`; end-anchored prepend anchor), `resizeItem` (default rule skips a re-measured row that spans the top: the bug; callback overrides; `wasAtEnd` keeps an end-anchored list at the end when a row grows, e.g. a picture), `isAtEnd`, `scrollToEnd`, `scrollToIndex` (`align:'auto'` moves only when the item is not wholly in view), `takeSnapshot`, `initialMeasurementsCache` (positional by index), `initialOffset`, `indexAttribute`, `onChange`.
- `src/components/love-notes/ThreadStandIn.tsx` + `__tests__/ThreadStandIn.test.tsx` -- exists only because Virtuoso hides its list while placing it. Delete both if the first-frame specs pass without it (list each test under INV-4); else port its `StandInPlace` off `StateSnapshot`.
- `src/stores/slices/notesSlice.ts:179,233-237,257,1719,1748,1753` -- `NoteThreadPlace { snapshot: StateSnapshot; noteId; width }`; becomes the library's data: `{ offset: number (virtualizer.scrollOffset), measurements: VirtualItem[] (takeSnapshot()), noteId, width }` or the tapped note's index; never saved on the device. `keepNoteThreadPlace` bumps `notesPlaceGen` (keep).
- `src/components/love-notes/LoveNotes.tsx:58-63,76,145-152,407-426` -- reads the place once, passes `restoreFrom`; `requestEdit(note, rect, anchor?)`. Expected unchanged except types.
- `src/components/love-notes/LoveNoteMessage.tsx:87,268`, `NoteEditField.tsx:19`, `NoteEditMenu.tsx:11` -- Virtuoso named in comments only; update the words.
- `src/components/love-notes/__tests__/virtuosoKit.tsx` -- mocks `react-virtuoso` (`virtuosoMock`, `virtuoso` spies, `reportRange`, `reportAtBottom`, `followOutputAt`, `firstItemIndex`, `KEPT_PLACE`, `SNAPSHOT`, `stubThreadWidth`, `ThreadViewport`). Replace with a kit for the new list (rename it) used by `MessageList.entrance|offlineLoadMore|olderPages|openAtEnd|restore|standIn.test.tsx`, `NoteRemoval.test.tsx:564-573`, `FailedNoteRemoval.test.tsx:133-144`.
- Store/other tests building a place: `tests/unit/stores/notesSlice.heldImages.test.ts:106`, `notesSlice.olderPageReplies.test.ts:52`, `notesSlice.threadPlace.test.ts:11-22`, `signOutClearsAccountState.test.ts:253-257` (change only these lines; file is 1,180 lines, exempt per DW-603), `src/components/love-notes/__tests__/LoveNotes.restore.test.tsx:30-50`.
- `tests/support/helpers/love-notes-thread.ts:19-21,165-166,262,269`, `love-notes.ts:265`, `first-frames.ts:200-207,233,248,275` -- find the scroller by `virtuoso-scroller`, rows by `[data-item-index]`, a note "drawn" by `visibility`, stand-in by `[data-thread-stand-in]`.
- `data-item-index` in specs: `love-notes-back-after-resize.spec.ts:130,266`, `love-notes-edit-motion.spec.ts:489,506`, `love-notes-partner-edit-place.spec.ts:74`, `love-notes-thread-top.spec.ts:63`, `love-notes-edit-keyboard.spec.ts:134`. Virtuoso gave absolute indexes (`firstItemIndex + i`); check each read still holds with 0-based indexes that shift on a prepend.
- `tests/e2e/notes/love-notes-partner-edit-place.spec.ts:19-25,114-116` -- the `test.fail` on "mounted" and its comment.
- `playwright.config.ts:176-208` -- projects `chromium` (`./tests/e2e`, Desktop Chrome), `api`, `integration`; commented `webkit` at 206. WebKit is in the local browser cache.
- `package.json:53` -- `react-virtuoso ^4.18.24`.
- `.github/workflows/test.yml` `changes` -- `^src/` gates lint, unit, backend (`integration`, `api`), e2e (chromium shards); `package.json`/`playwright.config.ts`/`tests/support/**` (INFRA) also gate db; changed `tests/e2e` specs get burn-in ×3 on the PR.

## Tasks & Acceptance

**Execution:**
- [x] Baseline -- set `baseline_revision` (`git rev-parse HEAD`); before any code change capture, into a scratch folder, Playwright screenshots at 390x844 light and dark of: the thread at the newest note; scrolled up with "New message"; after Back from a reply; "New message" while an edit field is open (keyboard down and up); and the button's height, width and gap to the composer at 390x844 -- the "matches main" comparisons and the measuring test need main's numbers.
- [x] `package.json`, `package-lock.json` -- `npm install @tanstack/react-virtual@3.14.32` (repo's save style) -- the library.
- [x] `src/components/love-notes/MessageList.tsx` (tracer) -- render rows with `useVirtualizer` (`getItemKey: rowKeyOf`, `paddingStart: HEADER_HEIGHT`, `paddingEnd: THREAD_END_INSET`, `anchorTo: 'end'`, an overscan under which both partner-edit cases keep their premises) and the size-change callback; scroller sets `overflowAnchor: 'none'`; open with `scrollToEnd()`. `tests/e2e/notes/love-notes-partner-edit-place.spec.ts` -- remove the `test.fail` and its gap comment. `playwright.config.ts` -- add `{ name: 'webkit', testDir: './tests/e2e', testMatch: /love-notes-partner-edit-place\.spec\.ts$/, use: { ...devices['Desktop Safari'] } }`. Record the first green "mounted" run, then 3/3 chromium and 3/3 webkit, before any other port -- owner decision: proven first.
- [x] New `tests/e2e/notes/love-notes-edit-arrival.spec.ts` -- E19-REQ-22, E19-REQ-30 and the one-line E19-REQ-05+22 case (390x844, keyboard down and up as `love-notes-edit-keyboard.spec.ts` sets it, two sessions, premise asserted, waits name their page); run on the new list straight after the tracer and record it; record a red run with `followOnAppend` left on while a field is open.
- [x] `src/components/love-notes/MessageList.tsx` (port) -- at-end state, "New message" and older-page asks from the library (`onChange` with `isAtEnd()` and the range's first index); `followOnAppend` on only while at the end, not holding a restored place, and no field open; arrival while a field is open shows the button; button tap `scrollToEnd()`; field reveal `scrollToIndex(index, { align: 'auto' })` on open and on the wrapper's resize; keep-place from `takeSnapshot()` + `scrollOffset`, restore at the same width via `initialMeasurementsCache` + `initialOffset`, at another width `scrollToIndex(tapped, { align: 'start' })` from the mount; beginning line in the 120 px padding box; entrance keys as today; `indexAttribute: 'data-item-index'` or rows carrying both attributes; scroller test id `thread-scroller` (or kept, all helpers changed in the same commit).
- [x] `src/stores/slices/notesSlice.ts`, `ThreadStandIn.tsx` (delete or port), `LoveNoteMessage.tsx`, `NoteEditField.tsx`, `NoteEditMenu.tsx`, `LoveNotes.tsx` -- new `NoteThreadPlace` shape; no Virtuoso type or wording left.
- [x] Unit tests in the Code Map -- new kit; every behaviour check kept against the new list; Virtuoso-only tests deleted and listed; store tests' place literals updated (only those lines); `NoteEditField.remount.test.tsx` and `NoteEditMenu.test.tsx` DW-725 block untouched and green.
- [x] `tests/support/helpers/love-notes-thread.ts`, `love-notes.ts`, `first-frames.ts`, the seven `data-item-index` specs -- point at the new list; keep every check (a stand-in or `visibility` read that no longer applies is replaced by an equivalent "drawn in the first frame" check, reason in the commit).
- [x] New `tests/e2e/notes/love-notes-new-message-button.spec.ts` -- guard measuring the button at 390x844 (height, width, gap to the composer within 1 px of main's numbers; inside the screen; clear of dock and safe areas), scrolled up and with a field open; passes on baseline too; record one scratch run with the button moved that goes red.
- [x] `package.json`, `package-lock.json` -- `npm uninstall react-virtuoso`; `grep -rn "react-virtuoso\|Virtuoso" src tests package.json` clean (comments included).
- [x] Screenshots -- retake the baseline set on the finished code, open every one, compare with main's, name them below; record whether the button covers the field's Save or Cancel (if it does, file a `deferred` entry with the screenshot, no layout change).

**Acceptance Criteria:**
- E19-REQ-18, E19-REQ-19: WHEN `package.json`, `package-lock.json`, `src/` and `tests/` are searched, the search shall find `@tanstack/react-virtual` as a dependency and no `react-virtuoso` entry or import.
- INV-1: WHEN the diff of `MessageList.tsx` is read, it shall compute, store or write no scroll position, offset, row height or end distance outside the library's options, callback and methods.
- INV-2: WHEN the story ends, the "mounted" case shall pass as a normal test, and the plan shall hold its first green run and 3/3 chromium and 3/3 webkit runs.
- INV-4: WHEN a test is deleted, Implementation Notes shall name it with its reason.
- DW-725: WHEN `MessageListProps` is read, `onRequestEdit` shall declare the bubble as its third argument.

## Implementation Notes

Built 2026-12-05/06 on `0cab9494`. Runs below are from this worktree, Playwright run 0, local stack.

**Baseline (before any code change).** Screenshots at 390x844, light and dark, in the scratch folder (`/private/tmp/claude-501/s/855051516875/scratchpad/shots/baseline-*.png`): `newest`, `scrolled-new-message`, `after-back`, `edit-new-message-{light,dark}-kb-{down,up}`. The "New message" button on `main`, all five states: height 36 px, width 150.5 px, 32 px from its bottom to the composer's top, left 119.75 px, above the dock (dock top 768).

**INV-2 / E19-REQ-01 runs.**
- First green "mounted" run: 2026-12-05 ~23:00, on the tracer (`useVirtualizer`, the documented callback, `anchorTo: 'end'`, `scrollToEnd()` on open, `overscan: 1`, everything else stubbed), `--project=chromium`: "mounted" passed (7.7 s), "not mounted" passed (8.1 s).
- Straight after, 23:01:56, `--project=chromium --project=webkit --repeat-each=3`: 12 of 12 (mounted 3/3 and not mounted 3/3 in each), before any other port.
- End of the story, 2026-12-06 00:19:01, on the finished code: 12 of 12 again (chromium 3/3 + 3/3, webkit 3/3 + 3/3). With the callback removed (scratch), "mounted" fails in both browsers by 147 px and "not mounted" still passes.

**E19-REQ-22 / E19-REQ-30.** `love-notes-edit-arrival.spec.ts` (4 cases) could not pass on the bare tracer: it had no button and no keyboard reveal (red run on it: the button never showed, keyboard up never kept the field above the keyboard). It passed 4/4 on the port's first build, 2026-12-05 ~23:09, the run straight after the arrival, button and reveal were ported. Red run, scratch build with `followOnAppend: !holdPlace` (follows while a field is open): both "taller than the gap" cases fail, the field's top at -159 px (keyboard down) and -383 px (keyboard up) against the view; the one-line cases pass (the field stays in view either way). The one-line case takes the sanctioned fallback: the button shows. Ledger entry for the coordinator to file: "With an edit field open, a one-line note that arrives is not followed even when it would fit with the whole field in view" (the spec's button check points at it).

**Button guard.** `love-notes-new-message-button.spec.ts` (scrolled up; field open keyboard down; field open keyboard up): passes on the new list; passes on baseline code (`0cab9494`'s `MessageList.tsx`, `ThreadStandIn.tsx` and `notesSlice.ts` put back for one run, then restored); red with the button moved (`bottom-8` to `bottom-10`, scratch): gap 40 px against 32, all three cases.

**Review fixes (2026-12-06).**
- A note put ahead of the last one (a refresh, or a partner's note ahead of my unsent note) while the reader is at the end and follow is allowed: the library's `followOnAppend` follows only a new last note, so the render that sees such an arrival bumps `arrivalsToFollow` and a layout effect calls `scrollToEnd()`. Unit test "follows a note put ahead of my unsent last note while at the end" (`MessageList.openAtEnd.test.tsx`) fails with the call removed (`Tests 1 failed | 9 passed`), passes with it.
- `getItemKey` pinned to the note's id: "keys each row's size by the note's id, the same for the saved copy and the server's row" (same file) renders notes without `idempotency_key`, then the same notes with one, and checks `getItemKey(i)` is the id both times; with `getItemKey` switched to `rowKeyOf` it fails (`Tests 1 failed | 9 passed`).
- The edited note's reveal frame: one frame id (`revealFrame`), cancelled before a new one is queued and in the field effect's cleanup (field change, unmount).
- The opening effect lists `openAtIndex` and `openAtKeptPlace` as dependencies; its lint suppression is gone.
- E19-REQ-06: new case "[P1] E19-REQ-06: scrolled up, a note arrives and the reader's note stays" in `love-notes-new-message-button.spec.ts` (opened by a load, no field, scrolled up; the first note wholly in view within 2 px of where it was after the button shows and 12 frames). Scratch red run with `followOnAppend` forced `true`: it stayed green (`1 passed (5.6s)`), since the library follows only a list that is itself at the end, so that break cannot move a scrolled-up reader. Scratch red run with the list following every arrival (`setArrivalsToFollow` also in the button branch): `✘ ... E19-REQ-06 ... (17.7s)`, `TimeoutError: locator.boundingBox: Timeout 15000ms exceeded.` (the reader's row left the page). Green run on the real code: `✓ ... E19-REQ-06 ... (2.4s)`, `1 passed (4.9s)`.
- Header comment reworded (no measured row height or scroll position; the estimate is the library's `estimateSize` option), a double blank line dropped, three long lines of the button spec wrapped, and the one-line button check in `love-notes-edit-arrival.spec.ts` names the ledger entry's title as the allowed fallback.
- The ledger (`deferred-work.md`) and this plan's `deferred` frontmatter are back as they were; the coordinator files them.

**Screenshots on the finished code** (`/private/tmp/claude-501/s/855051516875/scratchpad/shots/final-*.png`, opened side by side with the baseline as `pair-*.png`, all ten opened): `final-newest-{light,dark}`, `final-scrolled-new-message-{light,dark}`, `final-after-back-{light,dark}`, `final-edit-new-message-{light,dark}-kb-{down,up}`. Each matches its baseline screen: bubbles, captions, 12 px gaps, the newest bubble's place above the composer, the header and partner row, and the button's size and place (measured again on the finished code: 36 x 150.5 px, 32 px above the composer, in all six measured states). The scrolled positions differ by where the scripted wheel stopped. Button over an open field: it sits over the field's text between Cancel and Save (keyboard up) or over the bubble below the field (keyboard down); it covers neither Cancel nor Save, so no ledger entry for it.

**INV-4, tests deleted (they checked only react-virtuoso's stand-in or a react-virtuoso quirk):**
- `src/components/love-notes/__tests__/ThreadStandIn.test.tsx`, the whole file, with `ThreadStandIn.tsx` itself (the stand-in existed only because react-virtuoso hid its list while placing it; the first-frame specs pass without it): "draws none inside the iOS shell (%s)", "keeps its bar on the website (%s)", "draws the tapped row first in its bottom block, the rows before it above", "puts the header above the rows when the block above starts at the first note", "leads the bottom block with the header at the first note, as Virtuoso opens there at the top".
- `src/components/love-notes/__tests__/MessageList.standIn.test.tsx`, the whole file, same reason: "is drawn while the list is hidden and removed once it shows (restored: %s)", "draws the stand-in's rows draw-only and Virtuoso's rows not (restored: %s)", "leaves an empty thread loading to its own spinner, with no list or stand-in", "stays over a shown list until Virtuoso has put rows in it", "leaves a note that arrives while the list is hidden out of the stand-in: it shows in the list, playing its entrance (restored: %s)", "draws the first notes of a thread that was empty at once, in the stand-in and in the list under it (from %s)", "still draws a thread that is new as a whole, so the stand-in is never empty", "is not drawn over a list Virtuoso shows", "at another width than the tap's, draws at the tapped note, where Virtuoso opens", "at the tap's width, draws from the snapshot Virtuoso restores". The entrance behaviours they also touched (an arrival plays its entrance, a thread's first notes do not) stay covered by `MessageList.entrance.test.tsx` and `love-notes-first-frame.spec.ts`.
- `MessageList.restore.test.tsx` "keeps a place Virtuoso gives as position 0 one pixel off, with its measured sizes": the 1 px workaround was for react-virtuoso reading a restored position of 0 as no place (DW-626); the new list stores the library's offset as given ("keeps the offset at the very top, 0, as the library gives it" and "keeps an offset of 0 while the library has none yet" replace it and the negative-position test).

**INV-3, checks moved or narrowed.**
- `virtuosoKit.tsx` became `threadListKit.ts`: a fake `useVirtualizer` that records each render's options, hands out `scrollToEnd`/`scrollToIndex`/`takeSnapshot` spies and a settable `isAtEnd`, `range` and `scrollOffset`, and drives `onChange`; `NoteRemoval.test.tsx` and `FailedNoteRemoval.test.tsx` render the real library with stubbed element sizes (`stubThreadSize`). Every MessageList unit test was checked red against a deliberate break of the behaviour it covers (27 scratch breaks: follow and button, older-page asks, restore at either width, keep-place, entrance, height changes, `anchorTo`, `paddingEnd`, keys), then the file was restored byte for byte.
- `firstItemIndex` checks became checks on `count`, `getItemKey(i)` and `anchorTo: 'end'` (the library keeps the reader's row by key on a prepend); "keeps every note on the row it had" checks the same row element survives an older page with `data-item-index` going 2 to 52. Narrowed: in "does not count my note being confirmed by the server as new" the "first note keeps its index" line has no equivalent (no first index exists, and a confirmed send and an older page look alike from outside the list); its "no New message button" check stays.
- `totalListHeightChanged`/`autoscrollToBottom` checks: a row growing at the end is now the library's own (`anchorTo: 'end'`), checked as that option with no scroll of ours; a change of the list's height is the wrapper's resize, checked as `scrollToEnd` called, or not while a restored place is held.
- `love-notes-first-frame.spec.ts`, the three DW-625 tests: their stand-in premises ("the note arrived while the stand-in was drawn", "the stand-in drew the notes/the note while the list was being placed") no longer apply. Replaced by the list's own: the frame hold now checks the list was in the page when the note arrived (`listUp`) and that notes were drawn after it; the newest note is drawn in the first frame that shows a note; the sent note is drawn in the first frame that shows the thread's list. Every THEN check is kept. `tests/support/helpers/first-frames.ts` no longer reads stand-in shadow roots (`standIn` field, `__e2eClosedShadow`, `underStandIn` removed); `drawn` still reads `visibility`.
- `love-notes-partner-edit-place.spec.ts`: the sender's set-up now wheels until the note is wholly in view instead of `scrollIntoViewIfNeeded` after "drawn" (with 3 rows drawn beyond the view, "drawn" is no longer in view, and in WebKit the library's wheel hold could undo the programmatic scroll: one WebKit run of "not mounted" failed there, ratio 0, before the change), and the partner's wheel lets 12 frames pass before the test's own `scrollBy`, for the same hold. Its checks are unchanged.
- The scroller's test id is `thread-scroller` (was `virtuoso-scroller`), changed in `love-notes-thread.ts` and `love-notes.ts`; rows keep `data-item-index` (the library's `indexAttribute`), now 0-based and renumbered by an older page; every spec read of it only finds rows by text or DOM order.

**Other.** `LoveNoteMessage`'s `drawOnly` prop now has no caller in the app (the stand-in was its one user); kept with its own tests, comment updated. Lint's one `react-hooks/incompatible-library` warning on `useVirtualizer` is disabled on that line with its reason (no React Compiler in the build). `npx playwright test --project=integration --project=api`: integration 8/8; api 80 passed, 15 failed and 17 did not run, every failure an Edge Function or push sender answering 503 because the local stack's `edge_runtime` service is stopped (`supabase status`), none touching the thread. Full `--project=chromium`: 606/606 (10.2 min). `tests/e2e/notes/ --project=chromium`: 187/187 (last run 00:15, on the final code). `supabase test db`: 1513 tests pass. `npm ci && npx knip`: no findings. Unit: 370 files, 6986 tests.

**Orchestrator verification (2026-12-06, final code).** `npm run typecheck`: clean. `npm run lint`: clean. `npm run test:unit`: "Test Files  370 passed (370)", "Tests  6986 passed (6986)". `love-notes-partner-edit-place.spec.ts --project=chromium --project=webkit --repeat-each=3`: "12 passed (37.4s)". `npx playwright test --project=chromium`: "606 passed (8.6m)" (includes every `tests/e2e/notes` spec). `--project=api --project=integration`: "15 failed, 17 did not run, 88 passed (3.2m)"; the same `--project=api` at `0cab9494` (a detached scratch worktree, removed after): "15 failed, 17 did not run, 80 passed (3.3m)": the local stack has no `edge_runtime` container, so Edge Function and push tests answer 503 on both; not caused by this change. `supabase test db`: "Files=49, Tests=1513 ... Result: PASS". `npx knip`: no findings. `grep -rn "react-virtuoso\|Virtuoso" src tests package.json package-lock.json`: no match.

## Plan Change Log

- 2026-12-05 `estimateSize` is `HEADER_HEIGHT + 8` (128 px), not the prototype's 72: DW-577 (`love-notes-place-keeping.spec.ts`) moved a stopped reader 103 px with 72. An older page landing while the reader is at the very top fills the header's 120 px above the reader's note; with rows estimated shorter than that, a whole new row sits in view above the reader, grows on its first measurement and the documented callback (rows starting above the view) does not cover it. Estimated taller than the header, the page's last row always starts above the view, so the callback keeps the reader still. A constant for the library's required option, no measurement.
- 2026-12-05 `overscan: 3`, not 1: with 1, the first frame of an opening at the newest note missed the newest row (rows measured taller than their estimate pushed it out of the range drawn before the next render), failing the first-frame specs; 3 keeps it drawn, and both partner-edit cases keep their premises.
- 2026-12-05 `getItemKey` is the note's id (`sizeKeyOf`), not `rowKeyOf`: the saved `love-notes` copy keeps no `idempotency_key`, so `rowKeyOf` re-keyed every note when the opening's refresh replaced the saved notes, the library lost every size and its anchor, and a reload sometimes jumped 385 px. React keys stay `rowKeyOf` (a sent note keeps its row, and its entrance, through confirmation); the row ref is a new function each render so the library measures the row again when its id changes on confirmation.
- 2026-12-05 At the end is also read on each scroll event: a listener on the scroller, added after the library's own in the same commit, calls `isAtEnd()`. `onChange` reports only a change of range or scrolling state, so the last few pixels to the end, or a correction there, went unreported until the next one and the keyboard rising next did not keep the end.
- 2026-12-05 The list's height change is caught by a `ResizeObserver` on the wrapper made in the first render, so it is told before the library's own observer and reads at-end from before the resize. At the end it calls `scrollToEnd()` (the library keeps the end for a row that grows there, not for a view that shrinks: row-heights' keyboard case needs it); with a field open it reveals the field on the next frame, except when the field is the newest note's and the end was kept (a reveal read before the end's scroll lands stopped 20 px short of the end).
- 2026-12-05 The E19-REQ-22 run "straight after the tracer" ran on the port's first build: the tracer had no button and no keyboard reveal, which the spec needs (see Implementation Notes).
- 2026-12-05 `ThreadStandIn` deleted (first-frame specs pass without it); the first-frame spec's three stand-in premises replaced (Implementation Notes, INV-3).

## Review Triage Log

### 2026-12-06 — Review pass
- verdicts: 29 findings — high 0, medium 3, low 14, false 10, maybe-false 2
- findings:
  - `[maybe-false]` `[defer]` Blind: the button guard pins 150.5 px width measured on one Mac; CI's Linux font may differ — Inter loads from Google Fonts (src/index.css:1) everywhere, so likely equal; settled by the spec's first CI run; deferred (medium, unverified).
  - `[low]` `[patch]` Blind: the keyboard-resize reveal frame is never cancelled and holds a stale editingNoteId — fixed: one frame id, cancelled before queuing and in the edit effect's cleanup.
  - `[low]` `[defer]` Blind: each row's ref is a new function per render, so every idle render re-measures every drawn row — real (virtual-core measureElement syncs when not scrolling), never seen slow, fix is a per-key ref cache; deferred.
  - `[low]` `[patch]` Blind: the opening effect's exhaustive-deps suppression can be replaced by listing openAtIndex and openAtKeptPlace — fixed; suppression removed (the other added suppression, react-hooks/incompatible-library on useVirtualizer, has no direct fix and stays).
  - `[low]` `[patch]` Blind: the three rewritten DW-625 first-frame tests' premises can no longer fail — the stand-in state they named no longer exists; their THEN checks are kept and the reason is listed in Implementation Notes; fixed by giving the reason in the commit message (rewritten-assertion rule).
  - `[false]` `[reject]` Blind: no unit test covers the edit-field behaviour (follow off, button, reveal, keepEnd, scroll re-read) — covered at the outer surface: love-notes-edit-arrival.spec.ts (red with follow on), love-notes-edit-keyboard.spec.ts and row-heights' keyboard case, all run green.
  - `[low]` `[defer]` Blind: partnerNoteArrives is a second copy of the insert-and-broadcast written inline in love-notes-first-frame.spec.ts — real, no shared helper existed; moving it rewrites a frame-hold test; deferred.
  - `[low]` `[defer]` Blind: drawOnly is dead with no ledger entry — real; removal touches the picture-loading path; deferred.
  - `[false]` `[reject]` Blind: the backend check was not met (15 failed, 17 not run) — identical at baseline 0cab9494 (15 failed, 17 did not run, 80 passed): the stack has no edge_runtime container; the three api specs importing changed helpers pass on the change (8 passed).
  - `[low]` `[patch]` Blind: the one-line edit-arrival cases assert the known fallback without pointing at it — fixed: comment names the ledger entry by title.
  - `[false]` `[reject]` Blind: the webkit project runs in local runs with no --project — the story's Notes decide exactly this ("which is intended").
  - `[low]` `[reject]` Blind: screenshots only in a scratch folder — the fix is a plan edit; all 30 copied to the run folder (`.bmad-loop/runs/20261205-224648-0ee9/screenshots/19.1/`, gitignored, never deleted), named in Auto Run Result.
  - `[false]` `[reject]` Blind: the button spec's edit cases do not assert their start state — a wrong start fails loudly (no button without a field; the measured state with a field open is the button wherever the wheel stopped).
  - `[low]` `[patch]` Blind: header says "holds no row heights" beside ESTIMATED_ROW_HEIGHT; double blank line; lines past 100 columns — fixed: header reworded, blank line dropped, the three named lines wrapped.
  - `[medium]` `[patch]` Edge: a note put ahead of an unsent last note while at the end is neither followed nor shown by the button (followOnAppend needs a new last key; the end anchor keeps the top row) — fixed: that arrival calls the library's scrollToEnd() from a layout effect; kit test "follows a note put ahead of my unsent last note while at the end" red with the call removed (1 failed, 9 passed).
  - `[low]` `[patch]` Edge: stacked uncancelled reveal frames run after the field closes or unmount — same fix as the Blind reveal-frame row.
  - `[low]` `[defer]` Edge: a growing newest row at the end pushes an open field on an older note out of view — pre-existing (Virtuoso's autoscrollToBottom did the same), not bound by E19-REQ-17/22; deferred.
  - `[false]` `[reject]` Edge: the callback drops the library's backward-scroll guard — the intent prescribes the callback exactly as the docs show (`item.start < scrollOffset`, epic Boundaries).
  - `[false]` `[reject]` Edge: webkit project runs locally — duplicate of the Blind row; intended by the story's Notes.
  - `[low]` `[defer]` Edge: drawOnly dead code — same as the Blind drawOnly row; deferred.
  - `[medium]` `[patch]` Verification gap: no test shows a scrolled-up reader on a normally opened list stays still when a note arrives (E19-REQ-06) — fixed: new case in love-notes-new-message-button.spec.ts (first note in view within 2 px after the button shows and 12 frames); green (1 passed); red when the list follows every arrival (TimeoutError, the reader's row left the page); a forced followOnAppend true stays green because the library follows only a list at its end.
  - `[medium]` `[patch]` Verification gap: getItemKey = note id is pinned by no reliable test — fixed: kit test "keys each row's size by the note's id, the same for the saved copy and the server's row", red with rowKeyOf (1 failed, 9 passed).
  - `[maybe-false]` `[reject]` Intent: "the library cannot do both" for the one-line case is not demonstrated (follow, then scrollToIndex(field,'auto'), then isAtEnd) — if true the harm is low (the button shows instead of following); what would settle it is recorded in the deferred entry for that limitation.
  - `[false]` `[reject]` Intent: the scroll listener, the tuned estimate and `scrollOffset ?? 0` sit at INV-1's edge — the listener only calls isAtEnd() on the app's scroll event, the estimate is the library's required option, and the offset is the library's own, which the story Notes sanction.
  - `[false]` `[reject]` Intent: E19-REQ-22/30 checked only in Chromium — the story's Verification asks Chromium for them; WebKit only for E19-REQ-01.
  - `[false]` `[reject]` Intent: the guard's safe-area checks prove nothing on desktop Chromium — it is the check the story asks of Playwright; on-device insets are story 19.2's.
  - `[false]` `[reject]` Intent: unit tests exercise a faked library — INV-3 allows re-expressed checks; the real behaviour is covered by the browser specs (607 green).
  - `[low]` `[reject]` Intent: the E19-REQ-22 run came on the port's first build, not straight after the tracer — a process deviation with no code defect, recorded with its reason in the Plan Change Log.
  - `[low]` `[patch]` Intent: two INV-3 narrowings (dropped "first note keeps its index", replaced first-frame premises) — listed in Implementation Notes; fixed by giving both reasons in the commit message (same group as the Blind DW-625 row).
- Patches were applied by the step-03 implementation subagent, re-engaged; this session reverted the subagent's hand edits to `deferred-work.md` (DW-727 marked done, a new entry appended): under bmad-loop the loop closes DW-727 from `closes_deferred` and files the `deferred` list.

### 2026-12-06 — Review pass (follow-up)
- verdicts: 23 findings — high 0, medium 0, low 11, false 8, maybe-false 4
- findings:
  - `[false]` `[reject]` Blind: the callback `item.start < scrollOffset` drops the library's default guards (wholly-above only for a re-measured row, none while scrolling backward) and its pending-resize fast path — carried: the intent prescribes the callback exactly as the docs show (`item.start < scrollOffset`, epic Boundaries).
  - `[false]` `[reject]` Blind: no unit test covers the edit-field behaviour (follow off, button, reveal, its skip) — carried: covered at the outer surface by love-notes-edit-arrival.spec.ts (red with follow on), love-notes-edit-keyboard.spec.ts and row-heights' keyboard case.
  - `[low]` `[patch]` Blind: the unit kit never reads the size-change callback and no unit test fires a scroll event, so deleting the callback or the scroll listener leaves the unit suite green — fixed: "moves the list for a note above the view that changes height, the top straddled too" (red with the callback removed: 1 failed, 13 passed) and "reads the end again on each scroll event, so a note arriving next is followed" (red with the listener removed: 1 failed, 13 passed), both in MessageList.openAtEnd.test.tsx.
  - `[low]` `[defer]` Blind: the stand-in ResizeObserver sends no first report on observe, so "does not scroll to the end again after mount" holds only in the test DOM — real (a browser's first report calls scrollToEnd once more at the end, moving nothing); rare for developers, and the fix changes the kit every MessageList test shares; deferred.
  - `[low]` `[defer]` Blind: love-notes-edit-arrival.spec.ts checks the field once, so a transient out-of-view frame would pass — no such frame with today's code (follow is off while a field is open); matters for the untried follow-then-reveal route; fix is a per-frame recorder; deferred.
  - `[low]` `[patch]` Blind: the first DW-625 first-frame test's `listUp` premise is always true — carried: reason given in the build commit's message (rewritten-assertion rule); not patched again.
  - `[maybe-false]` `[defer]` Blind: the button guard pins 150.5 px width measured on one Mac — carried: deferred (medium, unverified), settled by the spec's first CI run.
  - `[low]` `[defer]` Blind: partnerNoteArrives duplicates love-notes-first-frame.spec.ts's insert-and-broadcast — carried: deferred.
  - `[maybe-false]` `[defer]` Blind: nothing tests the newest note in the first frame when the last rows are tall (the stand-in's guarantee) — if true medium (first-frame rule); settled by a first-frame case whose newest notes are all tall picture or reply rows; already in this plan's `deferred` list (the 128 px estimate and 3 extra rows entry), not added twice.
  - `[low]` `[defer]` Blind: AGENTS.md does not mention the new webkit Playwright project — real (an agent's `npx playwright test <file>` on that spec runs WebKit too); the fix edits AGENTS.md, an agent-context file; deferred.
  - `[low]` `[patch]` Edge: a notes change that drops a note and adds a new last note, the count unchanged, is neither followed (the library's followOnAppend needs a larger count or a front trim, virtual-core setOptions) nor shown by the button — fixed: the arrival branch now follows itself (`scrollToEnd()` via `arrivalsToFollow`) every arrival the library does not, i.e. unless the count grew and the last note changed; "follows a note that arrives in the same change as a note leaving, at the end" red with the old condition (1 failed, 13 passed); "leaves following a new last note to the library" red when every arrival is followed by the list (1 failed, 13 passed).
  - `[false]` `[reject]` Edge: the webkit project runs in local runs with no --project — carried: intended by the story's Notes.
  - `[false]` `[reject]` Edge: getItemKey is the note's id, not rowKeyOf as the Tasks say, so a confirmed send loses its measured size — the deviation is logged with its reason (Plan Change Log, 2026-12-05); the row ref is a new function per render, so the row whose id changed on confirmation is measured again in the same commit (`measureElement`), and the size-key test pins it.
  - `[low]` `[patch]` Edge: the DW-625 `listUp` premise holds for the view's whole life — carried: same as the Blind DW-625 row (reason in the commit message).
  - `[false]` `[reject]` Intent: REQ-05..08 unit tests check a faked library — carried: INV-3 allows re-expressed checks; the browser specs cover the real list.
  - `[maybe-false]` `[reject]` Intent: the one-line fallback covers every arrival while a field is open and the method route was not tried — carried: if true, low; what would settle it is in the deferred one-line limitation entry.
  - `[low]` `[defer]` Intent: under a broad reading of E19-REQ-17, a newest note growing at the end pushes an open field out — carried: deferred (pre-existing).
  - `[false]` `[reject]` Intent: the tuned estimate, the wrapper's ResizeObserver calling scrollToEnd and `arrivalsToFollow` carry place-keeping weight (INV-1 by the spirit) — the story allows "its methods, called from the app's own events": a resize and an arrival render are the app's events and the calls are the library's methods; the estimate is the library's required option; nothing measures a position.
  - `[low]` `[patch]` Intent: the DW-625 premise now only checks the scroller exists — carried: same as the Blind DW-625 row.
  - `[low]` `[patch]` Intent: INV-4, a Virtuoso-only restore test was replaced without being named — real: "keeps a place above the first note, a negative position, as Virtuoso gives it" is named in Implementation Notes only as "the negative-position test"; fixed by a `## Corrections` line naming it with its reason (drawOnly's dead code in the same finding is carried, deferred).
  - `[false]` `[reject]` Intent: the partner-edit spec's set-up changed (wheel into view, 12-frame wait) — its checks are unchanged and the build commit's message gives the reason (WebKit's wheel hold could undo a programmatic scroll).
  - `[false]` `[reject]` Intent: in the button guard the reader scrolls up before the field opens, so the field is not what shows the button — the guard measures the button's size and place in the field-open state, as the story's "E19-REQ-30, look" row asks; love-notes-edit-arrival.spec.ts, which starts at the end, checks the trigger.
  - `[maybe-false]` `[defer]` Intent: the 150.5 px width guard may not hold on CI — carried: same as the Blind width row.
- Patches applied by this session: the step-03 implementation subagent from the first pass could not be re-engaged (no id in this session), so this session made the arrival-condition change in `MessageList.tsx` (and its two comments) and added the four `MessageList.openAtEnd.test.tsx` tests and the Corrections line.

## Auto Run Result

Status: built

**Summary.** Love Notes' message list runs on TanStack Virtual (`@tanstack/react-virtual` 3.14.32) with the library's documented size-change callback, so a stopped partner's note stays put when a note half off the top grows with an edit (DW-727). Every behaviour of the old list is ported onto the library's options and methods; react-virtuoso is uninstalled; the stand-in that covered Virtuoso's hidden placing is deleted. A note arriving while an edit field is open no longer moves the field; the New message button shows. This follow-up review pass made the list follow, from the end, every arrival the library's `followOnAppend` does not (now also one that comes in the same change as a note leaving, the count unchanged) and added unit checks for the size-change callback and the scroll-event re-read.

**Files changed.**
- `src/components/love-notes/MessageList.tsx` — rewritten on `useVirtualizer` (callback, `anchorTo: 'end'`, `followOnAppend`, `isAtEnd`, `scrollToEnd`, `scrollToIndex`, `takeSnapshot`); follow-up pass: the arrival branch's follow condition and two comments.
- `src/components/love-notes/ThreadStandIn.tsx` — deleted.
- `src/stores/slices/notesSlice.ts` — `NoteThreadPlace` is `{ offset, measurements, noteId, width }`.
- `LoveNoteMessage.tsx`, `NoteEditField.tsx`, `NoteEditMenu.tsx` — Virtuoso wording only.
- `package.json`, `package-lock.json` — TanStack Virtual in, react-virtuoso out.
- `playwright.config.ts` — `webkit` project running only the partner-edit spec.
- `src/components/love-notes/__tests__/threadListKit.ts` (new, replaces `virtuosoKit.tsx`) and the MessageList, removal and restore unit tests; store tests' place literals; follow-up pass: four new tests in `MessageList.openAtEnd.test.tsx`.
- `tests/support/helpers/{first-frames,love-notes-thread,love-notes}.ts` and 12 Love Notes specs — scroller id `thread-scroller`, 0-based `data-item-index`, stand-in premises replaced.
- New `tests/e2e/notes/love-notes-edit-arrival.spec.ts` (E19-REQ-22/30, one-line case) and `love-notes-new-message-button.spec.ts` (button guard, E19-REQ-06 case).

**Review.**
- First pass: 29 findings; 9 patched (3 medium, 6 low), 7 deferred, 13 rejected (reasons in its Review Triage Log entry).
- Follow-up pass: 23 findings (high 0, medium 0, low 11, false 8, maybe-false 4); 13 carried from the first pass's rows.
  - Patched (all low, applied by this session): the arrival a notes change brings alongside a note leaving is followed at the end; unit tests pin the size-change callback and the scroll-event re-read; a `## Corrections` line names the deleted negative-position restore test.
  - Deferred, new: the kit's ResizeObserver sends no first report; the edit-arrival spec checks one moment, not every frame; AGENTS.md does not mention the webkit project. The tall-rows first-frame finding was already in `deferred` (the 128 px estimate entry).
  - Rejected: the callback dropping the library's default guards (the intent prescribes it as the docs show); no unit test of the edit field (covered by browser specs); the webkit project running locally (intended by the story's Notes); getItemKey being the note's id (logged deviation, the row is re-measured in the same commit); the faked library in unit tests (INV-3 allows it); the untried follow-then-reveal route (if true, low; recorded in the one-line entry); the ResizeObserver, `arrivalsToFollow` and estimate as INV-1 by the spirit (library methods from the app's own events, a required option); the partner-edit set-up change (checks unchanged, reason in the commit); the button guard's trigger (it measures the field-open state; the edit-arrival spec checks the trigger).

**Follow-up review recommended: false.** A follow-up pass recommends another only when it patched a `high`; this pass patched 4 low entries (0 high, 0 medium).

**Verification (final code, after the follow-up patches).**
- `npm run typecheck`: clean. `npm run lint`: exit 0. `npm run test:unit`: "Test Files  370 passed (370)", "Tests  6992 passed (6992)".
- Proofs for the new tests (each break made alone, then the file restored byte for byte): old follow condition: "Tests  1 failed | 13 passed (14)"; the list following every arrival: "Tests  1 failed | 13 passed (14)"; no scroll listener: "Tests  1 failed | 13 passed (14)"; no size-change callback: "Tests  1 failed | 13 passed (14)"; restored: "Tests  14 passed (14)".
- `npx playwright test tests/e2e/notes/love-notes-partner-edit-place.spec.ts --project=chromium --project=webkit --repeat-each=3`: "12 passed (39.7s)".
- `npx playwright test --project=chromium` (includes every `tests/e2e/notes` spec): "607 passed (12.2m)".
- `npx playwright test --project=integration --project=api`: "15 failed, 17 did not run, 88 passed (3.2m)", the same 15 Edge Function and push tests as the first pass and as at the baseline (no `edge_runtime` on the local stack).
- `supabase test db`: "Files=49, Tests=1513 ... Result: PASS". `npx knip`: no findings. `grep -rn "react-virtuoso\|Virtuoso" src tests package.json package-lock.json`: no match.
- Screenshots from the first pass stand (this pass changed no layout): 30 PNGs in `.bmad-loop/runs/20261205-224648-0ee9/screenshots/19.1/`.

**Residual risks.** The api project's Edge Function tests did not run locally (no `edge_runtime`); CI runs them. The button guard's width (150.5 px) is unverified on CI's Linux Chromium (deferred). The 128 px estimate and 3 extra rows are tuned to the current specs (deferred). DW-784 was not rechecked; the epic retrospective owns that.

## Design Notes

- Why `anchorTo: 'end'`: it is the library's chat mode — a prepend keeps the reader's row by key (older pages, E19-REQ-09/13 without `firstItemIndex`), and a re-measured row at the end keeps an at-end list at the end (picture loading, E19-REQ-05) — so `totalListHeightChanged`/`autoscrollToBottom` have no replacement to write.
- `followOnAppend` is read from the new options in the same `setOptions` call that sees the count change, so passing `followOnAppend: atEnd && !holdPlace && editingNoteId === null` takes effect on the arriving note itself. With a field open the library has no option that follows only while the field stays wholly in view, and judging it would be our own measurement (INV-1), so the one-line case takes the sanctioned fallback (button shows); add a `deferred` entry saying so.
- The at-end flag must come from `isAtEnd()` read in the virtualizer's `onChange` (fires on scroll and resize), never from DOM arithmetic.
- First frame: try without the stand-in. The library renders rows in the first commit and `scrollToEnd()` from a layout effect lands before paint; the first-frame specs decide. If kept, the stand-in draws from the new place shape.
- Kit for unit tests: either mock `@tanstack/react-virtual`'s `useVirtualizer` with a controllable fake (records options, `scrollToEnd`/`scrollToIndex` spies, settable `isAtEnd`, a trigger for `onChange` and the range) for the `MessageList.*` tests, and the real library with stubbed element sizes (or `initialRect`) where a test renders the real list; one kit file, under 1,000 lines, no `setTimeout` waits.
- Repetition: tests repeat place literals; keep repeating here — story 19.3 owns consolidation.

## Verification

**Commands:**
- `npm run typecheck && npm run lint && npm run test:unit` -- expected: all pass.
- `npx playwright test tests/e2e/notes/love-notes-partner-edit-place.spec.ts --project=chromium --project=webkit --repeat-each=3` -- expected: 6 of 6 per case run, recorded.
- `npx playwright test tests/e2e/notes/ --project=chromium` -- expected: all pass.
- `npx playwright test --project=chromium` -- expected: the whole `tests/e2e` passes (story Notes: Daily's reply and Past questions open Love Notes; CI's e2e stage runs it).
- `npx playwright test --project=integration --project=api` -- expected: pass (CI backend stage gated in by `^src/`).
- `supabase test db` -- expected: pass (CI db stage gated in by `package.json`/`playwright.config.ts`).
- `npm ci && npx knip` -- expected: no finding for added files (new spec files, the new kit).
- `grep -rn "react-virtuoso\|Virtuoso" src tests package.json package-lock.json` -- expected: no match.

**Manual checks (if no CLI):**
- Screenshots named in Implementation Notes, opened and compared with the baseline set; the button-over-field screenshots say whether Save or Cancel is covered.

## Corrections

- 2026-12-06: INV-4's deleted-test list names "the negative-position test" without its title. It is `MessageList.restore.test.tsx` "keeps a place above the first note, a negative position, as Virtuoso gives it", deleted for the same reason as the 1 px test beside it (a react-virtuoso snapshot position); "keeps an offset of 0 while the library has none yet" replaces it.
