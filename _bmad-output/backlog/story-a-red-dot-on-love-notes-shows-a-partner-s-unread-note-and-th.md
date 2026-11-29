---
id: 4
type: story
title: "A red dot on Love Notes shows a partner's unread note, and the update bell's dot turns red"
parent:
covers: []
after: []
refined: false
hitl: false
risk: low
---

# A red dot on Love Notes shows a partner's unread note, and the update bell's dot turns red

## Description

The dock's buttons have never shown that something new is waiting. After this story the dock's Love Notes button carries a small red dot while a note from the partner arrived after the person last opened Love Notes, and opening Love Notes on any of their devices clears it everywhere. The update bell's dot turns the same red. This is the first of three stories that replaced "unread counts on the dock" on 2026-11-29: no dock button shows a number, Daily's dot is story 7, and the Daily flame is story 8.

## Requirements

1. **A partner's new note puts a red dot on Love Notes** (owner 2026-11-29, decision 1)
   **Given** the partner sends a note after the person last opened Love Notes
   **When** the person is on any view other than Love Notes, in either dock form (the bottom dock or the side-column capsule)
   **Then** the dock's Love Notes button carries a small dot in the app's danger red, not the accent pink, and no number
   **And** the dot appears without a reload while the app is open, and is there when the app starts or comes back to the front

2. **The person's own notes never light it** (owner 2026-11-29, decision 1)
   **Given** the only notes newer than the person's last opening of Love Notes are their own
   **When** any view is on screen
   **Then** Love Notes carries no dot

3. **Opening Love Notes clears it on that device** (owner 2026-11-29, decision 1)
   **Given** the dot shows
   **When** the person opens Love Notes
   **Then** the dot goes at once
   **And** a partner's note that arrives while Love Notes is on screen leaves no dot when they leave it

4. **Opening Love Notes clears it on every device** (owner 2026-11-29, decision 1)
   **Given** the dot shows on the person's phone and on the website
   **When** they open Love Notes on the phone
   **Then** the website shows no dot the next time it starts or comes back to the front
   **And** a device signed in for the first time shows the dot only for partner notes newer than the person's last opening of Love Notes on any device

5. **Offline and failed reads** (AGENTS.md, Known pitfalls: only a successful read overwrites)
   **Given** the device is offline, or a read of the notes or of the last opening fails
   **When** the app starts or comes back to the front
   **Then** the dot stays as that device last showed it, never cleared or added by the failure
   **And** opening Love Notes offline clears the dot on that device at once

10. **An offline opening counts at the time it happened** (owner 2026-11-29)
    **Given** the person opened Love Notes with no connection and then left it, and the partner sent a note after that opening
    **When** the device's connection comes back and the note arrives
    **Then** the note is unread, so Love Notes carries the dot on every device, and the app icon's badge counts it
    **And** the partner notes sent before that opening count as read on every device once the opening reaches the server

6. **No partner, no dot** (owner 2026-11-29, decision 6)
   **Given** the account has no partner linked
   **When** any view is on screen
   **Then** Love Notes carries no dot

7. **Signing out drops the dot** (AGENTS.md, Known pitfalls: sign-out resets every piece of account state)
   **Given** the dot shows
   **When** the person signs out and another account signs in on that device
   **Then** the dot shows only for that account's own unread partner notes

8. **The update bell's dot is red** (owner 2026-11-29, decision 3)
   **Given** a live update is ready in the iOS shell
   **When** the bell shows its dot
   **Then** the dot is the same danger red as the dock's dot
   **And** its size, place, ring and when it shows and clears are unchanged

9. **A tap on the dot is a tap on its button** (ux-settings-page/EXPERIENCE.md, Touch Floor: every target is at least 44pt)
   **Given** the dot shows on Love Notes
   **When** the person taps the dot
   **Then** Love Notes opens, and the button's tap area is still at least 44pt

## Boundaries

- Must not change: the app icon's badge in the iOS shell, which still counts the partner's unread notes from the same last opening (epic-push-notifications R5).
- Must not change: when the bell's dot shows and clears (ux-live-update-prompt/EXPERIENCE.md, the Bell dot row); only its colour changes.
- Must not change: no dock button shows a number, and Settings (the gear, or the capsule's sixth button) carries no dot.
- Out: Daily's dot (story 7) and the Daily flame's colours (story 8).

## References

- design — _bmad-output/initiative-my-love/ux-live-update-prompt/DESIGN.md, Bell dot and the Do/Don't table (see the Source conflict below)
- design — _bmad-output/initiative-my-love/ux-live-update-prompt/EXPERIENCE.md, the Bell dot row
- design — _bmad-output/initiative-my-love/ux-settings-page/EXPERIENCE.md, Touch Floor
- epic — _bmad-output/initiative-my-love/tickets/epic-push-notifications/epic-push-notifications.md, R5 (the app icon's badge and the last opening of Love Notes)
- ledger — _bmad-output/initiative-my-love/deferred-work-archive.md, DW-327 (closed into this story 2026-11-02)

## Notes

- Code: the server's per-account last opening is `love_notes_read_markers.last_opened_at` (`supabase/migrations/20261101000000_love_notes_read_markers.sql`). Its owner may already read their own row (a select policy exists), but no app code reads it; the app only writes it through `mark_love_notes_read()` from `useLoveNotesReadMarker`.
- Code: the Love Notes live listener (`useRealtimeMessages`, through `useLoveNotes`) mounts only while Love Notes is on screen, so today the dock never learns of a new note on another view.
- Code: `AppNavigation`'s `badgeCounts` draws a number badge; `App.tsx` passes none. The number badge is not what this story shows.
- Decision: 2026-11-29 (owner) the story is rewritten from "unread counts on the dock" to red dots and a stateful Daily flame: Mood is no longer in the dock and no button shows a number. Stories 4, 7 and 8 cite these six decisions of that day by number:
  1. Love Notes: a red dot (the app's danger red, not the accent pink) while a note from the partner arrived after the person last opened Love Notes; it clears on opening Love Notes, on every device, through the server's last opening.
  2. Daily: a red dot while the person has not answered today's question (it stays when Daily is opened without answering and goes once they answer, an answer waiting to send offline included), and also when the partner answers after them, until the person opens Daily. Both reasons are shared across devices, so the partner-answer "seen" state is kept per account on the server.
  3. The update bell's dot turns the same red.
  4. The dock's Daily flame: as today while the day is not done; a filled orange flame for the rest of the day once both have answered; a filled blue flame while the streak is frozen, which the server sets only once both partners' dates have passed a day without both picks and which lasts until both answer again; plain when the couple has no streak at all (0 days held). The colour shows even while Daily is the selected view.
  5. The Daily page's streak chip and the Partner page's streak card show a blue flame instead of the snowflake.
  6. No dots and a plain flame with no partner linked; the "not answered" dot returns at midnight for the new question.
- Source conflict: ux-live-update-prompt/DESIGN.md makes the bell's dot the fill pink (Colors), lists "Colour the toast, the entry or the dot red" as a Don't, says "nothing is red until the person is about to restart" (Brand & Style) and keeps danger red for the Yes button alone ("Never used elsewhere in this flow") — decision 3 makes the dot red.
- Decision: 2026-11-29 (owner) decision 3 settles the conflict above, and DESIGN.md was amended to match the same day (owner's request).
- Decision: 2026-11-29 (PO) split into three backlog stories, this one (Love Notes and the bell), 7 (Daily's dot) and 8 (the Daily flame), rather than an epic: the owner asked for stories, and the one piece of shared work, learning of a partner's pick outside Daily, belongs to story 7, which story 8 waits on.
- Decision: 2026-11-29 (owner) the dock's dot is a small red dot; a device left open on Love Notes shows no dot, since the person is reading the notes there.
- Open question: the website sits open on Home showing the dot, and the person reads the note in Love Notes on the phone. Does the website's dot go by itself, or stay until Love Notes is opened on the website? The owner's answer of 2026-11-29 ("the dot should be there until Love Notes is opened again") does not yet say on which device.
- Decision: 2026-11-29 (owner) a partner note sent after an offline opening of Love Notes is unread and shows the dot once the phone gets it; the opening counts at the moment it happened, not when the connection returned.
- Code: an offline opening is never sent today, and `mark_love_notes_read()` stamps the server's clock at the moment it is called, so sending the opening later needs the time it happened, as a daily pick already carries its own `picked_at`.
- Risk: low because a wrong build shows or misses a dot; no note is lost or sent wrongly.
