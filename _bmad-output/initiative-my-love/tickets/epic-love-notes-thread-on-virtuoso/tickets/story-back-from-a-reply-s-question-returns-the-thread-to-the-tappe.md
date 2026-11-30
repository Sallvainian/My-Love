---
id: 2
type: story
title: "Back from a reply's question returns the thread to the tapped reply"
parent: epic-love-notes-thread-on-virtuoso
covers: [R2, R5]
after: [1, "13.4"]
refined: true
hitl: false
risk: low
---

# Back from a reply's question returns the thread to the tapped reply

## Description

Tapping a reply's question box in Love Notes opens Daily or the Past questions page, and Back returns to Love Notes (epic 9, story 9.3), which today reopens at the newest notes. After this story, Back brings the thread back with the tapped reply where it was on screen, using Virtuoso's own saved position on the list story 1 builds. It was requirement 3 of story 13.4 until the owner split that story on 2026-11-30, and it carries the test for react-virtuoso issue #1405, which this Back is the first path to reach.

## Requirements

1. **The thread returns to where the box was tapped** (R5; epic 9 retrospective finding R5, action 4)
   **Given** the person has scrolled up so that an older reply's box is on screen
   **When** they tap that box, then go Back from Daily, and again from the Past questions page
   **Then** that reply is on screen where it was, within the row-heights spec's tolerance, not the newest notes

2. **Older notes landing before any scroll keep the reply in place** (R2, R5; react-virtuoso issue #1405)
   **Given** the person has come Back to a tapped reply near the top of the loaded thread and has not scrolled since
   **When** older notes are asked for and land above it
   **Then** that reply has not moved on screen, within the spec's tolerance

3. **Other ways into Love Notes still open at the newest notes** (R5; epic 13, story 4 Notes, Decision 2026-11-28)
   **Given** the person tapped a reply's box earlier
   **When** they open Love Notes from the dock instead of going Back, or sign out and anyone signs in on that device
   **Then** Love Notes opens at the newest notes

4. **No hand-written scroll code** (R4; C2)
   **Given** the finished change
   **When** the Love Notes code is read
   **Then** the thread's place is saved and restored only through Virtuoso's own settings and methods, and the list still never reads or sets its scroll position itself

## Boundaries

- Must not change: Back from a reply's question box lands on Love Notes; Back from Daily opened from the dock lands on Home.
- Must not change: the half-written note and its picture that story 13.4 keeps.
- Must not change: everything story 1 keeps (story 1, Boundaries).
- Out: keeping the thread's place across a reload, which opens at the newest notes.

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso.md, section Requirements
- story — _bmad-output/initiative-my-love/tickets/epic-backlog-fixes/tickets/story-back-from-a-reply-s-question-keeps-the-half-written-love-note.md, Notes (Decision 2026-11-30, the split)
- retrospective — _bmad-output/initiative-my-love/tickets/epic-reply-in-love-notes/epic-reply-in-love-notes-retrospective.md, finding R5 and action item 4
- epic — _bmad-output/initiative-my-love/tickets/epic-reply-in-love-notes/epic-reply-in-love-notes.md, Notes (Decision 2026-11-28, Back)
- story — _bmad-output/initiative-my-love/tickets/epic-reply-in-love-notes/tickets/story-tapping-a-reply-s-question-opens-that-day-s-reveal.md, requirement 5
- test — tests/e2e/notes/love-notes-row-heights.spec.ts
- library-bug — https://github.com/petyosi/react-virtuoso/issues/1405

## Notes

- Decision: 2026-11-30 (owner) split from story 13.4; criteria 1 and 2 are 13.4's approved requirement 3 and its #1405 check as they stood, and criterion 3 keeps 13.4's rule that only Back returns to the tapped note.
- Decision: 2026-11-30 (owner) if any test in this story still fails after Virtuoso's own settings are tried, the build stops and asks the owner; it never adds hand-written scroll code (epic Notes).
- Code: Virtuoso's handle offers `getState` and its `restoreStateFrom` prop, which the owner's input and the library docs name for saving and restoring a position. `NoteReplyBox.tsx`'s header comment says "Back returns here" and should match the result.
- Code: waits on story 13.4, which keeps Love Notes' composer while the view is closed (`App.tsx` renders Love Notes only while `currentView === 'notes'`); the thread's place is kept the same way.
- Risk: low because a wrong build reopens the thread at the newest notes, as today; no note is lost.
