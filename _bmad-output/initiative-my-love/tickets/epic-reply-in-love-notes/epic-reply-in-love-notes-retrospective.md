---
epic: epic-reply-in-love-notes
date: 2026-11-28
verdict: accepted-with-open-items
criteria: declared
headless: true
---

# Retrospective: Reply in Love Notes (epic 9)

## Epic summary

- **Epic:** `epic-reply-in-love-notes` (id 9), folder `_bmad-output/initiative-my-love/tickets/epic-reply-in-love-notes/`, built by loop run `20261128-192526-3bba`.
- **Tickets** (build order from `tickets.py status`):

| Ref | Title | status | state | Review |
|---|---|---|---|---|
| 9.1 | A text reply sent from the reveal shows with its question in both partners' Love Notes | done | done | quick, two passes (6 + 5 findings, 10 patched, 1 rejected) |
| 9.2 | A picture reply shows with its question in both partners' Love Notes | done | done | quick, one pass (5 findings, all patched) |
| 9.3 | Tapping a reply's question opens that day's reveal | done | done | quick, two passes (3 + 4 findings, all patched) |

- **Still at `built`:** none. **Unfinished (`pending_tickets`):** none.
- **Ranges** (each plan's `baseline_revision`; the three baselines are in that order on HEAD's history, checked with `git merge-base --is-ancestor`):

| Ticket | Range | Commits |
|---|---|---|
| 9.1 | `cbdaadf4..8862639a` | `4becb4bb` and its merge `8862639a` |
| 9.2 | `8862639a..07ac2558` | `98682b0a` and its merge `07ac2558` |
| 9.3 | `07ac2558..86847789` (to HEAD, inferred; nothing landed after) | `c7e1d4af` and its merge `86847789` |

  Each range has one non-merge commit and one merge, and `merges_measured` equals `merge_count` (1 of 1) in all three, so the change-volume figures are complete. No path showed churn only in `merge_files`. Whole epic: 53 file changes over 44 distinct paths, +4,309 / −131 (9.1: 34 files, +2,496 / −26; 9.2: 6 files, +649 / −80; 9.3: 13 files, +1,164 / −25; plan and ledger files included).

- **Evidence read:** the epic file and `.memlog.md`; all three story files and plans in full (intent contract, Code Map, Implementation Notes, Review Triage Log, Design Notes, Verification, Auto Run Result); `tickets.toml` through `tickets.py`; `git_evidence.py` for each range; the source diffs of `DailyQuestion.tsx`, `navigationSlice.ts`, `PastQuestionsPage.tsx`, `NoteReplyBox.tsx`, `LoveNoteMessage.tsx`, `MessageList.tsx` and the reply parts of `notesSlice.ts`; ledger entries DW-571 to DW-573; spine sections AD-13 to AD-16; the run's `ATTENTION` file and the tail of `journal.jsonl`; the epic 11 retrospective. Run folders (`<type>-*/`) in the epic folder: none exist. Companion `architecture-daily-question.md`: AD-13 to AD-16 only.
- **Session logs:** `.bmad-loop/runs/20261128-192526-3bba/logs/` holds `9.1-dev-1`, `9.1-review-1`, `9.2-dev-1`, `9.3-dev-1` and `9.3-review-1` (about 8 MB together). They were searched for specific terms only (TS2883, checker overlay, flakes, another session, rerun, out of memory), not read in full, so lessons about how the sessions went are **narrowed** to the plans plus those searches.

## Findings

Dispositions: **fix now** (an action item below), **defer** (proposed for the ledger), **accept** (recorded so later retrospectives stop flagging it).

### Aggregate views

| # | Finding | Source | Disposition | What would prevent the next one |
|---|---|---|---|---|
| G1 | **`notesSlice.ts` keeps growing.** It went from 1,977 to 2,209 lines across the epic (9.1 +217 net, 9.2 +15) and is the largest slice by far: 2.4 times `dailyDaySlice.ts` (937), the next largest. The reply work (the draft, `resolveReplyDays`, the carry-over of boxes by id or send key, the copy fields) is a separate concern living inside the send and fetch code. The epic 7 retrospective split `dailyQuestionSlice.ts` for the same reason (story 8.1). | `wc -l`; `git show cbdaadf4:src/stores/slices/notesSlice.ts \| wc -l`; `notesSlice.ts:600-650`, `:1095-1115` | defer (a refactor story: move the reply-day resolution and carry-over out of the slice) | A three-story epic has no refactor-sweep story, unlike epics 2 and 3 (stories 2.4, 3.10). See P1. |
| G2 | **The reply-draft handling is written twice in `sendNote`, and the copies already differ.** Story 9.2 copied the text path's draft read, attach and clear into the picture path on purpose (its Design Notes give the "golden shape"). The text path reads the draft after `await lookupPartnerId()`, the picture path before any await (R1). Separately, the navigation reset (`settingsPath`, `settingsFromHome`, `partnerPath`, `partnerHistoryTarget`) is now written out in both `setView` and the new `openViewAbove`, so a new navigation field must be added to both. | `notesSlice.ts:1454-1491`, `:1508-1552`; plan 9.2 Design Notes; `navigationSlice.ts:248-256`, `:377-383` | draft: fold into R1's fix (one read at the top of `sendNote`); navigation reset: accept (watch) | none |
| G3 | **Repo rules: checked and clean.** No `@/` alias, `supabase.channel()`, `openDB`, `eslint-disable` or date-only `new Date('YYYY-…')` added in `src/`; no bare `toHaveBeenCalled()` on a console spy; no `realtime.send` and no new permissive policy in the migration (it uses `alter policy`, as AD-14 requires). Both new account-scoped fields are in `signedOutState()` (`noteReplyDraft` at `authSlice.ts:190`, `partnerHistoryTarget` at `:288`). The queue rows gained optional fields with no `DB_VERSION` bump. 9.2 moved `fakeUpload`, `deleteNoteAndObject` and `notesAtPath` into `tests/support/helpers/love-notes.ts` rather than copy them, and 9.3 reused `LOVE_NOTES_READ`, `DAILY_DAY_BY_ID_READ` and `abortReads`. | `git diff cbdaadf4..86847789` greps; plan 9.2 and 9.3 Review Triage Logs | accept | none |
| G4 | **One epic constraint did not hold as written, and did not need to.** The epic's Constraints say `26_love_notes_and_users_policies.sql`, `17_love_note_removals.sql` and `18_function_execute_grants.sql` change in the migration's commit. Only `18` (and `53`) changed. Altering a policy keeps its name, so `26`'s `policies_are` needs no edit, and `17`'s view-against-table column check passes with the recreated view: `supabase test db` passes all 40 files. | `git_evidence` range 9.1 file list; plan 9.1 Code Map ("touch them only if needed"); behavior run below | accept (deviation); optional reconciliation (action 6) | Constraint wording: "must stay green" rather than "change". |
| G5 | **The spine still describes a push join that the owner removed.** AD-14 ends "and `send-push` joins the day only within the note's pair". The epic's 2026-11-28 owner decision made a reply's push the ordinary love-note push, so there is no join, and `send-push` is unchanged in the diff. | `architecture-daily-question.md:190`; epic Notes, Decision 2026-11-28 (push) | fix now (spec reconciliation, action 5) | none |
| G6 | **The rest of the epic matches its spec.** R1's button spans the card (`PRIMARY_BUTTON` is `flex-1` inside a `flex` row, `DailyQuestion.tsx:486-495`; the E2E asserts over 95% of the card's width). The note stores only `couple_day_id`, with `on delete set null` (AD-14). The box is read only through `get_daily_day_by_id` (AD-15, AD-16). The day id was added to the broadcast check. A day the reader can no longer read shows an ordinary note (`P0002` mapped to `not-found`). Story 1's requirement 4 (no bar after signing out and back in) is proved by a unit test, not E2E, for the reason plan 9.1 gives (an E2E sign-out would revoke sessions other workers share). | the files named; `love-notes-reply.spec.ts:282-287`; plan 9.1 Acceptance Criteria | accept | none |

### Diff-scope review (`bmad-review`: adversarial, edge-case-hunter, verification-gap)

A subagent ran `bmad-review` over `cbdaadf4..86847789`, weighted toward the places where one story's code meets another's. It made 31 claims. This run checked each one kept below against the code.

**Kept (checked against the code):**

| # | Finding | Source | Disposition |
|---|---|---|---|
| R1 | **Text and picture replies read the bar at different moments** (9.1/9.2 boundary). The picture path reads the draft before its first await. The text path reads it after `await lookupPartnerId()`, which runs when the partner is not yet loaded. Tapping X, or starting another reply, during that wait changes which question the text note carries. Plan 9.2's Boundaries say the picture path reads it "as the text path does", which is not so. No test covers the text case; the only race test is the picture one. Narrow: the partner is almost always loaded. | `notesSlice.ts:1437-1455` against `:1506-1510`; plan 9.2 Boundaries; `notesSlice.reply.test.ts:367` | defer (low): read the draft once at the top of `sendNote`, shared by both paths (also removes G2's copy), with a text-path race test |
| R2 | **The reply bar survives a change of partner, and the next note then cannot be sent.** `noteReplyDraft` is cleared only by sign-out, a send and X. The pair-change watcher resets history, today's day and the streak, but not the draft (nor `partnerHistoryTarget`). The next note names the old couple's day, the insert policy refuses it (`couple_day_in_pair`), and Retry resends the same day each time. A refused picture reply even puts the bar back. Needs a relink while a reply bar is open, so rare. | `dailyDaySlice.ts:443-449`; `authSlice.ts:190`; `notesSlice.ts:1634`, `:1759-1764`, `:1849` | defer (low): clear the draft and the scroll target in the pair-change branch |
| R3 | **The bar always says "Replying to today's question".** The draft stays until sent, X or sign-out (owner decision), so a bar left open past midnight names the previous day as "today". | `NoteReplyBar.tsx:32`; epic Notes, Decision 2026-11-28 (bar) | defer (low): label the bar with `formatReplyDay(draft.day)` when it is not the device's date |
| R4 | **The thread can jump while the reader scrolls back through older notes (PLAUSIBLE).** `fetchOlderNotes` puts an older page in, then fills its boxes afterwards. Each box grows a row above the reader by 128px, and `MessageList` makes up for a filled-in box only when the reader is at the end. Found by reading; not seen in a browser. | `notesSlice.ts:1289-1297`; `MessageList.tsx:488-492`, `:505-515` | defer (low, UNVERIFIED) |
| R5 | **Leaving through a box loses the composer's text and the thread position.** The composer keeps its text and picture in component state, which is dropped when Love Notes closes, and Love Notes reopens at the newest notes. Back lands on Love Notes as the owner decided, but `NoteReplyBox.tsx`'s header says "Back returns here". | `MessageInput.tsx:46-49`; `NoteReplyBox.tsx:6-8`; epic Notes, Decision 2026-11-28 (Back) | story (owner, 2026-11-28: keep both; action 4) |
| R6 | **Three comments still say only a text note clears the bar** (9.1/9.2 boundary). Story 9.2 made a picture reply clear it too. | `notesSlice.ts:125`, `:129`; `NoteReplyBar.tsx:7-8` | fix now (comments only) |
| R7 | **Missing tests.** (a) No unit test loads an older page holding a reply, so the `resolveReplyDays` call at `notesSlice.ts:1297` could be deleted with every test green (`notesSlice.reply.test.ts` never calls `fetchOlderNotes`). (b) The text-path draft race in R1. (c) No pgTAP test deletes a day a note names, so `on delete set null` (migration `20261128140000`, lines 28-30) could become a cascade unnoticed (`53_love_notes_partner_only.sql` has no delete). (d) No test asserts the 128px a box adds to a row (`MessageList.tsx:243`, `:278`). | the files named | defer (low): (a), (b), (c) as one test story; (d) with DW-572 |

**Already in the ledger** (not filed again): the box's fixed two-line height (DW-572, open). The offline scroll target that jumped later (DW-573, closed by 9.3's follow-up pass).

**Accepted** (recorded so later retrospectives stop flagging them):

- One unreadable saved reply discards the whole saved thread. This is the copy's deliberate rule ("one unreadable entry means the whole copy is suspect", `notesSlice.ts:375-377`), and the next online read refills it. A later change to the box's shape must keep the old shape readable.
- A day with a pick missing stays unresolved and is read again on each load. Plan 9.1's residual risks show a reply can only start from a both-picked reveal.
- When Past questions gives up on the day, it shows the page at its top with no message. The owner's decision (epic Notes, offline case; story 9.3 requirement 4).
- A target left waiting while offline with no saved row. Plan 9.3's residual risks; the reconnect give-up removed the later jump.
- `openViewAbove` and `openPartnerPage` do not stop a dock walk still in flight (`navigationSlice.ts:269-300` against `:354-388`). PLAUSIBLE only for a box tap within the walk's moment after a dock tap; `openPartnerPage` has behaved this way since story 7.8.

**Dropped:**

- "Past questions scrolls to a stale row before the first read settles." The row found is the target day's own row, so the scroll lands on the right day; the later re-render can only move it by rows added above.
- "A queued row's box is drawn with no shape check." Queue rows are written only by this slice, and no build reads a newer build's rows.

### Process

| # | Finding | Source | Disposition |
|---|---|---|---|
| P1 | **The defects that remain are at the boundaries between stories, which no build session saw.** R1, R2 and R6 each need code from two stories in view. The epic had no refactor-sweep story (epics 2 and 3 ended with one, stories 2.4 and 3.10), and every ticket ran the pinned `quick` review on its own diff. | `tickets.py status`; plans' `review: quick`, `review_source: pinned` | lesson (action 7) |
| P2 | **The builds checked the subagent's work instead of trusting its report**, rereading the diff and rerunning verification. Every plan records that each new test was run with its fix removed and failed. | `9.2-dev-1.log` ("I'll read the diff myself and rerun the checks rather than trust the report"); `9.1-dev-1.log`; plans' Verification | accept (keep) |
| P3 | **No worktree TypeScript noise this epic.** None of the five session logs mentions TS2883 or the checker overlay, which slowed 11.1 and 11.2 (epic 11 retrospective, P1). | log searches; `78b964ff`, `ad72f4e7` | accept |
| P4 | **The new review rule for rewritten assertions was followed.** 9.2 and 9.3 each rewrote a 9.1 test that asserted behaviour they reversed, and each plan says so and keeps the old check where it still applies. | plan 9.2 and 9.3 Implementation Notes; `0935dd8f` | accept |

## Behavior verification

These suites ran in the main checkout at `loop/integration` HEAD `86847789`, on the one shared local Supabase stack (CLI 3.4.0, the pinned version), with every migration through `20261128140000` applied and the loop paused (engine not running).

| What was run | Result |
|---|---|
| `supabase test db` (pgTAP) | PASS: 40 files, 1,259 tests |
| `npm run db:types`, then `git status` on `database.types.ts` | exit 0, no diff |
| `npm run typecheck` | exit 0 |
| `npm run lint` | exit 0 |
| `npm run test:unit` | 287 files, 5,684 tests passed |
| `npx playwright test` (chromium): `love-notes-reply`, `love-notes-reply-open`, `love-notes-picture-only`, `love-notes`, `love-notes-realtime`, `love-notes-offline-send`, `love-notes-offline-copy`, `needs-a-connection`, `partner-history`, `partner-past-questions-offline`, `daily-question-pick-and-reveal` | 48 passed; row audit clean |

These cover, end to end with two partners: Reply on the reveal, the bar and X, a reply live and after a reload on both sides with picks named from each side, the saved thread offline on both sides, an offline reply that queues and arrives with its box, picture replies with and without text, the offline picture refusal, Retry after a failed upload, and a box tap that opens Daily, Past questions at a day inside the first 30, at a day older than 30, offline with the day saved and offline without it, with Back to Love Notes. The console errors in the run's tail are the offline specs' own aborted reads.

Not exercised: the iOS shell and a real phone (the epic declares no device check); production; R4's scroll jump, which needs a browser run scrolling an older page of replies.

## Previous-retro follow-through

Source: `epic-simpler-daily-pushes-and-nudge-retrospective.md`, Action items (4).

| # | Item (owner) | Landed? | Evidence |
|---|---|---|---|
| 1 | Ledger, in one change: retitle DW-538 without "and its nudge slot"; new low entries for R1-R4 and G3; add R5 to DW-557 (PO) | yes | DW-538's title has no "nudge slot" (`deferred-work.md:4335`); five entries with `origin: epic 11 retrospective, 2026-11-27` (`:4523-4559`); DW-557 `progress:` cites R5 (`:4496`) |
| 2 | Clear the worktree TS2883 errors at the cause (owner, dev loop) | yes | `78b964ff` (named the DailyQuestion mocks' types), `ad72f4e7` (dropped `composite` from the test project); no TS2883 in this epic's logs |
| 3 | Review rule: check rewritten assertions against "keep everything the old one checked, or say why" (owner, `bmad-build-auto` customization) | yes | `0935dd8f`; `_bmad/custom/bmad-build-auto.toml`, the "Rewritten test assertions" fact; followed in 9.2 and 9.3 (P4) |
| 4 | Story ordering: when two stories in one PR rewrite the same function and one removes branches, check whether the removal can go first (PO) | no evidence found | Epic 9's slicing (`70d865a7`) had no such pair of stories, so the lesson was not tested |

## Action items

All items are proposed. Nothing was applied by this run.

| # | Action | Owner | Kind | Source |
|---|---|---|---|---|
| 1 | Fix the three comments that say only a text note clears the reply bar. | dev loop | remediation (comments) | R6 |
| 2 | Ledger, in one change, new low entries: R1 (with G2's draft copy), R2 (draft and scroll target on a partner change), R3, R4 (UNVERIFIED), R7 (a)-(c) as one test entry; add R7 (d) to DW-572 as `progress:`. | PO (`bmad-agent-po`) | ledger | R1-R5, R7, G2 |
| 3 | A refactor story for `notesSlice.ts`: move the reply-day resolution and box carry-over into their own module. | PO, then dev loop | remediation (structure) | G1 |
| 4 | A story: after a question box opens Daily or Past questions, Back to Love Notes keeps the half-written note (text and picture) and returns to the place in the thread where the box was tapped. Decided by the owner on 2026-11-28 (answer to this retrospective's open question). | PO, then dev loop | remediation (story) | R5 |
| 5 | Remove "and `send-push` joins the day only within the note's pair" from spine AD-14, citing the epic's 2026-11-28 push decision. | PO (with the architect) | spec reconciliation | G5 |
| 6 | Optional: reword the epic's Constraints line on `17`, `18` and `26` from "change in the same commit" to "stay green in the same commit". | PO | spec reconciliation | G4 |
| 7 | Lesson for slicing: an epic with no refactor-sweep story gets one review pass over the whole epic's diff before closing, aimed at the story boundaries. This retrospective's review served that role here. | PO | process | P1 |

## Decision records

No decision passes the test, and the repository has no `adr-*.md` file or decisions folder; the spine `architecture-daily-question.md` is where this initiative records hard-to-reverse choices.

- Storing only the day id on a note, with the pair check in the altered insert policy through a definer helper: already AD-14.
- The scroll target kept in the store rather than the URL (plan 9.3 Design Notes): easy to reverse, no data depends on it.
- `openViewAbove` pushing Daily instead of walking down to Home (plan 9.3 Design Notes): carries out an owner decision already in the epic's Notes; easy to reverse.
- Every box budgeted at its two-line height (plan 9.1 review): tracked as DW-572.
- `couple_day_in_pair` also requiring `auth.uid()` to be one of the two users (plan 9.1 review): one function body, easy to change; worth a line in AD-14 when action 5 edits it.

Headless run: nothing was written.

## Acceptance verdict

**accepted-with-open-items** (criteria declared, machine verdict, no human decision).

- Met, with evidence:
  - **A reply shows in both partners' Love Notes with its question and both picks:** `love-notes-reply.spec.ts` (live, after a reload, offline after a load, a second reply to the day), and pgTAP `53_love_notes_partner_only.sql` for the pair check.
  - **An offline reply keeps its question when the queued note sends:** the spec's offline leg (waiting with its box, arriving with it), and `notesSlice.reply.test.ts` for the refused-then-Retry case.
  - **A picture reply shows its question in both threads:** the spec's "a picture reply" group, picture-only included.
  - **Tapping a reply's question opens Daily for today and Past questions at that day otherwise:** `love-notes-reply-open.spec.ts`, including a day older than the first 30 and both offline cases.
  - **Boundaries:** `send-push` is not in the diff; a note with no reply shows no box (`NoteReply.test.tsx`, the unchanged notes specs); the queue still sends oldest first (`love-notes-offline-send.spec.ts`).
- No unfinished tickets. No blocking finding: every kept finding is low and proposed for the ledger (action 2), with one comment fix (action 1) and two spec reconciliations (actions 5, 6).

## Open questions

- R4: does the thread actually jump when an older page of replies fills in? A browser run scrolling a seeded older page would settle it.

## Assumptions

- The reference `epic-reply-in-love-notes` matched the `epics` slug (id 9). The folder is the parent of `epic_file` from `tickets.py find 9.1`.
- `pending_tickets`: `status <folder>` returned no such key. It was worked out from the rows (all three `done`/`done`), so it is empty.
- The 9.3 range ends at HEAD `86847789`, inferred; no later commit exists.
- The previous epic is `epic-simpler-daily-pushes-and-nudge`, the epic before this one in `status`'s `epics` order.
- The review subagent's claims were checked against the source before being kept; R4 is kept as PLAUSIBLE because it was found by reading, not seen in a browser. Two claims were dropped and five accepted, with reasons above.
- Session logs were searched, not read in full.
- The verdict `accepted-with-open-items` is the machine verdict: the criteria are met, and the kept findings stay open until the PO files them.
- Human decision after the run (owner, 2026-11-28): R5 is answered yes, so leaving Love Notes through a box must keep the composer's text and the thread position; R5 moved from the ledger proposal to a story (action 4). The verdict is unchanged.
- Every action item and the "no decision record" call are proposals. No ticket, plan, epic file, spine or ledger entry was edited.
