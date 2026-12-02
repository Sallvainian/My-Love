---
title: "The +1 streak screen's and the milestone screen's button is a 48 px bar"
type: bugfix
ticket: '2'
created: '2026-12-02'
status: done
baseline_revision: '5aff272d900e634772fc6af4d3ef832148f9a70e'
route: oneshot
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
deferred: []
---

<intent-contract>

## Intent

**Problem:** The button on the +1 streak screen (`StreakUp.tsx`, "See {partner}'s pick" or "Continue") and on the 25-day milestone screen (`Milestone.tsx`, "Continue") uses `PRIMARY_BUTTON`, whose shared PILL class carries `flex-1`. Each button sits straight in a tall `flex-col` column, so `flex-1` grows it downward into a 250 to 430 px tall oval; Daily's own button sits in a `<div className="flex">` row and grows sideways only.

**Approach:** Wrap each of the two buttons in a row of its own, `<div className="flex w-full">` (the `w-full` because both columns are `items-center`, which would shrink a plain row to its content), and drop the button's own `w-full`, as Daily does at `DailyQuestion.tsx` "Send my pick". The PILL class and every other button stay untouched (owner, 2026-12-02). A shared Playwright helper measures each button at 390x844 (48 px tall, its column's width, inside the screen, above the dock) and saves a screenshot; the +1 spec's "See pick" test and the milestone spec's first test (+1 "Continue", then the milestone's "Continue") call it on the page that sees the screens.

</intent-contract>

## Tasks & Acceptance

- `src/components/DailyQuestion/StreakUp.tsx` -- wrap `daily-streak-up-continue` in `<div className="flex w-full">`, button class `PRIMARY_BUTTON`; label and `onContinue` unchanged.
- `src/components/DailyQuestion/Milestone.tsx` -- same for `daily-milestone-continue`; `onClose` and label unchanged.
- `tests/support/helpers/streak-up.ts` -- add `expectBarButton(page, buttonTestId, shotName, testInfo)`: height within 0.5 px of 48; width equal (within 0.5 px) to its nearest ancestor whose computed `flex-direction` is `column`; box inside the 390x844 viewport; bottom at or above the top of `nav-dock`; then `page.screenshot({ path: testInfo.outputPath(shotName) })`.
- `tests/e2e/daily/daily-streak-up.spec.ts` -- test 1 sets the partner page to 390x844 before the partner picks, then measures the "See {name}'s pick" button and shoots it; the click and reveal checks stay.
- `tests/e2e/daily/daily-streak-milestone.spec.ts` -- test 1 sets the partner page to 390x844 before the partner picks, then measures and shoots the +1 "Continue" button and the milestone "Continue" button; the clicks and existing checks stay.

Acceptance: ticket criteria 1 to 3 (criterion 4 does not apply: the ticket's owner saw the oval, and the new test proves it red with the fix reverted).

## Implementation Notes

Oneshot: two one-line wrappers in components plus one test helper and two calls, under 100 lines. Viewport is set per test on the partner page only (Desktop Chrome is the project default, 1280x720), so no other test in either file changes size. In a browser the safe-area insets are 0, so "clear of the safe areas" at 390x844 is "inside the viewport"; both screens already pad by all four insets.

Built 2026-12-02. Files: `StreakUp.tsx` and `Milestone.tsx` (button in `<div className="flex w-full">`, `w-full` dropped from the button), `tests/support/helpers/streak-up.ts` (`PHONE_VIEWPORT`, `expectBarButton(page, screen, shotName, testInfo)`), and test 1 of each streak spec. The helper takes the screen's prefix rather than the button's id, because before the screenshot it waits for `<screen>-message` to reach opacity 1: the first screenshots caught the +1 mid-animation (old number, no message). Red proof: with both component changes reverted, both measuring tests fail at `daily-streak-up-continue height 375.5`; with only `Milestone.tsx` reverted, the milestone test fails at `daily-milestone-continue height 249.5`. Green: 9 of 9 in both specs. Screenshots opened: `streak-up-see-pick.png`, `streak-up-continue.png`, `milestone-continue.png` (under each test's `test-results/` folder), each a 48 px bar spanning the column, above the dock area, like Daily's. Light only: no colour changed.

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: all pass
- `npx playwright test tests/e2e/daily/daily-streak-up.spec.ts tests/e2e/daily/daily-streak-milestone.spec.ts --project=chromium` -- expected: all pass; with the two component changes reverted, the two measuring tests fail on height

**Manual checks (if no CLI):**
- Open each screenshot the tests save under `test-results/` with the Read tool: each button is a 48 px bar like Daily's.

## Review Triage Log

### 2026-12-02 — Review pass
- verdicts: 3 findings — high 0, medium 1, low 2, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` Two of the three screenshots the plan names were gone (the red-proof run cleared `test-results/`), so the review could not open every one (criterion 3) — reran both specs green; all three files are back and the build opened each: `streak-up-see-pick.png`, `streak-up-continue.png` and `milestone-continue.png`, each a 48 px bar spanning the column.
  - `[low]` `[patch]` No green Playwright run of the final code after the revert-and-restore red proof — the same rerun: 9 of 9 passed on the code under review.
  - `[low]` `[patch]` The new `streak-up` import was wrapped although Prettier keeps it on one 99-column line (checked with `npx prettier --stdin-filepath`) — joined onto one line in both specs.

## Auto Run Result

Status: built

**Summary:** The +1 streak screen's button ("See {partner}'s pick" or "Continue") and the 25-day milestone screen's "Continue" now each sit in a row of their own (`<div className="flex w-full">`), as Daily's "Send my pick" does, so the shared pill's `flex-1` grows them sideways only: 48 px tall bars instead of 250 to 375 px ovals. The shared PILL class, labels, handlers and motion are unchanged.

**Files changed:**
- `src/components/DailyQuestion/StreakUp.tsx` — button wrapped in its own row.
- `src/components/DailyQuestion/Milestone.tsx` — button wrapped in its own row.
- `tests/support/helpers/streak-up.ts` — `PHONE_VIEWPORT` and `expectBarButton`: measures 48 px tall, the column's width, inside 390x844, above the dock; screenshots once the message has faded in.
- `tests/e2e/daily/daily-streak-up.spec.ts` — test 1 at phone size measures and shoots "See {name}'s pick".
- `tests/e2e/daily/daily-streak-milestone.spec.ts` — test 1 at phone size measures and shoots the +1 "Continue" and the milestone "Continue".

**Review findings:** 3 patches applied (1 medium, 2 low); 0 deferred; 0 rejected.

**Follow-up review recommended:** false (patched: high 0, medium 1, low 2; one medium is below the threshold of two).

**Verification:** `npm run typecheck` exit 0; `npm run lint` exit 0 (and eslint on the five changed files after the import patch); `npm run test:unit` 322 files, 6,225 tests passed; both streak specs 9 of 9 passed on the final code. Red proof: both measuring tests fail with both component changes reverted (`daily-streak-up-continue height 375.5`), and the milestone test fails with only `Milestone.tsx` reverted (`daily-milestone-continue height 249.5`). Screenshots opened at 390x844, light mode (no colour changed).

**Residual risks:** none.
