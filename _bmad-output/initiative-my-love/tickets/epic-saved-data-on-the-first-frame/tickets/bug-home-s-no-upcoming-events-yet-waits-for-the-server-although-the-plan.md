---
title: 'Home shows "No upcoming events yet" on its first frame when the saved copy holds no events'
type: bugfix
ticket: '7'
created: '2026-12-01'
status: done
baseline_revision: 'f9644ffa4cf40dd4772e258737c3fcb7594a7d64'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 1
followup_review_recommended: false
context: []
warnings: [oversized]
deferred:
  - summary: >-
      Home's empty events line can flash before a saved anniversary's card if the anniversaries copy read lands after start-up ends.
    evidence: |-
      Found in story 15.7's second review. `eventsSavedEmpty` knows only the events copy, but Home's Upcoming list also counts anniversaries (`getUpcomingDateCards`, `rawEventCount` adds `anniversaries.length`). Anniversaries are not persisted with `settings`; their saved copy is laid on the mirror by `loadAnniversariesFromServer`, which `refreshLocalCopies()` starts in an App effect, outside `initializeApp`'s `Promise.all`. For a couple with saved anniversaries and no upcoming events, a reload onto Home shows "No upcoming events yet" until that read lands, if it lands after start-up ends. In practice it lands first: it is one IndexedDB get started beside start-up, which first awaits `storageService.init`, the bundled-message read and nine copy reads. Not observed; users are unlikely to meet it. Would settle: lay the saved anniversaries in start-up (a `showSavedAnniversaries` beside `showSavedEvents`), or count the flag only once the anniversaries copy has been read.
    location: >-
      src/App.tsx (getEventsSlotView call); src/stores/slices/datesSlice.ts (loadAnniversariesFromServer)
    severity: low
---

<intent-contract>

## Intent

**Problem:** Home's events slot is `hidden` until App's `eventsSettlement` records that Home's own `loadEvents()` returned (`getEventsSlotView`'s `firstLoadSettled`), so an account whose saved `events` copy holds no events shows an empty slot on Home's first frame after a reload, and on the first Home visit after a reload elsewhere, until the server answers; offline, until the copy read settles.

**Approach:** Follow the epic's start-up pattern (stories 15.3 to 15.6): a new store flag `eventsSavedEmpty` (true when this account's saved copy was read and holds no events) is set by a new `showSavedEvents()` that `initializeApp` awaits beside the other `showSaved*` reads, and by `loadEvents`' own copy read; App counts it as settled (`firstEventsLoadSettled || eventsSavedEmpty`), so the slot shows "No upcoming events yet" from Home's first frame and the server's answer still replaces it.

## Boundaries & Constraints

**Always:** The flag is set only from a successful parse of this account's copy (`parseSavedEvents` non-null and empty) and only after re-checking `userId` and `authSessionVersion` captured before the read; `showSavedEvents` never throws (logs) and never waits on the network. The flag is added to `signedOutState()` (false) in the same change. A failed load with nothing to show still renders the error line exactly as today (`lastLoadFailed` wins over the flag). No saved copy, or a malformed one: the flag stays false and the slot stays `hidden` until the first load answers, as today. E2E imports from `tests/support/merged-fixtures.ts`, read globs from `tests/support/helpers/reads.ts`, no fixed `setTimeout`, no test file past 1,000 lines; every new check fails on `baseline_revision`'s source and passes on the fix (guards for AC3 pass on both, by design).

**Never:** Lay saved events into `events` at start-up, or change when cards show (Home's cards popping in is out, owner 2026-11-30; Home with upcoming events must not change). No change to `getEventsSlotView`'s rules, the error line, the start-up screen, `registerLocalCopy`'s refresher, the copy's shape, or a new local-copy kind. Do not touch Settings › Profile (15.8) or Past questions (15.6) beyond moving a shared test helper. Do not edit the ticket file.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Saved empty, reload onto Home | copy `[]`, server read held | line from the first frame with the dock; server `[]` keeps it | No error expected |
| Saved empty, Home from another view | reload on /photos, then dock tap to Home, online (read held) or offline | line on every Home frame | No error expected |
| Saved empty, server has an event | line shown, read released with one upcoming event | the event's card replaces the line, no gap frame | No error expected |
| Saved empty, server fails online | line shown, events read fails | error line as today | `eventsError` as today |
| No saved copy | fresh device, read held | slot empty until the answer, then line | aborted read → error line as today |
| Saved non-empty | copy `[e]` | flag false; behaviour unchanged | — |
| Session change mid-read | sign-out / account switch during the start-up read | flag not written | logged, never thrown |

</intent-contract>

## Code Map

- `src/components/RelationshipTimers/eventCountdownHelpers.ts:86-99` -- `getEventsSlotView`: `hidden` when `!firstLoadSettled && rawEventCount === 0`. Read-only; its JSDoc (72-85) gains one sentence that the caller may also count a saved copy known to be empty as settled.
- `src/App.tsx:118-130` (store selector), `:654-658` (`firstEventsLoadSettled`), `:899-904` (`getEventsSlotView` call) -- where the flag joins `settled`; `eventsLoadFailed` stays keyed on the real settlement.
- `src/stores/slices/eventsSlice.ts` -- interface 165-197; `parseSavedEvents` 127; `readSavedEvents` 143; `loadPage` copy step 449-467 (`saved` parsed; add the flag there); initial state ~509-516; header comment 13-35 (persistence notes).
- `src/services/eventsService.ts:375-383` -- `getEventsPage` returns past and upcoming rows together, and `saveEventsCopy` (`eventsSlice.ts:317-325`) saves `events` whole, so the copy holds past events too. `src/utils/dateUtils.ts:193` -- `calendarDaysBetween(later, earlier)`, the comparison `getCalendarDaysDiff` wraps (the store must not import from `components/`).
- `src/stores/slices/settingsSlice.ts:140-161` -- `initializeApp`'s `Promise.all` of `showSaved*` and its comment.
- `src/stores/slices/authSlice.ts:~236-244` -- `signedOutState()` events block.
- `tests/unit/stores/settingsSlice.initializeApp.test.ts:45-56, 100-130, 185-200` -- mocks every `showSaved*`; add `showSavedEvents` and its "start-up waits for it" check like the others.
- `tests/unit/stores/eventsSlice.localCopy.test.ts` (541 lines) -- mock pattern for `localCopy`/`eventsService` and store; copy into a new file rather than grow it. `tests/unit/stores/eventsSliceFixture.ts` -- shared events fixtures; reuse what fits.
- `tests/unit/stores/signOutClearsAccountState.test.ts` -- may enumerate account keys; keep it green.
- `tests/unit/App.eventsSession.test.tsx` (863 lines) -- App-level slot tests with a mocked store; add one test only if the file stays under 1,000 lines.
- `tests/e2e/home/events.spec.ts:229-295, 531-581` -- existing empty-state, no-flash and load-error tests (fresh context = no saved copy): AC3 guards that must stay green.
- `tests/e2e/navigation/views-first-frame.spec.ts`, `tests/e2e/partner/partner-past-questions-first-frame.spec.ts:69-95` -- frame-recording structure to copy; the latter's local held-read half of `interceptHistory` moves to a shared helper.
- `tests/support/helpers/first-frames.ts` -- `installFirstFrames(page, { watch })`, `startFrames`, `startFramesOnNextLoad`, `stopRecording`, `letFramesPass`; `Frame.present`, `Frame.dock`.
- `tests/support/helpers/{abort-reads,local-copy,offline,navigation,welcome-splash,love-notes-first-frame}.ts`, `tests/support/helpers/events.ts` (`resolveOwnPair`, `clearPairEvents`, `clockAnchor`), fixture `coupleEvents` (seed/clear), `UPCOMING_EVENTS_READ`/`PAST_EVENTS_READ`.

## Tasks & Acceptance

**Execution:**
- [x] `src/stores/slices/eventsSlice.ts` -- add `eventsSavedEmpty: boolean` and `showSavedEvents(): Promise<void>` to the interface; initial `false`. "Empty" means the saved copy holds no upcoming event (the ticket's AC1): a parsed copy where no event has `calendarDaysBetween(event.date, now) >= 0` at read time (`now = new Date()`), through one module-level helper both callers use. It is monotonic (an upcoming event only turns past), so a true value never goes wrong as days pass. `showSavedEvents` captures `{ userId, authSessionVersion }`, returns if no user, reads `parseSavedEvents(readLocalCopy(...))`, and if still current and the copy holds no upcoming event sets the flag true (catch + `console.error` with a fixed message); `loadPage`'s copy step, when `saved` is non-null, sets the flag from the same helper. JSDoc of the flag: set from each read of the saved copy; a server answer or a confirmed write leaves it as it is (Home lists `events` once it has rows, so a stale true is harmless). Header comment notes the start-up read.
- [x] `src/stores/slices/settingsSlice.ts` -- add `get().showSavedEvents()` to `initializeApp`'s `Promise.all` and its comment -- a reload onto Home knows the copy is empty before start-up ends.
- [x] `src/stores/slices/authSlice.ts` -- `eventsSavedEmpty: false` in `signedOutState()` -- no leak to the next account.
- [x] `src/App.tsx` -- select `eventsSavedEmpty`; pass `firstEventsLoadSettled || eventsSavedEmpty` as `getEventsSlotView`'s `firstLoadSettled`, keep `eventsLoadFailed` as is; update the comment block above `firstEventsLoadSettled` (`App.tsx:646-653`) to say a saved copy with no upcoming event also counts as settled -- the slot shows the line on Home's first frame.
- [x] `src/components/RelationshipTimers/eventCountdownHelpers.ts` -- JSDoc only (see Code Map).
- [x] `tests/unit/stores/eventsSlice.savedEmpty.test.ts` (new) -- import `USER_ID`, `TestStore`, `createTestStore`, `event`, `deferred`, `pagination` from `eventsSliceFixture.ts` (no local copies); move the `saved()` builder local to `eventsSlice.localCopy.test.ts:87` into `eventsSliceFixture.ts` and import it in both files. `showSavedEvents`: sets the flag for a `[]` copy and for a copy holding only past events; not for a copy holding an event dated today or later, nor a missing or malformed copy; not when the session changes during the read (sign-out, same-account re-sign-in, account switch); never lays events. `loadEvents`: an empty or past-only copy sets the flag before the server answers (held fetch); a copy with an upcoming event clears it; with no copy the flag stays false, checked after `await load` returns (a positive signal, never after a bare microtask). Each positive test fails with the slice change reverted.
- [x] `tests/unit/stores/settingsSlice.initializeApp.test.ts` -- mock `showSavedEvents`; start-up holds `isLoading` until it resolves, as for the others.
- [x] `tests/unit/App.eventsSession.test.tsx` -- with `eventsSavedEmpty` true and `loadEvents` pending, Home shows `events-empty-placeholder`; with it false, nothing; with it true and `loadEvents` answering `failure`, the error line replaces it (matrix row "server fails online"). If the file would pass 1,000 lines, put these in a new `tests/unit/App.eventsSavedEmpty.test.tsx` importing its setup from the existing file's kit or a shared one.
- [x] `tests/support/helpers/abort-reads.ts` -- add `holdReads(page, url)` returning `{ count, release }` (the held half of `partner-past-questions-first-frame.spec.ts`'s `interceptHistory`) and `readsPast(read, before)` (that spec's local helper), and make that spec import both -- shared-helper rule; the new Home spec imports them too, with no local copy.
- [x] `tests/e2e/home/events-empty-first-frame.spec.ts` (new) -- fixture: `waitClearOfDailyTurns(testInfo)` first (AC2 seeds a date), `clearPairEvents` before and deferred after; dismiss the splash; `installFirstFrames` watching `home-view`, `events-empty-placeholder`, `events-load-error` and the card test id; visit Home once online and poll `savedLocalCopy(page, 'events')` to equal `[]` (premise: the line shows). Ways (AC1): reload onto Home with `UPCOMING_EVENTS_READ` held; reload onto Home "offline" (an init script makes `navigator.onLine` false; events reads aborted, count 0 proves none were needed); reload on `/photos` then dock tap to Home, read held; same with `goOffline(page, true)` before the tap. From the action (reload: first frame with the dock) every frame with `home-view` has `events-empty-placeholder`; screenshot (`testInfo.outputPath`) of Home's first shown state per way. AC2: seed one upcoming event after the copy is saved, hold the read, reload onto Home, line shows; release; the card shows and every frame from the first dock frame has the line or the card (never neither). AC3 guards: fresh context (no copy) with read held shows neither line nor error until release, then the line; fresh context with reads aborted shows the error line and never the empty line. Also AC1 for a past-only copy: seed one event dated in the past, visit Home once online so the copy holds it (premise: the copy holds one row and the line shows), then reload onto Home with the read held and the copy read slowed (`slowEventsCopyRead`): every Home frame from the first dock frame shows the line; screenshot it.

**Acceptance Criteria:**
- Given a saved copy with no events, when Home opens from another view (online or offline) or after a reload once start-up ends (online or offline), then every frame in which Home is on screen shows "No upcoming events yet".
- Given that line shown, when the server answers with an upcoming event, then the event's card shows in its place.
- Given no saved copy, when Home opens, then the slot stays empty until the first load answers and shows the error line when it fails, as today.
- Given the AC1 and AC2 checks, when run against `baseline_revision`'s source, then they fail; the AC3 checks pass on both.

## Implementation Notes

- Files: `src/stores/slices/eventsSlice.ts` (flag, `showSavedEvents`, `loadPage` copy step), `settingsSlice.ts` (start-up read), `authSlice.ts` (reset), `src/App.tsx` (settled = settlement or flag), `eventCountdownHelpers.ts` (JSDoc). Tests: new `tests/unit/stores/eventsSlice.savedEmpty.test.ts` and `tests/e2e/home/events-empty-first-frame.spec.ts`; `settingsSlice.initializeApp.test.ts`, `App.eventsSession.test.tsx` (now 890 lines, so no new App file), `signOutClearsAccountState.test.ts` (it lists every reset key); `holdReads` moved to `tests/support/helpers/abort-reads.ts` and used by `partner-past-questions-first-frame.spec.ts`.
- Surprise: offline, the copy read settles in a few milliseconds, so the two offline ways passed on the baseline. The spec's `slowEventsCopyRead` init script delays only the `events` copy's IndexedDB `get` by 500 ms; with it both offline ways fail on the baseline and pass on the fix.
- "Offline" reload: the dev server has no service worker, so a context set offline cannot load the document; an init script makes `navigator.onLine` false (the app's `isOnline()`), and the events reads are aborted and counted (0).
- Baseline run (2026-12-01, `src/` at `baseline_revision`): the 4 AC1 ways and the AC2 test fail; the 2 AC3 guards pass. On the fix: `tests/e2e/home/`, the Past questions first-frame spec and `views-first-frame.spec.ts` 74 passed.
- Pass 2 (after review pass 1's bad_plan): started from the first pass's patch. "Empty" is now `holdsNoUpcomingEvent` (no saved event dated today or later, `calendarDaysBetween`), used by `showSavedEvents` and `loadPage`'s copy step. `saved()` moved to `eventsSliceFixture.ts`; `readsPast` moved to `abort-reads.ts` beside `holdReads` (both import `expect` from `merged-fixtures`). New e2e way: a past-only copy reloaded onto Home. The unit test pins the date with `vi.useFakeTimers({ toFake: ['Date'] })`.
- Screenshots: the events slot sat under the fixed dock in the viewport (worst with the offline banner), so `firstFrameShot` scrolls the line (or the card) to the middle before the shot; all 7 opened and each shows "No upcoming events yet." (the AC2 card shot, the card).
- Baseline run of pass 2 (`src/` at `baseline_revision`): the 4 AC1 ways, the AC2 test and the past-only test fail; the 2 AC3 guards pass. On the fix: typecheck and lint exit 0, 6,214 unit tests pass, the Playwright command in Verification 75 passed.

## Plan Change Log

### 2026-12-01 — review pass 1 (bad_plan)
- Trigger: quick review found AC1 unmet for a saved copy holding only past events. The copy saves `events` whole (`getEventsPage` returns past and upcoming rows), and the plan defined the flag as "holds no events", so a couple whose events have all passed still saw a blank slot on a reload onto Home until Home's own copy read.
- Amended: the eventsSlice task ("empty" = no upcoming event at read time, one shared helper, JSDoc), Code Map (copy contents, `calendarDaysBetween`), Design Notes, and the folded review patches: App comment task, unit test task (shared fixture imports, `saved()` builder moved, absence check after `await load`), helper task (`readsPast` moved), e2e task (past-only way). The intent-contract text is unchanged; its "holds no events" is read as the ticket's AC1 states it, "holds no upcoming events", the one reading the ticket allows.
- Known-bad state avoided: a flag keyed on `saved.length === 0`; local copies of fixture helpers and `readsPast`; an absence check after one microtask.
- KEEP: start from the first pass's code, saved at `/private/tmp/claude-501/-Users-sallvain-Projects-My-Love--bmad-loop-runs-20261201-005652-3fad-worktrees-15-7/df623225-67f7-49e1-8bd9-974bccb87b16/scratchpad/pass1-code.patch` (apply with `git apply`); it passed typecheck, lint, 6,211 unit tests and 74 Playwright tests, and its first-frame tests failed on the baseline. Keep its structure: `showSavedEvents` in start-up's `Promise.all`, `signedOutState` reset, App's `firstEventsLoadSettled || eventsSavedEmpty`, `slowEventsCopyRead`, the `navigator.onLine` init script for the offline reload, the 4 AC1 ways, the AC2 test and both AC3 guards, the settingsSlice/App/signOut unit test additions.

## Review Triage Log

### 2026-12-01 — Review pass
- verdicts: 6 findings — high 0, medium 1, low 5, false 0, maybe-false 0
- findings:
  - `[medium]` `[bad_plan]` AC1 unmet when the saved copy holds only past events: the flag keys on `saved.length === 0`, but the copy saves past rows too (`eventsService.ts:375-383`, `saveEventsCopy`), and on a reload onto Home `events` is `[]` until Home's own copy read, so the slot is blank for those frames — plan amended: "empty" means no upcoming event at read time (Plan Change Log, pass 1).
  - `[low]` `[bad_plan]` New unit test re-creates `USER_A`/`TestStore`/`createTestStore` from `eventsSliceFixture.ts` and `savedRow` duplicates `eventsSlice.localCopy.test.ts`'s `saved()` (AGENTS shared-helper rule) — folded into the amended unit test task.
  - `[low]` `[bad_plan]` `readsPast` copied from the Past questions spec instead of moved to a shared helper — folded into the amended helper task.
  - `[low]` `[bad_plan]` The comment above `firstEventsLoadSettled` (`App.tsx:646-653`) was not updated although the task was ticked — folded into the amended App task.
  - `[low]` `[bad_plan]` "leaves the flag alone when there is no copy" checks the flag after one microtask, before any sign the copy step ran (AGENTS: absence after a positive signal) — folded into the unit test task: check after `await load`.
  - `[low]` `[bad_plan]` The flag's JSDoc says it is false when the copy holds events, but a server answer or write never resets it — folded into the eventsSlice task's JSDoc wording.

### 2026-12-01 — Review pass (after the bad_plan re-derivation)
- verdicts: 4 findings — high 0, medium 1, low 3, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` 'dock tap, offline' raced the refresher's events answer against `goOffline`: when it landed first, Home's offline load took the fresh branch and skipped the slowed copy read, so failing on the baseline depended on timing — fixed: the way holds `UPCOMING_EVENTS_READ` before `goto('/photos')` and waits `readsPast(held, 0)` before going offline; fails on the baseline twice running, passes on the fix.
  - `[low]` `[patch]` Both offline ways' zero-read checks ran after `letFramesPass` only, with no sign Home's load finished — fixed: `homeLoadFinished` polls `eventsIsLoading` true then false (the slowed copy read keeps it open) before the count checks; the dock-tap way checks the held route's count did not grow after the tap.
  - `[low]` `[defer]` The flag knows only the events copy, but Home's list also counts anniversaries, whose saved copy is read by a refresher outside start-up; a late read would flash the line before a saved anniversary's card — real in principle, practically unreachable (one IndexedDB get started beside start-up's longer chain), and the fix adds cross-slice start-up work; filed in `deferred` as users are unlikely to meet it.
  - `[low]` `[patch]` The no-saved-copy guard sampled the slot once with `count()` — fixed: it records frames from the reload and asserts no frame before the release has the line or the error line.

## Design Notes

Flag, not laid rows: laying rows at start-up would change when cards show, which the ticket rules out. The flag counts a copy with only past events as empty, because Home lists only upcoming events and on a reload onto Home `events` is still `[]` until Home's own load reads the copy (the refresher skips Home).

```ts
showSavedEvents: async () => {
  const { userId, authSessionVersion } = get();
  if (!userId) return;
  try {
    const saved = parseSavedEvents(await readLocalCopy<unknown>(userId, EVENTS_COPY_KIND));
    if (get().userId !== userId || get().authSessionVersion !== authSessionVersion) return;
    if (saved?.length === 0) set({ eventsSavedEmpty: true });
  } catch (error) { console.error('[EventsSlice] Could not read the saved events:', error); }
},
```

Exposure (file as `deferred` at finalize only if observed): with the flag true, a server that now holds an event shows the line for the read's duration before the card (AC2 accepts this; the ticket's risk note names it).

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: all pass
- `npx playwright test tests/e2e/home/ tests/e2e/partner/partner-past-questions-first-frame.spec.ts tests/e2e/navigation/views-first-frame.spec.ts` -- expected: all pass (local stack running)
- The new e2e spec and unit test file run against `baseline_revision`'s `src/` -- expected: the AC1/AC2 tests and positive unit tests fail.

**Manual checks (if no CLI):**
- Open every screenshot the new spec saves under `test-results/`; each shows Home with "No upcoming events yet" (AC2: the card).

## Auto Run Result

Status: built

**Summary:** Home shows "No upcoming events yet" from its first frame when the device's saved events copy holds no upcoming event (empty, or only past events), on a reload onto Home and on the first Home visit after a reload elsewhere, online and offline. A start-up read (`showSavedEvents`, awaited with the other saved reads) and `loadEvents`' own copy read set a store flag `eventsSavedEmpty`, which Home counts as settled; the server's answer still replaces the line with cards, a failed load still shows the error line, and with no saved copy the slot waits as before. No saved rows are laid at start-up, so cards show exactly as before.

**Files changed:**
- `src/stores/slices/eventsSlice.ts` -- `eventsSavedEmpty`, `showSavedEvents`, `holdsNoUpcomingEvent`, flag set in `loadPage`'s copy step.
- `src/stores/slices/settingsSlice.ts` -- start-up awaits `showSavedEvents`.
- `src/stores/slices/authSlice.ts` -- `signedOutState()` resets the flag.
- `src/App.tsx` -- slot settled = settlement or flag; comments.
- `src/components/RelationshipTimers/eventCountdownHelpers.ts` -- JSDoc sentence.
- `tests/e2e/home/events-empty-first-frame.spec.ts` (new) -- 4 AC1 ways, past-only copy, AC2 card-replaces-line, 2 AC3 guards; frame recordings and screenshots.
- `tests/support/helpers/abort-reads.ts` -- `holdReads`, `readsPast` (moved from the Past questions spec), used by `tests/e2e/partner/partner-past-questions-first-frame.spec.ts`.
- `tests/unit/stores/eventsSlice.savedEmpty.test.ts` (new); `eventsSliceFixture.ts` (`saved()` moved in), `eventsSlice.localCopy.test.ts`, `settingsSlice.initializeApp.test.ts`, `signOutClearsAccountState.test.ts`, `tests/unit/App.eventsSession.test.tsx`.

**Review findings:** Pass 1: 6 findings (medium 1, low 5), all routed `bad_plan` (the flag ignored past-only copies; five small fixes folded in); code re-derived. Pass 2: 4 findings; patched 3 (medium 1, low 2); deferred 1 (low: anniversaries copy ordering, see `deferred`); rejected 0.

**Follow-up review recommendation:** false. Pass 2 patched medium 1, low 2, high 0; the patches are test-only and each was re-verified against the baseline.

**Verification:**
- `npm run typecheck`, `npm run lint` -- exit 0.
- `npm run test:unit` -- 6,214 tests, 0 failures.
- `npx playwright test tests/e2e/home/ tests/e2e/partner/partner-past-questions-first-frame.spec.ts tests/e2e/navigation/views-first-frame.spec.ts` -- 75 passed.
- New spec with `src/` at `baseline_revision`: the 6 first-frame and AC2 tests fail, the 2 AC3 guards pass; on the fix `--repeat-each=4`: 32 passed.
- All 7 screenshots opened: each shows "No upcoming events yet." in view (the AC2 card shot shows the card).

**Residual risks:** the anniversaries-copy ordering race (low, in `deferred`). With the flag true and a new event on the server, the line shows for the read's duration before the card, as AC2 allows.
