---
id: 4
type: story
title: "Back from a reply's question keeps the half-written love note and the place in the thread"
parent: epic-backlog-fixes
covers: ["R4"]
after: ["14.1"]
refined: true
hitl: false
risk: low
---

# Back from a reply's question keeps the half-written love note and the place in the thread

## Description

Tapping a reply's question box in Love Notes opens Daily or the Past questions page, and Back returns to Love Notes (epic 9, story 9.3). Today that round trip empties the composer, text and attached picture alike, and Love Notes reopens at the newest notes; leaving through the dock empties it too. After this story, Back brings the person to Love Notes as they left it: the same half-written note, the same picture, and the thread at the note whose box they tapped. Leaving through the dock and coming back keeps the note as well.

## Requirements

1. **The half-written text is kept** (R4; epic 9 retrospective finding R5, action 4)
   **Given** a note is half-typed in the composer
   **When** the person taps a reply's question box, then goes Back from Daily or from the Past questions page
   **Then** the composer shows the same text
   **And** it does the same when they leave Love Notes through the dock and come back to it

2. **The attached picture is kept** (R4; epic 9 retrospective finding R5, action 4)
   **Given** a picture is attached in the composer, with or without text
   **When** the person taps a reply's question box, then goes Back, or leaves Love Notes through the dock and comes back
   **Then** the same picture is still attached, with its preview, and the text with it

3. **The thread returns to where the box was tapped** (R4; epic 9 retrospective finding R5, action 4)
   **Given** the person has scrolled up so that an older reply's box is on screen
   **When** they tap that box, then go Back
   **Then** that reply is on screen where it was, not the newest notes
   **And** when older notes are asked for and land right after, before the person scrolls, that reply has not moved on screen (react-virtuoso issue #1405)

4. **The kept note sends as one note** (R4)
   **Given** a kept note, with or without its picture and with or without a reply bar
   **When** the person sends it
   **Then** it arrives in both threads as one note, with the reply's box when the bar was showing, and the composer empties as after any send

5. **Signing out drops the kept note** (R4; AGENTS.md, Known pitfalls: account state is reset in `signedOutState()`)
   **Given** a kept note
   **When** the person signs out and anyone signs in on that device
   **Then** the composer is empty and Love Notes opens at the newest notes

## Boundaries

- Must not change: the reply bar stays while the person moves around the app until the reply is sent, X is tapped or they sign out (epic 9 Notes, Decision 2026-11-28).
- Must not change: Back from a reply's question box lands on Love Notes; Back from Daily opened from the dock lands on Home.
- Must not change: Love Notes opened from the dock opens at the newest notes; only a return through Back from a question box goes back to the tapped note.
- Out: keeping a note across a reload, which drops it. No ticket covers that: story 13.1 (`bug-website-reloads-mid-use-on-update.md`, once backlog bug 2) stops the app reloading by itself but leaves a refresh the person makes dropping the note.

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-backlog-fixes/epic-backlog-fixes.md, R4
- retrospective — _bmad-output/initiative-my-love/tickets/epic-reply-in-love-notes/epic-reply-in-love-notes-retrospective.md, finding R5 and action item 4 (on PR #540's branch, `chore/loop-20261128-192526-3bba`)
- epic — _bmad-output/initiative-my-love/tickets/epic-reply-in-love-notes/epic-reply-in-love-notes.md, Notes (Decision 2026-11-28, Back; Decision 2026-11-28, reply bar)
- story — _bmad-output/initiative-my-love/tickets/epic-reply-in-love-notes/tickets/story-tapping-a-reply-s-question-opens-that-day-s-reveal.md, requirement 5
- library-bug — https://github.com/petyosi/react-virtuoso/issues/1405

## Notes

- Code: the composer's text and picture are component state in `src/components/love-notes/MessageInput.tsx` (lines 46-49), dropped when Love Notes closes (`App.tsx` renders it only while `currentView === 'notes'`); `NoteReplyBox.tsx`'s header comment says "Back returns here" and should match the result.
- Decision: 2026-11-28 (owner) answering the epic 9 retrospective's open question on R5: keep both the composer and the thread position; R5 became this story instead of a ledger entry.
- Decision: 2026-11-28 (owner) the note is also kept when Love Notes is left through the dock and opened again.
- Decision: 2026-11-28 (owner) leaving Love Notes through the dock keeps the half-written note but reopens the thread at the newest notes, as iOS Messages does; only Back from a reply's question box returns to the tapped note.
- Decision: 2026-11-28 (owner) a reload drops the kept note. Its pointer to backlog bug 2 for keeping the note across a reload no longer holds: bug 2, refined 2026-11-28, puts that out of its scope.
- Decision: 2026-11-28 (PO) a backlog story rather than story 9.4, because epic 9 closes against its Done when, which this work is not part of.
- Code: requirement 3 returns the thread to the tapped reply on the Virtuoso list story 14.1 builds, through Virtuoso's own saved position, never hand-written scroll code (epic 13 Notes, Decision 2026-11-30).
- Decision: 2026-11-30 (owner) requirement 3 carries the #1405 check, older notes landing before any scroll, because this Back is the first path that reaches it (epic 14 Notes); if the check fails with Virtuoso's own settings, the build stops and asks the owner rather than adding hand-written scroll code.
- Risk: low because a wrong build loses a half-written note, as today; no sent note or pick is lost.
