---
type: epic
title: "Test Review Fixes, December 2026"
parent: initiative-my-love
covers: []
okrs: []
invariants: ["INV-1", "INV-2", "INV-3", "INV-4", "INV-5", "INV-6"]
sources: ["_bmad-output/test-artifacts/test-review/verified-findings-2026-12-02.md"]
companions: []
after: []
refined: true
risk: medium
---

# Test Review Fixes, December 2026

## Description

The test review of 2026-12-02 was checked against the code, finding by finding. 43 findings hold: in 16 a test fails on a working app when a run crosses a day or minute change, and in 27 a test passes while the behaviour it names is broken. This epic fixes all 43, one story per section of the checked findings (A to G), with the narrowest fix each finding names. Only test files change; the app does not.

## Outcome

A red test means the app is broken and a green test means the behaviour it names works, for every test the 43 findings name. Signal: every fix has its proof recorded in its story's plan.

## Invariants

- **INV-1 — Test files only:** The epic shall change only test files, test support files and ticket files.
- **INV-2 — App change needed:** IF a fix needs a change outside test files, THEN the builder shall record it in the deferred-work ledger instead of making it.
- **INV-3 — Red on break:** Each changed test of sections B, C, D, E, G and F items 8 and 9 shall fail while its named behaviour is broken.
- **INV-4 — Faked-clock proof:** The builder shall show each F item 1 to 5 fix by the old test failing under a faked clock crossing the finding's boundary.
- **INV-5 — Nothing narrowed:** Each rewritten assertion shall keep every check the assertion it replaces made.
- **INV-6 — File limits:** No changed test file shall pass 1,000 lines or wait on a fixed `setTimeout` pause.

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

## Story Coverage Matrix

| Story | Section and findings | Requirements Covered | Binding Invariants |
| --- | --- | --- | --- |
| **1** | A: 11 findings in 10 browser specs that fail when a run crosses a day change | E17-REQ-01, E17-REQ-02, E17-REQ-03, E17-REQ-17 | INV-1, INV-2, INV-5, INV-6 |
| **2** | B: 4 findings, 2 browser tests whose expected dates are leftovers | E17-REQ-04, E17-REQ-05, E17-REQ-06, E17-REQ-17 | INV-1, INV-2, INV-3, INV-5, INV-6 |
| **3** | C: 13 findings, 9 fixes, checks after a reload | E17-REQ-07, E17-REQ-17 | INV-1, INV-2, INV-3, INV-5, INV-6 |
| **4** | D: 4 findings in 2 unit test files under `tests/unit` | E17-REQ-08, E17-REQ-09, E17-REQ-17 | INV-1, INV-2, INV-3, INV-5, INV-6 |
| **5** | E and G: 3 findings in 2 API tests, and 1 in an Edge Function test | E17-REQ-10, E17-REQ-11, E17-REQ-12, E17-REQ-13, E17-REQ-17 | INV-1, INV-2, INV-3, INV-5, INV-6 |
| **6** | F: 7 findings in 6 unit test files under `src` | E17-REQ-14, E17-REQ-15, E17-REQ-16, E17-REQ-17 | INV-1, INV-2, INV-3, INV-4, INV-5, INV-6 |

## Done when

- Each story's test commands pass on the local stack, and `npm run typecheck`, `npm run lint` and `npm run test:unit` pass.
- The six plans together account for all 43 findings (11, 4, 13, 4, 3 and 1, 7), each with its proof or with the evidence that it no longer holds (E17-REQ-17).
- For sections B, C, D, E and G and for F items 8 and 9, each plan records the failing run with the behaviour broken and the passing run with the code restored (INV-3); story 1's plan records the same two runs for the helper's new unit cases (E17-REQ-03).
- For F items 1 to 5, the plan records the old test failing under the faked clock with app code untouched, and the fixed test passing (INV-4).
- For A items 3 to 12, the reviewer has read each guard call and confirmed it sits before the test's first date-dependent seed, clear or read (E17-REQ-01).
- The branch's changed files are test files, test support files and ticket files only, none over 1,000 lines (INV-1, INV-6).
- On the pull request, the `changes` job gated in Lint & Type Check (which runs the Edge Function tests), Unit Tests, Backend Tests and E2E, and each passed.

## Boundaries

- Non-goal: any change to what the app does or shows; no screen changes, so no screenshot or measurement check applies.
- Non-goal: the 65 findings the source lists as not holding, and the one it lists as not established (`tests/e2e/auth/sign-in-first-frame.spec.ts:114`).
- Non-goal: the two file-length findings, open as DW-599 and DW-603.
- Non-goal: the optional larger steps the source names beside a narrowest fix (E item 1's zone change, D item 10's exact range, F item 9's three guarded sites), and the report fixes the source rejects.
- Non-goal: new tests, other than the helper's unit cases (E17-REQ-03).
- Must not change: any device's clock; time is faked inside tests only.

## References

- source — _bmad-output/test-artifacts/test-review/verified-findings-2026-12-02.md, sections A to G (each entry: the test, the condition for a wrong result, the narrowest fix)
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
