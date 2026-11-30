---
id: 4
type: story
title: "Back from a reply's question keeps the half-written love note"
parent: epic-backlog-fixes
covers: ["R4"]
after: []
refined: true
hitl: false
risk: low
---

# Back from a reply's question keeps the half-written love note

## Description

Tapping a reply's question box in Love Notes opens Daily or the Past questions page, and Back returns to Love Notes (epic 9, story 9.3). Today that round trip empties the composer, text and attached picture alike, and Love Notes reopens at the newest notes; leaving through the dock empties it too. After this story, Back brings the person to Love Notes with the same half-written note and the same picture. Leaving through the dock and coming back keeps the note as well. Returning the thread to the tapped reply is story 14.2.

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

3. **The kept note sends as one note** (R4)
   **Given** a kept note, with or without its picture and with or without a reply bar
   **When** the person sends it
   **Then** it arrives in both threads as one note, with the reply's box when the bar was showing, and the composer empties as after any send

4. **Signing out drops the kept note** (R4; AGENTS.md, Known pitfalls: account state is reset in `signedOutState()`)
   **Given** a kept note
   **When** the person signs out and anyone signs in on that device
   **Then** the composer is empty and Love Notes opens at the newest notes

## Boundaries

- Must not change: the reply bar stays while the person moves around the app until the reply is sent, X is tapped or they sign out (epic 9 Notes, Decision 2026-11-28).
- Must not change: Back from a reply's question box lands on Love Notes; Back from Daily opened from the dock lands on Home.
- Must not change: Love Notes opened from the dock opens at the newest notes.
- Out: Back returning the thread to the tapped reply (story 14.2, built on story 14.1's Virtuoso list).
- Out: keeping a note across a reload, which drops it. No ticket covers that: story 13.1 (`bug-website-reloads-mid-use-on-update.md`, once backlog bug 2) stops the app reloading by itself but leaves a refresh the person makes dropping the note.

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-backlog-fixes/epic-backlog-fixes.md, R4
- retrospective — _bmad-output/initiative-my-love/tickets/epic-reply-in-love-notes/epic-reply-in-love-notes-retrospective.md, finding R5 and action item 4
- epic — _bmad-output/initiative-my-love/tickets/epic-reply-in-love-notes/epic-reply-in-love-notes.md, Notes (Decision 2026-11-28, Back; Decision 2026-11-28, reply bar)
- story — _bmad-output/initiative-my-love/tickets/epic-reply-in-love-notes/tickets/story-tapping-a-reply-s-question-opens-that-day-s-reveal.md, requirement 5

## Notes

- Code: the composer's text and picture are component state in `src/components/love-notes/MessageInput.tsx` (lines 47-49), dropped when Love Notes closes (`App.tsx` renders it only while `currentView === 'notes'`).
- Decision: 2026-11-28 (owner) answering the epic 9 retrospective's open question on R5: keep both the composer and the thread position; R5 became this story instead of a ledger entry (the thread position is story 14.2 since the 2026-11-30 split).
- Decision: 2026-11-28 (owner) the note is also kept when Love Notes is left through the dock and opened again.
- Decision: 2026-11-28 (owner) leaving Love Notes through the dock keeps the half-written note but reopens the thread at the newest notes, as iOS Messages does; only Back from a reply's question box returns to the tapped note.
- Decision: 2026-11-28 (owner) a reload drops the kept note. Its pointer to backlog bug 2 for keeping the note across a reload no longer holds: bug 2, refined 2026-11-28, puts that out of its scope.
- Decision: 2026-11-28 (PO) a backlog story rather than story 9.4, because epic 9 closes against its Done when, which this work is not part of.
- Decision: 2026-11-30 (owner) this story is split: it keeps the half-written note and picture and waits on nothing; its former requirement 3, Back returning the thread to the tapped reply, is story 14.2, which needs story 14.1's Virtuoso list. Saving the note does not need the new list, and a Virtuoso stop must not hold epic 13 back.
- Handoff: story 14.2 (epic 14) waits on this story and keeps the thread's place while Love Notes is closed the same way this story keeps the note.
- Risk: low because a wrong build loses a half-written note, as today; no sent note or pick is lost.
