---
id: 9
type: story
title: "The bell says when the partner answered an earlier day's question, on the website too"
parent:
covers: []
after: [4]
refined: false
hitl: false
risk: medium
---

# The bell says when the partner answered an earlier day's question, on the website too

## Description

A partner can answer a question after the person's day has moved on: their clock is behind, or an answer made before midnight reached the server after it. Daily then shows the new day's question, so the person would never learn the earlier day's result is ready. After this story the header's bell holds a history of notifications. A new one is a line, "{partner} answered {Weekday}'s question", with a red dot marking it unread, and the bell carries a red dot while any line is unread. A tap on the line opens Past questions and marks it read; the line stays, so the history can be looked back on. The website gets the bell too; until now only the iPhone app had it.

## Requirements

1. **The notice appears in the bell** (owner 2026-11-29)
   **Given** the person answered the question of an earlier date, and the partner had not
   **When** the partner's answer to it reaches the server after the person's date has moved past that date
   **Then** the bell's list holds a line reading "{partner's name} answered {weekday}'s question", with no exclamation mark, and a red dot on the line marks it unread
   **And** the bell carries the red dot (story 4) while any line is unread
   **And** both appear without a reload while the app is open, and are there when it starts

2. **Opening the list reads nothing** (owner 2026-11-29)
   **Given** an unread line
   **When** the person opens the bell's list and closes it again without tapping the line
   **Then** the line's dot and the bell's dot both stay

3. **A tap opens Past questions and marks the line read** (owner 2026-11-29)
   **Given** an unread line
   **When** the person taps it
   **Then** the list closes and the Past questions page opens, showing that day with both answers
   **And** the line's dot goes, and the bell's dot goes once no line is unread
   **And** the line stays in the list, read, so the person can look back at it

4. **The website has the bell** (owner 2026-11-29)
   **Given** the person is on the website or the Home Screen web app
   **When** a view with the app header is on screen
   **Then** the bell sits in the header's top-left spot, as in the iPhone app, and lists the same entries
   **And** "Update now" still shows only in the iPhone app

5. **No partner, no notice; sign-out drops it** (owner 2026-11-29, decision 6; AGENTS.md, Known pitfalls: sign-out resets every piece of account state)
   **Given** no partner is linked, or the person signs out and another account signs in on that device
   **When** the bell is opened
   **Then** it holds no line from another pairing or account

## Boundaries

- Must not change: "Update now", its dialog and the update toasts; on the iPhone app the bell's list may now hold both kinds.
- Must not change: Past questions lists only days both partners answered (epic-streak-and-partner-page R7).
- Must not change: the pushes for a partner's answer.
- Out: the Daily flame (story 8). The dock carries no dots (owner 2026-11-29).

## References

- design — _bmad-output/initiative-my-love/ux-live-update-prompt/DESIGN.md, Bell dot, Notifications drop-down, Notification entry
- design — _bmad-output/initiative-my-love/ux-live-update-prompt/EXPERIENCE.md, Information Architecture and Other kinds of entries
- epic — _bmad-output/initiative-my-love/tickets/epic-streak-and-partner-page/epic-streak-and-partner-page.md, R7 (Past questions)

## Notes

- Code: the bell (`Navigation/NotificationsBell.tsx`) renders only under `Capacitor.isNativePlatform()`; the website keeps an empty span in that spot. It went native-only because its one entry, "Update now", exists only in the iPhone app (live-update story, R10).
- Decision: 2026-11-29 (owner) a partner's answer to an earlier day's question shows only as a line in the bell, which opens Past questions; the website gets the bell; the text has no exclamation mark.
- Decision: 2026-11-29 (owner) the bell's list is a notification history. A new notification is a line with a red dot; the bell has a red dot while any line is unread, and opening the list keeps both. Tapping a line opens where the notification came from (a love note opens Love Notes), clears that line's dot and, with nothing else unread, the bell's; the line itself stays.
- Source conflict: ux-live-update-prompt/DESIGN.md, Notification entry ("No chevron, no time stamp, no unread mark"), and EXPERIENCE.md ("Update now" leaves the list once the update is applied) — the owner's history model above.
- Decision: 2026-11-29 (owner) a line names the partner, as the rest of the app does ("Waiting on {partner}"), rather than "Your partner".
- Decision: 2026-11-29 (owner) one line per answered question, so two late answers give two lines.
- Decision: 2026-11-29 (owner) everything the person can get a notification for goes in the list; it is the one place to see them all. Today's push kinds: a love note, a photo, a partner request and its acceptance, a date added, the daily reminder, a nudge and both partners having answered, plus the 9:00 date reminders.
- Decision: 2026-11-29 (owner) the dock carries no dots; the bell is where every notification shows, and the Daily flame (story 8) shows whether the person has answered. Stories 4 and 7's dock dots are gone (7 dropped, 4 kept for the bell dot's red).
- Decision: 2026-11-29 (owner) the Daily flame stays as story 8 is written (filled orange once both have answered, filled blue while frozen); the dock carries no dot.
- Decision: 2026-11-29 (owner) an unanswered question is not a history line. One line, pinned at the top of the list, reads "You haven't answered today's question" with its red dot, which keeps the bell's dot on, while the person has not answered the question of their current date. Tapping it opens Daily; it does not go when tapped or when the list is opened. It goes, line and dot, once they answer, an answer waiting to send offline included. An unanswered day is simply missed: at midnight the same line stands for the new day's question.
- Decision: 2026-11-29 (owner) the pinned line appears at the person's midnight, when the new question begins, with no push. The 8 PM daily reminder push (sent only to whoever has not answered) stays as it is and opens Daily.
- Decision: 2026-11-29 (owner) the 8 PM reminder adds no history line of its own; the pinned line already says the same.
- Decision: 2026-11-29 (owner) opening Love Notes from the dock clears the red dot on every unread love-note line in the bell; the lines stay.
- Decision: 2026-11-29 (owner) the same holds for every kind: opening the place a notification points to, by any route, clears that kind's dots (Photos for a photo line, Home for a date added, and so on); the pinned Daily line still goes only when the question is answered.
- Decision: 2026-11-29 (owner) no separate UX design: whoever plans the story that builds the list designs its look (the unread dot on a line, the pinned Daily line, whether lines show a time, the empty list) to match the rest of the app as closely as it can, starting from ux-live-update-prompt/DESIGN.md and ux-settings-page/DESIGN.md.
- Unknown: this story covers a whole notification centre (every push kind, a history kept per account on the server, read state, the bell on the website); it is to be split into smaller stories before it is built.
- Decision: 2026-11-29 (owner) "Update now" keeps its own rule: it leaves the list once the update is applied and never becomes a history line.
- Decision: 2026-11-29 (owner) the history keeps the last 50 lines.
- Decision: 2026-11-29 (owner) the list opens with two tabs at the top, New and Old: New holds the unread lines (the pinned Daily line at its top, and "Update now" while it waits), Old the read ones, so New never fills with history. A line moves from New to Old when it is read. The list opens on New.
- Decision: 2026-11-29 (owner) the 50-line limit counts only the read lines in Old, oldest dropped first; an unread line is never dropped before it is read.
- Decision: 2026-11-29 (owner, on the PO's sketch) the New and Old tabs sit close together and centred at the top of the list, and every line stays on one line, never wrapping; a line too long to fit is cut short.
- Decision: 2026-11-29 (owner) reading a line on one device marks it read on every device; another device that sits open shows it read once its page is refreshed, as the dots did.
- Risk: medium because it brings the bell to the website's header and adds a shared notice; a wrong build could miss a late answer or keep a notice that never clears.
