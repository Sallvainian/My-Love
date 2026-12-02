---
id: 3
type: story
title: "The first screen after sign-in already shows the right dock fire and names"
parent: epic-screens-show-the-truth-the-moment-they-open
covers: ["R3"]
after: [6]
assignee: ""
refined: true
hitl: false
risk: medium
---

# The first screen after sign-in already shows the right dock fire and names

## Description

With nothing saved on the device, on a new device or after a log-out (which deletes the saved copies), the first screen after sign-in should already show the right dock fire, and Settings the profile and partner names. Today the dock draws the plain fire and Settings draws empty names until the server answers, and a sign-in on the same page after a log-out also skips the start-up reads. The app reads the couple streak, profile and partner while the sign-in button keeps saying "Signing in...", for up to 1.5 s after the password is accepted. It relies on story 6, which makes a sign-in after a log-out land on Home.

## Acceptance Criteria

1. **New device: right fire on the first screen** (R3)
   **Given** a linked couple who have both answered today, and nothing saved on the device
   **When** the person taps sign-in
   **Then** every frame from the tap is either the sign-in screen with its button reading "Signing in..." or Home with the orange dock fire; no frame shows the plain fire
   **And** no new screen shows between the two

2. **After a log-out on the same page** (R3)
   **Given** the same couple, after a log-out and with no reload
   **When** the person signs in again
   **Then** criterion 1 holds

3. **Names on Settings' first frame** (R3)
   **Given** criterion 1 or 2 has run
   **When** the person opens Settings
   **Then** Settings' first frame shows the profile name and the partner's name

4. **The wait never passes 1.5 s** (R3)
   **Given** the streak, profile or partner read does not answer
   **When** 1.5 s pass after the password is accepted
   **Then** the button stops saying "Signing in..." and the app opens anyway, and the fire and names fill in when their reads answer, as now
   **And** a failed read opens the app with what it shows today

5. **Tests and pictures**
   **Given** the test suite
   **When** it runs
   **Then** a first-frame Playwright test checks every frame from the sign-in tap for criteria 1 and 2 and the first frame of Settings for criterion 3
   **And** it saves a screenshot (`page.screenshot()` into `test-results/`) of the first screen after sign-in and of Settings' first frame, and the review opens every one and checks it against criteria 1 to 3
   **And** each check fails with the change reverted

## Boundaries

- Must not change: the start-up screen after a reload.
- Must not change: a wrong password still shows its error at once, with no added wait.
- Must not change: nothing from the previous account shows after a log-out and a sign-in as another account.

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-screens-show-the-truth-the-moment-they-open/epic-screens-show-the-truth-the-moment-they-open.md (R3)
- rule — AGENTS.md, Maintained by hand, the line on saved data showing on a screen's first frame (the sign-in wait of up to 1.5 s)

## Notes

- Decision: 2026-12-02 (owner) a wait of up to 1.5 s after sign-in is allowed for these reads.
- Decision: 2026-12-02 (owner, through the coordinator) no new screen: the sign-in button keeps saying "Signing in..." during the wait, then the app opens with the right fire and names.
- Decision: 2026-12-02 (owner, through the coordinator) acceptance criteria approved.
- Test helper: `tests/support/helpers/first-frames.ts` records every frame.
- Decision: 2026-12-02 (PO) risk medium: it changes the sign-in path every person takes, and a wrong build could show the previous account's names or slow every sign-in.
- Code: a same-page sign-in skips `initializeApp` (`src/stores/slices/settingsSlice.ts` line 76, a module flag never reset; `src/App.tsx` line 451, a ref never reset); the button's "Signing in..." is `src/components/LoginScreen/LoginScreen.tsx` line 363, at `f359a922`.
