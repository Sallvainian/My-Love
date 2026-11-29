---
id: 5
type: story
title: "A love note's push plays a sound"
parent:
covers: []
after: []
refined: false
hitl: false
risk: medium
---

# A love note's push plays a sound

## Description

A love note's push arrives silently today, and while the app is open the shell shows every push with no banner and no sound, only the badge. After this story a love note's push plays the default notification sound, the one date reminders, the nudge and the 8 PM reminder use, wherever the person is: on the Love Notes screen it plays the sound with no banner; on any other screen of the app, and with the app closed or in the background, it shows the banner with the sound. Every other push kind keeps what it does today, in the app and outside it.

The choice per screen is made by the shell's native code, so it reaches the two phones only when the shell is reinstalled on each, with the build number raised and never by uninstalling. That reinstall is the owner's step after the story closes, as is hearing the sound on a real phone; neither is a step of the build.

## Requirements

1. **A love note's push asks for the default sound**
   **Given** a partner sends a love note, with text, a picture or both
   **When** the server builds the push for it
   **Then** the push asks iOS for the default sound
   **And** a nudge and an 8 PM reminder still ask for the default sound, and every other kind (mood, photo, poke, kiss, partner request, partner acceptance, added event, added anniversary, both answered) still asks for none

2. **On the Love Notes screen: sound, no banner**
   **Given** the app is open in the shell on the Love Notes screen
   **When** a love note's push arrives
   **Then** no banner shows, the default sound plays and the badge is set

3. **On any other screen: banner and sound**
   **Given** the app is open in the shell on any screen but Love Notes, Settings and its pages included
   **When** a love note's push arrives
   **Then** the banner shows, the default sound plays and the badge is set

4. **Closed or in the background: banner and sound**
   **Given** the app is closed or in the background
   **When** a love note's push arrives
   **Then** the banner shows and the default sound plays

5. **Other kinds keep what they do in the app**
   **Given** the app is open in the shell, on the Love Notes screen or any other
   **When** a push of any other kind arrives
   **Then** no banner shows, no sound plays and the badge is set, as today

## Boundaries

- Must not change: what every push other than a love note does with the app closed or in the background, sound included.
- Must not change: a tap on a love note's push, the banner shown in the app included, opens Love Notes.
- Must not change: a shell installed before this story, which gets the new web code by live update, keeps showing every push in the app with the badge only, and nothing in the app fails or logs an error because that shell lacks the new native code.
- Must not change: the website has no pushes; nothing changes there.

## References

- epic — _bmad-output/initiative-my-love/tickets/epic-daily-pushes-and-nudge/epic-daily-pushes-and-nudge.md, Notes (Decision 2026-11-25, sound)

## Notes

- Code: `supabase/functions/send-push/payload.ts` (`buildLoveNotePayload`; `DAILY_SOUND` at line 62 is the default sound the nudge and the 8 PM reminder already ask for, line 38 of its header) and `payload.test.ts`; the shell shows every push in the app with the badge only through `presentationOptions: ['badge']` in `capacitor.config.ts` (line 15); `src/services/pushNotifications.ts` (`onForegroundPush`, the native-plugin checks in its header); `src/services/dateReminders.ts` (`REMINDER_SOUND`).
- How checked: requirement 1 by the sender's unit tests; requirements 2, 3 and 5 on the simulator (`sim push`, and `sim banner FILE --front`, which ends in `no banner` when the shell shows none); requirement 4 with `sim banner` from a backgrounded app. The simulator cannot hear a sound, so the build proves the sound in requirements 2 to 4 through what the shell asks iOS to present for each kind.
- Decision: 2026-11-25 the owner kept love-note sound out of epic 8 and asked for this backlog story.
- Decision: 2026-11-29 (owner) a love note's push plays the default sound everywhere: on the Love Notes screen with no banner; on any other screen of the app, and with the app closed or in the background, with the banner. Other push kinds keep what they do today, in the app and outside it. This answers the open question on Love Notes being on screen.
- Risk: medium because the new native code decides how every push shows while the app is open, so a wrong build can put a banner or sound on every kind or drop the badge, and it reaches the phones only by a reinstall.
- Decision: 2026-11-29 (owner) the shell is reinstalled on both phones by raising the build number, never by uninstalling.
