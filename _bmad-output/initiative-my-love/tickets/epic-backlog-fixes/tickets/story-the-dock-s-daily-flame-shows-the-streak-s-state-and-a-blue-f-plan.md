---
title: "The dock's Daily flame shows the streak's state, and a blue flame replaces the snowflake"
type: feature
ticket: '3'
created: '2026-11-30'
status: done
baseline_revision: '2cf9b5ed017096930f14270c996939e31d1456eb'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: [oversized]
deferred:
  - summary: >-
      With Daily open, a partner's pick or nudge sends two get_daily_day_by_id reads, one from App's and one from Daily's useDailyPickListener.
    evidence: |-
      Story 13.3 mounts useDailyPickListener() in App beside Daily's own mount (DailyQuestion.tsx useDailyPickListener(dropNudgeOffer)). Both handle daily_pick and daily_nudge with refreshDailyDay(day_id), which calls readDayById directly (dailyDaySlice.ts refreshDailyDay) and is not collapsed by createTrailingRead, so each signal reads the day twice and a failed re-read logs "[DailyQuestion] Failed to re-read a day:" twice. The result stays correct (mergeDailyDay never moves a day back). A fix lets Daily's mount subscribe for the onPartnerPick callback alone, leaving the re-reads to App's mount.
    location: >-
      src/App.tsx (useDailyPickListener mount); src/components/DailyQuestion/DailyQuestion.tsx (useDailyPickListener(dropNudgeOffer))
    severity: low
  - summary: >-
      realtime-recovery-after-renewal.spec.ts DW-378-E2E-001 fails locally: a love-notes read starts on the receiver after the note is sent.
    evidence: |-
      On 2026-11-30 the test failed 4 of 4 runs at tests/e2e/partner/realtime-recovery-after-renewal.spec.ts:383 ("no love-notes read may deliver the note instead": expected 0 extra reads, received 1). It also failed 3 of 3 with story 13.3's only behaviour change (the App mount of useDailyPickListener) commented out, and the rest of 13.3's diff changes icons and a colour rule only, so 13.3 does not cause it. Cause UNVERIFIED: which code starts the extra love-notes read is not yet traced. To settle it, run the test at main on a clean local stack and log the stack of the love-notes request that starts after the send.
    location: >-
      tests/e2e/partner/realtime-recovery-after-renewal.spec.ts:383
    severity: medium (unverified)
---

<intent-contract>

## Intent

**Problem:** The dock's Daily button always draws the same outline flame, so the couple cannot read the streak's state from the dock; and the chip, the Partner card and the week strip draw a snowflake for a frozen streak where the owner wants a blue flame. On views other than Daily and Partner nothing re-reads the streak when the partner answers.

**Approach:** The dock's Daily icon takes its colour from the store's `coupleStreak` (the server's `today_state`): filled orange for `orange`, filled blue for `blue`, as today otherwise. `useDailyPickListener` is also mounted once in `App`, so the partner's `daily_pick` re-reads the day and the streak on every view; midnight and return-to-front re-reads already run on every view (`useDailyDayRereads`, story 12.3). Every snowflake becomes a filled `Flame` in its existing blue colours.

## Boundaries & Constraints

**Always:** Colour comes only from `coupleStreak.status === 'ok'`'s `streak.today_state`; nothing counted on the device. Plain flame when `coupleStreak` is null, `unlinked`, `grey`, or the partner is known to be null (`partnerKnown && partner === null`). A failed read keeps the flame (the slice already keeps `coupleStreak` on failure). Fill and colour go on the icon only; the button's tint, label and badge keep their classes. Chip and card keep their grey and orange looks (outline `Flame`); only blue changes glyph.

**Never:** No dot, number or second icon on the dock's Daily button. No change to the cold banner, the milestone screen's flaming heart, or the +1 screen beyond its strip's missed dates. No second midnight or visibility re-read (reuse `useDailyDayRereads`). No change to the bell (epic 12). Do not edit `usePartnerStreakListener` or the store slices.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Done today | `coupleStreak` ok, `today_state: 'orange'` | dock Daily icon filled `text-fire`, unselected and selected, both dock forms | — |
| Frozen | ok, `today_state: 'blue'` (held 0 included) | filled `text-cold` flame on the dock; chip, card tile and strip missed dates show a filled `Flame`, no snowflake | — |
| Plain | ok `grey`, `null`, `unlinked`, or partner known null | dock icon as today, no `data-flame` | — |
| Partner answers elsewhere | on Home, partner's `daily_pick` | streak and day re-read; flame turns orange without reload | read failure keeps flame |
| Offline start | saved `daily-streak` copy for current partner | flame follows the copy; plain when none | fetch failure never changes it |

</intent-contract>

## Code Map

- `src/components/Navigation/AppNavigation.tsx` -- dock; `DESTINATIONS` Daily uses `Flame`; icon classes at the `<Icon className=...>` in the buttons map. Reads no store today (`NotificationsBell` shows the `useAppStore` pattern).
- `src/stores/dailyUnanswered.ts` -- model for a small pure store-derived rule module with `Pick<AppState, ...>` input.
- `src/stores/slices/dailyStreakSlice.ts` -- `coupleStreak` (`CoupleStreakAnswer | null`); saved-copy and failure semantics already meet R6. Read only.
- `src/hooks/useDailyDayRereads.ts` -- App-mounted midnight + visibility re-reads of day and streak (R5, R4 "comes back to the front"). Read only.
- `src/hooks/useDailyPickListener.ts` -- `daily_pick` → `refreshDailyDay` + `loadCoupleStreak`; `partner_linked`, `SUBSCRIBED` → both reads. Mounted only by `DailyQuestion.tsx:822` with `dropNudgeOffer`.
- `src/App.tsx:568-573` -- where `useBellListener()` and `useDailyDayRereads()` are mounted once; `<AppNavigation>` at ~939.
- `src/components/DailyQuestion/DailyQuestion.tsx:110,145,168` -- chip icon `Snowflake` when blue.
- `src/components/PartnerView/StreakCard.tsx:14,52` -- card tile icon `Snowflake` when blue.
- `src/components/shared/StreakWeek.tsx:25,49` -- `WeekDot` missed: `Snowflake` on `bg-cold text-black`; shared by Daily strip, Partner card and the +1 screen.
- Tests to update: `src/components/DailyQuestion/__tests__/DailyQuestion.streak.test.tsx:89,125`, `src/components/shared/__tests__/StreakRow.test.tsx:80-87`, `src/components/PartnerView/__tests__/PartnerView.test.tsx:521-525`, `src/components/Navigation/__tests__/AppNavigation.test.tsx` (578 lines; put flame tests in a new `AppNavigation.flame.test.tsx`).
- E2E patterns: `tests/e2e/daily/daily-streak.spec.ts` (seeding with `seedPairDays`/`clearPairDays`/`resolveWorkerPairIds`, second partner context, `COUPLE_STREAK_READ`), `tests/e2e/partner/partner-streak-offline.spec.ts` (offline copy), `tests/support/helpers/offline.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `src/stores/dockDailyFlame.ts` -- new pure `dockDailyFlame(state: Pick<AppState,'coupleStreak'|'partner'|'partnerKnown'>): 'orange' | 'blue' | null` -- one rule from the server's streak.
- [x] `src/components/Navigation/AppNavigation.tsx` -- select `useAppStore(dockDailyFlame)`; for `daily`, add `fill-current text-fire` (orange) or `fill-current text-cold` (blue) on the icon and `data-flame` on the button; update the header comment -- R1–R3.
- [x] `src/App.tsx` -- mount `useDailyPickListener()` once beside `useDailyDayRereads()`, with a comment -- R4 on every view.
- [x] `src/hooks/useDailyPickListener.ts` -- doc comment: also mounted by App (no callback) so every view gets the re-reads -- keep doc true.
- [x] `src/components/DailyQuestion/DailyQuestion.tsx`, `src/components/PartnerView/StreakCard.tsx`, `src/components/shared/StreakWeek.tsx` -- replace `Snowflake` with `Flame` + `fill-current` for blue/missed, keeping colour classes; update doc comments -- R7, R8.
- [x] `src/stores/__tests__/dockDailyFlame.test.ts` -- matrix: orange, blue (held 0), grey, null, unlinked, partner known null, partner not yet known.
- [x] `src/components/Navigation/__tests__/AppNavigation.flame.test.tsx` -- set store `coupleStreak`; assert icon fill/colour classes and `data-flame` for orange/blue on Daily selected and unselected in bottom and column forms; plain for grey/null with no `data-flame`; no badge or extra icon.
- [x] Update `DailyQuestion.streak.test.tsx`, `StreakRow.test.tsx`, `PartnerView.test.tsx` snowflake assertions to filled `lucide-flame` with no `lucide-snowflake`, keeping each test's colour/scope checks.
- [x] `tests/e2e/daily/daily-dock-flame.spec.ts` -- (A) seed today `picks: 'user'`, worker on Home: no `data-flame`; partner picks in a second context; worker's `nav-daily` gets `data-flame="orange"` with no reload, still orange with Daily selected. (B) seed done, done, missed: `data-flame="blue"` on Home and on Daily; chip, Partner card and strip missed dates hold `svg.lucide-flame` and no `svg.lucide-snowflake`; reload offline: still blue. (C) no days seeded: no `data-flame`. Call `waitClearOfDailyTurns` first; clear pair days at teardown.

**Acceptance Criteria:**
- Given both partners answered today, when any view shows, then the dock's Daily flame is filled orange, selected or not, in either dock form.
- Given the streak is frozen, when any view shows, then the Daily flame is filled blue, and the chip, the Partner card and every strip's missed dates show a filled flame and no snowflake.
- Given the worker answered first and is on Home, when the partner answers, then the flame turns orange without a reload.
- Given the flame is orange, when local midnight passes or the app returns to the front, then the flame shows the server's new answer (covered by `useDailyDayRereads` re-reading the streak, already tested; the flame reads only `coupleStreak`).
- Given offline or a failed read, when the app starts, then the flame follows the saved copy for the current partner and a failure never changes it.

## Implementation Notes

- 2026-11-30: The selector's unit test sits at `tests/unit/stores/dockDailyFlame.test.ts`, beside `dailyUnanswered.test.ts`; `src/stores/__tests__/` does not exist.
- 2026-11-30: E2E (B) expects one missed date in the calendar-week strips except on a Sunday, when yesterday falls in last week's strip and none shows; no snowflake is expected on any day.
- 2026-11-30: E2E (B)'s offline step reloads with the streak read aborted, then goes offline, as `partner-streak-offline.spec.ts` does (dev mode has no service worker for a true offline reload).
- 2026-11-30: With the `App.tsx` mount of `useDailyPickListener()` commented out, E2E (A) fails (no orange without a reload); restored.
- Files: `src/stores/dockDailyFlame.ts` (new), `src/components/Navigation/AppNavigation.tsx`, `src/App.tsx`, `src/hooks/useDailyPickListener.ts` (doc), `DailyQuestion.tsx`, `StreakCard.tsx`, `StreakWeek.tsx`, their tests, `AppNavigation.flame.test.tsx` (new), `tests/e2e/daily/daily-dock-flame.spec.ts` (new), a comment in `tests/e2e/partner/partner-streak.spec.ts`.

## Plan Change Log

## Review Triage Log

### 2026-11-30 — Review pass
- verdicts: 6 findings — high 0, medium 0, low 6, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` Both new unit tests define their own PARTNER constant although `dailyQuestionFixture.ts` exports `knownPartnerState()` (AGENTS.md shared-helper rule) — both now use `knownPartnerState()`.
  - `[low]` `[patch]` Edited comment lines in `useDailyPickListener.ts:8` (104 cols) and `DailyQuestion.tsx:145` (101 cols) pass 100 columns — rewrapped; the chip comment reworded; the import in `AppNavigation.flame.test.tsx` and a helper comment in the new spec wrapped too.
  - `[low]` `[patch]` `dailyUnanswered.ts:4-6` still said the dock flame shares `isTodayUnanswered` — comment corrected and rewrapped.
  - `[low]` `[patch]` With Daily open, a partner pick or nudge now sends two `refreshDailyDay` reads (App's and Daily's listener; `refreshDailyDay` is not collapsed), not the one extra streak read the Design Notes accept — result stays correct; plan fact fixed in `## Corrections`; the doubled read filed in `deferred` (the fix needs a new hook option, more than a direct correction).
  - `[low]` `[patch]` E2E test C and test A's first plain-flame check assert an absence right after the response, with no positive signal — `expectStreakSaved` now waits for the saved `daily-streak` copy before each absence check.
  - `[low]` `[patch]` `AppNavigation.flame.test.tsx`'s "no badge" check could never fail, as `renderDock` passed no `badgeCounts` — `renderDock` takes `badgeCounts`; a new test shows the badge "2" beside a filled orange flame with one svg.
- verification after patches: `tests/e2e/daily/daily-streak.spec.ts:86` failed 2 of 5 — App's new listener re-reads the day when its partner channel joins, and the partner page's `goto('/daily')` cancelled that read mid-flight, so the armed `get_daily_day` tracker saw a request with no response. Fixed by opening Daily on the partner page through the dock (`navigateTo`), which cancels nothing; the test still checks a 200 day read and everything after it. 5 of 5 then passed.

## Design Notes

- App mounts `useDailyPickListener()` rather than a new hook: it already does exactly the re-reads R4 needs. While Daily or Partner is open, their own listeners also run, so a partner's pick starts one extra streak read there (`trailingRead` collapses it into one trailing pass). Accepted: once a day per couple, and changing those page listeners would rewrite their tested behaviour for no user-visible gain.
- The dock reads the store itself, as `NotificationsBell` does, so tests drive it through the store and App needs no new prop.
- Dock icon golden example: `className={`shrink-0 ${size} ${flame ? `fill-current ${flame === 'orange' ? 'text-fire' : 'text-cold'}` : ''}`}`.

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: all green
- `npx playwright test tests/e2e/daily/daily-dock-flame.spec.ts tests/e2e/daily/daily-streak.spec.ts tests/e2e/partner/partner-streak.spec.ts tests/e2e/partner/partner-streak-offline.spec.ts tests/e2e/navigation/routing.spec.ts` (local `supabase start` running) -- expected: all pass

## Corrections

- 2026-11-30: Design Notes say a partner's pick on Daily or Partner starts "one extra streak read"; it also starts a second `refreshDailyDay` day read on Daily (for `daily_pick` and `daily_nudge`), which nothing collapses. Filed in `deferred`.

## Auto Run Result

Status: built

**Summary:** The dock's Daily icon is a filled orange flame when the server's streak says today is done and a filled blue flame while the streak is frozen; otherwise it is drawn as before (grey, no answer, unlinked, partner known to be null). `useDailyPickListener` is now also mounted once in `App`, so a partner's answer re-reads the day and the streak on every view; midnight and return-to-front re-reads were already app-wide. The chip, the Partner card tile and every week strip's missed dates draw a filled flame in their blue colours instead of a snowflake.

**Files changed:**
- `src/stores/dockDailyFlame.ts` — new rule: orange/blue/null from `coupleStreak` and the partner.
- `src/components/Navigation/AppNavigation.tsx` — Daily icon fill and colour, `data-flame` on the button.
- `src/App.tsx` — mounts `useDailyPickListener()` once.
- `src/hooks/useDailyPickListener.ts`, `src/stores/dailyUnanswered.ts` — doc comments.
- `src/components/DailyQuestion/DailyQuestion.tsx`, `src/components/PartnerView/StreakCard.tsx`, `src/components/shared/StreakWeek.tsx` — snowflake replaced by a filled flame.
- `tests/unit/stores/dockDailyFlame.test.ts`, `src/components/Navigation/__tests__/AppNavigation.flame.test.tsx`, `tests/e2e/daily/daily-dock-flame.spec.ts` — new tests.
- `DailyQuestion.streak.test.tsx`, `StreakRow.test.tsx`, `PartnerView.test.tsx` — snowflake checks now check a filled flame and no snowflake.
- `tests/e2e/daily/daily-streak.spec.ts` — the partner opens Daily through the dock (race fix above); `tests/e2e/partner/partner-streak.spec.ts` — comment.

**Review findings:** 6 low findings, all patched (one through a plan correction plus a deferred entry). No findings rejected. Deferred: 2 (the doubled day re-read on Daily; a pre-existing local failure of `realtime-recovery-after-renewal.spec.ts` DW-378-E2E-001).

**Follow-up review recommendation:** false — 0 high and 0 medium patched (6 low).

**Verification:** `npm run typecheck` exit 0; `npm run lint` exit 0; `npm run test:unit` 303 files, 5982 tests passed; the plan's Playwright command (22 tests) passed before the patches; after the patches `daily-streak.spec.ts:86` and `daily-dock-flame.spec.ts` passed 20 of 20 (repeat 5); `tests/e2e/daily`, `partner` and `navigation` 107 passed and 1 failed (`realtime-recovery-after-renewal.spec.ts:198`, which also fails with this change's mount removed; deferred); every other `tests/e2e` folder 262 passed. With the App mount commented out, the new E2E test A fails (builder's check).

**Residual risks:** the two `deferred` items above. No screenshot of the dock was taken in this run, so the filled-flame look has been checked through its CSS classes only, not by looking at the screen.
