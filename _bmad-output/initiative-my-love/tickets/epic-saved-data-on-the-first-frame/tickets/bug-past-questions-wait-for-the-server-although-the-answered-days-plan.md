---
title: 'Past questions show the saved answered days on their first frame'
type: bugfix
ticket: '6'
created: '2026-12-01'
status: done
baseline_revision: '8bb7997bda5c4c6ee89175db51ba716265bac0b9'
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
      When more than 30 saved past questions show and the reader scrolls past the 30th before a full first page answers, the list shrinks to the server's 30 under them.
    evidence: |-
      Found in story 15.6 (the exposure its plan names). The saved done days now show from the first frame, all of them (the copy has no cap and the background fill saves every older done day). A full first page replaces a list filled from the copy rather than merging with it, the rule a failed first read already used, so a reader who scrolled past the 30th saved row before the page answers sees the list cut to the server's 30 rows, paging on from there. Not measured: it needs more than 30 answered days and a slow first read. Would settle: merge by day_id and keep the saved rows older than the page's oldest once the copy is known to be complete.
    location: >-
      src/stores/slices/dailyHistorySlice.ts (showSavedHistoryStep, loadDailyHistory)
    severity: low
  - summary: >-
      partner-past-questions-offline's relink test fails often on a 409 from get_daily_day, with or without story 15.6's change.
    evidence: |-
      Seen in story 15.6's verification, 2026-12-01: run alone with --repeat-each=12 --workers=4, "a reload whose reads fail shows C's name..." failed 7 of 12 times with the change and 4 of 12 on the baseline slice and settings code, each time on the network-error monitor's "POST 409 .../rpc/get_daily_day". The test relinks throwaway A from B to C and reloads, so two Daily reads for the new pair may race on the server. Cause UNVERIFIED: the 409 body was not read. Would settle: read the 409 body in a trace and compare the two get_daily_day calls the reload makes.
    location: >-
      tests/e2e/partner/partner-past-questions-offline.spec.ts:431
    severity: low (unverified)
  - summary: >-
      After a start, a reply box's jump to a past question older than the 30 newest loses its row when the server's first page replaces the saved list.
    evidence: |-
      Found in story 15.6's follow-up review. Start-up lays every saved done day on dailyHistory (historyFromCopy true). A reply box opening /partner/history with a target finds that row in the saved list, scrolls to it and clears the target (PastQuestionsPage's target effect runs before PartnerView's loadDailyHistory). The first full server page then replaces the list with the newest 30 (kept is empty after a copy fill), so a target older than those 30 is gone and nothing scrolls back to it. Needs only more than 30 answered days and a box tapped after a fresh start; no slow read or reader scroll, so it is wider than the scroll-past-30 entry above. Same root cause as that entry: the plan's intent replaces a copy fill and never merges. Holding the target until the first read settles is no trivial fix: a target opened from the bell on Partner starts no new read, so it would never clear. Would settle: the merge that entry names (keep saved rows older than the page once the copy is complete), or a target that knows whether a first-page read is still due.
    location: >-
      src/stores/slices/dailyHistorySlice.ts (loadDailyHistory, historyFromCopy); src/components/PartnerView/PastQuestionsPage.tsx:149-160
    severity: medium
---

<intent-contract>

## Intent

**Problem:** `loadDailyHistory` asks the server first and reads the saved `daily-days` copy only when that read fails, and nothing puts the saved days in the store at start-up, so Partner's Past questions card pops in late and `/partner/history` shows "Loading your past questions..." on every visit and reload, although the answered days are saved on the device.

**Approach:** Follow the epic's start-up pattern (stories 15.3 to 15.5): a new `showSavedDailyHistory()` lays the current partner's saved done days on `dailyHistory` (over `null` only, marked as filled from the copy, `dailyHistoryEnd` true) and `initializeApp` awaits it beside `showSavedStreak()`, so every way in has the days before its first frame; `loadDailyHistory` shows the same saved days first over `null` (as the streak read does), then the server's first page replaces them as it already replaces a copy fill.

## Boundaries & Constraints

**Always:** Saved days come only through `readSavedDailyHistory(userId, await shownPartnerId(get, userId))`, so the partner filter (untagged and other-partner entries hidden once a partner is known) stays exactly today's. Every write after an `await` re-checks session, `authSessionVersion` and `pairGeneration`, and writes only while `dailyHistory === null`. A list laid from the copy sets the slice's `historyFromCopy = true`, so the next successful first page replaces it (never merges). Nothing saved: no write, so the page's loading card stays as today. Every test seeding dates calls `waitClearOfDailyTurns(testInfo)` first; E2E imports from `tests/support/merged-fixtures.ts`; read globs from `tests/support/helpers/reads.ts`; no fixed `setTimeout` waits; no test file past 1,000 lines.

**Never:** Change `services/dailyDaysCopy.ts` (how days are saved, merged or tagged), the paging in `loadMoreDailyHistory`/`appendSavedOlder`/`fillCopyInBackground`, or the "Same pick on …" summary. No new local-copy kind, no new store field, no `registerLocalCopy` refresher. Do not touch Home's events line (15.7) or Settings › Profile (15.8). Do not edit the ticket file.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Saved, server slow | copy holds 3 done days for partner B; reload or dock tap | card / page show the 3 rows from frame 1; server page then replaces them | No error expected |
| Saved, server fails | same, `get_daily_history` aborted | rows from frame 1; online failure adds today's error box under the rows | error set, rows kept |
| Server adds/changes a day | saved rows shown, server answers a new date and a date with a new `day_id` | list becomes the server's rows; copy saves them (old `day_id` for that date dropped) | No error expected |
| Earlier pairing | copy holds A-B days, partner now C | no A-B row at any frame | No error expected |
| Nothing saved | copy empty | page shows "Loading your past questions..." until the server answers | as today |
| Late save after answer | server page lands before the saved read resolves | saved read writes nothing (field not `null`) | No error expected |
| Session or pair change | sign-out / relink while the saved read runs | nothing written | No error expected |

</intent-contract>

## Code Map

- `src/stores/slices/dailyHistorySlice.ts` -- `loadDailyHistory` (199-279): server first; failure path 264-273 fills from the copy only when `dailyHistory === null`. Closure flags `historySeq`, `historyFromCopy`, `pairGeneration`. Header comment 1-47 describes the order and must be updated.
- `src/stores/slices/dailyStreakSlice.ts:136-148, 214-226` -- template: `showSavedStreakStep` (shared by the read and `showSavedStreak`) and the public `showSavedStreak` that catches and logs.
- `src/stores/dailyPartnerIds.ts:13` -- `shownPartnerId`, the partner the saved days are shown for.
- `src/services/dailyDaysCopy.ts:146` -- `readSavedDailyHistory` (read-only; reuse).
- `src/stores/slices/settingsSlice.ts:18-22, 140-161` -- `initializeApp`'s `Promise.all` of `showSaved*` before the start-up screen clears; comments list each.
- `src/components/PartnerView/PartnerView.tsx:20-29, 82-97, 218` -- comments say the history "shows no copy first"; the card renders when `dailyHistory` has rows.
- `src/components/PartnerView/PastQuestionsPage.tsx:14-18, 250-260` -- loading card when no row and loading/`null`; comment update only.
- `src/components/PartnerView/PastQuestionsCard.tsx` -- test ids `partner-past-questions`, `partner-past-questions-see-all`, `partner-past-question-text`.
- `tests/unit/stores/savedDailyDayAndStreak.test.ts` -- composed-store tests of `showSavedDailyDay`/`showSavedStreak` with fake-indexeddb; model for new unit tests. `tests/unit/stores/dailyHistoryFixture.ts`, `dailyHistorySlice.copy.test.ts` (566 lines) hold history fixtures.
- `tests/unit/stores/settingsSlice.initializeApp.test.ts:45-54, 100-110` -- mocks every `showSaved*`; add the new one.
- `tests/e2e/navigation/views-first-frame.spec.ts` -- story 15.3's way-in recordings (dock tap, reload with `startFramesOnNextLoad`, screenshot of the first frame); copy its structure.
- `tests/support/helpers/first-frames.ts` -- `installFirstFrames(page, { watch })`, `startFrames`, `stopRecording`; `Frame.present` reports watched test ids.
- `tests/e2e/partner/partner-past-questions-offline.spec.ts` -- seeding (`seedPairDays`, `clearPairDays`), `abortReads(page, DAILY_HISTORY_READ)`, throwaway relink for earlier-pairing checks (its tests 4 and 5).

## Tasks & Acceptance

**Execution:**
- [x] `src/stores/slices/dailyHistorySlice.ts` -- add `showSavedDailyHistory(): Promise<void>` to the interface and a private `showSavedHistoryStep(userId, isCurrent)` (shownPartnerId → readSavedDailyHistory → if current, `dailyHistory === null` and rows: `set({ dailyHistory: saved, dailyHistoryEnd: true })`, `historyFromCopy = true`); call the step at the start of `loadDailyHistory` after `dailyHistoryLoading: true` (guarded by `isCurrent`), and use it for the failure path's "nothing shown" fill; public method keyed on session + `pairGeneration`, catches and logs; update the header comment -- one saved read used by start-up, the read and the failure path.
- [x] `src/stores/slices/settingsSlice.ts` -- add `get().showSavedDailyHistory()` to `initializeApp`'s `Promise.all` and to both comments -- a reload onto Partner or Past questions has the days before the start-up screen ends.
- [x] `src/components/PartnerView/PartnerView.tsx`, `src/components/PartnerView/PastQuestionsPage.tsx` -- comments only: the saved days show first -- keep the docs true.
- [x] `tests/unit/stores/` (new `savedDailyHistory.test.ts`, composed store, fake-indexeddb) -- `showSavedDailyHistory` lays the current partner's done days over `null`; writes nothing over a server answer, with nothing saved, after sign-out, or after a pair reset; hides another partner's entries; `loadDailyHistory` shows saved rows before its fetch resolves, and a full server page then replaces them with `dailyHistoryEnd` false; a failed fetch keeps them. Each must fail with the slice change reverted.
- [x] `tests/unit/stores/settingsSlice.initializeApp.test.ts` -- mock and assert `showSavedDailyHistory` is awaited before the start-up screen clears, as the others are.
- [x] `tests/e2e/partner/partner-past-questions-first-frame.spec.ts` (new) -- fixture seeds the worker pair's done days (clear before and at teardown), visits Partner online once so `daily-days` holds them, then installs the recorder watching `partner-past-questions`, `partner-history-row`, `partner-history-loading`, `partner-history-empty`, `partner-view`, `home-view`. Ways in, each under (a) a held `DAILY_HISTORY_READ` (route held until released) and (b) `abortReads`: dock tap to Partner; See all from the card; reload on `/partner`; reload on `/partner/history`. From the action (reload: first frame with the dock) every frame is the previous screen or the card/page with the saved rows; none has `partner-history-loading`, `partner-history-empty`, or Partner without the card; `page.screenshot()` into `testInfo.outputPath()` of the first frame showing the card and the page. AC2: with saved rows shown and the read held, the server gets a new date and a date re-seeded under a new `day_id`; on release the rows match the server and the saved copy holds the new `day_id`s and not the dropped one. AC3: throwaway relink (as offline spec test 5) and a recording over the reload: no frame shows a question text from the earlier pair. AC4: with the `daily-days` copy deleted and the read held, the page shows the loading card until release, then the rows.

**Acceptance Criteria:**
- Given answered days saved on the device, when Partner opens from the dock, Past questions opens from its card, or either is reloaded, with the server slow or failing, then every frame from the action shows the previous screen or the saved days, never "Loading your past questions..." or Partner without its card.
- Given the saved days shown, when the server answers with a new or changed day, then the list shows the server's days and the device saves them.
- Given saved days from an earlier pairing, when Partner and Past questions open, then no frame shows such a day.
- Given no saved days, when Past questions opens, then it shows the loading card until the server answers.
- Given the first-frame and AC2 checks, when run against `baseline_revision`'s slice and settings code, then they fail; the AC3 and AC4 checks are guards that pass on both.

## Implementation Notes

- Deviation: `loadDailyHistory` starts the saved read beside its server read (`void showSavedHistoryStep(...)`) instead of awaiting it first. Awaiting it first let a superseded older call return before fetching, which broke two existing overlap tests. The step still writes only over `null`, so an answer that lands first wins and a saved fill that lands first is replaced.
- `tests/e2e/notes/love-notes-reply-open.spec.ts`: the offline-reload test asserted the premise `dailyHistory` is `null` after the reload, so the offline read filled it from the copy. Start-up now lays the saved days on the list, so that state is no longer reached on a reload; the premise now asserts the list holds the box's `day_id`. The rest of the test (the box opens its row from the saved history) is unchanged. The `null`-then-fill path is still covered by the unit tests of the failure path.
- New files: `tests/unit/stores/savedDailyHistory.test.ts` (16 tests; 13 fail with the slice and settings change reverted) and `tests/e2e/partner/partner-past-questions-first-frame.spec.ts` (11 tests; 8 fail on the baseline: every held-read way, three aborted-read ways and AC2. "See all, aborted" passes on the baseline because the old failure fill already reached the page before the tap; the relink and nothing-saved guards pass on both, as planned).
- Residual risks filed in `deferred`: the scroll-past-30 shrink the plan names, and a pre-existing flake in the offline relink test.

## Plan Change Log

## Review Triage Log

### 2026-12-01 — Review pass
- verdicts: 6 findings — high 0, medium 3, low 3, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` The nothing-saved e2e test reloads onto /partner, whose un-intercepted history read can write the 3 days back into `daily-days` after the delete — fixed: the test now opens Home with Daily's read aborted, forgets the copy there, then holds the history read and opens /partner/history; comment corrected (10/10 repeated runs green).
  - `[medium]` `[patch]` Unit test "replaces the saved days with a full server page" settled the fetch before the saved read, so it passed with the change reverted and left the copy-fill replacement untested — fixed: the fetch is held, the test waits for the saved rows, then settles a full page and asserts the list equals it and `dailyHistoryEnd` is false; fails with the slice reverted and with `historyFromCopy = true` removed.
  - `[medium]` `[patch]` "See all, history read aborted" passed on the baseline (the old failure fill put the card up before the tap), against AC5 and AGENTS' fail-when-reverted rule — fixed: the See all way records Partner's own load (`startFramesOnNextLoad` before `goto('/partner')`) and checks it with the reload-on-Partner rule before recording the tap; both See all variants now fail on the baseline.
  - `[low]` `[patch]` `showSavedHistoryStep` read and parsed the whole uncapped copy on every `loadDailyHistory` even with the list already filled — fixed: early return before `shownPartnerId`/`readSavedDailyHistory` when `dailyHistory` is non-null; the post-read check stays.
  - `[low]` `[patch]` Comments in `dailyHistorySlice.ts` (the `historyFromCopy` note, the `dailyHistory` interface doc, the header on the un-awaited saved read) still described the old behaviour — fixed: all three updated.
  - `[low]` `[patch]` `deleteSavedDays` duplicated `forgetSavedThread` without its `local-copies` guard, against AGENTS' shared-helper rule — fixed: `forgetSavedCopy(page, kind)` added to `tests/support/helpers/local-copy.ts` with the guard, `forgetSavedThread` calls it, the spec uses it.

### 2026-12-01 — Review pass (follow-up)
- verdicts: 6 findings — high 0, medium 3, low 2, false 1, maybe-false 0
- findings:
  - `[medium]` `[defer]` After a start, a reply box's jump to a past question older than the 30 newest loses its row when the full first page replaces the saved list — real: `PastQuestionsPage`'s target effect (149-160) finds the row in the saved list, scrolls and clears the target before `PartnerView` starts `loadDailyHistory`, and a full page over a copy fill keeps nothing older (`kept` is empty). Same root cause as the deferred scroll-past-30 exposure, and the intent contract fixes "replaces it (never merges)", which excludes the merge fix; holding the target until the first read settles is no trivial patch (a bell target opened on Partner starts no new read and would never clear). Filed as a new medium `deferred` item naming this wider trigger; the existing ledger entry is left as it is.
  - `[medium]` `[patch]` `SavedDay`, `savedDays`, `savedDoneCount` and `link` in the new first-frame spec copy the offline spec's local helpers, against AGENTS' shared-helper rule — fixed: `savedDailyDays`/`savedDoneDayCount` (and `SavedDailyDay`) moved to `tests/support/helpers/local-copy.ts`, `linkThrowaways` to `tests/support/helpers/throwaway-account.ts`; both specs import them and their local copies are gone.
  - `[medium]` `[patch]` The two "keeps the saved days when the read fails / is refused offline" unit tests rejected the fetch at once, so the old failure-path fill made them pass with the slice reverted — fixed: both hold the fetch, wait for the saved rows, then reject, keeping their assertions (rows, error message, offline flag); both fail on `baseline_revision`'s slice. The immediate-reject fill with nothing shown stays covered by `dailyHistorySlice.copy.test.ts` ("offline with nothing shown, fills the list…" and the tests after it).
  - `[false]` `[reject]` Eight guard tests pass with a no-op `showSavedDailyHistory`, and "shows no earlier pairing's saved day" relies on the load's saved read finishing first — each guard test uses the same seed as "lays the current partner's saved done days over nothing", which a no-op fails, and each fails when its guard is removed; all 16 tests fail on `baseline_revision`'s slice and settings code. The ordering note is an assumption the test states, and the partner filter it guards is checked directly by "hides another partner's and untagged days" and by the E2E relink test.
  - `[low]` `[patch]` `reloadFromCopyThenOffline`'s comment in `love-notes-reply-open.spec.ts` still said the list is null when the offline tap fills it — fixed: it now says the list holds the saved days start-up laid on it.
  - `[low]` `[patch]` Seven changed lines passed 100 columns (one in the slice header comment, six in the first-frame spec) — fixed: rewrapped by hand; the AC2 test's title is shortened to "the server's new and re-seeded dates replace the saved rows and are saved".

## Design Notes

One step, three callers, mirroring `showSavedStreakStep`:

```ts
const showSavedHistoryStep = async (userId: string, isCurrent: () => boolean) => {
  const partnerId = await shownPartnerId(get, userId);
  if (!isCurrent()) return;
  const saved = await readSavedDailyHistory(userId, partnerId);
  if (!isCurrent() || get().dailyHistory !== null || saved.length === 0) return;
  historyFromCopy = true;
  set({ dailyHistory: saved, dailyHistoryEnd: true });
};
```

`dailyHistoryEnd: true` while the copy is shown keeps the sentinel from paging a list whose tail may have gaps; the server's full first page sets it back to false (`kept` is empty because `historyFromCopy`). Replacing rather than merging is today's rule for a copy fill and is kept.

Exposure (residual risk, file as `deferred` at finalize): when more than 30 saved rows show and the reader scrolls past the 30th before a full first page answers, the list shrinks to the server's 30 under them and pages on. Measure nothing; record it.

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: all pass
- `npx playwright test tests/e2e/partner/ tests/e2e/navigation/views-first-frame.spec.ts tests/e2e/notes/love-notes-reply-open.spec.ts` -- expected: all pass (local stack running)

**Manual checks (if no CLI):**
- Open every screenshot the new spec saves under `test-results/` and confirm each shows the card or the page with the saved rows and no loading card.

## Auto Run Result

Status: built

**Summary:** Follow-up review of story 15.6 (Partner's Past questions card and page show the current partner's saved answered days on their first frame). The fix itself is unchanged; this pass moved copied test helpers into shared files, made two unit tests prove the new behaviour, fixed a stale comment and long lines, and filed one deferred defect.

**Files changed this pass:**
- `tests/support/helpers/local-copy.ts` -- `SavedDailyDay`, `savedDailyDays`, `savedDoneDayCount` (moved from two specs).
- `tests/support/helpers/throwaway-account.ts` -- `linkThrowaways` (moved from two specs).
- `tests/e2e/partner/partner-past-questions-first-frame.spec.ts` -- imports the shared helpers; long lines rewrapped; AC2 title shortened.
- `tests/e2e/partner/partner-past-questions-offline.spec.ts` -- imports the shared helpers; local copies and an unused import removed.
- `tests/unit/stores/savedDailyHistory.test.ts` -- the two failure tests hold the fetch until the saved rows show.
- `tests/e2e/notes/love-notes-reply-open.spec.ts` -- stale comment corrected.
- `src/stores/slices/dailyHistorySlice.ts` -- header comment rewrapped (comment only).

**Review findings:** 6 findings. Patched 4 (medium 2, low 2). Deferred 1 (medium: the reply-box jump past the 30 newest is lost when the first page replaces the saved list). Rejected 1 (`false`: the guard tests share the positive test's seed and fail when their guard is removed; all 16 fail on the baseline).

**Follow-up review recommendation:** false. Follow-up pass; patched high 0, medium 2, low 2.

**Verification:**
- `npm run typecheck` -- exit 0. `npm run lint` -- exit 0 (after removing an unused `Page` import the helper move left).
- `npm run test:unit` -- 320 files, 6193 tests, 0 failures.
- `tests/unit/stores/savedDailyHistory.test.ts` against `baseline_revision`'s `dailyHistorySlice.ts` and `settingsSlice.ts`: 16 of 16 fail; on the change: 16 pass.
- `npx playwright test tests/e2e/partner/ tests/e2e/navigation/views-first-frame.spec.ts tests/e2e/notes/love-notes-reply-open.spec.ts` -- 53 passed, 1 failed: `partner-past-questions-offline.spec.ts` "after a relink, a reload whose reads fail…", on the network monitor's `POST 409 /rpc/get_daily_day`; rerun 3 times, 1 failed the same way. That is the relink flake already in `deferred`.

**Residual risks:** the scroll-past-30 shrink, its wider reply-box trigger, and the relink 409 flake (all in `deferred`); DW-634's Love Notes Back flake stays open.

## Corrections

- 2026-12-01: Implementation Notes say 13 of the 16 tests in `tests/unit/stores/savedDailyHistory.test.ts` fail with the slice and settings change reverted. After the follow-up review rewrote the two failure tests, all 16 fail on `baseline_revision`'s `dailyHistorySlice.ts` and `settingsSlice.ts`.
