---
epic: epic-backlog-fixes
date: 2026-11-30
verdict: accepted-with-open-items
criteria: declared
headless: false
---

# Retrospective: Backlog Fixes (epic 13)

## Epic summary

Epic file: [epic-backlog-fixes.md](epic-backlog-fixes.md). Four tickets, built in this order by loop run `20261130-000012-53ba`, all `done` (none at `built`, `pending_tickets` empty):

| Ref | Ticket | Risk | Plan baseline | Range (loop/integration) | Story commit |
|---|---|---|---|---|---|
| 13.1 | [The website reloads without warning when a new build arrives](tickets/bug-website-reloads-mid-use-on-update.md) | medium | `862c431c` | `862c431c..c82a9261` (holds two main merges and 14 main commits; story work is `dee3de48`, merged at `baffa218`) | `dee3de48` |
| 13.2 | [Pushes play a sound and show a banner in the app](tickets/story-pushes-play-a-sound-and-show-a-banner-in-the-app.md) | medium | `c82a9261` | `c82a9261..2cf9b5ed` | `186c977f` |
| 13.3 | [The dock's Daily flame shows the streak's state](tickets/story-the-dock-s-daily-flame-shows-the-streak-s-state-and-a-blue-f.md) | low | `2cf9b5ed` | `2cf9b5ed..ccce1e42` | `40429391` |
| 13.4 | [Back from a reply's question keeps the half-written love note](tickets/story-back-from-a-reply-s-question-keeps-the-half-written-love-note.md) | low | `ccce1e42` | `ccce1e42..065babe0` (inferred end: loop/integration HEAD) | `e6f6f9ff` |

All four baselines are on HEAD's history. The epic is published as PR #549 (branch `chore/loop-20261130-000012-53ba`, head `e3823118`, open, every check green on 2026-11-30). The PR adds four fixes the loop never made: `11d3a599` and `90b73f0e` (13.1), `1dcf6c79` (13.2), `bf70e55d` (13.3). Final state judged here: the PR head. The PR's copies of the epic and story 13.4 files predate the 13.4 split (`7945d0d6`, `99c6f092`), but the PR does not change those files, and `git merge-tree` of main and the PR leaves main's split versions, so merging reverts nothing.

**Evidence read:** the epic file; `tickets.toml`; all four story files and plans (frontmatter, Tasks, Implementation Notes, Review Triage Log, Plan Change Log, Corrections, Verification, Auto Run Result); `git_evidence.py` per range (13.1: 5 merges, 3 measured); the loop's session logs in `.bmad-loop/runs/20261130-000012-53ba/logs/` (13.1 dev and review, 13.2, 13.3 and 13.4 dev); the run's `ATTENTION` file; PR #549's commits and checks; the deferred-work ledger; the previous retrospective. No run folders and no companions exist. The owner's four going-in concerns (raised after PR #549) set the focus of P1 to P4.

## Findings

Source of each: **[R]** the `bmad-review` pass on `git diff origin/main...chore/loop-20261130-000012-53ba` (adversarial, edge-case and verification-gap lenses; full list in the session scratchpad, `pr549-review-findings.json`), **[A]** the aggregate-views pass, **[B]** the behavior check below, **[S]** checked directly in this retrospective. A finding marked *reported* was not re-checked against code and stays unverified.

### Process (the owner's concerns, all confirmed)

- **P1. Story 13.2 changed push payloads without running the API tests that pin them.** No plan in the epic names a `tests/api` file [S: grep of all four plans, 0 matches], and the 13.2 session log never mentions `tests/api` [S]. Five specs and `tests/support/helpers/push-requests.ts` assert exact payloads; CI's "Backend Tests (api)" failed on `1be6086c` and `1dcf6c79` fixed them [A, S]. AGENTS.md says to run "the Playwright spec files the change touches or exercises" and that Edge Function specs sit in the `api` project, but nothing links `send-push/payload.ts` to `tests/api/push-*.spec.ts` [A]. They were runnable locally: the shared stack serves the Edge Functions and all 26 passed at the PR head [B]. *Instance: fixed on the PR. Prevention: action 2 and 3.*
- **P2. Story 13.3's look was never seen on screen.** Its tests check `data-flame` and CSS classes only, and the plan's Residual risks say so (13.3 plan, Auto Run Result) [S]. Seen now [B, S]: the dock's orange and blue flames and the Daily chip's blue flame look as R3 says; **the week strip's missed date and the Partner card's tile draw a black flame on a blue disc**, not a blue flame (`StreakWeek.tsx` `bg-cold text-black` + `fill-current`; the snowflake it replaced was black on blue too). The 13.3 commit message says blue flames. A screenshot rule now sits in Sofia's settings, `_bmad/custom/bmad-agent-po.toml`, which is **untracked** in the main checkout although `.gitignore:162` means it to be shared. *Instance: fixed on PR #549 by `0453cb66` (action 5). Prevention: action 4.*
- **P3. Story 13.3 caused the realtime test failure it filed as not its own (DW-601).** `realtime-recovery-after-renewal.spec.ts`, 5 repeats each [B]: `2cf9b5ed` (before 13.3) 5 pass; `ccce1e42` (with 13.3) 0 pass, all at `:383`; `bf70e55d` (the PR's fix) 5 pass. The 13.3 session concluded "still fails with the new wiring removed, so this change doesn't cause it" from a partial revert, and never ran the story's baseline [S: 13.3 log]. The cause is a gap in `useRealtimeMessages` (a renewal landing while the love-notes channel retries never re-read the thread), exposed by 13.3's earlier startup reads and fixed in `bf70e55d`. DW-601 is still `open` with "cause UNVERIFIED" [A, R, S]. (Plan cites `:198`, DW-601 `:383`: the same test, its start and its failing line [A].) *Instance: close DW-601 (action 1). Prevention: action 3.*
- **P4. With Daily open, one partner answer starts two day re-reads (DW-600).** Confirmed in code: both `App.tsx:578` and `DailyQuestion.tsx:824` mount `useDailyPickListener`, and `refreshDailyDay` calls `readDayById` with no collapsing (`dailyDaySlice.ts:691-692`) [A]. The review's claim that the streak and day loads on reconnect double too is contradicted by `createTrailingRead` collapsing them [A], so it is dropped. *Instance: defer (already DW-600, open). Prevention: none beyond P3's rule.*
- **P5. Story 13.1's two CI-only failures could not show locally.** CI sets `GITHUB_SHA` for the whole job, so both test builds got the same id (`vite.config.ts:36`, fixed `11d3a599`); CodeQL runs only on GitHub (alert #181, fixed `90b73f0e`) [A]. *Accept: one-off; no local gate would have caught them.*

### Spec-to-implementation

- **S1. R3's blue flame on the strip and Partner card** is P2's black-on-blue drawing. Done when (R3) is met; the requirement's wording is not. *Owner decided 2026-11-30: flame icons replace the circles. Landed on PR #549 as `0453cb66`, not as a new story (action 5).*
- **S2. Story 13.3's verify item "follows the new day at midnight with a faked clock"** (`tickets.toml:37`) has no Playwright test; the plan leans on the existing `useDailyDayRereads` tests, since the flame reads only `coupleStreak` [A]. *Accept as-is.*
- **S3. Story 13.4's sign-out** is proven at store and component level only (13.4 plan, Residual risks). *Accept: a pooled E2E account cannot sign out.*
- **S4. Added beyond the tickets:** the visualizer writing `stats.html` into each build's own folder and the `virtual:pwa-register` stub (13.1); an AGENTS.md line inside the managed block (13.2, DW-598); `setNoteComposerSending`, used only by tests (13.4) [A]. *Accept, except DW-598 (action 2).*

### Aggregate views

- **G1. Test files over 1,000 lines grew again.** `handler.test.ts` 1,786 → 1,792 (filed DW-599); `signOutClearsAccountState.test.ts` 1,162 → 1,169, **with no ledger entry** (13.4 plan, Residual risks only), against AGENTS.md's rule to record deferred findings in the ledger [A, S]. *Fix now (action 1).*
- **G2. The Love Notes composer locator is copied into three specs** (`love-notes-kept-draft.spec.ts:113`, `love-notes-picture-only.spec.ts:78`, `web-update-no-reload.spec.ts:200`, the last with its own `openLoveNotes`/`typeNote`), against the shared-helper rule; 13.4's review moved only `boxOn` and `openNotes` [A]. *Defer (action 1).*
- **G3. Love-note detection exists twice**, in Swift (`PushPresentationRule.swift`) and TypeScript (`viewForPush`), and they differ on an unknown kind; the Swift comment says so [A]. *Accept: the sender never sends an unknown kind.*
- **G4. No new architecture breaks found:** no `supabase.channel` in `src`, no `@/` in `src`, the new App mount goes through `moodSyncService`, 13.4's composer actions carry the session check, and `signedOutState()` resets the three new fields [A].

### Code review, where stories meet and beyond

- **C1. The dock flame trusts a saved streak answer without its day.** `dockDailyFlame.ts` reads `today_state` with no date; after midnight with a failed re-read, or an offline start, the dock stays orange on a day nobody answered [R; S: the code has no date check]. Not exercised. Daily's chip already had this staleness; the dock now shows it on every view. *Defer (action 1).*
- **C2. A send that never settles locks the composer across visits.** 13.4 moved the in-flight flag into the store; the send path has no timeout [R; S: no `requestTimeout` in `notesSlice.ts` and none in the client's fetch]. How often a send hangs is UNVERIFIED. *Defer (action 1).*
- **C3. The website never moves a long-open page onto a new build, while `deploy.yml` changes the database first**, so a stale tab can call a changed server function with no prompt [R]. This follows from R1 ("never reloads or announces an update"). *Owner decision (open question 2).*
- **C4. The live site answers `/index.html?__WB_REVISION__=…` with a 307 to `/`** [R, checked on the live site by the reviewer]; the update spec's server serves the file directly, and the 13.1 plan read Workbox's handling instead of running it. If a browser refuses the redirected file, no new worker installs. *Fix now: check after deploy (action 6).*
- **C5. `90b73f0e`'s origin check was never run in WebKit**; 13.1's one WebKit run predates it. Whether Safari ever leaves `event.origin` empty is UNVERIFIED [R]. *Fix now: one WebKit run (action 6).*
- **C6. The Swift banner rule has no CI run** (`scripts/push-presentation/test.zsh`; AGENTS.md says so) [R]. *Accept: known and documented.*
- **C7. Reported, not re-checked:** a server-dropped love-notes channel rejoins with no catch-up read, which a new test row asserts (`useRealtimeMessages.retry.test.ts`, `renewed=false`); "Love Notes on screen" counts a splash or full-screen photo over it, and survives a bundle swap; a half-written note survives an unlink and re-link; with two windows open, a schema bump can break the older window's IndexedDB. *Defer to the ledger as items to investigate (action 1).*
- **C8. The "plain flame" tests pass with 13.3 reverted** [R]. They guard against over-colouring, which cannot fail at a baseline with no colour; the orange and blue cases do fail. *Accept.*
- **Dropped:** a both-answered or nudge banner on Daily, and one chime per queued love note, are what R2 asks for.

## Behavior verification

Run in worktrees outside the checkout, on the shared local stack (no reset or migration; the PR adds no migration):

- PR head, Chromium: `web-update-no-reload`, `daily-dock-flame`, `love-notes-kept-draft` 12 passed; `realtime-recovery-after-renewal` ×3 passed; the nine `tests/api/push-*.spec.ts` files in the `api` project 26 passed.
- Screenshots of the plain, orange and blue dock (Daily selected and not), the Daily chip, week strip, Partner card and full pages, at 390×844. Observed: dock and chip as R3 says, no snowflake anywhere, strip and card flames black on blue (P2). A small round spinner sits over the dock's lower-left corner in several shots; what it is is UNVERIFIED (open question 3).
- DW-601 bisect: P3's table.
- Not exercised here: the iPhone shell's banners (13.2's loop run checked them on the simulator; the badge could not be read there), the live site (C4), WebKit (C5).

## Previous-retro follow-through

From [epic 12's retrospective](../epic-notification-bell/epic-notification-bell-retrospective.md), Action items:

1. Both-answered line stops saying "today's" (PO, dev loop): **landed**, PR #542 "fix(notifications): the both-answered line stops saying today's once …".
2. Bell calls time out; online mark sends the visit's moment (dev loop): **landed**, PR #542 "the bell's server calls give up …" and "an online visit marks the bell read up to the vis…".
3. Date-reminder lines only for reminders that could fire (dev loop): **landed** another way, PR #542 "the server writes the bell's date-reminder lines".
4. Poke comments and garbled bell comment (dev loop): **landed**, PR #542 "the bell's poke comments name photos …".
5. Ledger: close DW-580, add E3-E8, V1, V2, G2 (PO): **landed**, DW-580/585/586 `done 2026-11-29`; DW-588 to DW-592 exist (all still open).
6. High-risk plans get the thorough review (owner): **declined by the owner**, recorded in epic 12's status update.
7. An epic with no refactor-sweep story gets a whole-epic review at its seams before closing (PO): **landed as a rule**, initiative Notes line 103. Epic 13 has no sweep story, and this retrospective's review pass is its only whole-epic review; it found the seam defects C1, C3 and P3.
8. Split likely-oversized stories before the build (PO): **landed as a rule**, initiative Notes line 104.
9. Decide where an earlier day's both-answered line opens (owner): **landed**, PR #542 "an earlier day's both-answered line opens Past qu…".
10. Narrowed-assertion reason may sit in the plan (owner): **landed**, AGENTS.md:80.

## Action items

All proposed; this run applied none. Follow-up 2026-11-30: action 1 applied (DW-601 closed, DW-603 to DW-610 filed); action 5 landed on PR #549 as `0453cb66`, whose pictures the owner checked.

| # | Action | Owner | Kind | Source |
|---|---|---|---|---|
| 1 | Ledger, in one change: close DW-601 citing `bf70e55d` and the bisect; add entries for `signOutClearsAccountState.test.ts` past 1,000 lines (G1), the copied composer locator (G2), the flame's undated streak (C1), the composer locked by a hung send (C2), and the four reported items in C7 as unverified. | PO | ledger | P3, G1, G2, C1, C2, C7 |
| 2 | AGENTS.md: move story 13.2's push-presentation line from the managed block to Maintained by hand (DW-598), and add there that a change to `supabase/functions/send-push/` payloads also runs `npx playwright test --project=api tests/api/push-*.spec.ts`. | owner, then dev | process | P1, DW-598 |
| 3 | Build rules in `_bmad/custom/bmad-build-auto.toml`: (a) before recording a failing test as not caused by the story, run it at the plan's `baseline_revision`, not with part of the change reverted; (b) the Verification list includes the test legs `.github/workflows/test.yml` gates in for the paths the change touches. | owner | process | P1, P3 |
| 4 | Commit `_bmad/custom/bmad-agent-po.toml` (the screenshot rule) so worktrees and loop runs see it; it is untracked today. | owner | process | P2 |
| 5 | **Decided by the owner, 2026-11-30; landed on PR #549 as `0453cb66` instead of a new story.** Week strip and Partner card: drop the circles and show only flame icons. A missed day is a filled blue flame, a day both answered a filled orange flame, a day not yet come a grey flame; today is an outlined flame, grey until both answer, then orange, so today never looks like a missed day. The Partner card's big flame drops its blue circle too, with the same colours. `daily-dock-flame.spec.ts` saves pictures of the frozen and done strips and cards, which the owner checked. | dev (PR #549) | remediation | P2, S1 |
| 6 | After the deploy: confirm on the live site that a newer service worker installs through the `/index.html` 307; and run `web-update-no-reload.spec.ts` once in WebKit at the PR head. | dev | verification | C4, C5 |

## Decision records

The repository has no `adr-*.md` file or decisions folder, and AGENTS.md's Policy forbids generated repository documentation outside AGENTS.md. Two decisions pass the record test; whether to write them is the owner's call:

- **D1. A web build never takes over an open page; one refresh moves to it** (13.1 plan, Design Notes; `dee3de48`, `1809ac13` on the PR): the new worker waits, takes over only when the single open window already runs its build, and offline pages come from the worker's own precache. Hard to reverse, surprising without context (no update prompt on the web), and a real trade-off against C3.
- **D2. The iPhone shell decides each foreground push's banner natively** (13.2 plan, Tasks; `186c977f`): a new `PushPresentation` plugin wraps the push plugin's handler and answers from `PushPresentationRule`, so older shells keep badge-only.

Status: proposed, awaiting the owner. None written.

## Acceptance verdict

**accepted-with-open-items** (machine verdict; no human decision yet). Criteria are declared in the epic file.

- R1: met. Five Playwright cases and three service-worker unit files; 12 of 12 passed at the PR head [B]. Open: C4, C5.
- R2: met. Deno tests (124), the 41 Swift rule checks and the simulator in the loop run; the API payload specs 26 of 26 at the PR head [B].
- R3: Done when met: the dock is orange and blue live on every view and no snowflake is drawn, now seen on screen [B]. The requirement's "filled blue flame" on the strip and card is now met on PR #549 by `0453cb66`, whose pictures the owner checked (S1, action 5).
- R4: met. Four Playwright cases and the unit tests; sign-out at store level (S3).
- All four tickets are `done`. No blocking finding stands: the two CI breaks (P1, P3) are fixed on the PR and its checks are green. The epic's code is not on main until PR #549 merges.

## Open questions

1. ~~Action 5: is a black flame on a blue disc what R3 meant?~~ Answered by the owner 2026-11-30: no; flame icons with no circles, drawn on PR #549 by `0453cb66` instead of a new story (action 5).
2. C3: is a long-open web page staying on the old build until a refresh acceptable after a deploy that changes the database, or should the website move to a new build at a safe moment (tab hidden, composer empty)?
3. What is the small round spinner over the dock's lower-left corner in the test screenshots? Not traced; it may be the test harness, not the app.
