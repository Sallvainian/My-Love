---
epic: epic-screens-show-the-truth-the-moment-they-open
date: 2026-12-02
verdict: accepted-with-open-items
criteria: declared
headless: false
---

# Retrospective: Screens Show the Truth the Moment They Open

Epic file: [epic-screens-show-the-truth-the-moment-they-open.md](epic-screens-show-the-truth-the-moment-they-open.md). Built by loop run `20261202-150950-c262` on branch `loop/integration`; this review read that branch at `177104c7`.

Going-in concerns (owner, 2026-12-02): weigh story 5 (the pushed streak) and how the tickets fit together. Both are answered first, under [What the owner asked to weigh](#what-the-owner-asked-to-weigh).

## Epic summary

### Tickets

All six are `done`. None is still at `built`, and none is unfinished. (`tickets.py status <folder>` printed no `pending_tickets` key; the six rows were read instead, each `status: done`, `state: done`.)

| Ref | Ticket | Risk | Review the build ran | Range on `loop/integration` | Commit |
|---|---|---|---|---|---|
| 16.1 | [Today's flame is filled once both have answered](tickets/story-today-s-flame-in-the-streak-week-row-is-filled-once-both-hav.md) ([plan](tickets/story-today-s-flame-in-the-streak-week-row-is-filled-once-both-hav-plan.md)) | low | quick | `7ac2f0f6..5aff272d` | `3a86fad5` |
| 16.2 | [The +1 and milestone screens' button is a tall oval](tickets/bug-the-1-streak-screen-s-and-the-milestone-screen-s-button-is-s.md) ([plan](tickets/bug-the-1-streak-screen-s-and-the-milestone-screen-s-button-is-s-plan.md)) | low | quick | `5aff272d..a56e49a2` | `600b430e` |
| 16.6 | [Signing in after a log-out opens the screen you left](tickets/bug-signing-in-again-after-a-log-out-opens-the-screen-you-left-n.md) ([plan](tickets/bug-signing-in-again-after-a-log-out-opens-the-screen-you-left-n-plan.md)) | low | quick | `a56e49a2..e077fdac` | `bdaaf44a` |
| 16.3 | [The first screen after sign-in shows the right fire and names](tickets/story-the-first-screen-after-sign-in-already-shows-the-right-dock.md) ([plan](tickets/story-the-first-screen-after-sign-in-already-shows-the-right-dock-plan.md)) | medium | quick | `e077fdac..5323c490` | `48855099` |
| 16.4 | [On a new day the streak shows yesterday's orange](tickets/bug-on-a-new-day-the-streak-shows-yesterday-s-orange-until-the-s.md) ([plan](tickets/bug-on-a-new-day-the-streak-shows-yesterday-s-orange-until-the-s-plan.md)) | medium | quick | `5323c490..57a664e7` | `6b05bb8f` |
| 16.5 | [Your partner's answer reaches the dock fire in the background](tickets/story-your-partner-s-answer-reaches-the-dock-fire-in-the-backgroun.md) ([plan](tickets/story-your-partner-s-answer-reaches-the-dock-fire-in-the-backgroun-plan.md)) | high | thorough (four reviewers) | `57a664e7..177104c7` (end inferred: the branch head) | `30fed0dd` |

Every baseline is on the branch's history, and the ranges run from one baseline to the next. Three ranges also hold commits that are not this epic's, merged in from main while the loop ran: two build-rule changes in 16.3's range (`b51af13d`, `99b4c667`), and the test-review reports, a BMad update and two rewordings of story 16.5's ticket (`de31fc9e`, `57a664e7`) in 16.4's. The epic's code change is `git diff 7ac2f0f6..177104c7 -- src ios supabase scripts tests`: 67 files, 6,809 lines added, 407 removed. Story 16.5 is the bulk of it: its commit (`30fed0dd`, plan and ledger entries included) adds 4,689 lines across 43 files.

### Evidence that was available

- The epic file, six ticket files and six plans, each read in full.
- `git_evidence.py` on each of the six ranges. It measured every merge on the branch's own line; the merges it did not measure in 16.3's and 16.4's ranges (2 of 4, and 3 of 6) are pull-request merges made on main, which carry no epic code.
- The loop run's records in `.bmad-loop/runs/20261202-150950-c262/`: `ATTENTION`, `journal.jsonl` (120 events) and seven session logs. The journal was read; the session logs (14 MB) were not.
- The previous epic's retrospective: [epic-love-notes-thread-on-virtuoso-retrospective.md](../epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md).
- Pull request [#566](https://github.com/Sallvainian/My-Love/pull/566), which another session is publishing this epic through. Its branch is not `loop/integration`: at `e5583946` it carries the same six stories plus five fixes its review and CI asked for (see P2 and P3).

### Evidence that was missing

- No run folders (`<type>-*/`) and no companions: the epic lists none.
- The simulator proof of story 16.5 was not run again here. It is recorded in the plan as run by the builder and twice by the orchestrator.
- No revert check was run again here. Each plan records its own.
- Nothing ran on a real iPhone, in this review or in the build.

## What the owner asked to weigh

### Story 5: can a pushed streak reach the wrong person?

**No way was found for another account's push, a signed-out phone or an account switch to show a streak.** Three independent reviewers looked for one in this review, after the build's own four. Three separate checks stand between a push and the screen, and each has its own test:

1. The part of the iPhone app that runs when a push arrives keeps the streak only when the push names the account the app registered as signed in; with no account registered it keeps nothing ([PushedStreakStore.swift](../../../../ios/App/Shared/PushedStreakStore.swift) lines 45 to 54; 62 checks in `scripts/pushed-streak/test.zsh`, run here, all passed).
2. When the app asks for the waiting streak it says who is signed in; a waiting streak for anyone else is deleted and not handed over (same file, lines 60 to 76).
3. The web code checks the account again before saving, and the saved streak is shown only for the current partner ([pushedStreak.ts](../../../../src/services/pushedStreak.ts) line 104; [dailyStreakCopy.ts](../../../../src/services/dailyStreakCopy.ts) lines 88 to 100; unit tests and Playwright test "another account's push shows nothing", run here, passed).

What is left in that area keeps a file or loses a saved streak; none of it shows one account's streak to another:

- **S4** below: a push that lands in the same instant as a log-out can leave the outgoing account's streak file on the signed-out phone until the next sign-in, which deletes it unread.
- DW-652 (filed by the build): a late push from a former partner replaces the current pair's saved streak, which then shows nothing offline until the server answers.
- **V4** below: check 1 and 2 are tested only by a script that runs on a Mac and that CI never runs.

Three things about story 5 cannot be known before the deploy and the reinstall, and the build filed each: whether the hosted server can read the streak for the push (DW-648), whether that read can stall the push (DW-647), and whether a real iPhone delivers a push to an app that has been closed for more than a few seconds (DW-650; the simulator does not).

### How the tickets fit together

Five places were found where two tickets meet and neither build saw both sides. S1 is the one to fix before the merge.

| # | Where they meet | What happens | Source | Proposed |
|---|---|---|---|---|
| S1 | 16.3's sign-in wait, inside the same listener 16.6 changed | The wait that keeps "Signing in..." up until the fire and names are ready is cut short if the sign-in library sends a second notice for the same account while it runs: the second notice opens the app at once, and the wait then does nothing. The app opens with the plain fire and empty names, which is what 16.3 was built to remove. The library sends such a notice when the page becomes visible again (`node_modules/@supabase/auth-js/dist/module/GoTrueClient.js`, version 2.120.0, lines 4812 to 4842 and 4215), and the app's listener passes every notice on (`src/api/auth/sessionService.ts` lines 150 to 166). How often that happens inside the wait is UNVERIFIED (it did not in the four browser tests; after the Google sign-in sheet closes in the iPhone app it has not been checked). No test sends a second notice. | [App.tsx](../../../../src/App.tsx) lines 426 to 449; `tests/unit/App.signInWait.test.tsx` (five tests, none fires the listener twice). Found by all three reviewers; confirmed in the code. | fix now |
| S2 | 16.5's pushed streak, and the +1 screen from the streak epic | The push carries the streak but not the day's question. If the app is opened offline after the push (or the day's read fails), Daily plays the +1 and shows the orange badge while the card still says "Your half is in. The streak lights up when your partner answers too." The +1 is then recorded as played and does not replay when the reveal loads. Read in the code, not run. | [DailyQuestion.tsx](../../../../src/components/DailyQuestion/DailyQuestion.tsx) lines 750 to 776 (the +1 waits for any finished read, a failed one included) and 864 to 871 | defer; needs a decision (open question 3) |
| S3 | 16.1's today flame, on the week 16.4 hands over | 16.4 moves "today" to the device's date only for a saved streak that says today is done. A saved streak that is grey or blue and dated yesterday is handed over unchanged, so the week row marks yesterday's slot as today until the server answers, and for good offline. The ticket asked for this ("only an orange today changes"), so it is as built, not a slip. It is the same-week twin of DW-644. | [dailyStreakCopy.ts](../../../../src/services/dailyStreakCopy.ts) line 65; pinned by `tests/unit/services/dailyStreakCopy.test.ts` lines 231 to 242 | defer; owner decision with DW-643 and DW-644 (open question 2) |
| S4 | 16.5's push handler and its log-out clearing | See Story 5 above: the handler checks the account, the log-out empties the folder, then the handler writes its file. Nothing shows it; the next sign-in deletes it. | [PushedStreakStore.swift](../../../../ios/App/Shared/PushedStreakStore.swift) lines 45 to 54 against 79 to 82 | defer (a native change, needs a reinstall) |
| S5 | 16.6's send-to-Home, and the admin panel | Logging out while on the admin panel resets the address to / but not the panel, which is kept in a separate switch. After signing in again the admin panel opens at /. Read in the code, not run; the log-out tests cover Settings and Daily only. | [App.tsx](../../../../src/App.tsx) lines 206 and 479 to 481 | fix now (one line and one test) |
| S6 | 16.3's wait, and the Google button | In the iPhone app, after a Google sign-in the wait shows "Signing in..." with a spinner on the password button, which was not used, while the Google button still reads "Redirecting to Google...". Read in the code, not seen on a screen; no test or screenshot covers it. | [LoginScreen.tsx](../../../../src/components/LoginScreen/LoginScreen.tsx) lines 132, 369 to 380 and 401 to 405 | defer; screenshot it first |

Where the tickets were joined well: 16.4's builder left 16.5 a note on where the new-day rule lives, and 16.5's review added the test that a streak pushed yesterday shows as not yet done today (`tests/unit/stores/savedDailyDayAndStreak.test.ts`, line 383). That is the only test that crosses two tickets.

## Findings

Each finding from a reviewer was checked against the file it names before it was kept. "Proposed" is what to do about this case; nothing here has been applied.

### Tests that prove less than they seem to

| # | Finding | Source | Proposed |
|---|---|---|---|
| V1 | The new-day rule compares the saved date with the phone's date, and every test sets the clock to noon, when the phone's date and the world clock's date agree. If that one line ever used the world clock's date, a streak finished today would show as not done every evening, and no test would fail. | [dailyStreakSlice.ts](../../../../src/stores/slices/dailyStreakSlice.ts) line 159; `tests/unit/stores/savedDailyDayAndStreak.test.ts` lines 312, 322, 353, 385 | fix now (two test cases, at 21:00 and 00:30) |
| V3 | Three older tests save a streak dated 7 March 2030 and expect it back unchanged, with no clock set. They pass only because that date is in the future; they never test "saved today", and all three will fail on 8 March 2030 with no code change. The plan knew the dates were ahead and left them. | `tests/unit/stores/coupleStreakSlice.test.ts` lines 471 to 512; [16.4's plan](tickets/bug-on-a-new-day-the-streak-shows-yesterday-s-orange-until-the-s-plan.md), Code Map | fix now (set the clock in that file) |
| V4 | The iPhone-side rules for keeping a pushed streak (Story 5, checks 1 and 2) are tested only by `scripts/pushed-streak/test.zsh`, which needs a Mac and which CI never runs. Removing either rule would fail nothing automatic. AGENTS.md records this limit. | `scripts/pushed-streak/test.zsh` line 7; AGENTS.md line 41; every job in `.github/workflows/test.yml` runs on Linux | owner decision (action 9) |
| V5 | The pushed streak's shape is written three times, in three languages: the server, the iPhone app and the web code. One test ties the server's real push to the web code's check (`tests/api/push-daily-picks.spec.ts` line 40). Nothing ties the iPhone app's field names to the server: its test and the simulator proof both use a push made by hand. | `supabase/functions/send-push/payload.ts` lines 106 to 110; [PushedStreakStore.swift](../../../../ios/App/Shared/PushedStreakStore.swift) lines 46 to 48; `scripts/sim-driver/check-pushed-streak.zsh` lines 255 to 277 | defer |
| V6 | `streak-pushed.spec.ts` turns its failure recordings off with no reason given; the setting looks carried over from the new-day spec, which goes offline and says why. Five top-priority tests would leave no recording after a CI failure. | `tests/e2e/daily/streak-pushed.spec.ts` line 65 | fix now (one line) |

### The whole change, seen at once

**Structure.** Clean. The epic added 11 links between code modules and no loops. No rule in AGENTS.md was broken: no direct Realtime channel, every write after a wait re-checks the session, the new shared folder is emptied through the one log-out path, the plugin call is guarded as the rules ask, no lint rule was switched off, no test waits on a fixed pause. Two things to note and leave: the saved-streak module now pulls in the server client through the date helper AGENTS.md tells it to use, as five other services already do; and the sign-in wait is the only file in `src/stores` that reads the whole store and starts the app itself (`src/stores/firstScreenReady.ts` lines 16 and 75).

**Size.** No file crossed a line it was under before. `src/App.tsx` grew from 1,094 to 1,145 lines and `scripts/sim-driver/sim` from 1,273 to 1,464; neither has a limit. `supabase/functions/send-push/handler.test.ts` shrank from 1,792 to 1,628 lines and is still over the 1,000-line limit for a test file (DW-599, open, still says 1,792). The frame recorder's list of things it reads gained seven fixed fields from two tickets (`tests/support/helpers/first-frames.ts` lines 109 to 121).

**The same thing written twice by different tickets.** Each build wrote its own copy because it did not know the other's. All low; proposed: one ledger entry (action 6).

| What | Where |
|---|---|
| The phone screen size. 16.2 exported a shared one; 16.6 and 16.3, built after it, typed their own; 16.1 kept a local copy and filed DW-641 instead of fixing it. | `tests/support/helpers/streak-up.ts` line 27; `logout.spec.ts` line 83; `sign-in-first-frame.spec.ts` line 147; `streak-week-today.spec.ts` line 29. Fixed on pull request #566 (`a55f3827`, `dfd047b4`, `4b1aecea`), not on `loop/integration`. |
| The "log out from Settings" steps, by three tickets | `logout.spec.ts` lines 89 to 101; `sign-in-first-frame.spec.ts` lines 270 to 284; `streak-pushed.spec.ts` lines 345 to 365 |
| Filling in the sign-in form, by two tickets, beside an older helper that does the same | `logout.spec.ts` lines 57 to 64; `sign-in-first-frame.spec.ts` lines 105 to 117; `tests/support/helpers/throwaway-account.ts` lines 45 to 52 |
| "Every frame shows this fire": helpers in 16.4's spec, three hand-written loops in 16.5's | `streak-new-day.spec.ts` lines 90 to 146; `streak-pushed.spec.ts` lines 202, 264, 320 |
| "Inside the screen and clear of the dock", by two tickets | `streak-week-today.spec.ts` lines 70 to 86; `streak-up.ts` lines 54 to 82 |
| The saved-streak type, twice, identical | `streak-new-day.spec.ts` line 66; `streak-pushed.spec.ts` line 68 |

**Small departures from the surrounding code.** In `LoginScreen.tsx` line 129 the value was renamed and its setter was not (`[submitting, setIsLoading]`): fix now with S1. The today flame is the only icon coloured with `fill-fire` (`StreakWeek.tsx` line 48): accepted, it is how the edge and the fill get two colours.

### How the run went

| # | Finding | Source | What would prevent the next one |
|---|---|---|---|
| P1 | Story 16.5's first criterion rested on something nobody had checked: that the simulator's own push command starts the app's push handler. It does not. The loop built the native half, hit that wall and stopped; the ticket was reworded twice and a second session rebuilt from the first one's saved files. The check that settled it was one push. Story 16.5 used 13.2 million weighted tokens against the 8 million limit for a story. | `ATTENTION` (18:12); `journal.jsonl` (`story-escalated`, `token-budget-exceeded`); `de31fc9e`, `57a664e7` | A story whose first criterion is "prove this works or stop" has that proof run before the story goes into a run (action 8). |
| P2 | Three faults reached the pull request that the loop's own checks could not see: the unused-file check failed on story 16.5's two new scripts (fixed by `e5583946`), and CI's repeat runs caught two tests that fail now and then (`1f64164f`, which answers DW-642, and `21506c23`, where a test's set-up could lock against the page's own read). The build's check list has no unused-file step. The previous two retrospectives asked for the check list to include what CI runs; that rule was never written (see follow-through, item 5). | PR #566 commit messages; [`_bmad/custom/bmad-build-auto.toml`](../../../../_bmad/custom/bmad-build-auto.toml) | Action 7. |
| P3 | The build's own review was the only review: the journal records `review-skipped` for all six stories. Five of them, the two medium-risk ones included, had the single quick reviewer. S1 is in 16.3, a medium-risk change to the sign-in path. | `journal.jsonl` (`review-not-recommended`, `review-skipped`, six times); plan frontmatter `review: quick` | Owner decision: whether medium-risk stories get the thorough review (open question 4). |
| P4 | Twice the "does the test fail without the fix" run deleted the screenshots the review then had to open, and the review had to run the tests again to get them back. | [16.2's plan](tickets/bug-the-1-streak-screen-s-and-the-milestone-screen-s-button-is-s-plan.md) and [16.6's plan](tickets/bug-signing-in-again-after-a-log-out-opens-the-screen-you-left-n-plan.md), Review Triage Log | Action 7: the failing run comes first and the passing run last. |
| P5 | Four of the six plans stated a fact wrong and were corrected by a dated line rather than a rewrite (16.1, 16.6, 16.4, 16.5). The correction rule from epic 6 is working. | each plan's `## Corrections` | nothing |

**What went well, with its evidence.**

- 16.3's review found a real fault before the merge: the wait started before the app knew who had signed in, so start-up ran for nobody. It was fixed with a test that failed first ([16.3's plan](tickets/story-the-first-screen-after-sign-in-already-shows-the-right-dock-plan.md), Review Triage Log).
- 16.5's simulator proof passed for the builder by luck of timing. The orchestrator ran it again, saw it fail, found the cause in the simulator's log (a closed app stops receiving pushes after about 18 seconds) and fixed the check ([16.5's plan](tickets/story-your-partner-s-answer-reaches-the-dock-fire-in-the-backgroun-plan.md), Implementation Notes, 2026-12-02).
- 16.2's test measures the button, so the oval that every older test passed on now fails a test (375.5 px against 48).
- Every unverified risk in 16.5 was filed in the ledger with what would settle it (DW-645 to DW-652).

### Reviewer findings not kept

- "A native call that never answers would hold every streak read": 16.5's own review rejected this with the reason that every path of the plugin answers; no new evidence.
- "Three Retry buttons may have the oval fault": nobody has seen them, and their boxes are only as tall as their contents, unlike the full-screen column the oval grew in. An unseen guess.
- "An account switch with no sign-out is not sent Home": 16.6's plan puts it out of scope, and whether it can happen is unverified.
- "The sign-in wait also runs when the welcome screen follows": the reads it waits for still fill the first screen; the cost is bounded by the same 1.5 s.
- "The server reads the streak even when no phone will get the push": added to DW-647's subject rather than kept alone (action 6).

## Behavior verification

Run in this review on `loop/integration` at `177104c7`, against the local Supabase stack:

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint` | both exit 0 |
| `npm run test:unit` | 327 files, 6,300 tests passed |
| `deno test --no-lock supabase/functions/send-push/` | 137 passed |
| `zsh scripts/pushed-streak/test.zsh` | 62 checks passed |
| `zsh scripts/push-presentation/test.zsh` | 41 checks passed |
| `fnox exec -- zsh scripts/sim-driver/test-sandbox-push.zsh` | 14 of 14 ok (Apple answered `400 BadDeviceToken` to the made-up token; the key is in no output) |
| The epic's eight Playwright files (week row, dock flame, +1, milestone, log-out, sign-in first frame, new day, pushed streak) | 40 passed, no leftover test rows |
| The three push API specs, with the Edge Functions served locally and stopped afterwards | 4 passed |

Screenshots those tests saved, opened here (8 of 25): the week row with today done in light mode (orange with a dark edge) and dark mode (orange with a white edge), and not done in dark mode (grey outline); the +1 screen and the milestone screen, each with a normal bar button; Home after signing in again; Daily on a new day (grey badge, Tuesday orange, Wednesday a grey outline); and the first frame after a pushed streak (orange dock fire). Each matches its ticket.

Not exercised here: the simulator proof (`check-pushed-streak.zsh`), any revert check, and a real phone. CI on pull request #566 at `e5583946`: every check passed, `Test Summary` included (read 2026-12-02, late evening): lint and type check, unit, database, API and integration tests, all four browser shards and all three repeat-run shards. That is the pull request's branch, with its five extra fixes, not the branch this review ran its own tests on.

## Previous-retro follow-through

From [epic-love-notes-thread-on-virtuoso-retrospective.md](../epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md), Action items, and the items its own follow-through recorded as not landed. (That is the previous epic in the ticket order. Epic 15, Saved Data on the First Frame, was built in between and has no retrospective file.)

| # | Item (owner) | Landed? | Evidence |
|---|---|---|---|
| 1 | Merge PR #558 so story 14.2 reaches main (dev) | yes | merged 2026-11-30 |
| 2 | Follow-up: Back lands about a page too high when an older page is still loading (PO, then the loop) | no evidence found | named "backlog bug 10" in the backlog's bug 9 plan, line 34; the backlog holds ids 1, 3, 7, 8 and 9 and no such ticket |
| 3 | Ledger: file R2 to R5, R8, G1 to G3 (PO) | yes | DW-614 to DW-624, `deferred-work.md` lines 4976 to 5060 |
| 4 | Screenshots of the thread's top on the Duo, then decide on the 120 px header (dev) | no | DW-624 is open and still titled "Unchecked" |
| 5 | Build rule: run a new spec five times; and carry forward (a) run a failing test at the baseline before calling it unrelated, (b) the check list includes what CI runs (owner) | no | none of the three is in `_bmad/custom/bmad-build-auto.toml`. The five-times rule is now ruled out by the owner's 2026-12-02 rule against re-running a test in batches (`b51af13d`). (b)'s cost came back in this epic: P2. |
| 6 | AGENTS.md: Playwright reuses whatever server is on port 5173; and carry forward moving the push-presentation line and adding the push API specs for payload changes (owner, then dev) | no | AGENTS.md has no line naming 5173; the push-presentation line is still under Running and verifying (line 40) |
| 7 | Follow-up: notes already shown must not fade in again on Back (PO, then the loop) | in progress | backlog bug 9, "Love Notes shows its notes late and fades them in when it opens", status `built` |
| – | From the retrospective before: after a deploy, confirm the service worker installs through the `/index.html` redirect (dev) | no evidence found | not checked in this run either |

## Action items

All proposed. This run applied none.

**Before pull request #566 merges** (owner: the session publishing #566):

| # | Action | From |
|---|---|---|
| 1 | The sign-in wait must survive a second notice for the same account: keep waiting and hand over the newer session at the end. Add a unit test that fires the listener twice and checks the login screen stays on "Signing in..." until the reads answer, and never past the 1.5 s limit. Rename `setIsLoading` to match `submitting` in `LoginScreen.tsx` while there. | S1 |
| 2 | Logging out from the admin panel also closes the panel; add an admin case to `logout.spec.ts`. | S5 |
| 3 | Remove `trace: 'off'` and `video: 'off'` from `streak-pushed.spec.ts` line 65, keeping the screen size. | V6 |
| 4 | Set the clock in `coupleStreakSlice.test.ts`, and add the 21:00 and 00:30 cases to `savedDailyDayAndStreak.test.ts`. | V1, V3 |
| 5 | When #566 merges: close DW-642 (answered by `1f64164f`) and reword DW-641 (three copies of the phone size are gone). | P2 |

**Ledger** (owner: PO):

| # | Action | From |
|---|---|---|
| 6 | File S2, S3 (beside DW-644), S4, S6 (as unseen), V5 and the duplicated test steps as new entries; add "the streak is read even when no phone gets the push" to DW-647; correct DW-599's line count to 1,628. | S2 to S6, V5 |

**Rules** (owner decides, then dev):

| # | Action | From |
|---|---|---|
| 7 | `_bmad/custom/bmad-build-auto.toml`: the check list runs `npx knip` when a build adds a file (after `npm ci`, as AGENTS.md says); the failing run of a revert check comes before the final passing run, so the screenshots the review opens are from the final code. Carry forward (a) and (b) from the last two retrospectives. | P2, P4 |
| 8 | `_bmad/custom/bmad-agent-po.toml`: a story whose first criterion is "prove the approach or stop" is not approved for a run until that proof has been run once and its result is in the ticket's Notes. | P1 |
| 9 | Decide whether CI gets a Mac job that runs the two Swift checks when `ios/App/Shared/` or `ios/App/App/PushPresentationRule.swift` changes. | V4 |
| 10 | AGENTS.md: the first-frame rule's exception still says the sign-in "Loading..." wait; what exists is the login screen kept on "Signing in..." for up to 1.5 s, only for a sign-in from that screen (line 127). Reword the push-token sentence as DW-649 says (line 42). | [16.3's plan](tickets/story-the-first-screen-after-sign-in-already-shows-the-right-dock-plan.md), Residual risks; DW-649 |

**After the merge and deploy** (owner: dev, as the coordinator):

| # | Action | From |
|---|---|---|
| 11 | Read the newest hosted `push_requests` row for a both-answered push and confirm it holds the streak (DW-648). Reinstall the iPhone app from main; the epic's Notes give that to the coordinator. DW-650 (a push to an app closed for a minute) can only be seen on a real phone and waits on the owner agreeing to that check. | DW-648, DW-650 |

## Decision records

The repository has one record, [adr-love-notes-thread-uses-free-react-virtuoso.md](../epic-love-notes-thread-on-virtuoso/adr-love-notes-thread-uses-free-react-virtuoso.md), and no decisions folder. Two decisions in this epic pass the test (hard to reverse, surprising without context, a real trade-off):

- **D1. A push carries the couple's streak into the iPhone app through a push handler, a folder shared with the app and a small plugin, keyed by the signed-in account; no silent push, no polling, no working it out on the phone** ([16.5's plan](tickets/story-your-partner-s-answer-reaches-the-dock-fire-in-the-backgroun-plan.md), intent contract and Design Notes; epic Notes, owner 2026-12-02; `30fed0dd`). Hard to reverse: it adds a second app target and a shared-folder name that must never change. The plan rules the alternatives out but does not say why a silent push was ruled out; a record would say so.
- **D2. The phone works out the day change, and only that** ([16.4's plan](tickets/bug-on-a-new-day-the-streak-shows-yesterday-s-orange-until-the-s-plan.md), intent contract and Design Notes; epic Notes, owner 2026-12-02; `6b05bb8f`). It is the one exception to "the streak is never computed on the device", and its edges (no new week built, no day marked missed) are why S3, DW-643 and DW-644 exist. AGENTS.md's Daily streak line already states the rule and its date.

Owner's decision, 2026-12-02: **neither is written.** AGENTS.md's Daily streak line and iOS shell line already state both rules with their dates, and the epic's Notes hold the approvals. D1 stays in [16.5's plan](tickets/story-your-partner-s-answer-reaches-the-dock-fire-in-the-backgroun-plan.md) (intent contract and Design Notes), D2 in [16.4's plan](tickets/bug-on-a-new-day-the-streak-shows-yesterday-s-orange-until-the-s-plan.md).

## Acceptance verdict

**accepted-with-open-items.** The machine verdict, confirmed by the owner on 2026-12-02 with one condition: actions 1 to 4 go onto pull request #566 before it merges. Criteria are declared in the epic file.

Requirements:

- **R1** (today's flame): met. Both screens, both modes, seen in the tests' screenshots and measured.
- **R2** (48 px bar): met. Both buttons measure 48 px at 390x844; the test fails at 375.5 px without the fix (plan record).
- **R3** (right fire and names after sign-in): met on the tested paths. Open: S1 is a way for it to fail with every test passing.
- **R4** (a new day): met, everywhere the streak shows, for a saved orange streak as the requirement says. Open by the ticket's own boundary: an app left open across midnight (DW-643), a later week (DW-644), and a saved streak that is not orange (S3).
- **R5** (the pushed streak): met on the simulator by the plan's record (a real push through Apple, the app closed and in the background, opened by icon and by banner) and frame by frame in Playwright with the plugin faked. Not yet known: a real phone (DW-650) and the hosted server (DW-648).
- **R6** (Home after a log-out): met for Log out, Log out of all devices and a session ended elsewhere, and a signed-out link still wins. Open: S5, the admin panel.

Done when:

- Tests pass, and fail with the change reverted: passing was seen here (40 Playwright tests); failing is from each plan's record, not re-run.
- Every new look has a screenshot the review opened: recorded in each plan; 8 of 25 opened again here.
- Measured at 390x844 and clear of the dock: met (a browser has no safe areas, so "clear of the safe areas" is "inside the screen", as 16.2's plan says).
- First-frame tests check every frame for sign-in, a new day and a pushed answer: met.
- The pushed answer proven with the simulator driver, no person or phone: met by the plan's record.
- AGENTS.md's Daily streak line states both rules: met (line 106).

No finding blocks. Open items: S1 and S5 are unfixed; pull request #566 is green but not merged, and its branch differs from the branch this review read; DW-641 to DW-652 are open; the real-phone and hosted checks wait on the deploy and the reinstall.

## Open questions

Answered by the owner, 2026-12-02:

1. ~~Fix actions 1 to 4 on pull request #566 before it merges, or merge and follow up?~~ Fix first: they go onto #566 before the merge.
5. ~~Decision records: write D1, D2, both or neither?~~ Neither.

Still open:

2. The new-day rule covers a saved orange streak when the app opens. Should it also cover a saved streak that is not orange (S3), a later week (DW-644) and an app brought back after midnight (DW-643)? Each goes past "the day change only".
3. S2: after a push, offline, should the +1 wait for the server's answer for that day, or should the push also carry the day's state?
4. P3: should medium-risk stories get the thorough review in a loop run?
