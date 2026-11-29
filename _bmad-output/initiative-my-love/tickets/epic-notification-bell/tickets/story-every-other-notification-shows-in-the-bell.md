---
id: 2
type: story
title: "Every other notification shows in the bell"
parent: epic-notification-bell
covers: ["R2", "R3"]
after: [1]
refined: false
hitl: false
risk: low
---

# Every other notification shows in the bell

## Description

Story 1 builds the list with love notes; this story adds every other kind the person can get a notification for (epic R2), each worded after its push and each read by a tap or a visit to the place it points to (epic R3).

## Requirements

1. **Each kind adds its line** (R2)
   **Given** the person is on any view
   **When** one of these happens
   **Then** New gets its line, unread, without a reload, and a tap opens its place:

   | When | Line | A tap opens |
   |---|---|---|
   | the partner adds a photo | "{partner} added a photo", or "{partner} added {n} photos" while several are unread (story 1's grouping) | Photos |
   | someone sends the person a partner request | "{name} sent you a partner request" ("Someone" with no name) | Partner |
   | the person's request is accepted | "{partner} accepted your partner request" | Partner |
   | the partner adds an event or an anniversary | "{partner} added an event: {title}" or "{partner} added an anniversary: {title}" | Home |
   | a date reminder falls due at 9:00 | the reminder's own text ("In a week: {name}", "Tomorrow: {name}", …) | Home |
   | the partner nudges the person, at the moment the push is sent (a held nudge when its hold ends) | "{partner} nudged you" | Daily |
   | both partners have answered a question | "You both answered today's question", or "You both answered {weekday}'s question" when it was an earlier date than the person's current one | Daily |

2. **A visit by any route reads that kind** (R3)
   **Given** unread lines of a kind
   **When** the person opens that kind's place from the dock or a push without touching the bell
   **Then** that kind's lines move to Old, read; lines of other kinds stay unread
   **And** date lines (a date added, a date reminder) are the exception: only a tap reads them, never opening Home

5. **A line too wide for the screen wraps** (R1)
   **Given** an event or anniversary with a title too long for one line at the screen's width
   **When** the list opens
   **Then** that line wraps onto a second line, and no line is cut short

3. **Date reminders on every device** (R2)
   **Given** a date reminder falls due
   **When** 9:00 on the person's clock passes
   **Then** its line is on every device of the person's, the website included, even where no local reminder is scheduled

4. **A partner request with no partner linked** (R2)
   **Given** the account has no partner linked
   **When** someone sends it a partner request
   **Then** its line shows, the one kind that can show with no partner

## Boundaries

- Must not change: every push, its wording, its timing and its Settings switch.
- Must not change: the 8 PM reminder adds no line (epic Notes); the pinned Daily line is story 3.
- Out: a line for a mood or for Poke, Kiss or Fart, which epic 10 removes.

## References

- epic — _bmad-output/initiative-my-love/tickets/epic-notification-bell/epic-notification-bell.md, Requirements and Notes
- design — _bmad-output/initiative-my-love/ux-live-update-prompt/DESIGN.md, Bell button, Bell dot, Notifications drop-down, Notification entry
- design — _bmad-output/initiative-my-love/ux-live-update-prompt/EXPERIENCE.md, Information Architecture
- design — _bmad-output/initiative-my-love/ux-settings-page/DESIGN.md, Voice; ux-settings-page/EXPERIENCE.md, Touch Floor
- copy — _bmad-output/initiative-my-love/tickets/epic-daily-pushes-and-nudge/push-copy.md (the daily pushes' wording)
- architecture — _bmad-output/initiative-my-love/architecture-daily-question/architecture-daily-question.md, AD-10 (pushes start from a row insert), AD-17 (held nudges)

## Notes

- Code: the push wording the lines follow is in `supabase/functions/send-push/payload.ts`; the date reminders are scheduled on the device by `src/services/dateReminders.ts`, so the server has no row for one today.
- Decision: 2026-11-29 (owner) a line shows whatever the person's push switch for its kind says: pushes and lines are separate.
- Decision: 2026-11-29 (owner) a partner's late answer adds two lines, as they are two notifications: story 4's line and the both-answered line.
- Decision: 2026-11-29 (owner) the both-answered line says "today's" when the question is the person's current date, and the weekday ("You both answered Monday's question") when it was an earlier date, as when the partner answered after the person's midnight.
- Decision: 2026-11-29 (owner) photos group as love notes do (story 1): unread photos from the partner join one line in New that counts them, which moves to Old as it stands when read; later photos start a new line.
- Decision: 2026-11-29 (owner) only a tap reads a date line (a date added, a date reminder); opening Home never does, since the app starts there.
- Decision: 2026-11-29 (owner) a line wider than the screen, such as an event with a long title, wraps onto a second line; every other line stays on one.
- Risk: low because a wrong build misses or misplaces one kind of line; the pushes do not change.
