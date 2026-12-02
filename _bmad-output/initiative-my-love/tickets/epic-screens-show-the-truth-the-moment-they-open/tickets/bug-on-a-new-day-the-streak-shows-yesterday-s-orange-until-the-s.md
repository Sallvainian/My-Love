---
id: 4
type: bug
title: "On a new day the streak shows yesterday's orange until the server answers"
parent: epic-screens-show-the-truth-the-moment-they-open
covers: ["R4"]
after: [1, 3]
assignee: ""
refined: true
hitl: false
risk: medium
severity: P3
---

# On a new day the streak shows yesterday's orange until the server answers

## Description

On a new day no screen should show yesterday's state as today's. Today, if both answered yesterday, the app opens the next day with an orange fire, and Daily and the Partner page show today as done, until the server answers, though nobody has answered today. Story 5 relies on this: a streak a push saves is read through the same day rule.

## Reproduction

1. Both partners answer today's question, so the dock fire is orange.
2. Open the app on the next day (in a test, a saved streak dated the day before the device's date).

Actual: the first frames show the orange fire until the server's answer turns it plain. Reported by the owner (the dock); Daily and the Partner page read the same saved streak.
Expected: today shows as not yet done on every screen from the first frame until the server answers.

## Cause Hypothesis

The saved streak is shown whatever day it was saved on, so its today is yesterday's.

## Acceptance Criteria

1. **A saved orange from an earlier date shows as not yet done** (R4)
   **Given** a saved streak whose date (the last date in its week) is before the device's date, with today orange
   **When** the app opens, by a reload online while the server's streak answer is delayed, and offline, and the person opens Daily and the Partner page
   **Then** on every frame until the server answers, the dock shows the plain fire, Daily's streak badge and the Partner page's streak card show today's not-yet-done colour, and no week row shows today's flame as done
   **And** offline they stay so
   **And** dates already done in the saved week still show as done

2. **The server's answer still wins** (R4)
   **Given** criterion 1
   **When** the server's streak answers
   **Then** every screen shows the server's answer

3. **Today's saved streak is unchanged** (R4)
   **Given** a saved streak dated the device's date, with today orange
   **When** the app opens
   **Then** the dock fire, Daily and the Partner page show today done from the first frame, as now

4. **The rule is written down** (R4)
   **Given** AGENTS.md's Daily streak line, which says the streak is never computed on the device
   **When** this change lands
   **Then** the same commit adds the owner-approved exception: a saved orange today dated before the device's date shows as not yet done, everywhere the streak shows, until the server answers

5. **Tests and pictures**
   **Given** the test suite
   **When** it runs
   **Then** first-frame Playwright tests check every frame from the reload, and from opening Daily and the Partner page, for criteria 1 and 3
   **And** they save a screenshot (`page.screenshot()` into `test-results/`) of the dock, Daily and the Partner page's first frames on a new day, and the review opens every one and checks today shows as not yet done
   **And** criterion 1's check fails with the fix reverted

6. **Or: no change is needed, with proof**
   **Given** the reproduction
   **When** it is run on the current code
   **Then** today already shows as not yet done from the first frame, with the evidence recorded in Notes; this supersedes 1 to 5

## Boundaries

- Must not change: a saved blue fire still shows blue; only an orange today changes.
- Must not change: the midnight re-read for an app left open (story 12.3).
- Out: an app left open across midnight whose re-read fails; this story covers opening the app.

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-screens-show-the-truth-the-moment-they-open/epic-screens-show-the-truth-the-moment-they-open.md (R4)
- rule — AGENTS.md, Maintained by hand, the Daily streak line
- rule — AGENTS.md, Known pitfalls, the line on an E2E page clock never set ahead of real time
- earlier — _bmad-output/initiative-my-love/tickets/epic-backlog-fixes/epic-backlog-fixes.md (story 13.3, the dock's Daily flame)

## Notes

- Decision: 2026-12-02 (owner) the phone works out the day change itself, an exception to "the streak is never computed on the device" for the day change only.
- Decision: 2026-12-02 (owner, through the coordinator) the rule applies everywhere the streak shows: the dock fire, Daily's badge and week row, and the Partner page's streak card.
- Decision: 2026-12-02 (owner, through the coordinator) acceptance criteria approved.
- Test: build the new day by saving a streak dated the day before the device's date, never by moving a clock ahead (AGENTS.md).
- Decision: 2026-12-02 (PO) waits on story 1, which rewrites the dock-flame test file this story's test goes in, and on story 3, which changes how the streak reaches the store on sign-in.
- Test helper: `tests/support/helpers/first-frames.ts` records every frame.
- Decision: 2026-12-02 (PO) risk medium: it changes how the streak shows on every open and a rule the whole streak follows; a wrong build could hide a real orange.
- Code: `src/services/dailyStreakCopy.ts` `readSavedStreak` (lines 33 to 42) returns the saved streak whatever its date; the dock's colour is `src/stores/dockDailyFlame.ts`, at `f359a922`.
