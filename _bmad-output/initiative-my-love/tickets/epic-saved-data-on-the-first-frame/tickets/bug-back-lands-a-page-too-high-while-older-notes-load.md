---
id: 1
type: bug
title: "Back lands about a page too high when older notes were still loading at the tap"
parent: epic-saved-data-on-the-first-frame
covers: ["R1"]
after: []
assignee: ""
refined: true
hitl: false
risk: medium
severity: P2
---

# Back lands about a page too high when older notes were still loading at the tap

## Description

Back from a reply's question box should return Love Notes with the tapped reply on screen where it was (story 14.2). If the person taps the box while an older page of notes is still loading at the top of the thread, Back may instead land roughly one page of notes higher, so the tapped reply is off screen. The person has to scroll down to find it.

## Reproduction

1. Open Love Notes on a linked couple with more than one page of notes (a page is 50 notes), one of them a reply to a daily question.
2. Scroll up until the older-notes spinner shows at the top.
3. While the older page is still loading, tap a reply's question box on screen. Daily (or Past questions) opens.
4. Let the older page finish loading.
5. Press Back.

In a test, step 3 and 4 are made certain by holding the older-page read, tapping the box, then releasing the read.

Expected: the tapped reply is on screen where it was before the tap.
Suspected actual: the thread shows notes about one page above the tapped reply.

Not reproduced: the epic 14 retrospective found the path by reading the code (finding R1, found by three reviewers independently); no test taps during a load.

## Cause Hypothesis

At the tap, the thread's place is kept as a scroll distance from the top of the notes then loaded. The older page then lands while Love Notes is closed, adding about 50 notes above that point, so on Back the same distance from the top falls a page higher in the thread. Story 14.1 made the window longer: a page now waits for its question boxes to be read before it lands.

## Acceptance Criteria

1. **Back lands on the tapped reply after an older page lands**
   **Given** Love Notes with an older page loading at the top of the thread
   **When** the person taps a reply's question box, the older page finishes loading, and the person presses Back, from Daily and from Past questions
   **Then** the tapped reply is on screen where it was before the tap

2. **The tested Back paths still hold**
   **Given** the paths story 14.2 covers (Daily, Past questions, a reply on an older page, a note arriving while away, older notes landing before the person scrolls, and Love Notes opened from the dock at the newest notes)
   **When** they run
   **Then** each still passes

3. **Tests cover the condition found and fixed**
   **Given** the test suite
   **When** it runs
   **Then** a Playwright test that holds the older-page read, taps the box, releases the read, goes Back and checks the reply's position fails on the current code and passes on the fix

4. **Or: no change is needed, with proof**
   **Given** the test in criterion 3
   **When** it is run on the current code
   **Then** the tapped reply is already where it was, with the test's result recorded in Notes and the test kept; this supersedes 1 to 3

## Boundaries

- Must not change: how the thread looks.
- Must not change: the thread's place is kept and restored only through Virtuoso's own settings and methods; the message list never reads or sets its scroll position, and keeps no height guesses or measurements of its own (epic 14, R4 and C2; story 14.2).

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/epic-saved-data-on-the-first-frame.md (R1; a follow-up to epic 14)
- epic — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso.md, R5 and C2
- retrospective — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md, Findings R1, R6, R7 and Action items 2
- story — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/tickets/story-back-from-a-reply-s-question-returns-the-thread-to-the-tappe.md
- decision — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/adr-love-notes-thread-uses-free-react-virtuoso.md
- test — tests/e2e/notes/love-notes-back-to-reply.spec.ts

## Notes

- Decision: 2026-11-30 (owner) recorded for later and does not hold epic 14; the work starts with a test that must fail first to prove the bug is real (epic 14 retrospective, Open questions 2).
- Decision: 2026-11-30 (owner) acceptance criteria approved; nothing is fixed without a test that fails first.
- Decision: 2026-11-30 (PO) risk medium: a wrong build moves where Back lands on every path story 14.2 covers, but loses no note.
- Related, also unreproduced: a width change between the tap and Back (folding, unfolding or rotating the Duo) and pictures above the reply loading again on Back may move the reply the same way (retrospective R6 and R7, DW-618 and DW-619). The retrospective expects one fix to cover all three; they are not criteria here.
- Code: the retrospective places the kept place in `src/stores/slices/notesSlice.ts` (`noteThreadPlace`) and the tap in `src/components/love-notes/MessageList.tsx`; line numbers at `loop/integration` `5a473674`.
