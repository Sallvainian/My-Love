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
   **Given** the shell built with a notification service extension (which runs when a push marked mutable-content arrives) and a store shared between the extension and the app (an App Group), and a new simulator driver command that sends a real push through Apple's sandbox push service (api.sandbox.push.apple.com) to the simulator
   **When** that command sends a mutable-content push carrying a streak to the shell while it is closed, and the app is then opened
   **Then** the extension has written the streak into the shared store, keyed by the signed-in account, and the app reads it back through a small Capacitor plugin
   **And** if any part cannot be made to work, the story stops here and reports what failed and why, with no workaround built

2. **The server puts the streak in the push** (R5)
   **Given** the partner answers second
   **When** the server sends the both-answered push
   **Then** the push carries, for the account it is sent to, the couple's streak in the shape get_couple_streak returns for that account, and is marked mutable-content
   **And** its wording, sound, banner and grouping are unchanged
   **And** when the server cannot work out the streak, the push is still sent as it is today, without the streak, and the app waits for the server when it opens

3. **The shell opens orange from the pushed streak** (R5)
   **Given** the iPhone app closed, and separately in the background, signed in, with today not yet done
   **When** the both-answered push arrives and the person opens the app by tapping the banner and by the app icon
   **Then** opened from closed, the dock fire is orange on the first frame, before the server's streak read answers; brought back from the background, the app may show its last picture for an instant, then the dock fire turns orange before the server's streak read answers and stays orange until it does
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
   **Given** the test suite, the simulator driver and its fixture couples, with the driver's send run under `fnox exec --` and the internet reachable
   **When** they run
   **Then** the driver's new command sends the both-answered push, with its streak, as a real push through Apple's sandbox push service to the shell on the simulator, closed and in the background, and the app opens with the orange fire with no person or real phone; criteria 4 to 6 are checked, criterion 4 with the other fixture couple
   **And** the send-push unit tests check criterion 2's payload, and the web unit tests check the merge and its account check
   **And** a Playwright first-frame test, with the plugin faked, checks every frame from the open of a closed app until the pushed streak shows, as the epic's Done when asks for a pushed answer, and checks that an app brought back from the background turns orange while the server's read is held
   **And** a screenshot of the first frame is saved and the review opens it and checks the orange fire
   **And** the checks of criteria 2, 3 and 6 fail with the change reverted, and the send-push unit tests check that a failed streak read still sends the push

10. **The driver's sandbox push keeps the Apple push key safe** (R5)
   **Given** the new simulator driver command and the Apple push key (APNS_KEY_P8, APNS_KEY_ID and APNS_TEAM_ID in fnox.toml)
   **When** it is run under `fnox exec --`, and separately with those three variables removed from its environment
   **Then** it takes the key only from its environment, which `fnox exec --` fills, never from a file or an argument, and never prints the key or writes it to a file
   **And** with the three variables removed it stops, names what is missing and sends nothing; when Apple answers anything but 200 it fails and prints Apple's status and reason
   **And** scripts/sim-driver/README.md describes the command and any other driver step this story adds, what each needs (`fnox exec --`, the internet, a shell signed in on the simulator) and its limits

11. **A pushed streak in the wrong shape is ignored** (R5)
   **Given** a both-answered push for the signed-in account whose streak is not in the shape get_couple_streak returns
   **When** it arrives and the app opens
   **Then** the saved streak does not change, the pushed streak is deleted from the shared store, and the app waits for the server's streak as it does today
   **And** a unit test checks it

## Boundaries

- Must not change: the push's wording, sound, banner and grouping.
- Must not change: the website, which gets no pushes and keeps reading the streak from the server when it opens.
- Out: a phone with the both-answered push switched off; no push arrives, so the app waits for the server, as now.

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-screens-show-the-truth-the-moment-they-open/epic-screens-show-the-truth-the-moment-they-open.md (R5)
- guide — scripts/sim-driver/README.md (the notification commands and the fixture couples; its `push` is `xcrun simctl push`, which cannot prove this story)
- rule — AGENTS.md, Maintained by hand, the Daily streak line, the line on sign-out deleting account data, and the line on the iOS shell (plugin checks and reinstalls)

## Notes

- Decision: 2026-12-02 (owner, through the coordinator) iPhone app only: the website receives no pushes and keeps reading the streak from the server, with story 4's new-day rule.
- Decision: 2026-12-02 (owner, through the coordinator) the server puts the couple's streak, in the shape get_couple_streak returns, inside the both-answered push; the phone saves exactly what the server sent. No second exception to "never computed on the device".
- Decision: 2026-12-02 (owner, through the coordinator) approach: a notification service extension writes the pushed streak into an App Group shared store keyed by the signed-in account; at start-up and when the app comes to the front, the web code reads it through a small Capacitor plugin (checking `Capacitor.isNativePlatform()` and then `Capacitor.isPluginAvailable()`) and merges it into the daily-streak copy only when the account matches, before the first frame; sign-out clears the shared store. Criterion 1 proves it first; if it fails, the story stops and reports, with no workaround.
- Decision: 2026-12-02 (owner, through the coordinator) it is a native change, so the iPhone app needs a reinstall; the coordinator handles it after merge, outside this story.
- Decision: 2026-12-02 (owner, through the coordinator) acceptance criteria approved.
- Decision: 2026-12-02 (owner, through the coordinator) the story is proven with a real push sent through Apple's sandbox push service to the simulator by a new simulator driver command, with no person and no real phone. `sim push` (`xcrun simctl push`) shows the banner on the iOS 27.2 simulator but never starts a notification service extension; loop run 20261202-150950-c262 checked this twice and stopped at criterion 1. Criteria 1 and 9 reworded and criterion 10 added for it.
- Decision: 2026-12-02 (owner) criterion 3, from the background: the app may show its old fire for an instant when it comes back, then turns orange before the server answers; orange on the very first frame is asked only of an app opened from closed. The first builder's notes say a background app shows its last picture before its code can run (not checked beyond those notes).
- Decision: 2026-12-02 (owner) criterion 2: when the server cannot work out the streak, the both-answered push is still sent as today, without the streak.
- Decision: 2026-12-02 (owner) criterion 11 added: a pushed streak that is not in the shape get_couple_streak returns is ignored and deleted, and the app waits for the server as it does today; a unit test covers it.
- Checked 2026-12-02 (coordinator): a real sandbox push to the same simulator does start the extension. Shell closed, fixture account Casey signed in, push token read from the local push_devices table (environment sandbox), one alert push with mutable-content, kind daily_both_answered and a streak object for that account: Apple answered 200, the NotificationService process ran, and PushedStreak/streak.json in the App Group container held the pushed streak. Not checked: the shell in the background, and the orange dock fire.
- The send needs the Apple push key (APNS_KEY_P8, APNS_KEY_ID, APNS_TEAM_ID in fnox.toml), so the step runs under `fnox exec --` and needs the internet. The repo is public: no part of the key goes into the plan, a report, a saved test output or a commit.
- Test idea: the driver's sandbox push sends a hand-made payload, so it can carry a done streak while the server has not recorded both answers for today; an orange first frame can then only come from the push. The Casey and Jessie pair has daily rows on the shared local stack, so the server's streak for Casey does not show the plain fire (Casey's today read blue on 2026-12-02): the check reads the server's answer first, needs it not to be orange for today, and after the server answers expects that answer (criterion 5), not the plain fire.
- Test idea: the simulator check must see the orange fire before the server's streak read answers, and the local stack answers in a fraction of a second, so the check has to hold that read back. The first attempt's way did not work on this Mac: its go-between program (scripts/sim-driver/hold-proxy.mjs, in the saved attempt) saw no streak read, because `sim build` ignored `SIM_SUPABASE_URL` (the mise shim put the hosted address into VITE_SUPABASE_URL and the build fell back to the default local stack address), so the readout showed the server's answer at once. A fix that builder named: `sim build` writes the address into a stage-only `.env.test.local`. Making the driver honour `SIM_SUPABASE_URL` is part of this story when its check needs it; if the read is held another way, the driver fault goes into _bmad-output/initiative-my-love/deferred-work.md in the same change (it is in no ledger today, only in the saved attempt's plan).
- Test idea: a log-out removes the account's row from push_devices, so the signed-out and other-account checks (criteria 4 and 6) need the simulator's push token read while an account is still signed in. A log-out also unregisters the shell from Apple's push service, so a push sent to a signed-out shell may never arrive or Apple may refuse it (UNVERIFIED which). "Nothing was saved" proves the signed-out half of criterion 4 on the simulator only when the banner shows the push arrived; when it does not arrive, the Mac test of the shared store's account rules (the first attempt built one) proves that half.
- Test idea: criterion 6's check looks at the shared store twice, right after the log-out and again after the other account signs in. The next account's first read may empty the store too, so a look only after the second sign-in would pass with the log-out's clearing reverted.
- Test idea: tapping the banner of a real push (criterion 3) needs a driver step that does not exist: `sim banner FILE --tap` sends its own `xcrun simctl push`, and `sim watch` waits for a banner but does not tap it.
- On this Mac a plain shell already holds the three APNS variables (mise puts fnox's values into every shell), so leaving out `fnox exec --` does not remove the key: criterion 10's no-key check removes the variables itself.
- The first attempt's uncommitted files are saved in /Users/sallvain/Projects/My-Love/.bmad-loop/cache/supervise/16.5-attempt-1 (tracked.patch and untracked.tgz, its plan included) for the builder to read: the extension, the shared store, the plugin and a Mac test of the store's account rules were built there, and the sender change and every other test were not.
- Check: `zsh scripts/push-presentation/test.zsh` still passes.
- Decision: 2026-12-02 (PO) risk high: it adds native push handling to the shell and writes account data from a push; a wrong build could show another account's streak on a shared phone. Check beyond the criteria: the review reads the extension's and the plugin's code paths for a push arriving while signed out and as another account.
- The both-answered push carries only its kind and words today, no streak (`supabase/functions/send-push/payload.ts`), and the shell has no notification service extension, at `f359a922`.
- From story 4 (2026-12-02): the new-day rule is streakOnDay in src/services/dailyStreakCopy.ts, applied only by readSavedStreak(userId, partnerId, today); the store lays a saved streak over an empty coupleStreak only (showSavedStreakStep), so a streak a push saves reaches the screen, and the day rule, through that read.
