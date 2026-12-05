---
epic: epic-edit-a-sent-love-note
date: 2026-12-05
verdict: rejected
criteria: declared
headless: true
---

# Retrospective: Edit a Sent Love Note (epic 18)

Machine verdict: **rejected** (not accepted; no human decision yet). Every ticket is finished and the epic's own tests pass, but one requirement is only partly met (E18-REQ-19), one invariant can be bypassed by a direct server call (INV-3), and the hosted-database read in Done when waits on a deploy. Action items 1 to 7 are what would move it to accepted-with-open-items.

## Epic summary

Epic: [epic-edit-a-sent-love-note.md](epic-edit-a-sent-love-note.md), risk high, built by bmad-loop run `20261204-212156-2f11` onto `loop/integration`. Not yet on `main` (`origin/main` is at `ce0a8425`; none of the four story merges are on it).

| Ref | Ticket | Status | Plan range (baseline → end) |
|---|---|---|---|
| 18.1 | You edit the words of a note you sent, inside its bubble | done | `adb73d11..f05015d8` |
| 18.2 | Your partner sees the edit in their thread | done | `f05015d8..e38b3a8e` (cut before `7b08714c`, a merge of `origin/main` that is not epic work) |
| 18.3 | The edit field opens like Apple Messages; press and hold in the iPhone app | done | `7b08714c..03b3f1ca` |
| 18.4 | Spike: rewrite a delivered notification | dropped (owner, 2026-12-03) | none, nothing built |
| 18.5 | The partner's notification shows the edited words | dropped (owner, 2026-12-03) | none, nothing built |
| 18.6 | Back returns to the tapped reply after the screen's width changed | done | `03b3f1ca..92b3b418` (`HEAD`, inferred end) |

- No tickets are still at `built`, and `pending_tickets` is empty.
- Every baseline is on `HEAD`'s history. Each range holds one implementation commit and its loop merge (`5c23f5b5`, `221a5d33`, `4eb1febc`, `9ea38296`). `git_evidence.py` measured every merge (`merges_measured` = `merge_count` = 1 per range); there are no binary revisions.
- Change volume (non-merge): 18.1 31 files +3,958/−85; 18.2 19 files +2,601/−163; 18.3 21 files +2,080/−101; 18.6 23 files +1,135/−230.
- `tickets.py trace`: clean. 31 requirement ids declared, none uncovered or dangling. INV-1 to INV-4 declared and claimed. No OKRs declared (none to map). Every built ticket's plan is linked.
- Evidence read: the epic file; its `.memlog.md`; every story file and plan (frontmatter, `deferred`, Review Triage Log, Plan Change Log, Auto Run Result); the four diff ranges; the ledger's changes in those ranges (DW-723 to DW-728, DW-753); the run's `ATTENTION` file and `state.json`; the four build-session logs (searched, not read in full). No run folders (`<type>-*/`) and no companions exist.
- Missing: no seam review ran during the build; this retrospective's review supplies it (Findings, R). Decision records were proposed only (headless).

## Findings

Each finding has a source and two dispositions: what to do now, and what would prevent the next one. Sub-agent findings were re-read in the code at `92b3b418` before routing. Findings marked "read from the code" were not reproduced in a run.

### Spec-to-implementation reconciliation (S)

| # | Finding | Source | Now | Prevention |
|---|---|---|---|---|
| S1 | **E18-REQ-19 is only partly met.** When an edited note half above the partner's view grows, the note they were reading moves down by the whole growth (147 px measured). The fix needs place-keeping code of our own, which the epic's Boundaries forbid (epic 14 R4: Virtuoso settings only). The test case is marked `test.fail`. | `tests/e2e/notes/love-notes-partner-edit-place.spec.ts:114-115`; [18.2 plan](tickets/story-your-partner-sees-the-edit-in-their-thread-plan.md) Plan Change Log; ledger DW-727 | Owner decision (action 7) | Before approving a requirement, the PO checks that the library allowed by the Boundaries can meet it (action 14). |
| S2 | **INV-3 can be bypassed by a direct insert.** The 15 minutes count from `created_at`, but the client sets `created_at` and `edited_at` on insert. The insert policy checks only `from_user_id`, and the only BEFORE INSERT trigger guards `written_at`. A sender who inserts a note through the API with a future `created_at` can edit it long after 15 minutes. Exposure: the note's own sender only (INV-1 holds). Read from the code. | `supabase/migrations/20261205000000_love_notes_edit.sql:13-15, 102`; insert policy `20251206024345_remote_schema.sql:282-284`; `20260924010000_love_notes_written_at.sql:13-15, 71-74` | Fix now (action 1) | When an invariant counts from a column, the plan names who can write that column (action 15). |
| S3 | **The server lets a direct call add words to a picture sent with none.** `record_love_note_edit` checks the new words but never the stored ones. The Boundaries rule this out; only the app stops it. Read from the code. | migration `:86-104` | Fix now (action 2) | Same as S2. |
| S4 | Done when: "After the deploy, a read-only read of the hosted database" has not run; the epic is not deployed. | epic Done when; [18.1 plan](tickets/story-you-edit-the-words-of-a-note-you-sent-inside-its-bubble-plan.md) Residual risks | After merge (action 11) | None: this line is deploy-gated by design. |
| S5 | Done when: "One review of the whole epic, aimed at the seams" did not run during the build. | no review record in any plan | Met by this retrospective's review (section R) | None. |
| S6 | Accepted deviation: the Boundaries say the list keeps its place only through Virtuoso, with no height or scroll code of its own. Story 18.3 added a `ResizeObserver` that measures nothing and only calls Virtuoso's `scrollIntoView`; story 18.6 reads the wrapper's `clientWidth` to choose between Virtuoso's snapshot and `initialTopMostItemIndex`. Neither writes a scroll position or keeps a row height. | `src/components/love-notes/MessageList.tsx:603-622, 458-487` | Accept as-is (record so later retros stop flagging it) | Spec reconciliation (action 13). |
| S7 | The app decides whether to offer Edit from the device's clock against the server's `created_at`; the epic says the 15 minutes are "read from the server, never from the device's clock". The server still decides every save (REQ-13 tested). A skewed phone clock offers Edit too long or hides it too early. | `src/components/love-notes/editWindow.ts:1-23`; `LoveNotes.tsx:135-142` | Defer (action 8, ledger) | Spec reconciliation (action 13). |
| S8 | Three "must not change" items have no test from this epic: the composer while a field is open, Retry, and the question box on an edited reply. The code for each is unchanged. | `MessageInput.tsx` untouched; `LoveNoteMessage.tsx:605-612, 681-690` | Accept (unchanged code); see R4 for the question box | None. |
| S9 | E18-REQ-25: only focus and caret are tested; the keyboard rising is not (Playwright cannot raise an iOS keyboard). E18-REQ-26 uses a stand-in keyboard. | `tests/e2e/notes/love-notes-edit-motion.spec.ts:317`; `love-notes-edit-keyboard.spec.ts:64` | Accept | None. |

### Diff-scope review, weighted on the seams between stories (R)

`bmad-review` ran on `adb73d11..e38b3a8e` plus `7b08714c..92b3b418` with the adversarial, edge-case and verification-gap lenses: 23 findings. Merged and deduped below; findings that hold up only as rare or cosmetic go to the ledger.

| # | Finding | Source | Now |
|---|---|---|---|
| R1 | **No test edits a note sent from this device.** Every edit test seeds a server row and loads it; the send → confirm → edit path, the main use, never runs. A change that left `tempId` on a confirmed note would block editing just-sent notes with every test green. | `notesSlice.ts:3036-3040`; `LoveNoteMessage.tsx:256-263`; all edit specs seed with `seedOwnNoteAt` | Fix now (action 3) |
| R2 | **A late save closes another note's field.** `closeEdit` closes whichever field is open (`editingNoteIdRef.current`), not the field that saved. Save on note A, A removed, Edit opened on B, A's save answers: B closes and its words are lost. Seam: 18.1's removal fix and 18.3's close path. | `LoveNotes.tsx:152-157`; `NoteEditField.tsx:137-149` | Fix now (action 4) |
| R3 | **DW-724's premise is false.** It calls a lost draft rare because story 18.3 keeps the edited note on screen; 18.3 re-reveals the note only on open and on a height change, and the list still follows new notes, so a partner note arriving can push the edited row out of range and its draft is lost. | `MessageList.tsx:603-622`; ledger DW-724 | Defer; amend DW-724 (action 9) |
| R4 | **The question box on a reply stays tappable while that note's field is open.** The tap leaves the thread, drops the draft, and keeps a place measured with the wider field, which 18.6's Back then restores. Seam: 18.1/18.3 against 18.6. | `LoveNoteMessage.tsx:603-612`; `MessageList.tsx:458-471` | Fix now (action 5) |
| R5 | A save that times out after the server stored it is shown as failed; nothing re-reads the note, so both screens keep the old words until the next read. Retrying inside 15 minutes succeeds. | `notesSlice.ts:3045-3071` | Defer (action 9) |
| R6 | A partner edit of a saved older note waiting to join the thread is dropped, so the copy keeps the old words. DW-728 names only the older-page read. | `notesSlice.ts:3105-3118` | Defer; amend DW-728 (action 9) |
| R7 | The receiver accepts any `edited_at` in a live edit, never checking it against `created_at` plus 15 minutes; a forged message can alter an old note on the partner's screen until the next read. | `notesSlice.ts:3098-3145`; `broadcastSchemas.ts:201-212` | Defer (action 9) |
| R8 | The receiver counts the 1,000-character limit in UTF-16 units, the server in characters; an emoji-heavy edit from a non-app caller passes the server and is dropped live. | `broadcastSchemas.ts:206` vs migration `:97` | Defer (action 9) |
| R9 | `edited_at` is `now()` (transaction start), so two near-simultaneous edits can commit out of order. | migration `:102-110` | Defer (action 9) |
| R10 | An open field ignores a newer edit from the sender's other device and overwrites it on save. | `NoteEditField.tsx:74, 133-135` | Defer (action 9) |
| R11 | A note taller than the view (picture or reply) is aligned by its top, so its field can stay under the keyboard. UNVERIFIED in a browser. | `MessageList.tsx:603-608` | Defer (action 9) |
| R12 | Old own notes keep the hold handlers past 15 minutes; on Android Chrome or a desktop touch screen a long press blocks the system menu and offers nothing. Not the owner's iPhone. | `LoveNoteMessage.tsx:256-266` | Defer (action 9) |
| R13 | The Edit menu does not move or close on a resize and can sit under the dock after a Duo fold. Already DW-725; the dock part is new. | `NoteEditMenu.tsx:51-65` | Defer; amend DW-725 (action 9) |
| R14 | Two specs set the page clock to `Date.now() − 19/20 min` by hand, not through `clockAnchor()` or a named helper. It is behind real time, so the token-refresh risk does not apply. | `love-notes-edit-refusals.spec.ts:67-73`; `love-notes-edit-motion.spec.ts:277-283` | Defer (action 9) |
| — | Rejected: "the field opens after the window if Edit is tapped late" (`chooseEdit` does not re-check). The 18.1 review rejected the same case with a reason that holds: the save gets the server's too-late refusal, which is tested (REQ-13). | [18.1 plan](tickets/story-you-edit-the-words-of-a-note-you-sent-inside-its-bubble-plan.md) Review Triage Log | Accept |

### Aggregate views (A)

| # | Finding | Source | Now |
|---|---|---|---|
| A1 | **Size growth:** `src/stores/slices/notesSlice.ts` went from 2,778 to 3,267 lines (+312 from the epic, +177 from the `origin/main` merge). `LoveNoteMessage.tsx` 561 → 705, `MessageList.tsx` 630 → 777. The edit paths (sender and partner) are separate blocks that each patch the note and save the copy. | `wc -l` at `adb73d11` and `HEAD`; `notesSlice.ts:3081-3085, 3134-3142` | Defer: ledger entry to move the edit paths into their own module (action 9) |
| A2 | **Duplicated test helpers across stories:** `openThread` is identical in two specs, `threadOrder` in two, and `EDIT_PATH` types the RPC path that `LOVE_NOTE_EDIT` in `reads.ts` already holds. Shared versions existed (`openNotesThread`, `openNotes`, `openAt`). Stories 18.2, 18.3 and 18.6 each moved some helpers into shared files, but not these. | `love-notes-edit.spec.ts:77, 89-95`; `love-notes-edit-refusals.spec.ts:49-52`; `love-notes-partner-edit.spec.ts:83`; `reads.ts:184` | Fix now, test-only (action 6) |
| A3 | Rules held in more than one place: the 15-minute rule (SQL and `editWindow.ts`) and the words rule (SQL, broadcast schema, field). Story 18.3 merged 18.1's inline copy into `editWindow.ts`. Client and server copies are expected; R8 is where two copies disagree. | `editWindow.ts:18-23`; migration `:95-104`; `broadcastSchemas.ts:201-212` | Accept |
| A4 | Pattern check, clean: the live edit goes through `sendEphemeralBroadcast` on the existing channel (`supabase.channel(` count unchanged at 3); `editNote` and `applyPartnerEdit` re-check `{userId, authSessionVersion}` after awaits; the offline refusal uses `offlineMessage` through the slice's existing `knownOffline()` (11 uses before the epic); no new cache, no new store state; no policy changed, so no `policies_are` edit; test files under 1,000 lines except the excluded `signOutClearsAccountState.test.ts` (1,176 → 1,180). | `notesSlice.ts:1367-1374, 3033, 3056, 3100, 390, 462`; `useRealtimeMessages.ts:700` | Accept |
| A5 | Architecture delta: no new module dependency outside `src/components/love-notes/` and `notesSlice.ts`; five new files (`NoteEditField`, `NoteEditMenu`, `usePressAndHold`, `bubbleMotion`, `editWindow`). Derived from the changed files' imports, not a dependency tool (narrowed). | the four diff stats | Accept |

### Process (P)

| # | Finding | Source | Now |
|---|---|---|---|
| P1 | Story 18.1 passed the story token cap (10.15 M weighted against 8 M) and the session cap, although the PO split the epic into three stories for exactly this reason. Plans 18.1, 18.2 and 18.6 carry `warnings: [oversized]`. 18.1 held the server rules, the menu, the field, the copy and four test layers. | run `ATTENTION` (2026-12-04 22:23 and 22:37); plan frontmatter; epic Notes (PO, three stories) | Lesson (action 16) |
| P2 | The plan-header check's "No module named 'yaml'" error recurred in 18.6: previous retro action 13 has not landed. | `logs/18.6-dev-1.log` (1 match) | Carried forward (action 17) |
| P3 | Story 18.3 left the simulator's installed shell as the build with the fix reverted. | [18.3 plan](tickets/story-the-edit-field-opens-like-apple-messages-and-press-and-hold-plan.md) Residual risks | After merge (action 12) |
| P4 | Each story proved its new tests red with the fix reverted and opened its screenshots; every review medium was patched in the same pass. The two deferred items with a visible user effect (S1, R3) were both found and filed by the builders themselves. | Implementation Notes and Review Triage Logs of all four plans | None (works) |

## Behavior verification

Run on `loop/integration` at `92b3b418`, 2026-12-05, on the shared local stack (migration `20261205000000` already applied; no reset or migration run):

| Check | Result |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm run lint` | exit 0 |
| `npm run test:unit` | 366 files, 6,935 tests passed |
| `supabase test db` | 49 files, 1,470 tests: FAIL only in `55_notification_kinds.sql` and `56_late_answer_notification.sql` (known, DW-672, counts other runs' rows); `60` and `62_love_notes_edit.sql` pass |
| 12 epic specs in `tests/e2e/notes/` | 56 passed (includes the REQ-19 "mounted" case as an expected failure) |
| `tests/api/love-note-edit-authorization.spec.ts`, `love-note-edit-no-alert.spec.ts` | first run: 5 passed, INV-4 failed because the edge runtime was stopped; re-run with `supabase functions serve` started, then stopped: **6 passed** |

Screenshots at 390×844 from `love-notes-edit-layout.spec.ts` and `love-notes-partner-edit.spec.ts` were opened: the menu (one Edit item above the note, inside the screen, clear of the dock), the open field (bubble widened to the row, round X left and check right, 16 px text, clear of the dock in dark mode), the sender's "· Edited" caption, and the partner's caption. They match the layout in the epic's Notes. The simulator proof for E18-REQ-28 (`sim hold`: "system menu: none", and the system menu with the fix reverted) is recorded in the [18.3 plan](tickets/story-the-edit-field-opens-like-apple-messages-and-press-and-hold-plan.md) and was not re-run. No real-device check was needed.

## Previous-retro follow-through

From the [epic 17 retrospective](../epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12-retrospective.md), checked on `origin/main` and `loop/integration`:

| # | Action (owner) | Landed? | Evidence |
|---|---|---|---|
| 1 | Re-run PR #579's checks if the branch moves (session publishing) | yes | Checks green on `4d79877b`; merged as `2da62a63` |
| 2 | Fix DW-672 in `55`/`56` (same) | partly | Filed as backlog bug 10 (`7a64163a`); SQL unchanged, DW-672 open; still fails here |
| 3 | Correct the `photoService.ts` comment (same) | partly | Filed as backlog story 11 (`7a64163a`); comment unchanged at `photoService.ts:454-456` |
| 4 | Owner decision on DW-670 | yes | Left deferred; recorded in DW-670 (`7a64163a`) |
| 5 | Owner decision on the raw "Failed to fetch" banner | yes | `9b600d08`, `39750650`, `35af9544` |
| 6 | Owner decision on "Together for" across daylight saving | yes | Calendar date, `3b60c5d7` |
| 7 | Restore DW-670/DW-684 reasons (PO) | yes | `7a64163a` |
| 8 | File R1…D2; amend DW-665, DW-668 (PO) | yes | DW-689 to DW-699 (`7a64163a`) |
| 9 | Correct 17.23's plan line 143 (PO) | yes | `7a64163a` |
| 10 | Carry forward earlier actions 5, 7, 8, 9, 10 | partly | 5 yes (`7eed41fa`, `6ed57d22`); 10 partly (`AGENTS.md:127` still says "Loading..."); 7, 8, 9 no evidence found |
| 11 | `bmad-build-auto.toml`: proof rows quote their result line | no evidence found | No such rule in `_bmad/custom/bmad-build-auto.toml` |
| 12 | Plan says so when the main session applies review fixes | no evidence found | No such rule in `_bmad/custom/*.toml` |
| 13 | Make PyYAML available to the plan-header check | no evidence found | `frontmatter.py:4` unchanged; error recurred in 18.6 (P2) |
| 14 | Re-run the whole-app trace after the merge | no evidence found | Last trace `48712296` (2026-12-03), before the merge |

## Action items

All are proposed; this run applied none.

**Before the epic's pull request merges** (owner: the session publishing `loop/integration`, through the dev loop):

| # | Action | From |
|---|---|---|
| 1 | Migration: a BEFORE INSERT trigger on `love_notes` sets `created_at := now()` and `edited_at := null`; pgTAP case in `62_love_notes_edit.sql` showing a client-supplied future `created_at` is replaced and the edit refused after 15 minutes. Check first that no app insert sends `created_at`. | S2 |
| 2 | `record_love_note_edit` refuses a note whose stored words are empty; pgTAP case. | S3 |
| 3 | Test: send a note from the composer, wait for the confirmed id, hold, Edit, save; assert the RPC answer, the store and "· Edited". Watch it fail with `canOfferEdit` checking a field a confirmed note keeps. | R1 |
| 4 | `closeEdit` takes the closing field's note id and ignores a close for a note that is no longer the open one; unit test. | R2 |
| 5 | Hide or disable the reply's question box while its note's field is open; e2e test that the tap does nothing and Back is unaffected. | R4 |
| 6 | Move `openThread` and `threadOrder` into `tests/support/helpers/` (or use the existing `openNotesThread`); replace `EDIT_PATH` with a pathname derived from the shared constant. | A2 |

**Owner decision:**

| # | Decision | From |
|---|---|---|
| 7 | When the partner is reading and an edited note half off the top of their screen gets longer, their screen moves down by the extra height. Allow a small piece of our own place-keeping code to fix it, or accept the jump as rare? Recommendation: accept it. It needs a note edited inside its 15 minutes, half off the top, while the partner has scrolled up and stopped; the test case already turns red the day a fix lands. | S1, DW-727 |

**Ledger** (owner: PO):

| # | Action | From |
|---|---|---|
| 8 | File S7 (device clock offers Edit; option: a server clock offset). | S7 |
| 9 | File R5, R7, R8, R9, R10, R11, R12, R14 and A1 as new entries. Amend DW-724 with R3 (premise false), DW-728 with R6 (saved older notes), DW-725 with R13 (menu can sit under the dock). | R, A1 |
| 10 | Close nothing: DW-723 and DW-726 were closed by stories 18.2 and 18.3 with their resolutions; DW-618 by 18.6. | ledger diff |

**After the merge** (owner: dev):

| # | Action | From |
|---|---|---|
| 11 | After the deploy, read the hosted catalog read-only: `love_notes.edited_at`, `edit_love_note` and `record_love_note_edit` with the grants the migration gave, no UPDATE policy on `love_notes`, and action 1's trigger. | S4, Done when |
| 12 | `sim build` on the iPhone 18 Pro Max simulator before its next use. | P3 |

**Spec reconciliation** (owner: PO with the owner, through `bmad-agent-po`):

| # | Action | From |
|---|---|---|
| 13 | Epic Boundaries: say that a list may read its own width and call Virtuoso's methods from an observer, as long as it writes no scroll position and keeps no row height (S6). Requirements preamble: say the server decides every save, and the device's clock only decides whether Edit is offered, unless action 8 changes that (S7). | S6, S7 |

**Rules and process** (owner decides, then dev):

| # | Action | From |
|---|---|---|
| 14 | `_bmad/custom/bmad-agent-po.toml`: before approving a requirement that the epic's Boundaries limit to a library's own settings, check that the library can meet it, or name the case it cannot. | S1 |
| 15 | `_bmad/custom/bmad-build-auto.toml`: when a server rule counts from a column, the plan names every path that can write that column and tests one forged value. | S2 |
| 16 | Story sizing: a tracer story that holds both a new server write path and its first UI is split in two before the build. | P1 |
| 17 | Carry forward epic 17's actions 11, 12, 13 and 14, and earlier actions 7, 8, 9 and 10's "Loading..." line. | Follow-through |

## Decision records

Proposed only (headless); none written.

| Decision | Plan, commit | Governs |
|---|---|---|
| A sent note changes only through a definer function (`edit_love_note` wrapping `record_love_note_edit`), never an UPDATE policy, because row level security cannot limit which columns change. | [18.1 plan](tickets/story-you-edit-the-words-of-a-note-you-sent-inside-its-bubble-plan.md); `5c23f5b5` | INV-1, INV-2, INV-3 |
| A partner's device learns of an edit from a best-effort ephemeral broadcast (`note_edited`) on the existing love-notes channel, with the next thread read as the correction, rather than `postgres_changes` on `love_notes`. | [18.2 plan](tickets/story-your-partner-sees-the-edit-in-their-thread-plan.md); `221a5d33` | E18-REQ-15, E18-REQ-16, INV-4 |

Not proposed: 18.3's bubble animation through Motion's `animate` on a number, and 18.6's choice between snapshot and `initialTopMostItemIndex` by width: both are easy to reverse.

## Acceptance verdict

**Rejected** (machine verdict; no human decision). Criteria declared.

- Requirements: 30 of 31 met with tests. E18-REQ-19 is met only where the edited note is wholly above the reader's view (S1).
- Invariants: INV-1, INV-2 and INV-4 hold and are tested (INV-4 re-run green with the edge runtime). INV-3 holds for notes the app inserts, but a sender's direct insert can set `created_at` and bypass it (S2, read from the code).
- Done when: typecheck, lint, unit, the named Playwright specs, the two-session test, the database refusals, the no-alert test, the screenshots, the measuring tests and the simulator proof all have evidence. `supabase test db` fails only in the two known DW-672 files. The hosted read waits on a deploy (S4). The seam review is supplied here (S5).
- All six tickets are finished (four done, two dropped by the owner); `pending_tickets` is empty.

To reach accepted-with-open-items: land actions 1 to 6, record the owner's answer to action 7, and run action 11 after the deploy.

## Open questions

- Action 7: accept the partner's screen moving in the straddling case, or allow our own place-keeping code?
- S2 and S3 were read from the code, not reproduced over the wire; action 1's and 2's pgTAP cases settle them.
- R11 (a tall note's field under the keyboard) is UNVERIFIED in a browser.

## Assumptions

- Headless run (`-H epic-edit-a-sent-love-note`). The slug matched epic 18 in `tickets.py status`; the folder came from `find 18.1`.
- `pending_tickets` was empty, so no unfinished ticket forced the verdict. The machine verdict **rejected** comes from S1 and S2, with no human decision.
- Story 18.2's range was cut at `e38b3a8e`, before the `origin/main` merge `7b08714c`; the final range ends at `HEAD` (inferred).
- The edge runtime was started on the shared local stack only to re-run the INV-4 test, and stopped afterwards (it had been stopped before).
- Every action item and both decision records are proposals; the owners named are the ones the previous retrospective used.
- Team discussion (Phase 3) did not run (headless).
