---
title: 'Settings date tests check dates they seeded themselves'
type: bugfix
ticket: '2'
created: '2026-12-03'
status: done
baseline_revision: '69532fc67afacdf715c69f2de71715af748ce3af'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context:
  - _bmad-output/test-artifacts/test-review/verified-findings-2026-12-02.md
warnings: [oversized]
deferred:
  - summary: >-
      A seeded Settings date can still leave a bell reminder on the pool pair when a test holds it across 9:00 on a reminder day.
    evidence: |-
      seedPairDates (tests/support/helpers/pair-dates.ts) stamps each seeded date's updated_at with the seed instant, so
      the local stack's date-reminder-lines job (every 5 minutes) passes over it: plan_date_reminder_lines keeps a line
      only when its 9:00 moment is at or after the date's changed_at
      (supabase/migrations/20261129030000_server_date_reminder_lines.sql:202). One window is left: a test that seeds
      before 9:00:00 in the account's stored zone and still holds the date when the job's 9:00 tick runs, on one of the
      days the fixed dates have a line (own birthday 4 Apr: 4-5 Mar, 28-29 Mar, 3-5 Apr; partner birthday 23 Nov:
      23-24 Oct, 16-17 Nov, 22-24 Nov; the start date 15 Jun and wedding date 18 Sep the same way when the pair's
      couple_settings row already existed). The job then inserts notifications rows of kind date_reminder and
      date_reminder_lines_written rows for both partners; teardown restores only the seeded columns and the row audit
      does not count notifications (tests/support/helpers/row-audit.ts), so they stay on the pair. The two tests hold
      their dates for about 3 seconds, so this is about one run in a million; not reproduced. A full fix would wait
      clear of 9:00 in the pair's stored zone before seeding, or delete the pair's date_reminder rows at teardown.
      Filed rather than fixed because either adds a guard for a state not shown to occur.
    location: >-
      tests/support/helpers/pair-dates.ts
    severity: low
---

<intent-contract>

## Intent

**Traces:** E17-REQ-04, E17-REQ-05, E17-REQ-06, E17-REQ-17, INV-1, INV-2, INV-3, INV-5, INV-6

**Problem:** Two Settings browser tests (findings 19 to 22 of section B) expect whatever couple dates and birthdays earlier tests left on the worker's pair. On a clean run every row reads "Not set", so the tests pass even when the page cannot show or format a stored date.

**Approach:** Each test seeds the dates it expects on its own pair before sign-in, asserts each row's literal text, and puts the rows back as they were at teardown, pass or fail.

## Boundaries & Constraints

**Always:**
- INV-1: change only test files, test support files and ticket files.
- INV-2: a needed change outside those files goes to the deferred-work ledger, not into the diff.
- INV-3: each changed test fails while the behaviour it names is broken; one red run per break, recorded below.
- INV-5: every check the old assertions made stays (anchored row text, read-only row, the reads' answers, the partner's name).
- INV-6: no changed test file passes 1,000 lines or waits on a fixed `setTimeout`.
- Seeded rows belong to the worker's own pool pair (`resolveOwnPair`); teardown runs through the `cleanup` fixture so it runs on a failure or timeout too.
- A break made for a proof is temporary: `git status --short src` is empty before the commit.

**Never:**
- No app code change, no migration, no stack reset (the local stack is shared).
- No write to another pair's rows, a partner link or a password.
- No change to the Wedding reload test of `date-pages.spec.ts` (findings 76 and 77 belong to story 17.3).
- No new tests; no change to `birthdays-wedding.spec.ts` or `birthdays-wedding-offline.spec.ts`.
- No `prettier --write`; match the surrounding style by hand, 100 columns.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E17-REQ-04, E17-REQ-05 (B19) | Partner birthday page | Partner's `users.birthday` seeded `1996-11-23` before sign-in | Date row text matches `/^Date23 Nov$/` | A failed seed write throws before sign-in |
| E17-REQ-04, E17-REQ-05 (B20) | Dates list, Together since | `relationship_start` seeded `2019-06-15T12:00:00Z` | Row's accessible name is `Together since, 15 Jun 2019` | same |
| E17-REQ-04, E17-REQ-05 (B21) | Dates list, Wedding | `wedding_date` seeded `2021-09-18` | Row's accessible name is `Wedding, 18 Sep 2021` | same |
| E17-REQ-04, E17-REQ-05 (B22) | Dates list, Birthdays | Own birthday `1994-04-04`, partner's `1996-11-23` | `You, 4 Apr` and `<partner name>, 23 Nov` | same |
| E17-REQ-06 | Teardown, pass or fail | Rows had prior values (null on a clean stack), or no `couple_settings` row | Each seeded column holds its prior value; a `couple_settings` row the test created is deleted | A failed restore fails the test under its label |
| INV-3 | App made unable to show a stored date | One temporary break per row kind | The test fails at that row's assertion | Break reverted in the same step |

</intent-contract>

## Code Map

- `tests/e2e/settings/date-pages.spec.ts` -- first test (lines 35-79): line 62 derives `shown` from the partner read, so it follows leftover state. Header lines 12-14 say "Seeds nothing and writes nothing". `dayMonth` and `localDateFromIso` imports are used only at line 62.
- `tests/e2e/settings/dates-list.spec.ts` -- first test (lines 61-130): lines 97-112 derive Together since, Wedding and both birthdays from the three reads. `listDate` and `localDateFromIso` stay in use for the event rows; `dayMonth` is used only at line 101. Header lines 11-13 describe seeding.
- `tests/support/helpers/events.ts` -- `resolveOwnPair(supabaseAdmin)` gives `{ userId, partnerId }` for the worker's slot.
- `tests/support/factories/daily-question.ts:302` -- `orderedPair(pair)` gives `[user_a, user_b]`; reuse it.
- `tests/support/helpers/teardown.ts` -- `deferCoupleRowRemovalIfNew(supabaseAdmin, cleanup, userId, partnerId)`: call before the first write so the delete of a row the test created runs last.
- `tests/support/fixtures/cleanup.ts` -- `cleanup.defer(label, fn)`: last in, first out; defer the restore before the writes.
- `tests/e2e/offline/birthdays-wedding-offline.spec.ts:38-78` -- the write shape to follow (`users` update by id; `couple_settings` upsert `onConflict: 'user_a,user_b'` sending only the seeded columns). Its reset writes null; this story restores prior values instead.
- `src/components/Settings/DatePages.tsx:297` -- partner birthday row, `yearlyValue(partner.birthday)` (read only; break site for B19).
- `src/components/Settings/DatesPage.tsx:240,248,260,269` -- the four list rows (read only; break sites for B20 to B22).
- `src/components/Settings/settingsFields.ts:48-73` -- `formatDayMonth` gives `4 Apr`; `formatListDate` gives `3 Feb 2022` for a year other than the current one.

## Tasks & Acceptance

**Execution:**
- [x] `tests/support/helpers/pair-dates.ts` -- new helper `seedPairDates(supabaseAdmin, cleanup, dates)` taking any of `ownBirthday`, `partnerBirthday`, `relationshipStart`, `weddingDate`: resolve the pair, read the prior value of each column it will write, call `deferCoupleRowRemovalIfNew` when a couple date is seeded, defer one restore of those prior values (an update, never an upsert), then write and throw on any error; return the pair ids -- one seeding and restore path for both specs.
- [x] `tests/e2e/settings/date-pages.spec.ts` -- first test: add `cleanup`, seed the partner's birthday `1996-11-23` before `openSettingsFromHome`, assert the partner read answered that birthday, replace line 62-63 with the anchored literal `/^Date23 Nov$/`, drop the two unused imports; rewrite the header's "Seeds nothing" paragraph to say what is seeded and restored -- findings 19.
- [x] `tests/e2e/settings/dates-list.spec.ts` -- first test: add `cleanup`, seed all four dates before sign-in, assert the three reads answered them (the start date compared as an instant), replace lines 97-112's computed values with the four literal strings, drop the unused `dayMonth` import; add the seeding and restore to the header -- findings 20, 21, 22.
- [x] Proof runs -- record under Implementation Notes: the row read before and after the spec, one red run for each of the five breaks in Design Notes, and the green run with app code restored.

**Acceptance Criteria:**
- E17-REQ-04: WHEN the partner-birthday test starts, the test shall write the partner's birthday before the page signs in.
- E17-REQ-04: WHEN the dates-list test starts, the test shall write the start date, the wedding date and both birthdays for its worker's pair before the page signs in.
- E17-REQ-05: Each of the two tests shall assert string literals for the dates it seeded, with no value computed from a response or a format helper.
- E17-REQ-05: The seeded start date and wedding date shall fall in fixed years before 2026.
- E17-REQ-06: WHEN either test ends, pass or fail, each seeded column on the pair shall hold the value it held before the test.
- INV-3: IF a row's stored date cannot be shown, THEN the test that names that row shall fail.
- INV-5: The rewritten assertions shall keep the anchored row text, the read-only checks, the partner-name check and the tie between each read's answer and the row.
- E17-REQ-17: IF a finding no longer holds in the current code, THEN the evidence shall be recorded here and the test left unchanged. (At planning all four hold: lines 62 and 98-112 still follow the reads.)
- WHEN the header of `date-pages.spec.ts` is read, it shall say what the test seeds and restores.

## Implementation Notes

Read at `69532fc6`: `date-pages.spec.ts:62` and `dates-list.spec.ts:98-112` still took their expected text from the reads' answers, so findings 19 to 22 all hold and E17-REQ-17 applies to none.

**Helper.** `tests/support/helpers/pair-dates.ts` exports `seedPairDates(supabaseAdmin, cleanup, dates)` and the `PairDates` type. In order: `resolveOwnPair`; one read of each `users.birthday` it will write and, when a couple date is seeded, one read of the pair's `couple_settings` row (`maybeSingle`, so no row reads as null); `deferCoupleRowRemovalIfNew`; one deferred restore, labelled "put the pair's seeded dates back as they were", which updates each seeded column to the value read (an update, never an upsert) and attempts every write before it reports a failure; then the writes. A `users` write that changes any number of rows other than one throws, on the seed and on the restore, because a filter that matches nothing answers no error. The couple restore checks only the error: after a seed that failed before its upsert there is no row to update. A key left out of `dates` is neither read, written nor restored.

**Specs.** Both tests take `cleanup` and call the helper as their first step, before the reads are armed and before `openSettingsFromHome` signs in (E17-REQ-04).
- `date-pages.spec.ts`, first test: seeds the partner's birthday `1996-11-23`; asserts the partner read answered it (line 54) and the row text `/^Date23 Nov$/` (line 68). The `dayMonth`, `localDateFromIso` and `resolveOwnPair` imports are gone: the pair ids now come from the helper, so the third had no use left either. The header says what the test seeds and that teardown puts it back.
- `dates-list.spec.ts`, first test: seeds `1994-04-04`, `1996-11-23`, `2019-06-15T12:00:00Z` and `2021-09-18`; asserts the three reads answered them (lines 101-104, the start date through `Date.parse` on both sides) and the four literals `Together since, 15 Jun 2019`, `Wedding, 18 Sep 2021`, `You, 4 Apr` and `<partner name>, 23 Nov` (lines 117-128). The `dayMonth` import is gone; `listDate`, `localDateFromIso` and `resolveOwnPair` stay for the event rows and the `seed` helper.
- INV-5: the anchored row text, the read-only checks (`button, svg` count 0, no `settings-date-row`), the footnote, the partner-name check and the heading and count checks are unchanged. The tie between a read and its row is now two literal checks, one on the read's answer and one on the row, in place of a row text built from the answer. Nothing else in either file changed; the Wedding reload test is as it was.
- No expected value is computed from a response or a format helper (E17-REQ-05). The partner's name still comes from the partner read, as before; it is not a date.

**Rows before and after (E17-REQ-06).** Read from the local database with `psql`, by pool slot, no addresses. Before the first run, after the green run of both specs, after the five red runs and after the last green run, all ten pool pairs (slots 0 to 9) read the same:

`own birthday null | partner birthday null | couple row none | relationship_start null | wedding_date null`

So a `couple_settings` row the test created is deleted and both birthdays are null again, on a pass and on a failure.

A clean stack never runs the branch that puts back a value that was already there, so it was proven once with a scratch spec (two serial tests on one worker, deleted after its run, never committed): the first wrote `1990-01-02`, `1991-03-04`, `2015-05-05T12:00:00Z` and `2017-07-07` onto its own pair, called `seedPairDates` with the four dates above and read the seeded values back; the second, after the first's teardown, read the four earlier values and the row still there, then cleared them. `2 passed`.

**Red runs (INV-3).** Each break was made alone, the one test run with `npx playwright test <spec> --project=chromium -g <title>`, and the file restored with `git checkout`; `git status --short src` was empty after each.

| Break | Change | Failed at | Expected | Received |
| --- | --- | --- | --- | --- |
| B19 | `DatePages.tsx:297` `yearlyValue(null)` | `date-pages.spec.ts:68` | `/^Date23 Nov$/` | `DateNot set` |
| B20 | `DatesPage.tsx:240` `null` for `start` | `dates-list.spec.ts:117` | `Together since, 15 Jun 2019` | `Together since, Not set` |
| B21 | `DatesPage.tsx:248` `null` for `wedding` | `dates-list.spec.ts:120` | `Wedding, 18 Sep 2021` | `Wedding, Not set` |
| B22 own | `DatesPage.tsx:260` `yearlyValue(null)` | `dates-list.spec.ts:127` | `You, 4 Apr` | `You, Not set` |
| B22 partner | `DatesPage.tsx:269` `yearlyValue(null)` | `dates-list.spec.ts:128` | `<partner name>, 23 Nov` | `<partner name>, Not set` |

Each run ended `1 failed`. The old tests were not run against these breaks; on this stack every seeded column was null before the change, which is the state in which the old assertions expected `Not set`.

**Green runs, app code restored.**
- `npx playwright test tests/e2e/settings/date-pages.spec.ts tests/e2e/settings/dates-list.spec.ts`: `7 passed`, 4 workers, and the row audit reported no leftover rows.
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:unit`: exit 0, 337 files and 6,488 tests passed. `npx knip`: exit 0.
- `git status --short src`: empty.
- Sizes: `date-pages.spec.ts` 142 lines, `dates-list.spec.ts` 233, `pair-dates.ts` 138; none waits on a `setTimeout` (INV-6).

Nothing was needed outside test files, test support files and this plan, so nothing went to the deferred-work ledger (INV-1, INV-2).

**Review patch, 2026-12-03 (applied by the parent session).** The reviewer found that a seeded date read as long-standing to the local stack's `date-reminder-lines` job, because the seed left `updated_at` alone and no trigger keeps that column. Confirmed read-only on the local database: `plan_date_reminder_lines` with the partner birthday `1996-11-23`, an old `changed_at` and the day `2027-11-22` answers `Tomorrow: Jessie turns 31`; with `changed_at` after that day's 9:00 it answers no line. `seedPairDates` now sends `updated_at` (the seed instant) with each write, as the app's own saves do (`profileService.ts:127`, `coupleSettingsService.ts:108,146`), reads the earlier `updated_at` with the earlier dates and puts it back in the same restore. No assertion changed, so the five red runs above stand.
- After the patch: the two specs `7 passed` twice, the row audit clean both times; `npm run typecheck` and `npm run lint` exit 0; every `users.birthday` null and no `couple_settings` row after each run. `pair-dates.ts` is now 156 lines.
- `users.updated_at` is not a value a run leaves alone: ten pool rows carry a new one after every run of these specs, with or without this change (global setup and sign-in write it), so the before and after reads compare birthdays and couple rows, not that column.
- Exposure left: a test that seeds before 9:00:00 in the account's zone and still holds the date at the job's 9:00 tick on a reminder day. Filed in `deferred`.

## Plan Change Log

## Review Triage Log

### 2026-12-03 — Review pass
- verdicts: 1 findings — high 0, medium 0, low 1, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` `tests/support/helpers/pair-dates.ts` seed writes: a seeded birthday or couple date left `updated_at` alone, so the `date-reminder-lines` job could write the pair a bell reminder that teardown never removes, on the days around each fixed date — real: `plan_date_reminder_lines` (`20261129030000_server_date_reminder_lines.sql:202`) drops a line only when the date changed after its 9:00, no trigger keeps `users.updated_at`, and the planner called read-only on the local database answered `Tomorrow: Jessie turns 31` for the seeded birthday with an old stamp and no line with a stamp at seed time. Patched as a direct correction: the seed sends `updated_at` as the app's saves do and the restore puts the earlier one back. The one window left (a 9:00 tick while the date is held) is in `deferred`.
- Lint suppressions added by the diff: none (`grep -c eslint-disable` on the diff is 0).
- Rewritten or removed assertions, each checked against "keep everything the old one checked":
  - `date-pages.spec.ts` row text: `new RegExp('^Date' + shown + '$')`, with `shown` built from the partner read, became `/^Date23 Nov$/` plus `expect(partner?.birthday).toBe('1996-11-23')`. Same anchoring and row; the `Not set` branch is dropped on purpose (finding 19: it was the branch that hid a broken page).
  - `dates-list.spec.ts` Together since, Wedding, You and partner rows: accessible names built from the three reads became four literals plus four checks that the reads answered the seeded values. Same locators and matcher; the `Not set` branches are dropped on purpose (findings 20 to 22).
  - Nothing else was rewritten or removed; the read-only, footnote, heading, count and event-row checks are unchanged.

## Design Notes

Seeded values are fixed so the literal text never changes: the start date is noon UTC, which is the same calendar day in every zone from UTC-12 to UTC+11, and both couple dates are in past years, so the list writes them with a year (`15 Jun 2019`, `18 Sep 2021`) whatever the current year is. Birthdays have no year in the list.

The restore puts back prior values rather than null: the story says "back as they were", and a leftover another spec's failed run left is not this test's to clear. `birthdays-wedding.spec.ts` and `birthdays-wedding-offline.spec.ts` keep their own local reset helpers, which write null and never touch the start date; they are a different job and are left alone.

Breaks for INV-3, one at a time, each reverted before the next:

| Break | Site | Test that must go red |
|---|---|---|
| B19 | `DatePages.tsx:297` pass `null` to `yearlyValue` | date-pages, partner birthday |
| B20 | `DatesPage.tsx:240` pass `null` for `start` | dates-list, first test |
| B21 | `DatesPage.tsx:248` pass `null` for `wedding` | dates-list, first test |
| B22 own | `DatesPage.tsx:260` pass `null` to `yearlyValue` | dates-list, first test |
| B22 partner | `DatesPage.tsx:269` pass `null` to `yearlyValue` | dates-list, first test |

## Verification

**Commands:**
- `npx playwright test tests/e2e/settings/date-pages.spec.ts tests/e2e/settings/dates-list.spec.ts` -- expected: all pass on the local stack (`supabase start` running).
- `npm run typecheck` -- expected: exit 0.
- `npm run lint` -- expected: exit 0.
- `npm run test:unit` -- expected: exit 0.
- `git status --short src` -- expected: empty (no break left behind).

**Manual checks (if no CLI):**
- Read `users.birthday` for the worker's pair and its `couple_settings` row on the local database before the spec and after it; the two reads match. Record them without email addresses.

## Auto Run Result

Status: built

**Summary.** The partner-birthday test of `date-pages.spec.ts` and the linked-account test of `dates-list.spec.ts` now seed the dates they check on the worker's own pair before sign-in, assert each row's literal text (`Date23 Nov`; `Together since, 15 Jun 2019`, `Wedding, 18 Sep 2021`, `You, 4 Apr`, `<partner name>, 23 Nov`), and put the rows back at teardown, pass or fail. Findings 19 to 22 of section B all held and are all fixed; E17-REQ-17 applied to none.

**Files changed.**
- `tests/support/helpers/pair-dates.ts` -- new: `seedPairDates` reads the earlier values, defers their restore, then writes the dates with `updated_at`.
- `tests/e2e/settings/date-pages.spec.ts` -- the partner-birthday test seeds `1996-11-23` and asserts the literal row text; header says what is seeded and restored.
- `tests/e2e/settings/dates-list.spec.ts` -- the linked-account test seeds all four dates and asserts four literal strings; header updated.
- This plan.

**Review.** One lens (quick), one finding: low, patched (the seed now stamps `updated_at`, so the reminder job passes over a seeded date). Patched counts: high 0, medium 0, low 1. Deferred: 1, the 9:00 window that patch leaves. Rejected: none.

**Follow-up review:** not recommended (no high patched, fewer than two mediums).

**Verification.**
- `npx playwright test tests/e2e/settings/date-pages.spec.ts tests/e2e/settings/dates-list.spec.ts`: `7 passed`, row audit clean; run by the builder, by the parent session before the review, and twice after the patch.
- Five red runs, one per break (B19, B20, B21, B22 own, B22 partner), each failing at its own row's assertion with `Not set` received; table under Implementation Notes. App code restored after each; `git status --short src` empty.
- `npm run typecheck` exit 0, `npm run lint` exit 0 (both re-run after the patch); `npm run test:unit` exit 0, 337 files and 6,488 tests.
- Rows read on the local database after the runs: every `users.birthday` null (0 of 29 users), no `couple_settings` row.

**Residual risks.**
- The 9:00 window on a reminder day, filed in `deferred`.
- The restore of a value that was already there runs on no clean stack; the builder proved it once with a scratch spec that was deleted, so no committed test covers it.
- The old tests were not run against the five breaks; that they would have stayed green is read from the rows being null, the state in which they expected `Not set`.

