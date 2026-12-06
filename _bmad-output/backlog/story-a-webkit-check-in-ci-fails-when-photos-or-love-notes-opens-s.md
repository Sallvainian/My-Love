---
id: 14
type: story
title: "A WebKit check in CI fails when Photos or Love Notes opens slowly"
after: []
refined: false
hitl: false
risk: medium
---

# A WebKit check in CI fails when Photos or Love Notes opens slowly

## Description

A standing Playwright test in WebKit, the browser engine Safari and the iPhone app use, opens Photos and Love Notes from the dock with saved pictures on the device and fails when either screen shows later than a time limit. CI runs it by rule wherever it runs the browser tests, so no agent decides when it runs; it replaces the agent-judged picture and start-up rules the owner removed on 2026-12-05. Not ready to build until the proof's numbers are in Notes.

## Requirements

"The saved pictures" are the number and size of pictures the proof run in Notes records, and "the time limit" is set from that run's times. Photos "shows" on the first frame with its grid's tiles on screen; the thread "shows" on the first frame at the newest note.

- **REQ-01 — Photos speed check:** WHEN a dock tap opens Photos holding the saved pictures, the WebKit speed check shall fail if Photos shows after the time limit.
- **REQ-02 — Love Notes speed check:** WHEN a dock tap opens Love Notes holding the saved pictures, the WebKit speed check shall fail if the thread shows after the time limit.
- **REQ-03 — Runs by rule:** CI shall run the WebKit speed check on every pull request and push to `main` that runs the browser tests.
- **REQ-04 — Blocks the merge:** IF the WebKit speed check fails, THEN the `Test Summary` check shall fail.
- **REQ-05 — Limit proven on the slow build:** The time limit shall fail story 15.4's reverted Photos change and pass `main`, each in 10 CI runs of 10.

## Invariants & Boundaries

- Must not change: app code. The story adds a test, its Playwright project and CI steps. IF Photos or Love Notes on `main` shows after the time limit, THEN the build stops as blocked and reports the times; it fixes nothing.
- Must not change: story 19.1's one-spec `webkit` Playwright project, which stays out of CI; the speed check gets its own project.
- Must not change: which changes run the other CI stages, and `Test Summary`'s other checks.
- Out: timing in the iPhone app or on the simulator.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| Proof, before approval | A draft of the check in WebKit on the CI machine, 10 runs each, on `main`, on a scratch branch with story 15.4's Photos change put back (`20864cfb` undone), and on one with Love Notes' synchronous picture decoding put back | Notes record the pictures' number and size, each run's time to show for Photos and Love Notes on each build, and whether the slow builds' times stand apart from `main`'s | Run once before the story is approved (Unknown in Notes) |
| REQ-05 | The time limit | Above the slowest `main` run and below the fastest slow-build run that Notes record; the plan says how it was set | Plan |
| REQ-01, REQ-05 | The check on a scratch branch with story 15.4's Photos change put back | Red on Photos, 10 CI runs of 10 | CI runs linked in the plan |
| REQ-01, REQ-02, REQ-05 | The check on the story's branch | Green for Photos and Love Notes, 10 CI runs of 10 | CI runs linked in the plan |
| REQ-02 | The check on a scratch branch with the slow Love Notes build the proof used | Red on Love Notes, 10 CI runs of 10 | CI runs linked in the plan |
| REQ-03 | A pull request that changes a file under `src/` | The speed check's job runs | The pull request's checks |
| REQ-03 | A pull request that changes only a markdown file | The job is skipped, as the browser tests are | The `changes` job's outputs |
| REQ-04 | The scratch branch's pull request, where the check is red | `Test Summary` fails | The pull request's checks |
| Premise | Before each timed tap, the test checks that the pictures are saved on the device and that the screen it leaves is shown | Each holds, or the test fails naming it | Playwright |
| Signal | What the test times | From the dock tap to the first frame on which the screen shows, as Requirements define it; not the pictures filling in | Reviewer reads the test |
| Steady | A run the CI machine made slow | Does not fail `main`: the plan says how the test steadies its timing, and the 10 green runs show it | Plan, CI |

Verify: open a pull request that changes app code; its checks list the WebKit speed check, and `Test Summary` reads it.

## References

- retrospective — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/epic-saved-data-on-the-first-frame-retrospective.md, findings S1, P1, A5 and A6, and action 3
- story — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/tickets/bug-photos-shows-grey-tiles-and-fades-every-photo-in-on-each-visit.md (story 15.4, reverted at `20864cfb`)
- epic — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-tanstack-virtual/epic-love-notes-thread-on-tanstack-virtual.md, Notes (story 19.1's `webkit` project; why this story is not in epic 19)
- ci — .github/workflows/test.yml (the `changes`, `e2e-tests` and `test-summary` jobs)
- ci — .github/actions/setup-playwright-e2e/action.yml (installs Chromium only today)
- rule — AGENTS.md, sections Running and verifying (`test.yml` gates; `Test Summary`) and Maintained by hand (first frame: the Photos grid's and Love Notes' saved pictures)

## Notes

- Unknown: what does the proof run show? With story 15.4's Photos change put back, and with Love Notes' synchronous decoding put back, how long do Photos and Love Notes take to show in WebKit on the CI machine, against `main`? The story is not approved for a run until the numbers are here (owner, 2026-12-05; the rule from epic 16 for a story whose first criterion is "prove it or stop"). The loop-monitor session started the proof on GitHub CI on 2026-12-05 and sends the numbers.
- IF the proof shows the slow builds' times do not stand apart from `main`'s, THEN the story is not built as written and goes back to the owner.
- Decision: 2026-12-05 (owner) a backlog story, not part of epic 19, so that epic's run never stops on it. It is built only after stories 19.1 (the WebKit setup in `playwright.config.ts`, and the Love Notes list it times) and 19.3 (the shared helpers it moves, which the new spec imports) are done. The ticket tool cannot record a backlog story's wait on an epic's story, so `after` is empty and the PO checks both are done before approving this story.
- Decision: 2026-12-05 (owner) no agent decides when the check runs. It replaces the agent-judged picture and start-up rules removed in PRs #613 and #614.
- Decision: 2026-12-05 (PO, test tooling; owner agreed) the check runs wherever `test.yml` runs the browser tests (its `e2e` path gate), so a docs-only change skips it as it skips every test. The 10 runs are the nightly burn-in's count.
- Decision: 2026-12-05 (PO) risk medium: a limit set too tight fails `Test Summary` on every pull request, and one set too loose lets a slow screen through.
- Evidence: 2026-12-05 (epic 15 retrospective, P1, A5, A6) story 15.4 was timed in Chromium only; no WebKit or iPhone-app timing of Photos or Love Notes existed before the proof. Whether Playwright's WebKit on the CI machine shows the slowness the owner saw in the iPhone app is what the proof answers.
- Dropped: 2026-12-05 (owner) dropped after its proof ran; the owner gave no further reason. The proof (GitHub CI run 47607080190, branch `exp/webkit-speed-proof`, WebKit, 10 jobs): a 1,000 ms limit on the time from the dock tap to Photos' first painted frame told story 15.4's change put back (fastest 2,361 ms of 100 taps) from `main` (slowest 267 ms of 100) in every job; no limit told Love Notes with synchronous picture decoding put back from `main` (medians 549 and 556 ms). Owner, the same day: nobody saw Love Notes slow on the iPhone; that concern came from reading the code in the epic 15 retrospective (A5).
