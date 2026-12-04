---
title: 'Daily tests read the labels and the +1 screen'
type: chore
ticket: '15'
created: '2026-12-03'
status: done
baseline_revision: '4b4913fd9fbe77421495ee0d93e3a1f6b31d8797'
route: 'full'
route_source: 'auto'
risk: 'low'
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: ['_bmad-output/test-artifacts/trace/traceability-matrix-system.md']
warnings: ['oversized']
deferred:
  - summary: >-
      StreakUp.test.tsx carries a second copy of DailyQuestion.celebration.test.tsx's motion/react mock instead of both files importing one shared kit.
    evidence: |-
      Found by the quick review of story 17.15 on 2026-12-03 and checked against both files. `src/components/DailyQuestion/__tests__/StreakUp.test.tsx:17-47` and `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:44-73` each build the same mock: a `byTag` map, `motionFor`, a `forwardRef` wrapper and `m: new Proxy(...)`. They differ in one thing: the new one writes `initial` and `animate` into `data-initial` / `data-animate`, the old one drops them and writes `data-motion`. AGENTS.md ("Shared test helpers") says a helper a sibling file defines locally moves to a shared file and both import it.
      Harm: a change to how the mock renders a motion element has to be made twice, and the two can drift. No test is wrong today.
      Not fixed in 17.15: the fix edits `DailyQuestion.celebration.test.tsx`, which this story's plan kept untouched (977 lines, 23 under the limit), and it is more than a direct correction: a new kit file plus an import swap in a file with about 60 tests. It is a low defect a developer meets only when changing the mock, so it is filed rather than rejected.
      Shared fix: one `*Kit.tsx` in `src/components/DailyQuestion/__tests__/` exporting a mock factory that takes the hoisted Reduce Motion flag, renders the plain tag and writes all three attributes (a superset of both); each file loads it with `vi.mock('motion/react', async () => (await import('./<kit>')).<factory>(motion))`, as `DailyQuestion.test.tsx:25-35` loads its shared mocks. The celebration file gets about 30 lines shorter. 54 other test files mock `motion/react` inline, each in its own shape; they are not part of this entry.
    location: >-
      src/components/DailyQuestion/__tests__/StreakUp.test.tsx:17-47; src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx:44-73
    severity: low
---

<intent-contract>

## Intent

**Traces:** E17-REQ-22, E17-REQ-31, E17-REQ-32, INV-1, INV-2, INV-5, INV-6, INV-7

**Problem:** The whole-app trace lists 8 "Missing" lines for Daily (DAILY-04: 1, DAILY-06: 2, DAILY-07: 1, DAILY-11: 1, DAILY-14: 1, DAILY-28: 2): Daily's tests find buttons and cards by test id and never read their labels, and no test looks at the +1 screen's flame or its rolling number.

**Approach:** Read each label and the dashed outline in the component test that already renders that state (5 tests in `DailyQuestion.test.tsx`, 1 in `DailyQuestion.nudge.test.tsx`), and add one new file that renders `StreakUp` on its own for the flame and the rolling number. Prove each test red with its behaviour broken once, then green with the app restored.

## Boundaries & Constraints

**Always:**
- INV-1: change only test files and this plan. INV-2: a need outside them goes to the ledger (`deferred`), not into the app.
- INV-5: every existing assertion stays; this story only adds assertions and tests.
- INV-6: no changed test file passes 1,000 lines; no fixed `setTimeout` pause. `DailyQuestion.celebration.test.tsx` (977 lines) is not touched.
- INV-7: each of the 8 tests is seen red with its named behaviour broken, then green. A break is a temporary edit of `src/components/DailyQuestion/DailyQuestion.tsx` or `StreakUp.tsx`, undone in the same step and never committed; `git status --short` shows no app file before the commit.
- E17-REQ-31: no existing test covers any of the 8 lines (checked at `4b4913fd`: no test under `src` or `tests` asserts "Send my pick", a "Your pick" or "You" label, the loading line's words, `border-dashed`, or reads `daily-streak-up-ring`; every other mention is a comment). If the builder finds one, it records that test here instead of adding one.
- E17-REQ-32: if the app differs from a trace line, add no test for it, add a `deferred` item and leave the line open.

**Never:**
- No app change, no new test id in the app, no change to the Daily browser specs (story 17.1 owns them) or to `DailyQuestion.celebration.test.tsx`.
- No screenshot or measuring test: this story changes no screen.
- No read of computed styles: the unit tests' browser stand-in loads no stylesheet, so the outline and the colours are read from the element's classes, as `DailyQuestion.streak.test.tsx` already does for the chip's flame.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E17-REQ-22 DAILY-04 | Send button's words | No picks yet | `daily-send-pick` reads exactly "Send my pick" | Red when the words change |
| E17-REQ-22 DAILY-06 label | Waiting screen | Own pick in, partner's not | The label over `daily-my-pick` reads exactly "Your pick" | Red when the label at `DailyQuestion.tsx:506` is removed |
| E17-REQ-22 DAILY-06 dashed | Waiting card | Same | `daily-waiting` has an outline (`border-2`) drawn dashed (`border-dashed`) | Red when `border-dashed` is removed |
| E17-REQ-22 DAILY-07 | Reveal | Both picked | The label over `daily-reveal-mine` reads exactly "You" (not "Your pick") | Red when the label is removed |
| E17-REQ-22 DAILY-11 | Pick kept on the phone | Sent while offline | The label over `daily-my-pick` reads exactly "Your pick" | Red when the label at `DailyQuestion.tsx:445` is removed |
| E17-REQ-22 DAILY-14 | Loading line | First read pending, nothing saved | `daily-loading` reads exactly "Loading today's question…" | Red when the words change |
| E17-REQ-22 DAILY-28 flame | +1 screen's ring | Motion on; Reduce Motion on | The ring's top flame is filled (`fill-current`) and orange (`text-fire`) on an orange layer (`bg-fire-tint`); with motion it sits over an unfilled grey flame and its layer goes from opacity 0 to 1; with Reduce Motion it is the ring's only flame | Red, per mode, when that mode's orange flame is removed |
| E17-REQ-22 DAILY-28 number | +1 screen's number slot | Motion on, held 5 | The slot holds "4" hidden from readers, moving up and ending at opacity 0, then "5" (`daily-streak-up-held`) coming from below, opacity 0 to 1 | Red when the outgoing number is removed |

</intent-contract>

## Code Map

- `src/components/DailyQuestion/DailyQuestion.tsx` -- read-only. `PickCard` (277-296): the label is the `<span>` just before the test-id span, so a test reaches it as the test-id element's `previousElementSibling`. Label sites: 445 (queued pick, "Your pick"), 506 (waiting, "Your pick"), 517 ("You"). Send button 491-499. `WaitingCard` root 319-322 (`border-2 border-dashed`, test id `daily-waiting`). Loading line 979-981.
- `src/components/DailyQuestion/StreakUp.tsx` -- read-only. Ring 56-82 (`daily-streak-up-ring`; Reduce Motion: one orange flame, line 59; motion: grey flame line 71, then the orange layer `motion.span` 73-80 with `initial {opacity:0}`, `animate {opacity:1}`). Number 84-110: motion slot is the parent of `daily-streak-up-held`; outgoing `motion.span` 91-99 (`aria-hidden`, `held - 1`, animate `y:'-100%', opacity:0`), incoming 100-108 (initial `y:'100%', opacity:0`, animate `y:'0%', opacity:1`). Props: `streak`, `partnerName`, `showReveal`, `onContinue`.
- `src/components/shared/StreakWeek.tsx` -- read-only; `StreakUp` renders it, so the new file's `motion/react` mock must export whatever it imports.
- `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx` (668 lines) -- tests to extend: "no picks: …" (74), "waiting: shows the own pick and its time…" (154), "reveal with different picks…" (167), "shows the loading line while the first fetch is pending" (223), "offline send: queues the pick…" (380).
- `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx` (480 lines) -- "shows the dashed waiting card…" (104): its title says dashed, its body does not check it.
- `src/components/DailyQuestion/__tests__/Milestone.test.tsx` -- the pattern for a screen rendered on its own with `motion/react` mocked.
- `src/components/DailyQuestion/__tests__/DailyQuestion.celebration.test.tsx` (36-78) -- its `motion/react` mock drops the motion props; do not edit. `DailyQuestion.streak.test.tsx:95-132` -- reads a flame as `svg.lucide-flame` with `toHaveClass('fill-current')`.
- `tests/unit/stores/dailyQuestionFixture.ts` -- `fixtureDayStreak({ held: 5, run: 3 })` gives the streak `StreakUp` needs; import it, do not build one.

## Tasks & Acceptance

**Execution:**
- [x] `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx` -- add a file-local `pickLabel(testId)` (the test-id element's `previousElementSibling`) and one exact-text assertion in each of the five tests named in the Code Map: send button `/^Send my pick$/`; waiting label `/^Your pick$/`; reveal label `/^You$/`; queued label `/^Your pick$/`; loading line `/^Loading today's question…$/`. Extend a test's title where it does not yet name what it now reads -- covers DAILY-04, DAILY-06 label, DAILY-07, DAILY-11, DAILY-14.
- [x] `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx` -- in the test at 104, assert `card` has classes `border-2` and `border-dashed` -- covers DAILY-06 dashed.
- [x] `src/components/DailyQuestion/__tests__/StreakUp.test.tsx` (new) -- render `StreakUp` on its own with `motion/react` mocked so each `m.<tag>` renders the plain tag and keeps its `initial` and `animate` props readable (JSON in `data-initial` / `data-animate`), and `useReducedMotion` reads a hoisted flag. Tests: the ring's flame with motion on and with Reduce Motion on (`it.each`), and the number slot with motion on, as the matrix rows state -- covers DAILY-28.
- [x] Red and green runs -- for each of the 8 lines break the app once (the edit the matrix names; for DAILY-28's flame, once per mode), run that test file, record the failing test and its message, restore with `git checkout -- <app file>`, run again, record green. Write a table of the 8 lines (test, break, red, green) under Implementation Notes.

**Acceptance Criteria:**
- E17-REQ-22: WHEN `npx vitest run src/components/DailyQuestion` runs on the unchanged app, every test shall pass, the 8 tests of the matrix included.
- INV-7: WHEN the behaviour a matrix row names is broken, that row's test shall fail on the assertion this story added.
- INV-5: The diff shall remove or rewrite no existing assertion.
- INV-1: The commit shall hold only the three test files and this plan.
- INV-6: No changed test file shall pass 1,000 lines.
- E17-REQ-31, E17-REQ-32: IF a line is already covered or the app differs from it, THEN the plan shall name the existing test or carry a `deferred` item, and no test shall be added for it.

## Implementation Notes

**What was added.** No app file changed; `git status --short` after the last restore shows only the three test files and this plan.

- `DailyQuestion.test.tsx` (668 to 678 lines): a file-local `pickLabel(testId)` and one exact-text assertion in each of the five tests. All five titles were extended to name what they now read; no assertion was removed or rewritten (the diff's only removed lines are those five titles).
- `DailyQuestion.nudge.test.tsx` (480 to 481 lines): `expect(card).toHaveClass('border-2', 'border-dashed')` in the test at 104.
- `StreakUp.test.tsx` (new, 135 lines, 4 test cases): the `it.each` over the two modes reads what both share (the number of flames in the ring, the top one `fill-current text-fire` on a `bg-fire-tint` layer); a second test reads what only the motion mode has (the unfilled `text-ash-ink` flame on `bg-ash-tint` underneath, the orange layer's opacity 0 to 1); a third reads the number slot.

**E17-REQ-31, checked again at `4b4913fd`.** `grep` over `src` and `tests` for "Send my pick", "Your pick", "Loading today", `border-dashed` and `daily-streak-up-ring` finds no assertion on any of the 8 lines: the hits are comments and test titles, the unrelated sentence "Your pick could not be sent." (`DailyQuestion.test.tsx`, `dailyQuestionApi.test.ts`), and `StreakRow.test.tsx:161`, which reads `border-dashed` on the streak row's day slots, a different component from the waiting card. No line was already covered, and the app matches every line, so nothing is deferred (E17-REQ-32).

**Red and green (INV-7).** Each break was a temporary edit of the app file, run against that row's test file with `npx vitest run <file>`, then undone with `git checkout -- <app file>`. Green is the run on the restored app: `npx vitest run src/components/DailyQuestion`, 13 files, 315 tests, all passing.

| Line | Test | Break (temporary) | Red | Green |
|------|------|-------------------|-----|-------|
| DAILY-04 | `DailyQuestion.test.tsx` "no picks: … a disabled "Send my pick" and the partner status" | `DailyQuestion.tsx`: the button's words "Send my pick" changed to "Send" | 1 failed, 36 passed: `toHaveTextContent(/^Send my pick$/)` at line 90 | passes |
| DAILY-06 label | `DailyQuestion.test.tsx` "waiting: shows the own pick under "Your pick" and its time as h:mm AM/PM" | `DailyQuestion.tsx:506`: `label="Your pick"` emptied | 1 failed, 36 passed: `toHaveTextContent(/^Your pick$/)` at line 167 | passes |
| DAILY-06 dashed | `DailyQuestion.nudge.test.tsx` "shows the dashed waiting card with the partner line and an enabled Nudge button" | `DailyQuestion.tsx:320`: `border-dashed` removed | 1 failed, 27 passed: `toHaveClass("border-2 border-dashed")` at line 110 | passes |
| DAILY-07 | `DailyQuestion.test.tsx` "reveal with different picks: both option texts, the own one under "You", and "Different picks"" | `DailyQuestion.tsx:517`: `label="You"` emptied | 1 failed, 36 passed: `toHaveTextContent(/^You$/)` at line 183 | passes |
| DAILY-11 | `DailyQuestion.test.tsx` "offline send: queues the pick, sends nothing, and shows it as the own pick under "Your pick" with no options" | `DailyQuestion.tsx:445`: `label="Your pick"` emptied | 1 failed, 36 passed: `toHaveTextContent(/^Your pick$/)` at line 403 | passes |
| DAILY-14 | `DailyQuestion.test.tsx` "shows the loading line, "Loading today's question…", while the first fetch is pending" | `DailyQuestion.tsx:980`: the words changed to "Loading…" | 1 failed, 36 passed: `toHaveTextContent(/^Loading today's question…$/)` at line 238 | passes |
| DAILY-28 flame, motion on | `StreakUp.test.tsx` "the ring's top flame is filled and orange on an orange layer: with motion" and "with motion, the orange layer goes from hidden to shown over an unfilled grey flame" | `StreakUp.tsx:73-80`: the orange layer and its flame removed | 2 failed, 2 passed: "expected [ SVGSVGElement ] to have a length of 2 but got 1" at lines 95 and 106 | passes |
| DAILY-28 flame, Reduce Motion on | `StreakUp.test.tsx` "the ring's top flame is filled and orange on an orange layer: with Reduce Motion, where it is the only flame" | `StreakUp.tsx:59`: the orange flame removed | 1 failed, 3 passed: "expected [] to have a length of 1 but got +0" at line 95 | passes |
| DAILY-28 number | `StreakUp.test.tsx` "with motion, the old total leaves upward, hidden from readers, and the new one comes up from below" | `StreakUp.tsx:91-99`: the outgoing number removed | 1 failed, 3 passed: "expected <span> to have a length of 2 but got 1" at line 121 | passes |

Each of the two "Your pick" breaks (445 and 506) failed only its own test. One more break, beyond the matrix, proved the fade assertion on its own: with the orange layer at `StreakUp.tsx:73-80` made a plain `<span>` (flame kept), "with motion, the orange layer goes from hidden to shown over an unfilled grey flame" failed at line 112 ("expected undefined to be +0") and the other three passed.

**Verification run.** `npx vitest run src/components/DailyQuestion`: 13 files, 315 tests passed. `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:unit`: 344 files, 6,539 tests passed. Longest file in `src/components/DailyQuestion/__tests__`: `DailyQuestion.celebration.test.tsx`, 977 lines, untouched.

**Main session's own red run, 2026-12-03.** With all the breaks in at once (`DailyQuestion.tsx`: the button's words to "Send", both `label="Your pick"` and `label="You"` emptied, `border-dashed` removed, the loading words to "Loading…"; `StreakUp.tsx`: `fill-current` taken off both orange flames and the outgoing number changed from `held - 1` to `held`), `npx vitest run` on the three test files gave 10 failed, 59 passed: the six changed tests and the four `StreakUp.test.tsx` cases, and no other. Both app files were then restored with `git checkout`; `git status --short` showed the three test files and this plan only.

**Review patches, 2026-12-03, applied by the main session** (the builder could only be resumed in the background, which an unattended run does not allow). Both in `StreakUp.test.tsx`, now 138 lines:

- The number test also reads where the old total starts (`initial`: `y` 0, opacity 1) and where the new one ends (`animate`: `y` 0). Red and green for each added check, each a temporary edit of `StreakUp.tsx` undone with `git checkout`:

| Added check | Break (temporary) | Red | Green |
|-------------|-------------------|-----|-------|
| The old total starts shown | `StreakUp.tsx:94`: `initial` opacity 1 changed to 0 | 1 failed, 3 passed: "expected +0 to be 1" | passes |
| The new total ends in its place | `StreakUp.tsx:103`: `animate` `y: '0%'` changed to `'100%'` | 1 failed, 3 passed: "expected 100 to be +0" | passes |

- The streak passed to `StreakUp` is `doneTodayStreak(5)`, a streak the server can answer (5 done dates in a row ending on the fixture day), instead of `fixtureDayStreak({ held: 5, run: 3 })`, whose counts did not match its week. No assertion changed: the tests read `held` alone.

Verification after the patches: `npx vitest run src/components/DailyQuestion` 13 files, 315 tests passed; `npm run typecheck` exit 0; `npm run lint` exit 0; `npm run test:unit` 344 files, 6,539 tests passed.

## Plan Change Log

- 2026-12-03 (build): DAILY-28's flame is three test cases, not the `it.each`'s two alone. The grey flame underneath and the layer's fade exist only with motion on, so they sit in a test of their own instead of behind an `if` inside the `it.each`; a test with a branch can pass without running its assertions.

## Review Triage Log

### 2026-12-03 — Review pass
- verdicts: 3 findings — high 0, medium 1, low 2, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` `StreakUp.test.tsx`, the number test stays green when the old total starts hidden or the new total never reaches its place (INV-7, DAILY-28) — true: the test read the old total's end and the new total's start, not the old one's start or the new one's end `y`. Patched: three assertions added (old `initial` `y` 0 and opacity 1, new `animate` `y` 0); each seen red on the reviewer's own break and green restored (Implementation Notes).
  - `[low]` `[defer]` `StreakUp.test.tsx:17-47` repeats the `motion/react` mock of `DailyQuestion.celebration.test.tsx:44-73` (AGENTS.md, Shared test helpers), and Design Notes count the inline mocks wrong — true on both points. The duplicate is a low a developer meets only when changing the mock, and its fix is more than a direct correction (a new kit file and an edit of the 977-line sibling this plan keeps untouched), so step 04 would reject it; by this project's triage rule it goes to `deferred` for the ledger instead, with the shared fix named. The ledger has no open entry for it. The wrong count is corrected under `## Corrections`.
  - `[low]` `[patch]` `StreakUp.test.tsx:66` passes a streak the server cannot answer (`held: 5` with one done date, `run: 3`) — true: `fixtureDayStreak` takes overrides as given (`tests/unit/stores/dailyQuestionFixture.ts:233-240`). Patched: `doneTodayStreak(5)`; the four tests pass unchanged.
- lint suppressions the diff adds: none (`grep -c eslint-disable` on the diff: 0).
- test assertions the diff rewrites or removes: none. The diff's only removed lines are five test titles in `DailyQuestion.test.tsx`, each replaced by a longer title that names the label it now reads; every assertion under them is kept (INV-5).

## Design Notes

- **Extend, do not duplicate.** Six of the 8 lines are a label or a class on a screen an existing test already renders, so each gets one assertion there rather than a second test that renders the same state again. The two JSX sites of "Your pick" (445 and 506) are read by two different tests, so each break fails only its own.
- **Exact text.** `toHaveTextContent('You')` also matches "Your pick", so every label is read with an anchored pattern.
- **`StreakUp` on its own.** The flame and the number are drawn by `StreakUp` from `streak.held` alone (the old total is `held - 1`), so the test renders it directly, as `Milestone.test.tsx` does for the milestone screen, instead of copying the celebration file's 100 lines of store set-up.
- **A recording motion mock, kept in the new file.** "Leaving" and "arriving" are motion props, and timers would make the test slow and flaky, so the mock keeps `initial` and `animate` readable and the test checks direction only: the old number ends at opacity 0 with a negative `y`; the new one starts at opacity 0 with a positive `y` and ends at opacity 1. Exact distances and timings are not pinned. The celebration file's mock drops those props and stays as it is: 20 files mock `motion/react` inline, there is no shared one, and that file is 23 lines under the limit.

## Verification

**Commands:**
- `npx vitest run src/components/DailyQuestion` -- expected: all pass
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npm run test:unit` -- expected: all pass
- `wc -l src/components/DailyQuestion/__tests__/*.tsx` -- expected: none over 1,000
- `git status --short` -- expected: only the three test files and this plan

## Corrections

- 2026-12-03: Design Notes say "20 files mock `motion/react` inline". Wrong: the count was cut short by a 20-line limit on the search output. `grep -rl "vi.mock('motion/react'" src tests | wc -l` gives 56 with the new file, 55 without it. That no shared mock exists is right.
- 2026-12-03: the Code Map names `fixtureDayStreak({ held: 5, run: 3 })` as the streak to pass to `StreakUp`. Superseded in review: the test passes `doneTodayStreak(5)` from the same fixture file, a streak the server can answer.
- 2026-12-03: Implementation Notes give `StreakUp.test.tsx` as 135 lines. After the review patches it is 138.

## Auto Run Result

Status: built

**Summary.** Tests only; no app file changed. All 8 Missing lines of DAILY-04, DAILY-06, DAILY-07, DAILY-11, DAILY-14 and DAILY-28 now have a component test that passes and was seen to fail with its behaviour broken (table under Implementation Notes). Six are one exact assertion added to the test that already renders that state: the send button reads "Send my pick"; the waiting screen's pick is labelled "Your pick"; the waiting card has a dashed outline; the reveal's own pick is labelled "You"; a pick kept on the phone is labelled "Your pick"; the loading line reads "Loading today's question…". Two are in a new file that renders the +1 screen on its own: the ring's filled orange flame, with motion on and with Reduce Motion on, and the old total leaving upward as the new one comes up from below. No line was already covered (E17-REQ-31) and the app matches every line (E17-REQ-32), so no line stays open.

**Files changed.**
- `src/components/DailyQuestion/__tests__/DailyQuestion.test.tsx` -- a `pickLabel` helper and five assertions (DAILY-04, DAILY-06 label, DAILY-07, DAILY-11, DAILY-14); five titles extended.
- `src/components/DailyQuestion/__tests__/DailyQuestion.nudge.test.tsx` -- the dashed outline assertion (DAILY-06).
- `src/components/DailyQuestion/__tests__/StreakUp.test.tsx` (new, 138 lines) -- four test cases for the flame and the number (DAILY-28).
- this plan.

**Review.** Quick lens, 3 findings: 2 patched, 1 deferred, 0 rejected. Patched counts by verdict: high 0, medium 1, low 1. Patched: the number test now also reads where the old total starts and where the new one ends (medium); the streak passed to the +1 screen is one the server can answer (low). Deferred: the new file's `motion/react` mock repeats the celebration file's (low). Follow-up review recommended: false (one medium patched, no high).

**Deferred (1 item in `deferred`).** The duplicated `motion/react` mock, with the shared fix named.

**Verification, run by the main session after the patches.**
- `npx vitest run src/components/DailyQuestion` -- 13 files, 315 tests passed.
- `npm run typecheck` -- exit 0.
- `npm run lint` -- exit 0.
- `npm run test:unit` -- 344 files, 6,539 tests passed.
- `wc -l` -- changed files 678, 481 and 138 lines; the longest in the folder is the untouched `DailyQuestion.celebration.test.tsx`, 977.
- `git status --short` -- the three test files and this plan only.
- Red runs: the builder's nine breaks (table), the main session's own run with every break in at once (10 failed, 59 passed, the 10 being this story's tests), and the two breaks for the review patch.

**Residual risks.**
- The dashed outline and the flame's colours are read from class names, because the unit tests' browser stand-in loads no stylesheet. A class that is present but draws nothing would not turn these tests red. No such defect is known.
- The duplicated mock, filed in `deferred`.
