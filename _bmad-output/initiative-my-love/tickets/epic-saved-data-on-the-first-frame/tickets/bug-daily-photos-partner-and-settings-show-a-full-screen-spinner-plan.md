---
title: 'Daily, Photos, Partner and Settings open with no full-screen spinner'
type: bugfix
ticket: '3'
created: '2026-12-01'
status: done
baseline_revision: 'f4e8fd29ed67b25af372a11ec44193dc58e4d7ce'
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
      The website's first load after a deploy (or a first visit) downloads a main chunk 97 kB gzip larger before the first screen.
    evidence: |-
      Story 15.3 moved Daily, Photos, Partner, Settings and the shared useFocusTrap chunk into the main chunk: 217.48 kB (69.84 kB gzip) to 583.75 kB (166.83 kB gzip). Reloads served from the service worker's precache or the iOS shell's local bundle show no change: production build, CPU slowed 6x, 10 runs each twice, first screen median about 400 ms both, dock about 620-640 ms both. Only an uncached load on a slow link pays the download (the old worker does not hold the new build's hashed main chunk). Real but met only on slow connections right after a deploy; the alternative (preloading lazy chunks) contradicts the approach bug 9 set. Would settle: a throttled-network timing of the first load after a deploy, and an owner decision on the size budget.
    location: >-
      src/App.tsx:29-37
    severity: low
  - summary: >-
      AGENTS.md's view-registration line calls App.tsx's render chain "home, then the lazy views", but Daily, Photos, Partner, Settings and Love Notes are now static imports.
    evidence: |-
      AGENTS.md:20 describes the `currentView ===` render chain in `src/App.tsx` as "(home, then the lazy views)". Since bug 9 (Love Notes) and story 15.3 (Daily, Photos, Partner, Settings) those views are static imports; only MoodTracker and AdminPanel stay lazy. An agent adding a view may copy the lazy pattern, bringing back the full-screen spinner on its first opening that epic 15 removed. The fix edits an agent-context file, so it needs its own documentation-only commit, not this build.
    location: >-
      AGENTS.md:20
    severity: low
---

<intent-contract>

## Intent

**Problem:** The first time Daily, Photos, Partner or Settings opens after a load, a full-screen spinner shows while that view's code is fetched (`App.tsx`'s lazy views in one `<Suspense fallback={<LoadingSpinner />}>`); offline, the fetch fails outright in dev and spins first in production. With the spinner gone, a reload straight onto Daily or Partner shows one frame of "Loading today's question…" or "Loading your streak..." although the day and streak are saved, because both are read only by the signed-in refreshers after start-up ends.

**Approach:** Follow bug 9's approach: the four views ship with the app (static imports, like Love Notes); MoodTracker and AdminPanel, which no dock button opens, stay lazy. Start-up also reads the saved day and saved streak into the store (device reads only, in the same `Promise.all` as the saved notes and partner), so the first frame after a reload shows them.

## Boundaries & Constraints

**Always:** Ticket 15.3's criteria 1–4 hold. The new start-up reads apply a saved copy only over nothing shown, re-check the session (and Daily's pair epoch) before writing, never throw, and never wait on the network. The saved day is applied with the same rules as `readDayOnce`'s step 1 (saved day, declined write days and queued picks together), through one shared helper, not a copy. Build reports the main chunk's size change; start-up time to the first screen after a reload is measured before and after on a production build.

**Never:** No change to the start-up screen itself or the sign-in "Loading..." wait; no network wait added to start-up; no prefetch or preload scheme in place of the static imports (bug 9 set the approach). Out of scope: Love Notes (bug 9, done); Photos' grey tiles and fades (15.4); Photos' names (15.5); Past questions card and page (15.6); Home's empty events line (15.7); Profile's email (15.8). A view's own loading state when nothing is saved stays as today.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| First tap online | loaded on Home | first frame after the tap is Home or the view; never a spinner | — |
| First tap offline | loaded online, then offline | the view shows, no spinner, no error screen | — |
| Reload onto view | on /daily, /photos, /partner, /settings | after start-up, the view with its saved data; Daily no "Loading today's question…", Partner no "Loading your streak..." | — |
| Nothing saved | first sign-in, no day/streak copy | start-up reads find nothing; the view shows its own loading state as today | — |
| Session changes during start-up read | sign-out mid-read | nothing written to the store | logged, never thrown |
| Day/streak already in the store | refresher answered first | the saved copy is not laid over it | — |

</intent-contract>

## Code Map

- `src/App.tsx:28-90` -- view imports. Love Notes is already static (bug 9); make `DailyQuestion` (`./components/DailyQuestion`), `PartnerView`, `PhotoGallery`, `Settings` static; keep `MoodTracker`, `AdminPanel`, `WelcomeSplash`, `PhotoUpload` lazy. The `<Suspense fallback={<LoadingSpinner />}>` around the render chain (~1050) stays for MoodTracker. Add `data-testid="home-view"` to Home's wrapper (`currentView === 'home'`) so frame tests can see Home.
- `src/stores/slices/settingsSlice.ts:146-154` `initializeApp` -- `Promise.all([readMessageData, showSavedNotes, showSavedPartner, showSavedOwnProfile])`; add `showSavedDailyDay()` and `showSavedStreak()`.
- `src/stores/slices/dailyDaySlice.ts:555-588` `readDayOnce` step 1 (saved day via `shownPartnerId` + `readSavedDailyDay`, `readDeclinedWriteDays`, `showQueuedPicks`, then the apply rules); extract into a closure used by `readDayOnce` and new action `showSavedDailyDay(): Promise<void>` (no `dailyDayLoading` change).
- `src/stores/slices/dailyStreakSlice.ts:142-148` step 1 (`shownPartnerId`, `readSavedStreak`, apply over `null` only); new action `showSavedStreak(): Promise<void>` with the same rules, sharing the step.
- Precedent: `partnerSlice.showSavedPartner` (~157) and `notesSlice.showSavedNotes` — shape, identity re-check, never throws.
- `src/components/PartnerView/PartnerView.tsx:181` -- streak loading shows on `coupleStreakLoading || (coupleStreak === null && !coupleStreakError)`; `DailyQuestion.tsx:914` -- `daily-loading` on `dailyDay === null && !loadError`. Read-only.
- Tests to reuse: `tests/support/helpers/first-frames.ts` (recorder; now takes `installFirstFrames(page, { watch })` and records `present` test ids), `navigation.ts` (`navigateTo`), `offline.ts` (`goOffline`), `welcome-splash.ts`, `love-notes-first-frame.ts` (`homeShown`), `factories/daily-question` (`seedPairDays`, `clearPairDays`), `factories/events` (`resolveWorkerPairIds`), `events.ts` (`waitClearOfDailyTurns`); unit `tests/unit/stores/settingsSlice.initializeApp.test.ts` (bug 9's held-read halves pattern).
- `tests/unit/App.*.test.tsx` (four files) mock `components/love-notes`; App now imports the four views eagerly, so they may need the same mocks.

## Tasks & Acceptance

**Execution:**
- [x] `src/App.tsx` -- static imports for the four views with a comment why; Home testid.
- [x] `tests/support/helpers/first-frames.ts` -- `watch` option and `present` per frame (no change to Love Notes' checks).
- [x] `src/stores/slices/dailyDaySlice.ts`, `dailyStreakSlice.ts` -- shared step-1 helpers and `showSavedDailyDay` / `showSavedStreak` on the slice types.
- [x] `src/stores/slices/settingsSlice.ts` -- await both in start-up's `Promise.all`; update the comment.
- [x] `tests/e2e/navigation/views-first-frame.spec.ts` (new) -- per screen: first tap online, first tap offline, reload; seeded today's day with both picks (cleared before and after), `waitClearOfDailyTurns`. Each records frames from the action: every frame Home or the screen with its saved data (Daily: view, no `daily-loading`; Photos: gallery or empty state, no skeleton; Partner: partner's name, no streak loading, no "Loading partner information"; Settings: `settings-view`), no visible spinner, no loading screen (reload: from the first frame with the dock). Each saves `page.screenshot()` into `test-results/` as the screen first shows. Run red on the baseline first.
- [x] Unit tests -- `showSavedDailyDay` / `showSavedStreak`: apply over nothing, never over a shown answer, nothing after a session change; `initializeApp` holds `isLoading` until each resolves (each fails with its call un-awaited); fix App unit tests' mocks if the eager imports break them.
- [x] Measure: `fnox exec -- npm run build` main chunk size vs baseline; production `vite preview` reload-to-dock time before/after; record both in Implementation Notes.

**Acceptance Criteria:**
- Given the app loaded on Home, online or then offline, when Daily, Photos, Partner or Settings is tapped for the first time, then every frame from the tap is Home or that screen with its saved data, with no spinner and no error.
- Given the app on one of those screens, when it reloads, then from the first frame after start-up the screen shows with its saved data and no spinner.
- Given the new spec, when run on the baseline code, then every tap and reload check fails; on the fix, it passes five times running.

## Implementation Notes

- Planning probe (2026-12-01): the `src/App.tsx` task (static imports, the `home-view` test id, the render-chain comment) and the `first-frames.ts` `watch`/`present` task were applied while investigating and are in the working tree; review them, do not redo them. With them, a frame probe showed every first tap (online and offline) going straight from Home to the view with no spinner, and a reload onto Daily and Partner showing one frame of `daily-loading` and `partner-streak-loading` after start-up (the reason for the start-up reads task). The worker pair has no photos, so Photos shows `photo-gallery-empty-state`.

- Build (2026-12-01, `fnox exec -- npx vite build` to a scratch folder, baseline = `f4e8fd29` sources): the main chunk `index-*.js` went from 217.48 kB (69.84 kB gzip) to 583.75 kB (166.83 kB gzip). The four views were separate chunks before (PhotoGallery 20.38 kB, PartnerView 20.53 kB, DailyQuestion 30.46 kB, Settings 49.87 kB, about 121 kB together) and the shared `useFocusTrap-*.js` chunk (236.54 kB, which those lazy views pulled in) now sits in the main chunk too. MoodTracker, AdminPanel, PhotoUpload and WelcomeSplash stay lazy.
- Start-up time (production build with `--mode test` against the local stack, `vite preview`, a fresh browser context with the signed-in storage state and the service worker blocked, `/daily`, navigation start to the dock visible, 12 runs each): baseline median 206 ms (193-214), fix median 206 ms (199-217). No measurable change on localhost; a slower link pays the extra 366 kB raw (97 kB gzip) before the first screen.
- New spec `tests/e2e/navigation/views-first-frame.spec.ts` (12 tests): red on the baseline sources (12 of 12), green five times running on the fix (60 of 60). With only the start-up reads reverted (static imports kept), `daily: reload` fails on `daily-loading` frames and `partner: reload` on a `partner-streak-loading` frame, so the reads are what those two checks prove. Related e2e (daily, partner, photos, settings, navigation, love-notes-first-frame): 220 passed.
- Unit: `tests/unit/stores/savedDailyDayAndStreak.test.ts` (13 tests; the two mid-read session tests fail with the slices' `isCurrent()` guards removed); `settingsSlice.initializeApp.test.ts` holds `isLoading` per read (partner, own profile, daily day, streak); the four `App.*` tests mock the four views, as they do Love Notes.

## Plan Change Log

## Review Triage Log

### 2026-12-01 — Review pass
- verdicts: 7 findings — high 1, medium 2, low 4, false 0, maybe-false 0
- findings:
  - `[high]` `[patch]` `tests/e2e/home/error-boundary.spec.ts` intercepts `PhotoGallery.tsx`, now imported statically, so the app never boots and both P0 tests fail — patched: both tests intercept `MoodTracker.tsx` (still lazy) and open Mood through the store, heading "Error loading mood", every other check kept; header and `ViewErrorBoundary` doc comment corrected. While verifying this, `tests/e2e/offline/web-update-no-reload.spec.ts` was found to prove the worker in charge by opening Photos/Settings as unopened lazy views, now vacuous: patched to open Mood through the store in all three proofs. Both specs pass.
  - `[medium]` `[patch]` `showSavedDailyDay` replaced an already shown server day for another date with the saved day (the refresher at `App.tsx:493` runs beside `initializeApp`) — patched: `showSavedDayStep` takes `replaceOtherDay`; `readDayOnce` passes true, `showSavedDailyDay` false (sets only over nothing, same-day_id merge kept); unit test added, red with the flag ignored.
  - `[medium]` `[defer]` Start-up time boundary unverified on a slow link with the main chunk +97 kB gzip — measured on production builds with the CPU slowed 6x: no change for reloads from cache (first screen ~400 ms, dock ~620-640 ms, both builds, twice); the remaining cost is an uncached load on a slow link (first visit, first load after a deploy on the website). Graded low once measured; filed in `deferred` (users meet it only on slow links right after a deploy; the fix is a design change, not a correction).
  - `[low]` `[patch]` Partner frames never checked the partner's name — patched: `data-testid="partner-name"` on PartnerView's `<h1>`, watched and required in every Partner frame, text asserted equal to the saved partner copy's `displayName`.
  - `[low]` `[patch]` Local `withPartner` duplicated `knownPartnerState` from `dailyQuestionFixture.ts` — patched: uses the fixture.
  - `[low]` `[patch]` No test covered the pair-epoch check in `showSavedDailyDay` / `showSavedStreak` — patched: one partner-changes-mid-read test per action; each fails with its `pairEpoch === epoch` check removed.
  - `[low]` `[patch]` Comments in eight specs still said Daily, Partner or Settings is a lazy chunk — patched: comments (and one `log.step` name) corrected in routing, events-load-recovery, partner-past-questions-offline, partner-streak-offline, couple-settings-offline, account-data-offline-copy, events-offline-copy, love-notes-reply-open; no test step changed.
- Own checks: no `eslint-disable` added. Rewritten assertions: `settingsSlice.initializeApp.test.ts`'s held-read case now covers four reads (widened, nothing narrowed); `error-boundary.spec.ts` keeps every check with the view changed from Photos to Mood, because Photos can no longer fail to load on its own; `web-update-no-reload.spec.ts` proofs switch from Photos/Settings to Mood for the same reason, keeping each online/offline setup and the error-screen absence check.

### 2026-12-01 — Review pass (follow-up)
- verdicts: 4 findings — high 0, medium 1, low 2, false 1, maybe-false 0
- findings:
  - `[medium]` `[defer]` Ticket boundary "must not change how long the app takes to show its first screen after a reload" not shown for an uncached load; main chunk +97 kB gzip — carried: same location (`src/App.tsx:29-37`) and claim as the first pass's deferred row; code unchanged; already in `deferred` and filed as DW-630 with what would settle it (a throttled first-load timing and an owner size-budget decision). Not deferred again.
  - `[false]` `[reject]` Criterion 4 screenshots are taken after visibility waits, not of the first frame, possibly after the server refresh replaced the saved data — refuted: with static imports the screen is drawn when the tap's click returns, so each `toBeVisible` and `firstFrameShot`'s `home-view` count check pass on their first poll and the shot is the screen as it first shows; the seeded days and streak are the rows the saved copies hold, so a refresh landing first draws the same pixels; `page.screenshot` can only capture the current frame, and every earlier frame's content is proved by the frame recorder in `expectOpenedAtOnce`. The 12 screenshots were opened in the first pass (Auto Run Result) and show each screen with saved data, no spinner.
  - `[low]` `[patch]` `tests/e2e/notes/love-notes-reply-open.spec.ts:134` JSDoc still said the helper loads "the Partner view's chunk", which the first pass's comment sweep missed — patched: now "visit the Partner view"; comment only.
  - `[low]` `[defer]` `AGENTS.md:20` describes App.tsx's render chain as "home, then the lazy views", now wrong for five static views — real (only MoodTracker and AdminPanel stay lazy); fix edits an agent-context file, so filed in `deferred`, not edited here.
- Own checks: no `eslint-disable` added this pass; no test assertion or setup rewritten (one comment).

## Design Notes

Static imports match bug 9's owner decision ("downloaded with the rest of the app"); the ticket's note says whichever was built first sets the approach. The saved day and streak are added to start-up rather than left to the refreshers because the spinner was hiding a one-frame loading state on a reload onto Daily and Partner (probe on the fix: one frame each). Both reads run in parallel with the existing device reads, so the start-up screen waits on no new kind of work.

## Verification

**Commands:**
- `npm run typecheck && npm run lint && npm run test:unit` -- expected: all pass
- `npx playwright test tests/e2e/navigation/views-first-frame.spec.ts --repeat-each=5` -- expected: red at the baseline, green five times after
- `npx playwright test tests/e2e/daily tests/e2e/partner tests/e2e/photos tests/e2e/settings tests/e2e/navigation tests/e2e/notes/love-notes-first-frame.spec.ts` -- expected: green (pre-existing failures noted)
- `fnox exec -- npm run build` -- expected: builds; size change recorded

**Manual checks:**
- Open every first-frame screenshot in `test-results/`: the screen with its saved data, no spinner.


## Auto Run Result

- Status: built
- Summary: Daily, Photos, Partner and Settings ship with the app (static imports, as Love Notes since bug 9), so their first opening after a load, online or offline, goes straight from Home to the screen with no full-screen spinner. Start-up also reads the saved day and saved streak (`showSavedDailyDay`, `showSavedStreak`, device reads beside the saved notes and partner), so a reload onto Daily or Partner shows them on the first frame after start-up. Mood and AdminPanel stay lazy.
- Files changed:
  - `src/App.tsx` -- static imports for the four views; `home-view` test id; comments.
  - `src/stores/slices/dailyDaySlice.ts`, `dailyStreakSlice.ts` -- shared saved-copy step; `showSavedDailyDay` (over nothing only), `showSavedStreak`.
  - `src/stores/slices/settingsSlice.ts` -- start-up awaits both.
  - `src/components/PartnerView/PartnerView.tsx` -- `partner-name` test id; `ViewErrorBoundary.tsx` -- doc comment.
  - `tests/e2e/navigation/views-first-frame.spec.ts` (new) -- 12 frame-by-frame tests with first-frame screenshots; `tests/support/helpers/first-frames.ts` -- `watch`/`present`.
  - `tests/unit/stores/savedDailyDayAndStreak.test.ts` (new, 16 tests); `settingsSlice.initializeApp.test.ts`; four `App.*` unit tests mock the four views.
  - `tests/e2e/home/error-boundary.spec.ts`, `tests/e2e/offline/web-update-no-reload.spec.ts` -- moved to the still-lazy Mood view; nine specs' stale comments corrected (`love-notes-reply-open.spec.ts`'s JSDoc in the follow-up pass).
- Review (first pass): 7 findings; 6 patched (high 1, medium 1, low 4), 1 deferred (start-up cost on an uncached slow load, DW-630), 0 rejected.
- Review (follow-up pass): 4 findings; 1 patched (low: stale JSDoc in `love-notes-reply-open.spec.ts`), 1 deferred (low: `AGENTS.md:20` still calls the render chain's views lazy; agent-context file), 1 carried defer (the uncached-load start-up cost, DW-630), 1 rejected as false (criterion 4 screenshots "not of the first frame": the shot is the screen as it first shows, and the seeded data and saved copies match, so a refresh cannot change it).
- Follow-up review recommended: false -- this follow-up pass patched no `high` (patched counts: high 0, medium 0, low 1).
- Verification (follow-up pass): `npm run typecheck`, `npm run lint` pass; `npm run test:unit` 6,131 tests, 0 failures; `npx playwright test tests/e2e/navigation/views-first-frame.spec.ts tests/e2e/notes/love-notes-reply-open.spec.ts` 18 passed (Chromium). First pass: `views-first-frame.spec.ts` 60/60 with `--repeat-each=5` (12/12 red on the baseline sources); related e2e 304 passed; all 12 first-frame screenshots opened, each its screen with saved data and no spinner; start-up timing at 6x CPU unchanged.
- Residual risks: the uncached first load after a deploy downloads 97 kB gzip more before the first screen (DW-630); `AGENTS.md:20`'s stale "lazy views" wording (in `deferred`). Chromium only.
