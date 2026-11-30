---
type: epic
title: "Love Notes Thread on Virtuoso"
parent: initiative-my-love
covers: []
sources: []
companions: []
after: []
refined: true
risk: medium
status: done
---

# Love Notes Thread on Virtuoso

## Description

The Love Notes thread is built on react-window, which needs every row's height up front and has no chat-style scrolling, so the message list hand-builds measuring, place-keeping when older notes load, and pinning to the bottom: the file is 874 lines and has changed 13 times since 1 August, and PR #544 took two review rounds for that reason (owner, 2026-11-30). This epic moves the thread onto react-virtuoso's free `Virtuoso` component, which measures rows itself and has chat scrolling built in, so the thread looks and behaves as it does today and its hand-written height and scroll code goes. Story 1 does the whole move; story 2 then makes Back from a reply's question return the thread to the tapped reply, split out of story 13.4 (owner, 2026-11-30).

## Outcome

The couple's thread opens, scrolls and keeps its place as today, and Back from a reply's question returns to the tapped reply, while a later fix to it no longer needs hand-built scroll code. Signal: PR #544's tests, the new library-bug tests and the Back test pass, and the message list has no height or scroll code of its own.

## Requirements

- R1 (owner, 2026-11-30; PR #544): the thread keeps PR #544's layout on Virtuoso: the newest bubble ends 40 px above the text field on the iPhone Duo folded and unfolded, keyboard up or down; notes are 12 px apart; no note overlaps another; a reply's question box adds only its own height. Met when every test in the row-heights spec passes.
- R2 (owner, 2026-11-30; react-virtuoso issues #1538 and #1405): loading older notes keeps the note the reader was on where it was, from the top and from a few rows below it, also on a slowed-down computer over repeated runs (#1538), and when the older notes land before the reader has scrolled (#1405), which first happens through story 2's Back. Met when those tests pass with no slip.
- R3 (owner, 2026-11-30): a reader at the bottom of the thread stays at the bottom when a picture in a note finishes loading. Met when the newest note's bottom stays in view after the picture's height arrives.
- R4 (owner, 2026-11-30): the message list's hand-written height and scroll code is removed, and Love Notes no longer uses react-window or react-window-infinite-loader. Met when the list keeps no height guesses, measurements or scroll offsets of its own.
- R5 (epic 9 retrospective, finding R5 and action 4; owner, 2026-11-28 and 2026-11-30): Back from a reply's question box returns the thread to that reply, where it was on screen, while Love Notes opened from the dock still opens at the newest notes. Met when the tapped reply, an older page's included, is on screen where it was after Back from Daily and from Past questions, and stays there when older notes land before the person scrolls.

## Constraints

- C1 (owner, 2026-11-30): only the MIT-licensed `react-virtuoso` package's `Virtuoso` component; never the commercially licensed `@virtuoso.dev/message-list`.
- C2 (Notes, Decision 2026-11-30): a library bug is worked around only through Virtuoso's own settings, never through hand-written height or scroll code.
- C3 (AGENTS.md, Known pitfalls: rewriting a test assertion): a test of the thread's behaviour pointed at the new list keeps everything it checked before; a test that checked only the removed height or scroll code is deleted with its reason in the plan.

## Done when

- Every behaviour PR #544's tests cover passes on Virtuoso, with every check of it kept (R1, R2).
- A Playwright test shows the thread staying at the bottom while a note's picture loads (R3).
- Tests built on react-virtuoso issues #1538 (story 1) and #1405 (story 2) pass (R2).
- Back from a reply's question box lands on the tapped reply where it was (R5).
- The message list holds no hand-written height or scroll code and does not import react-window (R4).

## Boundaries

- Out: uninstalling `react-window` and `react-window-infinite-loader`, which the mood Timeline still uses; epic 10 deletes the Timeline and uninstalls both.
- Out: any change to how the thread looks.
- Out: keeping a half-written note and its picture (story 13.4).
- Must not change: everything the Love Notes thread does today besides its row heights and scrolling code, and, from story 2, where Back from a reply's question box puts it (story 1, Boundaries).

## References

- parent — _bmad-output/initiative-my-love/initiative-my-love.md, section Notes (Decision 2026-11-30)
- test — tests/e2e/notes/love-notes-row-heights.spec.ts
- pr — https://github.com/Sallvainian/My-Love/pull/544
- library — https://github.com/petyosi/react-virtuoso, README (MIT License)
- library-bug — https://github.com/petyosi/react-virtuoso/issues/1538
- library-bug — https://github.com/petyosi/react-virtuoso/issues/1405
- story — _bmad-output/initiative-my-love/tickets/epic-backlog-fixes/tickets/story-back-from-a-reply-s-question-keeps-the-half-written-love-note.md, Notes (Decision 2026-11-30, the split)
- retrospective — _bmad-output/initiative-my-love/tickets/epic-reply-in-love-notes/epic-reply-in-love-notes-retrospective.md, finding R5 and action item 4
- epic — _bmad-output/initiative-my-love/tickets/epic-reply-in-love-notes/epic-reply-in-love-notes.md, Notes (Decision 2026-11-28, Back)

## Notes

- Assumption: Virtuoso keeps a reader at the end in view when the keyboard shrinks the list (owner's input); R1's keyboard-up test proves it.
- Decision: 2026-11-30 (owner, PO pick; widened the same day to any test in story 1, owner) a test that fails may be fixed only through Virtuoso's own settings (for example drawing no extra notes above the view, which a commenter on #1538 found kept the note in place over 20 runs); if it still fails, the build stops and asks the owner rather than adding hand-written scroll code back. Declined: allowing a small workaround of the builder's own.
- Decision: 2026-11-30 (owner) story 13.4 is split: Back returning the thread to the tapped reply becomes story 2 here, built right after story 1, so it is written once on Virtuoso; 13.4 keeps only the half-written note and waits on nothing, so a stop in story 1 never holds epic 13 back. This epic is built after epic 13 and before epic 10. This replaces the same day's order, in which this epic came before epic 13 and 13.4 waited on story 1.
- Decision: 2026-11-30 (owner, PO pick) the #1405 test lives in story 2: nothing in story 1 moves the thread near the top before the reader scrolls, so a test there would fake an unreachable state; Back to the tapped reply is the first real path. Declined: a test-only trigger in story 1.
- Decision: 2026-11-30 (PO) the move is one story: it is one change to one list and cannot be split into parts that each work on their own.
- Waits on epic 13 because: story 2 extends how story 13.4 keeps Love Notes' state while it is closed to the thread's place.
- Code: as of 2026-11-30 both library issues are open with no fixed release; #1538's proposed fix (PR #1544) did not help its reporter, and #1405 has a maintainer's acknowledgement only. `react-window` is also used by `src/components/MoodTracker/MoodHistoryTimeline.tsx`.
- Decision: 2026-11-30 the epic is closed and its Done when accepted as met (owner). R1 to R5 and every Done when line have evidence at `loop/integration` `5a473674` and on PR #558's branch at `33cfc9d4`, which adds only two test fixes, with every check green; 14.1 is on main (`76b67a4c`). Caveats kept: the keyboard-up row-heights check measures only the newest note (14.1 plan); R5 is proven on the tested paths only; R4 holds under the plans' definition, with two fixed heights left and no automated guard. Broken boundary: every note fades in again on Back (retrospective S1), now backlog bug 9. Open after closure: Back landing a page too high while older notes load (retrospective R1, backlog bug 10); the 120 px header, not yet seen on screen (S2, DW-624); the retrospective's deferred findings, DW-614 to DW-623. Nothing was dropped. The code reaches main when PR #558 merges. Records: `epic-love-notes-thread-on-virtuoso-retrospective.md`, `adr-love-notes-thread-uses-free-react-virtuoso.md`.
