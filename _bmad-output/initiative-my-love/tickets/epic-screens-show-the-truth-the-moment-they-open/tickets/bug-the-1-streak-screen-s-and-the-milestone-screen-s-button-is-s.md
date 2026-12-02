---
id: 2
type: bug
title: "The +1 streak screen's and the milestone screen's button is stretched into a tall oval"
parent: epic-screens-show-the-truth-the-moment-they-open
covers: ["R2"]
after: []
assignee: ""
refined: true
hitl: false
risk: low
severity: P2
---

# The +1 streak screen's and the milestone screen's button is stretched into a tall oval

## Description

The button on the +1 streak screen ("See {partner}'s pick" or "Continue") and on the 25-day milestone screen ("Continue") should be a normal bar like Daily's. Today each stretches to about 250 to 430 px tall and draws as an oval. Every test passed while it was broken, from 2026-11-07 to 2026-12-02.

## Reproduction

1. At 390x844, finish a day as the second to answer, so the +1 screen opens.
2. Reach the 25-day milestone, so the milestone screen opens.

Actual: each screen's button is about 250 to 430 px tall, drawn as an oval. Seen on screen (owner).
Expected: each button is a 48 px tall bar, as on Daily.

## Cause Hypothesis

The shared button style grows to fill the space it is in. On Daily the button sits in its own row, so it grows sideways only; on these two screens it sits straight in a tall column, so it grows downward.

## Acceptance Criteria

1. **Each button is a 48 px bar** (R2)
   **Given** a 390x844 screen
   **When** the +1 screen opens, with the partner's pick to see and without, and the milestone screen opens
   **Then** each screen's button measures 48 px tall and spans its column's width
   **And** it sits inside the screen and clear of the dock and the safe areas

2. **The buttons still work** (R2)
   **Given** either screen open
   **When** the person taps its button
   **Then** it does what it does now (shows the partner's pick, or closes the screen), with the same words

3. **Tests and pictures**
   **Given** the test suite
   **When** it runs
   **Then** a Playwright test measures criterion 1 on both screens and fails with the fix reverted
   **And** it saves a screenshot (`page.screenshot()` into `test-results/`) of each screen, and the review opens every one and checks the button is a bar like Daily's

4. **Or: no change is needed, with proof**
   **Given** the reproduction
   **When** it is run on the current code
   **Then** both buttons already measure 48 px tall, with the measurement recorded in Notes; this supersedes 1 to 3

## Boundaries

- Must not change: the shared button style (the PILL class) or any other button that uses it (owner, 2026-12-02).
- Must not change: the rest of the +1 and milestone screens, their motion included.

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-screens-show-the-truth-the-moment-they-open/epic-screens-show-the-truth-the-moment-they-open.md (R2)

## Notes

- Decision: 2026-12-02 (owner) fix it as Daily's own button does: the button sits in a row of its own, so it stays 48 px tall; the shared class is not touched.
- Decision: 2026-12-02 (PO) risk low, severity P2: two buttons look broken on screens shown at a high moment, but they work and no data is touched.
- Decision: 2026-12-02 (owner, through the coordinator) acceptance criteria approved.
- Code: `src/components/DailyQuestion/StreakUp.tsx` line 184 and `src/components/DailyQuestion/Milestone.tsx` line 128 use `PRIMARY_BUTTON`, whose PILL has `flex-1` (`src/components/shared/kitClasses.ts` line 71); Daily wraps its button in `<div className="flex">` (`src/components/DailyQuestion/DailyQuestion.tsx` line 455), at `f359a922`.
