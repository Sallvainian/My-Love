---
id: 4
type: story
title: "The bell says when the partner answered an earlier day's question"
parent: epic-notification-bell
covers: ["R6"]
after: [1, 2]
refined: false
hitl: false
risk: low
---

# The bell says when the partner answered an earlier day's question

## Description

A partner can answer a question after the person's day has moved on: their clock is behind, or an answer made before midnight reached the server after it. Daily then shows the new day's question, so the person would never learn the earlier day's result is ready. After this story the bell's list gets a line for it, which opens Past questions at that day. It adds one kind of line to the list story 1 builds (epic R6); the list's rules are the epic's R1 to R4.

## Requirements

1. **A late answer adds its line** (R6)
   **Given** the person answered the question of an earlier date, and the partner had not
   **When** the partner's answer to it reaches the server after the person's date has moved past that date
   **Then** the list's New tab holds a line reading "{partner's name} answered {weekday}'s question", unread, with no exclamation mark
   **And** the bell carries its red dot, and the line arrives without a reload while the app is open

2. **One line per question** (R6)
   **Given** the partner answers two earlier questions late
   **When** the list is opened
   **Then** it holds two lines, one for each weekday

3. **A tap opens Past questions at that day** (R6, R3)
   **Given** the line is unread
   **When** the person taps it
   **Then** the list closes and the Past questions page opens at that day, showing both answers
   **And** the line moves to Old, read, and the bell's dot goes once nothing else is unread

4. **No line for today's question** (R6)
   **Given** the partner answers the question of the person's current date
   **When** the answer arrives
   **Then** no late-answer line is added

## Boundaries

- Must not change: Past questions lists only days both partners answered (epic-streak-and-partner-page R7).
- Must not change: the both-answered push for that day, which adds its own line too (story 2, Decision 2026-11-29).

## References

- epic — _bmad-output/initiative-my-love/tickets/epic-notification-bell/epic-notification-bell.md, R3 and R6
- epic — _bmad-output/initiative-my-love/tickets/epic-streak-and-partner-page/epic-streak-and-partner-page.md, R7 (Past questions)
- design — _bmad-output/initiative-my-love/ux-live-update-prompt/DESIGN.md, Notification entry
- design — _bmad-output/initiative-my-love/ux-live-update-prompt/EXPERIENCE.md, Information Architecture
- design — _bmad-output/initiative-my-love/ux-settings-page/DESIGN.md, Voice; ux-settings-page/EXPERIENCE.md, Touch Floor
- copy — _bmad-output/initiative-my-love/tickets/epic-daily-pushes-and-nudge/push-copy.md (the both-answered push)

## Notes

- Decision: 2026-11-29 (owner) a partner's answer to an earlier day's question shows only as a line in the bell, which opens Past questions; Daily shows no dot for it. This story was backlog story 9 until the bell epic was split on 2026-11-29.
- Waits on 2 because: both react to the partner's answer landing second, and story 2 settles whether that adds one line or two.
- Risk: low because a wrong build misses or misplaces one kind of line; no answer or streak changes.
