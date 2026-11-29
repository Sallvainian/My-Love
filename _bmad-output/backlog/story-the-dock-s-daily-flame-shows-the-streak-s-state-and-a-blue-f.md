---
id: 8
type: story
title: "The dock's Daily flame shows the streak's state, and a blue flame replaces the snowflake"
parent:
covers: []
after: [7]
refined: false
hitl: false
risk: low
---

# The dock's Daily flame shows the streak's state, and a blue flame replaces the snowflake

## Description

The dock's Daily button shows the couple's streak at a glance: a filled orange flame once both have answered today, a filled blue flame while the streak is frozen, and the flame as it is today otherwise. The Daily page's streak chip and the Partner page's streak card show a blue flame where they now show a snowflake. Every colour comes from the server's streak answer (`get_couple_streak`); nothing is counted on the device.

## Requirements

1. **Orange once both have answered** (owner 2026-11-29, decision 4; decisions listed in story 4's Notes)
   **Given** both partners have answered today's question, so the server's streak says today is done (orange)
   **When** any view is on screen, in either dock form
   **Then** the Daily button shows a filled flame in the streak's orange, for the rest of the person's day
   **And** it does so while Daily is the selected view too

2. **Blue while the streak is frozen** (owner 2026-11-29, decision 4)
   **Given** the server's streak says the streak is frozen (blue), which it does once both partners' dates have passed a day without both picks
   **When** any view is on screen, Daily selected included
   **Then** the Daily button shows a filled flame in the streak's blue
   **And** it stays blue until both answer a question again, when it turns orange

3. **As today otherwise, and with no streak or no partner** (owner 2026-11-29, decisions 4 and 6)
   **Given** today is not done and the streak is not frozen, or the couple's streak is 0 days held, or no partner is linked
   **When** any view is on screen
   **Then** the Daily button's flame is drawn as it is today, unselected and selected

4. **It turns orange without a reload** (owner 2026-11-29, decision 4)
   **Given** the person answered first and is on another view
   **When** the partner answers
   **Then** the flame turns orange without a reload, and is orange when the app starts or comes back to the front

5. **It follows the new day** (owner 2026-11-29, decision 4)
   **Given** the flame is orange
   **When** the person's midnight passes, or the app comes back to the front on a later day
   **Then** the flame shows what the server answers for the new day: as today, or blue once the server counts the old day as missed

6. **Offline and failed reads** (architecture AD-13)
   **Given** the device is offline, or the streak read fails
   **When** the app starts or comes back to the front
   **Then** the flame follows the saved streak copy for the current partner, plain when there is none, and a failure never changes it

7. **A blue flame replaces the snowflake** (owner 2026-11-29, decision 5)
   **Given** the server's streak says the streak is frozen (blue)
   **When** the Daily page's streak chip or the Partner page's streak card is on screen
   **Then** each shows a flame where it showed a snowflake, in its existing blue colours

## Boundaries

- Must not change: the flaming heart still appears only on the milestone screen (epic-streak-and-partner-page R5).
- Must not change: the cold banner on Daily, the +1 screen, and the chip's and card's grey and orange looks.
- Must not change: the dock adds no number and no second icon to Daily; Daily's red dot (story 7) sits with the flame in any state.
- Out: Daily's dot (story 7) and Love Notes' dot (story 4).

## References

- architecture — _bmad-output/initiative-my-love/architecture-daily-question/architecture-daily-question.md, AD-7 (the streak, `today_state`), AD-11 (live signals), AD-13 (the saved streak copy)
- epic — _bmad-output/initiative-my-love/tickets/epic-streak-and-partner-page/epic-streak-and-partner-page.md, R3 and R5 (see the Source conflict below)
- story — _bmad-output/backlog/story-a-red-dot-on-daily-shows-a-question-to-answer-or-a-partner-s.md, requirements 3 and 6 (the dock learning of a partner's pick and of a new day outside Daily)

## Notes

- Code: the streak is read on start (its saved-copy refresher), by Daily's re-reads and by the Partner page's listener; on other views nothing re-reads it when the partner answers, at midnight or on return to the front. Story 7 closes the same gap for today's question, which is why this story waits on it.
- Code: the snowflake is in `DailyQuestion.tsx` (the chip) and `PartnerView/StreakCard.tsx` (the card's icon tile); `shared/StreakWeek.tsx` also draws a snowflake for each missed date in the week strip.
- Source conflict: epic-streak-and-partner-page R3 says the streak shows "blue with a snowflake", and R5 says "the dock keep[s] the plain flame" — the owner's decisions 4 and 5 (2026-11-29).
- Decision: 2026-11-29 (owner) settles the conflict above: the dock's flame takes the streak's state, and the chip and card show a blue flame. The epic is done and stays as written.
- Decision: 2026-11-29 (owner) decisions 4, 5 and 6, as written in story 4's Notes.
- Waits on 7 because: story 7 makes the dock learn of a partner's answer and of a new day outside Daily, which the flame needs to change without a reload.
- Open question: the server answers blue for a couple who has never finished a day but has missed one (0 days held, a missed date). Decision 4 says blue while frozen (requirement 2) and plain with no streak at all (requirement 3); which does the dock show then, and the chip and card?
- Assumption: the week strip's snowflake on each missed date stays; only the chip's and the card's icon change.
- Assumption: the chip's and card's blue flame is drawn as their orange flame is, in the blue state's colours; only the dock's flames are filled.
- Risk: low because a wrong build shows a wrong colour; the streak itself is the server's and is not changed.
