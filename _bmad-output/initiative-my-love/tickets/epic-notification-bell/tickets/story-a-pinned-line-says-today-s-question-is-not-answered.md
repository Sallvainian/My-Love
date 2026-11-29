---
id: 3
type: story
title: "A pinned line says today's question is not answered"
parent: epic-notification-bell
covers: ["R5"]
after: [1, "13.3"]
refined: true
hitl: false
risk: low
---

# A pinned line says today's question is not answered

## Description

The bell nudges the person to answer: while today's question waits for their answer, a line pinned at the top of New says so and keeps the bell's red dot on, until they answer (epic R5).

## Requirements

1. **It appears at midnight** (R5)
   **Given** the person has a partner linked
   **When** their midnight passes and the new question begins
   **Then** "You haven't answered today's question" is pinned at the top of New with a red dot, the bell carries its red dot, and no push is sent

2. **Tapping keeps it** (R5)
   **Given** the pinned line
   **When** the person taps it, or opens Daily, without answering
   **Then** Daily opens, and the line and both dots stay

3. **Answering removes it** (R5)
   **Given** the pinned line
   **When** the person answers today's question, online or offline with the answer waiting to send
   **Then** the line and its dot go at once on that device, and on the others once their page is refreshed; it never moves to Old

4. **A missed day rolls over** (R5)
   **Given** the person did not answer before their midnight
   **When** the new question begins
   **Then** the same one line stands for the new question; there is never a second

5. **No partner, no line** (R5)
   **Given** the account has no partner linked
   **When** the list opens
   **Then** there is no pinned line

## Boundaries

- Must not change: the 8 PM reminder push, which still goes only to whoever has not answered and opens Daily, and adds no line.
- Must not change: Daily's flame on the dock (story 13.3, once backlog story 8).

## References

- epic — _bmad-output/initiative-my-love/tickets/epic-notification-bell/epic-notification-bell.md, Requirements and Notes
- design — _bmad-output/initiative-my-love/ux-live-update-prompt/DESIGN.md, Bell button, Bell dot, Notifications drop-down, Notification entry
- design — _bmad-output/initiative-my-love/ux-live-update-prompt/EXPERIENCE.md, Information Architecture
- design — _bmad-output/initiative-my-love/ux-settings-page/DESIGN.md, Voice; ux-settings-page/EXPERIENCE.md, Touch Floor
- architecture — _bmad-output/initiative-my-love/architecture-daily-question/architecture-daily-question.md, AD-3 (each user's zone), AD-12 (the offline pick queue)

## Notes

- Code: Daily's re-read at the device's midnight (`useDailyDayRereads`) mounts only on Daily today, so the line needs a midnight check on every view, which story 13.3 adds for the dock's flame.
- Waits on 13.3 because: story 13.3 adds that re-read at the person's midnight on every view; this line reuses it rather than adding a second one.
- Risk: low because a wrong build shows or hides one reminder line; no answer changes.
