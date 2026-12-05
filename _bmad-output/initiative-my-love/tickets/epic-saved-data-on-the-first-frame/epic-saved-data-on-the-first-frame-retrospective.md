---
epic: epic-saved-data-on-the-first-frame
date: 2026-12-05
verdict: accepted-with-open-items
criteria: declared
headless: true
---

# Retrospective: Saved Data on the First Frame (epic 15)

Epic file: [epic-saved-data-on-the-first-frame.md](epic-saved-data-on-the-first-frame.md). Judged against main at `4e3d9d88` (2026-12-05), 380 commits after the epic's merge.

## Epic summary

Eight approved backlog bugs, built by one unattended loop run (`20261201-005652-3fad`) on 2026-12-01 and merged to main as PR #561 (merge `dcb13775`). All eight tickets are `done`; none is still at `built`; `pending_tickets` is empty.

| Ref | Story | Risk | Status | Plan baseline → loop merge (range) | Commits on the PR branch |
|---|---|---|---|---|---|
| 15.1 | [Back lands a page too high while older notes load](tickets/bug-back-lands-a-page-too-high-while-older-notes-load.md) | medium | done | `bbcd7003..bccad337` | `c00b0b59` |
| 15.2 | [A love note's picture shows a spinner box](tickets/bug-a-love-note-s-picture-shows-a-spinner-box-and-changes-the-row-s.md) | medium | done | `bccad337..f4e8fd29` | `c73302ef`, `c4b27806` |
| 15.3 | [Daily, Photos, Partner, Settings show a full-screen spinner](tickets/bug-daily-photos-partner-and-settings-show-a-full-screen-spinner.md) | medium | done | `f4e8fd29..5a95df04` | `06334cb7`, `ca061fa9`, `1ada5249` |
| 15.4 | [Photos shows grey tiles and fades](tickets/bug-photos-shows-grey-tiles-and-fades-every-photo-in-on-each-visit.md) | medium | done, **reverted 2026-12-04** (`20864cfb`) | `5a95df04..1dcf134d` | `f7bd4bee` |
| 15.5 | [Photos shows "Y" and "P"](tickets/bug-photos-shows-y-and-p-and-no-partner-name-until-a-network-read.md) | low | done | `1dcf134d..8bb7997b` | `3c0b7115` |
| 15.6 | [Past questions wait for the server](tickets/bug-past-questions-wait-for-the-server-although-the-answered-days.md) | medium | done | `8bb7997b..f9644ffa` | `d6c40a18` (+ test fixes `ddb9786f`, `5cdbf4cb`, `44c361f5`, `b5124388`, `07688147`) |
| 15.7 | [Home's "No upcoming events yet" waits](tickets/bug-home-s-no-upcoming-events-yet-waits-for-the-server-although-the.md) | low | done | `f9644ffa..510e7cc9` | `eefbca67` |
| 15.8 | [Profile shows the email a moment late](tickets/bug-settings-profile-shows-the-email-a-moment-after-the-page.md) | low | done | `510e7cc9..63126dec` (end recovered from the loop's 15.8 merge) | `a46171bd` |

Publication-branch fixes after the loop: `5398a5d2`, `304fd42f`. Epic-wide range: `dcb13775^1..dcb13775` (95 files, +8,276 / −737; 20 commits, 2 merges, 1 measured).

**Range recovery.** Only 15.1's baseline is on main's history: the loop's integration merges were replayed onto the publication branch `fix/saved-data-on-the-first-frame`, so every plan file lands on main only in `dcb13775`. Per-story ranges above use the loop's integration commits, which still exist in the object store; the publication branch's per-story commits are listed beside them.

**Trace** (`tickets.py trace`): R1–R8 declared and each covered by exactly one ticket; no dangling covers, no OKRs, no invariants declared. `clean: false` only because no plan cites its R id in its text (`plan_coverage[*].missing_ids`).

**Evidence inventory.**
- Read: the epic file, all 8 story files and plans (frontmatter, intent contracts, Design Notes, Verification, deferred lists), `git_evidence.py` over the epic range, the deferred-work ledger entries DW-615..DW-641 and DW-751/752, the commits on main since the merge that touch the epic's files.
- Session logs: available. The loop archive `.bmad-loop/archive/20261201-005652-3fad.tar.gz` (journal, ATTENTION, 11 terminal logs, task prompts) and the builder/reviewer transcripts under `~/.claude/projects/…-worktrees-15-N/`.
- Run folders: none in the epic folder. Companions: none.
- Previous retrospective: [epic-love-notes-thread-on-virtuoso-retrospective.md](../epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md) (see Assumptions for why this one).

## Findings

Dispositions: **fix now** (becomes an action item), **defer** (ledger entry proposed), **accept** (recorded so later retros stop re-flagging). "Fixed since" means fixed on main after the merge.

### Spec-to-implementation reconciliation

| # | Finding | Source | Disposition |
|---|---|---|---|
| S1 | **R4 was reverted by the owner.** Holding the first page's full-size photos in memory and drawing them with `decoding="sync"` made a Photos dock tap wait in the iPhone app (WebKit). AGENTS.md now exempts the Photos grid's pictures from the first-frame rule. R4's only proof, `photos-saved-tiles.spec.ts`, was deleted with it. Kept from 15.4: start-up still awaits `showSavedPhotos` (`settingsSlice.ts:169`), so a reload opens on the grid. | `20864cfb`; AGENTS.md Maintained by hand, first-frame rule ("owner, 2026-12-04") | accept (owner decision) |
| S2 | **Nothing in the epic folder records the revert.** The epic file still lists R4 and its Done when as live; 15.4's plan reads `status: done` with no note. A reader of the tree would think R4 holds. | epic file R4; 15.4 plan frontmatter | fix now (spec reconciliation, PO) |
| S3 | Done-when bullet 2 ("a screenshot of each first frame checked in review") was not fully met by the builds: 15.2 opened 1 of 10 screenshots, 15.6 recorded none. This retrospective opened all 18 from today's run (see Behavior verification); every one shows the saved data. | 15.2 plan Verification; 15.6 plan line 162; story 15.2 "the review opens every one" | accept (closed here) |
| S4 | All screenshots the epic's specs save are at desktop sizes (1280×720, 1280×1200), not the 390×844 phone size the screenshot rule asks for. | screenshots under `test-results/`; AGENTS.md Maintained by hand, screenshot rule | defer |
| S5 | 15.7 first built to the epic's wording ("holds no events") rather than the story's ("no upcoming events"); review pass 1 caught it and the build was redone to the story. | 15.7 plan `review_loop_iteration: 1`, Plan Change Log | accept |
| S6 | 15.6's "replace the saved list, never merge" rule caused DW-636/DW-638. Fixed since by `acf3d8fe` (merge by `day_id`). | 15.6 plan intent; DW-638 | accept (fixed since) |
| S7 | 15.3 also added start-up reads of the saved day and streak, beyond the story's criteria but within its intent (the spinner had hidden a one-frame loading state). | 15.3 plan Design Notes | accept |
| S8 | Weak proofs: R5's browser test cannot catch swapped initials (both test names start with "T"; the kit test does); R8's two offline browser tests cannot fail on the old code (unit tests carry it, reason in plan); R2 has no offline dock-tap or offline-Back test; R3's Photos case runs only with an empty album. | `photos-saved-names.spec.ts`; 15.8 plan lines 110–111; `love-notes-saved-pictures.spec.ts`; `views-first-frame.spec.ts` | defer |

### Diff-scope review (`bmad-review`: adversarial, edge-case, verification-gap)

30 raw findings; 5 fixed since (DW-628 `e528ca88`, DW-629 `078d436a`, DW-632 `430238e2`, DW-638 `acf3d8fe`, DW-639 `57b9be69`), 3 moot after the 15.4 revert, 2 dropped (unprovable / deliberate), 5 already in the ledger (DW-751, DW-752 open; DW-627, DW-630, DW-635 closed as accepted). Open and not in the ledger:

| # | Finding | Source (re-checked at HEAD) | Disposition |
|---|---|---|---|
| A1 | **Home shows "No upcoming events yet", then the error box.** With a saved copy holding no upcoming event and a failed online read, `eventsSavedEmpty` makes the slot settled on the first frame, then `getEventsSlotView` returns `'error'` because `lastLoadFailed` wins: a first-frame swap of the kind the epic set out to remove. Before 15.7 the slot was hidden, then the error. | `src/App.tsx:980`; `eventCountdownHelpers.ts:102`; catch branch `eventsSlice.ts:515-526` never clears the flag | fix now |
| A2 | **Pictures of a dropped older page stay held until sign-out** (15.1 × 15.2 boundary). `fetchOlderNotes` holds the page's pictures, then drops the page when a reply's box was tapped (`notesPlaceGen` moved) and releases nothing. DW-751 covers pages that join, not dropped ones. | `notesSlice.ts:2124-2127` (hold), `:2161-2164` (drop) | defer (extend DW-751) |
| A3 | No test removes a note while a server page's pictures are being held — the window 15.2's wait opened. Only the order of the `notesPendingRemoval` read keeps the note out. | `notesSlice.ts:1818-1830`, `:1871-1872` | defer |
| A4 | No test checks that start-up lays queued offline picks beside the saved day. If split, a reload with a queued pick would show the bell's "question waiting" line until the refresher runs. | `dailyDaySlice.ts:581`; no match in `savedDailyDayAndStreak.test.ts` | defer |
| A5 | Love Notes still draws held pictures with `decoding: 'sync'` — the method reverted on Photos for WebKit cost. Never measured in WebKit or the iOS shell. UNVERIFIED whether it is slow there. | `LoveNoteMessage.tsx:531-533` | fix now (measure) |
| A6 | Start-up waits up to 2 s (`HOLD_TIMEOUT_MS`) for the newest page's pictures; every timing (DW-628, DW-633, bug 12) is desktop Chromium. UNVERIFIED in WebKit. | `notesSlice.ts:1262-1266`; `heldImages.ts:53` | fix now (measure, with A5) |
| A7 | Pre-existing: the photo upload sheet is still lazy; going offline before its code arrives replaces the app with the error screen. The PR's own CI hit it twice (`5398a5d2`, `304fd42f` made the tests wait). Whether a real device meets it is UNVERIFIED. | `5398a5d2`, `304fd42f` messages | defer |
| A8 | Photos no longer re-reads names on open, so a rename shows when the store's refresher runs. Intended by 15.5's plan. | 15.5 plan Approach | accept |

### Aggregate views

| # | View | Finding | Source | Disposition |
|---|---|---|---|---|
| G1 | Architecture delta | No layering problem or import cycle. Start-up (`initializeApp`) went from 3 to 8 awaited "show saved" steps in the epic, 10 since; only the picture hold has a time limit, the rest are unbounded device reads. Its waits list lives only in a hand-kept header comment, which matches the code today. | `settingsSlice.ts:19-25`, `:161-172`; `heldImages.ts:54` | accept |
| G2 | Architecture delta | Every non-Home view is still wrapped in `<Suspense fallback={<LoadingSpinner />}>`; harmless now, and AGENTS.md (DW-631, `8b567a17`) forbids a lazy dock view. | `App.tsx:1130` | accept |
| G3 | Duplication | Photos' "lay the saved list" written twice since the revert removed the shared `applySavedPhotos`. | `photosSlice.ts:357-373`, `:430-440`; `20864cfb` | defer |
| G4 | Duplication | `eventsSlice` types `parseSavedEvents(await readLocalCopy(...))` inline twice beside `readSavedEvents`, which does exactly that. | `eventsSlice.ts:158`, `:484`, `:553` | defer |
| G5 | Duplication | "Shown from the saved copy" is marked three ways (store flag, slice closure, per-session fresh marker). No bug. | `eventsSavedEmpty`; `dailyHistorySlice.ts:128`; `photosSlice.ts:156` | accept |
| G6 | Duplication | Five specs each define their own first-frame screenshot helper; `openingSettled` has two meanings; `homeShown` (used by 17 specs) lives in a Love Notes helper file. Two first-frame blocks still carry their own copy of the rule (DW-702 item 3, open). | `love-notes-first-frame.ts:134,141,150`; `photos-saved-names.spec.ts:141,147`; `first-frames.ts:668-676`, `:722-730` | defer |
| G7 | Pattern divergence | Two Supabase read globs (`PHOTOS_REST`, `STORAGE`) live in `tests/support/helpers/photos.ts` instead of `reads.ts`, against the reads rule. | `photos.ts:33-34` | defer |
| G8 | Dead code | The revert left Photos tile recording in the frame recorder (`FrameTile.image/opacity`, `photoGrid`, `photoSkeleton`) that no test reads; its header comment still describes it. | `first-frames.ts:42`, `:86-94`, `:114-116`, `:322-329` | defer |
| G9 | Size growth | Largest grower over time is `notesSlice.ts` (2,390 → 2,459 at merge → 3,267 now), mostly from later epics. Only one test file passes 1,000 lines (`signOutClearsAccountState.test.ts`, 1,180; excused until DW-603). | `wc -l` at HEAD | accept |
| G10 | Rule compliance | Followed: session re-check after every await in each new step; `eventsSavedEmpty` in `signedOutState()` (`authSlice.ts:254`); held pictures released at sign-out (`authSlice.ts:395`); no new storage kind; no fixed sleeps; first-frame test for every changed screen. | as cited | accept |

### Process lessons (from the loop's logs and transcripts)

| # | Lesson | Source | Disposition |
|---|---|---|---|
| P1 | **Performance was measured in desktop Chromium only.** 15.4's plan measured "CPU slowed 4x through CDP"; WebKit's Playwright project is commented out; the iPhone app was never timed. The owner reverted 15.4 three days later for WebKit decode cost. The same gap stands for Love Notes (A5, A6). | 15.4 plan Design Notes; `playwright.config.ts:196`; `20864cfb` | fix now (process) |
| P2 | **Warnings reached no one.** In the unattended run, the side agent's "Heads up" notices named exactly the risks that later cost rework: start-up waiting on saved pictures (15.2, became DW-628), 20 photos held "hasn't been measured" (15.4, became the revert), the narrower Back fix (15.1). | `logs/15.2-dev-1.log:10687`, `logs/15.4-dev-1.log:116207`, `logs/15.1-dev-1.log:13524` | fix now (process) |
| P3 | **The two stories later reworked had no independent review.** With `trigger = "recommended"` and `thorough_review = "high-risk"`, only builds that asked got a review session (15.3, 15.6, 15.8). 15.2 and 15.4 reported only low findings, so no second reviewer saw them. | `.bmad-loop/policy.toml:65`, `:99`; journal | proposed only (loop settings change needs the owner's yes) |
| P4 | **Fixes on the publication branch did not reach the loop branch**, so later builders chased flakes already fixed: 15.6 filed DW-637's 409 as "cause unverified" 16 minutes after `ddb9786f` had found it; 15.4 and 15.6 re-ran a test `c4b27806` had fixed. Since then `b51af13d` forbids batch re-runs. | 15.6 plan DW-637; `deferred-work-archive.md:6106`; `b51af13d` | fix now (process) |
| P5 | **Stories that each lengthened start-up were tested only in isolation.** Five stories added a start-up read; the clash (offline tests going offline before the upload sheet loaded) first showed in CI on the merged PR. | `5398a5d2` ("this PR's longer start-up widened the window"), `304fd42f` | fix now (process) |
| P6 | Red-then-green proof leaned on the builder's word in 15.6 (the review then found two unit tests passing without the fix); `c4b27806` skipped it because port 5173 was taken by the loop's own run; `ca061fa9` is an app-code fix made during publication that no review saw. | `logs/15.6-dev-1.log:313647`; 15.6 plan :118, :129; `c4b27806` message | accept (port clash fixed by `7195180f`) |
| P7 | The run had no retries or escalations: all 8 builds proceeded on attempt 1, each review finished in one cycle. | journal n=14…137; ATTENTION line 3 | accept |

## Behavior verification

- **Ran** the epic's surviving first-frame and Back specs at HEAD on the local stack (Supabase CLI 3.5.0, the pinned version): `love-notes-back-to-reply`, `love-notes-saved-pictures`, `love-notes-place-keeping`, `views-first-frame`, `photos-saved-names`, `partner-past-questions-first-frame`, `events-empty-first-frame`, `profile-email-first-frame`, `photos-offline` — **68 passed** (1.7 min), row audit clean.
- **Opened** every first-frame screenshot of 15.2 (10) and 15.6 (8) from that run, the two stories whose builds skipped this check. Each Love Notes picture is drawn at full size with no spinner box, online, offline and after Back; each Past questions card and page shows the saved days with no loading card, including with the server read aborted (the error box sits under the saved rows).
- **Not exercised:** the iOS shell (simulator or phone) and WebKit. A5 and A6 stay UNVERIFIED there.

## Previous-retro follow-through

From [epic-love-notes-thread-on-virtuoso-retrospective.md](../epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md):

| Item | Owner | Landed? | Evidence |
|---|---|---|---|
| 1. Get PR #558 green, then merge it | dev | yes | `97599ccd` |
| 2. Back lands a page too high while older notes load; failing test first; likely fix restores by note | PO, then loop | yes for the bug, not by note | story 15.1 `c00b0b59` drops the late page; the width-change case (DW-618) fixed since by story 18.6 `764be96e` |
| 3. File R2–R5, R8, G1–G3 in the ledger | PO | yes | DW-614..DW-624, `cd1d7360`; all done |
| 4. Screenshots of the thread top on the Duo; check the 120 px header overlap | dev | yes in substance, not at the named commits | `528c6dae` (DW-624): three sizes, no overlap |
| 5. Build rule: run new specs with `--repeat-each=5`; carry forward (a) run at baseline, (b) include `test.yml` legs | owner | no; a contrary rule landed | `b51af13d` forbids batch re-runs (`bmad-build-auto.toml:15`); (a) and (b) absent |
| 6. Port 5173: Playwright reuses another checkout's dev server | owner, then dev | yes | `7195180f` (run numbers and ports), `4f0dad8c` (documented, in the generated block rather than Maintained by hand) |
| 7. Notes already shown must not fade in again on Back | PO, then loop | yes | backlog bug 9, `e0bf4bd3`; its plan still reads `status: built` |
| P2 (carried). Move the push-presentation line to Maintained by hand; add a `push-*.spec` run | owner, then dev | no | still in the generated block (AGENTS.md ~line 41) |
| P3 (carried). Build rules: failing test at baseline; include `test.yml` legs | owner | no | absent from `_bmad/custom/bmad-build-auto.toml` |
| P6 (carried). Service worker installs through the `/index.html` 307; run `web-update-no-reload` in WebKit | dev | no evidence found | no commit; WebKit project still commented out |

## Action items

Proposed; nothing here was applied. Remediation goes through the normal dev loop; spec reconciliation through Sofia (`bmad-agent-po`).

| # | Action | Owner | Kind | From |
|---|---|---|---|---|
| 1 | Record in the epic folder that R4 was withdrawn by the owner on 2026-12-04 (`20864cfb`), so the epic file and 15.4's plan no longer read as live. | PO | spec reconciliation | S1, S2 |
| 2 | Fix Home's saved-empty line flipping to the error box: let a saved-empty copy beat a failed read (as saved cards do) or clear the flag on failure; unit test that fails on today's code. | dev (loop) | remediation | A1 |
| 3 | Measure a Love Notes dock tap and a reload in the iOS shell (simulator) with a newest page of large saved pictures; if WebKit waits on decoding, decode at hold time and drop `decoding: 'sync'`, or lower the 2 s start-up cap. | dev | remediation (measure first) | A5, A6, P1 |
| 4 | File in the deferred-work ledger: A2 (extend DW-751 to dropped pages), A3, A4, A7, S4, S8, G3, G4, G6 (beyond DW-702), G7, G8. | dev / PO | ledger | as listed |
| 5 | Process: any change that holds or decodes images, or adds start-up work, is timed in WebKit or the iOS shell, not only in Chromium. Put it where the builder reads it (`_bmad/custom/bmad-build-auto.toml`). | owner | process | P1 |
| 6 | Process: route unattended "Heads up" side-agent notices into the plan's deferred list or the run's ATTENTION file, so they reach a person. | owner | process | P2 |
| 7 | Process: before publishing a loop run whose stories change start-up, run the offline and first-frame specs of every story together on the integration branch, and merge publication-branch fixes back into the loop branch as they land. | owner, then dev | process | P4, P5 |
| 8 | Owner decision (not changed here): whether a medium-risk story that changes how images load or how start-up waits should always get an independent review session. Cost: one more review session per such story. | owner | proposed loop setting | P3 |
| 9 | Carry forward from the previous retro, still open: P2 (push-presentation line), P3 (baseline-run and `test.yml`-legs build rules), P6 (service worker install through the 307; WebKit run). | owner, dev | carried | follow-through |

## Decision records

| Proposed record | Plan / commit | Passes the test because | Status |
|---|---|---|---|
| `adr-love-notes-holds-saved-pictures-in-memory.md`, beside `src/services/heldImages.ts`: Love Notes keeps each saved picture as a loaded image in memory for the session (one blob URL per account and path, drawn with `decoding: 'sync'`) so a picture row has its final size on its first frame. | [15.2 plan](tickets/bug-a-love-note-s-picture-shows-a-spinner-box-and-changes-the-row-s-plan.md) Approach and Design Notes; `c73302ef`; bounded by `e528ca88`; governs R2 | Surprising without context (memory held until sign-out, DW-751), a real trade-off (first-frame size versus memory and decode cost), and the same method was reverted for Photos (`20864cfb`); no ADR records it. | proposed (headless: not written) |

Considered and not proposed: static imports for the dock views (already a rule in AGENTS.md), dropping a late older page on Back (easy to reverse), replace-not-merge for Past questions (reversed by `acf3d8fe`), the saved-empty flag for Home (small, local).

## Acceptance verdict

**accepted-with-open-items** (criteria declared in the epic file).

- R1, R3, R6, R7: met at HEAD, each with a first-frame or Back spec that passed today.
- R2, R5, R8: met, with the weaker proofs in S8 deferred.
- R4: **withdrawn by the owner's decision** (`20864cfb`, AGENTS.md first-frame rule exempts the Photos grid's pictures). A human decision overrides the machine reading, so R4 does not count against acceptance; action 1 records it in the tree.
- Done when: bullet 1 met (story 14.2's Back tests still in `love-notes-back-to-reply.spec.ts` and passing); bullet 2 met for R2, R3, R5–R8 once this retrospective opened the 18 missing screenshots (desktop size, S4); bullet 3 met where it applies.
- No unfinished tickets. No blocking finding: A1 is a minor first-frame swap on a failed read; A5/A6 are unmeasured risks. Open items are tracked in Action items 2–4.

## Open questions

- Does Love Notes' `decoding: 'sync'` (A5) or the 2 s start-up picture wait (A6) slow the iPhone app the way 15.4 slowed Photos? Only a WebKit or shell measurement answers it.
- Does a real device that goes offline right after start-up hit the error screen that A7's tests hit? It depends on whether the service worker caches the upload sheet's chunk; not checked.
- Should R4's goal (no grey tile or fade for saved photos) come back in a cheaper form, such as reduced tile copies? `9b5750a5` tried that and `3f3338bc` reverted it; an owner product choice.

## Assumptions

- Headless run: the epic reference `epic-saved-data-on-the-first-frame` resolved to `_bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/` by slug match in `tickets.py status`.
- `pending_tickets` was empty; no ticket was retro-ed over.
- Previous retrospective: the epic before this one in the `epics` order is `epic-remove-moods-and-interactions`, which is unstarted and has no retrospective. The retrospective used is `epic-love-notes-thread-on-virtuoso`'s, the last one committed (2026-11-30 17:11) before this epic's run started (2026-12-01 00:56).
- The machine verdict is **accepted-with-open-items**, rendered with no human present. It treats the owner's 2026-12-04 revert of 15.4 (`20864cfb`) and the AGENTS.md exemption as the human decision withdrawing R4.
- Every action item and the one decision record are proposals; none was applied, no ledger entry was filed, and no ticket, plan or status was changed.
- Findings from the review and analysis agents were re-checked at the cited lines before use (A1, A2, G3, G4, G7, G8, P3 settings, `b51af13d`); the rest are cited as the agents reported them.
