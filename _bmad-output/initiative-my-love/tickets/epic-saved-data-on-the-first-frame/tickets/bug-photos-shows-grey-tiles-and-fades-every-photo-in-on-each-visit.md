---
id: 4
type: bug
title: "Photos shows grey tiles and fades every photo in on each visit, though the images are saved"
parent: epic-saved-data-on-the-first-frame
covers: ["R4"]
after: []
assignee: ""
refined: true
hitl: false
risk: medium
severity: P3
---

# Photos shows grey tiles and fades every photo in on each visit, though the images are saved

## Description

When Photos opens, every photo whose image is saved on the device should be on screen at once, fully visible. Today each tile shows a grey box first, then its photo fades in, on every visit, even though the image is already in the device's image cache. Seen on screen.

## Reproduction

1. Sign in on an account with photos and open Photos once, online, so the images are saved on the device.
2. Go to another view, then open Photos again from the dock; then reload the page while on Photos; then repeat both with the connection off.

Actual: every tile is grey first, then its photo fades in over about a third of a second. Tiles scrolled into view do the same.
Expected: from the first frame in which Photos is on screen, every tile whose image is saved shows its photo, fully visible, with no grey box and no fade.

## Cause Hypothesis

- A tile asks for its image only after the browser reports it on screen, so the first frames have no image.
- The saved image is then read from the device's storage, which answers only after the screen is drawn.
- The image starts invisible and fades in once it has loaded, every time a tile appears.

## Acceptance Criteria

1. **Saved photos show fully on the first frame**
   **Given** an account with photos whose images are saved on the device
   **When** the person opens Photos from the dock (the first time since the page loaded and again later), reloads the page on Photos, and does both again offline
   **Then** every frame from the action until the photos show is either the previous screen or Photos with each saved photo fully visible: no grey box, no pulsing placeholder, no fade

2. **Saved photos scrolled into view show at once**
   **Given** Photos open with more saved photos than fit on the screen
   **When** the person scrolls down to them, including the next set of tiles revealed by scrolling
   **Then** each saved photo comes into view fully visible, with no grey box and no fade

3. **A photo not saved on the device still loads as today**
   **Given** a photo whose image is not saved on the device
   **When** Photos shows its tile online, and again offline
   **Then** online it shows the loading placeholder until the download lands, and offline it shows "Not saved on this device", as today

4. **Tests cover the condition found and fixed**
   **Given** the test suite
   **When** it runs
   **Then** Playwright tests check, on each way in from criterion 1, that no frame from the action until the photos show has a grey box, placeholder or fade, and cover criteria 2 and 3
   **And** each of those tests saves a screenshot (`page.screenshot()` into `test-results/`) of the first frame Photos shows on each way in, and the review opens every one and checks it against criterion 1
   **And** each of those checks fails on the current code and passes on the fix

5. **Or: no change is needed, with proof**
   **Given** the reproduction
   **When** it is run on the current code
   **Then** every saved photo already shows fully on the first frame already holds, with the evidence recorded in Notes; this supersedes 1 to 4

## Boundaries

- Out: the app's start-up screen after a reload, which stays until the saved data is read (owner, 2026-11-30), and the sign-in "Loading..." wait of up to 1.5 s, which is deliberate.
- Must not change: a photo is never shown under another account; an image is shown only for the signed-in account, as today.
- Must not change: the full-screen viewer, the upload flow, and what a tile shows when its image is not saved on the device.

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/epic-saved-data-on-the-first-frame.md (R4)
- rule — AGENTS.md, Maintained by hand, the line on saved data showing on a screen's first frame
- related — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/tickets/bug-a-love-note-s-picture-shows-a-spinner-box-and-changes-the-row-s.md (the same saved-image delay in Love Notes)

## Notes

- Found by a code audit on 2026-11-30 of screens that show something wrong or late although the data is already saved on the device.
- Decision: 2026-11-30 (owner) every screen shows its saved data on its first frame, and first-frame tests check it (rule added to AGENTS.md with this ticket).
- Decision: 2026-11-30 (PO) risk medium: the fix changes how saved images are read for display, and a wrong build could show a photo from the account that used the device before, or leak memory on a long gallery; no photo is lost.
- Decision: 2026-11-30 (owner) acceptance criteria approved.
- Code: `src/components/PhotoGallery/PhotoGridItem.tsx` lines 38-125 (the on-screen check, the placeholder and the opacity fade) and `src/hooks/usePhotoImage.ts` (the cache read after the first draw), at `749bdcb6`.
