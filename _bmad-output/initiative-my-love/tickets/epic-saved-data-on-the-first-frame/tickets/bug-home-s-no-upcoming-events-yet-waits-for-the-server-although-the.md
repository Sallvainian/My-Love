---
id: 7
type: bug
title: "Home's \"No upcoming events yet\" waits for the server although the saved copy already has none"
parent: epic-saved-data-on-the-first-frame
covers: ["R7"]
after: []
assignee: ""
refined: true
hitl: false
risk: low
severity: P3
---

# Home's "No upcoming events yet" waits for the server although the saved copy already has none

## Description

When the device's saved copy of events already says there are none, Home should show "No upcoming events yet" on its first frame. Today that line appears only after the server answers.

## Reproduction

1. Sign in on an account with no upcoming events, and open Home once online so the empty list is saved on the device.
2. Reload the app; open Home from another view.

Actual: the events area is empty until the server answers, then "No upcoming events yet" appears. Found by reading the code; UNVERIFIED on screen.
Expected: from the first frame Home shows, "No upcoming events yet" is there.

## Cause Hypothesis

Home shows "No upcoming events yet" only after a load from the server has finished, and the saved copy saying there are none does not count as that.

## Acceptance Criteria

1. **The empty line shows on the first frame**
   **Given** an account whose saved copy holds no upcoming events
   **When** Home opens from another view, and after a reload once the start-up screen ends, online and offline
   **Then** every frame in which Home is on screen shows "No upcoming events yet"

2. **The server's answer still wins**
   **Given** "No upcoming events yet" shown from the saved copy
   **When** the server answers with an upcoming event
   **Then** Home shows the event's card in its place

3. **No saved copy still waits**
   **Given** no saved copy of events on the device
   **When** Home opens
   **Then** the events area stays as today until the first load answers, and shows the error when the load fails, as today

4. **Tests cover the condition found and fixed**
   **Given** the test suite
   **When** it runs
   **Then** Playwright tests check Home's first frame for each way in from criterion 1, and cover criteria 2 and 3
   **And** each of those tests saves a screenshot (`page.screenshot()` into `test-results/`) of the first frame Home shows, and the review opens every one and checks it against criterion 1
   **And** each of those checks fails on the current code and passes on the fix

5. **Or: no change is needed, with proof**
   **Given** the reproduction
   **When** it is run on the current code
   **Then** the empty line already shows on the first frame already holds, with the evidence recorded in Notes; this supersedes 1 to 4

## Boundaries

- Out: the app's start-up screen after a reload, which stays until the saved data is read (owner, 2026-11-30), and the sign-in "Loading..." wait of up to 1.5 s, which is deliberate.
- Out: Home's swipe hint and Home's cards popping in (owner, 2026-11-30: not seen).
- Must not change: Home with upcoming events, and the events error line.

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/epic-saved-data-on-the-first-frame.md (R7)
- rule — AGENTS.md, Maintained by hand, the line on saved data showing on a screen's first frame

## Notes

- Found by a code audit on 2026-11-30 of screens that show something wrong or late although the data is already saved on the device.
- Decision: 2026-11-30 (owner) every screen shows its saved data on its first frame, and first-frame tests check it (rule added to AGENTS.md with this ticket).
- Decision: 2026-11-30 (PO) risk low: a wrong build shows "No upcoming events yet" for a moment before the server's events, and loses nothing.
- Decision: 2026-11-30 (owner) acceptance criteria approved.
- Code: `src/components/RelationshipTimers/eventCountdownHelpers.ts` around line 92 (the empty line needs a finished load) and `src/stores/slices/eventsSlice.ts` lines 449-467 (the saved copy read), at `749bdcb6`.
