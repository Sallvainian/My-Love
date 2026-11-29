---
id: 9
type: story
title: "The bell says when the partner answered an earlier day's question, on the website too"
parent:
covers: []
after: [4, 7]
refined: false
hitl: false
risk: medium
---

# The bell says when the partner answered an earlier day's question, on the website too

## Description

A partner can answer a question after the person's day has moved on: their clock is behind, or an answer made before midnight reached the server after it. Daily then shows the new day's question, so the person would never learn the earlier day's result is ready. After this story the header's bell lists "{partner} answered {Weekday}'s question" with its red dot, and a tap opens Past questions. The website gets the bell too; until now only the iPhone app had it.

## Requirements

1. **The notice appears in the bell** (owner 2026-11-29)
   **Given** the person answered the question of an earlier date, and the partner had not
   **When** the partner's answer to it reaches the server after the person's date has moved past that date
   **Then** the bell's list holds an entry reading "{partner's name} answered {weekday}'s question", with no exclamation mark
   **And** the bell carries the red dot (story 4) while the entry is in the list
   **And** both appear without a reload while the app is open, and are there when it starts

2. **A tap opens Past questions** (owner 2026-11-29)
   **Given** the entry is in the list
   **When** the person taps it
   **Then** the list closes and the Past questions page opens, showing that day with both answers

3. **The website has the bell** (owner 2026-11-29)
   **Given** the person is on the website or the Home Screen web app
   **When** a view with the app header is on screen
   **Then** the bell sits in the header's top-left spot, as in the iPhone app, and lists the same entries
   **And** "Update now" still shows only in the iPhone app

4. **No late-answer notice in Daily's dot** (owner 2026-11-29)
   **Given** the entry is in the list
   **When** any view is on screen
   **Then** Daily's dock button carries no dot for this answer (story 7)

5. **No partner, no notice; sign-out drops it** (owner 2026-11-29, decision 6; AGENTS.md, Known pitfalls: sign-out resets every piece of account state)
   **Given** no partner is linked, or the person signs out and another account signs in on that device
   **When** the bell is opened
   **Then** it holds no late-answer entry from another pairing or account

## Boundaries

- Must not change: "Update now", its dialog and the update toasts; on the iPhone app the bell's list may now hold both kinds.
- Must not change: Past questions lists only days both partners answered (epic-streak-and-partner-page R7).
- Must not change: the pushes for a partner's answer.
- Out: Daily's dot (story 7) and Love Notes' dot (story 4).

## References

- design — _bmad-output/initiative-my-love/ux-live-update-prompt/DESIGN.md, Bell dot, Notifications drop-down, Notification entry
- design — _bmad-output/initiative-my-love/ux-live-update-prompt/EXPERIENCE.md, Information Architecture and Other kinds of entries
- epic — _bmad-output/initiative-my-love/tickets/epic-streak-and-partner-page/epic-streak-and-partner-page.md, R7 (Past questions)
- story — _bmad-output/backlog/story-a-red-dot-on-daily-shows-a-question-to-answer-or-a-partner-s.md, requirement 3 and Notes (the late answer gives no Daily dot)

## Notes

- Code: the bell (`Navigation/NotificationsBell.tsx`) renders only under `Capacitor.isNativePlatform()`; the website keeps an empty span in that spot. It went native-only because its one entry, "Update now", exists only in the iPhone app (live-update story, R10).
- Decision: 2026-11-29 (owner) a partner's answer to an earlier day's question shows only as an entry in the bell, which opens Past questions; the website gets the bell; the bell carries its red dot while the entry waits; the text has no exclamation mark.
- Assumption: the entry names the partner, as the rest of the app does ("Waiting on {partner}"), rather than "Your partner".
- Assumption: one entry per answered question, so two late answers give two entries.
- Open question: when does the entry leave the list, and the bell's dot with it? When the person taps it, or also when they open Past questions some other way? And does it leave on every device at once (on the next reload of the others), as the dots do?
- Risk: medium because it brings the bell to the website's header and adds a shared notice; a wrong build could miss a late answer or keep a notice that never clears.
