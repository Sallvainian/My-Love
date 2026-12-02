---
id: 1
type: story
title: "Today's flame in the streak week row is filled once both have answered"
parent: epic-screens-show-the-truth-the-moment-they-open
covers: ["R1"]
after: []
assignee: ""
refined: true
hitl: false
risk: low
---

# Today's flame in the streak week row is filled once both have answered

## Description

Today's flame in the streak week row should show that today is done. Today it stays an outline even once both have answered, so it looks unfinished beside the filled days. The row is shared by Daily and the Partner page's streak card, and both change.

## Acceptance Criteria

1. **Today done is a filled flame with a contrasting edge** (R1)
   **Given** both partners have answered today's question
   **When** the person opens Daily, and the Partner page, in light mode and in dark mode
   **Then** today's flame in the week row is filled orange
   **And** its edge is white in dark mode and near-black in light mode, so it stands out from the other answered days

2. **Today not yet done stays the grey outline** (R1)
   **Given** today's question is not yet answered by both
   **When** the person opens Daily and the Partner page
   **Then** today's flame is the grey outline it is now

3. **The other dates do not change** (R1)
   **Given** a week with answered, missed and not-yet-reached dates
   **When** the row shows
   **Then** answered dates are filled orange, missed ones filled blue and the rest filled grey, as now, with no edge

4. **Today's flame keeps its size and place** (R1)
   **Given** a 390x844 screen, today done, light and dark mode
   **When** a Playwright test measures the row on Daily and on the Partner page
   **Then** today's flame is the same width and height as the other six (26 px), and the row sits inside the screen and clear of the dock and the safe areas

5. **Tests and pictures**
   **Given** the test suite
   **When** it runs
   **Then** the existing unit and Playwright tests of the row, which expect today unfilled, expect criteria 1 and 2
   **And** the Playwright test this story adds saves a screenshot (`page.screenshot()` into `test-results/`) of Daily's row and the Partner card's row with today done, in light and in dark mode, and with today not done, and the review opens every one and checks it against criteria 1 to 3
   **And** the fill and edge checks fail with the change reverted; the size check of criterion 4 is a guard, since the outline is the same size

## Boundaries

- Must not change: the +1 screen's own week row (check marks, a cold flame and dashed rings), which draws without a today date.
- Must not change: the dock's Daily flame and Daily's streak chip.

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-screens-show-the-truth-the-moment-they-open/epic-screens-show-the-truth-the-moment-they-open.md (R1)
- parent — _bmad-output/initiative-my-love/initiative-my-love.md, Requirements R7 (grey until done, orange once done)

## Notes

- Decision: 2026-12-02 (owner) today done is a filled orange flame with a contrasting edge, white in dark mode and near-black in light mode; this replaces the orange outline that `0453cb66` drew.
- Tests to update (owner): `src/components/shared/__tests__/StreakRow.test.tsx` and `tests/e2e/daily/daily-dock-flame.spec.ts` (its today-outline checks).
- Assumption: near-black in light mode and white in dark mode is the app's ink colour, which already switches between the two.
- Decision: 2026-12-02 (PO) risk low: one shared row's look on two screens; no data is touched.
- Decision: 2026-12-02 (owner, through the coordinator) acceptance criteria approved.
- Code: `src/components/shared/StreakWeek.tsx` `WeekFlame` adds `fill-current` to every date except today (line 51), at `f359a922`.
