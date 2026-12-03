---
title: "Your partner's answer reaches the dock fire in the background"
type: feature
ticket: '5'
created: '2026-12-02'
status: done
baseline_revision: '57a664e7021ef0e8d8184721ef8a786f98856390'
route: full
route_source: auto
risk: high
review: thorough
review_source: pinned
lenses_ran: [blind-hunter, edge-case-hunter, verification-gap, intent-alignment]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - '{project-root}/scripts/sim-driver/README.md'
warnings: [oversized]
deferred:
  - summary: >-
      A both-answered push taken late can replace a newer saved streak of the same date, so the dock can lose its orange fire until the server answers, or for good offline.
    evidence: |-
      mergePushedStreak drops a pushed streak only when the saved copy's date (the last day of its week) is later (savedCopyIsNewer, src/services/pushedStreak.ts). On the same date it always replaces the copy, and showSavedStreakStep then lays it over what is shown. The plan assumed a both-answered push always says today is done; it does not: a late second pick on yesterday's question sends a push whose streak is dated today with today not done (tests/api/push-daily-picks.spec.ts asserts exactly that payload). If such a push is delivered or taken after the app saved a later answer of the same date (Apple holds a push for a phone that is off; on the simulator a push for a closed shell arrives a second after the launch, after start-up's own read), the older streak replaces the newer copy: online for the length of one server read, offline until the next answer. It needs a late delivery and a state that changed in between, so it is rare; that is why it is filed rather than rejected. A fix needs a decision: either the push carries the instant it was read at and the copy keeps one too, or a same-date push never moves today's state back (as mergeDailyDay never moves a day back). Found by three reviewers of story 16.5.
    location: >-
      src/services/pushedStreak.ts:65
    severity: low
  - summary: >-
      At start-up a pushed streak can be laid over the server's answer when that answer lands during the saved-streak step's two storage reads.
    evidence: |-
      showSavedStreakStep (src/stores/slices/dailyStreakSlice.ts) sets the store when `pushed` is true whatever is shown, and showSavedStreak's isCurrent does not include the read counter. Start-up's showSavedStreak and the refresher's loadCoupleStreak share one take and both learn `pushed`; if the refresher's server answer were set between showSavedStreak's take and its own set, the pushed streak would replace that answer in the store until the next streak read (the copy ends up the server's). The window is two IndexedDB reads against a whole network round trip that starts after the same reads, so it was not reproduced and is very unlikely; filed as rare but real. A fix: remember what was shown when the step began and overwrite only if it is still that, with a test that holds a storage read open.
    location: >-
      src/stores/slices/dailyStreakSlice.ts:161
    severity: low
  - summary: >-
      The both-answered push waits on the couple_streak read with no time limit, so a read that stalls instead of failing could hold the push until the function is killed.
    evidence: |-
      handler.ts reads the streak in the same Promise.all as the name, devices and badge reads (readPushedStreak). A rejection or a non-object answer is caught and the push goes out without the streak, but nothing bounds how long the read may take. The three older reads in that Promise.all are unbounded too, so a stalled database already held the push before this story; what is new is one more call, to a heavier function. Unverified: whether couple_streak can stall on its own while the other reads answer was not shown. What would settle it: the hosted function's logs and durations for daily_both_answered after deploy, or a load test of couple_streak for a pair with a long history (see DW-518). A fix would race the read against a short timeout and send without the streak.
    location: >-
      supabase/functions/send-push/handler.ts:672
    severity: medium (unverified)
  - summary: >-
      Nothing checks after a deploy that the hosted send-push can read couple_streak; a failure there only logs, and every both-answered push would go out without its streak.
    evidence: |-
      By design a failed streak read is logged with console.error in the Edge Function's log and the push is sent as before, so a hosted failure (a grant or signature that differs from the local stack's) would show nowhere a person looks. Every check of story 16.5 ran against the local stack. Unverified: the hosted project has the same migration that grants couple_streak to service_role, so the read is expected to work. What would settle it: after the deploy, read the newest hosted push_requests row whose daily_pick_id is set and confirm its payload holds `streak` and aps['mutable-content'].
    location: >-
      supabase/functions/send-push/index.ts:183
    severity: medium (unverified)
  - summary: >-
      AGENTS.md's new sandbox-push line forbids printing a device push token or passing it as an argument, but sim push-token prints it and --token passes it.
    evidence: |-
      The line story 16.5 added under Running and verifying ends "Never print, write or pass as an argument the three APNS_* values or a device's push token." The driver the same line documents does both with the token: `sim push-token` prints it for a check to capture, and `sim sandbox-push --token TOKEN`, `sim banner --sandbox --token TOKEN` and `apns-send.mjs TOKEN FILE` take it as an argument. The team id is also already public as DEVELOPMENT_TEAM in ios/App/App.xcodeproj/project.pbxproj. The rule that holds: the key and the key id are never printed, written or passed as an argument; a push token never goes into a plan, a report, a commit or a saved output. Deferred because a review may not edit AGENTS.md; the sentence should be reworded to that.
    location: >-
      AGENTS.md:42
    severity: low
  - summary: >-
      UNVERIFIED on a real iPhone: the simulator holds a push for a shell closed about 18 s or more until it next runs; a phone doing the same would never open orange from closed.
    evidence: |-
      Seen on the iOS 27.2 simulator on 2026-12-02: when the shell's process ends, SpringBoard moves its push topic "from Enabled to Opportunistic", and about 18 s later the simulator's push service tells Apple. From then on Apple answers 200 and holds the push until the shell next runs (a push to a shell closed for 3 minutes did not arrive in 60 s and arrived within a second of `xcrun simctl launch`). The simulator proof therefore pushes within a second or two of closing the shell. If a real phone held a push for a closed app the same way, the banner would not show while the app is closed and the notification extension would run only after the app was opened, so the closed case of story 16.5 would do nothing there (the background case is not affected). Whether a phone does this is unverified; pushes to a closed phone are the app's existing feature, which suggests it does not. What would settle it: after the reinstall, close the app on the owner's phone for a minute, have the partner answer second, and see whether the banner arrives and the app opens on the orange fire.
    location: >-
      scripts/sim-driver/README.md
    severity: medium (unverified)
  - summary: >-
      PushedStreakStore.take reads streak.json and then deletes it, so a push the notification extension saves between the two steps is deleted unread.
    evidence: |-
      take (ios/App/Shared/PushedStreakStore.swift) reads the file with Data(contentsOf:) and then calls removeStreak(); the extension is another process and can write a newer streak.json in between, which the delete then removes while the older one is returned. The window is microseconds and a server read follows every take, so online the server's answer corrects it at once; offline the older pushed streak would show. Not reproduced; filed as rare but real. A fix: move the file aside first, then read and delete the moved file, with a case in scripts/pushed-streak/main.swift; it is a native change, so it needs a shell rebuild and the simulator check again.
    location: >-
      ios/App/Shared/PushedStreakStore.swift:60
    severity: low
  - summary: >-
      A pushed streak from a former partner (a late push after re-pairing) replaces the current pair's saved streak, which then shows nothing offline until the server answers.
    evidence: |-
      mergePushedStreak checks the push's user_id but not its partner_id (src/services/pushedStreak.ts): it saves the streak tagged with the push's partner. readSavedStreak shows a copy only for the current partner, so a streak pushed for an earlier pairing and delivered late is never shown, but it has replaced the current pair's copy, and an offline start then has no saved streak until the server answers and rewrites it. It needs an account that changed partner and a push held from before the change, which this couple app is unlikely to see; filed as rare but real. A fix would pass the current partner into mergePushedStreak and drop a push for another one.
    location: >-
      src/services/pushedStreak.ts:104
    severity: low
---

<intent-contract>

## Intent

**Problem:** In the iPhone app, when the partner answers second, the app still opens with the plain dock fire until the server's streak read answers: the "You both answered" push carries only its kind and words, and the shell has no code that runs when a push arrives while the app is closed.

**Approach:** The server puts the couple's streak, as `get_couple_streak` answers it for the receiving account, inside the both-answered push and marks it mutable-content. A new notification service extension saves that streak into an App Group shared store, only for the account the app has registered as signed in. At every saved-streak read (start-up and coming to the front) the web code takes it through a small Capacitor plugin and writes it into the `daily-streak` copy as a server answer, so the dock opens orange; sign-out empties the shared store. It is proven first (task 1) with a real push sent through Apple's sandbox push service to the simulator by a new driver command; if that cannot be made to work the build stops and reports, with no workaround.

## Boundaries & Constraints

**Always:**
- Fixed names. App Group `group.dev.sallvain.mylove`. Extension target `NotificationService`, bundle id `dev.sallvain.mylove.NotificationService`. Shared store: folder `PushedStreak/` in the group container holding `account` (the signed-in user id, plain text) and `streak.json` (the push's `streak` object exactly as sent). Plugin JS name `PushedStreak`, methods `take({ userId })` and `clear()`.
- Push payload: top-level `streak: { user_id: <recipient>, partner_id: <second picker>, answer: { status: 'ok', streak: <couple_streak for the recipient> } }` and `aps['mutable-content']: 1`, on `daily_both_answered` only. `answer` deep-equals what `get_couple_streak` returns to the recipient. Alert, `thread-id`, `sound`, `badge` and `kind` are byte-for-byte as now.
- A failed or non-object streak read in `send-push` never loses the push: it is logged and the push goes out exactly as today (no `streak`, no `mutable-content`).
- The extension hands the notification on unchanged, always (also when its time runs out), and writes `streak.json` only when `kind` is `daily_both_answered`, `streak.user_id` is a string and equals the `account` file's content. No `account` file means signed out: nothing is written.
- The phone stores and shows the pushed `answer.streak` as given, tagged with the push's `partner_id`; it never works a streak out. It reaches the screen only through `readSavedStreak` (story 16.4's `streakOnDay` and the partner-tag check apply).
- `take` deletes what it hands over, so a streak in the wrong shape is gone from the shared store once read; the web code then leaves the copy unchanged and logs once.
- Web code calls the plugin only after `Capacitor.isNativePlatform()` and then `Capacitor.isPluginAvailable('PushedStreak')`; without it nothing is called and nothing logs. No function added here throws to its caller.
- Copy writes go through `saveStreakAnswer` with the caller's `isCurrent`. Sign-out clears the store only through `deleteAccountData()`.
- The Apple push key: the driver reads `APNS_KEY_P8`, `APNS_KEY_ID` and `APNS_TEAM_ID` from its environment only (filled by `fnox exec --`), never from a file or an argument, and never prints or writes any of the three, nor a provider token. No key, key id, team id or device push token goes into this plan, a report, a saved output or a commit. The driver sends only to `api.sandbox.push.apple.com`, topic `dev.sallvain.mylove`.
- Simulator: read `scripts/sim-driver/README.md` first. Simulators are shared across the Mac: run `xcrun simctl list devices booted` before booting; if another session has one booted, leave it alone and pass `--device` for a different one. Use the plain iPhone (iPhone 18 Pro Max, iOS 27.2), booted with `xcrun simctl boot`, and only steps that need no Device Hub window (`build`, `signin`, `signout`, `launch`, `dump`, `readout`, `screenshot`, `banner`, the new commands, raw `xcrun simctl terminate|get_app_container`); shut down a simulator this build booted. Builds go through `sim build` (its staged copy), never the repo's `dist/`. One shared local stack: no `supabase db reset`, no migration.
- Tests: E2E imports `{ test, expect }` from `tests/support/merged-fixtures.ts`; reuse `installFirstFrames`/`startFramesOnNextLoad`/`startFrames`/`stopRecording`/`firstCountedFrame`/`letFramesPass` (`tests/support/helpers/first-frames.ts`), `holdReads`/`readsPast` (`helpers/abort-reads.ts`), `COUPLE_STREAK_READ` (`helpers/reads.ts`), `writeSavedCopy`/`savedLocalCopy` (`helpers/local-copy.ts`), `waitClearOfDailyTurns`, `PHONE_VIEWPORT`; no fixed `setTimeout` waits; an absence check runs only after a positive signal (the plugin call seen, the banner shown, `streak.json` seen). New test files stay under 1,000 lines; new Deno tests go in a new file (`handler.test.ts` is 1,792 lines). A console spy is asserted with `toHaveBeenCalledWith`.
- Every rewritten test assertion keeps what the old one checked; the reason for each rewrite is in Design Notes.

**Never:**
- No change to the push's wording, sound, banner or grouping, to any other push kind, or to `PushPresentationRule.swift`.
- No change to what the website or the Home Screen web app does; no UI change to the dock.
- No streak arithmetic on the device, no second exception to "never computed on the device", no new local-copy kind, no new IndexedDB store, no migration, no `content-available` background push.
- No workaround if task 1 fails (no polling, no silent push, no reading Notification Center).
- Do not change `appId`, the Worker name, `capacitor.config.ts`, `CapApp-SPM/Package.swift`, the owner's phone, any device clock, or DW-605's app-left-open case (filed by story 16.4).
- Do not mark the ticket done or run `tickets.py mark`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Extension, right account | `account` = `streak.user_id`, kind `daily_both_answered` | `streak.json` = the push's `streak` object; notification unchanged | none |
| Extension, signed out | no `account` file | nothing written; notification unchanged | none |
| Extension, other account | `account` ≠ `streak.user_id` | nothing written, an existing `streak.json` untouched; notification unchanged | none |
| Extension, no streak / other kind / not an object | `streak` missing or not an object, or another `kind` | nothing written; notification unchanged | none |
| `take`, same account | `account` = `userId`, `streak.json` for `userId` | resolves `{ pushed: <object> }`; `streak.json` deleted | none |
| `take`, nothing saved | `account` = `userId`, no `streak.json` | resolves `{}` | none |
| `take`, new or changed account | `account` absent or ≠ `userId` | `streak.json` deleted, `account` = `userId`, resolves `{}` | none |
| `take`, streak for someone else | `streak.json` with another `user_id` | deleted, resolves `{}` | unreadable file: deleted, `{}` |
| `clear` | anything | `account` and `streak.json` gone | missing files are not an error |
| Merge, ok | `pushed.user_id` = signed-in id, `answer.status` `ok`, valid streak, dated on or after the saved copy's date | copy = `answer.streak` + `partner_id`; `true` | none |
| Merge, wrong shape | `pushed` fails the schema (no `answer`, a streak missing a field, `status` not `ok`) | copy unchanged; `false`; already deleted by `take` | wrong shape logged once with `console.error` |
| Merge, wrong account | `pushed.user_id` differs | copy unchanged; `false` | none |
| Merge, older than the copy | the pushed streak's date (last `week` day) is before the saved copy's | copy unchanged; `false` | none |
| Merge, no plugin or website | plugin unavailable or not native | no plugin call; `false` | none |
| Merge, plugin rejects | `take` rejects | copy unchanged; `false` | `console.error('[PushedStreak] …')` |
| Merge, session changed | `isCurrent()` false after `take` | nothing written; `false` | none |
| Two reads at once | `showSavedStreak` and `loadCoupleStreak` together | one `take`; both see the same result | none |
| Sender, streak read fails | `getCoupleStreak` rejects or answers a non-object | push recorded/sent without `streak` and `mutable-content` | `console.error('[send-push] …')` |
| Sender, other kinds | any kind but `daily_both_answered` | no streak read; payload as today | none |
| Driver, no key | any of the three `APNS_*` variables unset or empty | exit 2 naming each missing variable; nothing started, nothing sent | none |
| Driver, Apple refuses | Apple answers anything but 200 | exit 1, prints `apns <status> <reason>` | a network failure prints its message, exit 1 |

</intent-contract>

## Code Map

**Saved first attempt** (read it before writing anything): `/Users/sallvain/Projects/My-Love/.bmad-loop/cache/supervise/16.5-attempt-1/tracked.patch` and `untracked.tgz`. `git apply --check tracked.patch` passes on this baseline (checked 2026-12-02; nothing under `src`, `supabase`, `scripts`, `ios` or `tests` changed since its baseline). It holds, built and proven in the app process: `ios/App/Shared/PushedStreakStore.swift`, `ios/App/NotificationService/{NotificationService.swift,Info.plist,NotificationService.entitlements}`, `ios/App/App/PushedStreak.swift`, the App Group in `App.entitlements`, the plugin registered in `NativeAuth.swift`, the `NotificationService` target in `project.pbxproj` (`CURRENT_PROJECT_VERSION`/`MARKETING_VERSION` moved to the project level so both targets read one value), `scripts/pushed-streak/{test.zsh,main.swift}` (62 checks), `src/services/pushedStreak.ts`, the merge in `dailyStreakSlice.ts`, `clearPushedStreak` in `authSlice.ts`, `scripts/sim-driver/hold-proxy.mjs`, and the `dock flame …` line in `readout.html`. Start from these; do not restore its plan file. Not built there: the sender change, every web/Deno/api/E2E test, the sandbox push command, the check script, README, AGENTS.md.

**Server** (no migration: `public.couple_streak(user_a, user_b, viewer, at)` exists, service_role only, `supabase/migrations/20261127020000_streak_calendar_week.sql:39-221`; `get_couple_streak()` wraps it as `{status:'ok', streak}` with the ordered pair and `now()`, `20261107010000_couple_streak.sql:240-267`; `couple_days` has `check (user_a < user_b)`, so `day.user_a, day.user_b` is already that ordered pair).
- `supabase/functions/send-push/payload.ts` -- `ApnsPayload` (99-110), `withBadge`, `withKind` (118), `buildDailyBothAnsweredPayload` (253-255, unchanged). Add the optional `aps['mutable-content']?: 1`, the optional top-level `streak`, the exported `PushedStreak` type and `withStreak(payload, pushed | null)`.
- `supabase/functions/send-push/handler.ts` -- `PushDb` (295-325): add `getCoupleStreak(userA, userB, viewer, atIso): Promise<unknown>`. `resolveSource` `daily_both_answered` (391-412) knows `day.user_a/user_b`, `recipientId`, `pick.user_id`; its comment "no date and no streak is read" becomes wrong. The reads run in the `Promise.all` at 605-609; `payload` is built once at 610 and stored whole in `push_requests`.
- `supabase/functions/send-push/index.ts` -- real `PushDb`; `countUnreadNotes` (177-181) is the `admin.rpc` pattern.
- `supabase/functions/send-push/handler.test.ts` -- fake db (150-226) records `getCoupleStreak`/`getUserLocalDate` in `legacyReads` (215-222); both-answered tests at 1323-1394 pin the exact payload and `legacyReads == []` (also 1437-1449, 1511-1523). `payload.test.ts:275-307` pins the builder. `apns.ts` -- the ES256 provider token and request headers the driver's sender must match (`apns-topic`, `apns-push-type: alert`, `apns-priority: 10`).
- `tests/api/push-daily-picks.spec.ts:103-140`, `tests/api/push-daily-sender.spec.ts` -- `toEqual(dailyPayload(...))` on the recorded both-answered payload; helper `dailyPayload` in `tests/support/helpers/push-requests.ts:134`. They need `supabase functions serve` running (only Kong is up locally, no edge-runtime container).

**Simulator driver** (`scripts/sim-driver/sim`, zsh, 1,273 lines; `usage` 44-201, dispatch 1232-1273).
- `build_web` (493-510) exports `VITE_SUPABASE_URL=$SIM_SUPABASE_URL`, which this Mac's mise shim for `npx` replaces with the hosted URL; `vite.config.ts:14-23` then drops it and `.env.test` wins. Fix here: write `VITE_SUPABASE_URL=$SIM_SUPABASE_URL` into the stage's `.env.test.local` (Vite reads it above `.env.test`), and fail the build when the staged `dist/` does not hold that URL.
- `cmd_push` (823-829) and `cmd_banner` (834-878, the push at 874) use `xcrun simctl push`, which never starts a service extension. `RunnerUITests/Notify.swift:113-157` `banner(...)`: `--tap cold` terminates the app, `--tap background` leaves it running behind Settings, then watches, taps and fails unless the app comes to the front; it needs no change, only a different push.
- `stack_secret` (640-642), `supabase_url` (323-326), `provision.ts` exports `profileId(admin, email)` and `FIXTURE_PAIR`; `EMAILS` (35-37). `push_devices` rows are `user_id, token, environment, updated_at`; a sign-in on the simulator registers a real sandbox token (environment `sandbox`), and a log-out deletes the row.
- `cmd_readout` (690-699) prints the readout box; every Drive step (`dump`, `readout`, `signin`, `signout`) first brings the shell to the front (`Drive.swift:51`). `launch` is `simctl launch`. There is no terminate command: use `xcrun simctl terminate <udid> dev.sallvain.mylove`.
- Checked 2026-12-02 (coordinator): a real sandbox push to this simulator, shell closed, Casey signed in, got 200 from Apple, started `NotificationService` and left the pushed streak in `PushedStreak/streak.json`. Not yet checked: the shell in the background, and the orange dock fire.
- Fixture couples: Casey + Jessie (`simdriver@`, `simdriver-partner@test.example.com`), Harper + Morgan (`sim signin other`). The Casey pair has daily rows on the shared stack (Casey's today read blue on 2026-12-02), so the server's flame for Casey is not always plain.

**Web.**
- `src/stores/slices/dailyStreakSlice.ts:139-150` -- `showSavedStreakStep`: the one place both start-up readers pass (`showSavedStreak` and every `loadCoupleStreak` through `readStreakOnce`); it lays the saved streak over `coupleStreak === null` only. Coming to the front is `src/hooks/useDailyDayRereads.ts:92-95` (`visibilitychange` → `loadCoupleStreak`, mounted in `App.tsx:616`).
- `src/services/dailyStreakCopy.ts` -- `saveStreakAnswer(userId, answer, partner, isCurrent)` (110-133); `readSavedStreak` (88-100); a streak's date is `streak.week[streak.week.length - 1].day` (66). Schemas: `CoupleStreakAnswerSchema`, `CoupleStreakSchema` (`src/api/validation/dailyQuestionSchemas.ts`).
- `src/stores/dockDailyFlame.ts` -- orange/blue/null from `today_state`; `AppNavigation.tsx:240` puts it on `[data-testid="nav-daily"]` as `data-flame`.
- `src/stores/slices/authSlice.ts:70-83` -- `deleteAccountData`: fire-and-forget deletes, each `.catch(console.error)`; `cancelDateReminders()` is the native one to copy.
- `src/services/pushNotifications.ts:63-81, 561-583` -- `registerPlugin<T>('Name')` and the two-check guard.
- Unit-test patterns: `tests/unit/services/dailyStreakCopy.test.ts` (fake-indexeddb), `tests/unit/stores/savedDailyDayAndStreak.test.ts:204-302`, `tests/unit/stores/signOutCancelsDateReminders.test.ts`, `src/services/__tests__/pushNotifications.test.ts:3-43` (`vi.hoisted` + `vi.mock('@capacitor/core', …)`), fixtures `tests/unit/stores/dailyQuestionFixture.ts` (`coupleStreak`, `KNOWN_PARTNER_ID`), `accountDataFixtures.ts` (`accountDeletesSettled`).
- Capacitor in a browser (`node_modules/@capacitor/core/dist/index.js:42-97`): `window.CapacitorCustomPlatform = { name: 'ios' }` makes `isNativePlatform()` true, and a `window.Capacitor = { PluginHeaders: [{ name, methods: [{ name, rtype: 'promise' }] }], nativePromise }` set before the app loads makes `isPluginAvailable(name)` true and routes its calls to `nativePromise(plugin, method, options)`. That also turns on every other native branch (`main.tsx:20` `startNativeUpdates`, which fetches `updates/latest.json`; `pushNotifications.ts`, `dateReminders.ts`, `haptics.ts`, `nativeShell.ts`, `NotificationsBell.tsx`, `actionService.ts`): the fake must leave the app with no console error and no failed request. No test fakes the shell today.
- E2E model: `tests/e2e/daily/streak-new-day.spec.ts` (holds, recorder, `saveEarlierStreak`, why it reloads once before rewriting the copy).
- `AGENTS.md` -- the Daily streak line and the sign-out line under Maintained by hand, the iOS shell line, and "Running and verifying" (the `push-presentation/test.zsh` line).

## Tasks & Acceptance

**Execution:**
- [x] `ios/App/Shared/PushedStreakStore.swift`, `ios/App/NotificationService/{NotificationService.swift,Info.plist,NotificationService.entitlements}`, `ios/App/App/PushedStreak.swift`, `ios/App/App/App.entitlements`, `ios/App/App/NativeAuth.swift`, `ios/App/App.xcodeproj/project.pbxproj`, `src/services/pushedStreak.ts`, `src/stores/slices/dailyStreakSlice.ts`, `src/stores/slices/authSlice.ts`, `scripts/sim-driver/readout.html`, `scripts/sim-driver/hold-proxy.mjs`, `scripts/pushed-streak/{test.zsh,main.swift}` -- restore from the saved attempt (`git apply tracked.patch`, unpack `untracked.tgz` without its plan file), re-read each against the matrix, and run `zsh scripts/pushed-streak/test.zsh` -- the shell half and its Mac test of the account rules already exist.
- [x] `scripts/sim-driver/apns-send.mjs`, `scripts/sim-driver/sim` -- the sandbox sender and its commands. `apns-send.mjs TOKEN FILE`: Node only (`node:http2`, `node:crypto`), an ES256 provider token as `apns.ts` builds it, one POST to `https://api.sandbox.push.apple.com/3/device/<token>` with `apns-topic: dev.sallvain.mylove`, `apns-push-type: alert`, `apns-priority: 10`; prints `apns 200` and exits 0, or `apns <status> <reason>` and exits 1; a network failure prints its message and exits 1; it checks the three variables itself too. In `sim`: `sandbox-push FILE [--token TOKEN]` (first checks the three variables in its own environment, before anything else runs, and exits 2 naming each missing one; then `check_payload`; the token, when not given, is the one `sandbox` token registered in the local stack's `push_devices` to a fixture account, read with the stack's secret key; none exits 1 saying to sign in first, more than one exits 2 naming the accounts), `push-token` (prints that token, so a check can keep it across a log-out), and `banner FILE --sandbox [--token TOKEN] [--tap cold|background]` (as `banner`, the push sent with the sandbox sender instead of `simctl push`; a refused send ends the step with Apple's status). `build_web` honours `SIM_SUPABASE_URL` through the stage's `.env.test.local` and fails when the built bundle lacks it. Usage text for each -- criteria 1, 9, 10.
- [x] **Tracer bullet (criterion 1).** Boot the plain iPhone, `sim build --readout`, `sim signin`, `xcrun simctl terminate`, then `fnox exec -- scripts/sim-driver/sim sandbox-push <a hand-made both-answered payload for Casey with a streak marked done>`: show Apple answered 200, `PushedStreak/streak.json` in `xcrun simctl get_app_container <udid> dev.sallvain.mylove group.dev.sallvain.mylove` holds the pushed streak, then `sim launch` and show it was taken (`streak.json` gone, `sim readout` says `dock flame orange` or the server's answer). Record the commands and output, without the token, in Implementation Notes. **If Apple refuses, the extension does not run, the two processes do not share the folder, or the plugin cannot read it, after reading the simulator and build logs for the cause: stop, write what failed and why, and report `criterion 1 failed: <what>` to the orchestrator. Build nothing else.**
- [x] `supabase/functions/send-push/payload.ts`, `handler.ts`, `index.ts` -- `withStreak`; `PushDb.getCoupleStreak` (real: `admin.rpc('couple_streak', { user_a, user_b, viewer, at })`, throwing on an error); for `daily_both_answered` read it for `(day.user_a, day.user_b, recipientId, new Date(now()).toISOString())` alongside the other reads, catch and log a failure or a non-object answer, and build `{ user_id: recipientId, partner_id: pick.user_id, answer: { status: 'ok', streak } }`; fix the stale comments -- criterion 2.
- [x] `supabase/functions/send-push/payload.test.ts`, `supabase/functions/send-push/handler.pushedStreak.test.ts` (new, sharing `handler.test.ts`'s fake db by exporting it or moving it to a `handlerTestKit.ts`), `handler.test.ts` -- `withStreak` adds exactly the two keys and leaves the input unchanged, `null` returns the payload as is; both-answered records the payload with `streak` and `mutable-content`, with exactly one `getCoupleStreak <user_a> <user_b> recipient <at>` read and no `getUserLocalDate`; the alert, thread, sound, badge and kind are identical across streaks 0/0, 9/1, 9/5, dates and names (the old `Set` size 1 check, now on the payload without `streak`), and the forbidden wording strings are still absent from `aps`; a rejected read and a non-object answer each still record today's exact payload and log (`[send-push]`); every other kind reads no streak and carries neither key; a worst-case payload (five-digit counts, a full `calendar_week`) is under 4,096 bytes -- criteria 2, 9.
- [x] `tests/support/helpers/push-requests.ts`, `tests/api/push-daily-picks.spec.ts`, `tests/api/push-daily-sender.spec.ts` -- a `bothAnsweredPayload(recipientId, partnerId, answer)` helper beside `dailyPayload`; each both-answered `toEqual` now expects it, with `answer` read by calling `get_couple_streak` as the recipient right after the row is recorded; today's second pick asserts `today_state: 'orange'`; the `not.toMatch(/in a row|That day counts|choice/)` checks stay, on `aps` -- criterion 2 against the real function.
- [x] `src/services/pushedStreak.ts` -- finish `mergePushedStreak(userId, isCurrent): Promise<boolean>` per the matrix: add the "older than the copy" row (read the stored copy with `readLocalCopy`; a pushed streak whose last `week` day is before the stored copy's is dropped), and make the wrong-shape log one fixed message asserted by the tests -- criteria 3, 4, 7, 11.
- [x] `tests/unit/services/pushedStreak.test.ts`, `tests/unit/stores/savedDailyDayAndStreak.test.ts`, `tests/unit/stores/signOutClearsPushedStreak.test.ts` -- every Merge row of the matrix (the copy read back with `readLocalCopy`, `take` called with the signed-in id, each logged message asserted with `toHaveBeenCalledWith`); the wrong-shape row with three shapes (no `answer`, a streak missing `week`, `status: 'unlinked'`); on the composed store: a pushed orange streak shows over an empty store and over a shown grey one, another account's leaves both unchanged, the server's later answer replaces it, `showSavedStreak` and `loadCoupleStreak` together call `take` once; every sign-out transition calls `clear` once and a rejection is logged while sign-out completes (model: `signOutCancelsDateReminders.test.ts`) -- criteria 3 to 7, 11.
- [x] `tests/support/helpers/fake-shell.ts`, `tests/e2e/daily/streak-pushed.spec.ts` (new; 390x844; `test.use({ trace: 'off', video: 'off' })`) -- `installFakeShell(page, { plugin: boolean })`: an init script that sets `CapacitorCustomPlatform` and a `Capacitor` with the `PushedStreak` header and a `nativePromise` whose `take` hands over, once across reloads, the object the test stored, and records every call; it answers `**/updates/latest.json` and keeps every other native branch quiet. Tests, each with the server saying today is not done and the pushed streak saying it is (dated the device's date, the real answer's counts): (1) **closed**: reload with `get_couple_streak` held, every frame from `firstCountedFrame` has `dockFlame === 'orange'`, screenshot `pushed-first-frame.png`, the copy equals the pushed streak plus `partner_id`; release: the dock shows the server's answer; (2) **in the background**: app settled on the server's answer, store a pushed streak, hold the read, dispatch `visibilitychange`: the dock turns orange while the hold has a request and no later frame before the release loses it; release: the server's answer; (3) **another account's push**: `user_id` of the pair's partner; after `take` is seen, no frame is orange and the saved copy is unchanged; (4) **log-out**: a streak waiting in the fake store, log out from Settings: `clear` was called and the fake store is empty; (5) **no plugin**: the fake with no `PushedStreak` header starts with no `take` call, no console error and the server's streak -- criteria 3 to 7, 9.
- [x] `scripts/sim-driver/test-sandbox-push.zsh` -- no simulator: (a) with the three variables removed (`env -u`), `sim sandbox-push FILE --token <64 hex>` exits 2, names all three, and stub `node`, `curl` and `xcrun` placed first on `PATH` were never run (nothing started, nothing sent); with one removed it names only that one; (b) with the key (it fails saying to run under `fnox exec --` when the key is absent), a send to a token of 64 zeros exits 1 and prints `apns 400 BadDeviceToken`, and neither output nor any file under the driver's work dir holds any of the three values (compared in the script, never printed) -- criterion 10.
- [x] `scripts/sim-driver/check-pushed-streak.zsh`, `scripts/sim-driver/README.md` -- the simulator proof (takes `--device`, `--shots DIR`, `--only CASE`; run under `fnox exec --`). It starts `hold-proxy.mjs` on a free port, builds `--readout` with `SIM_SUPABASE_URL` at the proxy, signs Casey in, reads the server's streak for Casey with the secret key and stops unless today is not orange there (the flame it then expects after a release is that answer's: blue or plain), and makes the payloads (the server's streak with today marked done, for Casey; the same for Harper). Cases: (a) closed + app icon: read held, terminate, `sandbox-push`, `streak.json` seen, `launch`, `dock flame orange` while the proxy shows a streak read waiting, screenshot `pushed-closed-icon.png`, `streak.json` gone, release, the server's flame; (b) closed + banner tap (`banner --sandbox --tap cold`), same checks, `pushed-closed-banner.png`; (c) background + app icon (`banner --sandbox`, then `launch`), `pushed-background-icon.png`; (d) background + banner tap, `pushed-background-banner.png`; (e) Harper's push while Casey is signed in: banner seen, no `streak.json`, the flame unchanged; (f) log-out: shell in front, `sandbox-push` for Casey, `streak.json` seen, keep `push-token`, `sim signout`, first look: neither `account` nor `streak.json`; (g) signed out: `banner --sandbox --token` for Casey: it prints whether the banner came or Apple refused, and no `account` and no `streak.json` either way; then `sim signin other`, second look: `account` is Harper's id, no `streak.json`, the flame is the server's for Harper. It exits non-zero naming the failed step, prints no token, and stops the proxy. README: the three commands, the check and test scripts, the proxy and the readout line, what each needs (`fnox exec --`, the internet, a shell signed in on the simulator), and their limits (a signed-out shell may get no push; the shell is left pointing at the stopped proxy) -- criteria 1, 3 to 6, 9, 10.
- [x] `AGENTS.md` -- Daily streak line: the both-answered push's `streak` is a `get_couple_streak` answer the shell saves as given (extension → `PushedStreak` store → `mergePushedStreak` → the copy), only for the registered signed-in account; sign-out line: `deleteAccountData()` also empties the shell's `PushedStreak` shared store (`clearPushedStreak`); iOS shell line: the `NotificationService` extension, the App Group and that the extension's version follows the app's; Running and verifying: `zsh scripts/pushed-streak/test.zsh`, and that a push is proven on the simulator only with `sim sandbox-push` under `fnox exec --` -- criterion 8, same commit.
- [x] Revert checks and pictures -- with the sender change reverted the new Deno and api assertions fail; with the merge call in `dailyStreakSlice.ts` reverted, e2e tests 1 and 2 and the store unit tests fail; with the `clearPushedStreak` line in `authSlice.ts` reverted, the sign-out unit test and e2e test 4 fail, and `check-pushed-streak.zsh --only logout` fails at its first look. Record each failing assertion, restore, re-run green. Open `pushed-first-frame.png` and the four `pushed-<case>.png` with Read and record what each shows.

**Acceptance Criteria:**
- Given the shell built with the extension and the App Group, when `sim sandbox-push` sends a mutable-content both-answered push for the signed-in fixture account through Apple's sandbox to the closed shell and the app is opened, then `streak.json` held the streak before the open and the web code received it through `PushedStreak.take` (ticket 1).
- Given the partner answers second against the local stack, when the sender records the push, then its payload equals today's payload plus `aps['mutable-content']: 1` and `streak` whose `answer` deep-equals `get_couple_streak` for the recipient; given the streak read fails, then the payload is exactly today's (ticket 2).
- Given the shell closed, and separately in the background, signed in with today not done, when the sandbox push arrives and the app is opened by the banner and by the icon, then the readout says `dock flame orange` while the streak read is held; and in Playwright every frame from the open of a closed app is orange, and an app brought back turns orange while the read is held and stays so (ticket 3).
- Given the above, when the held read is released, then the dock shows the server's answer (ticket 5).
- Given a push for the other fixture couple, or the phone signed out, when it arrives and the app opens or signs in, then no `streak.json` exists and the dock and the saved copy are unchanged (ticket 4).
- Given a streak waiting in the shared store, when the person logs out and the other couple signs in, then right after the log-out the folder is empty, and after the sign-in `account` names only the new account with no `streak.json` (ticket 6).
- Given a shell without the plugin, or the website, when it starts, then no plugin call is made, nothing is logged and the server's streak shows (ticket 7).
- Given this change's commit, when AGENTS.md is read, then the Daily streak and sign-out lines say what the Execution task lists (ticket 8).
- Given the revert checks, when each named change is reverted, then the checks of ticket criteria 2, 3 and 6 fail (ticket 9).
- Given `sim sandbox-push` run with the three `APNS_*` variables removed, then it exits naming them and nothing is sent; given Apple answers 400, then it fails printing the status and reason; the key appears in no output or file (ticket 10).
- Given a pushed streak in the wrong shape for the signed-in account, when the app reads it, then the saved copy is unchanged, the shared store no longer holds it, and the server's streak shows when it answers (ticket 11).
- Given `zsh scripts/push-presentation/test.zsh`, when it runs, then it still passes.

## Implementation Notes

Built 2026-12-02 on the plain iPhone simulator (iPhone 18 Pro Max, iOS 27.2), which this build booted and shut down. No key, key id, push token or provider token is in this file.

**Task 1, restored.** `git apply tracked.patch` and `untracked.tgz` (without its plan file) restored the shell half; each file was re-read against the matrix and `zsh scripts/pushed-streak/test.zsh` printed `62 checks passed`.

**Tracer bullet (criterion 1): passed.** Commands and output (the token never shown):

```
$ xcrun simctl boot <udid>
$ scripts/sim-driver/sim build --readout     -> installed sim-tree-… (readout: 1)
$ scripts/sim-driver/sim signin              -> signed in as simdriver@test.example.com
$ ls <group container>/PushedStreak/          -> account            (Casey's user id)
$ scripts/sim-driver/sim readout | tail -1   -> dock flame blue    (the server's answer for Casey)
$ xcrun simctl terminate <udid> dev.sallvain.mylove
$ fnox exec -- scripts/sim-driver/sim sandbox-push <casey-push.json>
apns 200
$ ls <group container>/PushedStreak/          -> account  streak.json   (after 2 s)
  streak.json deep-equals the payload's `streak` object: true (today_state orange)
$ scripts/sim-driver/sim launch
$ ls <group container>/PushedStreak/          -> account            (streak.json taken)
$ scripts/sim-driver/sim readout | tail -1   -> dock flame blue    (the read was not held here; the server's answer)
```

`<group container>` is `xcrun simctl get_app_container <udid> dev.sallvain.mylove group.dev.sallvain.mylove`. The payload was the server's own streak for Casey with today marked done. That the web code received it and showed it is proven with the read held, below.

**The simulator proof** (`fnox exec -- zsh scripts/sim-driver/check-pushed-streak.zsh --device <udid> --shots <scratch>`), every case passed, exit 0, 13 minutes:

```
ok   setup: the proxy forwards 127.0.0.1:<port> to http://127.0.0.1:54321
ok   setup: the shell is built against the proxy and installed
ok   setup: Casey is signed in, one push token is registered and the shell knows the account
ok   setup: the server's fire for Casey is blue; the push says today is done
ok   closed-icon: Apple answered 200 and streak.json holds the pushed streak, the shell closed
ok   closed-icon: dock flame orange while the proxy holds the streak read (pushed-closed-icon.png)
ok   closed-icon: streak.json was taken
ok   closed-icon: the read was let through and the dock fire is the server's (blue)
ok   closed-banner: the banner came, streak.json held the pushed streak, and the tap opened the closed shell
ok   closed-banner: dock flame orange while the proxy holds the streak read (pushed-closed-banner.png)
ok   closed-banner: streak.json was taken
ok   closed-banner: the read was let through and the dock fire is the server's (blue)
ok   background-icon: the banner came and streak.json holds the pushed streak, the shell behind Settings
ok   background-icon: dock flame orange while the proxy holds the streak read (pushed-background-icon.png)
ok   background-icon: streak.json was taken
ok   background-icon: the read was let through and the dock fire is the server's (blue)
ok   background-banner: the banner came, streak.json held the pushed streak, and the tap brought the shell back
ok   background-banner: dock flame orange while the proxy holds the streak read (pushed-background-banner.png)
ok   background-banner: streak.json was taken
ok   background-banner: the read was let through and the dock fire is the server's (blue)
ok   other-account: the banner came, no streak.json was written, and the dock fire is still blue
ok   logout: streak.json is waiting, the shell in front
ok   logout: the first look: neither account nor streak.json is left after the log-out
ok   logout: a push for Casey to the signed-out shell: no banner came; nothing was written
ok   logout: the second look: account names Harper only, no streak.json, the dock fire is the server's (plain)
check-pushed-streak: every case passed
```

**Pictures, each opened with Read.**
- `pushed-first-frame.png` (Playwright, 390x844, `test-results/daily-streak-pushed-…/`): Home, the dock's Daily fire filled orange between Home and Love Notes; nothing else on the screen differs from Home.
- `pushed-closed-icon.png` (simulator): Home, the dock's Daily fire orange, the readout box's last line `dock flame orange`.
- `pushed-closed-banner.png`: the tap opened Daily ("◀ Settings" in the status bar); the streak chip is orange, today's flame in the week row is the done one, the dock's Daily button is lit with an orange fire, readout `dock flame orange`.
- `pushed-background-icon.png`: the same Daily screen (the shell came back to where the banner tap had left it), orange, readout `dock flame orange`. It is byte-identical to `pushed-closed-banner.png`: the same page a minute later, nothing on it changed.
- `pushed-background-banner.png`: the same Daily screen a minute later (7:16), orange, readout `dock flame orange`.
- In the three Daily pictures the question card still says the partner has not picked: the hand-made push says today is done while the server says it is not, which is the premise of the check, not something a real push would show.

**Revert checks** (each restored afterwards and re-run green).
- Sender (the `streakPair` line in `handler.ts` removed): `deno test` 126 passed, 11 failed (the exact both-answered payload, the "same whatever the streak" test, "every kind … only both answered reads and carries a streak", and 8 of `handler.pushedStreak.test.ts`); the api project 3 failed, each at `expect(rows[0].payload).toEqual(<expected>)` with 77 expected lines missing (`push-daily-picks.spec.ts:121`, `push-daily-sender.spec.ts:277`, `push-daily-reminders.spec.ts:164`).
- Merge call (`const pushed = false` in `dailyStreakSlice.ts`): 6 tests of `savedDailyDayAndStreak.test.ts` failed (pushed over empty, over grey, both other-account tests at `take` not called, replaced by the server's answer, taken once); `streak-pushed.spec.ts` tests 1 to 4 failed at `expect((await fakeShellCalls(page))[0]).toEqual({ method: 'take', … })` (received `undefined`), test 5 passed.
- `clearPushedStreak` line in `authSlice.ts` removed: `signOutClearsPushedStreak.test.ts` 6 of 7 failed (every transition, and the rejection log); `streak-pushed.spec.ts` test 4 failed at `expect(since.map(…)).toContain('clear')` (received `[]`); `check-pushed-streak.zsh --only logout` failed with `FAILED at logout: the first look: after the log-out PushedStreak still holds account streak.json`. Restored: the same command passed (`every case passed (only logout)`).

**Verification results.** `npm run typecheck` exit 0; `npm run lint` exit 0; `npm run test:unit` 6,299 tests, 0 failures; `deno test --no-lock supabase/functions/send-push/` 137 passed; `zsh scripts/pushed-streak/test.zsh` 62 checks; `zsh scripts/push-presentation/test.zsh` all 41 checks; `fnox exec -- zsh scripts/sim-driver/test-sandbox-push.zsh` 12 ok, exit 0; with `supabase functions serve` running, all nine `tests/api/push-*.spec.ts` 26 passed; the six listed e2e files 34 passed; `check-pushed-streak.zsh` as above. The secret search (run inside a script that compares and never prints) found the key, the key id and the simulator's push token in none of the 80 changed files, saved outputs and driver logs.

**What differs from the plan's letter.**
- `tests/api/push-daily-reminders.spec.ts` also pinned the exact both-answered payload (line 160), so it was updated the same way as the two listed api specs.
- The handler tests' fake database, fixtures and `postDaily` moved to `supabase/functions/send-push/handlerTestKit.ts` (importing them from `handler.test.ts` would have run its tests twice).
- The pushed streak's schema accepts only an `ok` answer, so `status: 'unlinked'` is a wrong shape and is logged, as the matrix says (the first attempt returned `false` for it silently).
- `check-pushed-streak.zsh` deletes the fixture accounts' `push_devices` rows before it signs in: `sim build` reinstalls the shell, and the earlier install's token row stays beside the new one, so `sim push-token` would exit 2 ("more than one").
- Cases (f) and (g) are one `--only logout`, because (g) needs the token kept in (f) and the signed-out shell (f) leaves.
- `sim banner --sandbox` is not refused with `--front`; it is refused with `--host` (the topic is the shell's).
- `test-sandbox-push.zsh` reads the work dir of its own run (empty for a `--token` send) and also this checkout's driver logs, the latter for the key and key id only.
- The team id cannot be kept out of the commit: it is the `DEVELOPMENT_TEAM` the committed Xcode project already signs with (2 lines at the baseline), and the new `NotificationService` target needs the same 2 lines. It is nowhere else in this change.
- The fake shell answers the live-update check with `{}`, which the app reports as one `console.warn` (no console error, no failed request).

**Seen, not changed.**
- `sim signin` took about 4 minutes through the proxy against 25 s without it: XCUITest waited its full 60 s for the app to go idle three times. The sign-in finished and every later step was fast; the cause was not looked for.
- A push to the signed-out shell brought no banner (the app unregisters from Apple at log-out); Apple still answered 200.

**2026-12-02 (orchestrator, verifying after the builder).**
- Re-ran every command in `## Verification`: `npm run typecheck` exit 0; `npm run lint` exit 0; `npm run test:unit` 327 files, 6,299 tests passed; `deno test --no-lock supabase/functions/send-push/` 137 passed; `zsh scripts/pushed-streak/test.zsh` 62 checks; `zsh scripts/push-presentation/test.zsh` 41 checks; `fnox exec -- zsh scripts/sim-driver/test-sandbox-push.zsh` 12 ok; with `supabase functions serve` running, the three api specs 4 passed; the six e2e files 34 passed.
- Two more break checks, because the builder's merge revert failed e2e tests 1 to 4 at the "account registered" premise before the orange checks ran. With `pushed ||` taken out of `showSavedStreakStep`, test 2 (in the background) fails at `toHaveAttribute('data-flame', 'orange')` (received none) and test 1 passes; with the `saveStreakAnswer` call in `pushedStreak.ts` skipped, tests 1 and 2 both fail at that assertion. Both restored; the spec passed 5 of 5 again.
- **The simulator check failed on the first re-run, at `closed-banner`: `apns 200`, then `no banner`.** Cause, from the simulator's log: when the shell's process ends, SpringBoard moves the app's push topic `from Enabled to Opportunistic`, and about 18 s later the simulator's push service tells Apple; from then on Apple accepts a push (200) and holds it until the shell next runs. The old step closed the shell first and pushed about 20 s later. Checked directly: a push sent to the shell closed for 3 minutes got `apns 200` and nothing arrived in 60 s; `xcrun simctl launch` then delivered it within a second (the extension ran and the notification was added). The `closed-icon` case pushes about 2 s after closing and was never affected; the builder's `closed-banner` run was fast enough to get in before the 18 s.
- Fix (test tooling only): `RunnerUITests/Notify.swift`'s `banner … cold` now closes the app right before it says `watching`, so the push leaves within a second or two of the close; `check-pushed-streak.zsh` finds the token before it closes the shell (`--token`), lets the shell run a minute undisturbed before each closed case, and names this limit when a closed case gets no push; `sim help` and the README say it. Re-run after the fix: every case passed, exit 0, in under 7 minutes. Whether a real phone holds pushes for a closed app the same way is UNVERIFIED.
- Pictures from that re-run, opened with Read: `pushed-closed-icon.png` (Home, the dock's Daily fire orange, readout `dock flame orange`), `pushed-closed-banner.png` and `pushed-background-banner.png` (Daily after the banner tap, the dock's Daily fire orange, the streak chip and Wednesday's flame done, readout `dock flame orange`); `pushed-background-icon.png` is again the same bytes as `pushed-closed-banner.png` (same page, same minute on the clock). `pushed-first-frame.png` (Playwright): Home at 390x844, the dock's Daily fire orange.
- The plan's rule "no team id in a commit" cannot hold for `project.pbxproj`: the team id is the `DEVELOPMENT_TEAM` that file already carried at the baseline. It is in no other changed file.

**2026-12-02 (orchestrator, after the review patches).** `npm run typecheck` exit 0; `npm run lint` exit 0; `npm run test:unit` 327 files, 6,300 tests passed; `deno test --no-lock supabase/functions/send-push/` 137 passed; `zsh scripts/pushed-streak/test.zsh` 62 checks; `zsh scripts/push-presentation/test.zsh` 41 checks; `fnox exec -- zsh scripts/sim-driver/test-sandbox-push.zsh` 14 ok; the three api specs 4 passed with `supabase functions serve` running (stopped afterwards); the six e2e files 34 passed; `check-pushed-streak.zsh` every case passed, with the signed-out push printing its `--` line (no banner came). Break checks of the two new assertions: with the day passed to `readSavedStreak` broken, the new unit test fails; with `PushedStreakSchema`'s `partner_id` made a number, `push-daily-picks.spec.ts` fails at the new `safeParse` line. Both restored and green. The simulator this run booted is shut down; no proxy or function server is left running.

## Plan Change Log

- 2026-12-02 (build): `tests/api/push-daily-reminders.spec.ts` added to the api specs updated for the both-answered payload: it pinned the same exact payload and failed against the changed sender.
- 2026-12-02 (build): cases (f) and (g) of `check-pushed-streak.zsh` run as one case, `logout`.

## Review Triage Log

### 2026-12-02 — Review pass
- verdicts: 40 findings — high 0, medium 1, low 20, false 14, maybe-false 5
- findings:
  - `[low]` `[defer]` (blind) An older push of the same date can turn a done day back to not done — confirmed: `savedCopyIsNewer` compares dates only, and a late second pick's push is dated today with today not done (the api spec asserts it). Needs a late delivery and a changed state, so rare; a fix needs a decision (an instant in the push, or never moving today back). Filed in `deferred`.
  - `[low]` `[defer]` (blind) At start-up the pushed streak can overwrite a fresher server answer — the code allows it (`showSavedStreak`'s session check has no read counter), but the window is two storage reads against a network round trip that starts after them; not reproduced. Rare but real: filed in `deferred`.
  - `[maybe-false]` `[defer]` (blind) The streak read can cost the push: no time limit, no size check at send time, a read when no device is pushed — the time limit: true that nothing bounds the read, as nothing bounds the three older reads beside it; whether `couple_streak` can stall alone was not shown; filed in `deferred` as medium (unverified). The size: today's largest streak is tested under 4,096 bytes, so no push is lost now. The extra read with no device: one cheap call, no harm.
  - `[maybe-false]` `[defer]` (blind) A broken streak read on the hosted project would be invisible — by design it only logs; whether the hosted read works cannot be told before the deploy. Filed in `deferred` as medium (unverified), with the check to run after it.
  - `[low]` `[patch]` (blind) The simulator's signed-out step printed `ok` though the push never arrived — confirmed. Fixed: when no banner comes, `check-pushed-streak.zsh` prints a `--` line saying the run shows nothing about a signed-out shell and that `scripts/pushed-streak/test.zsh` proves that rule; `ok` only when the banner came and nothing was written. README updated.
  - `[low]` `[patch]` (blind) The key-leak scan can pass without looking for the key — partly confirmed: a key held on one line would give no line to look for, and the self-check planted only the key id. Fixed: `test-sandbox-push.zsh` fails when the key gives no line to look for, and checks, in memory, that the scan catches the key id and a line of the key (it no longer writes the planted value to a file). The work dir of a `--token` send is empty by nature; its line says "0 file(s) read", and the same check does scan that run's output.
  - `[low]` `[defer]` (blind) AGENTS.md's new sentence forbids printing or passing a push token, which the driver does — confirmed. A review may not edit AGENTS.md: filed in `deferred` with the wording that holds.
  - `[maybe-false]` `[defer]` (blind) Three open items are not in the ledger — one of them is a defect if true: a real phone holding pushes for a closed app as the simulator does. Filed in `deferred` as medium (unverified). The 4-minute sign-in through the proxy did not happen again (two later runs took under 7 minutes in all), and the reinstall is the coordinator's by the ticket's own decision: neither is filed.
  - `[low]` `[patch]` (blind) The plan's Verification command lists two of the three changed api specs — confirmed. Fixed by a dated line under `## Corrections`.
  - `[false]` `[reject]` (blind) Two simulator cases gave the same picture byte for byte, so one may be stale — checked: in the orchestrator's run the two files were saved 25 s apart (19:51:20 and 19:51:45), both show 7:51 on the clock and the same Daily page, and the readout's time stamps do not change while the shell stays alive. Two fresh captures of an unchanged screen.
  - `[low]` `[patch]` (blind) `dockShown` is copied between two sibling specs — confirmed (`streak-new-day.spec.ts` and `streak-pushed.spec.ts`). Fixed: one export in `tests/support/helpers/navigation.ts`, imported by both.
  - `[low]` `[defer]` (blind) `take` reads and then deletes, so a push saved in between is lost — confirmed in the code, microseconds wide, corrected by the server read that follows; a native change. Rare but real: filed in `deferred`.
  - `[low]` `[patch]` (blind) The Swift test's fixture push uses thread id `daily`, which the sender never sends — confirmed. Fixed: `partner-activity`; 62 checks still pass.
  - `[low]` `[patch]` (blind) The wrong-shape log does not say what was wrong — confirmed. Fixed: `mergePushedStreak` logs the fixed message and the names of the fields that failed (never a value); the four unit tests assert both.
  - `[low]` `[patch]` (blind) The check script reads the stack's secret before any CLI version check, so a wrong CLI reads as a stopped stack — confirmed. Fixed: the message now also names the CLI pin as a cause.
  - `[low]` `[defer]` (edge) A pushed streak of the saved copy's date but read earlier replaces it — the same defect as the first row; shares its `deferred` entry.
  - `[low]` `[defer]` (edge) A push from a former partner overwrites the current pair's copy — confirmed in the code: the copy is saved under the push's partner and hidden by `readSavedStreak`. Needs a changed partner and a held push. Rare but real: filed in `deferred`.
  - `[false]` `[reject]` (edge) A native `take` that never answers would hold start-up forever — `PushedStreakPlugin.take` resolves or rejects on each of its four paths, and Capacitor rejects a call to a plugin or method that is missing; no path was shown that leaves the call open.
  - `[maybe-false]` `[defer]` (edge) A `couple_streak` read that stalls holds the push — the same as the third row; shares its `deferred` entry.
  - `[low]` `[defer]` (edge) `take`'s read-then-delete race — the same as the blind reviewer's; shares its `deferred` entry.
  - `[low]` `[patch]` (edge) The check's payloads and expected fire go stale if the date turns during the run — confirmed. Fixed: `read_server` reads both couples' streaks and rebuilds the payloads at setup and as each case starts.
  - `[medium]` `[patch]` (gap) No test takes a pushed streak on a later device date, so the new-day rule on the pushed path is unproven — fixed: `savedDailyDayAndStreak.test.ts` "shows a streak pushed the day before as not yet done, and saves it as pushed" (grey, a week ending on the device's date, yesterday done, plain dock flame, the copy as pushed). It fails with the day passed to `readSavedStreak` broken.
  - `[low]` `[defer]` (gap, other) The same-date assumption in `savedCopyIsNewer` — the same as the first row; shares its `deferred` entry.
  - `[low]` `[patch]` (gap, other) The no-plugin e2e test's `fakeShellCalls … toEqual([])` cannot fail — confirmed: without a plugin header Capacitor throws before the fake is reached. Fixed: the assertion is removed and the console-error assertion, which does catch a call, says so. (An assertion of this build's own new test; nothing an earlier test checked is lost.)
  - `[low]` `[patch]` (gap, other) The native half is checked only by scripts CI does not run, and the signed-out rule only by the Mac test — the first is as AGENTS.md says for `push-presentation/test.zsh` too; the second is the signed-out row above and shares its fix.
  - `[false]` `[reject]` (intent) "Orange on the first frame" is proven frame by frame only in Playwright, by one readout on the simulator — that split is the ticket's own criterion 9.
  - `[false]` `[reject]` (intent) The store is one slot for the registered account, and a push before the app's first `take` is dropped — the owner's decided approach ("keyed by the signed-in account"); a signed-in shell registers at its first streak read.
  - `[false]` `[reject]` (intent) The streak sits inside an envelope and `unlinked` counts as a wrong shape — the envelope carries the account criterion 4 needs, and the sender never sends `unlinked`.
  - `[false]` `[reject]` (intent) A pushed streak older than the saved copy is dropped, which the intent does not name — it protects criterion 5 (the server's answer wins); recorded in Design Notes.
  - `[false]` `[reject]` (intent) What is saved is the schema-parsed object, which drops unknown fields — the server's own read saves its parsed answer the same way (`fetchCoupleStreak` returns `parsed.data`), so both sources are stored alike.
  - `[false]` `[reject]` (intent) `take` runs at every streak read, not only at start-up and on return — both named moments pass that one step; the others take nothing unless a push is waiting.
  - `[false]` `[reject]` (intent) The screenshot is taken 60 frames after the first — the test asserts every frame from the first with the dock is orange, and the picture is of that unchanged state while the read is still held, as story 16.4's pictures were.
  - `[false]` `[reject]` (intent) The simulator check was re-run under a revert only for the log-out, and no Swift revert was run — the ticket asks that the checks of criteria 2, 3 and 6 fail with the change reverted, and each did.
  - `[false]` `[reject]` (intent) The team id is in the commit — it is the `DEVELOPMENT_TEAM` the Xcode project already carried at the baseline; noted in Implementation Notes.
  - `[low]` `[patch]` (intent) No test hands the sender's own payload to the phone's code: the envelope is typed by hand in three places — a real gap in what is checked. Fixed: `PushedStreakSchema` moved to `src/api/validation/dailyQuestionSchemas.ts`, and `tests/api/push-daily-picks.spec.ts` parses both recorded payloads' `streak` (built by the real function from the real database) with it. It fails with the schema broken.
  - `[false]` `[reject]` (intent) Banner against icon is tested only on the simulator, and the frame test opens Home with a synthetic `visibilitychange` — the three proofs divide the work this way on purpose (Design Notes).
  - `[low]` `[patch]` (intent) The signed-out rule is not proven inside the extension process — the signed-out row above; shares its fix.
  - `[false]` `[reject]` (intent) A wrong shape with no `user_id` is never written, so "deleted" is empty there and an earlier waiting streak stays — a push that names no account is not for the signed-in one, and the earlier streak is still the newest one for it.
  - `[false]` `[reject]` (intent) Changes beyond the criteria's letter (the runner closes the app later, `build_web`, versions at the project level, more AGENTS.md lines, a third api spec) — each is needed by a criterion and disclosed; none names a defect.
  - `[maybe-false]` `[defer]` (intent) The "seen, not changed" items are only in the plan — the blind reviewer's ledger row; shares its `deferred` entry.
- also checked (project rules): the diff adds no `eslint-disable`. Rewritten or removed test assertions: the handler, payload and api-spec ones listed in Design Notes (each keeps what it checked, with the streak added), and the one vacuous assertion removed above. The deferred-work ledger has no open entry for any deferred item (searched for the pushed streak, the sandbox push, `couple_streak` and the sender; DW-518 is about the read's cost and is cited). No review patch changes product timing; the check script's new waits are test tooling.

## Design Notes

**The signed-in account.** Native code knows no account today, so `take({ userId })` is also how the app registers it: every saved-streak read calls it, and a different or missing `account` first deletes any waiting streak. Sign-out's `clear()` removes it, so the extension then drops every push. A streak left by a race between a push and a sign-out is deleted by the next account's first `take`, and the web code checks `user_id` again before writing.

**Taken once; never older than the copy.** `take` deletes what it returns, and every server read takes first, so a waiting streak is normally newer than the copy. Apple can deliver a push late (a phone that was off), after the app has already saved a later date's answer; such a streak is dropped by comparing two server-given dates (the last `week` day of each), which is a check, not arithmetic. On the same date the push and the server say the same thing: the day is done.

**In the background.** The suspended page shows its last frame when it returns, and only then can its code run; `visibilitychange` → `loadCoupleStreak` → `take` turns the dock orange a few frames later, before the server's read answers (the owner accepted that instant, 2026-12-02). The closed case is orange from the first frame (the start-up screen waits for the saved-data step). When a streak read is already in flight on return, the merge runs in its trailing pass.

**Holding the server's read on the simulator.** The local stack answers in a fraction of a second, so the check builds the shell against `hold-proxy.mjs`, which holds `rpc/get_couple_streak` while a flag file exists and logs `hold N` / `release N`. "Orange before the server answers" is: the readout says orange while the log's last line for that read is `hold N`. The hand-made push says done while the server says not done, so orange can only come from the push.

**Rewritten assertions (reasons).** Story 11.2 pinned "the both-answered push reads the same whatever the streak" on the whole payload and on "no `getCoupleStreak` call". This story adds the streak as data, so: the exact-payload checks now include `streak` and `mutable-content`; the "same for every streak" check moves to the payload without `streak` (alert, thread, sound, badge, kind: everything the person sees); `legacyReads == []` becomes "one streak read for both-answered, none for any other kind, never `getUserLocalDate`". The forbidden-wording checks stay, scoped to `aps`, because `streak` legitimately holds counts. Three more assertions were rewritten for the same reason: `handler.test.ts`'s "every kind records its own kind beside aps" pinned every payload's keys as exactly `aps` and `kind`, which still holds for every kind but both-answered, whose keys are now `aps`, `kind`, `streak` (the test also gained "no other kind reads a streak or carries `mutable-content`"); the nudge and 8 PM reminder tests' `legacyReads == []` is now that plus `streakReads == []`, since the streak read moved from the legacy fake onto `PushDb`; and `tests/api/push-daily-reminders.spec.ts` pinned the exact both-answered payload, now the same payload plus `streak` and `mutable-content`. In the api specs the `choice` half of the forbidden-wording check is also kept on the whole payload, as before.

**Why three proofs.** Playwright cannot run the extension and the simulator cannot be read frame by frame, so: the Mac Swift test covers the account rules, Playwright with a faked plugin covers every frame of the web half, and the simulator covers the real chain (Apple → extension → shared store → plugin → dock).

**The no-key check lives in `sim`.** On this Mac mise's shims put fnox's values into every `node` they start, so a check inside the Node sender could never see the variables missing; `sim` is plain zsh and sees exactly the environment it was given.

**Device builds.** The next install on a real phone needs the App Group and the extension's App ID on the developer team; Xcode's Automatic signing registers both on the first device build. That reinstall is the coordinator's, outside this story.

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: all pass
- `deno test --no-lock supabase/functions/send-push/` -- expected: all pass
- `zsh scripts/pushed-streak/test.zsh` and `zsh scripts/push-presentation/test.zsh` -- expected: exit 0
- `fnox exec -- zsh scripts/sim-driver/test-sandbox-push.zsh` -- expected: exit 0
- `supabase functions serve` (from this worktree, in the background, stopped afterwards), then `npx playwright test --project=api tests/api/push-daily-picks.spec.ts tests/api/push-daily-sender.spec.ts` -- expected: all pass
- `npx playwright test tests/e2e/daily/streak-pushed.spec.ts tests/e2e/daily/streak-new-day.spec.ts tests/e2e/daily/daily-dock-flame.spec.ts tests/e2e/navigation/views-first-frame.spec.ts tests/e2e/auth/sign-in-first-frame.spec.ts tests/e2e/auth/login.spec.ts` -- expected: all pass
- `fnox exec -- zsh scripts/sim-driver/check-pushed-streak.zsh --device <the plain iPhone's UDID> --shots <a scratch folder>` -- expected: every case passes, exit 0

**Manual checks (if no CLI):**
- Open `pushed-first-frame.png` (Playwright) and the four `pushed-<case>.png` (simulator) with Read: the dock's Daily fire is orange in each.
- Read `NotificationService.swift`, `PushedStreakStore.swift` and `PushedStreak.swift` for a push arriving while signed out and as another account: no path writes `streak.json` or returns it.
- Search the diff, this plan and every saved output for the three `APNS_*` values and the simulator's push token: none appears.

## Corrections

- 2026-12-02: the api command under `## Verification` lists `tests/api/push-daily-picks.spec.ts` and `tests/api/push-daily-sender.spec.ts`; this change also rewrote `tests/api/push-daily-reminders.spec.ts`, and all three were run (`npx playwright test --project=api tests/api/push-daily-picks.spec.ts tests/api/push-daily-sender.spec.ts tests/api/push-daily-reminders.spec.ts`, 4 tests). The Always rule and the manual check that keep the team id out of a commit cannot hold for `ios/App/App.xcodeproj/project.pbxproj`, which carried it at the baseline. The Code Map says the runner's banner step "needs no change, only a different push": it did need one (it now closes the app right before the push, see the 2026-12-02 orchestrator note).

## Auto Run Result

Status: built

- **Change:** in the iPhone app, the "You both answered" push now carries the couple's streak as the server works it out for the person receiving it, and the phone keeps it, so the app opens with the orange dock fire without waiting for the server.
  - The server (`send-push`) reads the streak for the recipient and adds it to that one push, marked mutable-content. Wording, sound, badge and grouping are unchanged. If the streak cannot be read, the push goes out exactly as before.
  - A new notification service extension in the iPhone shell saves the pushed streak into a folder shared with the app (an App Group), only when it is for the account the app registered as signed in.
  - At every saved-streak read (start-up and coming back to the front) the web code takes that streak through a small plugin and saves it as the server answer it is. A streak for another account, in the wrong shape, or dated before the saved one is dropped. The server's own answer replaces it when it arrives.
  - Log-out empties the shared folder. The website and an iPhone app installed before this change are untouched: no plugin call, no error.
  - The simulator driver can now send a real push through Apple's sandbox push service, which is the only kind that starts the extension on a simulator.
- **Files:**
  - `supabase/functions/send-push/payload.ts`, `handler.ts`, `index.ts` -- the streak in the both-answered payload, and the read that never costs the push.
  - `ios/App/NotificationService/` (extension, `Info.plist`, entitlements), `ios/App/Shared/PushedStreakStore.swift`, `ios/App/App/PushedStreak.swift`, `ios/App/App/App.entitlements`, `ios/App/App/NativeAuth.swift`, `ios/App/App.xcodeproj/project.pbxproj` -- the extension target, the shared store with its account rules, the plugin, the App Group; version numbers moved to the project level so the extension's always match the app's.
  - `src/services/pushedStreak.ts`, `src/stores/slices/dailyStreakSlice.ts`, `src/stores/slices/authSlice.ts`, `src/api/validation/dailyQuestionSchemas.ts` -- taking and saving the pushed streak, showing it, clearing at sign-out, and the pushed streak's schema.
  - `scripts/sim-driver/sim`, `apns-send.mjs`, `hold-proxy.mjs`, `readout.html`, `RunnerUITests/Notify.swift`, `check-pushed-streak.zsh`, `test-sandbox-push.zsh`, `README.md` -- `sim sandbox-push`, `sim push-token`, `sim banner --sandbox`, a build that honours `SIM_SUPABASE_URL`, the go-between that holds the server's streak read, the `dock flame` readout line, the simulator proof and the sender's failure tests.
  - `scripts/pushed-streak/test.zsh`, `main.swift` -- the Mac test of the shared store's account rules (62 checks).
  - Tests: `supabase/functions/send-push/handler.pushedStreak.test.ts` (new), `handlerTestKit.ts` (the fake database, moved out of `handler.test.ts`), `handler.test.ts`, `payload.test.ts`; `tests/unit/services/pushedStreak.test.ts`, `tests/unit/stores/signOutClearsPushedStreak.test.ts` (new), `tests/unit/stores/savedDailyDayAndStreak.test.ts`; `tests/e2e/daily/streak-pushed.spec.ts`, `tests/support/helpers/fake-shell.ts` (new); `tests/api/push-daily-picks.spec.ts`, `push-daily-sender.spec.ts`, `push-daily-reminders.spec.ts`, `tests/support/helpers/push-requests.ts`; `tests/support/helpers/navigation.ts` and `tests/e2e/daily/streak-new-day.spec.ts` (one shared `dockShown`).
  - `AGENTS.md` -- the Daily streak line, the sign-out line, the iOS shell line, and two Running and verifying lines.
- **Review:** thorough, four reviewers, 40 findings: high 0, medium 1, low 20, false 14, could not tell 5.
  - Patched, 11 entries (medium 1, low 10): a unit test that a streak pushed the day before shows as not yet done (medium); the simulator's signed-out line no longer says `ok` when the push never arrived; the key-leak scan fails when it has no key line to look for and its self-check stays in memory; the plan's api command corrected; one shared `dockShown`; the Swift fixture's thread id; the wrong-shape log names the failed fields; a clearer message for a wrong supabase CLI; the check re-reads the server's streak as each case starts; a vacuous assertion removed; the api spec parses the sender's real payload with the phone's own schema.
  - Deferred, 8 entries (in `deferred`): a late push of the same date can replace a newer saved streak (low); a start-up race that could lay a pushed streak over the server's answer (low); the streak read in the sender has no time limit (medium, unverified); nothing checks the hosted sender's streak read after deploy (medium, unverified); AGENTS.md's new sentence about push tokens contradicts the driver (low; a review may not edit AGENTS.md); whether a real phone holds pushes for a closed app as the simulator does (medium, unverified); a microsecond race in the shared store's read-then-delete (low); a push from a former partner replacing the current pair's copy (low).
  - Rejected, 14, each with its reason in the Review Triage Log: the "same picture twice" (two fresh captures 25 s apart of an unchanged screen); a native call that never answers (every path of the plugin answers); and twelve of the intent auditor's observations that describe the approved approach or a disclosed choice and name no defect.
- **Follow-up review recommended:** false (patched: high 0, medium 1, low 10).
- **Verification** (the orchestrator's own runs, after the review patches):
  - `npm run typecheck` exit 0; `npm run lint` exit 0; `npm run test:unit` 6,300 tests passed.
  - `deno test --no-lock supabase/functions/send-push/` 137 passed.
  - `zsh scripts/pushed-streak/test.zsh` 62 checks; `zsh scripts/push-presentation/test.zsh` 41 checks; `fnox exec -- zsh scripts/sim-driver/test-sandbox-push.zsh` 14 ok (Apple answered `400 BadDeviceToken` to the bad token; the key is in no output).
  - The three api specs: 4 passed. The six e2e files: 34 passed.
  - `fnox exec -- zsh scripts/sim-driver/check-pushed-streak.zsh` on the plain iPhone simulator: every case passed. A real push through Apple reached the closed shell and the shell behind Settings, opened by the icon and by the banner; the readout said `dock flame orange` while the server's streak read was still held, then the server's answer once it was let through; a push for the other couple wrote nothing; a log-out left the shared folder empty, and the other account's sign-in left only its own id.
  - Reverts, each seen red and restored green: the sender change (Deno and api specs), the merge (store unit tests and e2e; the orange assertions themselves with two narrower breaks), the sign-out clear (unit, e2e test 4, and the simulator's first look after the log-out).
  - Pictures opened by the builder and the orchestrator: `pushed-first-frame.png` (Playwright, 390x844) and the four simulator pictures; the dock's Daily fire is orange in each.
  - Matrix audit: every row has a passing test (the Swift store test for the extension, `take` and `clear` rows; the unit tests for the merge rows; the Deno tests for the sender rows; `test-sandbox-push.zsh` for the driver rows). The driver's "network failure" branch was read, not run.
- **Deviations from the plan:** a third api spec was updated; the simulator's cases (f) and (g) are one `logout` case; the runner's banner step was changed after all (it closes the app right before the push); the handler tests' fake database moved to `handlerTestKit.ts`; the team id is in `project.pbxproj`, as it was at the baseline.
- **Residual risks:**
  - The eight deferred items above. The three marked unverified need the deploy or the owner's phone: the hosted sender's streak read, the read's missing time limit, and whether a real phone delivers a push to an app that has been closed for more than a few seconds.
  - Nothing here ran on a real phone. The reinstall the feature needs (the extension and the App Group must be registered with the developer team on the first device build) is the coordinator's, after merge.
  - The simulator proof depends on timing the simulator imposes: a push must leave within a second or two of the shell closing. The check now does that and names the limit when a closed case gets no push.
