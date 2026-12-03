---
type: epic
title: "Screens Show the Truth the Moment They Open"
parent: initiative-my-love
covers: []
sources: []
companions: []
after: []
refined: true
risk: high
status: done
---

# Screens Show the Truth the Moment They Open

## Description

Six changes the owner listed on 2026-12-02, built in one unattended run. Two fix how the streak looks: today's flame in the week row is filled once both have answered (story 1), and the +1 and milestone screens' button is a normal bar, not a tall oval (story 2). Three make the streak and names right on the first frame: after a sign-in with nothing saved (story 3), on a new day (story 4), and, in the iPhone app, when the partner answers while the app is closed (story 5). The last makes every log-out send the next sign-in to Home (story 6). Each story's file holds its criteria. Every visible change carries the screenshot check, and every changed control the 390x844 measurement check, from the product owner's rules.

## Outcome

The couple open the app and see the true streak, names and screen at once, and the streak screens look as designed. Signal: each story's first-frame, screenshot and measurement tests pass and fail with their change reverted.

## Requirements

R1 (owner, 2026-12-02, item 1): In the streak week row on Daily and on the Partner page's streak card, today answered by both is a filled orange flame with an edge in the contrasting colour (white in dark mode, near-black in light mode); today not yet answered by both stays the grey outline. Met when both screens show it in both modes.

R2 (owner, 2026-12-02, item 2): The +1 streak screen's and the 25-day milestone screen's button is a 48 px tall bar. Met when both measure 48 px tall at 390x844.

R3 (owner, 2026-12-02, item 3): After a sign-in with nothing saved on the device (a new device, or after a log-out), the first screen shows the right dock fire, and Settings shows the profile and partner names on its first frame. Met when no frame from the sign-in tap shows the plain fire for a done day or an empty name.

R4 (owner, 2026-12-02, item 4): When the saved streak is from a date before the device's date, a saved orange today shows as not yet done everywhere the streak shows (the dock fire, Daily's badge and week row, and the Partner page's streak card) until the server answers. Met when no frame on a new day shows yesterday's orange as today's before the server's answer.

R5 (owner, 2026-12-02, item 5): In the iPhone app, the partner's second answer reaches the saved couple streak through the both-answered push, which carries the couple's streak exactly as the server works it out, so the app opens with the orange fire without waiting for the server. Met when the shell opens orange from a pushed streak before the server's streak read answers.

R6 (owner, 2026-12-02, item 6): When a signed-in session ends on the page (Log out, Log out of all devices, or a session ended elsewhere), the view becomes Home and the address /; a signed-out visit to a /settings/... link still lands on that page after sign-in. Met when signing in after a log-out from Settings shows Home at /.

## Done when

- Each story's Playwright tests pass and each fails with its change reverted (R1 to R4, R6).
- Every new look has a screenshot from the test that the review opened and checked against its story, light and dark for R1 (R1 to R5).
- The streak row's today flame and both streak-screen buttons measure right at 390x844 and sit clear of the dock and safe areas (R1, R2).
- The first-frame tests for sign-in, a new day and a pushed answer check every frame from the action until the data shows (R3, R4, R5).
- The shell's pushed answer is proven with the simulator driver's push, with no person or real phone (R5).
- AGENTS.md's Daily streak line states the owner-approved day-change exception (R4) and that the both-answered push's streak is a server answer the shell saves as given (R5).

## Boundaries

- Out: the app's start-up screen after a reload, which stays until the saved data is read (owner, 2026-11-30).
- Out: the +1 screen's own week row (check marks and rings), which story 1 does not change.
- Out: the shared button class (PILL) and every other button that uses it (owner, 2026-12-02).
- Out: any change to the push wording, sound or banner.
- Out: pushes on the website and the Home Screen web app, which receive none; they get the streak from the server when they open, with story 4's new-day rule.

## References

- parent — _bmad-output/initiative-my-love/initiative-my-love.md, Requirements R5 to R9 (the streak, its colours and its milestones)
- rule — AGENTS.md, Maintained by hand, the Daily streak line (story 4 changes it) and the line on saved data showing on a screen's first frame
- earlier — _bmad-output/initiative-my-love/tickets/epic-backlog-fixes/epic-backlog-fixes.md (story 13.3, the dock's Daily flame)
- earlier — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/epic-saved-data-on-the-first-frame.md (epic 15, first-frame tests)

## Notes

- Decision: 2026-12-02 (owner) the six changes form one epic, built in one unattended run; no ticket needs a person and none has a checkpoint: tests decide done.
- Decision: 2026-12-02 (owner) story 4 is an exception to "the streak is never computed on the device", for the day change only; AGENTS.md's Daily streak line changes in the same commit.
- Decision: 2026-12-02 (owner) story 2 keeps the shared button class and fixes each screen as Daily's own button row does.
- Decision: 2026-12-02 (PO) build order 1, 2, 6, 3, 4, 5, ids kept as the owner numbered them: the two looks first (small, independent); story 6 before story 3, because story 3's sign-in after a log-out must land on Home; story 5 last, after story 4, because a streak a push saves is read through story 4's day rule.
- Decision: 2026-12-02 (PO) risk high, from story 5: it adds native push handling to the shell and writes account data from a push; a wrong build could show another account's streak on a shared phone.
- Source conflict (settled): R3 — after a sign-in tap the app shows no "Loading..." screen; the button reads "Signing in..." until the password is accepted. Decision: 2026-12-02 (owner, through the coordinator) no new screen: the button keeps saying "Signing in..." during a wait of up to 1.5 s, then the app opens with the right fire and names.
- Source conflict (settled): R5 — the website and the Home Screen web app receive no pushes. Decision: 2026-12-02 (owner, through the coordinator) drop the website half; story 5 is the iPhone app only.
- Decision: 2026-12-02 (owner, through the coordinator) the server puts the couple's streak, in the shape get_couple_streak returns, inside the both-answered push; the phone saves exactly what the server sent and never works it out. No second exception to "never computed on the device".
- Decision: 2026-12-02 (owner, through the coordinator) story 4's new-day rule applies everywhere the streak shows: the dock fire, Daily's badge and week row, and the Partner page's streak card.
- Decision: 2026-12-02 (owner, through the coordinator) epic 16 is built before epic 10 (Remove Moods); epic 10's after names it.
- Decision: 2026-12-02 (owner, through the coordinator) story 5's approach (a notification service extension, a shared store, a small plugin) is proven first in story 5 itself; if it cannot be done the story stops and reports, with no workaround. The reinstall of the iPhone app after merge is the coordinator's, outside the story.
- Decision: 2026-12-02 (owner, through the coordinator) all six stories approved.
- Covers no initiative R line directly, as epics 12, 14 and 15 do not; stories 1, 4 and 5 serve initiative R7 (the streak's colours).
- Decision: 2026-12-03 the epic is closed and its Done when accepted as met (owner, 2026-12-02, verdict accepted-with-open-items, on one condition: the retrospective's actions 1 to 4 go onto pull request #566 before it merges). The condition is met: `5db55a92` (the sign-in wait survives a second notice, S1), `2bea9d61` (a log-out on the admin panel closes it, S5), `68a27147` (failure recordings back on, V6) and `93e02fcc` (the new-day rule pinned to the phone's date and the clock set, V1 and V3) are on #566's branch, and every check is green at `93e02fcc`. R1 to R6 and every Done when line have evidence at `loop/integration` `177104c7` (the retrospective's own runs) and on #566. Caveats kept: each test failing with its change reverted, and the simulator proof of R5, are from the plans' records, not run again; R3 held on the tested paths until S1's fix; R4 covers a saved orange streak only, as the requirement says. Not yet known, and only after the deploy and the reinstall: the hosted server's streak read (DW-648) and a push to an app closed for a minute on a real phone (DW-650, which waits on the owner agreeing to that check). Open after closure: DW-641 to DW-652 from the builds; DW-656 to DW-661 from the retrospective (S2, S3, S4, S6, V5, repeated test steps); DW-641 and DW-642 are settled when #566 merges; the retrospective's rule actions 7 to 10 and open question 4 are the owner's. An unmerged follow-up branch, `fix/streak-day-edges-and-plus-one-wait`, builds on #566 and changes S2 and S3. Nothing was dropped. The code reaches main when #566 merges. Record: `epic-screens-show-the-truth-the-moment-they-open-retrospective.md`.
