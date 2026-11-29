---
id: 3
type: story
title: "Tapping a reply's question opens that day's reveal"
parent: epic-reply-in-love-notes
covers: [R5]
after: [2, '7.8']
refined: true
hitl: false
risk: low
---

# Tapping a reply's question opens that day's reveal

## Description

Tapping the question box on a reply opens Daily when its day is today's, and otherwise the Past questions page scrolled to that day's row, loading older days until it is reached. It builds on story 1's question box and epic 7's Past questions page (7.8), and closes the epic's last Done when line.

## Requirements

1. **Today's box opens Daily** (R5)
   **Given** a reply to the day Daily shows for today on the reader's device
   **When** either partner taps its question box
   **Then** Daily opens showing that day's reveal

2. **An earlier day's box opens Past questions at its row** (R5, Decision 2026-11-28)
   **Given** a reply to an earlier day that is among the first 30 days the Past questions page loads
   **When** either partner taps its question box
   **Then** the Past questions page opens at /partner/history with that day's row on screen

3. **An older day is loaded until it is reached** (R5)
   **Given** a reply to a day older than the first 30 days the page loads
   **When** either partner taps its question box
   **Then** the page loads older days until that day's row is reached, and the row is on screen

4. **Offline, a saved day opens at its row and a missing day at the top** (R5, Decision 2026-11-28)
   **Given** the reader is offline
   **When** they tap the box of a reply to an earlier day
   **Then** the Past questions page opens with that day's row on screen when the day is in the saved history
   **And** opens at its top when it is not

5. **Back returns to Love Notes** (Decision 2026-11-28)
   **Given** the person opened Daily or the Past questions page by tapping a reply's question box
   **When** they go back
   **Then** Love Notes shows again

## Boundaries

- Must not change: See all opens the Past questions page at its top.
- Must not change: Back from Daily opened from the dock still goes to Home.
- Must not change: a note with no box has nothing to tap, and tapping a reply's picture opens the picture as before.
- Out: a page showing one past day's reveal (epic Boundaries).

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-reply-in-love-notes/epic-reply-in-love-notes.md, sections Requirements (R5), Notes
- architecture — _bmad-output/initiative-my-love/architecture-daily-question/architecture-daily-question.md (AD-13, AD-16)
- design — https://claude.ai/artifact/8wnGn8SjpqJwSckSUVBaEh, screen 12 · Love Notes: reply sent

## Notes

- Waits on 2 because: both change the note bubble.
- Waits on 7.8 because: it opens the Past questions page that story built.
- Decision: 2026-11-28 (owner, agreed breakdown) the earlier days are seeded with `seedPairDays` (`tests/support/factories/daily-question.ts`), as `partner-history.spec.ts` seeds 35 days, with `love_notes` rows naming those days.
- Risk: low because a wrong build opens the wrong place; no note or pick is lost.
