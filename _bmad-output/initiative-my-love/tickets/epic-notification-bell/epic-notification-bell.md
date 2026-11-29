---
type: epic
title: "Every Notification in the Bell"
parent: initiative-my-love
covers: []
sources: ["_bmad-output/initiative-my-love/tickets/epic-notification-bell/tickets/story-the-bell-says-when-the-partner-answered-an-earlier-day-s-que.md"]
companions: ["_bmad-output/initiative-my-love/ux-live-update-prompt/DESIGN.md", "_bmad-output/initiative-my-love/ux-live-update-prompt/EXPERIENCE.md"]
after: []
refined: true
risk: medium
status: done
---

# Every Notification in the Bell

## Description

The header's bell becomes the one place to see every notification, on the website as well as in the iPhone app. Each notification is a line naming the partner; an unread line and the bell carry a red dot, and a read line moves from New to Old, where the last 50 stay as history. A pinned line says while today's question is not answered, and a partner's late answer to an earlier day's question gets its own line. It replaced backlog story 4's dots on the dock (owner, 2026-11-29): the dock carries none, and the Daily flame is story 13.3 (epic-backlog-fixes, once backlog story 8).

## Outcome

Partners see everything the app told them in one list, with what is new marked, and are nudged to answer the day's question. Signal: a two-partner Playwright spec shows a love note's line arriving unread on the website and turning read on both devices once Love Notes is opened.

## Requirements

R1 (owner 2026-11-29): The header's bell shows on the website and the Home Screen web app as in the iPhone app. A tap opens its list, with New and Old tabs close together and centred at the top, opening on New. Every line stays on one line, never cut: the list widens to fit its longest line, and only a line wider than the screen wraps. "Update now" stays iPhone-only and keeps its rule, leaving the list once the update is applied. Met when the bell, both tabs and an unbroken line show on the website and in the iPhone app.

R2 (owner 2026-11-29): Everything the person can get a notification for is a line naming the partner: a love note, a photo, a partner request and its acceptance, a date added, the 9:00 date reminders, a nudge and both partners having answered. Unread love notes, and unread photos, from the partner join one line that counts them; each read batch stays its own line in Old. A new line is unread, with a red dot on it, and the bell carries the red dot (story 5) while any line is unread; a line arrives without a reload while the app is open. Met when each kind adds its line, unread.

R3 (owner 2026-11-29): Opening the list reads nothing. Tapping a line opens where it came from (a love note opens Love Notes), clears its dot and moves it to Old, and the bell's dot goes once nothing is unread. Opening that place by any route, the dock included, reads every line of that kind, except date lines, which only a tap reads. Reading on one device reads on every device; one left open shows it once its page is refreshed. Met when a tap, and a visit through the dock, each turn lines read on both devices.

R4 (owner 2026-11-29): The history is kept per account on the server. Old keeps the last 50 read lines, the oldest dropped first; an unread line is never dropped. No line from another pairing or account shows, and sign-out leaves none on the device. Met when a 51st read line drops the oldest and an unread line survives.

R5 (owner 2026-11-29): While the person has not answered the question of their own current date, one line pinned at the top of New reads "You haven't answered today's question", with its red dot, which keeps the bell's dot on. It appears at the person's midnight with no push; tapping it opens Daily but does not clear it; it goes, line and dot, once they answer, an answer waiting to send offline included. An unanswered day is simply missed, and at midnight the line stands for the new question. Met when the line shows at midnight, stays through a tap, and goes on an answer.

R6 (owner 2026-11-29): A partner's answer to the question of a date the person has moved past, which the person answered, is a line, "{partner} answered {weekday}'s question", one per question; a tap opens Past questions at that day. Met when a late answer from a partner whose clock is behind adds the line and its tap shows that day's reveal.

## Constraints

- Every push starts from a row insert (architecture AD-10); a line in the history follows the same insert, so a notification and its line never disagree.
- Lines name the partner, as the rest of the app does ("Waiting on {partner}"), and carry no exclamation mark (ux-settings-page/DESIGN.md, Voice).

## Done when

- The bell and its New and Old list show on the website and in the iPhone app.
- Each notification kind adds an unread line, live, that turns read on every device on a tap or a visit to its place.
- Old keeps the last 50 read lines and never drops an unread one.
- The pinned line shows while today's question is unanswered and goes on an answer.
- A partner's late answer adds its line, which opens Past questions at that day.

## Boundaries

- Must not change: the pushes themselves, their wording, timing and Settings switches; the 8 PM reminder adds no line of its own.
- Must not change: the dock carries no dot or number; the Daily flame is story 13.3 (epic-backlog-fixes, once backlog story 8).
- Out: a line for a mood or for Poke, Kiss or Fart, which epic 10 removes.

## References

- parent — _bmad-output/initiative-my-love/initiative-my-love.md, section Notes (Decision 2026-11-29)
- design — _bmad-output/initiative-my-love/ux-live-update-prompt/DESIGN.md, Bell button, Bell dot, Notifications drop-down, Notification entry
- design — _bmad-output/initiative-my-love/ux-live-update-prompt/EXPERIENCE.md, Information Architecture and Other kinds of entries
- design — _bmad-output/initiative-my-love/ux-settings-page/DESIGN.md, Voice
- architecture — _bmad-output/initiative-my-love/architecture-daily-question/architecture-daily-question.md, AD-10 (pushes start from a row insert)
- epic — _bmad-output/initiative-my-love/tickets/epic-streak-and-partner-page/epic-streak-and-partner-page.md, R7 (Past questions)

## Notes

- Code (before this epic): the bell (`Navigation/NotificationsBell.tsx`) rendered only under `Capacitor.isNativePlatform()`; the website kept an empty span in that spot. It went iPhone-only because its one entry, "Update now", exists only there.
- Decision: 2026-11-29 (owner) a partner's answer to an earlier day's question shows only as a line in the bell, which opens Past questions; the website gets the bell; the text has no exclamation mark.
- Decision: 2026-11-29 (owner) the bell's list is a notification history. A new notification is a line with a red dot; the bell has a red dot while any line is unread, and opening the list keeps both. Tapping a line opens where the notification came from (a love note opens Love Notes), clears that line's dot and, with nothing else unread, the bell's; the line itself stays.
- Source conflict: ux-live-update-prompt/DESIGN.md, Notification entry ("No chevron, no time stamp, no unread mark"), Bell dot ("It shows while an update waits") and the Don't "or a dot to an entry" — the owner's history model above, where every unread line and the bell carry a dot.
- Decision: 2026-11-29 (owner) the history model settles the conflict above; the builder of story 1 updates DESIGN.md and EXPERIENCE.md to match.
- Decision: 2026-11-29 (owner) a line names the partner, as the rest of the app does ("Waiting on {partner}"), rather than "Your partner".
- Decision: 2026-11-29 (owner) one line per answered question, so two late answers give two lines.
- Decision: 2026-11-29 (owner) everything the person can get a notification for goes in the list; it is the one place to see them all. Today's push kinds: a love note, a photo, a partner request and its acceptance, a date added, the daily reminder, a nudge and both partners having answered, plus the 9:00 date reminders.
- Decision: 2026-11-29 (owner) an unanswered question is not a history line. One line, pinned at the top of the list, reads "You haven't answered today's question" with its red dot, which keeps the bell's dot on, while the person has not answered the question of their current date. Tapping it opens Daily; it does not go when tapped or when the list is opened. It goes, line and dot, once they answer, an answer waiting to send offline included. An unanswered day is simply missed: at midnight the same line stands for the new day's question.
- Decision: 2026-11-29 (owner) the pinned line appears at the person's midnight, when the new question begins, with no push. The 8 PM daily reminder push (sent only to whoever has not answered) stays as it is and opens Daily.
- Decision: 2026-11-29 (owner) the 8 PM reminder adds no history line of its own; the pinned line already says the same.
- Decision: 2026-11-29 (owner) opening Love Notes from the dock clears the red dot on every unread love-note line in the bell; the lines stay.
- Decision: 2026-11-29 (owner) the same holds for every kind: opening the place a notification points to, by any route, clears that kind's dots (Photos for a photo line, Home for a date added, and so on); the pinned Daily line still goes only when the question is answered.
- Decision: 2026-11-29 (owner) no separate UX design: whoever plans the story that builds the list designs its look (the unread dot on a line, the pinned Daily line, whether lines show a time, the empty list) to match the rest of the app as closely as it can, starting from ux-live-update-prompt/DESIGN.md and ux-settings-page/DESIGN.md.
- Decision: 2026-11-29 (owner) "Update now" keeps its own rule: it leaves the list once the update is applied and never becomes a history line.
- Decision: 2026-11-29 (owner) the history keeps the last 50 lines.
- Decision: 2026-11-29 (owner) the list opens with two tabs at the top, New and Old: New holds the unread lines (the pinned Daily line at its top, and "Update now" while it waits), Old the read ones, so New never fills with history. A line moves from New to Old when it is read. The list opens on New.
- Decision: 2026-11-29 (owner) the 50-line limit counts only the read lines in Old, oldest dropped first; an unread line is never dropped before it is read.
- Decision: 2026-11-29 (owner, on the PO's sketch) the New and Old tabs sit close together and centred at the top of the list, and every line stays on one line, never wrapping and never cut short: the list widens to fit its longest line.
- Decision: 2026-11-29 (owner) reading a line on one device marks it read on every device; another device that sits open shows it read once its page is refreshed, as the dots did.
- Decision: 2026-11-29 (owner, offline opening) a visit made with no connection counts at the moment it happened, not when the connection returned: a notification sent after it stays unread on every device, and the ones before it are read.
- Decision: 2026-11-29 (PO) no epic PRD, UX or architecture pass: the owner settled every rule above, the look is planned by the builder per the decision above, and this is a personal app.
- Decision: 2026-11-29 (PO) four stories, with story 5 added before them the same day: 1 the website's bell, the list and its history with love notes as the first kind, which proves the shared history, read state and website bell before anything builds on them; 2 every other kind; 3 the pinned Daily line; 4 the late answer, which was backlog story 9. Stories 2 to 4 wait on 1; story 4 waits on 2 too, since both react to the partner's answer landing second.
- Decision: 2026-11-29 (PO) the epic does not wait on epic 10: it adds no line for a mood or an interaction, so epic 10 has nothing of it to remove.
- Decision: 2026-11-29 (owner) this epic is built before epic 13 (epic-backlog-fixes): story 3 adds the re-read at the person's midnight on every view, and story 13.3 (the dock's Daily flame) waits on it and reuses it.
- Decision: 2026-11-29 (owner) backlog story 4, the update bell's red dot, joins the epic as story 5 and comes first; story 1 waits on it, as the lines' dots copy its red.
- Decision: 2026-11-29 the epic is closed and its Done when accepted as met (owner). Every Done when line and R1 to R6 have evidence on PR #542's branch at `7cc933fe`, which holds the loop's five stories (`loop/integration` `45ef54f7`) and the retrospective's fixes, with all 24 checks green; no Boundary was broken. Shown by component, unit or database tests only, not end to end: the nudge line, the iPhone app's bell (no native code changed), a missed day rolling over (story 3) and a visit opened from a push (story 1). Nothing was dropped. The retrospective's verdict is accepted-with-open-items: actions 1 to 4, E5, E6 and Q1 landed on PR #542; actions 6 and 10 were settled by the owner; action 5 closed DW-580, DW-585 and DW-586 and filed DW-588 to DW-592, with DW-593 and DW-595 from PR #542's known limits (DW-594, filed the same day, was closed as a duplicate of DW-583); actions 7 and 8 are slicing rules in the initiative's Notes. EXPERIENCE.md now says the server writes the date-reminder lines and an earlier day's both-answered line opens Past questions. Record: `epic-notification-bell-retrospective.md`.
