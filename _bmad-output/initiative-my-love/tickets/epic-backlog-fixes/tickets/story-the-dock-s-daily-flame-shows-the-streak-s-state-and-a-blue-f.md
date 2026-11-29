---
id: 3
type: story
title: "The dock's Daily flame shows the streak's state, and a blue flame replaces the snowflake"
parent: epic-backlog-fixes
covers: ["R3"]
after: []
refined: true
hitl: false
risk: low
---

# The dock's Daily flame shows the streak's state, and a blue flame replaces the snowflake

## Description

The dock's Daily button shows the couple's streak at a glance: a filled orange flame once both have answered today, a filled blue flame while the streak is frozen, and the flame as it is today otherwise. The Daily page's streak chip, the Partner page's streak card and the week strip's missed dates show a filled blue flame where they now show a snowflake. Every colour comes from the server's streak answer (`get_couple_streak`); nothing is counted on the device.

## Requirements

1. **Orange once both have answered** (R3; owner 2026-11-29, decision 4; decisions listed in the Notes of epic 12's story 5, _bmad-output/initiative-my-love/tickets/epic-notification-bell/tickets/story-the-update-bell-s-dot-turns-red.md)
   **Given** both partners have answered today's question, so the server's streak says today is done (orange)
   **When** any view is on screen, in either dock form
   **Then** the Daily button shows a filled flame in the streak's orange, for the rest of the person's day
   **And** it does so while Daily is the selected view too

2. **Blue while the streak is frozen** (R3; owner 2026-11-29, decision 4)
   **Given** the server's streak says the streak is frozen (blue), which it does once both partners' dates have passed a day without both picks, even when the couple has 0 days held
   **When** any view is on screen, Daily selected included
   **Then** the Daily button shows a filled flame in the streak's blue
   **And** it stays blue until both answer a question again, when it turns orange

3. **As today otherwise, and with no streak or no partner** (R3; owner 2026-11-29, decisions 4 and 6)
   **Given** today is not done and no date has been missed since the last done date (a couple with 0 days held and nothing missed included), or no partner is linked
   **When** any view is on screen
   **Then** the Daily button's flame is drawn as it is today, unselected and selected

4. **It turns orange without a reload** (R3; owner 2026-11-29, decision 4; architecture AD-11)
   **Given** the person answered first and is on another view
   **When** the partner answers
   **Then** the partner's answer signal makes the app re-read the streak as well as the day, and the flame turns orange without a reload
   **And** it is orange when the app starts or comes back to the front

5. **It follows the new day** (R3; owner 2026-11-29, decision 4)
   **Given** the flame is orange
   **When** the person's midnight passes, or the app comes back to the front on a later day
   **Then** the flame shows what the server answers for the new day: as today, or blue once the server counts the old day as missed

6. **Offline and failed reads** (R3; architecture AD-13)
   **Given** the device is offline, or the streak read fails
   **When** the app starts or comes back to the front
   **Then** the flame follows the saved streak copy for the current partner, plain when there is none, and a failure never changes it

7. **A blue flame replaces the snowflake** (R3; owner 2026-11-29, decision 5)
   **Given** the server's streak says the streak is frozen (blue)
   **When** the Daily page's streak chip or the Partner page's streak card is on screen
   **Then** each shows a filled flame where it showed a snowflake, in its existing blue colours

8. **The week strip's missed dates show the blue flame** (R3; owner 2026-11-29)
   **Given** the week strip holds a missed date
   **When** it is on screen, on Daily, on the Partner card or on the +1 screen
   **Then** that date shows a filled flame on its blue circle where it showed a snowflake

## Boundaries

- Must not change: the flaming heart still appears only on the milestone screen (epic-streak-and-partner-page R5).
- Must not change: the cold banner on Daily, the +1 screen apart from its week strip's missed dates, and the chip's and card's grey and orange looks.
- Must not change: the dock adds no dot, number or second icon to Daily.
- Out: the bell's notifications (epic 12, Every Notification in the Bell).

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-backlog-fixes/epic-backlog-fixes.md, R3
- architecture — _bmad-output/initiative-my-love/architecture-daily-question/architecture-daily-question.md, AD-7 (the streak, `today_state`), AD-11 (live signals), AD-13 (the saved streak copy)
- epic — _bmad-output/initiative-my-love/tickets/epic-streak-and-partner-page/epic-streak-and-partner-page.md, R3 and R5 (see the Source conflict below)
- design — https://claude.ai/artifact/8wnGn8SjpqJwSckSUVBaEh, the epic's owner-approved mock-up: the streak chip, the week strip and the Partner card in their orange, grey and blue looks; the filled flames use the same fire and cold colours

## Notes

- Code: the streak is read on start (its saved-copy refresher), by Daily's re-reads and by the Partner page's listener; on other views nothing re-reads it when the partner answers, at midnight or on return to the front. This story closes that gap itself (backlog story 7, which was to close it for Daily's dot, was dropped on 2026-11-29).
- Code: the snowflake is in `DailyQuestion.tsx` (the chip) and `PartnerView/StreakCard.tsx` (the card's icon tile); `shared/StreakWeek.tsx` also draws a snowflake for each missed date in the week strip.
- Source conflict: epic-streak-and-partner-page R3 says the streak shows "blue with a snowflake", and R5 says "the dock keep[s] the plain flame" — the owner's decisions 4 and 5 (2026-11-29).
- Decision: 2026-11-29 (owner) settles the conflict above: the dock's flame takes the streak's state, and the chip and card show a blue flame. The epic is done and stays as written.
- Decision: 2026-11-29 (owner) decisions 4, 5 and 6, as written in the Notes of story 12.5 (once backlog story 4).
- Decision: 2026-11-29 (owner) a couple with 0 days held and a missed date (the server answers blue) gets the blue flame; plain is for 0 days held with nothing missed.
- Decision: 2026-11-29 (owner) the week strip's missed dates use the blue flame too, wherever the strip shows.
- Decision: 2026-11-29 (owner) the chip's and card's blue flame is filled, as the dock's is.
- Waited on by story 12.3 (the bell's pinned Daily line): it reuses the re-read at the person's midnight on every view that this story adds, so the re-read must not stay inside the dock's own code.
- Risk: low because a wrong build shows a wrong colour; the streak itself is the server's and is not changed.
