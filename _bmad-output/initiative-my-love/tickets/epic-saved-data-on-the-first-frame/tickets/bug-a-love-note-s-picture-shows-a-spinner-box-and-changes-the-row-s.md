---
id: 2
type: bug
title: "A love note's picture shows a spinner box and changes the row's height each time it scrolls into view"
parent: epic-saved-data-on-the-first-frame
covers: ["R2"]
after: [1]
assignee: ""
refined: true
hitl: false
risk: medium
severity: P3
---

# A love note's picture shows a spinner box and changes the row's height each time it scrolls into view

## Description

A love note with a picture should show its picture at its final size whenever it comes into view, because the image is saved on the device. Today the note first shows a box with a spinner, then the picture, and the row changes height, every time the note scrolls into view.

## Reproduction

1. Sign in on a linked couple whose thread holds picture notes, and open Love Notes once online so the images are saved on the device.
2. Scroll the picture notes out of view and back; leave Love Notes and come back; reload on Love Notes; repeat offline.

Actual: each picture note shows a spinner box first, then the picture, and the row's height changes when the picture lands. Found by reading the code; UNVERIFIED on screen.
Expected: each saved picture shows at its final size from the first frame the note is on screen, with no spinner box and no height change.

## Cause Hypothesis

- A note's row starts with no image each time it is drawn, so the spinner box shows first.
- The saved picture is read from the device's storage only after the row is drawn, and the row's height changes when the picture arrives.

## Acceptance Criteria

1. **Saved pictures show at their final size on the first frame**
   **Given** picture notes whose images are saved on the device
   **When** the notes come into view by scrolling, by opening Love Notes (from the dock and on Back), and by a reload, online and offline
   **Then** every frame in which a picture note is on screen shows its picture at its final size: no spinner box, and the row's height never changes once drawn

2. **A picture not saved on the device still loads as today**
   **Given** a picture note whose image is not saved on the device
   **When** it comes into view online
   **Then** it shows its loading state until the download lands, and its error and retry as today when the download fails

3. **Tests cover the condition found and fixed**
   **Given** the test suite
   **When** it runs
   **Then** Playwright tests check, for each way in from criterion 1, that a saved picture note shows no spinner box and keeps its height from its first frame, and cover criterion 2
   **And** each of those tests saves a screenshot (`page.screenshot()` into `test-results/`) of the first frame each saved picture note shows, and the review opens every one and checks it against criterion 1
   **And** each of those checks fails on the current code and passes on the fix

4. **Or: no change is needed, with proof**
   **Given** the reproduction
   **When** it is run on the current code
   **Then** every saved picture already shows at its final size on the first frame already holds, with the evidence recorded in Notes; this supersedes 1 to 3

## Boundaries

- Out: the app's start-up screen after a reload, which stays until the saved data is read (owner, 2026-11-30), and the sign-in "Loading..." wait of up to 1.5 s, which is deliberate.
- Out: the notes' fade and names, which backlog bug 9 covers.
- Must not change: a picture is shown only for the signed-in account; the uploading overlay on a note being sent; the full-screen picture view.
- Must not change: where Back lands in the thread (story 14.2, and story 1 of this epic).

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/epic-saved-data-on-the-first-frame.md (R2)
- rule — AGENTS.md, Maintained by hand, the line on saved data showing on a screen's first frame
- related — _bmad-output/backlog/bug-love-notes-shows-its-notes-late-and-fades-them-in-when-it-opens.md (backlog bug 9)
- related — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/tickets/bug-back-lands-a-page-too-high-while-older-notes-load.md (story 1, once backlog bug 10: a row-height change also moves where Back lands)
- related — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/tickets/bug-photos-shows-grey-tiles-and-fades-every-photo-in-on-each-visit.md (the same saved-image delay in Photos)

## Notes

- Found by a code audit on 2026-11-30 of screens that show something wrong or late although the data is already saved on the device.
- Decision: 2026-11-30 (owner) every screen shows its saved data on its first frame, and first-frame tests check it (rule added to AGENTS.md with this ticket).
- Decision: 2026-11-30 (PO) risk medium: the fix changes how saved images are read and how a row measures, and a wrong build could show another account's picture or move the thread's scroll position; no note is lost.
- Decision: 2026-11-30 (owner) acceptance criteria approved.
- Code: `src/components/love-notes/LoveNoteMessage.tsx` lines 98-395 (image state starting empty, the cache read at line 216, the spinner at 391), at `749bdcb6`.
