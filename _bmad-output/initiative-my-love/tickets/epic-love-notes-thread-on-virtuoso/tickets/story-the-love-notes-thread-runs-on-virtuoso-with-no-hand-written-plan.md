---
title: 'The Love Notes thread runs on Virtuoso with no hand-written height or scroll code'
type: refactor
ticket: '1'
created: '2026-11-30'
status: built
baseline_revision: 203487ee26689e8ee6b1e29415759c2f228c07ed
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
      Scrolling up for an older Love Notes page no longer retries failed question-box reads elsewhere in the thread.
    evidence: |-
      14.1 removed `void resolveReplyDays(userId, requestedInSession)` from `fetchOlderNotes` (src/stores/slices/notesSlice.ts, after `saveNotesCopy`). That call re-read every note in the whole thread whose box was still unresolved, so a reply note on the newest page whose box read failed at open used to fill in when the reader scrolled up; now it stays plain until the next `fetchNotes` (or `addNote`). Restoring the call would make a retried box grow above a stopped reader right after the page lands, which is the DW-577 movement this story removes, so it was not restored. Rare: needs a failed box read at open and no reload since. A fix would retry only notes outside the page, or retry on the next full load only. No test covers either behaviour.
    location: >-
      src/stores/slices/notesSlice.ts (fetchOlderNotes)
    severity: low
  - summary: >-
      Virtuoso's skipAnimationFrameInResizeObserver makes the Love Notes thread raise many "ResizeObserver loop completed with undelivered notifications" errors.
    evidence: |-
      The 61-test Playwright run of 14.1's Verification list logged 240 `[vite] (client) [Unhandled error] Error: ResizeObserver loop completed with undelivered notifications.` lines from the dev server. `MessageList.tsx` sets `skipAnimationFrameInResizeObserver` (needed for the picture-at-bottom test), which delivers resize callbacks synchronously, the documented cause of this browser error. No test failed and the app has no window error handler, so no user-visible effect was seen. UNVERIFIED: whether the react-window thread at b4d97d57 raised the same errors (not run on the baseline), and whether any error monitor or the Vite overlay in dev surfaces them. Settle it by running love-notes-row-heights.spec.ts on the baseline and counting the line.
    location: >-
      src/components/love-notes/MessageList.tsx:422
    severity: low (unverified)
closes_deferred: [DW-577]
---

<intent-contract>

## Intent

**Problem:** `src/components/love-notes/MessageList.tsx` (874 lines) runs the thread on react-window, which needs row heights up front, so it hand-builds height guesses, row measuring, a thread-height spacer, place-keeping when an older page lands and pinning to the bottom. Every fix to it is costly (PR #544 took two review rounds), and DW-577 (question boxes filling in above the reader move the thread) is open on that code.

**Approach:** Replace react-window and react-window-infinite-loader in MessageList with react-virtuoso's free `Virtuoso` (MIT, `react-virtuoso@^4.18.24`), driving every scroll only through its props and handle: `firstItemIndex` for older pages, `initialTopMostItemIndex` to open at the newest note, `followOutput` plus `autoscrollToBottom()` to stay at the bottom, `atBottomStateChange` and `rangeChanged` for state and paging. Delete all hand-written height and scroll code, re-point the unit tests and the row-heights spec at the new list, and add Playwright tests for #1538 (CPU slowed, 20 runs), a picture loading at the bottom, and question boxes filling in above the reader. Because Virtuoso keeps a reader's place when a row above grows only while the reader is still scrolling up, DW-577 is fixed in the store, not the list (owner decision 2026-11-30): `fetchOlderNotes` reads an older page's question boxes before the page goes into `notes`, so nothing above the reader grows after the page lands.

## Boundaries & Constraints

**Always:**
- The thread looks and behaves as today. Must not change: opens at the newest note and asks for no older notes until the reader scrolls up; a note sent or received scrolls into view when the reader is at the bottom, otherwise the New message button shows and tapping it goes to the bottom; "This is the beginning of your love story" above the oldest note once all are loaded, and the spinner at the top while older notes load; offline asks for no older notes and asks again once online; a failed older read is not asked again until the reader scrolls away from the top and back; only notes new to the thread fade in; a question box filling in and a sent note being confirmed keep a reader at the bottom there; the empty-thread and first-load screens; how any note looks (`LoveNoteMessage.tsx` untouched).
- Keep `data-testid="virtualized-list"` on the wrapper (used by `tests/e2e/notes/love-notes.spec.ts:48` and `tests/e2e/navigation/theme-sweep.spec.ts:104`), the `new-message-indicator`, `beginning-of-conversation` and `loading-spinner` test ids, and `role="list"` / `role="listitem"` on the list and its rows (through Virtuoso's `components.List` / `components.Item`).
- Rows keyed by `rowKeyOf(note)` through `computeItemKey`, so a sent note keeps its row when confirmed and notes keep theirs across an older page.
- Every rewritten test keeps everything the old one checked, or is deleted only when it checked only removed code; each deletion is listed in Implementation Notes with the behaviour it guarded and the test that proves that behaviour now (C3).
- Shared test helpers: a helper both specs need moves to `tests/support/helpers/`; the unit-test Virtuoso stand-in lives in one `__tests__/*Kit.tsx` file. Import `{ test, expect }` from `tests/support/merged-fixtures.ts`. No test file over 1,000 lines, no fixed `setTimeout` waits.

**Never:**
- No hand-written height or scroll code: no row-height guesses, measured heights, ResizeObservers, saved scroll offsets, `scrollTop` reads or writes, `element.scrollTo`, or spacer elements sizing the thread. Move the list only through Virtuoso props and handle methods (`scrollToIndex`, `autoscrollToBottom`).
- An older page lands with its question boxes already filled (owner decision 2026-11-30): `fetchOlderNotes` reads the reply day of every note in the page that names one and has no box yet, and puts the page into `notes` only after those reads settle, with each answered box on its note. The spinner stays up while they are read (`notesIsLoading` stays true). A box read that fails (`undefined`) does not hold the page back: that note lands as a plain note and its box fills on a later load, which may still move the reader (accepted, rare). Every guard that runs before the page is written today (`ownsRequest`, `notesThreadGen`, `notesLoadTicket`, `notesPendingRemoval`) runs after these reads too, and `get().notes` is re-read after them. Use the existing `readReplyDay`; no new request type. This is the only change in `notesSlice.ts`.
- Never `@virtuoso.dev/message-list` (C1). Never uninstall `react-window` / `react-window-infinite-loader` (epic 10; `MoodHistoryTimeline.tsx` still uses them).
- Never Back-to-the-tapped-reply or the #1405 test (story 14.2).
- If a test in this story still fails after Virtuoso's own settings have been tried (for example `increaseViewportBy`, `atBottomThreshold`, `defaultItemHeight`, `skipAnimationFrameInResizeObserver`), HALT with status `blocked`, naming the failing test and the settings tried, so the owner decides (owner decision 2026-11-30). Never add hand-written scroll code back.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Open | thread of 50 notes, more on server | opens at the newest note, newest bubble 40px above the field; no older read until the reader scrolls up | — |
| Older page | reader at the top, or within 10 rows of it | page asked once; lands above; reader's note does not move (±2px), also with CPU ×4 over 10 runs each | failed read: not asked again until the reader is more than 10 rows from the top and comes back |
| Last page | older page shorter than a page (`hasMore` false) | beginning of the conversation shows above the oldest note; reader's note does not move | — |
| Offline | offline, reader at the top | nothing asked; back online, the next scroll asks | — |
| Arrival at bottom | reader at the bottom, a note sent or received | list follows to the new note; it fades in | — |
| Arrival scrolled up | reader scrolled up, a note arrives | list stays; New message button shows; tap → bottom, button hides | — |
| Grows at bottom | reader at the bottom, newest note's picture or question box fills in, or the keyboard opens | newest note's bottom stays in view, bubble 40px above the field | — |
| Grows above | reader in an older page of replies | the page lands with its boxes already filled, so nothing above the reader grows afterwards; reader's note does not move (±2px), also when the reader has stopped scrolling | a failed box read: page lands, that note plain; its box fills on a later load (may move the reader, accepted) |
| Older page of replies, box read slow | reader at the top, the page's reply-day read held | spinner stays, the page has not landed; released → page lands with boxes filled | session ended or thread replaced during the read: page dropped, as today |

</intent-contract>

## Code Map

- `src/components/love-notes/MessageList.tsx` -- the rewrite. Keep `MessageListProps`, `BeginningOfConversation`, `LoadingSpinner`, `composedKey`, `rowKeyOf`, `compareNotes`, the entrance set (`entrance` state, `NO_KEYS`), the New message button, the empty and first-load returns, and `useNetworkStatus` + `olderAskedFrom` logic. Delete `calculateRowHeight`, `rowHeightOf`, `rowTopOf`, `anchorAt`, `REPLY_BOX_HEIGHT`, `END_TOLERANCE`, the measuring/ResizeObserver/`pendingScroll`/`readerAnchor`/`anchorRow`/`keepEndInView`/`threadHeight` code and the react-window imports. Keep exporting `THREAD_END_INSET` (40 − 12 − 8 = 20) and render it as Virtuoso's `components.Footer` spacer.
- `src/components/love-notes/LoveNotes.tsx:286-300` -- wraps MessageList in a `flex min-h-0 flex-1 flex-col` box; Virtuoso needs a sized parent (`style={{ height: '100%' }}` or `flex-1` on the scroller). No other change.
- `src/stores/slices/notesSlice.ts:1264-1372` -- `fetchOlderNotes` puts an older page in and then `resolveReplyDays` fills its boxes (the DW-577 path). Change (owner decision 2026-11-30): read the page's boxes with `readReplyDay` (`:620`) before the `set` at `:1362`, then re-run the guards; leave `resolveReplyDays` and every other caller as they are.
- `src/components/love-notes/__tests__/MessageList.{openAtEnd,olderPages,entrance,offlineLoadMore}.test.tsx` -- mock `react-window`; re-point at a Virtuoso stand-in.
- `src/components/love-notes/__tests__/{NoteRemoval,FailedNoteRemoval,OwnDisplayName}.test.tsx` -- render the real list in jsdom; wrap in `VirtuosoMockContext.Provider` (exported by react-virtuoso) so rows render.
- `src/components/love-notes/__tests__/loveNotesTestKit.ts` -- existing kit; add the shared Virtuoso helpers in a sibling `virtuosoKit.tsx`.
- `tests/e2e/notes/love-notes-row-heights.spec.ts` -- finds rows by `[role="list"]`, `[aria-posinset]` and `thread-height`; re-point (rows by `[data-item-index]` or `role=listitem`, the scroller by Virtuoso's `data-testid="virtuoso-scroller"`, thread growth by the scroller's `scrollHeight`). Its local `seedThread`, `openAt`, `layout`, `expectNear`, `frames` move to `tests/support/helpers/love-notes-thread.ts` when the new spec needs them.
- `tests/e2e/notes/love-notes-picture-only.spec.ts` -- how a note with a picture is seeded and its image request routed; reuse for the picture test.
- react-virtuoso 4.18.24 source facts (read from the package): `followOutput` set and not at bottom because the viewport shrank → scrolls to LAST (covers the keyboard and the partner row's "Connected" line); `autoscrollToBottom()` scrolls to the bottom when, within 100ms, the at-bottom state turns false because the content grew.

## Tasks & Acceptance

**Execution:**
- [x] `package.json`, `package-lock.json` -- `npm install react-virtuoso@^4.18.24` -- the free MIT list (C1).
- [x] `src/components/love-notes/MessageList.tsx` -- rewrite on `Virtuoso` per Design Notes -- R1–R4.
- [x] `src/components/love-notes/__tests__/virtuosoKit.tsx` (new) -- a `react-virtuoso` stand-in for `vi.mock` that renders every item through `itemContent` / `computeItemKey` and `components` (Header, Footer, List, Item), records the latest props (`firstItemIndex`, `followOutput`, `rangeChanged`, `atBottomStateChange`, `totalListHeightChanged`, `initialTopMostItemIndex`) and exposes the handle methods as `vi.fn`; plus a `VirtuosoMockContext` wrapper for tests rendering the real list -- one shared kit.
- [x] `src/components/love-notes/__tests__/MessageList.*.test.tsx` -- re-point each behaviour test at the stand-in (a scroll becomes a recorded `rangeChanged` / `atBottomStateChange` call); delete only tests of removed code, listing each in Implementation Notes; add unit tests for: `firstItemIndex` drops by exactly the number of older notes and not for a new or confirmed note; `followOutput` follows only at the bottom; the beginning of the conversation shows once all are loaded; the empty and first-load screens -- C3, Must-not-change lines.
- [x] `src/components/love-notes/__tests__/{NoteRemoval,FailedNoteRemoval,OwnDisplayName}.test.tsx` -- render inside the mock-context wrapper; keep every check -- C3.
- [x] `tests/support/helpers/love-notes-thread.ts` (new) + `tests/e2e/notes/love-notes-row-heights.spec.ts` -- move the shared helpers; re-point selectors; keep every check -- R1, R2.
- [x] `src/stores/slices/notesSlice.ts` -- `fetchOlderNotes` fills the page's question boxes before the page lands, per the Always line (owner decision 2026-11-30) -- requirement 8, DW-577.
- [x] `tests/unit/stores/notesSlice.reply.test.ts` (802 lines; put new tests in a sibling `notesSlice.olderPageReplies.test.ts` if they would take it past 1,000) -- with the reply-day read held: the older page is not in `notes` and `notesIsLoading` is true until it is released, then lands with each box on its note; a failed read lands the page with that note plain; a sign-out or a replaced thread during the read writes nothing; a page with no replies is not delayed (no reply-day read) -- each must fail with the store change reverted.
- [x] `tests/e2e/notes/love-notes-place-keeping.spec.ts` (new) -- (a) #1538: both older-page scenarios with `Emulation.setCPUThrottlingRate { rate: 4 }` through a CDP session, 10 runs each (reload per run), none moving the reader's note past ±2px; (b) a picture loading at the bottom: newest note with a picture whose request is held, released with an image taller than the loading box, then the newest note's bottom is in view and its bubble 40px (±2) above the field; (c) DW-577: reader scrolls to the top of a thread whose older page holds replies, the reply-day read is held; while it is held the page has not landed (spinner shown); the reader stops scrolling; the read is released; the page lands with its boxes filled and, after the reader has stopped (no scroll in the last 50ms, Virtuoso's own reset), the reader's note does not move (±2px) and does not move further when nothing else loads -- R2, R3, requirement 8. Keep the reader stopped: no wheel or scroll between the release and the measurement, so Virtuoso's scrolling-up compensation cannot be what passes it.

**Acceptance Criteria:**
- Given a thread on the Duo folded or unfolded with its side column, when the keyboard is down and when it is up, then the newest bubble ends 40px (±2) above the text field.
- Given short notes, a long wrapping note folded and a reply unfolded, when shown, then each note starts 12px (±2) below the one before and a reply's box adds only its own height.
- Given more than a page of notes and the reader at the top or within 10 rows of it, when the older page lands, then the reader's note has not moved (±2px); and with the CPU slowed to a quarter, in none of 20 runs does it move more.
- Given the reader at the bottom and the newest note's picture still loading, when it loads (taller than its loading box), then the newest note's bottom is in view and its bubble 40px above the field.
- Given the reader at the top of a thread whose older page holds replies, when the page lands after the reader has stopped scrolling, then it lands with its question boxes already filled and the reader's note has not moved (±2px); while the boxes are being read the spinner shows and the page has not landed.
- Given the finished change, when `MessageList.tsx` is read, then it has no height guesses, measurements, scroll offsets or scroll reads/writes, imports neither react-window package, and `package.json` lists `react-virtuoso` and not `@virtuoso.dev/message-list`.
- Given the Love Notes unit tests and Playwright specs, when run, then every behaviour test passes with every check kept, and each Must-not-change line keeps a test that fails if it breaks.

## Implementation Notes

**Re-drive, 2026-11-30.** The loop's re-arm discarded the first attempt's uncommitted work; it was restored into this worktree from the first session's transcript (its file writes replayed in order, `MessageList.tsx` from the session's last saved copy), and typecheck, lint and the 15 Love Notes unit-test files (206 tests) pass on it. The ticked Execution boxes are that restored work. Still to do: the `notesSlice.ts` change, its store tests, and the place-keeping spec's DW-577 test, which exists from the first attempt but tests the old order (boxes filling in after the page lands) and must be rewritten for the held reply-day read.

**Re-drive result (2026-11-30).** `fetchOlderNotes` now reads the older page's question boxes (`readPageReplyDays`, built on `readReplyDay`) before the page goes into `notes`, re-reads `notesPendingRemoval` after the reads, runs the existing guards after them, and no longer calls `resolveReplyDays` for the page (a failed box read fills on the next load, which refreshes call `resolveReplyDays`). Offline, no box read is made. Store tests are in the sibling `tests/unit/stores/notesSlice.olderPageReplies.test.ts` (8 tests; 5 fail with the old order, the sign-out and replaced-thread tests guard the identity checks that hold either way). The DW-577 Playwright test was rewritten for a held box read and a stopped reader: while held the spinner shows and the page is not in `notes`; after release it lands with 10 boxes and the anchor note moves 0px (checked twice, no scroll between), and it fails with the old order.

Results: typecheck, lint, `npm run test:unit` (305 files, 6011 tests) and all 61 Playwright tests in the Verification list pass.

`MessageList.tsx` carries one Virtuoso setting the plan did not list, `skipAnimationFrameInResizeObserver`: without it the picture test fails (row sizes reach Virtuoso a frame later, after the at-bottom state has already turned, so `autoscrollToBottom` subscribes too late). It makes the plan's verification `grep -nE "react-window|scrollTop|scrollTo\(|ResizeObserver|getBoundingClientRect"` print that one prop line; it is Virtuoso's own prop name, not a hand-written observer.

`OwnDisplayName.test.tsx` needed no change: it mocks `MessageList` whole. `NoteRemoval.test.tsx` and `FailedNoteRemoval.test.tsx` render the real list in `ThreadViewport` (Virtuoso's `VirtuosoMockContext`) and wait for the rows with `findBy*`, because with `initialTopMostItemIndex` the mock list draws its rows a tick after mount.

Test deletions (each behaviour and the test that proves it now):
- `openAtEnd`: "opens at an offset past the end, which the list clamps" (`defaultScrollOffset`, removed code) -> "opens at the last note, its bottom edge in view" (`initialTopMostItemIndex`).
- `openAtEnd`: "keeps a reader at the end there when the list loses height" and "leaves a reader who has scrolled up where they are" (the `onResize` handler, removed) -> "keeps a reader at the end there when the list loses height or a note arrives" and "leaves a reader who has scrolled up" (`followOutput` answers `auto` only at the bottom), and in a browser the keyboard-up case in `love-notes-row-heights.spec.ts`.
- `openAtEnd`: "does not move on the first measurement, from no height at all" (checked only the removed `onResize` handler) -> deleted; Virtuoso owns it.
- `openAtEnd`: "gives the thread the full height of its rows once an older page lands" (the `thread-height` spacer, removed; guarded a jump to the newest note stopping short after an older page) -> "takes the reader to the newest note, and hides the button, when it is tapped" (`olderPages`) plus the footer-height check in `openAtEnd`, and in a browser `love-notes-place-keeping.spec.ts`.
- `openAtEnd`: the two "question box read after its note shows" tests (`scrollToRow` after a box) -> `totalListHeightChanged` calls `autoscrollToBottom` (no other scroll), and for a reader scrolled up no scroll is asked for.
- `olderPages`: "keeps what the reader sees to the pixel" and "counts the taller beginning of the conversation when the last page arrives" (pixel offsets and header height arithmetic, removed) -> `firstItemIndex` drops by exactly the notes added, also for the last page, the header keeps one height (`openAtEnd`), and in a browser the older-page tests.
- `olderPages`: "asks for nothing more before the scroll back to the reader has landed" (the `anchorRow` stale-range guard, removed) -> "asks for nothing more once the older page has landed, until the reader is at the top again".
- `row-heights` e2e: the `thread-height` growth check -> the scroller's `scrollHeight` growth. The post-keyboard check measures the newest note only, because with the keyboard up the list draws only the notes in view.

## Plan Change Log

- 2026-11-30, escalation resolved with the owner: the DW-577 test failed because react-virtuoso 4.18.24 compensates a row growing above the view only while the reader scrolls up (`dist/index.mjs` ~2178, direction reset 50ms after the last scroll; read and confirmed in the resolve session). Owner chose to fix it in the store: `fetchOlderNotes` fills an older page's question boxes before the page lands. `notesSlice.ts` moves from read-only to changed for that one function; the DW-577 test asserts a stopped reader; `closes_deferred: [DW-577]` stays. Rejected: narrowing requirement 8 to a reader still scrolling up; another list library (every free one needs hand-written scroll code). The BLOCKED paragraph in Implementation Notes is the first attempt's record; the re-drive replaces it.

## Review Triage Log

### 2026-11-30 — Review pass
- verdicts: 5 findings — high 0, medium 0, low 5, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` `notesSlice.olderPageReplies.test.ts:117` and `:144` wait on a fixed `setTimeout(resolve, 0)`, against AGENTS.md's no-fixed-pause rule (the `:144` one follows an awaited call and does nothing) — both deleted; the `vi.waitFor` on the held read is the positive signal, and the first test still fails with the old order.
  - `[low]` `[patch]` the sign-out, replaced-thread and no-replies store tests pass with the store change reverted — the sign-out and replaced-thread tests now assert the page is still held (`notes` is `['newer']`) right after the read starts, and fail on revert (7 of 8 fail with the old order); the no-replies test checks a property both orders share (no read for a page naming no day) and cannot fail on revert by nature; it stays as a guard that the new code adds no read.
  - `[low]` `[patch]` `MessageList.olderPages.test.tsx` first-load and beginning-of-conversation tests check only absences — the first-load test now asserts the `animate-spin` spinner shows (and is absent on the empty screen), and the beginning test asserts the 50 notes rendered before its absence check.
  - `[low]` `[patch]` the plan's Verification grep expects no output but prints the `skipAnimationFrameInResizeObserver` prop line — no code defect (Virtuoso's own prop, which Boundaries lists among the settings to try); fixed by a dated line in `## Corrections`.
  - `[low]` `[defer]` removing `void resolveReplyDays(...)` from `fetchOlderNotes` drops the thread-wide retry of failed box reads when an older page lands — real but rare (needs a failed box read at open); restoring it would grow a box above a stopped reader right after landing, the movement DW-577 removes, so it is filed in `deferred` rather than restored.

## Design Notes

Data is `notes` (oldest first). `firstItemIndex` starts at a large constant (1,000,000) and drops by `compareNotes(prev, notes).olderAdded` in the same render the page arrives in (the render-time derived-state pattern the `entrance` state already uses), so Virtuoso keeps the reader's place. `initialTopMostItemIndex={{ index: 'LAST', align: 'end' }}` opens at the newest note. `followOutput={(atBottom) => (atBottom ? 'auto' : false)}`; `totalListHeightChanged` calls `ref.autoscrollToBottom()` so a picture or question box growing the newest note keeps the bottom. `atBottomStateChange` sets `isAtBottom` and hides the button. A new note while not at bottom shows the button (keep the `compareNotes` arrived check); the button calls `ref.scrollToIndex({ index: 'LAST', align: 'end' })`.

```tsx
<Virtuoso ref={ref} data={notes} firstItemIndex={firstItemIndex}
  computeItemKey={(_, note) => rowKeyOf(note)}
  initialTopMostItemIndex={{ index: 'LAST', align: 'end' }}
  followOutput={(atBottom) => (atBottom ? 'auto' : false)}
  totalListHeightChanged={() => ref.current?.autoscrollToBottom()}
  atBottomStateChange={onAtBottom} rangeChanged={onRange}
  components={{ Header, Footer, List, Item }} itemContent={renderNote} />
```

Paging: `rangeChanged` gives the visible range in `firstItemIndex` terms; rows from the top = `range.startIndex - firstItemIndex`. Ask (`onLoadMore`) when that is ≤ 10 (old `LOAD_THRESHOLD`), online, not loading, `hasMore`, the thread has been at the bottom once (`atBottomStateChange(true)` seen; replaces `hasShownEnd`), and `olderAskedFrom !== notes[0].id`; clear `olderAskedFrom` when it is > 10. Offline asks nothing; back online, the next `rangeChanged` (the next scroll) asks, as `MessageList.offlineLoadMore.test.tsx` requires.

Header: one box of fixed height whether it shows the spinner, nothing, or the beginning of the conversation, so a header change never shifts the notes (Virtuoso does not compensate header resizes). Footer: a `THREAD_END_INSET`-tall spacer. If `scrollToIndex`/`followOutput` to LAST leaves the footer below the view (bubble 60px, not 40px, above the field), move the inset into the last item as bottom padding instead.

## Verification

**Commands:**
- `npm run typecheck && npm run lint` -- expected: clean.
- `npm run test:unit -- src/components/love-notes` then `npm run test:unit` -- expected: all pass.
- `npx playwright test tests/e2e/notes/love-notes-row-heights.spec.ts tests/e2e/notes/love-notes-place-keeping.spec.ts tests/e2e/notes/love-notes.spec.ts tests/e2e/notes/love-notes-realtime.spec.ts tests/e2e/notes/love-notes-reply.spec.ts tests/e2e/notes/love-notes-reply-open.spec.ts tests/e2e/notes/love-notes-picture-only.spec.ts tests/e2e/notes/love-notes-kept-draft.spec.ts tests/e2e/notes/notes-kit.spec.ts tests/e2e/navigation/theme-sweep.spec.ts --project=chromium` (local `supabase start` on the pinned CLI) -- expected: all pass.
- `grep -nE "react-window|scrollTop|scrollTo\(|ResizeObserver|getBoundingClientRect" src/components/love-notes/MessageList.tsx` -- expected: no output.
- Revert-check: with `firstItemIndex` held constant, the older-page and #1538 tests fail; with `autoscrollToBottom` removed, the picture test fails; with `fetchOlderNotes` landing the page before its box reads (the old order), the DW-577 test and the new store tests fail.

## Auto Run Result

Status: built

**Summary.** The Love Notes thread (`MessageList.tsx`) runs on react-virtuoso's free `Virtuoso` with no hand-written height or scroll code: `firstItemIndex` keeps the reader's place for an older page, `initialTopMostItemIndex` opens at the newest note, `followOutput` plus `autoscrollToBottom()` keep the bottom, `atBottomStateChange`/`rangeChanged` drive the New message button and paging. DW-577 is fixed in the store: `fetchOlderNotes` reads an older page's question boxes before the page lands (spinner up meanwhile; a failed read lands that note plain). This re-drive restored the first attempt's uncommitted work (discarded at the loop's re-arm) from its session transcript and added the store change, its tests and the rewritten DW-577 test.

**Files changed.**
- `package.json`, `package-lock.json` — add `react-virtuoso` ^4.18.24.
- `src/components/love-notes/MessageList.tsx` — rewritten on `Virtuoso`; react-window code removed.
- `src/stores/slices/notesSlice.ts` — `fetchOlderNotes` reads the page's boxes (`readPageReplyDays`) before the page lands.
- `src/components/love-notes/__tests__/virtuosoKit.tsx` (new) — shared Virtuoso stand-in and mock-context wrapper.
- `src/components/love-notes/__tests__/MessageList.{openAtEnd,olderPages,entrance,offlineLoadMore}.test.tsx` — re-pointed at the stand-in; new tests for `firstItemIndex`, `followOutput`, the beginning, empty and first-load screens.
- `src/components/love-notes/__tests__/{NoteRemoval,FailedNoteRemoval}.test.tsx` — render the real list in the mock context.
- `tests/unit/stores/notesSlice.olderPageReplies.test.ts` (new) — 8 store tests for the held box read.
- `tests/support/helpers/love-notes-thread.ts` (new) — thread helpers shared by the two specs.
- `tests/e2e/notes/love-notes-row-heights.spec.ts` — re-pointed at Virtuoso's DOM.
- `tests/e2e/notes/love-notes-place-keeping.spec.ts` (new) — #1538 with CPU x4 (10 runs each), a picture loading at the bottom, DW-577 with a held box read and a stopped reader.

**Review.** Quick lens, 5 findings, all `low`: 4 patched (fixed-pause test waits removed; sign-out and replaced-thread store tests made to fail on revert; first-load and beginning screen tests given positive checks; the plan's grep expectation corrected in `## Corrections`), 1 deferred (the dropped thread-wide box retry). None rejected.

**Follow-up review recommendation:** false — patched entries: high 0, medium 0, low 4.

**Verification.** After the patches: `npm run typecheck` exit 0; `npm run lint` clean; `npm run test:unit` 305 files, 6011 tests pass; the Verification list's Playwright run on chromium, 61 passed (1.6m), local Supabase on CLI 3.4.0. The grep prints only the `skipAnimationFrameInResizeObserver` prop line (see Corrections). Revert checks: with the old `notesSlice.ts`, 7 of 8 store tests fail (the no-replies test holds either way), and the implementer reports the DW-577 Playwright test fails; the first attempt recorded the `firstItemIndex` and `autoscrollToBottom` revert checks failing the older-page and picture tests (not re-run in this pass).

**Residual risks.** Both filed in `deferred`: the dropped thread-wide box retry on an older page; and 240 "ResizeObserver loop completed with undelivered notifications" dev-server errors per Playwright run, likely from `skipAnimationFrameInResizeObserver`, UNVERIFIED whether the baseline raised them too. A box read that fails for an older page still fills on a later load and may move the reader then (accepted in the plan).

## Corrections

- 2026-11-30: Verification's `grep -nE "react-window|scrollTop|scrollTo\(|ResizeObserver|getBoundingClientRect" src/components/love-notes/MessageList.tsx` is listed as "expected: no output"; it prints one line, the `skipAnimationFrameInResizeObserver` Virtuoso prop (a prop name, not a hand-written observer), so the expected result is that single line.
- 2026-11-30: Implementation Notes' "Re-drive result" says 5 of the 8 store tests fail with the old order and that the sign-out and replaced-thread tests hold either way; after review they assert the page is held during the read, and 7 of 8 fail with the old order.
