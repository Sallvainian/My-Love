---
id: 9
type: bug
title: "Notes already read fade in again after Back from a reply's question"
parent:
covers: []
after: []
assignee: ""
refined: true
hitl: false
risk: low
severity: P3
---

# Notes already read fade in again after Back from a reply's question

## Description

Since story 14.2, Back from a reply's question box returns Love Notes to the tapped reply. But every note on screen then plays its entrance again, fading in and rising a little, though the person was reading those notes a moment before. Notes the person has already seen should appear at once, as they were; only a note new to the thread plays the entrance, as story 14.1's boundary says.

## Reproduction

1. Open Love Notes on a linked couple whose thread holds a reply to a daily question.
2. Tap the reply's question box. Daily (or Past questions) opens.
3. Press Back.

Actual: the thread returns to the tapped reply, and every note on screen fades in from slightly below, as if new.
Expected: the notes on screen appear at once, with no entrance.

Found by reading the code in the epic 14 retrospective (finding S1); not yet seen on screen or in a test.

## Cause Hypothesis

The message list marks every note it holds as new when it first appears on screen, and Back makes Love Notes appear afresh with the notes the person had just read, so all of them are marked new and all play the entrance. Before epic 14 any reopening did the same, but then the person landed on the newest notes; now they land on notes they were reading.

## Acceptance Criteria

1. **Notes already shown appear at once after Back**
   **Given** Love Notes showing a thread with a reply to a daily question
   **When** the person taps the reply's question box and then presses Back, from Daily and from Past questions
   **Then** the tapped reply and the notes around it are shown fully visible and in place from the first frame, with no fade or rise

2. **A note that arrived while the person was away fades in on Back**
   **Given** Love Notes with a reply to a daily question
   **When** the person taps the reply's question box, a note from the partner arrives while they are on Daily (or Past questions), and they press Back, from each
   **Then** that note plays its entrance, the New message button shows as it does today, and the notes already shown appear at once

3. **A note sent or received after Back still plays its entrance**
   **Given** the thread restored by Back, as in criterion 1
   **When** a new note arrives from the partner, or the person sends one
   **Then** that note fades in as new notes do today, and the notes already shown do not move or fade

4. **Tests cover the condition found and fixed**
   **Given** the test suite
   **When** it runs
   **Then** a Playwright test that fails while every note replays its entrance on Back, and passes on the fix, covers criteria 1, 2 and 3

5. **Or: no change is needed, with proof**
   **Given** the reproduction
   **When** it is run on the current code
   **Then** no note already shown plays its entrance, with the evidence recorded in Notes; this supersedes 1 to 4

## Boundaries

- Must not change: where Back puts the thread (story 14.2), and how the thread looks.
- Out: opening Love Notes from the dock or after a reload, which the owner's decision does not cover.

## References

- parent — none (follow-up to epic 14)
- retrospective — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md, Findings S1 and Action items 7
- story — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/tickets/story-the-love-notes-thread-runs-on-virtuoso-with-no-hand-written.md, Boundaries
- story — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/tickets/story-back-from-a-reply-s-question-returns-the-thread-to-the-tappe.md
- test — tests/e2e/notes/love-notes-back-to-reply.spec.ts

## Notes

- Decision: 2026-11-30 (owner) fix it: notes already shown must not fade in again when Back restores the thread (epic 14 retrospective, Open questions 1).
- Decision: 2026-11-30 (PO) risk low: a wrong build changes only whether notes fade in, never which notes are shown or where.
- Decision: 2026-11-30 (owner) a note that arrived while the person was on Daily or Past questions plays its entrance on Back: they have not seen it yet, story 14.1's rule is that only new notes fade in, and it matches the New message button that shows for it.
- Decision: 2026-11-30 (owner) acceptance criteria approved; the work starts with a test that must fail first.
- Code: the retrospective places the marking in `src/components/love-notes/MessageList.tsx` (the starting set of new notes) and the entrance in `src/components/love-notes/LoveNoteMessage.tsx`; line numbers at `loop/integration` `5a473674`.
