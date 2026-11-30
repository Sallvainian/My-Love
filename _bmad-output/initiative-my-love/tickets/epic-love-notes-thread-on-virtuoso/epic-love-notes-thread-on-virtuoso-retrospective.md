---
epic: epic-love-notes-thread-on-virtuoso
date: 2026-11-30
verdict: accepted-with-open-items
criteria: declared
headless: false
---

# Retrospective: Love Notes Thread on Virtuoso

## Epic summary

The epic moved the Love Notes thread from react-window to react-virtuoso's free `Virtuoso` (story 14.1), then made Back from a reply's question box return the thread to the tapped reply (story 14.2). Spec: [epic-love-notes-thread-on-virtuoso.md](epic-love-notes-thread-on-virtuoso.md).

| Ticket | Title | Status | Plan | Range |
|---|---|---|---|---|
| 14.1 | The Love Notes thread runs on Virtuoso with no hand-written height or scroll code | done | [plan](tickets/story-the-love-notes-thread-runs-on-virtuoso-with-no-hand-written-plan.md) | `76b67a4c~1..543073f8` (recovered) |
| 14.2 | Back from a reply's question returns the thread to the tapped reply | done | [plan](tickets/story-back-from-a-reply-s-question-returns-the-thread-to-the-tappe-plan.md) | `4aefb934..5a473674` (recorded baseline to HEAD of `loop/integration`, inferred end) |

- Unfinished tickets (`pending_tickets`): none. Tickets still at `built`: none.
- 14.1's recorded `baseline_revision` `203487ee` is not on HEAD's history (the loop rebased the story onto main), so its range was recovered from the mainline: the implementation commit `76b67a4c` plus the ledger commit `543073f8`, merged to main by PR #552 (`4aefb934`).
- 14.2 is on `loop/integration` (`83a7603a`, merged at `5a473674`) and on PR #558, not yet on main. Update 2026-11-30: PR #558 is green on every check at head `33cfc9d4`, after two test-only fixes (`e0c078a1`, `33cfc9d4`; see P1, P2). The Claude review of run `46518490422` reports no blocking issues. The PR is open, not merged.
- Change volume (`git_evidence.py`, non-merge commits): `MessageList.tsx` +178/−605 in 14.1 and +128/−54 in 14.2; new specs `love-notes-place-keeping.spec.ts` (255 lines) and `love-notes-back-to-reply.spec.ts` (433); `notesSlice.ts` +46/−3 and +22.

**Evidence inventory**

- Read: the epic file, both story files, both plans (frontmatter, intent contract, Implementation Notes, Plan Change Log, Review Triage Log, Verification, Auto Run Result, Corrections), `tickets.toml` via `tickets.py`, [.memlog.md](.memlog.md), the previous retrospective ([epic-backlog-fixes-retrospective.md](../epic-backlog-fixes/epic-backlog-fixes-retrospective.md)), the deferred-work ledger entries DW-603 to DW-613, both ranges' commits, and PR #558's CI run `46515045915`.
- Run folders: none in the epic folder. Companions: none listed.
- Session logs: not read. The loop's session transcripts were not opened, so process lessons come only from the plans' own records, CI and this session.
- The aggregate views, the spec reconciliation and the `bmad-review` pass (adversarial, edge-case and verification-gap lenses over `76b67a4c~1..5a473674`) ran as fresh-context subagents. Their findings were re-checked against the source where this document marks them **verified**; the rest are marked **plausible** (the code path reads as described, but no test or run reproduced it).

## Findings

Each finding has a disposition for this instance and, where one applies, the lesson that would prevent the next.

### Diff-scope review (code lenses)

| # | Finding | Source | Status | Disposition |
|---|---|---|---|---|
| R1 | Tapping a reply's box while an older page is still loading saves a place that Back then restores about a page too high. The place is saved as Virtuoso's scroll distance and row ranges, and the page lands in the store while Love Notes is closed, so on Back there are 50 more notes above that distance. 14.1 widened the window, since a page now waits for its question boxes before it lands. All three lenses found it independently. No test taps during a load: test (c) waits for the page to land first. | [src/components/love-notes/MessageList.tsx:330-332](../../../../src/components/love-notes/MessageList.tsx#L330), [src/stores/slices/notesSlice.ts:1393](../../../../src/stores/slices/notesSlice.ts#L1393), [src/stores/slices/notesSlice.ts:1429-1433](../../../../src/stores/slices/notesSlice.ts#L1429) | verified path, plausible effect | **defer** (owner, 2026-11-30): recorded as a follow-up that starts with a failing test (action 2); does not hold the epic |
| R2 | The Back refresh (`fetchNotes` with `keepOlder`) fills question boxes whose first read failed, above the restored reply, so the reply drifts down. This is the DW-577 movement on another path; 14.1 accepted it only for "a later load". | [src/stores/slices/notesSlice.ts:1286](../../../../src/stores/slices/notesSlice.ts#L1286) | plausible, rare (needs a failed box read) | defer |
| R3 | When an older page succeeds, `notesIsLoading` is cleared without checking the load ticket, unlike the stale-thread branch. A Back refresh can look settled early, and 14.2's one ask for older notes reads that flag. The code predates the epic (`76b67a4c~1` lines 1363–1367). | [src/stores/slices/notesSlice.ts:1422-1433](../../../../src/stores/slices/notesSlice.ts#L1422), [src/components/love-notes/MessageList.tsx:383-392](../../../../src/components/love-notes/MessageList.tsx#L383) | verified (pre-existing) | defer |
| R4 | An older page's question-box reads have no time limit, so one hung read keeps the spinner up and blocks further history. Introduced by 14.1. | [src/stores/slices/notesSlice.ts:696-715](../../../../src/stores/slices/notesSlice.ts#L696) | plausible | defer |
| R5 | After a restore, following new notes stays off until Virtuoso reports the bottom (`holdPlace`). That report is tested only on the stand-in, and no end-to-end test restores at the bottom. | [src/components/love-notes/MessageList.tsx:447](../../../../src/components/love-notes/MessageList.tsx#L447), [src/components/love-notes/__tests__/MessageList.restore.test.tsx:191-199](../../../../src/components/love-notes/__tests__/MessageList.restore.test.tsx#L191) | test gap | defer |
| R6 | A width change between the tap and Back (folding or unfolding the Duo, rotating, the side column appearing) restores a scroll distance measured at the old width. | [src/stores/slices/notesSlice.ts:1060-1062](../../../../src/stores/slices/notesSlice.ts#L1060) | plausible | defer (action 2's fix covers it) |
| R7 | Picture notes above the reply remount on Back at their loading box size and then grow, which can push the reply down. No Back test seeds a picture. | [src/components/love-notes/MessageList.tsx:503-505](../../../../src/components/love-notes/MessageList.tsx#L503) | plausible | defer (action 2's fix covers it) |
| R8 | Smaller reported items: a failed or queued note moved to the end by the Back refresh shifts the saved rows by one; `olderAdded` miscounts when an unsent note was first; coming back online near the top asks for nothing until a scroll. | `bmad-review` findings Adversarial #3, #7, #9 | unverified | defer as unverified |
| R9 | Back pressed before the lazy Daily or Partner code has loaded leaves Love Notes at the newest note. | DW-613 (already filed by 14.2) | filed | accept as filed |

### Aggregate views

| # | Finding | Source | Disposition |
|---|---|---|---|
| G1 | The "ask for older notes later" problem is solved twice in one file: 14.1's `hasShownEnd` re-ask and 14.2's `askWhenLoaded`/`sawLoad`/`rangeSeen`, which runs after every render. `askForOlderNotes` is now called from three places. | [src/components/love-notes/MessageList.tsx:270-277](../../../../src/components/love-notes/MessageList.tsx#L270), [src/components/love-notes/MessageList.tsx:375-403](../../../../src/components/love-notes/MessageList.tsx#L375) | defer (simplify when next touched) |
| G2 | Test duplication against AGENTS.md's shared-helper and `*_READ` rules: the older-page URL filter `created_at=lt.` is typed five times (`love-notes-thread.ts:201,235`, `love-notes-back-to-reply.spec.ts:309,335,355`) with no read constant in `reads.ts`; `notesInStore` is defined three times, twice in one spec (`place-keeping.spec.ts:216`, `back-to-reply.spec.ts:272,314`); the "bubble 40 px above the field" check is written out four times; the helper's header still names two importers, not three. | [tests/support/helpers/love-notes-thread.ts:4-5](../../../../tests/support/helpers/love-notes-thread.ts#L4), [tests/e2e/notes/love-notes-back-to-reply.spec.ts:272](../../../../tests/e2e/notes/love-notes-back-to-reply.spec.ts#L272) | defer |
| G3 | 14.1's `readPageReplyDays` is a near-copy of `resolveReplyDays` (deduplicate day ids, read them all, drop failures). | [src/stores/slices/notesSlice.ts:662-673](../../../../src/stores/slices/notesSlice.ts#L662) vs [src/stores/slices/notesSlice.ts:696-712](../../../../src/stores/slices/notesSlice.ts#L696) | defer |
| G4 | Size: `MessageList.tsx` went 874 → 447 (14.1) → 521 (14.2) lines, refs 15 → 3 → 6. 14.1's reduction is real; 14.2 grew back three refs, one state and an effect with no dependency list. `signOutClearsAccountState.test.ts` is 1,172 lines, over the 1,000-line limit, and 14.2 added 3 lines to it while DW-603 is open. | `git show <sha>:src/components/love-notes/MessageList.tsx \| wc -l`; DW-603 | accept the list's size; DW-603 stays open |
| G5 | Architecture: the notes store type-imports `StateSnapshot` from react-virtuoso; `setView` in the navigation slice now clears a notes field; MessageList reads the store directly. All three are documented in their file headers, and no cycle was found (grep only, no graph tool run). | [src/stores/slices/notesSlice.ts:101](../../../../src/stores/slices/notesSlice.ts#L101), [src/stores/slices/navigationSlice.ts:261](../../../../src/stores/slices/navigationSlice.ts#L261), [src/components/love-notes/MessageList.tsx:37](../../../../src/components/love-notes/MessageList.tsx#L37) | accept |

Checked and clean: `test`/`expect` from `merged-fixtures`, no `TEST_WORKER_INDEX`, no `@/` in `src`, no bare console-spy assertions, no hand-typed offline sentence, no new Realtime use, no fixed `setTimeout` waits, `waitClearOfDailyTurns` called before seeding, and `noteThreadPlace` is in `signedOutState()` and `EXPECTED_RESET`.

### Spec-to-implementation reconciliation

| # | Finding | Source | Disposition |
|---|---|---|---|
| S1 | Every bubble replays its entrance on Back. The list marks every note as entering when it mounts, and Back remounts it over notes already shown. Story 1's Must-not-change says "only notes that are new to the thread fade in", and story 2 keeps story 1's boundaries. Any reopen did the same before the epic, but on Back the reader now returns to notes they were just reading. 14.2's plan treated it only as a test hazard. | [src/components/love-notes/MessageList.tsx:303-307](../../../../src/components/love-notes/MessageList.tsx#L303) (verified), [src/components/love-notes/LoveNoteMessage.tsx:309](../../../../src/components/love-notes/LoveNoteMessage.tsx#L309) | **fix** (owner, 2026-11-30): recorded as a follow-up item (action 7) |
| S2 | The header above the oldest note is a fixed 120 px. Before the epic it was 80 px while more notes remained. The epic rules out "any change to how the thread looks". The review also reports that the "beginning of your love story" content needs about 124 px and overlaps the first note. Neither has been seen on screen. | [src/components/love-notes/MessageList.tsx:181](../../../../src/components/love-notes/MessageList.tsx#L181), [src/components/love-notes/MessageList.tsx:206-214](../../../../src/components/love-notes/MessageList.tsx#L206) | **fix now: check with a screenshot** (action 4) |
| S3 | R4 / Done when "no hand-written height or scroll code" holds under the plans' definition: nothing reads or sets the scroll position and every move goes through Virtuoso's props and handle. Fixed heights (`HEADER_HEIGHT`, `THREAD_END_INSET`) and reader-position logic (`rowsFromTop`, `holdPlace`, `askWhenLoaded`) remain, and no automated check guards the rule; only the plans' grep does. | [src/components/love-notes/MessageList.tsx:174-181](../../../../src/components/love-notes/MessageList.tsx#L174) | accept |
| S4 | 14.1 requirement 8 (DW-577) was met by removing its scenario: an older page now lands with its boxes already filled, so nothing above the reader grows. The owner chose this (14.1 Plan Change Log). A failed box read still fills later and can move the reader (R2). | [14.1 plan, Plan Change Log](tickets/story-the-love-notes-thread-runs-on-virtuoso-with-no-hand-written-plan.md) | accept (owner decision) |
| S5 | R5: a reply on an older page is tested only through Past questions, not Daily. Sign-out then sign-in opening at the newest note is proven in the store, not in a browser (pooled accounts cannot sign out). | [tests/e2e/notes/love-notes-back-to-reply.spec.ts:267](../../../../tests/e2e/notes/love-notes-back-to-reply.spec.ts#L267), [tests/unit/stores/signOutClearsAccountState.test.ts:88](../../../../tests/unit/stores/signOutClearsAccountState.test.ts#L88) | accept |
| S6 | C3: the keyboard-up row-heights check now measures only the newest note, because the list draws only the notes in view. The narrowing is recorded in 14.1's Implementation Notes. | [tests/e2e/notes/love-notes-row-heights.spec.ts:83](../../../../tests/e2e/notes/love-notes-row-heights.spec.ts#L83) | accept (recorded narrowing) |
| S7 | Rows lost react-window's `aria-posinset`/`aria-setsize`; only `role="listitem"` remains. | [src/components/love-notes/MessageList.tsx:217-218](../../../../src/components/love-notes/MessageList.tsx#L217) | accept (no screen-reader use; AGENTS.md) |

### Process

| # | Finding | Source | Disposition / lesson |
|---|---|---|---|
| P1 | PR #558's burn-in failed 1 of 5 repeats of the new "a note that arrived while away" test. The failure is at `scrollToBox`'s premise "the box is in view" (`love-notes-back-to-reply.spec.ts:176`, called from `:370`), measured while the bubble is still in its entrance. 14.2's own Code Map names that hazard (`LoveNoteMessage.tsx:309`: "measure after the position settles"), but the premise check does not wait for it. The loop's Playwright run passed each test once; only CI's repeat run caught it. | CI run `46515045915`, Burn-In (Shard 1/3); [14.2 plan, Code Map](tickets/story-back-from-a-reply-s-question-returns-the-thread-to-the-tappe-plan.md) | **fixed** on PR #558 by `e0c078a1` (the spec waits for the row's entrance to settle before each box check). Lesson: the loop runs new specs once, CI's burn-in five times (action 5). |
| P2 | `daily-question-partner-linked.spec.ts:59` failed 3 of 3 in E2E shard 1 with `NetworkInterceptError: No response received for the request`. Not caused by 14.2: it is a test race that already existed on main. The session on PR #558 read the CI traces: Home's queued `get_daily_day` read was cut off by `goto('/daily')` and taken by `interceptNetworkCall`, while main's passing run had the channel join answer first. I did not re-read those traces. `33cfc9d4` makes the test wait for the loaded `/daily` page's own read through `observeReadAfterNavigation` (DW-524's helper), which I checked in the diff; CI is green after it. The diagnosis came from traces, not from a run at 14.2's baseline, which the previous retro's action 3(a), still not landed, would have asked for. | CI run `46515045915`, E2E (Shard 1/4); `33cfc9d4` | **fixed** on PR #558; not an epic defect |
| P3 | 14.1 was built twice. The loop's re-arm discarded the first attempt's uncommitted work, which was restored from that session's transcript. The revert checks for `firstItemIndex` and `autoscrollToBottom` were recorded on the first attempt and not re-run on the restored code. | [14.1 plan, Implementation Notes "Re-drive"](tickets/story-the-love-notes-thread-runs-on-virtuoso-with-no-hand-written-plan.md) | accept; re-arm loss noted for the bmad-loop fork |
| P4 | This retrospective's own local Playwright run collided with a peer session's run on the shared local stack. Playwright reuses any dev server already on port 5173 locally (`reuseExistingServer: !process.env.CI`), so the peer's run tested the main checkout's server. That checkout's `node_modules` predates 14.1 and lacks `react-virtuoso`, so both runs failed with a Vite overlay. The peer re-ran cleanly afterwards. | [playwright.config.ts:192-195](../../../../playwright.config.ts#L192); peer session message | lesson (action 6) |

## Behavior verification

- **Exercised, in CI, at the final PR head:** every check on PR #558 passed at `33cfc9d4`, including the E2E shards and the burn-in of the changed specs.
- **Exercised, in CI, first run:** PR #558's run `46515045915` (head `3555241c`, chromium, a real local Supabase stack, the app in a browser) ran every Love Notes spec, the epic's three included (`love-notes-row-heights`, `love-notes-place-keeping`, `love-notes-back-to-reply`): 71 passes across the E2E shards. The only Love Notes failure is the burn-in flake in P1.
- **Exercised, locally:** an attempt to run the five Love Notes specs from the main checkout failed before the app loaded (P4). That is not evidence about the epic, and it was not repeated so as not to disturb the peer session's runs.
- **Not exercised:** the iOS shell, a real Duo or keyboard, a production build, and anything a person looks at, such as the 120 px header (S2) and the entrance replay on Back (S1). R1 (an older page loading when the box is tapped) has not been reproduced.

## Previous-retro follow-through

From [epic-backlog-fixes-retrospective.md](../epic-backlog-fixes/epic-backlog-fixes-retrospective.md), Action items:

| # | Item (owner) | Landed? | Evidence |
|---|---|---|---|
| 1 | Ledger: close DW-601, file G1, G2, C1, C2 and the C7 items (PO) | yes | DW-601 to DW-610 in `deferred-work.md` (lines 4871–4944) |
| 2 | AGENTS.md: move the push-presentation line to Maintained by hand, and add the `tests/api/push-*.spec.ts` run for payload changes (owner, then dev) | **no** | the line is still at `AGENTS.md:40`, inside the managed block (lines 1–92); no `push-*.spec` line found |
| 3 | Build rules in `_bmad/custom/bmad-build-auto.toml`: (a) run a failing test at `baseline_revision` before calling it unrelated; (b) the Verification list includes the test legs `test.yml` gates in (owner) | **no** | neither rule is in the file (last change `a4cd516c`). This epic shows the cost: 14.2's Verification list left out the Daily spec CI gated in and failed (P2). |
| 4 | Commit `_bmad/custom/bmad-agent-po.toml` (owner) | yes | tracked; `ea7307aa` |
| 5 | Week strip and Partner card flame icons (dev, PR #549) | yes | `0453cb66`, per that retro's follow-up line |
| 6 | After the deploy, confirm the service worker installs through the `/index.html` 307, and run `web-update-no-reload.spec.ts` in WebKit (dev) | no evidence found | not checked in this run |

## Action items

All proposed. This run applied none. Update 2026-11-30 at the epic's closure: action 2 is backlog bug 10, action 3 is DW-614 to DW-623 (with R6, R7 and S2 filed too, as DW-618, DW-619 and DW-624), and action 7 is backlog bug 9.

| # | Action | Owner | Kind | Source |
|---|---|---|---|---|
| 1 | ~~PR #558: fix the "arrived while away" test and the Daily partner-linked test, and get `Test Summary` green.~~ **Done 2026-11-30:** `e0c078a1` and `33cfc9d4`, every check green at `33cfc9d4`. Remaining: merge PR #558 so 14.2 reaches main. | dev (session on PR #558) | remediation | P1, P2 |
| 2 | Follow-up item, recorded for later (owner, 2026-11-30; does not hold the epic): Back lands about a page too high when an older page is still loading as the box is tapped. It starts with a Playwright test that taps a box while the older-page read is held, releases the read, goes Back and checks the reply's position; that test must fail first to prove the bug is real. A likely fix is restoring by note rather than by distance (keep the tapped note's id with Virtuoso's snapshot and land on that note when the thread around it changed), which would also cover R6 and R7. | PO, then the loop | remediation (follow-up) | R1, R6, R7 |
| 3 | Ledger: file R2, R3, R4, R5, R8 (unverified), G1, G2 and G3. | PO | ledger | R2–R5, R8, G1–G3 |
| 4 | Take Playwright screenshots of the thread's top, with the spinner and with "This is the beginning of your love story", on the Duo folded and unfolded, at `5a473674` and at `76b67a4c~1`. Then decide whether the 120 px header changes the look or overlaps the first note. | dev | verification | S2 |
| 5 | Build rule in `_bmad/custom/bmad-build-auto.toml`: run a new or changed Playwright spec with `--repeat-each=5` in the Verification list, as CI's burn-in does. Carry forward the previous retro's action 3 (a: run at baseline; b: include the test legs `test.yml` gates in). | owner | process | P1, P2, previous action 3 |
| 6 | AGENTS.md (Maintained by hand): locally, Playwright reuses any server already on port 5173, so a run from one checkout or worktree tests the code of whichever checkout started that server. Stop the other server or run on another port first. Carry forward the previous retro's action 2. | owner, then dev | process | P4, previous action 2 |
| 7 | Follow-up item (owner, 2026-11-30: fix it): notes already shown must not fade in again when Back restores the thread; only new notes play the entrance, as story 14.1's boundary says. A restored list should start with no notes marked as entering. Start with a test that fails while every note replays its entrance on Back. | PO, then the loop | remediation (follow-up) | S1 |

## Decision records

The repository has no `adr-*.md` file or decisions folder, and AGENTS.md's Policy keeps durable prose in AGENTS.md. Three decisions pass the record test (hard to reverse, surprising without context, a real trade-off):

- **D1. The Love Notes thread runs on react-virtuoso's free `Virtuoso`, and a library bug is worked around only through its own settings, or the build stops** (epic Notes, Decision 2026-11-30; constraints C1 and C2; `76b67a4c`). The reason, from the epic: react-window needed hand-built measuring and scroll code that made every fix costly (PR #544 took two review rounds). The commercial message list was ruled out.
- **D2. An older Love Notes page lands only after its question boxes are read** (14.1 Plan Change Log, owner, 2026-11-30; `76b67a4c`). The reason, from the plan: Virtuoso 4.18.24 keeps a reader's place for a row growing above them only while they scroll up. The cost is a longer spinner and no thread-wide retry of failed boxes (DW-611).
- **D3. Back's place is Virtuoso's own snapshot, kept in memory and dropped by any view the person picks** (14.2 intent contract and Design Notes; `83a7603a`). The reason, from the plan: only a `popstate` Back should restore, and every person-picked opening goes through `setView`.

Owner's decision, 2026-11-30:
- **D1: approved and written** as [adr-love-notes-thread-uses-free-react-virtuoso.md](adr-love-notes-thread-uses-free-react-virtuoso.md), in this epic's folder (moved there from `src/components/love-notes/` at closure).
- **D2 and D3: not written.** They stay where they are recorded now: D2 in [14.1's plan](tickets/story-the-love-notes-thread-runs-on-virtuoso-with-no-hand-written-plan.md) (Plan Change Log), D3 in [14.2's plan](tickets/story-back-from-a-reply-s-question-returns-the-thread-to-the-tappe-plan.md) (intent contract and Design Notes).
- The previous retrospective's D1 and D2 are left as they are.

## Acceptance verdict

**accepted-with-open-items** (machine verdict; no human decision yet). Criteria are declared in the epic file.

- **R1** (layout): met. The row-heights spec, keyboard up and down, Duo folded and unfolded, passed in CI. The keyboard-up check was narrowed, with the reason recorded (S6).
- **R2** (place-keeping, #1538 and #1405): met. place-keeping (CPU slowed, 10 runs each), row-heights older-page tests and back-to-reply #1405 passed in CI.
- **R3** (a picture at the bottom): met. The place-keeping picture test passed in CI.
- **R4** (no hand-written height or scroll code; no react-window in Love Notes): met under the plans' definition (S3).
- **R5** (Back to the tapped reply): met for the tested paths (Daily, Past questions, an older page, a note arriving, the dock). Open: R1 (an older page loading when the box is tapped) is a plausible way for this requirement to fail, with no test.
- Every ticket is `done`, and PR #558 is green at `33cfc9d4` with both CI failures fixed (P1, P2). No blocking finding stands. Open items: PR #558 is not merged, so 14.2 is not on main yet; R1 (no test for an older page loading when the box is tapped) and S2 (the 120 px header, not yet seen on screen) are unresolved; S1 is to be fixed as a follow-up (action 7), and R1 is recorded for later without holding the epic (action 2), both by the owner's decision of 2026-11-30.

## Open questions

Answered by the owner, 2026-11-30:
1. ~~S1: is every bubble fading in again on Back acceptable?~~ No: fix it as a follow-up (action 7).
2. ~~R1: should it hold the epic?~~ No: record it for later, starting with a failing test (action 2).
3. ~~D1–D3: which to write?~~ D1 only, written; D2 and D3 stay in the plans.

Still open: none from this run.
