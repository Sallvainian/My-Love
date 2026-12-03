---
title: "Today's flame in the streak week row is filled once both have answered"
type: feature
ticket: '1'
created: '2026-12-02'
status: done
baseline_revision: '7ac2f0f60eea678de1b667b060d1a54d173ae8d1'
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
      Test constants PHONE_VIEWPORT (390x844) and the kit ink colours are copied into each spec instead of shared from tests/support/helpers.
    evidence: |-
      PHONE_VIEWPORT = { width: 390, height: 844 } is declared locally in partner-page, new-date-forms, date-pages, event-pages, anniversary-pages, settings-stack and home-date-entry-points specs, and story 16.1's streak-week-today.spec.ts adds another; the kit ink RGB values are also in notes-kit.spec.ts:35-36. AGENTS.md asks for a shared helper that the specs import. Pre-existing pattern; consolidating it touches specs outside this story, so a change to the phone size or the ink token needs one edit per copy.
    location: >-
      tests/e2e/daily/streak-week-today.spec.ts:29
    severity: low
---

<intent-contract>

## Intent

**Problem:** In the calendar-week streak row (Daily's strip and the Partner page's streak card), today's flame stays an unfilled outline even once both partners have answered, so a finished day looks unfinished beside the filled answered days.

**Approach:** In `WeekFlame`, draw today-done as a flame filled orange (`fill-fire`) whose stroke is the ink colour (`text-ink`: near-black `#1f2430` in light, `#f3f4f6` in dark); today-not-done stays the grey outline and every other date keeps its current look. Update the tests that expect today unfilled, and add a Playwright spec that checks the drawn colours, measures the row at 390x844 and saves screenshots in light and dark.

## Boundaries & Constraints

**Always:** The change lives in `WeekFlame` only, so Daily and the Partner card change together. Today's flame stays `h-[26px] w-[26px]`. Colours come from the existing kit tokens (`fire`, `ink`, `ash-ink`, `cold`); no new CSS variable. Specs import `{ test, expect }` from `tests/support/merged-fixtures.ts`, seed with `seedPairDays`/`clearPairDays` and clear at teardown, call `waitClearOfDailyTurns(testInfo)` before seeding, and attach response interceptors before the navigation they observe. No fixed `setTimeout` waits; no test file over 1,000 lines.

**Never:** Change `WeekDot` or the +1 screen's row (no `today` prop), the dock's Daily flame (`AppNavigation`), Daily's streak chip, or the Partner card's big icon tile. No change to data, stores or the server. Do not touch the +1/milestone button (story 16.2) or the first-frame/new-day streak rules (stories 16.3 to 16.5).

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Today done | today's entry `state: 'done'` with `today` set | flame `fill-fire text-ink`: fill orange, stroke ink | No error expected |
| Today not done | today's entry is not `done` | unchanged from now: an `open` today is `text-ash-ink` with no fill (the grey outline) | No error expected |
| Other dates | done / missed / open / upcoming, not today | `fill-current` with `text-fire` / `text-cold` / `text-ash-ink/30`; stroke equals fill (no edge) | No error expected |
| +1 screen row | `StreakWeek` with no `today` | unchanged `WeekDot` circles | No error expected |

</intent-contract>

## Code Map

- `src/components/shared/StreakWeek.tsx` -- `WeekFlame` (lines 40-55) builds the class: `colour` then ` fill-current` for every date except today. Change only this function and the file's top doc comment (it says today is "an outline, orange once done"). `StreakRow` passes `today` = `streak.week`'s last day; leave it.
- `src/index.css` -- read only: `--color-ink`/`--kit-ink` (light `#1f2430`, dark `#f3f4f6` under `prefers-color-scheme: dark`), `--kit-fire` `#f97316` both modes, `--kit-ash-ink` light `#5b6270` / dark `#9aa3b2`. Tailwind v4 generates `fill-fire` and `text-ink` from these.
- `src/components/shared/__tests__/StreakRow.test.tsx` -- test "outlines today in orange once both answered it" expects `text-fire` and no `fill-current`; rewrite to the new look. The "outlines only the flame of the viewer's date" test counts unfilled slots by `fill-current`; it seeds today `open`, so it stays valid, but the today-done fill uses `fill-fire`, not `fill-current` — keep the tests reading the class the code sets. Doc comment at top describes the old look.
- `tests/e2e/daily/daily-dock-flame.spec.ts` -- test D (`[P1] done dates are filled orange flames and today an orange outline once both answer`, lines ~259-323) asserts today `text-fire` and `not fill-current`, and its header comment (line 17-18) says "today an orange outline". Update both to the filled-with-edge look; keep every other check it makes. Test B's today checks (grey outline, lines ~189-192) stay as they are.
- `tests/e2e/daily/` -- new spec here for the screenshots and measurements. Patterns to copy: test D (seeding, `ownIsWriter` + `daily-write-decline` to close the write card that covers the strip, `navigateTo`, `COUPLE_STREAK_READ` interceptor); `tests/e2e/settings/settings-kit.spec.ts` (`page.emulateMedia({ colorScheme })` per scheme); `tests/e2e/settings/settings-touch-floor.spec.ts` (`PHONE_VIEWPORT` 390x844, reading `[data-testid="nav-dock"]` in the page). Helpers: `tests/support/factories/daily-question.ts` (`seedPairDays` picks `'both' | 'user' | 'partner' | 'none'`, `clearPairDays`, `readPairDayWriter`), `tests/support/factories/events.ts` (`resolveWorkerPairIds`), `tests/support/helpers/events.ts` (`waitClearOfDailyTurns`, `isoDateDaysFromNow`), `tests/support/helpers/navigation.ts` (`navigateTo`), `tests/support/helpers/reads.ts` (`COUPLE_STREAK_READ`), `tests/support/helpers/welcome-splash.ts`, `tests/support/helpers/streak-up.ts` (`dismissStreakUp`, only if the +1 screen appears).
- Test ids: row `daily-streak-week` / `partner-streak-week`; slots `daily-streak-day` / `partner-streak-day` with `data-state` and `data-today="true"` on today; card `partner-streak-card`.

## Tasks & Acceptance

**Execution:**
- [x] `src/components/shared/StreakWeek.tsx` -- in `WeekFlame`, today with `state === 'done'` gets `text-ink fill-fire` (stroke ink, fill orange); today otherwise `text-ash-ink` with no fill; every other date unchanged (`colour` + `fill-current`). Update the doc comments (file header and `WeekFlame`'s) to the new look -- the row's look is the story.
- [x] `src/components/shared/__tests__/StreakRow.test.tsx` -- replace the "outlines today in orange" test with one asserting today-done has `fill-fire` and `text-ink` and not `text-fire`; add an assertion that no non-today slot carries `text-ink` (criterion 3: no edge); keep the existing today-open grey-outline checks; update the header comment. Each new check must fail with the `StreakWeek.tsx` change reverted.
- [x] `tests/e2e/daily/daily-dock-flame.spec.ts` -- test D: rename to "today a filled orange flame with an ink edge", assert today's svg has `fill-fire` and `text-ink` instead of `text-fire`/not `fill-current`; keep its yesterday, chip, card and screenshot checks; update the header comment's item D.
- [x] `tests/e2e/daily/streak-week-today.spec.ts` (new) -- at 390x844, for each of `light` and `dark` (`page.emulateMedia({ colorScheme })` before `page.goto`): (a) today done (seed yesterday and today `'both'`): on Daily (close the write card as test D does) and on the Partner page, read today's flame svg's computed `fill` and `stroke` and expect fill `rgb(249, 115, 22)` and stroke the scheme's ink (`rgb(31, 36, 48)` light, `rgb(243, 244, 246)` dark); for every non-today slot, computed `fill` equals computed `stroke` and is not `none`; measure today's svg and every other slot's svg bounding box as 26x26 (±0.5); the row's box lies within 0..390 horizontally, and after `scrollIntoViewIfNeeded()` it lies within the viewport and does not intersect `[data-testid="nav-dock"]`'s box; screenshot each row to `testInfo.outputPath('<daily|partner>-week-today-done-<scheme>.png')`. (b) today not done (seed today `'user'` only): today's computed fill is `none` and stroke the scheme's `ash-ink` (`rgb(91, 98, 112)` light, `rgb(154, 163, 178)` dark); screenshot both rows to `...-week-today-open-<scheme>.png`. Clear the pair's days before and at teardown.
- [x] Take the screenshots by running the new spec, open every PNG with the Read tool, and record in Implementation Notes which files were checked and what each shows against criteria 1 to 3.

**Acceptance Criteria:**
- Given both partners answered today, when Daily and the Partner page open at 390x844 in light and in dark mode, then today's flame in the week row is filled orange with an ink-coloured edge (near-black light, white dark), checked by the new spec's computed colours.
- Given today is not yet answered by both, when Daily and the Partner page open, then today's flame is the grey outline (fill none, stroke ash-ink).
- Given a week with answered, missed and other dates, when the row shows, then non-today dates are filled orange, blue or grey with no edge (stroke equals fill).
- Given today done at 390x844 in both modes, when the new spec measures the row on Daily and the Partner page, then today's flame is 26x26 like the other six and the row sits within the screen and clear of the dock.
- Given the `StreakWeek.tsx` change reverted, when the updated unit test, test D and the new spec's today-done fill/edge checks run, then they fail (run once to confirm, record the result in Implementation Notes).
- Given the new spec ran, then its eight screenshots (2 screens x 2 states x 2 modes) exist under `test-results/` and each was opened and checked against criteria 1 to 3.

## Implementation Notes

- `WeekFlame` returns `text-ink fill-fire` for today done; every other path is unchanged. Doc comments updated. Unit test, test D and the new `tests/e2e/daily/streak-week-today.spec.ts` (4 tests: light/dark x done/open, each visiting the Partner page then Daily at 390x844) updated or added.
- Revert check: with `StreakWeek.tsx` restored to HEAD, the new unit test, test D and both today-done tests of the new spec failed; the today-open tests passed (the grey outline was not changed). Change re-applied afterwards.
- Screenshots opened with Read (all under `test-results/daily-streak-week-today-To-*/`): `daily-week-today-done-light.png`, `partner-week-today-done-light.png`, `daily-week-today-done-dark.png`, `partner-week-today-done-dark.png` show Tuesday (yesterday) a plain filled orange flame and Wednesday (today) a filled orange flame with a near-black edge (light) or white edge (dark), the other five filled grey with no edge (criteria 1, 3). `daily-week-today-open-light.png`, `partner-week-today-open-light.png`, `daily-week-today-open-dark.png`, `partner-week-today-open-dark.png` show today as a grey outline with no fill beside five filled grey flames (criterion 2). Today's flame is the same size as the others in all eight.

## Plan Change Log

## Review Triage Log

### 2026-12-02 — Review pass
- verdicts: 4 findings — high 0, medium 0, low 4, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` Criterion 3's no-edge check never ran on a non-today done or missed date: the unit loop seeded only open/upcoming others and the e2e spec seeds no missed date — fixed: the unit test now seeds `{ 1: 'done', 2: 'missed', 4: 'done' }`, so the loop checks a done and a missed non-today date for `fill-current` and no `text-ink`.
  - `[low]` `[patch]` The new spec read colours without first confirming today's slot carried the seeded state, so the open tests' `fill === 'none'` would pass on any non-done today — fixed: each screen now asserts today's `data-state` is `done` or `open` before reading.
  - `[low]` `[patch]` Implementation Notes say the open screenshots show five filled grey flames beside today; the open tests seed only today, so there are six — fixed by a dated line under `## Corrections`.
  - `[low]` `[defer]` `PHONE_VIEWPORT` and the kit ink RGB values are copied into the new spec, as in seven-plus other specs, instead of shared from `tests/support/helpers` — pre-existing duplication across specs outside this story; filed in `deferred`.

## Design Notes

Lucide's `Flame` draws with `stroke="currentColor"` and `fill="none"` attributes, so a class sets each separately:

```tsx
const todayDone = isToday && state === 'done';
// today done: stroke = ink (the edge), fill = fire
className={`h-[26px] w-[26px] ${todayDone ? 'text-ink fill-fire' : `${colour}${isToday ? '' : ' fill-current'}`}`}
```

The edge is the stroke the flame already has (default stroke width 2), so the flame's box stays 26x26 and no outline or ring is added. Computed `stroke` of `currentColor` resolves to the element's `color` in Chromium, so the spec reads `getComputedStyle(svg).fill` / `.stroke` directly.

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npx vitest run src/components/shared/__tests__/StreakRow.test.tsx` -- expected: all pass
- `npm run test:unit` -- expected: all pass
- `npx playwright test tests/e2e/daily/daily-dock-flame.spec.ts tests/e2e/daily/streak-week-today.spec.ts` -- expected: all pass (needs `supabase start` on the pinned CLI)

## Corrections

- 2026-12-02: Implementation Notes say the `*-week-today-open-*.png` screenshots show today's grey outline "beside five filled grey flames"; the open tests seed only today, so they show six filled grey flames beside it.

## Auto Run Result

Status: built

**Summary:** In the calendar-week streak row (Daily's strip and the Partner page's streak card), today answered by both is now a flame filled orange (`fill-fire`) with an ink edge (`text-ink`: near-black in light, white in dark). Today not yet done stays the grey outline; every other date, the +1 screen's row, the dock flame and the chip are unchanged.

**Files changed:**
- `src/components/shared/StreakWeek.tsx` -- `WeekFlame` draws today-done as `text-ink fill-fire`, 26x26; doc comments describe the new look.
- `src/components/shared/__tests__/StreakRow.test.tsx` -- today-done test expects the fill and ink edge, and that no other date (done, missed, open, upcoming) has an edge.
- `tests/e2e/daily/daily-dock-flame.spec.ts` -- test D expects today filled with an ink edge.
- `tests/e2e/daily/streak-week-today.spec.ts` (new) -- light/dark x done/open at 390x844 on the Partner page and Daily: computed fill and stroke, 26x26 flames, row inside the screen and clear of the dock, eight screenshots.

**Review findings:** 4 (quick lens). Patches applied: 3 low (unit no-edge coverage of done/missed dates; positive `data-state` check before colour reads; a `## Corrections` line for a miscounted screenshot note). Deferred: 1 low (shared `PHONE_VIEWPORT`/ink test constants). Rejected: none.

**Follow-up review recommendation:** false -- patched entries: high 0, medium 0, low 3.

**Verification:** `npm run typecheck` exit 0; `npm run lint` exit 0; `npm run test:unit` 322 files, 6225 tests passed; `npx playwright test tests/e2e/daily/daily-dock-flame.spec.ts tests/e2e/daily/streak-week-today.spec.ts` 8 passed, row audit clean. Revert check (builder): with `StreakWeek.tsx` at baseline the new unit test, test D and both today-done spec tests failed. Screenshots opened by the builder (all eight) and the orchestrator (`daily-week-today-done-light.png`, `partner-week-today-done-light.png`, `partner-week-today-done-dark.png`, `daily-week-today-open-dark.png`): today done is orange with a near-black (light) or white (dark) edge, other dates edgeless; today open is the grey outline.

**Residual risks:** none beyond the deferred test-constant duplication.
