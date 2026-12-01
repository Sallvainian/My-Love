---
id: 3
type: bug
title: "Daily, Photos, Partner and Settings show a full-screen spinner the first time each opens after a load"
parent: epic-saved-data-on-the-first-frame
covers: ["R3"]
after: []
assignee: ""
refined: true
hitl: false
risk: medium
severity: P3
---

# Daily, Photos, Partner and Settings show a full-screen spinner the first time each opens after a load

## Description

Tapping Daily, Photos, Partner or Settings should show that screen at once. Today, the first time each opens after the app loads, a full-screen spinner shows while that screen's code downloads. Seen on screen.

## Reproduction

1. Sign in, reload the app and wait for Home.
2. Tap Daily in the dock; repeat for Photos, Partner and Settings (the gear, or the capsule's sixth button in the side-column form), reloading before each.

Actual: a full-screen spinner shows before each screen, the first time it opens after a load.
Expected: from the tap, every frame is either Home or the new screen with its saved data.

## Cause Hypothesis

Each of these screens' code is fetched only when it is first opened, and the app shows a full-screen spinner while it arrives.

## Acceptance Criteria

1. **No spinner between a tap and the screen**
   **Given** the app loaded and showing Home, online
   **When** the person taps Daily, Photos, Partner or Settings for the first time since the load
   **Then** every frame from the tap until the screen shows is either Home or that screen with its saved data: no full-screen spinner

2. **The same holds offline once the app has loaded**
   **Given** the app loaded online, then the connection turned off
   **When** the person opens each of those screens for the first time since the load
   **Then** each shows with no full-screen spinner and no error

3. **A reload straight onto one of those screens**
   **Given** the app on Daily, Photos, Partner or Settings
   **When** the person reloads
   **Then** once the start-up screen ends, that screen shows with its saved data and no full-screen spinner

4. **Tests cover the condition found and fixed**
   **Given** the test suite
   **When** it runs
   **Then** Playwright tests check, for each of the four screens, that no frame from the tap until the screen shows is a spinner, offline included, and cover criterion 3
   **And** each of those tests saves a screenshot (`page.screenshot()` into `test-results/`) of the first frame each screen shows after the tap, and the review opens every one and checks it against criterion 1
   **And** each of those checks fails on the current code and passes on the fix

5. **Or: no change is needed, with proof**
   **Given** the reproduction
   **When** it is run on the current code
   **Then** every screen already shows with no spinner already holds, with the evidence recorded in Notes; this supersedes 1 to 4

## Boundaries

- Out: the app's start-up screen after a reload, which stays until the saved data is read (owner, 2026-11-30), and the sign-in "Loading..." wait of up to 1.5 s, which is deliberate.
- Out: Love Notes, which backlog bug 9 covers.
- Must not change: how long the app takes to show its first screen after a reload; the start-up screen must not stay longer because of this fix.

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/epic-saved-data-on-the-first-frame.md (R3)
- rule — AGENTS.md, Maintained by hand, the line on saved data showing on a screen's first frame
- related — _bmad-output/backlog/bug-love-notes-shows-its-notes-late-and-fades-them-in-when-it-opens.md (backlog bug 9, criterion 1: the same spinner for Love Notes)

## Notes

- Found by a code audit on 2026-11-30 of screens that show something wrong or late although the data is already saved on the device.
- Decision: 2026-11-30 (owner) every screen shows its saved data on its first frame, and first-frame tests check it (rule added to AGENTS.md with this ticket).
- Decision: 2026-11-30 (PO) risk medium: the fix changes when screens' code is downloaded on every load, and a wrong build could slow the first screen or break offline opening; no data is affected.
- Bug 9 has the same cause for Love Notes; whichever of the two is built first sets the approach, and the other follows it.
- Decision: 2026-11-30 (owner) acceptance criteria approved.
- Code: `src/App.tsx` lines 64-103 (the lazily loaded views and the full-screen spinner), at `749bdcb6`.
