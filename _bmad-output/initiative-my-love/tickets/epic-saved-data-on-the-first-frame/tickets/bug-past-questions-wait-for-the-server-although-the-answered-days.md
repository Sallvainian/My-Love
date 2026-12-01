---
id: 6
type: bug
title: "Past questions wait for the server although the answered days are saved on the device"
parent: epic-saved-data-on-the-first-frame
covers: ["R6"]
after: []
assignee: ""
refined: true
hitl: false
risk: medium
severity: P3
---

# Past questions wait for the server although the answered days are saved on the device

## Description

Partner's Past questions card and the Past questions page should show the answered days at once, because they are saved on the device. Today the server is asked first and the saved days are used only when that read fails, so the card pops in late and the page shows "Loading your past questions..." on every visit. Seen on screen.

## Reproduction

1. Sign in on a linked couple with several answered daily questions, and open Partner and its Past questions page once online so the days are saved on the device.
2. Open Partner from the dock; open Past questions; reload on each; repeat online with a slow connection.

Actual: Partner's Past questions card appears after a pause, and the Past questions page shows "Loading your past questions..." before the list.
Expected: from the first frame, the card and the page show the saved days, then update when the server answers.

## Cause Hypothesis

The past-questions load reads the server first and falls back to the saved days only when that read fails, so a working connection always shows the loading state first.

## Acceptance Criteria

1. **Saved days show on the first frame**
   **Given** a linked couple with answered days saved on the device
   **When** the person opens Partner from the dock, opens Past questions, and reloads on each, online and with the server's reads failing
   **Then** every frame from the action until the days show is either the previous screen or the card or page with the saved days: no "Loading your past questions...", no empty card, no late pop-in

2. **The server's answer still replaces the saved days**
   **Given** the saved days shown
   **When** the server answers with a day the device did not have, or with a changed day
   **Then** the list shows the server's days, and the device saves them as today

3. **Only the current partner's days show**
   **Given** saved days from an earlier pairing on the device
   **When** Partner and Past questions open
   **Then** no earlier pairing's day shows at any frame, as the saved copy's rules require today

4. **Nothing saved still loads as today**
   **Given** no answered days saved on the device
   **When** Past questions opens
   **Then** it shows "Loading your past questions..." until the server answers, as today

5. **Tests cover the condition found and fixed**
   **Given** the test suite
   **When** it runs
   **Then** Playwright tests check, on each way in from criterion 1, that no frame from the action until the days show has the loading state or an empty card, and cover criteria 2 to 4
   **And** each of those tests saves a screenshot (`page.screenshot()` into `test-results/`) of the first frame the card and the page show on each way in, and the review opens every one and checks it against criterion 1
   **And** each of those checks fails on the current code and passes on the fix

6. **Or: no change is needed, with proof**
   **Given** the reproduction
   **When** it is run on the current code
   **Then** the saved days already show on the first frame already holds, with the evidence recorded in Notes; this supersedes 1 to 5

## Boundaries

- Out: the app's start-up screen after a reload, which stays until the saved data is read (owner, 2026-11-30), and the sign-in "Loading..." wait of up to 1.5 s, which is deliberate.
- Must not change: how the device saves days (the daily-days copy's rules in AGENTS.md), paging in older days, and the "Same pick on …" summary.

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/epic-saved-data-on-the-first-frame.md (R6)
- rule — AGENTS.md, Maintained by hand, the line on saved data showing on a screen's first frame
- rule — AGENTS.md, Maintained by hand, the Daily days line (the saved copy's rules)

## Notes

- Found by a code audit on 2026-11-30 of screens that show something wrong or late although the data is already saved on the device.
- Decision: 2026-11-30 (owner) every screen shows its saved data on its first frame, and first-frame tests check it (rule added to AGENTS.md with this ticket).
- Decision: 2026-11-30 (PO) risk medium: a wrong build could show days from an earlier pairing or an out-of-date day, which the saved copy's partner rules exist to prevent; no answer is lost.
- Decision: 2026-11-30 (owner) acceptance criteria approved.
- Code: `src/stores/slices/dailyHistorySlice.ts` lines 191-273 (server first, copy only in the failure path) and `src/components/PartnerView/PastQuestionsPage.tsx` lines 252-260 (the loading block), at `749bdcb6`.
