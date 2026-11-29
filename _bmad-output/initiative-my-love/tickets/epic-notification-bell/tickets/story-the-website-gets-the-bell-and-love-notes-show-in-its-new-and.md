---
id: 1
type: story
title: "The website gets the bell, and love notes show in its New and Old list"
parent: epic-notification-bell
covers: ["R1", "R2", "R3", "R4"]
after: [5]
refined: true
hitl: false
risk: medium
---

# The website gets the bell, and love notes show in its New and Old list

## Description

The first story builds what the other three add to: the bell on the website, the list's New and Old tabs, a history kept per account on the server, and the read rules, proved with the first kind of line, a partner's love note. Stories 2 to 4 each add one more kind (epic R2, R5, R6).

## Requirements

1. **The website has the bell** (R1)
   **Given** the person is signed in on the website or the Home Screen web app
   **When** a view with the app header is on screen
   **Then** the bell sits in the header's top-left spot, as in the iPhone app, at least 44pt to tap
   **And** a tap opens its list over the current view, with New and Old tabs close together and centred at its top, open on New

2. **A love note adds an unread line** (R2)
   **Given** the person is on any view
   **When** the partner sends a love note, with text, a picture or both
   **Then** New gets a line naming the partner, "{partner} sent you a love note", with a red dot, without a reload
   **And** while it is unread, later notes join that line, which counts them ("{partner} sent you 3 love notes")
   **And** the bell carries the red dot while any line is unread, and both are there when the app starts

3. **Every line stays whole** (R1)
   **Given** a line longer than the list's width so far
   **When** the list opens
   **Then** the list widens so every line shows on one line, never cut, up to the screen's width; only a line wider than that wraps

4. **Opening the list reads nothing** (R3)
   **Given** an unread line
   **When** the person opens the list, switches tabs and closes it
   **Then** the line's dot and the bell's dot both stay

5. **A tap reads the line** (R3)
   **Given** an unread love-note line
   **When** the person taps it
   **Then** the list closes, Love Notes opens, the line moves to Old without its dot, and the bell's dot goes once nothing is unread

6. **A visit by any route reads that kind** (R3)
   **Given** unread love-note lines
   **When** the person opens Love Notes from the dock, or a push, without touching the bell
   **Then** every love-note line moves to Old, read

7. **Read on every device** (R3)
   **Given** the same unread line on the phone and on the website
   **When** the person reads it on the phone
   **Then** the website shows it read once its page is refreshed, and need not before

8. **An offline visit counts when it happened** (epic Notes, Decision 2026-11-29, offline opening)
   **Given** the person opened Love Notes with no connection and left it, and the partner sent a note after that
   **When** the connection comes back
   **Then** the notes before that visit are read on every device, and the later note's line stays unread

9. **Old keeps 50, New keeps everything unread** (R4)
    **Given** Old holds 50 read lines
    **When** another line is read
    **Then** the oldest read line is dropped and the newest 50 stay; an unread line is never dropped, however many there are

13. **Each read batch stays its own line** (R2, R4)
    **Given** a read line "{partner} sent you 3 love notes" in Old
    **When** three more notes arrive and are read
    **Then** New showed a new line counting 3, and Old now holds two lines of 3, never one of 6

10. **"Update now" keeps its own rule** (R1)
    **Given** a live update is ready in the iPhone app
    **When** the list opens
    **Then** "Update now" sits in New, its tap still opens the update dialog, it leaves the list once the update is applied and never moves to Old
    **And** the website never shows it

11. **No other account's lines** (R4)
    **Given** a device where one account signed out and another signed in, or an account that unlinked and linked a new partner
    **When** the list opens
    **Then** it holds only lines meant for this account and its current partner

12. **Sign-out leaves no lines** (R4)
    **Given** the list holds lines
    **When** the person signs out, online or offline
    **Then** the device keeps none of that account's lines

## Boundaries

- Must not change: the love-note push, its wording, and the app icon's badge count of unread love notes in the iPhone app (epic-push-notifications R5).
- Must not change: the bell's size and colours, and the red dot (story 5).
- Must not change: Settings, which has no app header and so no bell.
- Out: every other kind of line (story 2), the pinned Daily line (story 3), the late-answer line (story 4).

## References

- epic — _bmad-output/initiative-my-love/tickets/epic-notification-bell/epic-notification-bell.md, Requirements and Notes
- design — _bmad-output/initiative-my-love/ux-live-update-prompt/DESIGN.md, Bell button, Bell dot, Notifications drop-down, Notification entry
- design — _bmad-output/initiative-my-love/ux-live-update-prompt/EXPERIENCE.md, Information Architecture
- design — _bmad-output/initiative-my-love/ux-settings-page/DESIGN.md, Voice; ux-settings-page/EXPERIENCE.md, Touch Floor
- epic — _bmad-output/initiative-my-love/tickets/epic-push-notifications/epic-push-notifications.md, R5 (the badge and the last opening of Love Notes)
- story — _bmad-output/initiative-my-love/tickets/epic-notification-bell/tickets/story-the-update-bell-s-dot-turns-red.md (the red dot)

## Notes

- Code: the server already keeps when each account last opened Love Notes (`love_notes_read_markers`, written by `mark_love_notes_read()`, which stamps the server's clock when called); an offline visit sent later needs the time it happened.
- Waits on 5 because: the line's and the bell's red dot are its red.
- Decision: 2026-11-29 (owner) unread love notes from the partner join one line in New that counts them ("{partner} sent you 3 love notes"), counting up as more arrive. Read, the line moves to Old as it stands; notes that arrive later start a new line in New, so Old keeps each batch apart and never merges them. Each batch is one of Old's 50 lines.
- Risk: medium because it adds server history, read state and the website's header bell; a wrong build could lose or keep lines.
