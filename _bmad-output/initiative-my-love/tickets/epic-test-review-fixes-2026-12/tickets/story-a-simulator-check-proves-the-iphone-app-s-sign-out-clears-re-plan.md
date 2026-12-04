---
title: "A simulator check proves the iPhone app's sign-out clears reminders, notifications and the badge"
type: chore
ticket: '23'
created: '2026-12-04'
status: done
baseline_revision: '083c49825c7baf9974628c4cdc4079d5c61f4803'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: ['_bmad-output/test-artifacts/trace/traceability-matrix-system.md', 'scripts/sim-driver/README.md']
warnings: [oversized]
deferred:
  - summary: >-
      In the iPhone app a switch of accounts with no log out unregisters the device from Apple, so SHELL-25's "without unregistering" cannot be shown there and stays open.
    evidence: |-
      Seen on 2026-12-04 at `083c4982` on the iPhone 18 Pro Max simulator (iOS 27.2), the shell built from the working tree against the local stack. With Casey signed in, every sign-in of Casey's was ended on the local server (a password sign-in there, then `POST /auth/v1/logout?scope=global`). Pressing Photos, "Seeded photo 1", Delete photo and Delete then showed the login form (`sim dump`: an Email field, a Password field, "Sign in"), and Casey still had the same number of photos on the server, so the delete was never sent. `sim signin other` then signed Harper in from that login form. After it `push_devices` (read as `user_id` only) held Casey's row still and a second, new row for Harper; the table's token is unique and `register_push_device` moves a row whose token another account registers (`supabase/migrations/20261031000000_push_devices.sql`), so the device had a new token, which is what an unregister from Apple followed by a new registration gives.
      Cause, from the code: `photoService.deletePhoto` asks `supabase.auth.getUser()` first (`src/services/photoService.ts:424`); the SDK removes the stored session when the server says it is gone (`node_modules/@supabase/auth-js/dist/main/GoTrueClient.js:2726-2729`); that is a transition to signed out, so `discardAccountState` runs with no user and calls `stopPushesForSignOut` (`src/stores/slices/authSlice.ts:422`), the same clearing a log out runs, unregister included. The in-place branch (`clearDeliveredForSwitch`, `authSlice.ts:423`) needs a sign-in while another account's session is still live, and the app shows the login screen only when there is no session (`src/App.tsx:852-855`), so no screen of the shell reaches it. The other caller (`authSlice.ts:547`, a fresh sign-in whose owner marker names another account) is not reached here either: the sign-out above already cleared the marker.
      The trace's SHELL-25 says "switching accounts without logging out clears delivered notifications and the badge", with the stated behaviour "without unregistering". What a person sees holds and is now proven on the simulator (`switch: notification center`, `switch: badge` in `scripts/sim-driver/check-sign-out.zsh`): Notification Center and the badge are empty after the switch. "Without unregistering" does not hold on this path and stays proven only by the unit test with mocked plugins (`tests/unit/stores/signOutStopsDevicePushes.test.ts:141`). Under E17-REQ-32 story 17.23 leaves that stated behaviour open.
      Not fixed here: INV-1 keeps this story to `scripts/sim-driver/**`. The choice is the owner's or a developer's: reword the trace line to what the shell does (a switch is a sign-out followed by a sign-in), or keep it as a rule for the web app only, where a second tab can sign in over a live session.
    location: >-
      src/stores/slices/authSlice.ts:422
    severity: low
  - summary: >-
      `sim badge` prints `badge: none` and exits 0 whenever an app is in front, whatever the icon's badge is, so a check that reads it without pressing Home first passes on a badge that is still there.
    evidence: |-
      Seen 2026-12-04 on the iPhone 18 Pro Max simulator (iOS 27.2): with the shell in front and badge 3 on its icon, `sim badge` printed `badge: none`; after `sim background` it printed `badge: 3 new items`. The step reads the Home Screen icon's value (`scripts/sim-driver/RunnerUITests/Notify.swift:444-449`) and reports `none` when it finds no value, which is also what an icon that is not on screen gives. The command was like this before story 17.23; that story's `check-sign-out.zsh` presses Home before every badge read (`look_badge`) and the README now says so, but `sim badge` itself and its `sim help` text are unchanged, so another caller still gets a wrong `none` with no error. Found by the story's review. A fix is the driver's: press Home in `cmd_badge` (which then needs a Device Hub window, as `center` does), or fail when the icon is not on screen instead of printing `none`; either needs a simulator run to prove.
    location: >-
      scripts/sim-driver/RunnerUITests/Notify.swift:444
    severity: low
  - summary: >-
      `check-pushed-streak.zsh --only` accepts a pattern such as `'c*'`, after which no case runs and the script prints that every case passed and exits 0.
    evidence: |-
      `scripts/sim-driver/check-pushed-streak.zsh:82` checks the argument with `(( ${CASES[(I)$only]} ))`, and zsh's `(I)` subscript matches a pattern, while `wants` (line 374) compares the argument to each case name exactly. So `--only 'c*'` passes the check, every `wants` is false, and the last line says "every case passed (only c*)". Story 17.23's new script copied the line and its review found it; there it is fixed with `(Ie)` (an exact match). The same one-letter fix applies here; it was left alone because that script is not part of story 17.23. Not run: read from the code, and the same line behaved so in `check-sign-out.zsh` before its fix (`--only 's*'` was accepted).
    location: >-
      scripts/sim-driver/check-pushed-streak.zsh:82
    severity: low
  - summary: >-
      `check-sign-out.zsh`'s step "unregistered from Apple" assumes a simulator gets a new push token after an unregister; if Apple ever hands back the same one, the step fails on a working app.
    evidence: |-
      UNVERIFIED as a failure: it has not happened. The step (`unreachable: unregistered from Apple`, `scripts/sim-driver/check-sign-out.zsh`) passes when the local server holds 2 push rows for Casey after a sign-out with the server unreachable and a new sign-in, which is true only when the device registers under a token different from the one its old row holds. On 2026-12-04, on the iPhone 18 Pro Max simulator (iOS 27.2, Xcode 27.2), the token was new in every run with the app unchanged (3 runs: 2 full, 1 of the case alone) and the same in every run with `PushNotifications.unregister()` taken out (3 runs). Apple does not promise a new token after `unregisterForRemoteNotifications`, so another iOS or Xcode release could keep it, and the step would then fail with the app correct. What would settle it: the step's result on the next Xcode or simulator runtime; if a kept token is seen with the unregister in place, the step needs another signal for the unregister.
    location: >-
      scripts/sim-driver/check-sign-out.zsh
    severity: low (unverified)
  - summary: >-
      The first `sim center` after a simulator boot once printed its JSON line and exited 1 with nothing on stderr; the cause is not known.
    evidence: |-
      UNVERIFIED cause. Seen once by story 17.23's builder on 2026-12-04, right after `xcrun simctl boot` of the iPhone 18 Pro Max (iOS 27.2): `sim center` printed its JSON line and exited 1 with no message; `ax state` had said `orientation: unknown` just after the boot and `portrait` from then on, and every later `sim center` in the story's runs exited 0, by the builder's report and the main session's four runs. A guess, not checked: `center`'s restore (`center_restore` in `scripts/sim-driver/sim`) compares the orientation with the one recorded at the start, and `unknown` at the start can never be restored, which turns exit 0 into 1; but that path prints a "could not restore" line, and none was seen. `check-sign-out.zsh` retries its Notification Center reads within their limit, so one such exit does not fail a step. What would settle it: boot a simulator, run `sim center` at once and read `ax state` before and after.
    location: >-
      scripts/sim-driver/sim
    severity: low (unverified)
---

<intent-contract>

## Intent

**Traces:** E17-REQ-30, E17-REQ-31, E17-REQ-32, INV-1, INV-2, INV-6, INV-7

**Problem:** Every test of the iPhone app's sign-out replaces the iPhone code (the reminder, notification, badge and push plugins) with a stand-in, so nothing shows that a real sign-out leaves no reminder scheduled, nothing in Notification Center, no badge and no push registration (trace items AUTH-15 and SHELL-25, 3 Missing lines).

**Approach:** Add one check script, `scripts/sim-driver/check-sign-out.zsh`, that builds the app against the driver's proxy, runs the real sign-out on a simulator three ways (online, with the server unreachable, and an account switch with no log out) and reads the simulator's own state after each with the driver's commands. Add the one driver command the switch needs and write the check's needs and limits in the driver's manual.

## Boundaries & Constraints

**Always:**
- INV-1: change only `scripts/sim-driver/**` (the driver, its check scripts and manual) and this plan.
- INV-2: a needed change outside those files goes to the deferred-work ledger (this plan's `deferred` list), never into the code.
- INV-6: no changed test file passes 1,000 lines or waits on a fixed pause where a signal exists; the script polls with a limit (`wait_for`), as `check-pushed-streak.zsh` does.
- INV-7: every step the check adds fails against a build with the behaviour it names taken out.
- Every assertion reads the simulator's own state (`sim pending`, `sim center`, `sim badge`) or the local server's rows; an "empty" assertion runs only after the same reader showed the thing present before the sign-out.
- A failed step is named, the remaining steps still run, and the script exits 1 (E17-REQ-30, Failure named).
- Before booting a simulator, check no other session uses one (`xcrun simctl list devices booted`, `pgrep -fl xcodebuild`). Leave the simulator booted and Device Hub open at the end.

**Never:**
- Run on a real phone, change any clock, or erase, delete or shut down a simulator; never quit Device Hub (that shuts its simulator down).
- Print, write or pass as an argument the three `APNS_*` values, a device's push token, an account password or a session token. Read `push_devices` selecting `user_id` only.
- Commit a change under `src/` or `ios/`: the break for the INV-7 proof is a working-tree edit, undone with `git checkout -- src` before any commit.
- Use `sim sandbox-push` or `--sandbox`: the check needs no Apple key and runs without `fnox exec`.
- Wait for a reminder to fire (they fire only at 9:00) or treat one empty `sim pending` read taken right after a schedule as proof.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E17-REQ-30 | `signout`: reminders gone | Casey signed in, `sim dates kinds` seeded, `sim pending` lists 1 or more | after `sim signout`, `sim pending` is `[]` | step `signout: reminders` fails naming what is still pending |
| E17-REQ-30 | `signout`: notifications and badge gone | a pushed notification in `sim center` and a badge in `sim badge`, read with the app in front | after `sim signout`, `sim center` has no group and `sim badge` is `none` | steps `signout: notification center`, `signout: badge` |
| E17-REQ-30 | `signout`: pushes stop | the local server holds 1 `push_devices` row for Casey | after `sim signout` it holds 0 rows for the fixture accounts | step `signout: registration` |
| E17-REQ-30 | `signout`: dates stay | `sim signin` as Casey again | a seeded date's name is on screen (`sim dump`) and the server still holds the seeded rows | step `signout: dates` |
| E17-REQ-30 | `unreachable` | same arrangement, then the proxy stopped | after `sim signout`: pending `[]`, no group, badge `none`; the row is still on the server and the script prints that the registration could not be removed | steps `unreachable: reminders`, `notification center`, `badge`; a row that is gone fails `unreachable: server unreachable` (the server was reached, so the case proved nothing) |
| E17-REQ-30 | `switch` | notification and badge back, Casey's sign-in ended on the local server, the app meets that, `sim signin other` | `sim center` has no group, `sim badge` is `none` | steps `switch: notification center`, `switch: badge` |
| E17-REQ-30 | a step fails | any step above | the step is named on stderr, later steps run, a closing line lists every failed step, exit 1 | a step that cannot run (its arrangement failed) is listed as failed with the reason |
| INV-7 | broken build | working tree with the clearing calls taken out | one run names every step above as failed | the run and its output are recorded here |

</intent-contract>

## Code Map

- `scripts/sim-driver/check-pushed-streak.zsh` -- the model: argument parsing, `TMP`/`cleanup` trap, `sim()` wrapper with `$STEP_LOG`, `stack GET|POST|DELETE` (secret key, never through the proxy), `wait_for`, proxy start on a free port (lines 291-296), `id_of` for fixture ids (301-308), push-row delete (311). Reuse its shapes; its `failed` exits at once, which this check must not do for a step.
- `scripts/sim-driver/sim` -- `signin [other]`/`signout` (710-733, 1425), `push FILE` and `banner FILE` (870, 980: `banner` puts Settings in front and pushes with `simctl push`, so the notification is delivered and stays), `center` (1159: needs a Device Hub window, prints `{"groups":[...]}`), `badge` (1220: prints `badge: none` or its value), `pending` (1248: JSON array), `dates kinds` (700), `launch`, `dump`, `build` with `SIM_SUPABASE_URL` (536-547). `usage()` (46-239) and the command table (1420-1462) list every command.
- `scripts/sim-driver/RunnerUITests/Drive.swift` -- one step per run from `ACTION` (space-split words); `signOut()` (188-208) taps Settings then Log out and waits 20 s for the login form.
- `scripts/sim-driver/hold-proxy.mjs` -- `--port N --hold-file PATH --target URL`; prints `listening`. Stopping it makes the app's server unreachable; start it again on the same port before the next `sim signin` (`require_stack` reads `SIM_SUPABASE_URL`).
- `scripts/sim-driver/dates.ts` -- `kinds` seeds for Casey an event "Lake weekend" and an anniversary "First dance" (lines 79-92), and clears first.
- `scripts/sim-driver/provision.ts` -- Casey owns 12 photos captioned `Seeded photo 1` to `Seeded photo 12`.
- `scripts/sim-driver/README.md` -- the manual; one paragraph per check script (line 21 is `check-pushed-streak.zsh`'s).
- Read-only, the code under test: `src/api/auth/actionService.ts:102-150` (`signOut`: `removePushRegistration`, then the SDK sign-out, server unreachable handled), `src/services/pushNotifications.ts:417` (`removePushRegistration`, online only, 3 s), `:506` (`stopDevicePushes`), `:536` (`clearDeliveredNotifications`: `LocalNotifications.removeAllDeliveredNotifications` then `AppBadge.clear`), `src/services/dateReminders.ts:456` (`cancelDateReminders`), `src/stores/slices/authSlice.ts:75-126, 386-424` (`deleteAccountData`, `stopPushesForSignOut`, `clearDeliveredForSwitch`, `discardAccountState`), `ios/App/App/AppBadge.swift`.
- How the app meets an ended sign-in: nothing asks the auth server until the token is an hour old, except `supabase.auth.getUser()`, which signs the app out when the server says the session is gone (`node_modules/@supabase/auth-js/dist/main/GoTrueClient.js:2726-2729`). Screens that call it: Love Notes on open (`src/components/love-notes/LoveNotes.tsx:151`), which also clears the badge itself (`src/services/loveNotesReadService.ts:21`), so it cannot be used; and a photo delete (`src/services/photoService.ts:424`), which clears nothing. Viewer buttons: `Delete photo` (`PhotoViewer.tsx:583`), then `Delete` in the dialog (`:777-790`); dock button `Photos`; a grid tile's label is its caption (`PhotoGridItem.tsx:105`).
- Environment found at planning (2026-12-04): no simulator booted, Device Hub not running, `ax` and `xcodegen` installed, local stack up. Available: `iPhone 18 Pro Max` (`6CCD1F1C-190C-416E-BA20-6A599ED3D43B`, a plain iPhone, the one to use) and `iPhone Duo`.

## Tasks & Acceptance

**Execution:**
- [x] `scripts/sim-driver/RunnerUITests/Drive.swift` -- add the step `press LABEL` (the words after `press` joined by spaces): wait up to 15 s for a hittable web-view button with exactly that label, tap it, print `pressed LABEL`; fail naming the label when none shows -- the switch case presses four buttons by name, and a tap by coordinates needs a `dump` first for each.
- [x] `scripts/sim-driver/sim` -- add `press LABEL` to the command table (`drive press "$@"`, exit 2 with no label) and to `usage()` under Page -- the command for the step above.
- [x] `scripts/sim-driver/check-sign-out.zsh` -- new, executable, `zsh scripts/sim-driver/check-sign-out.zsh [--device UDID] [--only signout|unreachable|switch]`, with a header comment in `check-pushed-streak.zsh`'s form. Setup: resolve the device, refuse a stack URL that is not local, start the proxy on a free port, `sim build` against it, `sim dates kinds`, delete the fixture accounts' `push_devices` rows. Shared helpers: `arrange` (sign Casey in when the login form shows; wait for 1 `push_devices` row and a non-empty `sim pending`, relaunching once if pending stays empty; `sim banner` a hand-made payload with `aps.badge` 3 and an alert; `sim launch`; then read `sim center`, `sim badge`, `sim pending` and the row and require each present), `step NAME COMMAND` (records pass or failure and carries on) and the three after-sign-out readers, each polling up to a limit. Cases `signout`, `unreachable` and `switch` as the matrix states; `switch` ends Casey's sign-in with a password sign-in and a `logout?scope=global` call on the local stack, then `sim press Photos`, a `Seeded photo` tile, `Delete photo`, `Delete`, then `sim signin other`. End: stop the proxy, delete the fixture push rows, print each failed step and exit 1, or one passing line and exit 0 -- the check E17-REQ-30 asks for.
- [x] `scripts/sim-driver/README.md` -- add `press` to the driver's paragraph and one paragraph for `check-sign-out.zsh`: what it proves, its cases and step names, what it needs (a booted plain iPhone, Device Hub open for `center`, the local stack, the internet for the push token, no Apple key), how long it takes, and its limits (the switch case's path, the shell left signed in as Harper against a stopped proxy, so `sim build` again) -- the ticket requires the needs and limits there.
- [x] Simulator runs -- boot the iPhone 18 Pro Max and open Device Hub if no simulator is booted and no other session uses one; run the check to exit 0; then make the broken build (working-tree edits: `cancelDateReminders` skips its cancel, `clearDeliveredNotifications` skips the removal and the badge clear, `removePushRegistration` returns before its request, and the read that lists the dates returns none), run the check once more, expect every step named and exit 1, then `git checkout -- src` and confirm `git status --short src ios` is empty. Record both runs' output (no token, no password) in Implementation Notes -- INV-7 and the ticket's Verify.

**Acceptance Criteria:**
- E17-REQ-30: WHEN `zsh scripts/sim-driver/check-sign-out.zsh` runs on a booted simulator with the local stack up and the app unchanged, the check shall exit 0 after printing one `ok` line for each step of the three cases.
- E17-REQ-30: The check shall read reminders, Notification Center and the badge only through `sim pending`, `sim center` and `sim badge`, with no iPhone plugin replaced.
- E17-REQ-30: IF a step fails, THEN the check shall name it, run the remaining steps and exit 1.
- INV-7: WHEN the check runs against the broken build, the check shall name every step of the matrix as failed in that one run.
- E17-REQ-31: The plan shall record, for each of the 3 Missing lines, either the step that covers it or the existing test that already did.
- E17-REQ-32: IF the app differs from what AUTH-15 or SHELL-25 states, THEN the plan's `deferred` list shall hold an entry for it and the line shall stay open.
- INV-1: `git diff --stat 083c4982 -- . ':!scripts/sim-driver' ':!_bmad-output'` shall be empty.

## Implementation Notes

### Built 2026-12-04

Files touched: `scripts/sim-driver/check-sign-out.zsh` (new, executable, 576 lines), `scripts/sim-driver/RunnerUITests/Drive.swift` (the `press` step, 24 lines added), `scripts/sim-driver/sim` (`press` in `usage()` and the command table, 7 lines added), `scripts/sim-driver/README.md` (two sentences in the driver's paragraph, one new paragraph) and this plan. Nothing else: `git status --short` lists those five, and `git status --short src ios` is empty.

Context read: `scripts/sim-driver/README.md` whole. The trace file is 7,212 lines (797 KB), so it was read in part: the header and Coverage Summary (lines 1-20 and 200-260), and the whole Gap Analysis entries and Detailed Mapping of AUTH-15 (lines 258-259, 1027-1058) and SHELL-25 (lines 294, 6714-6748). The other 167 items were not read.

**Simulator.** Before booting: `xcrun simctl list devices booted` listed none, `pgrep -fl xcodebuild` and `pgrep -fl DeviceHub` printed nothing, and no peer session was using one. The iPhone 18 Pro Max (`6CCD1F1C-190C-416E-BA20-6A599ED3D43B`, iOS 27.2) was booted with `xcrun simctl boot` and Device Hub opened; `sim state` selected the simulator in its window. Both are left as they were at the end of the last run: the simulator booted, Device Hub open. No clock was changed and nothing was erased, deleted or shut down.

**The passing run** (E17-REQ-30; the builder's last run, on the 576-line script before the review added the twelfth step, `unreachable: unregistered from Apple`): `zsh scripts/sim-driver/check-sign-out.zsh --device 6CCD1F1C-190C-416E-BA20-6A599ED3D43B`, exit 0, 11 `ok` lines, 5 min 27 s. The passing run on the script as committed (649 lines, 12 steps) is under "Final runs by the main session" below: exit 0, 12 `ok` lines. (Corrected 2026-12-04 from the epic 17 retrospective, S3: this line had said "the last run made, on the script as committed".)

```
     setup: the proxy forwards 127.0.0.1:57443 to http://127.0.0.1:54321
     setup: the shell is built from the working tree against the proxy and installed
     setup: Casey has one date of each kind and no fixture account has a push registration
     signout: before the sign-out: sim pending lists 13 reminders (In a week: Casey turns 30; Tomorrow: Casey turns 30; Today: Casey turns 30; and 10 more); sim center shows 1 group for the app (Sign-out check, A sign-out removes this notification); sim badge says 3 new items; the local server holds 1 push row for Casey
     signout: signed out through Settings; the login form shows
ok   signout: reminders: sim pending lists 0 reminders (before: sim pending lists 13 reminders (In a week: Casey turns 30; Tomorrow: Casey turns 30; Today: Casey turns 30; and 10 more))
ok   signout: notification center: sim center shows 0 groups for the app (before: sim center shows 1 group for the app (Sign-out check, A sign-out removes this notification))
ok   signout: badge: sim badge says none (before: sim badge says 3 new items)
ok   signout: registration: the local server holds 0 push rows for the fixture accounts (before: the local server holds 1 push row for Casey)
ok   signout: dates: "Lake weekend" is on screen after Casey signed in again, and the server still holds it and "First dance"
     unreachable: before the sign-out: sim pending lists 13 reminders (In a week: Casey turns 30; Tomorrow: Casey turns 30; Today: Casey turns 30; and 10 more); sim center shows 1 group for the app (Sign-out check, A sign-out removes this notification); sim badge says 3 new items; the local server holds 1 push row for Casey
     unreachable: signed out through Settings with nothing answering at http://127.0.0.1:57443; the login form shows
ok   unreachable: reminders: sim pending lists 0 reminders (before: sim pending lists 13 reminders (In a week: Casey turns 30; Tomorrow: Casey turns 30; Today: Casey turns 30; and 10 more))
ok   unreachable: notification center: sim center shows 0 groups for the app (before: sim center shows 1 group for the app (Sign-out check, A sign-out removes this notification))
ok   unreachable: badge: sim badge says none (before: sim badge says 3 new items)
ok   unreachable: server unreachable: the registration could not be removed: Casey's push row is still on the local server (before: the local server holds 1 push row for Casey)
     unreachable: the proxy is back on 127.0.0.1:57443
     switch: before the sign-out: sim pending lists 13 reminders (In a week: Casey turns 30; Tomorrow: Casey turns 30; Today: Casey turns 30; and 10 more); sim center shows 1 group for the app (Sign-out check, A sign-out removes this notification); sim badge says 3 new items; the local server holds 1 push row for Casey
     switch: Casey's sign-in was ended on the server, the app met it at a photo delete and showed the login form, and Harper signed in
ok   switch: notification center: sim center shows 0 groups for the app (before: sim center shows 1 group for the app (Sign-out check, A sign-out removes this notification))
ok   switch: badge: sim badge says none (before: sim badge says 3 new items)
check-sign-out: stopped the proxy
check-sign-out: every step passed
zsh scripts/sim-driver/check-sign-out.zsh --device   51.13s user 26.69s system 23% cpu 5:27.21 total
EXIT 0
```

**The broken build** (INV-7). Four working-tree edits, never committed:

| File | Edit | Behaviour taken out |
| --- | --- | --- |
| `src/services/dateReminders.ts` (`cancelDateReminders`) | `await LocalNotifications.cancel({ notifications: reminderIdsToCancel(pending) })` replaced with `void reminderIdsToCancel(pending)` | sign-out cancels the reminders |
| `src/services/pushNotifications.ts` (`clearDeliveredNotifications`) | `await LocalNotifications.removeAllDeliveredNotifications()` replaced with `void LocalNotifications`, and `await clearAppBadge()` deleted | sign-out empties Notification Center and clears the badge |
| `src/services/pushNotifications.ts` (`removePushRegistration`) | `if (token) return;` added before the request | sign-out removes the server's push row |
| `src/services/eventsService.ts` (`getEventsPage`) | the result's filter turned to `event === undefined`, so the read gives no events | the dates are listed after signing in again |

One run of the same command against that tree: exit 1, about 15 minutes, 10 steps named as failed. The eleventh, `unreachable: server unreachable`, passed, as it must: what it names is the script's own arrangement (the server out of reach), not something the app does, so no break of the app can turn it red; with `removePushRegistration` cut out the row stays in every case. It is proven separately below.

```
     setup: the proxy forwards 127.0.0.1:56100 to http://127.0.0.1:54321
     setup: the shell is built from the working tree against the proxy and installed
     setup: Casey has one date of each kind and no fixture account has a push registration
     signout: before the sign-out: sim pending lists 12 reminders (In a week: Casey turns 30; Today: Casey turns 30; Tomorrow: Jessie turns 34; and 9 more); the local server holds 1 push row for Casey; sim center shows 1 group for the app (Sign-out check, A sign-out removes this notification); sim badge says 3 new items
     signout: signed out through Settings; the login form shows
check-sign-out: FAILED signout: reminders: sim pending lists 12 reminders (In a week: Casey turns 30; Today: Casey turns 30; Tomorrow: Jessie turns 34; and 9 more)
check-sign-out: FAILED signout: notification center: sim center shows 1 group for the app (Sign-out check, A sign-out removes this notification)
check-sign-out: FAILED signout: badge: sim badge says 3 new items
check-sign-out: FAILED signout: registration: the local server holds 1 push row for the fixture accounts
check-sign-out: FAILED signout: dates: "Lake weekend" is not on screen after Casey signed in again
     unreachable: before the sign-out: sim pending lists 12 reminders (In a week: Casey turns 30; Today: Casey turns 30; Tomorrow: Jessie turns 34; and 9 more); the local server holds 1 push row for Casey; sim center shows 1 group for the app (Sign-out check, A sign-out removes this notification); sim badge says 3 new items
     unreachable: signed out through Settings with nothing answering at http://127.0.0.1:56100; the login form shows
check-sign-out: FAILED unreachable: reminders: sim pending lists 12 reminders (In a week: Casey turns 30; Today: Casey turns 30; Tomorrow: Jessie turns 34; and 9 more)
check-sign-out: FAILED unreachable: notification center: sim center shows 1 group for the app (Sign-out check, A sign-out removes this notification)
check-sign-out: FAILED unreachable: badge: sim badge says 3 new items
ok   unreachable: server unreachable: the registration could not be removed: Casey's push row is still on the local server (before: the local server holds 1 push row for Casey)
     unreachable: the proxy is back on 127.0.0.1:56100
     switch: before the sign-out: sim pending lists 12 reminders (In a week: Casey turns 30; Today: Casey turns 30; Tomorrow: Jessie turns 34; and 9 more); the local server holds 1 push row for Casey; sim center shows 1 group for the app (Sign-out check, A sign-out removes this notification); sim badge says 3 new items
     switch: Casey's sign-in was ended on the server, the app met it at a photo delete and showed the login form, and Harper signed in
check-sign-out: FAILED switch: notification center: sim center shows 1 group for the app (Sign-out check, A sign-out removes this notification)
check-sign-out: FAILED switch: badge: sim badge says 3 new items
check-sign-out: 10 step(s) FAILED: signout: reminders; signout: notification center; signout: badge; signout: registration; signout: dates; unreachable: reminders; unreachable: notification center; unreachable: badge; switch: notification center; switch: badge
check-sign-out: stopped the proxy
EXIT 1
```

The first attempt at this run stopped in setup ("cannot start: sim build"): the driver's Vite build type-checks, and the break as first written left an import unused. The break was rewritten and no step ran in that attempt.

After the run: `git checkout -- src`, and `git status --short src ios` printed nothing (0 lines).

**`unreachable: server unreachable`, proven red** (INV-7). A scratch copy of the script, outside the repo and deleted afterwards, with one change: `stop_proxy` does nothing and reports success, so the script believes the server is out of reach while the app still reaches it. `--only unreachable`, against the unbroken app: exit 1, the step named.

```
     setup: the proxy forwards 127.0.0.1:57217 to http://127.0.0.1:54321
     setup: the shell is built from the working tree against the proxy and installed
     setup: Casey has one date of each kind and no fixture account has a push registration
     unreachable: before the sign-out: sim pending lists 13 reminders (In a week: Casey turns 30; Tomorrow: Casey turns 30; Today: Casey turns 30; and 10 more); the local server holds 1 push row for Casey; sim center shows 1 group for the app (Sign-out check, A sign-out removes this notification); sim badge says 3 new items
     unreachable: signed out through Settings with nothing answering at http://127.0.0.1:57217; the login form shows
ok   unreachable: reminders: sim pending lists 0 reminders (before: sim pending lists 13 reminders (In a week: Casey turns 30; Tomorrow: Casey turns 30; Today: Casey turns 30; and 10 more))
ok   unreachable: notification center: sim center shows 0 groups for the app (before: sim center shows 1 group for the app (Sign-out check, A sign-out removes this notification))
ok   unreachable: badge: sim badge says none (before: sim badge says 3 new items)
check-sign-out: FAILED unreachable: server unreachable: Casey has 0 push rows on the local server, not the 1 from before: the sign-out reached the server, so this case shows nothing about an unreachable one
check-sign-out: 1 step(s) FAILED (only unreachable): unreachable: server unreachable
check-sign-out: stopped the proxy
EXIT 1
```

**What changed in the script between these runs.** The broken-build run and the scratch-copy run were made before three last edits, the passing run above after them: the "before the sign-out" line lists its four readings in a fixed order; the proxy is stopped before the last line is printed instead of after; and `press` no longer pauses a second after its tap. No reader, limit or step changed, so nothing that decides pass or fail differs between the runs. After the passing run one line of `sim`'s help text was re-aligned (a space), and the driver's three own checks were run again.

**The 3 Missing lines** (E17-REQ-31). No existing test covered any of them (`check-pushed-streak.zsh`'s `logout` case reads only the `PushedStreak` folder), so none is recorded as already covered.

| Missing line (trace) | Steps that cover it |
| --- | --- |
| AUTH-15: no simulator check shows that after a log out no reminder is scheduled, Notification Center and the badge are empty, and pushes stop | `signout: reminders`, `signout: notification center`, `signout: badge`, `signout: registration`; and `signout: dates` for "the dates themselves stay" |
| SHELL-25: nothing runs the unregister, the removal of delivered notifications or the badge clear on the iPhone shell | `signout: notification center`, `signout: badge`, `signout: registration` |
| SHELL-25: no test runs the native half of log out with the device offline | `unreachable: reminders`, `unreachable: notification center`, `unreachable: badge`, with `unreachable: server unreachable` showing no server was reached |

Two things these steps do not show, said plainly: the unregister from Apple itself is not read (the owner's decision of 2026-12-03 makes "pushes stop" the server row being gone, and the `unreachable` case cannot show it at all, since the row stays by design); and SHELL-25's stated behaviour "switching accounts ... without unregistering" stays open, below.

**The switch's path, confirmed** (E17-REQ-32). On the simulator the ended sign-in is met as a sign-out: after `logout?scope=global` on the server and the four presses, the shell showed the login form, and Casey's photo count on the server was unchanged (the script checks both in every run of the case). So the shell's switch is a sign-out followed by a sign-in, the clearing is `stopPushesForSignOut`'s, and the device is unregistered from Apple on the way. `switch: notification center` and `switch: badge` prove what a person sees; "without unregistering" differs from the app and is this plan's `deferred` entry, with the evidence. AGENTS.md asks for a deferred finding to go into `_bmad-output/initiative-my-love/deferred-work.md` in the same change; INV-1 keeps the builder out of that file, so the entry is in this plan's `deferred` list only, for the loop to carry to the ledger.

**Choices made while building**

- `sim badge` reads the app's icon on the Home Screen, and with an app in front it prints `badge: none` whatever the badge is (seen here: `none` with the shell in front and badge 3, `3 new items` after `sim background`). Read as the matrix words it ("read with the app in front") the "present" read would have failed and, worse, the after-sign-out read would have passed for the wrong reason, since a sign-out leaves the shell in front. So the badge reader presses Home (`sim background`) before every read, before the sign-out and after it, and the app is still brought to the front before the "present" reads, which shows that coming to the front clears nothing. The broken-build run is the proof the reader sees a real badge after a sign-out (`badge: 3 new items`, three times). The README says this about `badge`.
- A step is `ok` only on its reader's answer; each reader polls to a limit (`wait_for`: reminders 30 s, Notification Center 100 s, which is two reads, the badge 45 s, the server row 15 s). The only `sleep` in the script is `wait_for`'s 0.2 s between polls.
- What the shell shows is read as one of four (`form`, `welcome`, `app`, `other`) and the arrangement waits for the login form or the app rather than treating "no login form" as signed in: a page still loading has neither.
- `signout: dates` deletes the fixture push rows before its sign-in, and the arrangement does the same before any sign-in it makes, so each case starts with exactly one row for Casey whatever the case before left (with the row's removal cut out, a second sign-in would otherwise leave two).
- The arrangement records, for each of the four things, whether its reader showed it present; a step whose thing was not shown is listed as failed with that reason and the others still run. A case whose sign-in, sign-out or switch could not be made lists all its steps as failed with the reason.
- The password sign-in that ends Casey's sign-in runs inside one `node` process: the password is read from `tests/support/test-credentials.ts` there and the token never leaves it. Nothing is printed but a failing status code.
- `press` matches the label exactly (so `Delete` cannot press `Delete photo`) and taps only a button XCUITest calls hittable. The photo tile is a `div` with `role="button"`, which the runner sees as a button.

**Seen on the way, not acted on**

- The first `sim center` after the boot printed its JSON line and exited 1 with nothing on stderr; `ax state` had said `orientation: unknown` just after the boot and said `portrait` from then on, and every later `center` exited 0. The cause is UNVERIFIED. The script's Notification Center reads are retried within their limit, so a single such exit does not fail a step.
- zsh reads a script as it runs: the first full run was spoiled by an edit made to the script while it ran (a garbled last line). The README's paragraph says never to edit it during a run.
- The driver's stage for this worktree, `~/Library/Caches/my-love-sim-driver/17.23-760907f7`, stays after the worktree is gone and can be deleted then, as the README says of every worktree's.
- The shell on the simulator is left signed in as Harper and pointing at the stopped proxy, as the README's limits say: `sim build` before using it for anything else.

**Verification, as run**

- `zsh scripts/sim-driver/check-sign-out.zsh`: exit 0, 11 `ok` lines (above).
- The same against the broken build: exit 1, 10 steps named; the eleventh named in the scratch-copy run (above). Then `git checkout -- src`.
- `zsh -n scripts/sim-driver/check-sign-out.zsh && zsh -n scripts/sim-driver/sim`: no output, exit 0.
- `zsh scripts/sim-driver/test-center-exit.zsh`, `test-pending.zsh`, `test-supabase-pin.zsh`: exit 0 each, before and after the last edit to `sim`.
- `wc -l scripts/sim-driver/check-sign-out.zsh`: 576.
- `npm run typecheck` exit 0, `npm run lint` exit 0, `npm run test:unit` exit 0 (353 files, 6,596 tests passed).
- `sim press` with no label: "sim: press takes a button's LABEL", exit 2. `sim press No such button`: "no button labelled "No such button" to press: none showed that could be tapped in 15 s", exit 1. `check-sign-out.zsh --only nope`: the usage line, exit 2.
- INV-1: see the Plan Change Log for the command; the corrected form prints nothing.

**Both runs made again by the main session on the script as it stands** (2026-12-04, after the builder returned, same simulator). The four working-tree edits of the table above were applied again, `zsh scripts/sim-driver/check-sign-out.zsh --device 6CCD1F1C-190C-416E-BA20-6A599ED3D43B` run once: exit 1, the same 10 steps named (`signout: reminders; signout: notification center; signout: badge; signout: registration; signout: dates; unreachable: reminders; unreachable: notification center; unreachable: badge; switch: notification center; switch: badge`), `unreachable: server unreachable` ok. Then `git checkout -- src` (`git status --short src ios`: 0 lines) and the same command again: exit 0, 11 `ok` lines, "every step passed". So the broken-build proof no longer predates the three last edits. The scratch-copy run for `unreachable: server unreachable` was not made again. `zsh -n` on both scripts, the driver's three own checks, `npm run typecheck`, `npm run lint` and `npm run test:unit` each exited 0 in this session too.

### Review fixes 2026-12-04

Files touched: `scripts/sim-driver/check-sign-out.zsh` (now 649 lines), `scripts/sim-driver/README.md` and this plan. `git status --short src ios` is empty.

**A twelfth step, `unreachable: unregistered from Apple`.** The review found that no step failed with the sign-out's unregister from Apple (`await PushNotifications.unregister()` in `stopDevicePushes`, `src/services/pushNotifications.ts`) taken out. The step runs in the `unreachable` case once the proxy is back: Casey signs in again while the row that sign-out could not remove is still on the server. The server keeps one row for each device token and moves a token's row to whoever registers it (`supabase/migrations/20261031000000_push_devices.sql`), so 2 push rows for Casey mean the device registered under a new token, and 1 row at the step's limit (40 s) means it kept its token. Only `user_id` is read. Afterwards Casey is left with exactly one row: with 2 rows the script signs Casey out again, online, which removes the new one; with 1 row (the step failed) it leaves Casey signed in.

The passing full run, on the script as it stands: `zsh scripts/sim-driver/check-sign-out.zsh --device 6CCD1F1C-190C-416E-BA20-6A599ED3D43B`, exit 0, 12 `ok` lines, 5 min 46 s.

```
     setup: the proxy forwards 127.0.0.1:61619 to http://127.0.0.1:54321
     setup: the shell is built from the working tree against the proxy and installed
     setup: Casey has one date of each kind and no fixture account has a push registration
     signout: before the sign-out: sim pending lists 13 reminders (In a week: Casey turns 30; Tomorrow: Casey turns 30; Today: Casey turns 30; and 10 more); sim center shows 1 group for the app (Sign-out check, A sign-out removes this notification); sim badge says 3 new items; the local server holds 1 push row for Casey
     signout: signed out through Settings; the login form shows
ok   signout: reminders: sim pending lists 0 reminders (before: sim pending lists 13 reminders (In a week: Casey turns 30; Tomorrow: Casey turns 30; Today: Casey turns 30; and 10 more))
ok   signout: notification center: sim center shows 0 groups for the app (before: sim center shows 1 group for the app (Sign-out check, A sign-out removes this notification))
ok   signout: badge: sim badge says none (before: sim badge says 3 new items)
ok   signout: registration: the local server holds 0 push rows for the fixture accounts (before: the local server holds 1 push row for Casey)
ok   signout: dates: "Lake weekend" is on screen after Casey signed in again, and the server still holds it and "First dance"
     unreachable: before the sign-out: sim pending lists 13 reminders (In a week: Casey turns 30; Tomorrow: Casey turns 30; Today: Casey turns 30; and 10 more); sim center shows 1 group for the app (Sign-out check, A sign-out removes this notification); sim badge says 3 new items; the local server holds 1 push row for Casey
     unreachable: signed out through Settings with nothing answering at http://127.0.0.1:61619; the login form shows
ok   unreachable: reminders: sim pending lists 0 reminders (before: sim pending lists 13 reminders (In a week: Casey turns 30; Tomorrow: Casey turns 30; Today: Casey turns 30; and 10 more))
ok   unreachable: notification center: sim center shows 0 groups for the app (before: sim center shows 1 group for the app (Sign-out check, A sign-out removes this notification))
ok   unreachable: badge: sim badge says none (before: sim badge says 3 new items)
ok   unreachable: server unreachable: the registration could not be removed: Casey's push row is still on the local server (before: the local server holds 1 push row for Casey)
     unreachable: the proxy is back on 127.0.0.1:61619
ok   unreachable: unregistered from Apple: the local server holds 2 push rows for Casey after Casey signed in again: the device registered under a new token, so the sign-out had unregistered it from Apple (before: the local server holds 1 push row for Casey)
     switch: before the sign-out: sim pending lists 13 reminders (In a week: Casey turns 30; Tomorrow: Casey turns 30; Today: Casey turns 30; and 10 more); sim center shows 1 group for the app (Sign-out check, A sign-out removes this notification); sim badge says 3 new items; the local server holds 1 push row for Casey
     switch: Casey's sign-in was ended on the server, the app met it at a photo delete and showed the login form, and Harper signed in
ok   switch: notification center: sim center shows 0 groups for the app (before: sim center shows 1 group for the app (Sign-out check, A sign-out removes this notification))
ok   switch: badge: sim badge says none (before: sim badge says 3 new items)
check-sign-out: stopped the proxy
check-sign-out: every step passed
zsh scripts/sim-driver/check-sign-out.zsh --device   52.11s user 27.09s system 22% cpu 5:45.86 total
EXIT 0
```

The run against the break (INV-7): one working-tree edit, the line `await PushNotifications.unregister();` deleted from `stopDevicePushes` and nothing else, then `--only unreachable`: exit 1, the step named, the other four steps of the case still `ok`.

```
     setup: the proxy forwards 127.0.0.1:61197 to http://127.0.0.1:54321
     setup: the shell is built from the working tree against the proxy and installed
     setup: Casey has one date of each kind and no fixture account has a push registration
     unreachable: before the sign-out: sim pending lists 13 reminders (In a week: Casey turns 30; Tomorrow: Casey turns 30; Today: Casey turns 30; and 10 more); sim center shows 1 group for the app (Sign-out check, A sign-out removes this notification); sim badge says 3 new items; the local server holds 1 push row for Casey
     unreachable: signed out through Settings with nothing answering at http://127.0.0.1:61197; the login form shows
ok   unreachable: reminders: sim pending lists 0 reminders (before: sim pending lists 13 reminders (In a week: Casey turns 30; Tomorrow: Casey turns 30; Today: Casey turns 30; and 10 more))
ok   unreachable: notification center: sim center shows 0 groups for the app (before: sim center shows 1 group for the app (Sign-out check, A sign-out removes this notification))
ok   unreachable: badge: sim badge says none (before: sim badge says 3 new items)
ok   unreachable: server unreachable: the registration could not be removed: Casey's push row is still on the local server (before: the local server holds 1 push row for Casey)
     unreachable: the proxy is back on 127.0.0.1:61197
check-sign-out: FAILED unreachable: unregistered from Apple: the local server holds 1 push row for Casey after Casey signed in again, not 2: the device did not register under a new token, so the sign-out had not unregistered it from Apple
check-sign-out: stopped the proxy
check-sign-out: 1 step(s) FAILED (only unreachable): unreachable: unregistered from Apple
EXIT 1
```

Then `git checkout -- src`; `git status --short src ios` printed nothing (0 lines). The same break was run once before, on the script as it was before the last edit to how one row is left: the step failed the same way, and that run showed the fault the edit fixed (after a failed step the second sign-out removed Casey's only row). A `--only unreachable` run on the unbroken app before either break also passed with 2 rows.

What the step shows and what it does not: it shows that the device had a new token after the sign-out, and that with the unregister call taken out it kept the old one. It is read from the server's row count, not from Apple, and only in the `unreachable` case, where the old row is still there to count against.

**The other fixes**

- `why` (the reason in every "sim ... failed: ..." line) gave only the last line a failed driver command printed, which for a runner step or a build stage is the driver's "failed (full log: ...)" line, and the log it names is emptied by the next step. It now gives the lines the driver printed just before that line, the last five, joined with " | "; any other failure still gives its last line. Checked against a real failed `sim press` (the reason is now the runner's "no button labelled ... to press" line), a real argument error, a made-up stage failure and a one-line log.
- `--only` accepted a pattern (`--only 's*'`, `--only '*'`): the argument was looked up as a pattern but compared exactly later, so no case ran and the script said every step passed. It is now compared as a string: `--only 's*'`, `'*'`, `sign` and an empty value each print the usage line and exit 2.
- The README's limits and the script's header now list two more things a run leaves behind: the Casey pair's dates as `sim dates kinds` set them (`sim dates clear`, then `sim provision`, brings the provisioned ones back), and, after the `switch` case, every sign-in of Casey's on the local stack ended.

Checks run for these edits: `zsh -n scripts/sim-driver/check-sign-out.zsh` (no output), the two runs above, and the four `--only` refusals.

**Final runs by the main session, on the script as committed (649 lines, 12 steps), 2026-12-04, same simulator.**

- Broken build, one run: the four edits of the first table plus the line `await PushNotifications.unregister();` deleted from `stopDevicePushes`. `zsh scripts/sim-driver/check-sign-out.zsh --device 6CCD1F1C-190C-416E-BA20-6A599ED3D43B`: exit 1, 11 steps named (`signout: reminders; signout: notification center; signout: badge; signout: registration; signout: dates; unreachable: reminders; unreachable: notification center; unreachable: badge; unreachable: unregistered from Apple; switch: notification center; switch: badge`), `unreachable: server unreachable` ok. Then `git checkout -- src`; `git status --short src ios`: 0 lines.
- `unreachable: server unreachable`, red on the final script: a copy of the script outside the repo made with `sed -e "s|^TOOL=\${0:A:h}\$|TOOL=<repo>/scripts/sim-driver|" -e 's|^stop_proxy() {$|stop_proxy() { return 0|'` (the proxy is never stopped), run with `--only unreachable` on the unbroken app: exit 1, "FAILED unreachable: server unreachable: Casey has 0 push rows on the local server, not the 1 from before: the sign-out reached the server, so this case shows nothing about an unreachable one", and "unreachable: unregistered from Apple: could not run" after it; the case's three clearing steps ok. The copy is deleted; the `sed` line above makes it again.
- Unbroken app, full run: exit 0, 12 `ok` lines, "every step passed".
- `zsh -n` on both scripts, `test-center-exit.zsh`, `test-pending.zsh`, `test-supabase-pin.zsh`, `npm run typecheck`, `npm run lint`, `npm run test:unit` (353 files, 6,596 tests): exit 0 each. `--only 's*'`, `--only '*'`, `--only sign`: exit 2 each. `git diff --stat 083c4982 -- . ':(exclude)scripts/sim-driver' ':(exclude)_bmad-output'`: no line.

## Plan Change Log

- 2026-12-04 (builder): the INV-1 command as written, `git diff --stat 083c4982 -- . ':!scripts/sim-driver' ':!_bmad-output'`, is refused by git ("Unimplemented pathspec magic '_' in ':!_bmad-output'": in the short form the `_` after `:!` is read as another magic sign). Run instead as `git diff --stat 083c4982 -- . ':(exclude)scripts/sim-driver' ':(exclude)_bmad-output'`, which prints nothing; `git status --short` with the same two exclusions prints nothing either. The criterion itself is unchanged.
- 2026-12-04 (builder): the badge is read after a Home press, not with the app in front as the matrix's `signout` row words it; the reason is under Choices made while building. The app is still brought to the front before the "present" reads.
- 2026-12-04 (builder): the INV-7 run names 10 of the 11 steps; `unreachable: server unreachable` cannot fail against any break of the app and is proven red by a second run, recorded above.

## Review Triage Log

### 2026-12-04 — Review pass
- verdicts: 6 findings — high 0, medium 1, low 5, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` `why()` in `check-sign-out.zsh` kept only the last line a failed `sim` command printed, which for a runner step is the driver's generic "failed (full log: ...)" line, so the real reason was lost — verified in `sim`'s `finish_step` (cause lines first, then `die`'s line) and `start_step` (the log is emptied by the next step). Patched by the builder: `why` gives the up-to-five cause lines before that line, joined into one.
  - `[medium]` `[patch]` no step failed with the sign-out's unregister from Apple taken out, though the plan's table listed SHELL-25's first Missing line as covered — verified: `signout: registration` reads the server row, which `removePushRegistration` deletes, a different call from `PushNotifications.unregister()`. Patched by the builder: the step `unreachable: unregistered from Apple` (2 push rows for Casey after signing in again), proven red with that one call deleted and again in the main session's five-edit run; the table's wrong line is corrected under Corrections.
  - `[low]` `[patch]` INV-7's criterion was met for 10 of 11 steps, and the proof of the eleventh (`unreachable: server unreachable`) was a deleted scratch copy made before the last script edits — true as stated. Fixed by the main session: the proof was made again on the final script and the one `sed` line that makes the copy is recorded in Implementation Notes. The step still cannot fail against a break of the app (it checks the script's own arrangement), which the Plan Change Log already says.
  - `[low]` `[patch]` `--only 's*'` was accepted and no case ran, yet the script printed "every step passed" and exited 0 — verified: `(I)` matches a pattern, `wants` compares exactly. Patched by the builder with `(Ie)`; `--only 's*'`, `'*'` and `sign` now exit 2. The same line in `check-pushed-streak.zsh:82` was there before this story and is deferred.
  - `[low]` `[defer]` `sim badge` prints `badge: none` with an app in front whatever the badge is; this change documents it and works around it but does not remove it — true, and the behaviour was the driver's before this story (`Notify.swift:444-449` is unchanged). Deferred: a fix changes what `sim badge` needs or returns for every caller and needs its own simulator proof.
  - `[low]` `[patch]` the README's limits and the script's header did not say that the check leaves the Casey pair's dates as `sim dates kinds` set them and ends every sign-in of Casey's on the local stack — verified against `dates.ts:57-75` and `end_sign_in`. Patched by the builder in both places.

## Design Notes

- **Missing lines to steps.** AUTH-15's line (no reminder scheduled, Notification Center and badge empty, pushes stop) is the `signout` case's four steps plus `signout: dates`. SHELL-25's first line (nothing runs the unregister, the removal or the badge clear on the shell) is `signout: notification center`, `badge` and `registration`; its second (the native half with the device offline) is the `unreachable` case. No existing test covers any of the three: `check-pushed-streak.zsh`'s `logout` case reads only the `PushedStreak` folder.
- **The switch's path.** The app's in-place switch branch (`clearDeliveredForSwitch`) is reached only by a sign-in over a live session, which the iPhone app's screens never offer. A sign-in ended elsewhere is met as a sign-out (`discardAccountState` with no user, so `stopPushesForSignOut`), and the next sign-in finds nothing left to clear. The check proves what the person sees (Notification Center and the badge empty after the switch); the implementer confirms the path on the simulator and, if it holds, files the difference from SHELL-25's "without unregistering" as a `deferred` entry (E17-REQ-32).
- **Why a photo delete.** It is the one screen action that asks the auth server who the user is without itself touching the badge or Notification Center, so both `switch` steps still fail when the clearing is taken out. The delete never happens: the app is signed out before it sends it.
- **Step versus arrangement.** A step is one of the matrix's assertions. When an arrangement fails (a sign-in, a push that never showed), the steps that depended on it are listed as failed with that reason, and the next case still runs.
- **`unreachable: server unreachable`.** The row still on the server is the positive signal that the sign-out ran with no server; the line the ticket asks for ("the registration could not be removed") is printed from it.

## Verification

**Commands:**
- `zsh scripts/sim-driver/check-sign-out.zsh` -- expected: exit 0, an `ok` line per step, on a booted simulator with the local stack up.
- `zsh scripts/sim-driver/check-sign-out.zsh` against the broken build -- expected: exit 1 and every step named; then `git checkout -- src`.
- `zsh -n scripts/sim-driver/check-sign-out.zsh && zsh -n scripts/sim-driver/sim` -- expected: no syntax error.
- `zsh scripts/sim-driver/test-center-exit.zsh && zsh scripts/sim-driver/test-pending.zsh && zsh scripts/sim-driver/test-supabase-pin.zsh` -- expected: pass (the driver's own checks still hold after the `sim` edit).
- `wc -l scripts/sim-driver/check-sign-out.zsh` -- expected: under 1,000.
- `npm run typecheck && npm run lint && npm run test:unit` -- expected: pass (no file they read changes).

## Auto Run Result

Status: built

**Summary.** A new simulator check, `scripts/sim-driver/check-sign-out.zsh`, runs the iPhone app's real sign-out three ways (online, with the server unreachable, and an account switch with no log out) and reads the simulator's own state after each: no reminder scheduled, Notification Center empty, no badge, the push registration gone from the local server, the device unregistered from Apple, and the dates back after signing in again. 12 steps; a failed step is named, the rest still run, exit 1. It covers the 3 Missing lines of trace items AUTH-15 and SHELL-25. The driver gained one command, `sim press LABEL`.

**Files changed**
- `scripts/sim-driver/check-sign-out.zsh` — new: the check (649 lines).
- `scripts/sim-driver/RunnerUITests/Drive.swift` — the `press LABEL` step.
- `scripts/sim-driver/sim` — `press` in the help text and the command table.
- `scripts/sim-driver/README.md` — `press`, the limit of `sim badge`, and the check's paragraph (needs, steps, limits).
- this plan.

**Review findings.** 6 findings from the Quick lens: 5 patched (1 medium, 4 low), 1 deferred (low), 0 rejected. Patched counts by verdict: high 0, medium 1, low 4. Deferred list: 5 entries (SHELL-25's "without unregistering" left open under E17-REQ-32; `sim badge`'s wrong `none` with an app in front; the `--only` pattern in `check-pushed-streak.zsh`; the new-token assumption of the "unregistered from Apple" step; the one unexplained `sim center` exit 1 after a boot).

**Follow-up review recommended:** false (no high patched, one medium patched).

**Verification performed** (all on 2026-12-04, iPhone 18 Pro Max simulator, iOS 27.2, local stack)
- `zsh scripts/sim-driver/check-sign-out.zsh`: exit 0, 12 `ok` lines (last run of the session, on the committed script).
- The same against the broken build (five working-tree edits, never committed): exit 1, 11 steps named in one run; the twelfth, `unreachable: server unreachable`, named in a run with the proxy left running. `git checkout -- src` after each; `git status --short src ios` empty.
- `zsh -n` on both scripts; the driver's three own checks; `npm run typecheck`; `npm run lint`; `npm run test:unit` (353 files, 6,596 tests): exit 0 each.
- INV-1: nothing changed outside `scripts/sim-driver/` and this plan. INV-6: the script is 649 lines and waits only by polling to a limit.

**Residual risks**
- The check needs a booted simulator, Device Hub open, the Mac unlocked and the internet; without them it stops or names steps as "could not run".
- The `switch` case proves what a person sees after a switch, not a switch "without unregistering" (deferred entry 1).
- "Unregistered from Apple" is read from the server's row count, not from Apple (deferred entry 4).
- The simulator is left booted with Device Hub open, the app signed in as Harper against a stopped proxy: run `sim build` before using it for anything else.

## Corrections

- 2026-12-04: in Implementation Notes, the table "The 3 Missing lines" lists SHELL-25's first line (nothing runs the unregister, the removal of delivered notifications or the badge clear on the iPhone shell) as covered by `signout: notification center`, `signout: badge` and `signout: registration`. For the unregister that is wrong: `signout: registration` reads the server's row, which the sign-out removes whether or not the device is unregistered from Apple. The unregister is covered by `unreachable: unregistered from Apple`, added after review (see "Review fixes 2026-12-04"); the check now has 12 steps, not 11.
