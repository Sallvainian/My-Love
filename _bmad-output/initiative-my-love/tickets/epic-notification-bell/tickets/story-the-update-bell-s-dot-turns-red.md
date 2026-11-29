---
id: 5
type: story
title: "The update bell's dot turns red"
parent: epic-notification-bell
covers: ["R2"]
after: []
refined: true
hitl: false
risk: low
---

# The update bell's dot turns red

## Description

The header bell's dot, which today shows in the fill pink while a live update waits in the iPhone app, turns the app's danger red. This story began as "the dock shows unread counts" and then as red dots on the dock; on 2026-11-29 the owner moved every notification into the bell (epic 12, Every Notification in the Bell) and dropped the dock's dots, so what is left here is the bell dot's colour, the red every later bell dot uses. It is the epic's first story: story 1 waits on it.

## Requirements

1. **The update bell's dot is red** (owner 2026-11-29, decision 3)
   **Given** a live update is ready in the iPhone app
   **When** the bell shows its dot
   **Then** the dot is the app's danger red, not the fill pink
   **And** its size, place, ring, and when it shows and clears are unchanged

## Boundaries

- Must not change: when the bell's dot shows and clears (ux-live-update-prompt/EXPERIENCE.md, the Bell dot row); only its colour changes.
- Must not change: no dock button carries a dot or a number.
- Out: the bell's other notifications and their dots (stories 1 to 4 of this epic), and the Daily flame (story 13.3, once backlog story 8).

## References

- design — _bmad-output/initiative-my-love/ux-live-update-prompt/DESIGN.md, Colors (Danger) and Bell dot
- design — _bmad-output/initiative-my-love/ux-live-update-prompt/EXPERIENCE.md, the Bell dot row
- design — _bmad-output/initiative-my-love/ux-live-update-prompt/mockups/key-live-update.html, the bell frames; the mock-up still draws the dot pink, and DESIGN.md, which wins over it, makes it red
- ledger — _bmad-output/initiative-my-love/deferred-work-archive.md, DW-327 (closed into this story 2026-11-02)

## Notes

- Decision: 2026-11-29 (owner) the story is rewritten from "unread counts on the dock" to red dots and a stateful Daily flame: Mood is no longer in the dock and no button shows a number. Stories 4, 7 and 8 cite these six decisions of that day by number:
  1. Love Notes: a red dot (the app's danger red, not the accent pink) while a note from the partner arrived after the person last opened Love Notes; it clears on opening Love Notes, on every device, through the server's last opening.
  2. Daily: a red dot while the person has not answered today's question (it stays when Daily is opened without answering and goes once they answer, an answer waiting to send offline included), and also when the partner answers after them, until the person opens Daily. Both reasons are shared across devices, so the partner-answer "seen" state is kept per account on the server.
  3. The update bell's dot turns the same red.
  4. The dock's Daily flame: as today while the day is not done; a filled orange flame for the rest of the day once both have answered; a filled blue flame while the streak is frozen, which the server sets only once both partners' dates have passed a day without both picks and which lasts until both answer again; plain when the couple has no streak at all (0 days held). The colour shows even while Daily is the selected view.
  5. The Daily page's streak chip and the Partner page's streak card show a blue flame instead of the snowflake.
  6. No dots and a plain flame with no partner linked; the "not answered" dot returns at midnight for the new question.
- Decision: 2026-11-29 (owner) supersedes decisions 1 and 2 and the dot half of decision 6: the dock carries no dots, and the reminder to answer today's question is a pinned line in the bell. Every notification is a line in the header's bell (epic 12, Every Notification in the Bell), and the Daily flame shows whether the person has answered (story 8). Story 7 (Daily's dot) is dropped.
- Source conflict: ux-live-update-prompt/DESIGN.md made the bell's dot the fill pink and listed "Colour the toast, the entry or the dot red" as a Don't — decision 3 makes it red.
- Decision: 2026-11-29 (owner) decision 3 settles the conflict above, and DESIGN.md was amended to match the same day (owner's request).
- Decision: 2026-11-29 (owner) the story moves from the backlog into epic 12 as its first story, id 5 (ids are never reused), so story 1's wait on it is pinned; it was backlog story 4.
- Risk: low because a wrong build only shows the wrong colour.
