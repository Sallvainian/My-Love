---
epic: epic-test-review-fixes-2026-12
date: 2026-12-04
verdict: accepted-with-open-items
criteria: declared
headless: true
---

# Retrospective: Test Review Fixes, Coverage Gaps and Four Bug Fixes, December 2026

Run headless (`-H epic-test-review-fixes-2026-12`) on 2026-12-04, against `loop/integration` at `4dc97c00`. No owner input was taken; every choice made without the owner is in [Assumptions](#assumptions).

## Epic summary

- **Epic:** [epic-test-review-fixes-2026-12.md](epic-test-review-fixes-2026-12.md), 23 stories (17.1 to 17.23). All 23 are `done` / `done`; `pending_tickets` is empty and no story is left at `built`.
- **Loop run:** `20261203-170233-7695`. It reports 23 done, 0 deferred and 0 escalated (`.bmad-loop/runs/20261203-170233-7695/ATTENTION`). It is paused at the epic boundary waiting for closure, with "retrospective verdict: unknown".
- **Pull request:** [#579](https://github.com/Sallvainian/My-Love/pull/579), open from `fix/test-review-fixes-2026-12` into `main`. Its head is `0149551b` and its merge state is CLEAN.
  - It holds the 23 stories as one commit each, plus 4 test-only fixes made while publishing: `566a839a`, `87fc506a`, `ff8b63be` and `137d2868`.
  - Its tree differs from `loop/integration` `4dc97c00` in four files only (79 lines added, 7 removed): `love-notes-send-refused.spec.ts`, `needs-a-connection.spec.ts`, `partner-past-questions.spec.ts` and `tests/support/helpers/reads.ts`.
  - This run first looked only for a PR from `loop/integration` and wrongly recorded none. Corrected the same day.
- **Ranges:** every plan's `baseline_revision` is on `HEAD`'s first-parent history.
  - Each story's range runs from its baseline to the next story's baseline. The last range (17.23) runs to `HEAD` `4dc97c00` and is inferred.
  - Every range holds one implementation commit plus one merge.
  - The whole epic is `d61cfc3d..4dc97c00`: 46 commits, 23 merges (all 23 measured), and 144 changed files.

| Story | Range |
|---|---|
| [17.1](tickets/story-browser-tests-no-longer-fail-when-a-run-crosses-a-day-change-plan.md) | `d61cfc3d..69532fc6` |
| [17.2](tickets/story-settings-date-tests-check-dates-they-seeded-themselves-plan.md) | `69532fc6..5ebc2f26` |
| [17.3](tickets/story-browser-checks-after-a-reload-wait-for-the-server-s-answer-plan.md) | `5ebc2f26..0e0eed6e` |
| [17.4](tickets/story-service-unit-tests-fail-when-the-error-or-query-they-name-is-plan.md) | `0e0eed6e..c034dcc6` |
| [17.5](tickets/story-push-api-and-send-push-tests-pin-the-exact-value-they-name-plan.md) | `c034dcc6..147075c1` |
| [17.6](tickets/story-component-and-daily-api-unit-tests-hold-at-any-hour-and-pin-plan.md) | `147075c1..f0649d46` |
| [17.7](tickets/story-a-love-note-stays-in-the-box-when-the-partner-lookup-fails-plan.md) | `f0649d46..bd540a4d` |
| [17.8](tickets/story-a-photo-stays-in-the-album-when-its-stored-file-could-not-be-plan.md) | `bd540a4d..2ca9c905` |
| [17.9](tickets/story-the-photo-upload-dialog-has-no-tags-field-plan.md) | `2ca9c905..c1cbec17` |
| [17.10](tickets/story-together-for-counts-calendar-years-plan.md) | `c1cbec17..76160cc9` |
| [17.11](tickets/story-server-tests-refuse-what-the-partner-request-bell-and-daily-plan.md) | `76160cc9..9bae1e23` |
| [17.12](tickets/story-server-tests-accept-and-refuse-pictures-as-the-rules-say-plan.md) | `9bae1e23..d7683ce6` |
| [17.13](tickets/story-sign-in-screen-tests-check-every-message-and-button-the-scre-plan.md) | `d7683ce6..a481a499` |
| [17.14](tickets/story-sign-out-tests-show-what-is-kept-and-what-is-deleted-plan.md) | `a481a499..4b4913fd` |
| [17.15](tickets/story-daily-tests-read-the-labels-and-the-1-screen-plan.md) | `4b4913fd..9b97d425` |
| [17.16](tickets/story-partner-linking-tests-read-the-request-rows-and-their-messag-plan.md) | `9b97d425..09e7928c` |
| [17.17](tickets/story-home-tests-cover-the-message-pick-the-together-card-and-upco-plan.md) | `09e7928c..26fdaddd` |
| [17.18](tickets/story-date-page-tests-cover-no-length-limit-a-real-date-and-a-date-plan.md) | `26fdaddd..de3cee67` |
| [17.19](tickets/story-love-notes-tests-run-the-real-picture-checks-and-read-the-di-plan.md) | `de3cee67..56763641` |
| [17.20](tickets/story-photo-album-and-viewer-tests-read-their-words-and-delete-a-p-plan.md) | `56763641..058c7331` |
| [17.21](tickets/story-photo-upload-tests-run-the-real-check-the-limits-and-a-whole-plan.md) | `058c7331..b0cb1ae1` |
| [17.22](tickets/story-dock-bell-and-offline-strip-tests-measure-and-read-what-show-plan.md) | `b0cb1ae1..083c4982` |
| [17.23](tickets/story-a-simulator-check-proves-the-iphone-app-s-sign-out-clears-re-plan.md) | `083c4982..4dc97c00` |

- **Trace (`tickets.py trace`):** clean.
  - All 43 requirements (E17-REQ-01 to 43) are covered by a story, and all 9 invariants are declared.
  - No dangling covers, and no plan has missing ids or missing context.
  - The epic declares no OKRs.
- **Evidence read:**
  - The epic file, all 23 story files and plans, and the two source reports the epic names.
  - The loop run's `journal.jsonl` (375 events) and `ATTENTION` file, and the 23 per-story session logs (`logs/17.*-dev-1.log`). The logs are terminal recordings: they were searched, not read whole, and the builder sub-agents' own output is not in them.
  - The deferred-work ledger: DW-663 to DW-688 were added by this epic, and all are open.
  - The previous retrospective: [epic-screens-show-the-truth-the-moment-they-open-retrospective.md](../epic-screens-show-the-truth-the-moment-they-open/epic-screens-show-the-truth-the-moment-they-open-retrospective.md).
- **Evidence missing:**
  - The epic folder has no run folders and no companions.
  - The builder sub-agents' transcripts are not in the run logs, so process lessons rest on the plans and the main session's messages.

## Findings

Source key:
- **R-** findings come from `bmad-review` on the whole diff (adversarial, edge-case and verification-gap lenses), aimed at the seams between stories.
- **S-** findings come from the spec reconciliation.
- **D-** findings come from the duplication and pattern view.
- **B-** findings come from this run's behaviour check.

Every finding below was re-checked against its source before routing, unless it is marked "agent report".

### Spec-to-implementation reconciliation

- **S1. E17-REQ-36 (a photo stays in the album when its stored file's delete fails) is met only when Storage answers the delete with an error.**
  - `src/services/photoService.ts:452-458` stops and keeps the row only when `storageError` is set.
  - Story 17.8 measured that Storage answers a delete refused by policy with HTTP 200 `[]` and no error, the same answer as a file that is already gone. So a refused delete still removes the album row. [17.8's plan](tickets/story-a-photo-stays-in-the-album-when-its-stored-file-could-not-be-plan.md) narrows the requirement to "answers with an error", and the case is ledgered as DW-670.
  - Whether the live app can reach this is UNVERIFIED. The code refuses another account's photo before it reaches Storage (`photoService.ts:443-446`), and the plan says an owner's own delete is not refused on a stack built from the migrations.
  - The code comment at `photoService.ts:455-457` names only "already gone" as the cause of `[]`.
  - *Disposition:* owner decision (see Open questions). Recommended: defer, since it is unreachable from the app's own path.
  - *Prevention:* when a requirement says "fails", the ticket names how the server reports that failure.
- **S2. `supabase test db` fails on the shared local stack (DW-672, medium).**
  - Run here on 2026-12-04: `55_notification_kinds.sql` fails tests 7, 16, 19 and 20, then stops after 23 of its 60 tests. `56_late_answer_notification.sql` fails test 3. All 47 other files pass, including this epic's new `59_partner_request_rules.sql` and `60_love_notes_no_edit.sql`.
  - Cause, from DW-672: those older files count every account's `notifications` rows, and browser runs leave rows behind.
  - Story 17.11's own plan says its first acceptance criterion is not met for this reason.
  - The Done-when line "each story's test commands pass on the local stack" therefore holds for each story's own tests, but not for 17.11's whole command.
  - *Disposition:* fix now (test-only). *Prevention:* a database test counts only the rows its own accounts made.
- **S3. Proof gaps inside otherwise complete plans (agent report, sampled lines re-read).**
  - [17.5](tickets/story-push-api-and-send-push-tests-pin-the-exact-value-they-name-plan.md): E7's forged-write line has no red run of its own; the plan gives the reason.
  - [17.9](tickets/story-the-photo-upload-dialog-has-no-tags-field-plan.md): the measuring test, run with the change reverted, failed only on its no-Tags check. Every measuring assertion before it passed, because Upload measured 48 × 127.6 px both before and after. Its measuring assertions were proven red only by a separate padding break.
  - [17.10](tickets/story-together-for-counts-calendar-years-plan.md): the screenshot is of the card element, not the 390×844 screen.
  - [17.7](tickets/story-a-love-note-stays-in-the-box-when-the-partner-lookup-fails-plan.md) and [17.10](tickets/story-together-for-counts-calendar-years-plan.md): no line records the reviewer opening the screenshots. The Done-when asks for that. This run opened them; see Behavior verification.
  - [17.23](tickets/story-a-simulator-check-proves-the-iphone-app-s-sign-out-clears-re-plan.md): line 143 still says "11 `ok` lines", which lines 344 to 348 (12 steps, exit 0) contradict.
  - *Disposition:* accept as recorded. Fixing the 17.23 plan text is a PO edit.
- **S4. All other declared criteria hold in the evidence.**
  - The six plans for 17.1 to 17.6 account for all 43 findings, and each still held at its baseline.
  - INV-3 and INV-4 runs are recorded (except S3).
  - All ten section-A guards sit before the first date-dependent step at `HEAD`.
  - All 97 Missing lines are accounted for: 96 by a new test with a red run, and PHOTO-07.3 by 17.8's existing test.
  - AUTH-02's short-password line is held open by DW-675. It is P1, not P0.
  - DW-684 holds open a SHELL-25 behaviour that is not one of the 97 Missing lines. It will still keep SHELL-25 from FULL in the trace re-run.
  - INV-1: no test story changed a file outside the allowed set (`git diff --name-only` per range).
  - INV-6: no changed test file is over 1,000 lines, and no fixed pause was added.
  - INV-9: each app-bug diff touches only the files its requirements name (17.7: `notesSlice.ts` and `MessageInput.tsx`; 17.8: `photoService.ts`; 17.9: `PhotoUpload.tsx`; 17.10: `TimeTogether.tsx`).
- **S5. Unspecified behaviour change in 17.10 (agent report).** Ordering the two dates also changes how a start date in the future is counted. No test covers it, and whether the card can receive one is UNVERIFIED. *Disposition:* defer.

### Diff-scope review at the seams (`bmad-review`, 30 findings; the main ones)

- **R1. Two fake photo servers.**
  - Story 17.8 built a hoisted fake in `tests/unit/services/photoService.deletePhoto.test.ts:23-73`. Story 17.21 later built the "shared" `fakePhotosBackend.ts`, whose `remove()` always succeeds.
  - A future delete test built on the shared one cannot reach the kept-row path at `photoService.ts:452`.
  - *Disposition:* defer to the ledger (move 17.8's test onto the shared fake with a failing `remove` option). *Prevention:* a story that adds a "shared" fixture moves the existing copies onto it.
- **R2. Story 17.3 fixed reload checks that can read the old page's answer, but three places keep the plain pattern.**
  - The places are `love-notes-reply.spec.ts:282`, `date-pages.spec.ts:133` and `settings-navigation-rules.spec.ts:117-123`. In the last one, `eventsIsLoading` can already be false before the reloaded page asks the server.
  - *Disposition:* defer; add these places to DW-665.
- **R3. Home's Upcoming test clears only events, not anniversaries,** so a row a failed run left behind can break it (`tests/e2e/home/upcoming-layout.spec.ts:57`, 17.17). *Disposition:* defer.
- **R4. The photo-listing helper reads only the first 1,000 stored files** (`tests/support/helpers/photos.ts:231`). The test account's folder collects leftovers from failed runs. *Disposition:* defer.
- **R5. "Together for" around a daylight-saving change.** Years follow calendar anniversaries, but days are counted in 24-hour blocks, as the epic's Notes assumed. For part of the year the card can read a day short, with "23h", for one hour a day. The requirement does not say which reading is right. *Disposition:* owner question.
- **R6. Picture-size limits differ between the dialogs and Storage (pre-existing; agent report).**
  - The photo upload dialog accepts 25 MB (`src/config/images.ts:31`); 17.12 measured the Photos bucket refusing anything over 10 MB.
  - Love-note pictures are accepted up to 25 MB against a 5 MB function cap.
  - When shrinking fails the original file is sent, so a 10 to 25 MB file fails with a general error. What the person sees then is UNVERIFIED.
  - *Disposition:* defer to the ledger.
- **R7. A picture note always asks the server for the partner, and does so before it checks the file type** (`notesSlice.ts:1769-1789`). The order predates 17.7, which swapped `getPartnerId` for `lookupPartnerId` in place. *Disposition:* defer.
- **R8. A send that fails after the signed-in account changed returns as if it succeeded** (`notesSlice.ts:1972`, `if (!ownsRequest()) return;` before the refusal throw). The composer then clears for an account that is no longer signed in. *Disposition:* defer, low.
- **R9. A sign-in unit test mocks a failure the real `signIn` never produces** (`LoginScreen.messages.test.tsx:134`). This breaks AGENTS.md's "mock only answers the server can return". The story review rejected the finding. *Disposition:* defer; re-raise.
- **R10. DW-668 (an old error banner stays after a later send succeeds) has no test.** `love-notes-send-refused.spec.ts` dismisses the banner before every send. *Disposition:* defer with DW-668.
- **R11. Smaller helper issues.**
  - `storedObject` misreads a path with no folder.
  - `jpegSize` misreads JPEGs with filler bytes.
  - `holdReadsThenFail` never releases its held reads if a test fails first.
  - `savedByLoadedDocument` waits until it times out under a frozen page clock.
  - `dates-list.spec.ts` fails at UTC+12 or later, because no browser time zone is set.
  - The bell reload test checks the dot only eventually; DW-683 records its first-frame margin.
  - *Disposition:* defer as one ledger entry.

### Aggregate views

- **Architecture delta:** the app changes are confined to five files: `notesSlice.ts`, `MessageInput.tsx`, `photoService.ts`, `PhotoUpload.tsx` and `TimeTogether.tsx`. They add no new module, import edge or layer crossing. The test-support layer grew shared helpers: `home-screen.ts`, `love-notes.ts` (`openNotesThread`), `photos.ts` (`openGallery`), `fakePhotosBackend.ts`, `loveNotesTestKit.ts` and `storage-rules.ts`.
- **God-class growth:** `src/stores/slices/notesSlice.ts` went from 2,459 to 2,486 lines (17.7, commit `6a961b05`). The lookup-and-throw block now appears five times (`:1258`, `:1447`, `:1693`, `:1769`, `:2056`), and `:1769` and `:2056` are identical. This is a candidate for one helper. *Disposition:* defer.
- **Duplication map (D1):**
  - `noteBubble` now has 5 copies (17.14 added `logout.spec.ts:134`).
  - `love-notes-send-refused.spec.ts:151-154` repeats `openNotesThread`, which 17.19 added later.
  - 17.7 typed the same message constants in two test files.
  - The log-out steps were copied three more times in `logout.spec.ts` (DW-661 already asks for one helper).
  - DW-676 and DW-678 already hold the motion mock and the Settings fixtures.
  - *Disposition:* defer as one ledger entry.
- **Pattern divergence (D2):**
  - Specs type Supabase paths instead of `reads.ts` constants: `love-notes-send-refused.spec.ts:178,226` (`/rest/v1/users`), `photo-delete-file-failure.spec.ts:42-43` and `photo-upload-flow.spec.ts:62`.
  - `love-notes-send-refused.spec.ts:52` types 390×844 instead of `PHONE_VIEWPORT`.
  - Three negated `.not.toHaveBeenCalled()` checks on console spies slip past the lint selector (`eslint.config.js:175`).
  - `together-card-years.spec.ts` seeds from `clockAnchor()` with no `waitClearOfDailyTurns`. Its start date is relative to the same anchor, with a 12-hour margin, so the result does not move with the day. Accept as-is.
  - *Disposition:* defer, except as noted.
- **No narrowing:** all 35 removed assertion lines either moved into a helper, moved later in the test, became stricter, or went with the removed Tags field (agent report, sampled).

### Process

- **P1. Reviews were one quick pass per story.**
  - All 23 plans carry `review: quick`, including the medium-risk 17.1, 17.7 and 17.23. The loop logged `review-not-recommended` and `review-skipped` for its own review 23 times.
  - The story reviews raised 79 findings: 8 medium, 67 low, 4 false. 55 were patched, 14 deferred and 10 rejected.
  - The whole-epic review the epic's Notes asked for is this run's `bmad-review`, which found 30 more.
- **P2. Proofs claimed or skipped without a run, caught by review:**
  - 17.13's "Green run" column was never run after each break; the main session re-ran all 17.
  - 17.11's nine added tests had no failing run until the review.
  - 17.3's old tests were not run against the breaks.
  - 17.23's eleventh-step proof came from a deleted scratch copy.
  - 17.12 skipped `test:unit` on a wrong premise.
  - Sources: each plan's Review Triage Log and Corrections. *Prevention:* every proof row quotes the run's own result line.
- **P3. The previous retro's P4 recurred:** in 17.9 the green run overwrote the red run's screenshot and `upload-size.json` (17.9 triage).
- **P4. The builder sub-agent could not be resumed for review fixes,** so the main session applied them in 7 stories (17.2, 17.15, 17.16, 17.17, 17.20, 17.21, 17.22). 17.17's plan does not record this.
- **P5. Restoring after a proof went wrong twice:** `git checkout -- src` emptied a new test file marked with `git add -N` (17.21, plan:301), and a break check was re-run (17.15).
- **P6. Tool friction:** the plan-header check failed with "No module named 'yaml'" (17.19, 17.21 and 17.22 logs).
- **P7. The ledger lost text:** DW-670's and DW-684's reasons stop mid-sentence (`deferred-work.md:5434`).

## Behavior verification

Run on 2026-12-04 at `4dc97c00` in the main checkout against the shared local stack, while the loop was paused:

- `npm run typecheck`: exit 0.
- `npm run lint`: exit 0.
- `npm run test:unit`: exit 0.
- `npx playwright test` on the six specs of the four app-bug stories (`love-notes-send-refused`, `love-notes-kept-draft`, `love-notes-picture-only`, `photo-delete-file-failure`, `photo-upload`, `together-card-years`), Chromium: 16 passed. The row audit reported no leftover rows.
- `supabase test db`: FAIL in files 55 and 56 only (S2). The other 45 files pass.
- Screenshots this run took and opened:
  - `picture-lookup-failed.png`: the picture and the words stay in the composer, and nothing is in the thread. The banner reads "TypeError: Failed to fetch". That is the lookup's own reason, which the owner's 2026-12-03 decision allows, but it is raw technical text.
  - `no-partner.png`: the composer keeps the note, and the banner reads "Partner not configured".
  - `upload-dialog-390.png`: no Tags field; Upload is shown beside Cancel. The caption hints read jumbled, as DW-671 says.
  - `together-card.png`: "5 years 3 days".
- The picture preview box stretches across the row, as DW-669 says.
- **CI on PR #579 (head `0149551b`):** every check passed.
  - Detect Changes; Lint & Type Check; Unit Tests; Database Tests.
  - Backend Tests (integration) and (api); E2E shards 1 to 4; Burn-In shards 1 to 3; Merge Reports; Test Summary.
  - Also CodeQL, Dependency Review, Check Bundle Size and claude-review.
  - So the gated stages the Done-when names all ran and passed.
  - Database Tests passing on CI's fresh stack shows S2 (DW-672) fails only on a local stack that browser runs have used.
- Not exercised by this run: the Edge Function Deno tests on their own (CI's Lint & Type Check runs them), the simulator check (`check-sign-out.zsh`, recorded exit 0 in [17.23's plan](tickets/story-a-simulator-check-proves-the-iphone-app-s-sign-out-clears-re-plan.md)), and the post-merge trace re-run.

## Previous-retro follow-through

From the [previous retrospective](../epic-screens-show-the-truth-the-moment-they-open/epic-screens-show-the-truth-the-moment-they-open-retrospective.md):

| # | Action (owner) | Landed? | Evidence |
|---|---|---|---|
| 1 | Sign-in wait survives a second notice; rename `setIsLoading` (session publishing #566) | yes | `5db55a92`; `tests/unit/App.signInWait.test.tsx:258,279`; `LoginScreen.tsx:129` |
| 2 | Admin-panel log-out closes the panel; admin case in `logout.spec.ts` (same) | yes | `2bea9d61`; `tests/e2e/auth/logout.spec.ts:303` |
| 3 | Remove `trace`/`video: 'off'` from `streak-pushed.spec.ts` (same) | yes | `68a27147` |
| 4 | Fake clock in `coupleStreakSlice.test.ts`; 21:00 and 00:30 cases (same) | yes | `93e02fcc` |
| 5 | Close DW-642, reword DW-641 (same) | no | Both still open with their old text (`deferred-work.md:5196-5210`) |
| 6 | File S2 to S6, V5 and the duplicated steps; amend DW-647 and DW-599 (PO) | yes | `36b7003d` (DW-656 to DW-661) |
| 7 | `bmad-build-auto.toml`: knip on added files; failing run before the final passing run (owner, then dev) | no evidence found | No such rule in `_bmad/custom/bmad-build-auto.toml`; P3 recurred |
| 8 | `bmad-agent-po.toml`: "prove it or stop" needs the proof first (owner, then dev) | no evidence found | The file holds only the screenshot rule |
| 9 | Decide on a Mac CI job for the Swift checks (owner) | no evidence found | Every workflow runs on `ubuntu-latest`; no recorded decision |
| 10 | AGENTS.md: "Loading..." becomes "Signing in..."; reword the push-token sentence (owner, then dev) | partly | Push-token text changed in `b752b7aa`, but DW-649 is still open; `AGENTS.md:127` still says "Loading..." |
| 11 | Read the hosted `push_requests` row (DW-648); reinstall the iPhone app (dev) | no evidence found | DW-648 and DW-650 are open; no record of a hosted read or reinstall |

Of the items that retro itself listed as not landed:
- Bug 10 had already landed (`c00b0b59`), so its "no evidence found" was wrong.
- The Playwright server-reuse rule landed in another form (`707dcd5d`).
- DW-624, the push-presentation line move and the service-worker redirect item show no evidence.

## Action items

All are proposed; this run applied none.

**Before the epic's pull request merges** (owner: the session publishing `loop/integration`):

| # | Action | From |
|---|---|---|
| 1 | Done: PR #579 is open and every gated stage passed on `0149551b`. Before merging, re-run the checks if the branch moves. | Done when |
| 2 | Not blocking: CI's Database Tests pass. Fix DW-672 for local runs: make `55_notification_kinds.sql` and `56_late_answer_notification.sql` count only their own accounts' rows, so `supabase test db` passes on a used stack. This is test-only. | S2 |
| 3 | Correct the `photoService.ts:455-457` comment to name a refused delete as well as a missing file. | S1 |

**Owner decisions:**

| # | Decision | From |
|---|---|---|
| 4 | DW-670: fix the refused-delete case now (one more read after `remove`), or leave it deferred. Recommendation: leave it. The app refuses another account's photo before it calls Storage, and an owner's own delete is not refused on a stack built from the migrations. | S1, side note |
| 5 | After a failed partner lookup, should the Love Notes banner show a plain sentence instead of the raw "TypeError: Failed to fetch"? | B |
| 6 | "Together for" around a daylight-saving change: count days by calendar date, or keep 24-hour blocks? | R5 |

**Ledger** (owner: PO):

| # | Action | From |
|---|---|---|
| 7 | Restore the cut-off reasons of DW-670 and DW-684 from their plans, and add 17.12's measurement to DW-670. | P7, S1 |
| 8 | File new entries for R1, R3, R4, R6, R7, R8, R9, R11, the `notesSlice.ts` lookup duplication, and D1 and D2 as groups. Add R2's three places to DW-665 and R10 to DW-668. | R, D |
| 9 | Correct line 143 of 17.23's plan ("11 `ok` lines"). | S3 |

**Rules and process** (owner decides, then dev):

| # | Action | From |
|---|---|---|
| 10 | Carry forward previous actions 7, 8, 9, 10 and 5. Action 7's run-order rule would have stopped P3. | Follow-through, P3 |
| 11 | `_bmad/custom/bmad-build-auto.toml`: each proof row in a plan quotes its run's result line (for example "1 failed, 88 passed"), and a green column is filled only from a run made after that break. | P2 |
| 12 | When the builder cannot be resumed and the main session applies review fixes, the plan says so (17.17 did not). | P4 |
| 13 | Make PyYAML available to the plan-header check, or drop the dependency. | P6 |

**After the merge** (owner: dev):

| # | Action | From |
|---|---|---|
| 14 | Re-run the whole-app trace (`/bmad-tea-trace`). Confirm every P0 item is FULL (27 of 27) and at least 80 of 88 P1 items are FULL, apart from lines a ledger entry holds open (DW-675, DW-684). | Done when |

## Decision records

No decision passes the test of being hard to reverse, surprising without context, and the result of a real trade-off. The candidates:
- 17.8 kept a refused delete indistinguishable from a missing file rather than adding a read.
- 17.7 added the `inThread` refusal flag.
- 17.10 counts an anniversary of 29 February on 28 February.
- 17.23 proves "pushes stop" by reading that the server row is gone.

Each is reversible in one change, and the epic's Notes already record the owner decisions behind the last two. No record proposed.

## Acceptance verdict

**accepted-with-open-items** (machine verdict, headless, no owner decision). Criteria are declared.

- **Met in the evidence:**
  - All 23 stories are finished.
  - The 43 findings and 97 Missing lines are fully accounted for.
  - INV-1, INV-3 (one recorded exception), INV-4 and INV-5 to INV-9 hold.
  - The section-A guards are placed correctly.
  - The four bugs are fixed and pass their tests.
  - typecheck, lint and the unit suite pass, and the app-bug browser specs pass.
  - 17.23's simulator run is recorded with exit 0.
- **Open items the verdict rests on:**
  - Done-when line 1 holds for every story's own tests. `supabase test db` passes on CI's fresh stack but fails on the used local stack in two older files (S2, DW-672; action 2).
  - E17-REQ-36 is met for an error answer, not for a refused delete (S1, DW-670; action 4).
  - The Done-when line "on the pull request…" is met: PR #579's gated stages all passed. The line "after the epic is merged, a re-run of the trace…" waits on the merge (action 14).
  - Two screenshot record gaps (S3), checked by this run instead.

## Open questions

- Actions 4, 5 and 6 are product choices for the owner.
- Answered: CI's Database Tests job passes on PR #579, so DW-672 affects local runs only.
- The 4 publication fixes on PR #579 were not in this run's `bmad-review` or duplication view, which read `d61cfc3d..4dc97c00`. CI covers them.

## Assumptions

- The epic reference `epic-test-review-fixes-2026-12` resolved by slug to `_bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/`. `pending_tickets` was empty.
- The last range (17.23) ends at `HEAD` `4dc97c00`, inferred; no later commit on `loop/integration` belongs to another epic.
- The verdict was rendered with no owner decision. A strict reading of Done-when line 1 (17.11's `supabase test db` must pass on the local stack) would make it **rejected**. This run reads the failing files as older tests outside the epic's scope, held open by the ledger as INV-2 directs, and the post-merge trace line as a condition on the merge. The owner may override.
- The side note received during this run (DW-670) was folded into S1 and action 4; it added no new evidence.
- Every action item, the owner questions, and "no decision record" are proposals only. Nothing was applied, no ticket or plan was edited, and no status was changed.
