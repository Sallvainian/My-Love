---
type: epic
title: "Test Review Fixes, Coverage Gaps and Four Bug Fixes, December 2026"
parent: initiative-my-love
covers: []
okrs: []
invariants: ["INV-1", "INV-2", "INV-3", "INV-4", "INV-5", "INV-6", "INV-7", "INV-8", "INV-9"]
sources: ["_bmad-output/test-artifacts/test-review/verified-findings-2026-12-02.md", "_bmad-output/test-artifacts/trace/traceability-matrix-system.md"]
companions: []
after: []
refined: true
risk: medium
status: done
---

# Test Review Fixes, Coverage Gaps and Four Bug Fixes, December 2026

## Description

The test review of 2026-12-02 was checked against the code, finding by finding. 43 findings hold: in 16 a test fails on a working app when a run crosses a day or minute change, and in 27 a test passes while the behaviour it names is broken. Stories 1 to 6 fix all 43, one story per section of the checked findings (A to G), with the narrowest fix each finding names.

The whole-app trace of 2026-12-03 lists what the app does that no test proves. Stories 11 to 23, the trace-gap stories, add the missing tests for all 18 top-priority (P0) items and for 35 of the 43 second-priority (P1) items below full coverage: 97 "Missing" lines in 53 items.

Four app bugs were found on 2026-12-03. Stories 7 to 10, the app-bug stories, fix them: a love note lost when a send fails before it reaches the thread (the partner lookup fails, or there is no partner), a photo's album row deleted when its stored file's delete failed, a Tags field in the photo upload dialog that is never saved and can block Upload, and a "Together for" card that counts a year as 365 days.

Stories 1 to 6 and 11 to 23 are the test stories: they change test files only. Stories 7 to 10 change the app.

## Outcome

A red test means the app is broken and a green test means the behaviour it names works, for every test the 43 findings name; every P0 item and 80 of the 88 P1 items of the trace have a test for each behaviour they state; and the four bugs are gone. Signal: every fix and every new test has its proof recorded in its story's plan, and a re-run of the trace reports P0 at 27 of 27 and P1 at 80 of 88 or more.

## Invariants

- **INV-1 — Test files only:** A test story shall change only test files, test support files, the simulator driver with its check scripts and manual, and ticket files.
- **INV-2 — App change needed:** IF a test story needs a change outside those files, THEN the builder shall record it in the deferred-work ledger instead of making it.
- **INV-3 — Red on break:** Each changed test of sections B, C, D, E, G and F items 8 and 9 shall fail while its named behaviour is broken.
- **INV-4 — Faked-clock proof:** The builder shall show each F item 1 to 5 fix by the old test failing under a faked clock crossing the finding's boundary.
- **INV-5 — Nothing narrowed:** Each rewritten assertion shall keep every check the assertion it replaces made.
- **INV-6 — File limits:** No changed test file shall pass 1,000 lines or wait on a fixed `setTimeout` pause.
- **INV-7 — New test red on break:** Each test a trace-gap story adds shall fail while the behaviour it names is broken.
- **INV-8 — Fix proven:** An app-bug story shall prove each behaviour its fix changes with a test that fails with the fix reverted.
- **INV-9 — Fix stays narrow:** An app-bug story shall change only the app behaviour its requirements name.

## Requirements

Section letters and item numbers are those of the source, the checked findings file.

- **E17-REQ-01 — Day-change guard:** WHEN a test of A items 3 to 12 starts, the test shall wait clear of the host's day change before its first date-dependent step.
- **E17-REQ-02 — Two zones' midnights:** WHEN a late-answer browser test starts, the test shall wait clear of midnight in Pacific/Pago_Pago and in Pacific/Kiritimati before it reads a zone's day.
- **E17-REQ-03 — Helper takes the turns:** WHERE a caller names the turns to avoid, the day-change wait helper shall wait clear of those turns.
- **E17-REQ-04 — Dates seeded:** Each section B browser test shall seed the couple dates and birthdays it expects before sign-in.
- **E17-REQ-05 — Literal text:** Each section B browser test shall assert the literal formatted text of each date it seeded.
- **E17-REQ-06 — Rows restored:** WHEN a section B browser test ends, the test shall restore the rows it seeded on its worker's own pair.
- **E17-REQ-07 — Server answer first:** WHEN a section C test loads or reloads a page, the test shall wait for that page's server answer before its checks run.
- **E17-REQ-08 — Exact error:** Each section D error test shall assert the exact message or code of the error its finding names.
- **E17-REQ-09 — Queries counted:** Each section D page-count test shall assert the number of queries the service sent before it checks them.
- **E17-REQ-10 — Held flag:** The daily-nudge API test shall assert the nudge's held flag against a value the test computes from the host clock.
- **E17-REQ-11 — Closing instant:** The daily-nudge API test shall assert that `closes_at` equals the host-local midnight after the seeded day.
- **E17-REQ-12 — Refusal code:** The love-note push API test shall assert the refusal's error code on the forged write and on the count call.
- **E17-REQ-13 — Image note's sound:** The send-push payload test shall assert that a love note with an image carries the sound `default`.
- **E17-REQ-14 — Pinned clock:** Each test of section F items 1 to 5 shall pin the clock, so its result is the same at every hour and minute.
- **E17-REQ-15 — Timeout bound:** Each "bounds the request" test of the Daily API shall assert that the request carries the signal `AbortSignal.timeout` gave for `REQUEST_TIMEOUT_MS`.
- **E17-REQ-16 — Transport code:** The `fetchDailyDay` and `fetchCoupleStreak` error tests shall assert the error's name and its code `transport`.
- **E17-REQ-17 — Finding no longer true:** IF a finding no longer holds in the current code, THEN the builder shall record the evidence in the plan instead of changing the test.

Item ids (AUTH-01 and the like) and "Missing" lines in E17-REQ-18 to E17-REQ-32 are those of the trace's Gap Analysis.

- **E17-REQ-18 — Sign-in screen:** The sign-in screen tests shall cover each Missing line of AUTH-01, AUTH-02 and AUTH-04.
- **E17-REQ-19 — Sign-out and account change:** The sign-out tests shall cover each Missing line of AUTH-11, AUTH-13, AUTH-16, AUTH-17, HOME-07 and NOTES-23.
- **E17-REQ-20 — Partner, bell and Daily server rules:** The server tests shall cover each Missing line of AUTH-29, AUTH-30, SHELL-12, SHELL-23 and DAILY-02.
- **E17-REQ-21 — Pictures on the server:** The server tests shall cover each Missing line of NOTES-14, NOTES-15 and PHOTO-10.
- **E17-REQ-22 — Daily screen:** The Daily tests shall cover each Missing line of DAILY-04, DAILY-06, DAILY-07, DAILY-11, DAILY-14 and DAILY-28.
- **E17-REQ-23 — Partner linking:** The Partner tests shall cover each Missing line of AUTH-21, AUTH-22, AUTH-23 and AUTH-26.
- **E17-REQ-24 — Home:** The Home tests shall cover each Missing line of HOME-01, HOME-08, HOME-11 and HOME-13.
- **E17-REQ-25 — Date pages:** The date page tests shall cover each Missing line of HOME-18, HOME-20, HOME-21 and HOME-24.
- **E17-REQ-26 — Love Notes:** The Love Notes tests shall cover each Missing line of NOTES-06, NOTES-11, NOTES-12, NOTES-13, NOTES-16 and NOTES-20.
- **E17-REQ-27 — Photo album and viewer:** The Photos tests shall cover each Missing line of PHOTO-01, PHOTO-02 and PHOTO-07.
- **E17-REQ-28 — Photo upload:** The upload tests shall cover each Missing line of PHOTO-03 and PHOTO-04.
- **E17-REQ-29 — Dock, bell and offline strip:** The shell tests shall cover each Missing line of SHELL-03, SHELL-05, SHELL-10, SHELL-18 and SHELL-33.
- **E17-REQ-30 — iPhone sign-out:** A simulator check shall cover each Missing line of AUTH-15 and SHELL-25 by running the iPhone app's own code.
- **E17-REQ-31 — Line already covered:** IF an existing test already covers a Missing line, THEN the builder shall record that test in the plan instead of adding one.
- **E17-REQ-32 — App differs from the trace:** IF the app differs from what a trace item states, THEN the builder shall record it in the ledger and leave that line open.
- **E17-REQ-33 — Note kept:** IF the partner lookup fails during a love-note send, THEN Love Notes shall keep the text and the picture in the composer.
- **E17-REQ-34 — Nothing sent:** IF the partner lookup fails during a love-note send, THEN Love Notes shall add no note to the thread and send none.
- **E17-REQ-35 — True reason:** IF the partner lookup fails during a love-note send or retry, THEN Love Notes shall show the failure's reason, never "Partner not configured".
- **E17-REQ-36 — Photo kept:** IF the stored file's delete fails, THEN the photo delete shall keep the album row and report the delete as failed.
- **E17-REQ-37 — File already gone:** WHEN the stored file is already gone, the photo delete shall remove the album row.
- **E17-REQ-38 — No Tags field:** The photo upload dialog shall show no Tags field.
- **E17-REQ-39 — Upload enabled:** WHILE the dialog is on its preview step, the photo upload dialog shall enable Upload.
- **E17-REQ-40 — Calendar years:** The "Together for" card shall count one year for each anniversary of the start date and time that has passed.
- **E17-REQ-41 — Days since the anniversary:** The "Together for" card shall count its days from the latest anniversary of the start date and time.
- **E17-REQ-42 — No partner:** IF an account with no partner sends a love note, THEN Love Notes shall keep the text and the picture in the composer.
- **E17-REQ-43 — Any failed send:** IF a love-note send fails before a note reaches the thread, THEN Love Notes shall keep the text and the picture in the composer.

## Story Coverage Matrix

| Story | Section and findings, bug, or trace items | Requirements Covered | Binding Invariants |
| --- | --- | --- | --- |
| **1** | A: 11 findings in 10 browser specs that fail when a run crosses a day change | E17-REQ-01, E17-REQ-02, E17-REQ-03, E17-REQ-17 | INV-1, INV-2, INV-5, INV-6 |
| **2** | B: 4 findings, 2 browser tests whose expected dates are leftovers | E17-REQ-04, E17-REQ-05, E17-REQ-06, E17-REQ-17 | INV-1, INV-2, INV-3, INV-5, INV-6 |
| **3** | C: 13 findings, 9 fixes, checks after a reload | E17-REQ-07, E17-REQ-17 | INV-1, INV-2, INV-3, INV-5, INV-6 |
| **4** | D: 4 findings in 2 unit test files under `tests/unit` | E17-REQ-08, E17-REQ-09, E17-REQ-17 | INV-1, INV-2, INV-3, INV-5, INV-6 |
| **5** | E and G: 3 findings in 2 API tests, and 1 in an Edge Function test | E17-REQ-10, E17-REQ-11, E17-REQ-12, E17-REQ-13, E17-REQ-17 | INV-1, INV-2, INV-3, INV-5, INV-6 |
| **6** | F: 7 findings in 6 unit test files under `src` | E17-REQ-14, E17-REQ-15, E17-REQ-16, E17-REQ-17 | INV-1, INV-2, INV-3, INV-4, INV-5, INV-6 |
| **7** | App bug 1: a love note lost when a send fails before it reaches the thread (a failed partner lookup, no partner) | E17-REQ-33, E17-REQ-34, E17-REQ-35, E17-REQ-42, E17-REQ-43 | INV-5, INV-6, INV-8, INV-9 |
| **8** | App bug 2: a photo's album row deleted when its file's delete failed | E17-REQ-36, E17-REQ-37 | INV-5, INV-6, INV-8, INV-9 |
| **9** | App bug 3: the upload dialog's Tags field | E17-REQ-38, E17-REQ-39 | INV-5, INV-6, INV-8, INV-9 |
| **10** | App bug 4: "Together for" counts a year as 365 days | E17-REQ-40, E17-REQ-41 | INV-5, INV-6, INV-8, INV-9 |
| **11** | Trace: AUTH-29, AUTH-30, SHELL-12, SHELL-23, DAILY-02 (10 Missing lines) | E17-REQ-20, E17-REQ-31, E17-REQ-32 | INV-1, INV-2, INV-5, INV-6, INV-7 |
| **12** | Trace: NOTES-14, NOTES-15, PHOTO-10 (7 Missing lines) | E17-REQ-21, E17-REQ-31, E17-REQ-32 | INV-1, INV-2, INV-5, INV-6, INV-7 |
| **13** | Trace: AUTH-01, AUTH-02, AUTH-04 (7 Missing lines) | E17-REQ-18, E17-REQ-31, E17-REQ-32 | INV-1, INV-2, INV-5, INV-6, INV-7 |
| **14** | Trace: AUTH-11, AUTH-13, AUTH-16, AUTH-17, HOME-07, NOTES-23 (8 Missing lines) | E17-REQ-19, E17-REQ-31, E17-REQ-32 | INV-1, INV-2, INV-5, INV-6, INV-7 |
| **15** | Trace: DAILY-04, DAILY-06, DAILY-07, DAILY-11, DAILY-14, DAILY-28 (8 Missing lines) | E17-REQ-22, E17-REQ-31, E17-REQ-32 | INV-1, INV-2, INV-5, INV-6, INV-7 |
| **16** | Trace: AUTH-21, AUTH-22, AUTH-23, AUTH-26 (6 Missing lines) | E17-REQ-23, E17-REQ-31, E17-REQ-32 | INV-1, INV-2, INV-5, INV-6, INV-7 |
| **17** | Trace: HOME-01, HOME-08, HOME-11, HOME-13 (8 Missing lines) | E17-REQ-24, E17-REQ-31, E17-REQ-32 | INV-1, INV-2, INV-5, INV-6, INV-7 |
| **18** | Trace: HOME-18, HOME-20, HOME-21, HOME-24 (4 Missing lines) | E17-REQ-25, E17-REQ-31, E17-REQ-32 | INV-1, INV-2, INV-5, INV-6, INV-7 |
| **19** | Trace: NOTES-06, NOTES-11, NOTES-12, NOTES-13, NOTES-16, NOTES-20 (11 Missing lines) | E17-REQ-26, E17-REQ-31, E17-REQ-32 | INV-1, INV-2, INV-5, INV-6, INV-7 |
| **20** | Trace: PHOTO-01, PHOTO-02, PHOTO-07 (7 Missing lines) | E17-REQ-27, E17-REQ-31, E17-REQ-32 | INV-1, INV-2, INV-5, INV-6, INV-7 |
| **21** | Trace: PHOTO-03, PHOTO-04 (10 Missing lines) | E17-REQ-28, E17-REQ-31, E17-REQ-32 | INV-1, INV-2, INV-5, INV-6, INV-7 |
| **22** | Trace: SHELL-03, SHELL-05, SHELL-10, SHELL-18, SHELL-33 (8 Missing lines) | E17-REQ-29, E17-REQ-31, E17-REQ-32 | INV-1, INV-2, INV-5, INV-6, INV-7 |
| **23** | Trace: AUTH-15, SHELL-25 (3 Missing lines) | E17-REQ-30, E17-REQ-31, E17-REQ-32 | INV-1, INV-2, INV-6, INV-7 |

## Done when

- Each story's test commands pass on the local stack, and `npm run typecheck`, `npm run lint` and `npm run test:unit` pass.
- The six plans together account for all 43 findings (11, 4, 13, 4, 3 and 1, 7), each with its proof or with the evidence that it no longer holds (E17-REQ-17).
- For sections B, C, D, E and G and for F items 8 and 9, each plan records the failing run with the behaviour broken and the passing run with the code restored (INV-3); story 1's plan records the same two runs for the helper's new unit cases (E17-REQ-03).
- For F items 1 to 5, the plan records the old test failing under the faked clock with app code untouched, and the fixed test passing (INV-4).
- For A items 3 to 12, the reviewer has read each guard call and confirmed it sits before the test's first date-dependent seed, clear or read (E17-REQ-01).
- Outside stories 7 to 10, the branch's changed files are test files, test support files, the simulator driver with its check scripts and manual, and ticket files only; no changed test file is over 1,000 lines (INV-1, INV-6).
- The thirteen plans of stories 11 to 23 together list all 97 Missing lines (29 in the 18 P0 items, 68 in the 35 P1 items), each with the test that covers it and that test's failing run with the behaviour broken (INV-7), or the existing test that already covers it (E17-REQ-31), or its ledger entry (E17-REQ-32).
- Each plan of stories 7 to 10 records, for each behaviour its fix changes, a test failing with the fix reverted and passing with it back (INV-8), and the story's diff changes only what its requirements name (INV-9).
- For stories 7, 9 and 10, the builder took a Playwright screenshot at 390x844 of each state the story changed, opened each one and named them in the plan, and the reviewer opened them too; story 9's measuring test passes, and fails with the change reverted.
- Story 23's check script exits 0 on a booted simulator against the local stack, and its plan records that run.
- After the epic is merged, a re-run of the whole-app trace reports every P0 item at FULL (27 of 27) and at least 80 of the 88 P1 items at FULL, apart from lines a ledger entry holds open (INV-2, E17-REQ-32).
- On the pull request, the `changes` job gated in Lint & Type Check (which runs the Edge Function tests), Unit Tests, Backend Tests and E2E, and each passed.

## Boundaries

- Non-goal for the test stories (1 to 6 and 11 to 23): any change to what the app does or shows; they change no screen, so no screenshot or measurement check applies to them.
- Non-goal for the app-bug stories (7 to 10): any app change E17-REQ-33 to E17-REQ-43 do not name. The words an account with no partner sees ("Partner not configured"), a picture note that fails after it is in the thread, a photo delete whose file delete succeeds, and the upload dialog's caption field stay as they are.
- Non-goal: the six P1 trace items that need the iPhone app (HOME-29, HOME-30, NOTES-21, SHELL-24, SHELL-26, SHELL-31), and the two other P1 items left out, AUTH-05 and SHELL-19 (Notes).
- Non-goal: the trace's 21 P2 items below full coverage.
- Non-goal: the 65 findings the source lists as not holding, and the one it lists as not established (`tests/e2e/auth/sign-in-first-frame.spec.ts:114`).
- Non-goal: the two file-length findings, open as DW-599 and DW-603.
- Non-goal: the optional larger steps the source names beside a narrowest fix (E item 1's zone change, D item 10's exact range, F item 9's three guarded sites), and the report fixes the source rejects.
- Non-goal for stories 1 to 6: new tests, other than the helper's unit cases (E17-REQ-03).
- Must not change: any device's clock; time is faked inside tests only.
- Must not: run anything on a real phone. Story 23 runs on a simulator only, and never erases or deletes a simulator.

## References

- source — _bmad-output/test-artifacts/test-review/verified-findings-2026-12-02.md, sections A to G (each entry: the test, the condition for a wrong result, the narrowest fix)
- source — _bmad-output/test-artifacts/trace/traceability-matrix-system.md, section Gap Analysis (each item: what it states, and a "Missing" line for each behaviour no test proves) and section Detailed Mapping (each item's tests and its recommended test)
- driver — scripts/sim-driver/README.md (the simulator commands story 23's check uses, their needs and limits)
- parent — _bmad-output/initiative-my-love/initiative-my-love.md, Notes (covers no R line)
- rule — AGENTS.md, section Known pitfalls (rewritten assertions keep what the old one checked; a changed test fails with its code reverted; day-change waits; the 1,000-line limit)
- earlier — _bmad-output/initiative-my-love/tickets/epic-test-review-remediation/epic-test-review-remediation.md (the 2026-09-25 and 2026-10-03 reviews)

## Notes

- Decision: 2026-12-03 (owner) one epic for the 43 findings of sections A to G, test-only, one story per section, the narrowest fix for each.
- Decision: 2026-12-03 (owner) proofs by kind. Red on break for sections B, C, D, E, G and F items 8 and 9. A faked clock for F items 1 to 5: the old test fails across the boundary with app code untouched, the fixed test passes, both runs in the plan, no kept test. For the one-line guards in A: the call's place, confirmed by the reviewer reading, and the spec still passing. For A item 2: the helper's new unit cases, which fail with the helper change taken out.
- Decision: 2026-12-03 (owner) the one-line guards of section A are findings 3 to 12, finding 12 (`partner-streak.spec.ts`) included; the owner's first wording said "items 3 to 11".
- Decision: 2026-12-03 (owner) all six stories approved. The build starts only on a separate yes.
- Decision: 2026-12-03 (PO) section G's one test joins story 5 (the owner left the choice to the PO): one added line is too small for a story, and it is the same subject, push. Story 5 runs two commands.
- Decision: 2026-12-03 (PO) build order as the owner listed, 1 to 6. Story 3 waits on stories 1 and 2 because they change the same files (`love-notes-reply.spec.ts`, both notification-bell specs, `date-pages.spec.ts`).
- Decision: 2026-12-03 (PO) the epic sits after epic 16 and before epic 10, which is not refined yet. Epic 10's `after` names story 5: both change `supabase/functions/send-push/payload.test.ts`, where epic 10 deletes the mood, poke and kiss builder tests.
- Decision: 2026-12-03 (PO) story 3 moves the bell's read glob into `tests/support/helpers/reads.ts` and points `daily-late-answer.spec.ts` (which defines it locally) and `login.spec.ts` (which types it) at the one constant, because AGENTS.md keeps read globs there and moves a helper a sibling spec defines locally. No check in those two specs changes.
- Decision: 2026-12-03 (PO) risk medium, from story 1: it changes the day-change wait helper, which 20 spec files call. The other stories are low.
- Decision: 2026-12-03 (PO) no epic PRD, UX or architecture run: the work is test-only and the source settles every fix.
- Decision: 2026-12-03 (PO) built in one unattended run; no ticket needs a person and none has a checkpoint: tests and the recorded proofs decide done. The initiative's 2026-11-29 decision applies: one review of the whole epic, aimed at the seams between its stories, before it closes.
- A break made for a proof (app code, a local database grant, a routed answer) is temporary and never committed. A database break is made on the local stack only and undone in the same step; no migration is added.
- Code: the source was checked at `d22202e7` (2026-12-02). Read at `749ae1dd` (2026-12-03): seven later commits changed eight of the cited files (the four `tests/e2e/daily` specs of section A, `daily-pinned-line.spec.ts`, `tests/support/helpers/events.ts`, `tests/unit/helpers/events.test.ts`, `supabase/functions/send-push/payload.test.ts`), so their line numbers have moved; find each place by the call the finding names. None of the ten section A specs calls the guard at the place its finding names (`daily-streak.spec.ts` calls it in one newer test only, not in its `beforeEach`). Three files sit just under the limit of INV-6: `Settings.datePages.test.tsx` 981 lines, `Settings.eventPages.test.tsx` 980, `dailyQuestionApi.test.ts` 980.
- Decision: 2026-12-03 (owner) the epic is widened from two more sources. A: the whole-app trace of 2026-12-03, all 18 P0 gaps and 35 of the 43 P1 items below FULL, so 80 of the 88 P1 items are FULL; the six P1 iPhone items (HOME-29, HOME-30, NOTES-21, SHELL-24, SHELL-26, SHELL-31) are left out; test files only. B: four app bugs found on 2026-12-03; these stories change the app, so INV-1 and INV-2 bind the test stories only.
- Decision: 2026-12-03 (owner) a new story that touches a file one of stories 1 to 6 changes comes after that story.
- Decision: 2026-12-03 (PO) the two other P1 items left out are AUTH-05 and SHELL-19 (the owner left the pick to the PO). AUTH-05 needs Apple's sign-in sheet in the iPhone app, like the six. Half of SHELL-19's missing test covers moods, pokes and kisses, which epic 10 removes.
- Decision: 2026-12-03 (PO) 17 new stories. The four bugs come first (7 to 10), one story each, so the tests written after them describe the fixed app. The trace gaps follow, one story per subject (11 to 23), those holding a P0 item first (11 to 15), then P1 only (16 to 22). Story 23, the simulator check, holds two P0 items but is last: it alone needs a booted simulator and the Mac unlocked, so nothing waits behind it.
- Decision: 2026-12-03 (PO) waits between stories, each because both change the same files: 11 after 5 (the push API specs and the one `push_sender_settings` row), 17 after 10 (the Together card and its tests), 18 after 6 (the Settings date page tests), 19 after 7 (the love-note send code and its tests), 20 after 8 (the photo delete and its tests), 21 after 9, 19 and 20 (the upload dialog, the tests of the picture check and shrinking that Love Notes and Photos share, and the Photos test files), 22 after 3 (the notification-bell specs).
- Decision: 2026-12-03 (PO) no UX or architecture run for stories 7 to 10: they remove a field and correct words and a count, and add no screen, control or contract.
- Decision: 2026-12-03 (PO) risk stays medium: story 7 changes the love-note send path, where a wrong fix loses or repeats a note, and story 23 depends on the simulator. The other new stories are low.
- Decision: 2026-12-03 (owner, confirming the PO's reading) AUTH-15 and SHELL-25 are proven by a simulator check script like `scripts/sim-driver/check-pushed-streak.zsh`, not a Mac-compiled test like `scripts/pushed-streak/test.zsh` as the owner wrote. The sign-out code (the badge clear in `AppBadge.swift`, the reminder and push plugins) runs only inside iOS; making it Mac-compilable needs an app change, which a test story may not make.
- Decision: 2026-12-03 (owner) "log out offline" (SHELL-25) is shown on the simulator with the app's server unreachable (the driver's proxy stopped), since a simulator shares the Mac's network and the Mac is never taken offline. The app then still believes it is online and gives up on the server after 3 seconds; the iPhone code that clears reminders, notifications and the badge is the same either way.
- Decision: 2026-12-03 (owner) for "pushes stop" (AUTH-15, SHELL-25) the check runs the real sign-out and reads that the device's registration is gone from the local server. It does not wait for a push from Apple that never comes: the driver's manual says Apple can drop or hold a push, so no banner proves nothing.
- Assumption: the account switch without a log out is made on the simulator by ending the first account's sign-in on the local server and signing in as the driver's other couple.
- Decision: 2026-12-03 (owner) the reason E17-REQ-35 names is what a text note already shows when its lookup fails: the offline sentence when the device is offline, otherwise the lookup's own reason, or "Failed to send note" when it has none. It shows once, in the Love Notes banner, as the app's other refused sends do, with no second message from the composer.
- Assumption: E17-REQ-33 to E17-REQ-35 cover both send paths that hit the lookup (a picture note always, a text note when no partner is loaded yet), and the retry of a failed picture note for E17-REQ-35.
- Decision: 2026-12-03 (owner) a start on 29 February has its anniversary on 28 February in other years, as the "Our anniversary" reminder already counts it (`getNextAnniversaryDate`).
- Assumption: Storage answers a delete of a file already gone with no error, so E17-REQ-37 needs no special case; story 8's builder confirms it on the local stack and records what Storage answers for a delete it refuses.
- Assumption: the "Together for" card's days are whole 24-hour periods since the latest anniversary in the device's time zone, so its hours, minutes and seconds stay in step.
- Assumption: a new test that fails because the app is wrong is not committed failing or skipped; its line goes to the ledger and stays open (E17-REQ-32), and the trace re-run counts it as open.
- Decision: 2026-12-03 (owner) the draft is approved: the 17 stories, their order, AUTH-05 and SHELL-19 left out, and story 23 as a simulator check. The build starts only on a separate yes.
- Decision: 2026-12-03 (owner) story 7 also keeps the note in the box for an account with no partner: typed words never vanish on a failed Send, whatever the reason (E17-REQ-42, E17-REQ-43). The words "Partner not configured" stay.
- Decision: 2026-12-03 (owner) epic 18 waits on four more stories, each because both change the same files: its story 1 on 17.7 (the love-note send code), 17.12 (the server test that nobody can edit a note, which story 18.1 rewrites for the sender) and 17.19 (the Love Notes tests); its story 3 on 17.23 (the simulator driver and its manual).
- Decision: 2026-12-03 (PO) all 17 story files are written and marked refined on the owner's instruction to write, check and commit them.
- Code: read at `48712296` (2026-12-03) for stories 7 to 23. Bug 1: `notesSlice.ts` throws a plain error for a failed lookup (1687-1689 for a text note with no partner loaded, 1759 for a picture note), the catch at 1941 stores its words and returns, and `MessageInput.tsx` empties the box when the send returns; the retry looks up at 2033 and throws at 2035. The picture path and the retry say "Partner not configured" because `getPartnerId` (`supabaseClient.ts:449`) answers a failed read as no partner. E17-REQ-34, E17-REQ-37 and the text note's reason already hold today, so their tests are guards and cannot fail with the fix reverted. Bug 2: `photoService.ts:449` logs the file delete's error and deletes the row. Bug 3: `PhotoUpload.tsx:222-238`; the upload sends the caption only. Bug 4: `TimeTogether.tsx:47-48`. `tests/unit/stores/signOutClearsAccountState.test.ts` is 1,173 lines, already over the limit of INV-6, so story 14's unit tests go in a new file. Near the limit: `DailyQuestion.celebration.test.tsx` 977 (story 15), `upload-love-note-image/handler.test.ts` 929 (story 12), `LoveNoteMessage.test.tsx` 894 (story 19), `tests/unit/App.eventsSession.test.tsx` 890 (story 17), and `tests/e2e/offline/needs-a-connection.spec.ts` 820, which items of stories 16, 19, 20 and 21 cite. Story 9 deletes the Tags field's own tests (`photoDialogsA11y.test.tsx`, "the upload tag error"); INV-5 does not hold a test of a removed field. HOME-20's impossible date cannot reach the Date page (a date field hands an impossible value on as empty), so story 18 tests the empty date on the page and records the parser test for the impossible one (E17-REQ-31). The unit tests' browser stand-in has no canvas and the shrinking code then returns the file untouched, so stories 19 and 21 run the real shrinking in a browser test. Story 11's test of the random pick must fail on a fixed order and never by chance.
- Decision: 2026-12-04 (owner) epic closed as done on the retrospective's accepted-with-open-items verdict. Two Done-when lines stay open outside the epic: `supabase test db` fails on a used local stack in the older files 55 and 56 (DW-672; CI's fresh stack passes), and the whole-app trace re-run waits on PR #579's merge (retrospective action 14). E17-REQ-36 holds for a delete answered with an error; a refused delete answered with no error stays open as DW-670.
