---
title: "Back returns to the tapped reply after the screen's width changed"
type: bugfix
ticket: '6'
created: '2026-12-05'
status: done
baseline_revision: '03b3f1cacb0903557cfd205ae8e362159b62dbb9'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: [oversized]
deferred:
  - summary: >-
      Resizing the page while Love Notes shows its newest note can leave the newest note below the view.
    evidence: |-
      Seen once while building story 18.6 (4 Playwright workers): a thread of 30 long notes opened on the unfolded Duo (962x677) at its newest note, then `page.setViewportSize` to the folded size (476x693) with Love Notes still open; the screenshot showed notes n27 and n28 with the newest (n29) below the composer, and the newest note's row was no longer in the list for 15 s. The list was not restored (a fresh load), so story 18.6's Back opening plays no part. Cause not traced: `totalListHeightChanged` calls `autoscrollToBottom` only while the list is not holding a place, and a width change grows every row at once. The new spec no longer resizes with Love Notes open, so nothing tests this today. UNVERIFIED how often, or on a real Duo fold.
    location: >-
      src/components/love-notes/MessageList.tsx (Virtuoso `followOutput`, `totalListHeightChanged`)
closes_deferred: [DW-618]
---

<intent-contract>

## Intent

**Traces:** E18-REQ-35, E18-REQ-37

**Problem:** Back from a reply's question box restores Virtuoso's snapshot (row sizes and a scroll distance measured at the tap). When the thread's width changed in between (Duo folded, unfolded, turned, side column appearing), rows rewrap and the tapped reply can land off screen (DW-618; measured 298 px → 634 px in a 495 px view).

**Approach:** Keep, with the snapshot, the tapped note's id and the list's width at the tap. On Back, when the list's width is the same, restore the snapshot exactly as today; when it differs and the note is still in the thread, open the list with Virtuoso's own `initialTopMostItemIndex: { index, align: 'start' }` on that note, and draw the stand-in's first frames at that same place.

## Boundaries & Constraints

**Always:** Same width → today's snapshot restore, untouched (every Back spec test passes with each check kept). Love Notes shows its notes on the first frame after Back: no spinner, empty thread or fade. The list keeps and restores its place only through Virtuoso's settings and methods; reading the wrapper's width is the only new DOM read (no scroll position read or set, no row height kept). The dock still opens at the newest note.

**Never:** No `scrollTop`, `scrollTo`, `scrollBy` or kept row heights of our own; no post-mount `scrollToIndex` jump. No change to how the thread looks, to editing (stories 18.1-18.3), or to the older-page logic (`askWhenLoaded`, `firstItemIndex`, `holdPlace`). If no Virtuoso setting meets both requirements, HALT blocked with what was tried (epic 14 Decision 2026-11-30).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E18-REQ-35 | Unfolded → folded, today's reply low in view | Tap box (Daily), resize, Back | Box wholly in view | — |
| E18-REQ-35 | Same, earlier day's reply | Tap box (Past questions), resize, Back | Box wholly in view | — |
| E18-REQ-35 | Folded → unfolded, box ~100 px down, long note above partly in view | Tap, resize, Back | Box wholly in view | Must be watched red with the fix reverted; if it cannot fail every time, drop it and record why |
| E18-REQ-37 | >50 long notes, reply within 10 rows of the loaded top, low in view; unfolded → folded | Back, older page asked and lands, no scroll | Every frame from the first after Back: box wholly in view, distance within 2 px of the first frame's | — |
| — | Same width | Tap, Back | Today's exact place (snapshot) | — |
| — | Width changed, tapped note gone from `notes` at mount | Back | Snapshot restore (today's behaviour) | No error |

</intent-contract>

## Code Map

- `src/stores/slices/notesSlice.ts` -- `noteThreadPlace: StateSnapshot | null` (~L241), `keepNoteThreadPlace` (~L260, ~L1664), module header ~L160: change to a `NoteThreadPlace` `{ snapshot: StateSnapshot; noteId: string; width: number }` (export the type); `notesPlaceGen` bump unchanged. `authSlice.ts:206` and `navigationSlice.ts:264` set null: unchanged.
- `src/components/love-notes/threadPlace.ts` -- `KeepThreadPlaceContext` becomes `((noteId: string) => void) | null`.
- `src/components/love-notes/NoteReplyBox.tsx` -- `open()` calls `keepThreadPlace?.()` (~L96): pass the note's id; add a `noteId` prop, given by `LoveNoteMessage.tsx:606` (`message.id`).
- `src/components/love-notes/MessageList.tsx` -- `keepThreadPlace` L438-443 (`getState`; keep its scrollTop 0→1 fix) also stores `noteId` and `wrapperRef.current?.clientWidth ?? 0`; `restoreState` L351, `restoring` L352 (keep its meaning for both openings); Virtuoso props L706-708 (`restoreStateFrom` vs `initialTopMostItemIndex`); stand-in L672-683. `scrollIntoView`/`initialTopMostItemIndex` index is the 0-based data index, not offset by `firstItemIndex` (react-virtuoso 4.18.24 `dist/index.mjs` `Qn` L686, `Qe` L1226). `restoreStateFrom` is itself turned into `{ index: 0, align: 'start', offset: scrollTop }` plus sizes (`ir` L2137); `$e` L1232 treats `{ index: 0, align: 'start' }` as no place, so index 0 opens at the very top with no hidden placing phase.
- `src/components/love-notes/ThreadStandIn.tsx` -- `place: StateSnapshot | null`; snapshot branch L132-147, newest branch L148-160, `MAX_ROWS` 40. Add the by-note branch.
- `src/components/love-notes/LoveNotes.tsx` -- L54-59 take/drop the kept place, L405 passes `restoreFrom`: type only.
- Unit tests that build a place or `restoreFrom`: `src/components/love-notes/__tests__/MessageList.restore.test.tsx`, `MessageList.standIn.test.tsx`, `MessageList.entrance.test.tsx`, `NoteReplyBox.keepPlace.test.tsx`, `LoveNotes.restore.test.tsx`, `tests/unit/stores/notesSlice.threadPlace.test.ts`, `tests/unit/stores/signOutClearsAccountState.test.ts` (shape only; keep every check).
- E2E: `tests/e2e/notes/love-notes-back-to-reply.spec.ts` (719 lines; local helpers `seedDays` ~L115, `expectAtField`, `openThread`, `topOf`, `boxWhollyInView` ~L196, `boxSettledInView`, `scrollToBox`, `scrollToTopUntil`, `goBackToNotes`; #1405 test pattern for holding the refresh and letting the older page land); `tests/support/helpers/love-notes-thread.ts` (`DUO`, `openAt`, `seedThread`, `threadScroller`, `frames`, `notesInStore`; header lists its importers); `tests/support/helpers/first-frames.ts` (`installFirstFrames`, `startFrames`, `stopRecording`, `firstCountedFrame`; `FrameNote` sampled ~L255-272); `tests/support/helpers/love-notes.ts` (`tapBox`, `boxOn`, `noteBubble`); `tests/e2e/notes/love-notes-first-frame.spec.ts` (Back recorded from `page.goBack()`).

## Tasks & Acceptance

**Execution:**
- [x] `src/stores/slices/notesSlice.ts`, `threadPlace.ts`, `NoteReplyBox.tsx`, `LoveNoteMessage.tsx` -- the kept place carries `noteId` and `width`; the box passes its note's id -- the note and width Back needs.
- [x] `src/components/love-notes/MessageList.tsx` -- `keepThreadPlace(noteId)` stores `{ snapshot, noteId, width }`. With `restoreFrom`, decide the opening before Virtuoso mounts: first render draws the wrapper only; a `useLayoutEffect` reads `wrapperRef.current.clientWidth` and sets the opening (same width, or note not in `notes` → `{ snapshot }`; else `{ index }`); that re-render runs before paint. Virtuoso then gets `restoreStateFrom` or `initialTopMostItemIndex: { index, align: 'start' }`; the stand-in gets the same opening. No-restore mount unchanged. Update the header's feature line.
- [x] `src/components/love-notes/ThreadStandIn.tsx` -- by-note branch drawing rows where Virtuoso puts an `align: 'start'` index (Design Notes); header comment.
- [x] Unit tests -- update the files in the Code Map to the new shape; new cases: the box keeps its note's id and the list's width; same width → `restoreStateFrom` (snapshot) and no `initialTopMostItemIndex`; different width → `initialTopMostItemIndex` at the note's data index and no `restoreStateFrom`; note missing → snapshot; stand-in by-note branch draws the tapped row first in its bottom block (stub `clientWidth` on the wrapper).
- [x] `tests/support/helpers/love-notes-thread.ts` -- move the Back spec's shared steps the new spec needs (`seedDays`, `boxWhollyInView`, `boxSettledInView`, `scrollToBox`, `goBackToNotes`, `topOf`, `expectAtField`, and any other used by both) here; both specs import them; update its header.
- [x] `tests/support/helpers/first-frames.ts` -- add to `FrameNote` the reply box's `top`/`bottom` (null without a box) and to `Frame` the thread view's `top`/`bottom`; additive only.
- [x] `tests/e2e/notes/love-notes-back-after-resize.spec.ts` (new) -- the four matrix rows. Each case seeds long notes (~350 chars) around one reply and asserts the premise that a long note's row height differs between `DUO.unfolded` and `DUO.folded`; resizes with `page.setViewportSize` while on Daily or Past questions; checks the box wholly inside the scroller after Back (with `toPass`, then after 12 frames). REQ-37 records frames (`installFirstFrames` before `goto`, `startFrames` before `goBack`) until the older page's 200 and the store holds every note, then checks every counted frame. Screenshots of the thread before the tap and after Back at both sizes (`testInfo.outputPath`).
- [x] Revert check -- revert the fix once; record each new test going red (the folded→unfolded row per its Error Handling).
- [x] Screenshots -- open each with Read, compare with the thread as it looks today, list them under Implementation Notes.

**Acceptance Criteria:**
- E18-REQ-35: WHEN the thread's width changed between a tap on a reply's question box and Back, the box shall be wholly inside the thread's scroller once Back has opened Love Notes.
- E18-REQ-37: WHEN older notes land after that Back and before any scroll, every frame from the first after Back shall show the box wholly in view within 2 px of its distance in that first frame.
- WHEN the width did not change, every test in `love-notes-back-to-reply.spec.ts` and `love-notes-first-frame.spec.ts` shall pass with each check kept.
- Each new test shall fail with the fix reverted (recorded under Implementation Notes).

## Implementation Notes

- Code: `notesSlice.ts` exports `NoteThreadPlace` `{ snapshot, noteId, width }` (`keepNoteThreadPlace(place)`, header updated); `threadPlace.ts` context is `(noteId) => void`; `NoteReplyBox` takes `noteId` (given `message.id` by `LoveNoteMessage`) and passes it; `MessageList.tsx` keeps `{ snapshot (0 kept as 1, as before), noteId, width: wrapperRef.current?.clientWidth ?? 0 }`, and with `restoreFrom` renders the wrapper with no `Virtuoso` until a `useLayoutEffect` sets `opening` (same width or note missing from `notes` → `{ snapshot }`, else `{ noteId, index }`), which re-renders before paint; Virtuoso then gets `restoreStateFrom` or `initialTopMostItemIndex: { index, align: 'start' }` (data index from 0), and the stand-in gets `place={restoreState ? opening : null}`. `restoring`, `holdPlace`, `askWhenLoaded`, `hasShownEnd`, `firstItemIndex` untouched. `ThreadStandIn.tsx`: `StandInPlace = { snapshot } | { noteId }`, the by-note branch as Design Notes (block A wraps its rows in one `shrink-0` child so a shrunk block clips its top rather than squeezing the header; at index 0 the header leads block B, matching Virtuoso's top-of-list opening there). The diff of both files reads and sets no scroll position and keeps no row height (the only new DOM read is the wrapper's `clientWidth`).
- Tests (unit): `MessageList.restore.test.tsx` +6 (box keeps note id and width; same width → snapshot, no `initialTopMostItemIndex`; other width → `{ index: 29, align: 'start' }`, no `restoreStateFrom`; note gone → snapshot; opening fixed at mount; holds its place); `MessageList.standIn.test.tsx` +2 (stand-in place by note / by snapshot); `ThreadStandIn.test.tsx` +3 (tapped row first in the bottom block, header placement); `NoteReplyBox.keepPlace.test.tsx` checks `keep` called with the note id. `virtuosoKit.tsx` gains `KEPT_PLACE` (width 0, the test DOM's width) and `stubThreadWidth` (spies `HTMLElement.prototype.clientWidth` for the wrapper). Every other listed file moved to the new shape with each check kept (`noteThreadPlace).toBe(SNAPSHOT)` became `.snapshot).toBe(SNAPSHOT)`).
- Tests (e2e): `love-notes-back-after-resize.spec.ts` (4 tests, the four REQ rows); the Back steps moved to `love-notes-thread.ts` (`seedDays`, `expectAtField`, `topOf`, `boxWhollyInView`, `boxSettledInView`, `scrollToBox`, `goBackToNotes`), imported by both specs; `first-frames.ts` adds `FrameNote.boxTop/boxBottom` and `Frame.threadTop/threadBottom`.
- Revert check (MessageList's opening forced to `{ snapshot }`, i.e. today's restore, then restored): all four new e2e tests red. Unfolded→folded (Daily, Past questions) and REQ-37: the box is not rendered at all after Back (`goBackToNotes`' "box visible" fails: the reply landed far off the view). Folded→unfolded: red at "the box is wholly in view" on two separate revert runs (the box cut off at the top, under the long note's end), so it is kept. A second revert, the stand-in's by-note branch disabled (falls to the newest-note branch): REQ-37 red at "the first frame after Back shows the box", so the frame check covers the stand-in. The new unit cases for the width decision fail against the old code by construction (the old list never passed `initialTopMostItemIndex` with a restore).
- Screenshots (opened with Read; saved by the spec under each test's `test-results/` folder, copies in the session scratchpad `shots/`): `today-before-tap-unfolded.png` / `today-after-back-folded.png`, `earlier-before-tap-unfolded.png` / `earlier-after-back-folded.png`, `near-top-before-tap-folded.png` / `near-top-after-back-unfolded.png`, `older-page-before-tap-unfolded.png` / `older-page-after-back-folded.png`. Before the tap the box sits low in the view (or ~100 px down for near-top); after Back the reply's row is at the top of the thread with its caption and whole question box in view. The thread looks as today: same bubbles, captions, box and dock; nothing styled changed.
- Review fixes (2026-12-05): the stand-in's by-note box is a scroll container that always reserves the bar (`overflow-y-scroll`, plus `NO_SCROLL_BAR` in the shell), so on a browser with always-visible scroll bars its rows are as wide as Virtuoso's list; REQ-37 also checks that no frame from the first after Back shows a spinner or a drawn note in view that is not settled (`settled` from `first-frames.ts`). Revert run for that check: with the entrance forced on for a restored list's rows (`enteringKeys` every note while `restoring`), REQ-37 went red at the new check only ("frame 16 (281 ms): notes are fading or rising: the reply and n34 at opacity 0.98, translate 0.18 px"; the position check still passed); restored afterwards. `MessageList.restore.test.tsx` swaps the width stub with the spy `stubThreadWidth` now returns (`mockRestore()`), not `vi.restoreAllMocks()`, so the `navigator.onLine` spy stays. Re-run: `ThreadStandIn`, `MessageList.restore`, `MessageList.standIn` unit files (45 passed) and `love-notes-back-after-resize.spec.ts` (4 passed).
- Verification (2026-12-05): `npm run typecheck` clean; `npm run lint` clean; `npm run test:unit` 366 files / 6935 tests passed; `love-notes-back-after-resize` + `love-notes-back-to-reply` + `love-notes-first-frame` + `love-notes-place-keeping` + `love-notes-thread-top` + `love-notes-edit-motion`: 55 passed in one run (4 workers).

## Plan Change Log

- 2026-12-05: the row-height premise is measured on a long note's row before the tap (at the first size) and after Back (at the second), not by resizing with Love Notes open: a resize with Love Notes open lost the newest note below the view under load (recorded in `deferred`), which made that premise step fail on its own.
- 2026-12-05: the spec moves the box "low in view" / "~100 px down" by turning the wheel again by what is left until the box is within 5 px of the target, since rows mounting above re-measure and move the list after one wheel turn (seen once at 41 px off near the loaded top).

## Review Triage Log

### 2026-12-05 — Review pass
- verdicts: 4 findings — high 0, medium 1, low 3, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` The stand-in's by-note branch drew its rows in an `overflow-hidden` box, so on a browser with classic always-visible scroll bars its rows were wider than Virtuoso's scrolling list and bubbles could shift or rewrap as the list took over — real (the other two branches use `overflow-y-auto${scrollBar}` for this, per the `NO_SCROLL_BAR` comment); fixed: the outer box is `overflow-y-scroll${scrollBar}` (always reserves the bar like the list, hidden in the shell), block layout unchanged, ThreadStandIn unit tests green.
  - `[medium]` `[patch]` Nothing proved the plan's Always rule (and AGENTS.md's first-frame rule) for the new by-note Back opening: the REQ-37 frame check read only the box's position, `love-notes-first-frame.spec.ts` covers only a same-width Back — real test gap; fixed: REQ-37 runs a second `frameFaultsFrom` over the same recording failing any frame with a visible spinner or a drawn note in view not `settled`; red once with the entrance forced on for restored rows ("frame 16 (281 ms): notes are fading or rising", while the position check stayed green), green restored.
  - `[low]` `[reject]` No Playwright screenshot at 390×844 (AGENTS.md screenshot rule) — the intent settles this story's screenshot sizes: the epic's Done when names "story 6's plan names screenshots of the thread before the tap and after Back at both Duo sizes" and the story's Notes say the plan names screenshots "at both Duo sizes"; no colour, control or block changed, and the folded Duo (476×693) is itself a phone-width screen; eight screenshots taken and opened.
  - `[low]` `[patch]` `MessageList.restore.test.tsx:188` called `vi.restoreAllMocks()` mid-test to swap the width stub, also undoing the `navigator.onLine` spy from `beforeEach` — real, no current harm, direct correction; fixed: `stubThreadWidth` returns its spy and the test calls that spy's `mockRestore()`.
- own checks: no `eslint-disable` added. Rewritten test setup across the unit files is a shape change only (`noteThreadPlace` → `{ snapshot, noteId, width }`; `toBe(SNAPSHOT)` became `.snapshot).toBe(SNAPSHOT)`), each check kept; `love-notes-back-to-reply.spec.ts` moved seven local helpers to `love-notes-thread.ts` unchanged. Timing: no review patch changes a wait or retry; the plan names no exposure. The diff of `MessageList.tsx`/`ThreadStandIn.tsx` reads or sets no scroll position and keeps no row height (only the wrapper's `clientWidth` is read).

## Design Notes

- Why width, not always by note: a by-note restore aligns the row to the top, which moves the reader on a same-width Back; the boundary keeps that place exact, so the snapshot stays for it. The width read is the wrapper's `clientWidth`, so the side column appearing counts too.
- Why `align: 'start'`: the box sits under the caption at the row's top (`LoveNoteMessage.tsx` ~L604), so a row at the top of the view always shows the whole box, whatever the row's height. Virtuoso clamps a place too near the end to the list's bottom; the box is still in view there.
- Stand-in by note (rows `0..n`, tapped row `i`, view height `H`): an outer `flex h-full flex-col overflow-hidden`; block A = (header when it starts at row 0) + up to `MAX_ROWS` rows before `i`, `min-h-0 shrink overflow-hidden flex flex-col justify-end`; block B = rows from `i` (up to `MAX_ROWS`) + footer when it reaches the end, `shrink-0`. B ≥ H → A shrinks to 0 and row `i` is at the top; B < H → B ends at the bottom with A's last rows above (Virtuoso's clamp); A + B < H → both from the top. No measurement. Index 0 needs no stand-in branch case: Virtuoso shows it at once with no hidden phase (`$e`).
- The measure pass: a layout effect's state update renders before paint, so the first painted frame already has the stand-in or the list; the first-frame specs prove it.

## Verification

**Commands:**
- `npm run typecheck && npm run lint && npm run test:unit` -- expected: all pass.
- `npx playwright test tests/e2e/notes/love-notes-back-after-resize.spec.ts tests/e2e/notes/love-notes-back-to-reply.spec.ts tests/e2e/notes/love-notes-first-frame.spec.ts` -- expected: all pass.
- `npx playwright test tests/e2e/notes/love-notes-place-keeping.spec.ts tests/e2e/notes/love-notes-thread-top.spec.ts tests/e2e/notes/love-notes-edit-motion.spec.ts` -- expected: all pass (list and helper neighbours).

**Manual checks (if no CLI):**
- The story's diff of `MessageList.tsx` and `ThreadStandIn.tsx` reads or sets no scroll position and keeps no row height.

## Auto Run Result

Status: built

- Summary: Back from a reply's question box now keeps the tapped note and the thread's width with Virtuoso's snapshot. At the same width Back restores the snapshot exactly as before; at another width (Duo folded, unfolded, turned, side column) the list opens with Virtuoso's `initialTopMostItemIndex: { index, align: 'start' }` on the tapped note, decided in a layout effect before the first paint, and the stand-in draws its first frames at that same place. Closes DW-618.
- Files changed:
  - `src/stores/slices/notesSlice.ts` — `NoteThreadPlace` `{ snapshot, noteId, width }` kept by `keepNoteThreadPlace`.
  - `src/components/love-notes/threadPlace.ts`, `NoteReplyBox.tsx`, `LoveNoteMessage.tsx` — the box passes its note's id.
  - `src/components/love-notes/MessageList.tsx` — keeps width and note; chooses snapshot or by-note opening before Virtuoso mounts.
  - `src/components/love-notes/ThreadStandIn.tsx` — by-note branch (two flex blocks, no measurement, always-reserved scroll bar).
  - Unit tests: `MessageList.restore`, `MessageList.standIn`, `MessageList.entrance`, `ThreadStandIn`, `NoteReplyBox.keepPlace`, `LoveNotes.restore`, `virtuosoKit`, `notesSlice.threadPlace`, `notesSlice.heldImages`, `notesSlice.olderPageReplies`, `signOutClearsAccountState` — new shape, new width-decision and stand-in cases.
  - `tests/e2e/notes/love-notes-back-after-resize.spec.ts` (new, 4 tests); `tests/support/helpers/love-notes-thread.ts` (Back steps moved here); `tests/e2e/notes/love-notes-back-to-reply.spec.ts` (imports them); `tests/support/helpers/first-frames.ts` (reply box and thread view edges per frame).
- Review findings: 4 — patched 3 (1 medium, 2 low), rejected 1 (390×844 screenshot: the epic's Done when and the story's Notes set this story's screenshots at the Duo's two sizes; nothing styled changed), deferred 0 from review. The build deferred one finding (live resize with Love Notes open can leave the newest note below the view; unrelated to Back, in `deferred`).
- Follow-up review recommendation: false (patched: high 0, medium 1, low 2).
- Verification: `npm run typecheck` 0, `npm run lint` 0, `npm run test:unit` 366 files / 6,935 tests passed; `npx playwright test` of `love-notes-back-after-resize`, `love-notes-back-to-reply`, `love-notes-first-frame`, `love-notes-place-keeping`, `love-notes-thread-top`, `love-notes-edit-motion`: 55 passed (after the review patches). Each new e2e test red with the fix reverted (Implementation Notes); screenshots opened.
- Residual risks: the by-note opening puts the tapped row at the top of the view rather than where it sat at the tap (owner decision 2026-12-04 allows anywhere wholly in view). The live-resize newest-note issue is filed in `deferred` (UNVERIFIED frequency).
