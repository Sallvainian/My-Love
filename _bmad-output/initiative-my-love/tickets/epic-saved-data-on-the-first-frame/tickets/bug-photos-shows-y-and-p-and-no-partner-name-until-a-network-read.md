---
id: 5
type: bug
title: "Photos shows \"Y\" and \"P\" and no partner name until a network read answers, and never fills them in offline"
parent: epic-saved-data-on-the-first-frame
covers: ["R5"]
after: [4]
assignee: ""
refined: true
hitl: false
risk: low
severity: P3
---

# Photos shows "Y" and "P" and no partner name until a network read answers, and never fills them in offline

## Description

Photos' subtitle "· shared with <partner's name>" and the initials on each photo's owner badge should be right from the first frame, because both names are already saved on the device. Today they wait for a read from the server: until it answers the subtitle has no partner's name and the badges show the fallbacks "Y" and "P", and offline they never fill in.

## Reproduction

1. Sign in on a linked couple where both people have a display name, with photos from each, and open Photos once online.
2. Open Photos again online; then turn the connection off, reload, and open Photos.

Actual: online, the subtitle first lacks "· shared with <name>" and the badges first read "Y" and "P", then change to the names' initials. Offline they stay "Y" and "P" with no partner's name. Found by reading the code; UNVERIFIED on screen.
Expected: from the first frame, the subtitle names the partner and each badge shows the right initial, online and offline.

## Cause Hypothesis

Photos reads both display names from the server once it is on screen, instead of using the names the app already keeps for the signed-in person and the partner, so the fallbacks show until that read answers, and forever when it fails.

## Acceptance Criteria

1. **Names are right on the first frame, online and offline**
   **Given** a linked couple with display names saved on the device and photos from each person
   **When** the person opens Photos from the dock, and again after an offline reload
   **Then** every frame from the action until Photos shows is either the previous screen or Photos with the subtitle "· shared with <partner's name>" and each badge showing the right person's initial: never "Y" or "P" for a person with a name

2. **The fallbacks still cover a missing name**
   **Given** a person or partner with no display name saved
   **When** Photos opens
   **Then** that person's badges show "Y" (own) or "P" (partner) and, with no partner name, the subtitle leaves out "· shared with", as today

3. **A changed name follows**
   **Given** Photos open
   **When** the partner's or the person's saved display name changes
   **Then** the subtitle and badges show the new name's initial without leaving Photos

4. **Tests cover the condition found and fixed**
   **Given** the test suite
   **When** it runs
   **Then** a Playwright test checks the first frame of Photos online and after an offline reload with the names' reads failing, and tests cover criteria 2 and 3
   **And** each of those tests saves a screenshot (`page.screenshot()` into `test-results/`) of the first frame Photos shows, online and offline, and the review opens every one and checks it against criterion 1
   **And** each of those checks fails on the current code and passes on the fix

5. **Or: no change is needed, with proof**
   **Given** the reproduction
   **When** it is run on the current code
   **Then** the right names already show on the first frame already holds, with the evidence recorded in Notes; this supersedes 1 to 4

## Boundaries

- Out: the app's start-up screen after a reload, which stays until the saved data is read (owner, 2026-11-30), and the sign-in "Loading..." wait of up to 1.5 s, which is deliberate.
- Must not change: the badge colours, the "Uploaded by …" text a screen reader gets, and the rest of the subtitle.

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/epic-saved-data-on-the-first-frame.md (R5)
- rule — AGENTS.md, Maintained by hand, the line on saved data showing on a screen's first frame

## Notes

- Found by a code audit on 2026-11-30 of screens that show something wrong or late although the data is already saved on the device.
- Decision: 2026-11-30 (owner) every screen shows its saved data on its first frame, and first-frame tests check it (rule added to AGENTS.md with this ticket).
- Decision: 2026-11-30 (PO) risk low: only a name and an initial change, and the fallbacks still cover a missing name.
- Decision: 2026-11-30 (owner) acceptance criteria approved.
- Code: `src/components/PhotoGallery/PhotoGallery.tsx` lines 59-87 read the names on mount; the saved names are `state.partner.displayName` and `state.ownProfile.displayName`, at `749bdcb6`.
