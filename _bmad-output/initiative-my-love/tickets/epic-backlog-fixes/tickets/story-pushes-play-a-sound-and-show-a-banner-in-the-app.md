---
id: 2
type: story
title: "Pushes play a sound and show a banner in the app"
parent: epic-backlog-fixes
covers: ["R2"]
after: []
refined: true
hitl: false
risk: medium
---

# Pushes play a sound and show a banner in the app

## Description

Today most pushes arrive silently, and while the app is open the shell shows none of them, only the badge. After this story every push the app still sends plays the default notification sound, the one date reminders use, and shows its banner wherever the person is, in the app or outside it. The one exception is a love note that arrives while Love Notes is on screen: it plays the sound with no banner, because the note is already in front of them.

The sound outside the app comes from the server, so it reaches both phones with the next deploy, before any reinstall. The banner and sound in the app, and the Love Notes exception, need native code in the shell, so they reach the two phones only when the shell is reinstalled on each, with the build number raised and never by uninstalling. That reinstall is the owner's step after the story closes, as is hearing the sound on a real phone; neither is a step of the build.

## Requirements

1. **Outside the app: banner and sound** (R2)
   **Given** the app is closed or in the background
   **When** a push arrives for a love note, an added photo, a partner request, an accepted partner request, an added event, an added anniversary, a nudge, the 8 PM reminder or "You both answered"
   **Then** its banner shows and the default sound plays

2. **On any screen but Love Notes: banner and sound** (R2)
   **Given** the app is open in the shell on any screen but Love Notes, Settings and its pages included
   **When** a push arrives for a love note, an added photo, a partner request, an accepted partner request, an added event, an added anniversary, a nudge, the 8 PM reminder or "You both answered"
   **Then** its banner shows, the default sound plays and the badge is set

3. **A love note on the Love Notes screen: sound, no banner** (R2)
   **Given** the app is open in the shell on the Love Notes screen
   **When** a love note's push arrives
   **Then** no banner shows, the default sound plays and the badge is set

4. **Any other push on the Love Notes screen: banner and sound** (R2)
   **Given** the app is open in the shell on the Love Notes screen
   **When** a push arrives for anything but a love note (an added photo, a partner request, an accepted partner request, an added event, an added anniversary, a nudge, the 8 PM reminder or "You both answered")
   **Then** its banner shows, the default sound plays and the badge is set

## Boundaries

- Must not change: the mood, poke and kiss pushes keep what they do today; their screens are no longer reachable from the app, and epic 10 (epic-remove-moods-and-interactions) removes them, so this story does not touch them.
- Must not change: a push kind the person switched off in Settings still sends nothing.
- Must not change: a tap on a push, a banner shown in the app included, opens the screen a tap on that kind opens today.
- Must not change: a shell installed before this story, which gets the new web code by live update, keeps showing every push in the app with the badge only, and nothing in the app fails or logs an error because that shell lacks the new native code.
- Must not change: the website has no pushes; nothing changes there.

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-backlog-fixes/epic-backlog-fixes.md, R2
- epic — _bmad-output/initiative-my-love/tickets/epic-daily-pushes-and-nudge/epic-daily-pushes-and-nudge.md, Notes (Decision 2026-11-25, sound)

## Notes

- Code: `supabase/functions/send-push/payload.ts` (every builder; `DAILY_SOUND` at line 62 is the default sound, which today only the nudge and the 8 PM reminder ask for, its header at line 38) and `payload.test.ts`; the shell shows every push in the app with the badge only through `presentationOptions: ['badge']` in `capacitor.config.ts` (line 15); `src/services/pushNotifications.ts` (`onForegroundPush`, the native-plugin checks in its header); `src/services/dateReminders.ts` (`REMINDER_SOUND`).
- How checked: the sender's unit tests show each kind listed in requirement 1 asking for the default sound and the mood, poke and kiss pushes asking for none; requirements 2 to 4 on the simulator (`sim push`, and `sim banner FILE --front`, which ends in `no banner` when the shell shows none); requirement 1 with `sim banner` from a backgrounded app. The simulator cannot hear a sound, so the build proves the sound in the app with a test of the shell's choice for each kind and screen (banner, sound, badge); the owner hears it on a real phone after close.
- Renamed: this story was `story-love-notes-play-a-sound.md` ("A love note's push plays a sound"), the name epic 8's Notes still point to.
- Decision: 2026-11-25 the owner kept love-note sound out of epic 8 and asked for this backlog story.
- Decision: 2026-11-29 (owner) a love note's push plays the default sound everywhere: on the Love Notes screen with no banner; on any other screen of the app, and with the app closed or in the background, with the banner.
- Decision: 2026-11-29 (owner) every other push the app still sends (an added photo, a partner request, an accepted partner request, an added event, an added anniversary, the nudge, the 8 PM reminder and "You both answered") shows its banner and plays the default sound, in the app and outside it. This replaces three lines of epic 8, which is done and stays as written: its 2026-11-25 decision that "You both answered" stays silent, its Boundary "Out: a banner inside the app for a push that arrives while it is in front", and its Boundary that love-note, photo, date and partner-request pushes stay silent. An earlier draft said the other kinds keep what they do today; that was a scope line in the request, not the owner's decision.
- Decision: 2026-11-29 (owner) the shell is reinstalled on both phones by raising the build number, never by uninstalling.
- Waited on by epic 10 (epic-remove-moods-and-interactions): it deletes the mood, poke and kiss builders in `payload.ts` beside the ones this story changes, so it builds after this story.
- Risk: medium because the new native code decides how every push shows while the app is open, so a wrong build can show a love note's banner over Love Notes, silence pushes or drop the badge, and a fix reaches the phones only by another reinstall.
