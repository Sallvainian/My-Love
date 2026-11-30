---
id: 1
type: story
title: "The Love Notes thread runs on Virtuoso with no hand-written height or scroll code"
parent: epic-love-notes-thread-on-virtuoso
covers: [R1, R2, R3, R4]
after: []
refined: true
hitl: false
risk: medium
---

# The Love Notes thread runs on Virtuoso with no hand-written height or scroll code

## Description

The Love Notes thread moves from react-window to react-virtuoso's free `Virtuoso` component. To the couple nothing changes: the thread opens at the newest note, keeps its spacing, keeps the reader's place when older notes load, and stays at the bottom as notes and pictures arrive. The message list loses its own height guessing, measuring and scroll-keeping code, and tests prove the two open Virtuoso bugs on place-keeping do not reach the thread.

## Requirements

1. **The newest bubble sits 40 px above the text field** (R1)
   **Given** a thread is open on the iPhone Duo, folded or unfolded, with its side column
   **When** the keyboard is down, and again when it is up
   **Then** the newest note's bubble ends 40 px above the composer's text field, as the row-heights spec measures it

2. **Notes keep their spacing** (R1)
   **Given** short notes on the iPhone Duo folded and unfolded, a long note on the folded Duo, and a reply on the unfolded Duo
   **When** each is shown
   **Then** each note starts 12 px below the one before, a long note that wraps runs into no other note, and a reply's question box adds only its own height to its note

3. **Older notes keep the reader's note in place** (R2)
   **Given** a thread longer than one page of notes, the reader scrolled to the top, or only far enough up that the older page is asked for while they are still a few rows below the top
   **When** the older page lands above them
   **Then** the note they were on has not moved on screen, within the spec's tolerance

4. **The place holds on a slowed-down computer** (R2; react-virtuoso issue #1538)
   **Given** both checks in requirement 3, with the browser's processor slowed to a quarter of its speed
   **When** each runs 10 times in a row
   **Then** in none of the 20 runs does the reader's note move by more than the spec's tolerance

5. **The place holds when older notes arrive before any scroll** (R2; react-virtuoso issue #1405)
   **Given** a thread is open and the reader has not scrolled it, and the app itself has moved the view near the top, so the older page is asked for with no scroll from the reader
   **When** the older page lands
   **Then** the note in view has not moved on screen, within the spec's tolerance

6. **A picture loading in keeps the bottom in view** (R3)
   **Given** the reader is at the bottom of the thread and the newest note has a picture that has not finished loading
   **When** the picture loads and its note grows
   **Then** the newest note's bottom is still in view, the bubble still 40 px above the text field
   **And** the test's picture is taller than its loading box, so the note grows when it loads

7. **The list has no height or scroll code of its own** (R4; C2)
   **Given** the finished change
   **When** the Love Notes message list is read
   **Then** it holds no row-height guesses, measured heights or saved scroll offsets, never reads or sets the list's scroll position itself, and moves the list only through Virtuoso's settings and methods
   **And** it imports neither react-window nor react-window-infinite-loader, and the app depends on `react-virtuoso`, never on `@virtuoso.dev/message-list`
   **And** any library bug is worked around only through Virtuoso's own settings

8. **Existing tests pass with every check kept** (R1, R2; C3)
   **Given** the Love Notes unit tests and Playwright specs, PR #544's among them
   **When** they run against the new list
   **Then** every test of the thread's behaviour passes with every check kept; a test that checked only the removed height or scroll code is deleted, and the plan names each one, the behaviour it guarded and the test that proves that behaviour now
   **And** each Must-not-change line below keeps a test that fails if it breaks

9. **Question boxes filling in above the reader keep their place** (R2; ledger DW-577)
   **Given** the reader has scrolled up into an older page of replies whose question boxes have not filled in yet
   **When** the boxes fill in above the reader
   **Then** the note the reader is on has not moved on screen, within the spec's tolerance

## Boundaries

- Must not change: the thread opens at the newest note, and opening it asks for no older notes until the reader scrolls up.
- Must not change: a note sent or received scrolls into view when the reader is at the bottom; otherwise the New message button shows, and tapping it goes to the bottom.
- Must not change: "This is the beginning of your love story" above the oldest note once all are loaded, and the spinner at the top while older notes load.
- Must not change: offline the thread never asks for older notes and asks again once back online; an older read that fails is not asked for again until the reader scrolls away from the top and back.
- Must not change: only notes that are new to the thread fade in; notes already shown and older notes do not fade in again.
- Must not change: a note's question box filling in, and a sent note being confirmed, keep a reader at the bottom there.
- Must not change: the empty thread and first-load screens.
- Must not change: how any note looks.
- Out: uninstalling react-window and react-window-infinite-loader (epic 10).
- Out: the commercial `@virtuoso.dev/message-list` (C1).
- Out: Back returning the thread to the tapped reply (story 13.4, which builds it on this list).

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso.md, section Requirements
- test — tests/e2e/notes/love-notes-row-heights.spec.ts
- pr — https://github.com/Sallvainian/My-Love/pull/544
- library-bug — https://github.com/petyosi/react-virtuoso/issues/1538
- library-bug — https://github.com/petyosi/react-virtuoso/issues/1405

## Notes

- Decision: 2026-11-30 (owner) if a test in requirement 4 or 5 still fails after Virtuoso's own settings are tried, the build stops and asks the owner; it never adds hand-written scroll code back (epic Notes).
- Code: the list is `src/components/love-notes/MessageList.tsx`; its unit tests are `src/components/love-notes/__tests__/MessageList.*.test.tsx`, and `NoteRemoval.test.tsx` and `FailedNoteRemoval.test.tsx` render it. The row-heights spec finds rows through react-window's `[role="list"]` and `[aria-posinset]` and the thread through the `thread-height` test id, which the move replaces. `tests/e2e/notes/love-notes.spec.ts:48` and `tests/e2e/navigation/theme-sweep.spec.ts:104` find the thread by the `virtualized-list` test id; `MessageList.openAtEnd.test.tsx` imports `THREAD_END_INSET`.
- Code: requirement 9 settles ledger entry DW-577 (`_bmad-output/initiative-my-love/deferred-work.md`); the plan declares `closes_deferred: [DW-577]`.
- Code: `autoscrollToBottom` on Virtuoso's handle and `followOutput` are what the owner named for requirement 6; `firstItemIndex` and `initialTopMostItemIndex` for requirements 3 to 5.
- Code: requirement 4 can use Chromium's CPU throttling through a CDP session; Playwright runs it only in Chromium.
- Risk: medium because Love Notes is the couple's main thread and a wrong build makes it jump or hide the newest note, though no note is lost.
