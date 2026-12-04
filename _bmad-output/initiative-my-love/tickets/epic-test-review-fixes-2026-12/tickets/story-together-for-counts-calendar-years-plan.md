---
title: '"Together for" counts calendar years'
type: bugfix
ticket: '10'
created: '2026-12-03'
status: done
baseline_revision: 'c1cbec17f06cc6f914e54369b565f1895d8da4bb'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: ['src/components/RelationshipTimers/TimeTogether.tsx']
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Traces:** E17-REQ-40, E17-REQ-41, INV-5, INV-6, INV-8, INV-9

**Problem:** Home's "Together for" card divides total days by 365, so it turns a year one day early for every 29 February since the start (1 June 2020 10:00 to 1 June 2024 10:00 reads "4 years 1 day").

**Approach:** Count a year for each anniversary of the start date and time that has passed, in the device's time zone, and take days, hours, minutes and seconds from the time since the latest anniversary. Prove it with component tests on a faked clock and one Home browser test that also takes the screenshot.

## Boundaries & Constraints

**Always:** INV-5 (a rewritten assertion keeps every check the old one made), INV-6 (no changed test file over 1,000 lines, no fixed `setTimeout` pause), INV-8 (each changed behaviour has a test that fails with the fix reverted), INV-9 (only the behaviour E17-REQ-40 and E17-REQ-41 name changes). A start on 29 February has its anniversary on 28 February in a year without one. Days are whole 24-hour periods since the latest anniversary. A start later than now keeps today's handling: the two instants are swapped and counted the same way.

**Never:** change the card's layout, words, pluralising, once-a-second tick, "Not set yet" state or absence with no partner; touch `CountdownCard`, the other countdown cards or `countdownService.ts`; add the other Home tests of ticket 17.17; install a page clock at a fixed date or ahead of real time; change a device clock.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E17-REQ-40, INV-8 | Fourth anniversary, to the second | Start 1 June 2020 10:00; clock 1 June 2024 10:00:00 | Value "4 years 0 days", clock "00h 00m 00s" | No error expected |
| E17-REQ-40, E17-REQ-41 | One second before it | Same start; clock 1 June 2024 09:59:59 | "3 years 365 days", "23h 59m 59s" | No error expected |
| E17-REQ-40, INV-8 | First anniversary across a 29 February | Start 10 March 2019 09:00; clock 10 March 2020 09:00 | "1 year 0 days" | No error expected |
| E17-REQ-40 | 29 February start (guard) | Start 29 February 2020 12:00; clock 28 February 2021 12:00:00, then 11:59:59 | "1 year 0 days"; then "364 days" with no years part | No error expected |
| E17-REQ-41 | Before the first anniversary (guard) | Start 1 January 2026 08:00; clock 1 March 2026 08:00 | "59 days" with no years part | No error expected |

</intent-contract>

## Code Map

- `src/components/RelationshipTimers/TimeTogether.tsx` -- `calculateTimeDifference` (lines 39-58) is the only wrong code: `years = floor(totalDays / 365)`, `days = totalDays % 365`. `TimeTogetherCounter` (85-115) builds the value and clock from it; leave it and `TimeTogether` (60-83) as they are. `totalMilliseconds` is read nowhere else.
- `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` -- 490 lines; `beforeEach` fakes the clock, Vitest pins `TZ=America/New_York`. Reuse `LINKED`, `valueOf`, `clockOf`. The existing Together test (131-150, "1 year 2 days", "03h 05m 07s") must pass unchanged. Add the matrix cases to the describe "Together for, from the couple start date" (265).
- `tests/support/helpers/pair-dates.ts` -- `seedPairDates(supabaseAdmin, cleanup, { relationshipStart })` seeds the worker pair's start and restores it at teardown; call before the page loads.
- `tests/support/helpers/events.ts` -- `clockAnchor()` (217): noon of the live day, at or behind real time; the only allowed page-clock time.
- `tests/e2e/home/home-date-entry-points.spec.ts` -- pattern to copy: `PHONE_VIEWPORT` 390x844, `dismissWelcomeSplash`, `openHome` waiting on `COUPLE_SETTINGS_READ` and `UPCOMING_EVENTS_READ` armed before `page.goto('/')`. `tests/e2e/settings/couple-start-date.spec.ts:80-81` shows `page.clock.install({ time: clockAnchor() })`.
- `playwright.config.ts` -- sets no `timezoneId`, so the browser and Node share the host zone.

## Tasks & Acceptance

**Execution:**
- [x] `src/components/RelationshipTimers/TimeTogether.tsx` -- rewrite `calculateTimeDifference` to count anniversaries and the remainder since the latest one (Design Notes) -- E17-REQ-40, E17-REQ-41
- [x] `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` -- add one test per matrix row, each asserting the exact `valueOf(card).textContent` and, where the row gives one, the exact `clockOf(card)?.textContent` -- INV-8
- [x] `tests/e2e/home/together-card-years.spec.ts` -- new spec, one `[P1]` test: seed a start 5 calendar years, 3 days and 12 hours before `clockAnchor()` with `seedPairDates`, install the page clock at the anchor, open Home at 390x844 after its reads answer, assert the card's `countdown-value` reads exactly "5 years 3 days" and its `countdown-clock` matches `^\d{2}h \d{2}m \d{2}s$`, and save `together-card.png` of the card with `testInfo.outputPath` -- the screenshot, and a browser proof (any 5 years hold a 29 February, so the old code reads "5 years 4 days" or more)
- [x] Proof runs -- revert only the `TimeTogether.tsx` change, run both commands under Verification and record which tests go red and their messages; restore the fix, run again green; record both runs and the screenshot's path under Implementation Notes, and open the screenshot with the Read tool

**Acceptance Criteria:**
- E17-REQ-40: The "Together for" card shall count one year for each anniversary of the start date and time that has passed.
- E17-REQ-40: WHERE the start date is 29 February, the card shall count the anniversary on 28 February in a year without one.
- E17-REQ-41: The card shall count its days as whole 24-hour periods since the latest anniversary.
- E17-REQ-41: WHILE no anniversary has passed, the card shall count its days from the start date and time.
- E17-REQ-41: The card's hours, minutes and seconds shall count the time left over after its whole days.
- INV-8: WHEN the `TimeTogether.tsx` change is reverted, the tests of matrix rows 1 to 3 and the browser test shall fail.
- INV-9: The diff shall change `TimeTogether.tsx`, the two test files and this plan only.

## Implementation Notes

Read at `c1cbec17`: `TimeTogether.tsx`, the component test file and the helpers are as the Code Map says.

**App change (`src/components/RelationshipTimers/TimeTogether.tsx`, 115 to 129 lines).** `calculateTimeDifference` now orders the two instants (earlier first, so a start later than now is still swapped and counted the same way), takes `years` as the calendar-year gap less one while that anniversary is still ahead, and takes days, hours, minutes and seconds from the milliseconds since `anniversaryOf(start, years)`. `anniversaryOf` is the private helper of Design Notes. `TimeTogether`, `TimeTogetherCounter` and the `TimeDifference` shape are untouched; `totalMilliseconds` is still the whole gap between the two instants.

**Tests.**
- `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` (490 to 550 lines): five tests added to "Together for, from the couple start date", one per matrix row, through a local `renderTogether(start, now)`. Each asserts the exact `valueOf(card).textContent` and the exact `clockOf(card)?.textContent`. No existing test was edited (INV-5); "1 year 2 days", "03h 05m 07s" passes unchanged.
- `tests/e2e/home/together-card-years.spec.ts` (new, 91 lines): `[P1] should read "5 years 3 days" for a start five anniversaries and three days back`.

**Red runs, `TimeTogether.tsx` put back to `c1cbec17` and nothing else changed (INV-8).**

| Matrix row | Test | Result with the fix reverted |
| --- | --- | --- |
| Fourth anniversary, to the second | "turns the fourth year at the fourth anniversary, to the second" | failed: `AssertionError: expected '4 years 1 day' to be '4 years 0 days'` |
| One second before it | "still reads the third year one second before the fourth anniversary" | failed: `AssertionError: expected '4 years 0 days' to be '3 years 365 days'` |
| First anniversary across a 29 February | "turns the first year at the first anniversary across a 29 February" | failed: `AssertionError: expected '1 year 1 day' to be '1 year 0 days'` |
| 29 February start (guard) | "counts a 29 February start as a year on 28 February of a year without one" | passed, as the matrix says (a guard) |
| Before the first anniversary (guard) | "counts days from the start with no years part before the first anniversary" | passed, as the matrix says (a guard) |
| Browser | `together-card-years.spec.ts` `[P1]` | failed: `expect(locator).toHaveText(expected) failed`, `Locator: getByTestId('time-together').getByTestId('countdown-value')`, `Expected: "5 years 3 days"`, `Received: "5 years 4 days"` |

- `npx vitest run src/components/RelationshipTimers`: `Test Files 1 failed | 3 passed (4)`, `Tests 3 failed | 70 passed (73)`.
- `npx playwright test tests/e2e/home --project=chromium`: `1 failed`, `52 passed`; the row audit found no leftover rows.

**Green runs, fix restored.**
- `npx vitest run src/components/RelationshipTimers`: 4 files, 73 tests passed.
- `npx playwright test tests/e2e/home --project=chromium`: 53 passed, first run, no leftover rows.
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:unit`: exit 0, 340 files, 6,523 tests passed. `npx knip`: exit 0.

**Screenshot, opened with the Read tool.** `test-results/home-together-card-years-H-6a4e1-rsaries-and-three-days-back-chromium/together-card.png` (the green run's; gitignored, stays local), the card on Home at 390x844: the heart tile, "Together for", "5 years 3 days" in the bold value style and "12h 00m 00s" at the right on the same line, laid out as before. Colours did not change, so there is no dark-mode screenshot.

**Seen, not changed.** The component test file prints React's "An update to TimeTogether inside a test was not wrapped in act(...)" warning once for each test that leaves the card mounted: 3 times before this change, 8 after (the five new tests). It comes from the file's own `afterEach`, which clears the store before Testing Library unmounts the card; the tests pass either way, and the hook is not this ticket's to change (INV-9).

## Plan Change Log

### 2026-12-03 — Build
- **The browser test's start is built from the fifth anniversary back, not as `new Date(y - 5, m, d - 3, h - 12)`.** Design Notes' form takes the three days off in the start's year, and on 1 to 3 March that crosses the end of a February whose length differs from this year's: the fixed card would then read "5 years 4 days" (1 to 3 March of a leap year) or "5 years 2 days" (1 and 2 March five years after a leap year), and the test would fail on those days. A script that ran the fixed counting over every local noon from 1 December 2026 to 31 December 2059, in New York, London, Sydney and UTC, found Design Notes' form wrong on 40 days, the first 1 March 2028. `startFiveYearsThreeDaysBefore(anchor)` in the spec builds the anniversary first (`new Date(y, m, d - 3, h - 12)`) and moves it back five years; where that anniversary is 29 February, which has no date five years back, the start is 28 February at 18:00, whose anniversary is three days and eighteen hours before the anchor. The same script found it right on every day, and the old 365-day counting never read "5 years 3 days" for it.
- **Matrix row "29 February start" is one test that ticks forward**: it renders at 28 February 2021 11:59:59 ("364 days", "23h 59m 59s"), advances the faked clock one second and reads "1 year 0 days", "00h 00m 00s". Both instants of the row are asserted, in clock order, so the once-a-second tick is what turns the year.
- **Each of the five new component tests asserts the clock too** ("00h 00m 00s" on the rows that give none), which the task asked only where the row gives one.
- **The browser test also asserts** the card's heading "Together for" and that the couple settings read answered with the seeded instant, so the value on screen is the server's and not a saved copy's.
- **Home's open is written in the test body** (the two reads armed before `page.goto('/')`, both 200), not copied as a second `openHome`: `home-date-entry-points.spec.ts` keeps its local helper, and moving it to `tests/support/helpers/` would change a file INV-9 leaves out. `PHONE_VIEWPORT` is imported from `tests/support/helpers/streak-up.ts`, the shared 390x844 constant, not typed again.

## Review Triage Log

### 2026-12-03 — Review pass
- verdicts: 2 findings — high 0, medium 0, low 2, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` `tests/e2e/home/together-card-years.spec.ts` retyped the open-Home steps that `home-date-entry-points.spec.ts:31` defined as a local `openHome`, against AGENTS.md's rule that a helper a sibling spec defines locally moves to `tests/support/helpers/` — real: the same two reads, the same 200 checks and the same visibility wait stood in the new test, and `settings-navigation-rules.spec.ts:48` already held a word-for-word copy of the helper, so a change to what Home waits on would have had three places to reach. Fixed: `openHome` now lives in `tests/support/helpers/home-screen.ts` and returns the two answers; the new spec and both specs that defined it import it, and their unused imports are gone. The helper waits on and checks exactly what the two local copies did, so nothing is narrowed (INV-5). The `openHome` of `events.spec.ts` and of `home-kit.spec.ts` wait on other reads and stay. The acceptance line that kept the diff to four files was this plan's own; the epic's INV-9 limits app behaviour only.
  - `[low]` `[patch]` The five new component tests each printed React's "not wrapped in act(...)" warning, and the plan left it as "Seen, not changed" with nothing in the ledger — real: one run of `CountdownCards.test.tsx` printed the warning for 15 tests (10 before this change, 5 new), each from an `afterEach` that clears the store while a card is still mounted. Fixed at the cause instead of filed: the file's three `afterEach` store resets now run inside `act`; the run prints no such warning and all 35 tests pass. No assertion changed.

## Design Notes

The anniversary `n` years on is the start with its local year moved by `n`; a 29 February that rolls into March steps back to the month's last day:

```ts
function anniversaryOf(start: Date, years: number): Date {
  const at = new Date(start);
  at.setFullYear(start.getFullYear() + years);
  if (at.getMonth() !== start.getMonth()) at.setDate(0);
  return at;
}
```

`years` is the calendar-year gap, less one while that anniversary is still ahead of now. Days, hours, minutes and seconds all come from `now - anniversaryOf(start, years)` in milliseconds, so the clock stays in step. The helper stays private to this file: `getNextAnniversaryDate` works on date-only strings and local midnight, so it is not reused.

The browser test builds the start from the anchor's local calendar parts (`new Date(y - 5, m, d - 3, h - 12)`). The 12-hour margin keeps "3 days" true across a daylight-saving change and however long the test runs.

## Verification

**Commands:**
- `npx vitest run src/components/RelationshipTimers` -- expected: all pass; with the fix reverted, matrix rows 1 to 3 fail
- `npx playwright test tests/e2e/home --project=chromium` -- expected: all pass (local Supabase running); with the fix reverted, `together-card-years.spec.ts` fails
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: all pass

**Manual checks (if no CLI):**
- Open `together-card.png` from the Playwright output folder: the card reads "Together for", "5 years 3 days" and a padded clock, laid out as before.

## Auto Run Result

Status: built

**Summary.** Home's "Together for" card counts one year for each anniversary of the start date and time that has passed, in the device's time zone, and takes its days, hours, minutes and seconds from the time since the latest anniversary. A start on 29 February has its anniversary on 28 February in a year without one. The card's layout, words and once-a-second tick are unchanged.

**Files changed.**
- `src/components/RelationshipTimers/TimeTogether.tsx` -- `calculateTimeDifference` counts anniversaries through a private `anniversaryOf`; nothing else in the file changed.
- `src/components/RelationshipTimers/__tests__/CountdownCards.test.tsx` -- five new tests, one per matrix row; the three `afterEach` store resets run inside `act`.
- `tests/e2e/home/together-card-years.spec.ts` -- new: one browser test at 390x844 that reads "5 years 3 days" and saves the card's screenshot.
- `tests/support/helpers/home-screen.ts` -- new: the shared `openHome`.
- `tests/e2e/home/home-date-entry-points.spec.ts`, `tests/e2e/navigation/settings-navigation-rules.spec.ts` -- import the shared `openHome` in place of their identical local copies.

**Review.** Quick lens, 2 findings: 2 patched (low 2, medium 0, high 0), 0 deferred, 0 rejected. Follow-up review recommended: false.

**Verification, on the patched tree.**
- `npx vitest run src/components/RelationshipTimers`: 4 files, 73 tests passed, no "not wrapped in act" line.
- `npx playwright test tests/e2e/home tests/e2e/navigation/settings-navigation-rules.spec.ts --project=chromium`: 58 passed, no leftover rows (the 53 tests of `tests/e2e/home` and the 5 of the navigation spec the helper move touches).
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npx knip`: exit 0. `npm run test:unit`: exit 0, 340 files, 6,523 tests passed.
- Red, with `TimeTogether.tsx` put back to `c1cbec17` and nothing else changed: the component tests of matrix rows 1 to 3 failed with the messages under Implementation Notes (the builder's run), and after the review patches `npx playwright test tests/e2e/home/together-card-years.spec.ts --project=chromium` failed again with `Expected: "5 years 3 days"`, `Received: "5 years 4 days"`. The fix was restored before the green runs above.
- Matrix audit: each of the five matrix rows has a test in `CountdownCards.test.tsx` that ran and passed.
- Screenshot, opened by the builder and again after the patches: `test-results/home-together-card-years-H-6a4e1-rsaries-and-three-days-back-chromium/together-card.png` shows the heart tile, "Together for", "5 years 3 days" and "12h 00m 00s", laid out as before. Colours did not change, so there is no dark-mode screenshot.

**Residual risks.** None that names a defect. The card's days are whole 24-hour periods since the latest anniversary, as the story's Assumption sets; across a daylight-saving change the clock under them can stand an hour off the wall clock, which the story accepts.

## Corrections

- 2026-12-03: Design Notes' last paragraph gives the browser test's start as `new Date(y - 5, m, d - 3, h - 12)`. That is wrong; the spec builds the fifth anniversary first and moves it back five years (Plan Change Log, 2026-12-03).
- 2026-12-03: Implementation Notes' "Seen, not changed" says the "not wrapped in act" warning printed 3 times before this change and 8 after, and was left. A run before the review patch printed it for 15 tests (10 before this change, 5 new), and the review fixed it (Review Triage Log).
- 2026-12-03: Implementation Notes give `CountdownCards.test.tsx` as 550 lines and `together-card-years.spec.ts` as 91. After the review patches they are 557 and 86.
- 2026-12-03: the acceptance line "INV-9: The diff shall change `TimeTogether.tsx`, the two test files and this plan only" names the wrong files. The diff also adds `tests/support/helpers/home-screen.ts` and changes `tests/e2e/home/home-date-entry-points.spec.ts` and `tests/e2e/navigation/settings-navigation-rules.spec.ts` (test files only); the app change is still `TimeTogether.tsx` alone.
