---
title: "On a new day the streak shows yesterday's orange until the server answers"
type: bugfix
ticket: '4'
created: '2026-12-02'
status: done
baseline_revision: '5323c49049bdde0ca241d13dc7b670d73bd50bd3'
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
      A page kept in memory past midnight keeps yesterday's orange streak until its re-read answers, and for good when that read fails (the rest of DW-605 after story 16.4).
    evidence: |-
      Story 16.4 re-dates the streak only where the saved copy is read (streakOnDay in readSavedStreak), and showSavedStreakStep lays that copy over an empty store only (`get().coupleStreak === null`, src/stores/slices/dailyStreakSlice.ts). A page that was backgrounded overnight and brought back with no reload, or left on screen across midnight, still holds yesterday's answer in the store: useDailyDayRereads calls loadCoupleStreak on `visibilitychange` and at 00:00:05, the guard skips the saved copy, and the dock fire, Daily's chip and the Partner card stay orange until the server answers, or for good offline. The ticket puts "an app left open across midnight whose re-read fails" out and says "this story covers opening the app", so the build did not change it. How often the iPhone app resumes rather than starts fresh is UNVERIFIED, so the grade is the higher one. A fix would pass the store's own streak through streakOnDay when a read starts; that changes what an app left open shows, which the ticket excludes, so it needs the product owner's decision. Same root as DW-605, whose offline-start half this story fixed; file as one with it. Found by the story 16.4 review.
    location: >-
      src/stores/slices/dailyStreakSlice.ts:147
    severity: medium
  - summary: >-
      A saved orange streak read in a later calendar week shows the saved week's flames under this week's weekday letters, with no today slot, until the server answers.
    evidence: |-
      streakOnDay (src/services/dailyStreakCopy.ts) hands a saved `calendar_week` that does not hold the device's date on exactly as saved, and StreakRow draws it: on a Sunday after a Saturday save, or any later week, Daily's strip and the Partner card show last week's seven flames under S M T W T F S with none marked today, so last week's done dates read as this week's. Story 16.4's screenshots new-week-daily.png and new-week-partner.png (tests/e2e/daily/streak-new-day.spec.ts, "a streak saved in an earlier week") show a Saturday flame filled orange on a Wednesday. The dock fire, the chip and the card are right (plain and grey). Before story 16.4 the same stale week showed with its last date drawn as today's done flame, so this is not new; that story took the today mark off. Rare: the row is only on Daily and the Partner page, and online the server's answer has usually arrived before either is opened, so it shows on a slow answer or offline in a new week; that is why it is filed rather than rejected. Showing the new week instead means building a calendar week on the device, which goes past the owner's exception "for the day change only" (2026-12-02), so it needs the owner's decision. Found by the story 16.4 review.
    location: >-
      src/services/dailyStreakCopy.ts:74
    severity: low
---

<intent-contract>

## Intent

**Problem:** The saved streak is shown whatever day it was saved on. If both answered yesterday, the app opens the next day with the orange dock fire, an orange chip on Daily, an orange streak card on the Partner page and yesterday's flame drawn as today's done flame, until the server answers (and for good offline), though nobody has answered today.

**Approach:** Where the saved streak is read (`readSavedStreak`), compare its date (the last date of its `week`) with the device's date. A saved orange today dated before the device's date is handed on as not yet done: `today_state` grey and the device's date as today. The stored copy is never rewritten, the server's answer replaces it as now, and AGENTS.md's Daily streak line records the owner-approved exception.

## Boundaries & Constraints

**Always:** The rule is one pure function used only by `readSavedStreak`, so the dock, Daily, the Partner page and (story 16.5) a streak a push saves all get it from the store with no component change. The device's date is `formatDateISO(new Date())`, passed in by the caller; `YYYY-MM-DD` strings compare as dates; parse one only with `parseEventDate`. Counts (`held`, `run`, `milestones`, `same`, `done`, `missed`) and every saved date's state are kept as saved. E2E: import `{ test, expect }` from `tests/support/merged-fixtures.ts`; build the new day by writing a streak dated the day before the device's date into the saved copy, never by a page clock; call `waitClearOfDailyTurns(testInfo)` before seeding; install route holds and the frame recorder before the navigation they observe; no fixed `setTimeout` waits; import `PHONE_VIEWPORT` from `tests/support/helpers/streak-up.ts` and use `firstCountedFrame` (DW-641 and the first-frame copies are open ledger entries: do not add another copy).

**Never:** Change a saved blue or grey streak, a streak dated the device's date or later, or the stored copy. Do not touch the midnight re-read (`useDailyDayRereads`), `dockDailyFlame`'s rule, `StreakWeek`/`StreakCard`/`DailyQuestion` rendering, `saveStreakAnswer`, the +1 claim code or the server. An app left open across midnight whose re-read fails is out (the rest of DW-605). No push handling: that is story 16.5. Do not roll `calendar_week` to a new week or mark a day missed: the device works out the day change only.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| New day, saved orange | saved date < device date, `today_state` orange | `today_state` grey; `week` = the seven dates ending on the device's date, each with its saved state, any date not saved `open`; in `calendar_week` every `upcoming` date up to the device's date becomes `open`, the rest as saved | none |
| Same day | saved date = device date, orange | unchanged (same object contents) | none |
| Saved date ahead | saved date > device date | unchanged | none |
| Blue or grey | any date, `today_state` blue or grey | unchanged | none |
| Several days later | saved date 3 days before | grey; the gap dates and the device's date are `open` in `week` | none |
| New calendar week | device date not in saved `calendar_week` | grey; `calendar_week` as saved (no slot is today) | none |
| Old copy | no `calendar_week` | grey, rolled `week`, still no `calendar_week` key | none |

</intent-contract>

## Code Map

- `src/services/dailyStreakCopy.ts` -- `readSavedStreak(userId, partnerId)` (lines 33-42) returns the parsed copy whatever its date. Add the exported pure `streakOnDay(streak, today)` and a required third parameter `today: string`; return `streakOnDay(parsed.data, today)`. Update the module header ("the client never computes it") with the exception. `saveStreakAnswer` stays.
- `src/stores/slices/dailyStreakSlice.ts` -- `showSavedStreakStep` (136-147) is the only caller: pass `formatDateISO(new Date())` (`src/utils/dateUtils.ts:150`, local date). Used by `readStreakOnce` (every `loadCoupleStreak`) and `showSavedStreak` (start-up). Header comment: one sentence on the rule.
- `src/services/eventsService.ts:202` `parseEventDate` -- local-date parse for the roll (already imported by `StreakWeek.tsx`).
- `src/components/shared/StreakWeek.tsx:159-164` -- comment only: `StreakRow`'s today is `week`'s last date, "never the device clock"; on a new day that last date is now the device's date, set by `readSavedStreak`. No code change: with the rolled `week` the saved date's slot is a plain done flame and the device date's slot (state `open`) is the grey outline.
- Readers that need no change: `src/stores/dockDailyFlame.ts` (grey gives the plain flame; header comment gets one line on the rule), `DailyQuestion.tsx:146-190` (chip `data-testid="daily-streak-chip"` `data-state`), `PartnerView/StreakCard.tsx` (`partner-streak-card` `data-state`), `StreakUp.tsx:54` (`week`), `dailyCelebrated.ts` (reads `held`/`milestones` only).
- `AGENTS.md` line 104 ("Daily streak: ... never computed on the device; ...") -- add the exception sentence.
- `tests/unit/services/dailyStreakCopy.test.ts` -- 14 `readSavedStreak(A, …)` calls need the third argument; fixtures are dated 2030-03-07 (`tests/unit/stores/dailyQuestionFixture.ts` `coupleStreak`, `streakWeek`, `calendarWeek`; `tests/support/factories/calendar-week.ts` `sevenDatesEnding`, `calendarWeekFrom`), so existing store tests on today's real clock see a saved date ahead: unchanged.
- `tests/unit/stores/savedDailyDayAndStreak.test.ts:203-275` -- `showSavedStreak` tests on the composed store; add the new-day case with `vi.useFakeTimers({ toFake: ['Date'] })` and `vi.setSystemTime`.
- `tests/support/helpers/local-copy.ts` -- `savedLocalCopy`, `forgetSavedCopy`; add `writeSavedCopy(page, kind, value)` modelled on `forgetSavedCopy` (a `put` of `{ userId, kind, value }` shaped as the app stores a row: read `src/services/localCopy.ts` for the row shape and key path first).
- `tests/support/helpers/first-frames.ts` -- `Frame` (86-114) and `sample()` (~230-310): add `streakChip` (`daily-streak-chip` `data-state` or null), `streakCard` (`partner-streak-card` `data-state` or null), `todayFlames` (the `data-state` of every `[data-testid$="-streak-day"][data-today="true"]`). Reuse `installFirstFrames`, `startFrames`, `startFramesOnNextLoad`, `stopRecording`, `firstCountedFrame`, `letFramesPass`; update the header list.
- E2E patterns: `tests/e2e/daily/daily-dock-flame.spec.ts` (seeding, `expectStreakSaved`, abort then `goOffline`, `ownIsWriter` + `daily-write-decline`, Sunday handling), `tests/e2e/navigation/views-first-frame.spec.ts` (frame checks per way), `holdReads`/`abortReads` (`tests/support/helpers/abort-reads.ts`), `COUPLE_STREAK_READ` (`helpers/reads.ts`), `isoDateDaysFromNow`, `waitClearOfDailyTurns` (`helpers/events.ts`), `startUpCodeLoaded`, `goOffline` (`helpers/offline.ts`), `navigateTo`, `dismissWelcomeSplash`, `resolveWorkerPairIds`, `seedPairDays`/`clearPairDays`.

## Tasks & Acceptance

**Execution:**
- [x] `src/services/dailyStreakCopy.ts` -- add `streakOnDay` per the matrix and Design Notes; `readSavedStreak` takes `today` and applies it; header documents the exception -- the fix.
- [x] `src/stores/slices/dailyStreakSlice.ts` -- pass the device's date; header sentence -- the one caller.
- [x] `src/stores/dockDailyFlame.ts`, `src/components/shared/StreakWeek.tsx` -- comments only, as in the Code Map -- they state the old rule.
- [x] `AGENTS.md` -- Daily streak line: after "never computed on the device" add the owner-approved exception (2026-12-02): `readSavedStreak` shows a saved orange today dated before the device's date as not yet done, with the device's date as today, everywhere the streak shows, until the server answers; the stored copy stays as given -- criterion 4, same commit.
- [x] `tests/unit/services/dailyStreakCopy.test.ts` -- pass `today` in the existing calls (a date equal to the fixture's, so each still checks what it checked); add a `streakOnDay` describe covering every matrix row, and one `readSavedStreak` test that a stale orange copy reads grey while `readLocalCopy` still holds the orange copy.
- [x] `tests/unit/stores/savedDailyDayAndStreak.test.ts` -- with the clock on the day after the fixture's date, `showSavedStreak` stores `today_state: 'grey'` and `dockDailyFlame` of the store is null; with the clock on the fixture's date it stores orange.
- [x] `tests/support/helpers/local-copy.ts` -- `writeSavedCopy`.
- [x] `tests/support/helpers/first-frames.ts` -- the three `Frame` fields.
- [x] `tests/e2e/daily/streak-new-day.spec.ts` (new; `test.use({ trace: 'off', video: 'off' })`, 390x844, recorder installed in `beforeEach`) -- shared setup: seed yesterday `both` only, `goto('/')`, wait for the streak answer and the saved copy, then write the copy as the server answered it yesterday (Design Notes). Tests: (1) **online, answer delayed**: `holdReads(COUPLE_STREAK_READ)`, `startFramesOnNextLoad`, reload; once the dock shows and the hold has taken a request, `letFramesPass`, screenshot `new-day-dock.png`; tap Daily (`startFrames` first), wait for the chip, frames, screenshot `new-day-daily.png`; tap Partner the same way, screenshot `new-day-partner.png`. Every frame from `firstCountedFrame` of each recording has `dockFlame === null`, `streakChip` null or `grey`, `streakCard` null or `grey` and no `done` in `todayFlames`; at least one frame holds the chip grey (Daily) and the card grey (Partner); the saved date's slot is `[data-state="done"]:not([data-today])` on both rows, and today's slot is `open` with the grey outline (none on a Sunday, when today is outside the saved week). Release the hold last. (2) **server wins**: same start, then seed today `both`; reload with the read held: dock plain while the hold has a request; release: dock `data-flame="orange"`, Partner card `orange` with today's slot `done`, Daily chip `orange` with today's slot `done`. (3) **offline**: reload with `abortReads(COUPLE_STREAK_READ)`, wait for an aborted request and `startUpCodeLoaded`, `goOffline`; the dock stays plain, Daily's chip and the Partner card are grey, no today slot is `done`. (4) **today's saved streak is unchanged**: seed today `both`, load, copy saved as the server gave it; reload with the read held: every frame from the dock on has `dockFlame === 'orange'`; Partner card and Daily chip `orange` on every frame they are drawn, today's slot `done`.
- [x] Revert check and pictures: with `src/services/dailyStreakCopy.ts` and `dailyStreakSlice.ts` at the baseline, run tests 1 to 3 and the new unit tests and record which assertion fails; break the comparison once (`<=` for `<`) and record that test 4 fails; restore. Open the three PNGs with Read and record what each shows.

**Acceptance Criteria:**
- Given a saved streak dated before the device's date with today orange, when the app is reloaded online with the streak answer delayed, and offline, and Daily and the Partner page are opened, then on every frame the dock fire is plain, Daily's chip and the Partner card are grey and no week row draws today's flame as done; offline they stay so; the saved week's done dates still show as done.
- Given the above, when the server's streak answers, then the dock, Daily and the Partner page show the server's answer.
- Given a saved streak dated the device's date with today orange, when the app opens, then the dock fire, Daily and the Partner page show today done from the first frame.
- Given AGENTS.md's Daily streak line, when this change is committed, then the same commit adds the owner-approved exception to it.
- Given the fix reverted, when tests 1 to 3 run, then each fails.
- Given test 1 ran, when its three screenshots under `test-results/` are opened, then each shows today as not yet done.

## Implementation Notes

- `streakOnDay` builds the seven dates ending on the device's date with `parseEventDate` and `formatDateISO` (local calendar), and returns the streak untouched when `today` is not a date. `calendar_week` is set only when the saved streak has one, so an old copy still has no key.
- Matrix row "New calendar week" says "`calendar_week` as saved". The Design Notes rule (`upcoming` up to the device's date becomes `open`) is applied to every stale orange streak, so a copy saved mid-week and read in the next week has its trailing `upcoming` dates turned `open`; no week is rebuilt and no slot is today. A copy saved on a Saturday (the unit test's case, and the E2E's on a Sunday) has no `upcoming` date and reads exactly as saved. `upcoming` and `open` draw the same flame off today.
- `sundayOf` (Design Notes) did not exist; it is a local function in `tests/e2e/daily/streak-new-day.spec.ts`, stepped on the UTC calendar as `calendar-week.ts` does.
- Unit: the 15 existing `readSavedStreak` calls pass `SAVED_DAY` (`2030-03-07`, the fixtures' date). New: `readSavedStreak on a later date` (2 tests), `streakOnDay` (13 tests, every matrix row plus a month and year roll), and two `showSavedStreak` tests on the composed store.
- Revert check (2026-12-02), `src/services/dailyStreakCopy.ts` and `dailyStreakSlice.ts` at the baseline:
  - E2E test 1 fails at `expectNotYetDone` on the reload recording: "frame N: the dock fire is orange" on every counted frame.
  - E2E tests 2 and 3 fail at `expect(daily).not.toHaveAttribute('data-flame')` after the reload (the dock has `data-flame="orange"`).
  - E2E test 4 passes.
  - Unit: 15 fail. `readSavedStreak` "reads an orange streak saved on an earlier date as not yet done" (`expected 'orange' to be 'grey'`), the 13 `streakOnDay` tests (`streakOnDay is not a function`), and the store's "not yet done the day after" (`toMatchObject` on `today_state: 'grey'`).
- Break check: with `<=` for `<` in `streakOnDay`, E2E test 4 fails at `expectDoneToday` ("the dock fire is plain" on every counted frame) and 8 unit tests fail, among them "leaves an orange streak saved on the device date as it is" and the store's "done on the date it was saved on". Restored.
- Pictures (test 1, 390x844, light; no colour changed, so no dark pass), opened with Read from `test-results/daily-streak-new-day-The-s-79736-not-yet-done-on-every-frame-chromium/`:
  - `new-day-dock.png`: Home, the dock's Daily flame a plain grey outline like the other dock icons.
  - `new-day-daily.png`: the chip grey with an outline flame and 1, "1 in a row"; the week row's Tuesday (yesterday) a filled orange flame, Wednesday (today) a dark grey outline, the other five pale grey; the dock's Daily button selected with no orange.
  - `new-day-partner.png`: the streak card grey with a grey outline flame, 1 day answered together, 1 in a row; the same week row (Tuesday filled orange, Wednesday grey outline).
- Verification run: `npm run typecheck` exit 0, `npm run lint` exit 0, `npm run test:unit` 325 files and 6264 tests passed, the six Playwright spec files 31 passed.
- The run was on a Wednesday: the Sunday branch (today outside the saved week, no today slot) is covered by the `streakOnDay` unit test and written into the spec, and was not run in the browser.
- 2026-12-02 (orchestrator, after the builder): the matrix row "New calendar week" now holds for every saved date. `streakOnDay` opens `upcoming` dates only when the saved `calendar_week` holds the device's date; a week that does not hold it is handed on exactly as saved (before, a copy saved mid-week and read in a later week had its trailing `upcoming` dates turned `open`, as the note above says). New unit test "keeps a calendar week saved mid-week exactly as saved when the device date is in a later one"; it failed with the condition removed and passes with it. Re-run after the change: `npm run typecheck` exit 0, `npm run lint` exit 0, `npm run test:unit` 6265 tests passed, the six Playwright spec files 31 passed.
- 2026-12-02 (review patches, builder): `streak-new-day.spec.ts` test 3 (offline) now records every frame of the aborted-read reload and of each offline tap and runs `expectNotYetDone` on all three, with a frame holding the chip grey and the card grey; its earlier checks are kept. New test 5, "a streak saved in an earlier week": the saved streak is dated the last Saturday before today (always the week before today's), today orange; every frame of the reload and of both taps shows the plain dock, the grey chip and card, seven slots, none marked today, and that Saturday's slot a plain done flame. `saveYesterdaysStreak` became `saveEarlierStreak` with the saved date as a parameter; from the server's answer it keeps the partner tag and the done-date counts, and sets `run` to `held` and `missed` to 0 (the saved date is the pair's first done date). `StreakWeek.tsx`'s header says where an `open` entry can come from. Four long lines rewrapped; two unit test titles were shortened to fit ("reads yesterday's orange streak as not yet done and leaves the copy orange"; "keeps a calendar week saved mid-week as saved when the device date is in a later one").
- 2026-12-02 (review patches, orchestrator): `saveEarlierStreak` no longer asserts how the server counts the dates since an older saved date (blue today, `missed` equal to the days since minus one): the copy it writes uses neither, and the check would have tied the test to the weekday it runs on. For a streak saved yesterday it still asserts today grey.
- Revert check after the patches (builder): with the two fix files at the baseline, test 5 fails with "the dock fire is orange" on every counted frame; test 3 fails at its settled dock check, which runs before its new frame checks, so those were not seen red by themselves (they are the `expectNotYetDone` that goes red in tests 1 and 5).
- Pictures of the earlier-week state (test 5, 390x844, light), opened with Read by the builder and by the orchestrator, from `test-results/daily-streak-new-day-The-s-06b1c-not-yet-done-on-every-frame-chromium/`: `new-week-daily.png` shows the chip grey with 1, six pale grey flames and Saturday's filled orange, no dark today outline, the dock's Daily button with no orange; `new-week-partner.png` shows the grey card with the same row. The orchestrator also opened `new-day-dock.png`, `new-day-daily.png` and `new-day-partner.png`: they show what the builder recorded above.
- Story 16.5 was left one line with `tickets.py note`: where the new-day rule lives and that a saved streak reaches the screen only over an empty store.
- DW-605 (open): this story fixes its offline-start half for an orange streak; the app-left-open half stays, filed again in `deferred` with what is left. A saved blue streak is unchanged by the ticket's boundary.

## Plan Change Log

- 2026-12-02 (build): the E2E setup writes the copy after one extra reload, not straight after the first load. The route that holds or aborts `get_couple_streak` is installed once the server's answer is saved, the page reloads, and only then is the copy rewritten as yesterday's answer. Reason: the first load re-reads the streak when its Realtime channels join (`useDailyPickListener`, `usePartnerStreakListener`), and such a read landing after the rewrite would save the server's grey answer over it. After the reload every streak read of the page meets the route, so nothing can. Tests 1 to 3 then reload once more for the frames they measure.
- 2026-12-02 (build): test 2 and test 4 open the Partner page before Daily, as `daily-dock-flame.spec.ts` does: with both answered Daily opens the write-a-question card for the day's writer, which covers the dock.

## Review Triage Log

### 2026-12-02 — Review pass
- verdicts: 6 findings — high 0, medium 2, low 4, false 0, maybe-false 0
- findings:
  - `[medium]` `[defer]` A page kept alive overnight still shows yesterday's orange; the rule runs only where the saved copy is laid over an empty store — confirmed: `showSavedStreakStep` writes only when `coupleStreak === null`, and the `visibilitychange` re-read meets that guard. Pre-existing and excluded by the ticket ("Out: an app left open across midnight whose re-read fails; this story covers opening the app"; "Must not change: the midnight re-read"), so not changed here. Same root as open DW-605; filed in `deferred` with what is left of it and the fix that needs a decision.
  - `[medium]` `[patch]` The offline case was not checked frame by frame, though the ticket's criterion 5 asks for every frame for criterion 1, offline included — confirmed: test 3 had no recorder. Fixed: test 3 records the reload and both offline taps and runs `expectNotYetDone` on each.
  - `[low]` `[defer]` In a later calendar week the row shows the saved week's flames with no today slot, a state never run in a browser and with no screenshot — confirmed in code and in the new pictures. The missing run and pictures were patched (test 5, `new-week-daily.png`, `new-week-partner.png`). The row itself is pre-existing (before this story the same stale week showed, with a today-done flame on it) and rare (a slow answer or offline, in a new week, on Daily or Partner); a fix builds a calendar week on the device, past the owner's "day change only" exception, so it is filed in `deferred` rather than rejected (the rare-but-real rule).
  - `[low]` `[patch]` `StreakWeek.tsx`'s header still said every entry's state is the server's — confirmed. Fixed: the sentence names the `open` that `streakOnDay` gives a date of a saved streak read later.
  - `[low]` `[patch]` The plan's Implementation Notes and Design Notes say `upcoming` becomes `open` in a later week too, and give test counts from before the orchestrator's unit test — confirmed. Fixed by a dated line under `## Corrections`; earlier text is left as written.
  - `[low]` `[patch]` Added lines past 100 columns in `dailyStreakCopy.ts:34` and `dailyStreakCopy.test.ts:83` (and two test titles) — confirmed with `awk`. Fixed: rewrapped, the two titles shortened. Long `test('...')` title lines in the new spec and long doc lines in `first-frames.ts` follow those files' own style and stay.
- also checked (project rules): the diff adds no `eslint-disable`; the only rewritten test lines are the 15 `readSavedStreak` calls, which gained the fixture's own date as the third argument and check what they checked; no assertion was removed. No review patch changes product timing, and the plan names no exposure.

## Design Notes

`streakOnDay` returns the streak untouched unless `today_state === 'orange'` and the saved date is before `today`. Otherwise:

```ts
const saved = new Map(streak.week.map((entry) => [entry.day, entry.state]));
// the seven dates ending on `today`, oldest first
week: dates.map((day) => ({ day, state: saved.get(day) ?? 'open' })),
today_state: 'grey',
calendar_week: streak.calendar_week?.map((entry) =>
  entry.state === 'upcoming' && entry.day <= today ? { ...entry, state: 'open' } : entry),
```

`week` is rolled because `StreakRow` reads today from its last date; that alone moves the today mark off the saved date. `calendar_week` keeps the saved week even when the device's date is in the next one (a Sunday): the ticket asks that the saved week's done dates still show as done and allows the device the day change only, so it builds no new week. A gap date is `open`, never `missed`: whether a date closed is the server's to say. The rule sits in the read, not in each component, so the store holds one consistent streak (the +1 claim reads the same `held`) and story 16.5's pushed streak passes through it.

E2E copy "as the server answered it yesterday", from the real answer saved after seeding yesterday `both` (so its counts are the server's), with `yesterday = isoDateDaysFromNow(-1, new Date())`:

```ts
{ ...real, today_state: 'orange',
  week: sevenDatesEnding(yesterday).map((day) => ({ day, state: day === yesterday ? 'done' : 'open' })),
  calendar_week: calendarWeekFrom(sundayOf(yesterday), yesterday, (day) => day === yesterday ? 'done' : undefined),
  partner_id: real.partner_id }
```

The tests go in their own spec rather than `daily-dock-flame.spec.ts` (the ticket's note): that file runs unstubbed with no recorder, and this subject spans three screens.

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: all pass
- `npx playwright test tests/e2e/daily/streak-new-day.spec.ts tests/e2e/daily/daily-dock-flame.spec.ts tests/e2e/daily/streak-week-today.spec.ts tests/e2e/navigation/views-first-frame.spec.ts tests/e2e/partner/partner-streak-offline.spec.ts tests/e2e/auth/sign-in-first-frame.spec.ts` (local Supabase running) -- expected: all pass

**Manual checks (if no CLI):**
- Open `new-day-dock.png`, `new-day-daily.png` and `new-day-partner.png` from `test-results/` with Read: the dock's Daily flame is plain, Daily's chip and the Partner card are grey, yesterday's flame is a plain filled orange and today's a grey outline.

## Corrections

- 2026-12-02: Implementation Notes (the "New calendar week" note) and the Design Notes snippet say `upcoming` dates up to the device's date become `open` on every stale orange streak; the code does that only when the saved `calendar_week` holds the device's date, and hands any other week on exactly as saved. The notes' counts are from before the review: `streakOnDay` has 14 unit tests, not 13; 16 unit tests fail with the fix reverted, not 15; the new spec has 5 tests and the six Playwright files 32, not 31; `npm run test:unit` runs 6265 tests; and the today-outside-the-saved-week state has now run in a browser (test 5).

## Auto Run Result

Status: built

- **Change:** the saved streak is now read for the device's date. A saved streak that says today is done (orange) but is dated before the device's date is shown as not yet done: the dock fire is plain, Daily's chip and the Partner page's streak card are grey, yesterday's flame is a plain done flame and today's the grey outline, from the first frame until the server answers, and for good offline. The stored copy is not rewritten and the server's answer replaces what is shown, as before. A streak saved today, and a saved blue or grey one, are unchanged. AGENTS.md's Daily streak line carries the owner-approved exception.
- **Files:**
  - `src/services/dailyStreakCopy.ts` -- new pure `streakOnDay(streak, today)`; `readSavedStreak` takes the device's date and applies it.
  - `src/stores/slices/dailyStreakSlice.ts` -- passes `formatDateISO(new Date())`; header sentence.
  - `src/stores/dockDailyFlame.ts`, `src/components/shared/StreakWeek.tsx` -- comments only.
  - `AGENTS.md` -- the Daily streak line's exception.
  - `tests/e2e/daily/streak-new-day.spec.ts` (new) -- five tests at 390x844: answer delayed (every frame, three pictures), the server's answer wins, offline (every frame), a streak saved today stays orange (every frame), a streak saved in an earlier week (every frame, two pictures).
  - `tests/support/helpers/first-frames.ts` -- `Frame` gains `streakChip`, `streakCard`, `todayFlames`.
  - `tests/support/helpers/local-copy.ts` -- `writeSavedCopy`.
  - `tests/unit/services/dailyStreakCopy.test.ts`, `tests/unit/stores/savedDailyDayAndStreak.test.ts` -- the rule's matrix, the read, and the store with the dock's flame.
  - the story 16.5 ticket file -- one note line (`tickets.py note`).
- **Review:** quick lens, 6 findings. Patched 4: 1 medium (offline frames not recorded), 3 low (a stale comment, the plan's superseded note and counts through `## Corrections`, long lines). Deferred 2: 1 medium (a page kept in memory past midnight keeps yesterday's orange until its re-read answers; the ticket excludes an app left open; the rest of DW-605), 1 low (in a later calendar week the row shows the saved week with no today slot; its missing browser run and pictures were patched). Rejected: none.
- **Follow-up review recommended:** false (patched: high 0, medium 1, low 3).
- **Verification:** after the review patches, `npm run typecheck` exit 0; `npm run lint` exit 0; `npm run test:unit` 6265 tests, 0 failures; `npx playwright test` on the six spec files in `## Verification` 32 passed, row audit clean. Revert check, re-run by the orchestrator after the patches: with `src/services/dailyStreakCopy.ts` and `dailyStreakSlice.ts` at the baseline, tests 1, 2, 3 and 5 of the new spec fail and test 4 passes, and 16 unit tests fail (42 pass); the fix was restored byte for byte and the spec re-run, 5 passed. The builder's break check: with `<=` for `<`, test 4 fails. Matrix audit: every row has a passing `streakOnDay` unit test. Pictures opened by the builder and the orchestrator: `new-day-dock.png` (plain dock fire), `new-day-daily.png` and `new-day-partner.png` (grey chip and card, Tuesday filled orange, Wednesday the grey outline), `new-week-daily.png` and `new-week-partner.png` (grey chip and card, last Saturday filled orange, no today outline).
- **Deviations from the plan:** the tests are in their own spec, not `daily-dock-flame.spec.ts`; the E2E setup reloads once with the streak read held or aborted before it rewrites the copy; tests 2 and 4 open Partner before Daily.
- **Residual risks:** the two deferred items above. Both are what the owner may still see on a new day: the first whenever the phone brings the app back from the background instead of starting it fresh (how often is UNVERIFIED), the second on a slow answer or offline in a new week. The Sunday form of test 1 (yesterday in last week's row) has not run on a Sunday; test 5 runs the same branch on every weekday.

