---
type: epic
title: "Backlog Fixes"
parent: initiative-my-love
covers: ["R9"]
sources: ["_bmad-output/initiative-my-love/tickets/epic-backlog-fixes/tickets/bug-website-reloads-mid-use-on-update.md", "_bmad-output/initiative-my-love/tickets/epic-backlog-fixes/tickets/story-pushes-play-a-sound-and-show-a-banner-in-the-app.md", "_bmad-output/initiative-my-love/tickets/epic-backlog-fixes/tickets/story-the-dock-s-daily-flame-shows-the-streak-s-state-and-a-blue-f.md", "_bmad-output/initiative-my-love/tickets/epic-backlog-fixes/tickets/story-back-from-a-reply-s-question-keeps-the-half-written-love-note.md"]
companions: []
after: []
refined: true
risk: medium
---

# Backlog Fixes

## Description

Four settled tickets that sat loose in the backlog, built here so the loop can take them (owner, 2026-11-29): the website stops reloading by itself when a new build arrives (story 1, once backlog bug 2); every push the app still sends plays a sound and shows its banner in the app (story 2, once backlog story 5); the dock's Daily flame shows the streak's state (story 3, once backlog story 8); and Back from a reply's question keeps the half-written love note (story 4, once backlog story 6). Each story's file holds its criteria; none needs another of the four's work (story 3 waits on story 12.3 and story 4 on story 14.1), and the loop builds them one at a time in order.

## Outcome

The couple stop losing half-typed love notes, hear and see every push, and read the streak's state from the dock. Signal: each story's criteria pass in its own tests.

## Requirements

R1 (bug-website-reloads-mid-use-on-update): An open website or Home Screen web app never reloads or announces an update, and one refresh, or reopening the app, runs the new build. Met when a browser test installs a newer build's service worker on an open page, the typed text survives, and one refresh runs the newer build with its worker in charge.

R2 (story-pushes-play-a-sound-and-show-a-banner-in-the-app): Every push the app still sends plays the default sound and shows its banner, outside the app and on any screen of the iPhone app; a love note arriving on Love Notes plays the sound with no banner. Met when the sender's tests show each kind asking for the default sound and the shell shows each banner on the simulator but a love note's on Love Notes.

R3 (story-the-dock-s-daily-flame-shows-the-streak-s-state-and-a-blue-f): The dock's Daily flame is filled orange once both have answered and filled blue while the streak is frozen, from the server's streak and live on every view; a filled blue flame replaces the snowflake on the chip, the Partner card and the week strip. Met when each colour shows on the dock without a reload and no snowflake is drawn.

R4 (story-back-from-a-reply-s-question-keeps-the-half-written-love-note): Back from a reply's question box, or leaving Love Notes through the dock and returning, keeps the half-written note and its picture, and Back returns the thread to the tapped reply. Met when the composer shows the same text and picture after each round trip and sign-out empties it.

## Done when

- An open website page keeps its half-typed note while a newer build installs, and one refresh runs the newer build (R1).
- Every push kind the app still sends asks for the default sound, and the shell shows its banner on every screen but a love note's on Love Notes (R2).
- The dock's Daily flame turns orange and blue with the server's streak on any view, and no snowflake is drawn (R3).
- A half-written note and its picture survive Back from a reply's question box and a trip through the dock (R4).

## Boundaries

- Out: removing the mood, poke and kiss pushes, which story 2 leaves as they are (epic 10).
- Out: the bell's lines and dots (epic 12); story 3 reuses the every-view midnight re-read the bell's pinned Daily line adds.
- Out: keeping a half-written note across a refresh the person makes, which still drops it.

## References

- parent — _bmad-output/initiative-my-love/initiative-my-love.md, section Notes (Decision 2026-11-29)
- story — _bmad-output/initiative-my-love/tickets/epic-backlog-fixes/tickets/bug-website-reloads-mid-use-on-update.md
- story — _bmad-output/initiative-my-love/tickets/epic-backlog-fixes/tickets/story-pushes-play-a-sound-and-show-a-banner-in-the-app.md
- story — _bmad-output/initiative-my-love/tickets/epic-backlog-fixes/tickets/story-the-dock-s-daily-flame-shows-the-streak-s-state-and-a-blue-f.md
- story — _bmad-output/initiative-my-love/tickets/epic-backlog-fixes/tickets/story-back-from-a-reply-s-question-keeps-the-half-written-love-note.md

## Notes

- Decision: 2026-11-29 (owner) the open backlog tickets, bug 2 and stories 5, 6 and 8, go into epics so nothing sits loose in the backlog and the loop can build them; into one epic unless the grouping matters.
- Decision: 2026-11-29 (PO) one epic. The grouping changes no build order: `after` lines set it, so epic 10 waits on story 2 (both change `send-push/payload.ts`) and story 3 on story 12.3 (both need a midnight re-read on every view) whichever epic the four sit in. More epics would add only a pause per epic boundary, which `gates.mode = "per-epic"` in `.bmad-loop/policy.toml` makes the loop take, and a retrospective each. Declined: one epic per ticket, the method's usual one capability per epic.
- Decision: 2026-11-29 (PO) build order 1 to 4: bug 2 first, its plan already approved and its service-worker change the riskiest; story 2 next, since epic 10 waits on it; story 3 after story 12.3; story 4 last, as nothing waits on it.
- Decision: 2026-11-29 (owner) the bell (epic 12) is built before this epic, so story 12.3 builds the every-view midnight re-read and story 3 reuses it; this replaces the same day's order, in which story 3 built it first and held epic 12 behind all four stories.
- Covers parent R9 because story 3 changes the dock's flame R9 kept plain (initiative Notes, Source conflict and Decision 2026-11-29).
- Code: story 1 is `src/sw.ts` and `vite.config.ts`; story 2 `supabase/functions/send-push/payload.ts`, `capacitor.config.ts`, the shell's native code and `src/services/pushNotifications.ts`; story 3 the dock (`Navigation/AppNavigation.tsx`), the streak re-reads and `shared/StreakWeek.tsx`; story 4 `love-notes/MessageInput.tsx` and the store, and the thread's saved position on story 14.1's list.
- Decision: 2026-11-30 (owner) story 4 waits on story 14.1 (epic-love-notes-thread-on-virtuoso), which moves the thread onto Virtuoso, so its requirement 3 (Back returns the thread to the tapped reply) uses Virtuoso's saved position instead of hand-written scroll code on react-window. Epic 14 is built before this epic.
- Waits on epic 14 because: story 4 returns the thread to the tapped reply on the list story 14.1 builds.
