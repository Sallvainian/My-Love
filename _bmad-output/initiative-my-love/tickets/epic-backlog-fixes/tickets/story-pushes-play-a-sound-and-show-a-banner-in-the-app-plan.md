---
title: 'Pushes play a sound and show a banner in the app'
type: feature
ticket: '2'
created: '2026-11-30'
status: done
baseline_revision: 'c82a9261670f2e6ebd9b4a2b952f3e5c1b9877c5'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: [oversized]
deferred:
  - summary: >-
      AGENTS.md's pointer to the push-presentation test sits inside the managed bmad:context block, so the next context refresh deletes it.
    evidence: |-
      Story 13.2 added the line under "Running and verifying" (AGENTS.md line 40), which lies between <!-- bmad:context --> (line 1) and <!-- /bmad:context --> (line 92); the block's header says edits inside it are replaced on refresh, and hand-kept rules belong under "Maintained by hand" (line 94). Moving it edits an agent-context file, which build-auto triage routes to defer.
    location: >-
      AGENTS.md:40
    severity: low
  - summary: >-
      supabase/functions/send-push/handler.test.ts is 1,792 lines, past AGENTS.md's 1,000-line limit for a test file, and needs splitting by subject.
    evidence: |-
      The file was 1,786 lines at c82a9261670f2e6ebd9b4a2b952f3e5c1b9877c5, before story 13.2; the story's assertion updates added 6 lines. AGENTS.md: "No test file passes 1,000 lines ... split the file by subject". Pre-existing, so not split in this story.
    location: >-
      supabase/functions/send-push/handler.test.ts
    severity: low
---

<intent-contract>

## Intent

**Problem:** Most pushes arrive with no sound, and while the app is in front the shell shows every push with the badge only (`presentationOptions: ['badge']`), so the couple miss love notes and partner activity.

**Approach:** The sender asks for `aps.sound: 'default'` on every kind but mood, poke and kiss. A new native plugin, `PushPresentation`, wraps the push plugin's foreground handler and decides each foreground push's options from a pure Swift rule: banner, list, sound and badge for every kind; sound and badge only for a love note while the web code has said Love Notes is on screen; badge only for mood and interaction (unchanged). The web code tells the plugin whenever `currentView` enters or leaves `notes`.

## Boundaries & Constraints

**Always:**
- Mood (`kind: mood`) and interaction (`kind: interaction`, poke and kiss) pushes keep today's behaviour: no `aps.sound` from the sender, badge only in the app.
- The wrapper still calls the push plugin's own `willPresent` (it fires `pushNotificationReceived`, which `onForegroundPush`, the Love Notes read marker and the bell rely on) and forwards `didReceive` unchanged, so a tap on any banner, one shown in the app included, routes as today.
- A love note is `kind == "love_note"`, or no `kind` and `aps.thread-id == "love-notes"` (the same test `viewForPush` uses).
- Web calls to the new plugin are gated on `Capacitor.isNativePlatform()` and then `Capacitor.isPluginAvailable('PushPresentation')`, never throw, and log only real failures: an older shell (no plugin) and the website do nothing and log nothing.
- Push-preference switches are untouched: a switched-off kind still sends nothing.

**Never:**
- No change to `capacitor.config.ts`'s `presentationOptions` value (an older shell keeps its baked-in `['badge']` either way; a new shell's wrapper decides); only its comment changes.
- No edits to the mood, poke and kiss builders beyond what the shared test needs; epic 10 (epic-remove-moods-and-interactions) deletes them.
- No change to date reminders (`dateReminders.ts`, local notifications) or the website.
- Do not import the store in `pushNotifications.ts` (`authSlice` imports it).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Love note, other screen | foreground, `kind: love_note`, Love Notes off | `[.banner, .list, .sound, .badge]` | — |
| Love note on Love Notes | foreground, `kind: love_note`, Love Notes on | `[.sound, .badge]` | — |
| Legacy love note | no `kind`, `thread-id: love-notes`, Love Notes on | `[.sound, .badge]` | — |
| Other kind on Love Notes | `photo`, `partner_request`, `partner_accept`, `event`, `anniversary`, `daily_nudge`, `daily_reminder`, `daily_both_answered`, Love Notes on or off | `[.banner, .list, .sound, .badge]` | — |
| Mood / poke / kiss | `kind: mood` or `interaction`, any screen | `[.badge]` | — |
| Unknown / junk userInfo | no `kind`, no `aps` | `[.banner, .list, .sound, .badge]` | never crashes |
| Older shell, new web code | `PushPresentation` not available | web call does nothing | no log, no throw |
| Plugin call rejects | native call fails | web call resolves | `console.error('[Push] …')` |

</intent-contract>

## Code Map

- `supabase/functions/send-push/payload.ts` -- every builder; `DAILY_SOUND = 'default'` (line 62) and `dailyPayload(…, sound)`; `partnerActivityPayload` is shared by mood/photo/interaction/accept/event/anniversary, so the mood and interaction builders must stay soundless while the others gain sound; header (lines 9-38) and `ApnsPayload.aps.sound` doc say only nudge/reminder have sound.
- `supabase/functions/send-push/payload.test.ts` -- asserts "no badge, sound or image" for love note, photo, partner request/accept, event/anniversary and "only the nudge and the 8 PM reminder carry a sound"; these narrow on purpose per the story (say so in the plan's Implementation Notes).
- `supabase/functions/send-push/handler.ts:66` -- doc line "Only the nudge and the 8 PM reminder carry `aps.sound`".
- `supabase/functions/send-push/handler.test.ts` -- exact payloads at lines 263 (love note), 870 (partner request), 896 (keys), 921 (accept), 1326-1351 (both answered: "no sound"), 1738-1776 (sound per daily kind); 638/657/809 are mood/interaction (stay soundless). Find photo/event/anniversary exact payloads by running the tests.
- `ios/App/App/AppBadge.swift` -- template for a `CAPPlugin, CAPBridgedPlugin` plugin.
- `ios/App/App/NativeAuth.swift:92-96` -- `MainViewController.capacitorDidLoad()` registers plugin instances; auto-registered plugins (the push plugin) have already run `load()` by then (`CapacitorBridge.init` → `registerPlugins`, `node_modules/@capacitor/ios/Capacitor/Capacitor/CapacitorBridge.swift:225,333`), so the new plugin's `load()` can read `bridge?.notificationRouter.pushNotificationHandler` and replace it with its wrapper.
- `node_modules/@capacitor/ios/Capacitor/Capacitor/NotificationRouter.swift` -- `pushNotificationHandler` is `weak`: the plugin must hold the wrapper (and the original handler) strongly.
- `node_modules/@capacitor/push-notifications/ios/Sources/PushNotificationsPlugin/PushNotificationsHandler.swift` -- original `willPresent` fires `pushNotificationReceived` then returns config options.
- `ios/App/App.xcodeproj/project.pbxproj` -- new Swift files must be added by hand (no synchronized groups): PBXBuildFile, PBXFileReference, group children and Sources phase, as for `AppBadge.swift` (lines 19, 36, 77, 176).
- `capacitor.config.ts:11-16` -- comment "R8: … shows no banner and plays no sound" is now true only of older shells.
- `src/services/pushNotifications.ts` -- header comment; plugin registration pattern (`registerPlugin<AppBadgePlugin>('AppBadge')`); `clearAppBadge` is the gate-and-log template.
- `src/services/__tests__/pushNotifications.test.ts` -- `@capacitor/core` mock (`isPluginAvailable`, `registerPlugin` by name at line 39) to extend.
- `src/App.tsx` -- `currentView` drives the render chain (line 1062 renders `LoveNotes` for `notes`); the push-tap effect near line 545 is where push wiring lives.
- `src/hooks/useLoveNotesReadMarker.ts` -- clears the badge after a foreground push on Love Notes; unchanged, and it keeps working because the wrapper still fires `pushNotificationReceived`.

## Tasks & Acceptance

**Execution:**
- [x] `supabase/functions/send-push/payload.ts` -- give the love note, photo, partner request, partner accept, event, anniversary and both-answered payloads `sound: DAILY_SOUND`; keep mood and interaction soundless (e.g. a `sound` flag on `partnerActivityPayload`, or a separate soundless helper); rename `DAILY_SOUND` only if every reference moves with it; update the header and `ApnsPayload` doc -- R1, the server half reaches both phones on deploy.
- [x] `supabase/functions/send-push/payload.test.ts` -- update the exact payloads; add one test listing every builder the story names with `aps.sound === 'default'` and mood, poke and kiss with no `sound` -- the story's "How checked" for R1.
- [x] `supabase/functions/send-push/handler.ts`, `handler.test.ts` -- update the doc line and the exact payloads and sound assertions (both answered now `'default'`; keep mood/interaction soundless checks) -- the handler passes builder payloads through.
- [x] `ios/App/App/PushPresentationRule.swift` -- new, imports only `Foundation` and `UserNotifications`: `enum PushPresentationRule { static func options(userInfo: [AnyHashable: Any], loveNotesOnScreen: Bool) -> UNNotificationPresentationOptions }` per the I/O matrix -- the shell's choice, compiled on macOS by the test below.
- [x] `ios/App/App/PushPresentation.swift` -- new `PushPresentationPlugin` (`jsName` `PushPresentation`, method `setLoveNotesOnScreen({ on: Bool })`); `load()` wraps the router's current push handler with a `NotificationHandlerProtocol` that calls the original `willPresent` (discarding its options) and returns `PushPresentationRule.options(...)`, and forwards `didReceive`; with no push handler present it does nothing. Keep the flag's reads and writes on one queue (main) -- R2-R4.
- [x] `ios/App/App/NativeAuth.swift` -- register `PushPresentationPlugin()` in `capacitorDidLoad()` -- after the push plugin has loaded.
- [x] `ios/App/App.xcodeproj/project.pbxproj` -- add both Swift files to the App target -- otherwise they are not built.
- [x] `scripts/push-presentation/main.swift`, `scripts/push-presentation/test.zsh` -- a top-level test program asserting every matrix row (each kind × Love Notes on/off, legacy thread-id, mood, interaction, junk) and exiting non-zero on a failure; the zsh script compiles it with `ios/App/App/PushPresentationRule.swift` using `xcrun swiftc` into a temp dir and runs it -- the story's "test of the shell's choice for each kind and screen".
- [x] `src/services/pushNotifications.ts` -- register `PushPresentation`; export `setLoveNotesOnScreen(on: boolean): Promise<void>` gated and logging like `clearAppBadge`; update the header (story 13.2) -- web half of R3.
- [x] `src/services/__tests__/pushNotifications.test.ts` (or a new sibling split by subject if it would pass 1,000 lines) -- calls the plugin with `{ on }` in the shell; does nothing and logs nothing on the web and in a shell without the plugin; logs `[Push] …` with `toHaveBeenCalledWith` and resolves when the call rejects -- Boundary for older shells.
- [x] `src/App.tsx` -- an effect on `currentView` calling `void setLoveNotesOnScreen(currentView === 'notes')` -- the screen the rule reads.
- [x] `capacitor.config.ts` -- rewrite the `PushNotifications` comment: older shells show a foreground push badge-only from this value; a shell with `PushPresentation` decides per push -- keeps the comment true.
- [x] `AGENTS.md` -- one line under Running and verifying: the shell's foreground push choice is tested with `zsh scripts/push-presentation/test.zsh` (no simulator; CI does not run it) -- agents otherwise cannot find the test.

**Acceptance Criteria:**
- Given the sender's unit tests, when they run, then a love note, an added photo, a partner request, an accepted partner request, an added event, an added anniversary, a nudge, the 8 PM reminder and "You both answered" each ask for `aps.sound: 'default'`, and mood, poke and kiss ask for none.
- Given the shell built from this tree on the simulator, signed in and on Home, when a photo push and a love-note push are sent with `sim banner FILE --front`, then each prints a banner label (not `no banner`), and `sim badge` shows the badge.
- Given the shell on the simulator on Settings (and on one of its pages), when a love-note push is sent with `sim banner FILE --front`, then a banner shows.
- Given the shell on the simulator on Love Notes, when a love-note push is sent with `sim banner FILE --front`, then it ends in `no banner` and `sim badge` reports the badge was set (or the read marker cleared it after it was set, as today); when a photo push is sent on Love Notes, then a banner shows.
- Given the app in the background, when a love-note push is sent with `sim banner FILE`, then its banner shows.
- Given `zsh scripts/push-presentation/test.zsh`, when it runs, then every kind and screen combination returns the matrix's options (banner and sound for every kind, no banner for a love note on Love Notes, badge only for mood and interaction) and it exits 0.

## Implementation Notes

- `DAILY_SOUND` was renamed `PUSH_SOUND` in `payload.ts` (every reference moved with it, `payload.test.ts` included): it is now every kind's sound, not only the daily ones.
- The sender's tests narrow on purpose: `payload.test.ts` and `handler.test.ts` assertions of "no sound" for love note, photo, partner request/accept, event, anniversary and both answered now assert `sound: 'default'`; the mood, poke and kiss checks still assert none, and one new test lists every builder the story names.
- The new web tests live in `src/services/__tests__/pushNotifications.presentation.test.ts` (the sibling files already mock `registerPlugin` by name); the App wiring is tested in `tests/unit/App.pushRegistration.test.tsx`.
- Not run by the implementer (the build ran them afterwards, below): the simulator checks (`sim banner`) of the Acceptance Criteria; the Swift plugin was only type-checked against the Capacitor framework for the simulator (`swiftc -typecheck`), and the rule is run by `zsh scripts/push-presentation/test.zsh`.

- Simulator run 2026-11-30 (iPhone 17, iOS 27.2; `sim build` from the working tree, `sim signin` as Casey), love-note and photo payloads with `aps.sound: 'default'`, a mood payload with none: with the app in front, Home showed a banner for the love note and the photo and none for the mood; Settings showed the love note's banner; Love Notes showed no banner for the love note (twice) and a banner for the photo; back on Home the love note's banner returned; with Settings in front (app in the background) the love note and the mood each showed a banner; a banner tapped from the background opened Photos. The same front push on a shell built from the baseline (`sim build --from c82a9261…`) showed no banner. The build also compiled the plugin inside the real Xcode project.
- `sim badge` read `none` after foreground and background pushes carrying a badge on both this build and the baseline build, so the simulator run cannot show the badge on this device; `.badge` is kept in every choice and checked by `zsh scripts/push-presentation/test.zsh`. Whether a Settings subpage was open during its photo push is not established from the dump; the top Settings page passed.

## Plan Change Log

## Review Triage Log

### 2026-11-30 — Review pass
- verdicts: 5 findings — high 0, medium 1, low 3, false 1, maybe-false 0
- findings:
  - `[low]` `[defer]` AGENTS.md's new test pointer is inside the managed bmad:context block and a refresh deletes it — verified (block spans lines 1-92, the line is 40); the fix edits an agent-context file, so deferred to the ledger.
  - `[medium]` `[patch]` App.pushRegistration's "does not repeat the call while the view stays the same" cannot fail: with the effect removed the count stays 0, and setView('home') on Home changes nothing App's useShallow selector reads, so App never re-renders — patched: the test is deleted; the remaining test in that describe (off on start, on for Love Notes, off again) fails with the effect removed (shown by the implementer).
  - `[low]` `[defer]` handler.test.ts is over 1,000 lines and the diff grows it — verified: 1,786 lines at baseline, 1,792 now; pre-existing, deferred to the ledger.
  - `[false]` `[reject]` ACs 2-4 not fully shown (badge never read, Settings subpage with a love note not checked) — the badge: every branch of the rule returns `.badge` (41 rule checks), the same option the baseline's `['badge']` config gave, and `sim badge` reads `none` on the baseline build too, so the reading is the iPhone 17 simulator's, not the change's; the subpage: a Settings subpage keeps `currentView` `settings` (AGENTS.md, Settings subpage rule), so the flag is false there exactly as on the top Settings page, where the love note's banner was seen.
  - `[low]` `[patch]` PushPresentationRule's comment claims viewForPush's love-note test, but an unknown kind on the love-notes thread differs — patched: the comment now states the coded rule and the difference; the sender never sends an unknown kind, so no code change.

## Design Notes

The wrapper replaces the router's handler rather than changing `presentationOptions`, because the choice depends on the payload and the screen, which the static config cannot express. Keeping the config at `['badge']` means a shell built before this story (its config baked in at `cap sync`) and any new-shell path where the wrapper is absent behave exactly as today.

```swift
func willPresent(notification: UNNotification) -> UNNotificationPresentationOptions {
    _ = original.willPresent(notification: notification) // fires pushNotificationReceived
    return PushPresentationRule.options(userInfo: notification.request.content.userInfo,
                                        loveNotesOnScreen: plugin.loveNotesOnScreen)
}
```

iOS plays a sound for `.sound` only when the payload names one, so the server's `aps.sound` and the shell's `.sound` are both required for the in-app sound; the mood and interaction rule leaves `.sound` out so they stay as they are even if a payload ever gained one.

## Verification

**Commands:**
- `deno test --no-lock supabase/functions/send-push/` -- expected: all pass.
- `zsh scripts/push-presentation/test.zsh` -- expected: exit 0, every row passes.
- `npm run typecheck && npm run lint && npm run test:unit` -- expected: all pass.
- `scripts/sim-driver/sim build`, `sim provision`, `sim signin`, then `sim banner FILE --front` on Home, Settings and Love Notes (navigate with `sim tap` from `sim dump`), `sim banner FILE` with the app in the background, and `sim badge` -- expected: as the Acceptance Criteria say. Payload files: `{"aps":{"alert":{"title":"Jessie","body":"Hi"},"thread-id":"love-notes","sound":"default","badge":1},"kind":"love_note"}` and the same with `"kind":"photo"`, `"thread-id":"partner-activity"`.

## Auto Run Result

Status: built

**Summary:** Every push the app still sends, except mood, poke and kiss, now asks for the default sound (`aps.sound: 'default'`, `PUSH_SOUND`). A new native plugin, `PushPresentation`, wraps the push plugin's foreground handler: it still fires `pushNotificationReceived`, then answers from `PushPresentationRule` — banner, list, sound and badge for every kind; sound and badge with no banner for a love note while Love Notes is on screen; badge only for mood and interaction. The web code tells it when `currentView` enters or leaves `notes`; the website and an older shell (no plugin) do nothing.

**Files changed:**
- `supabase/functions/send-push/payload.ts` — sound on every builder but mood, poke and kiss; `DAILY_SOUND` renamed `PUSH_SOUND`; docs.
- `supabase/functions/send-push/payload.test.ts`, `handler.test.ts`, `handler.ts` — payloads and sound assertions updated; one test lists every kind with and without sound.
- `ios/App/App/PushPresentationRule.swift` (new) — the pure foreground choice.
- `ios/App/App/PushPresentation.swift` (new) — the plugin and handler wrapper; `NativeAuth.swift` registers it; `project.pbxproj` adds both files.
- `scripts/push-presentation/main.swift`, `test.zsh` (new) — 41 checks of the rule on the Mac.
- `src/services/pushNotifications.ts` — `setLoveNotesOnScreen`, gated and logging only failures; `src/App.tsx` calls it on every `currentView` change.
- `src/services/__tests__/pushNotifications.presentation.test.ts` (new), `tests/unit/App.pushRegistration.test.tsx` — web tests.
- `capacitor.config.ts` — comment only; `AGENTS.md` — pointer to the Swift test.

**Review:** one quick pass, 5 findings: 2 patched (a medium: a test that could not fail, deleted; a low: a wrong doc comment, corrected), 2 deferred (AGENTS.md line inside the managed block; handler.test.ts over 1,000 lines, pre-existing), 1 rejected as false (unread badge and Settings subpage; refutation in the triage log).

**Follow-up review recommendation:** false — patched 0 high, 1 medium, 1 low.

**Verification:** `deno test --no-lock supabase/functions/send-push/` 124 passed; `zsh scripts/push-presentation/test.zsh` 41 of 41; `npm run typecheck` and `npm run lint` clean; `npm run test:unit` 5,948 tests, 0 failures (after the patch). Simulator (iPhone 17, shell built from this tree): banners for a love note and a photo on Home, a love note on Settings, a photo on Love Notes, a love note back on Home and a love note and mood in the background; no banner for a love note on Love Notes (twice) or for a mood in front; a banner tapped from the background opened Photos. The baseline shell showed no banner for the same front push.

**Residual risks:** the badge set by a foreground push could not be read on this simulator (`sim badge` reads `none` on the baseline build too); the rule keeps `.badge` in every choice. Hearing the sound and the reinstall on both phones are the owner's steps after close, as the story says.
