---
id: 9
type: bug
title: "Love Notes shows its notes late and fades them in when it opens"
parent:
covers: []
after: []
assignee: ""
refined: true
hitl: false
risk: medium
severity: P3
---

# Love Notes shows its notes late and fades them in when it opens

## Description

When Love Notes opens, its notes should be on screen at once, fully visible and in place, as in other messaging apps: no empty moment, no spinner, and no fade. Today every note plays its entrance, fading in and rising a little, each time Love Notes opens. Since story 14.2 that includes Back from a reply's question, which returns the person to notes they were reading a moment before. The only notes that animate in are notes that arrive while Love Notes is open, and, on Back, a note that arrived while the person was on Daily or Past questions.

## Reproduction

For each way in: from the dock, on Back from a reply's question box (from Daily and from Past questions), and by reloading the page while on Love Notes.

1. Sign in on a linked couple whose thread holds notes, one of them a reply to a daily question, and open Love Notes once so its saved copy exists.
2. Open Love Notes that way.

Actual: every note on screen fades in from slightly below. Found by reading the code in the epic 14 retrospective (finding S1); seen in CI, where a Back test failed while a row was still in its entrance until `e0c078a1` made it wait. Notes scrolled into view after opening fade in too (the same evidence). The first time Love Notes opens after a page load, its code is fetched and the app shows a full-screen spinner meanwhile. UNVERIFIED: whether Love Notes' own spinner or an empty list shows before the notes on any way in.
Expected: from the first frame in which Love Notes is on screen, its notes are there, fully visible and in place.

## Cause Hypothesis

- The fade: the message list marks every note it holds as new when it first appears on screen, so each opening plays every note's entrance.
- The empty moment: Love Notes' own code is fetched the first time it opens, behind a full-screen spinner, and after a reload the saved copy of the thread is read only after the screen is first drawn, so the list may also briefly show nothing or its own spinner (unconfirmed).

## Acceptance Criteria

1. **Notes are fully visible from the first frame, from the dock**
   **Given** a linked couple with notes, signed in, on another view, with the thread's saved copy on the device
   **When** the person taps Love Notes in the dock, both the first time since the page loaded and again later
   **Then** every frame from that moment until the notes show is either the previous screen or Love Notes with its notes fully visible and in place: no empty list, no spinner, no loading screen, and no fade or rise, with the newest notes shown

2. **Notes are fully visible from the first frame, on Back**
   **Given** Love Notes showing a reply to a daily question
   **When** the person taps the reply's question box and presses Back, from Daily and from Past questions
   **Then** from the Back press, every frame from that moment until the notes show is either the previous screen or Love Notes with its notes fully visible and in place: no empty list, no spinner, no loading screen, and no fade or rise, with the tapped reply and the notes around it shown

3. **Notes are fully visible from the first frame, after a reload**
   **Given** Love Notes open with notes, and its saved copy on the device
   **When** the person reloads the page online, and again with the thread's reads failing as when offline
   **Then** from the reload, once the app's start-up has finished, every frame from that moment until the notes show is either the previous screen or Love Notes with its notes fully visible and in place: no empty list, no spinner, no loading screen, and no fade or rise, with the newest notes shown

4. **A note that arrived while the person was away fades in on Back**
   **Given** Love Notes with a reply to a daily question
   **When** the person taps the reply's question box, a note from the partner arrives while they are on Daily (or Past questions), and they press Back, from each
   **Then** that note plays its entrance, the New message button shows as it does today, and every other note appears at once

5. **A note that arrives while Love Notes is open still fades in**
   **Given** Love Notes open, reached each way in criteria 1 to 3
   **When** a new note arrives from the partner, or the person sends one
   **Then** that note fades in as new notes do today, and the notes already shown do not fade or rise again

6. **Notes scrolled into view never fade in**
   **Given** Love Notes open, reached each way in criteria 1 to 3
   **When** the person scrolls up and down through notes already loaded, and through an older page once it lands
   **Then** each note comes into view fully visible, with no fade or rise

7. **Tests cover the condition found and fixed**
   **Given** the test suite
   **When** it runs
   **Then** Playwright tests check, on each way in (the dock the first time and later, Back from Daily and from Past questions, a reload online, and a reload online with the thread's reads aborted before going offline, since the test server has no service worker for a reload while offline), that no frame from the action until the notes show is blank, a spinner or a fade, and cover criteria 4 to 6
   **And** each of those tests saves a screenshot (`page.screenshot()` into `test-results/`) of the first frame Love Notes shows on each way in, and the review opens every one and checks the notes are fully visible and in place
   **And** each of those checks fails on the current code where the defect shows, and passes on the fix

8. **Or: no change is needed, with proof**
   **Given** the reproduction
   **When** it is run on the current code
   **Then** on every way in the notes are already fully visible from the first frame, with the evidence recorded in Notes; this supersedes 1 to 7

## Boundaries

- Out: the app's start-up screen after a reload, and Love Notes' spinner when no notes are saved on the device yet.

- Must not change: where Love Notes opens (the newest notes from the dock and after a reload, the tapped reply on Back, story 14.2), and how the thread looks once shown.
- Must not change: an older page loaded by scrolling up lands without a fade, as today.
- Must not change: the spinner while an older page loads at the top of the thread.

## References

- parent — none (follow-up to epic 14)
- retrospective — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md, Findings S1 and Action items 7
- epic — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso.md, Notes (Decision 2026-11-30, the closure)
- story — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/tickets/story-the-love-notes-thread-runs-on-virtuoso-with-no-hand-written.md, Boundaries
- test — tests/e2e/notes/love-notes-reply-open.spec.ts, header (how an offline reload is tested)
- story — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/tickets/story-back-from-a-reply-s-question-returns-the-thread-to-the-tappe.md
- test — tests/e2e/notes/love-notes-back-to-reply.spec.ts

## Notes

- Decision: 2026-11-30 (owner) fix it: notes already shown must not fade in again when Back restores the thread (epic 14 retrospective, Open questions 1).
- Decision: 2026-11-30 (owner) a note that arrived while the person was on Daily or Past questions plays its entrance on Back: they have not seen it yet, story 14.1's rule is that only new notes fade in, and it matches the New message button that shows for it.
- Decision: 2026-11-30 (owner) widened: Love Notes shows its notes at once whenever it opens, from the dock, on Back or after a reload, with no empty moment and no fade, like other messaging apps; only notes arriving while it is open animate in, plus the Back case above. Tests check the notes are fully visible from the first frame on each way in. Declined: limiting the fix to Back.
- Decision: 2026-11-30 (owner) acceptance criteria approved; the work starts with a test that must fail first.
- Decision: 2026-11-30 (PO) risk medium after widening: the fix may change how Love Notes loads its code and its saved copy on every opening, so a wrong build could show an empty or out-of-date thread; no note is lost.
- Decision: 2026-11-30 (owner) a spinner is fine only when something genuinely has to load: notes already saved on the device show at once, with no spinner, empty moment or fade; with no notes saved on the device yet (the first sign-in there, or right after a sign-out), Love Notes may show its spinner until the server answers.
- Decision: 2026-11-30 (owner) after a reload, only what Love Notes shows counts; the app's own start-up screen (the sign-in check) is a real load and stays out of this bug.
- Decision: 2026-11-30 (owner) the widened criteria are approved.
- Code: the retrospective places the marking in `src/components/love-notes/MessageList.tsx` (the starting set of new notes, lines 303-307) and the entrance in `src/components/love-notes/LoveNoteMessage.tsx:309`; Love Notes is a lazy view behind a full-screen spinner in `src/App.tsx:1061`, and the saved copy is read in `fetchNotes` in `src/stores/slices/notesSlice.ts`; line numbers at `loop/integration` `5a473674`.
