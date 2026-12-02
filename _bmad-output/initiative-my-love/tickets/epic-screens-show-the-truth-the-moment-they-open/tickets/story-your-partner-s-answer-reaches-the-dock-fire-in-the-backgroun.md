---
id: 5
type: story
title: "Your partner's answer reaches the dock fire in the background"
parent: epic-screens-show-the-truth-the-moment-they-open
covers: ["R5"]
after: [4]
assignee: ""
refined: true
hitl: false
risk: high
---

# Your partner's answer reaches the dock fire in the background

## Description

In the iPhone app, when the partner answers second, the "You both answered" push should carry the couple's streak from the server and save it on the phone, so the app opens with the orange fire without waiting for the server. Today the app opens with the plain fire until the server answers. The approach is proven first, on the simulator; if it cannot be done, the story stops and reports. It relies on story 4: a streak a push saves is read through its new-day rule.

## Acceptance Criteria

1. **First: the approach works on the simulator** (R5)
   **Given** the shell built with a notification service extension (which runs when a push marked mutable-content arrives) and a store shared between the extension and the app (an App Group)
   **When** `sim push` sends a mutable-content push carrying a streak to the shell while it is closed, and the app is then opened
   **Then** the extension has written the streak into the shared store, keyed by the signed-in account, and the app reads it back through a small Capacitor plugin
   **And** if any part cannot be made to work, the story stops here and reports what failed and why, with no workaround built

2. **The server puts the streak in the push** (R5)
   **Given** the partner answers second
   **When** the server sends the both-answered push
   **Then** the push carries, for the account it is sent to, the couple's streak in the shape get_couple_streak returns for that account, and is marked mutable-content
   **And** its wording, sound, banner and grouping are unchanged

3. **The shell opens orange from the pushed streak** (R5)
   **Given** the iPhone app closed, and separately in the background, signed in, with today not yet done
   **When** the both-answered push arrives and the person opens the app by tapping the banner and by the app icon
   **Then** the dock fire is orange on the first frame, before the server's streak read answers
   **And** the phone saves exactly the streak the push carried and never works one out itself

4. **Only the signed-in account's streak changes** (R5)
   **Given** the push is for an account not signed in on the phone, or the phone is signed out
   **When** it arrives and the app opens
   **Then** the saved streak does not change, and the next sign-in shows no streak from it

5. **The server's answer still wins** (R5)
   **Given** criterion 3
   **When** the server's streak answers
   **Then** the dock shows the server's answer

6. **A log-out deletes what a push saved** (R5)
   **Given** a push has written a streak into the shared store
   **When** the person logs out and another account signs in on the phone
   **Then** the shared store holds nothing from the first account, and nothing the push saved shows

7. **An older app or the website is unaffected** (R5)
   **Given** an installed iPhone app without the new plugin, or the website
   **When** it starts
   **Then** it starts and shows the streak from the server as now, with no error

8. **The rule is written down** (R5)
   **Given** AGENTS.md's Daily streak line
   **When** this change lands
   **Then** the same commit says the both-answered push's streak is a server answer the shell saves as given, and names the shared store among what sign-out deletes

9. **Tests and pictures**
   **Given** the test suite, the simulator driver and its fixture couples
   **When** they run
   **Then** `sim push` sends the both-answered push, with its streak, to the shell closed and in the background, and the app opens with the orange fire with no person or real phone; criteria 4 to 6 are checked, criterion 4 with the other fixture couple
   **And** the send-push unit tests check criterion 2's payload, and the web unit tests check the merge and its account check
   **And** a screenshot of the first frame is saved and the review opens it and checks the orange fire
   **And** the checks of criteria 2, 3 and 6 fail with the change reverted

## Boundaries

- Must not change: the push's wording, sound, banner and grouping.
- Must not change: the website, which gets no pushes and keeps reading the streak from the server when it opens.
- Out: a phone with the both-answered push switched off; no push arrives, so the app waits for the server, as now.

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-screens-show-the-truth-the-moment-they-open/epic-screens-show-the-truth-the-moment-they-open.md (R5)
- guide — scripts/sim-driver/README.md (the `push` command and the fixture couples)
- rule — AGENTS.md, Maintained by hand, the Daily streak line, the line on sign-out deleting account data, and the line on the iOS shell (plugin checks and reinstalls)

## Notes

- Decision: 2026-12-02 (owner, through the coordinator) iPhone app only: the website receives no pushes and keeps reading the streak from the server, with story 4's new-day rule.
- Decision: 2026-12-02 (owner, through the coordinator) the server puts the couple's streak, in the shape get_couple_streak returns, inside the both-answered push; the phone saves exactly what the server sent. No second exception to "never computed on the device".
- Decision: 2026-12-02 (owner, through the coordinator) approach: a notification service extension writes the pushed streak into an App Group shared store keyed by the signed-in account; at start-up and when the app comes to the front, the web code reads it through a small Capacitor plugin (checking `Capacitor.isNativePlatform()` and then `Capacitor.isPluginAvailable()`) and merges it into the daily-streak copy only when the account matches, before the first frame; sign-out clears the shared store. Criterion 1 proves it first; if it fails, the story stops and reports, with no workaround.
- Decision: 2026-12-02 (owner, through the coordinator) it is a native change, so the iPhone app needs a reinstall; the coordinator handles it after merge, outside this story.
- Decision: 2026-12-02 (owner, through the coordinator) acceptance criteria approved.
- Test idea: a hand-made push (`sim push FILE`) can carry a done streak while the server has not recorded both answers, so an orange first frame can only come from the push.
- Check: `zsh scripts/push-presentation/test.zsh` still passes.
- Decision: 2026-12-02 (PO) risk high: it adds native push handling to the shell and writes account data from a push; a wrong build could show another account's streak on a shared phone. Check beyond the criteria: the review reads the extension's and the plugin's code paths for a push arriving while signed out and as another account.
- The both-answered push carries only its kind and words today, no streak (`supabase/functions/send-push/payload.ts`), and the shell has no notification service extension, at `f359a922`.
- From story 4 (2026-12-02): the new-day rule is streakOnDay in src/services/dailyStreakCopy.ts, applied only by readSavedStreak(userId, partnerId, today); the store lays a saved streak over an empty coupleStreak only (showSavedStreakStep), so a streak a push saves reaches the screen, and the day rule, through that read.
