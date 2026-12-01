---
id: 8
type: bug
title: "Settings › Profile shows the email a moment after the page"
parent: epic-saved-data-on-the-first-frame
covers: ["R8"]
after: []
assignee: ""
refined: true
hitl: false
risk: low
severity: P3
---

# Settings › Profile shows the email a moment after the page

## Description

Settings › Profile should show the account's email on its first frame, because the app already holds it. Today the email appears a moment after the page.

## Reproduction

1. Sign in and open Settings, then Profile; reload on Profile; repeat offline.

Actual: the page draws without the email, which appears a moment later. Found by reading the code; UNVERIFIED on screen.
Expected: the email is there on the page's first frame.

## Cause Hypothesis

The page reads the email from the stored sign-in each time it opens, which answers after the first draw, instead of using the email the app already holds for the signed-in person.

## Acceptance Criteria

1. **The email shows on the first frame**
   **Given** a signed-in account
   **When** the person opens Settings › Profile, and reloads on it, online and offline
   **Then** every frame in which Profile is on screen shows the account's email

2. **Tests cover the condition found and fixed**
   **Given** the test suite
   **When** it runs
   **Then** a Playwright test checks Profile's first frame on each way in from criterion 1
   **And** each of those tests saves a screenshot (`page.screenshot()` into `test-results/`) of the first frame Profile shows, and the review opens every one and checks it against criterion 1
   **And** each of those checks fails on the current code and passes on the fix

3. **Or: no change is needed, with proof**
   **Given** the reproduction
   **When** it is run on the current code
   **Then** the email already shows on the first frame already holds, with the evidence recorded in Notes; this supersedes 1 to 2

## Boundaries

- Out: the app's start-up screen after a reload, which stays until the saved data is read (owner, 2026-11-30), and the sign-in "Loading..." wait of up to 1.5 s, which is deliberate.
- Must not change: the rest of Profile and how the email is edited, if it can be.

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/epic-saved-data-on-the-first-frame.md (R8)
- rule — AGENTS.md, Maintained by hand, the line on saved data showing on a screen's first frame

## Notes

- Found by a code audit on 2026-11-30 of screens that show something wrong or late although the data is already saved on the device.
- Decision: 2026-11-30 (owner) every screen shows its saved data on its first frame, and first-frame tests check it (rule added to AGENTS.md with this ticket).
- Decision: 2026-11-30 (PO) risk low: one line of text on one page.
- Decision: 2026-11-30 (owner) acceptance criteria approved.
- Code: `src/components/Settings/ProfilePage.tsx` lines 51-65 read the email from the session after the first draw; the app holds it as `state.userEmail`, at `749bdcb6`.
