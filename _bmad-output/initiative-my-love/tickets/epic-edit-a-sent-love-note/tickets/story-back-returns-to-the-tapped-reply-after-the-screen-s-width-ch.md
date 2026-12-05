---
id: 6
type: story
title: "Back returns to the tapped reply after the screen's width changed"
parent: epic-edit-a-sent-love-note
covers: [E18-REQ-35, E18-REQ-37]
after: [2, 3]
refined: true
hitl: false
risk: medium
---

# Back returns to the tapped reply after the screen's width changed

## Description

A reply to a daily question shows that question in a box. Tapping the box opens Daily or Past questions, and Back returns Love Notes to the tapped reply (epic 14, R5). When the screen's width changes in between (the Duo folded, unfolded or turned), the notes wrap onto a different number of lines, and Back can leave the reply off screen. This story makes Back show the tapped reply's question box on screen, whatever the width did. It is a fix that rides along with this epic and adds nothing to editing (epic Notes, Decision 2026-12-04).

## Requirements

- **E18-REQ-35 — Reply on screen:** WHEN the screen's width changed between a tap on a reply's question box and Back, the thread shall show that box wholly in view.
- **E18-REQ-37 — No move when older notes land:** WHEN older notes land after that Back and before the person scrolls, the thread shall keep the box where Back first showed it.

## Invariants & Boundaries

- Binding invariants: none. INV-1 to INV-4 rule edits, which this story does not touch.
- Must not change: where Back puts the thread when the width did not change, and Love Notes opening at the newest note from the dock; every test already in the Back spec passes with each of its checks kept.
- Must not change: Love Notes shows its notes on the first frame after Back, with no spinner, empty thread or fade.
- Must not change: the message list keeps and restores its place only through Virtuoso's own settings and methods, with no height or scroll code of its own (epic 14, R4 and C2).
- Must not change: how the thread looks, and what stories 1 to 3 built.

## Verification

Each case uses a thread of long notes around one reply: to today's question, or in the Past questions case to an earlier day's. Its premise, checked in the test: a long note's row differs in height between the Duo's unfolded size (962x677) and folded size (476x693). "Distance" is from the top of the thread's view to the top of the reply's question box.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E18-REQ-35 | Unfolded, the reply low in the view; tap its box; change to folded on Daily; Back | The box is wholly in view | Playwright; fails with the fix reverted (measured today: 298 px before, 634 px after, in a 495 px view) |
| E18-REQ-35 | The same with the box of an earlier day's reply, through Past questions | The box is wholly in view | Playwright; fails with the fix reverted |
| E18-REQ-35 | Folded, the box about 100 px below the view's top with the long note above it partly in view (premise checked); tap; change to unfolded on Daily; Back | The box is wholly in view | Playwright; watched failing with the fix reverted before it is kept (Notes) |
| E18-REQ-35, E18-REQ-37 | A thread of more than 50 long notes, the reply within 10 rows of the top of the loaded page and low in the view (premise checked: the older page is asked for and lands, as in the Back spec's #1405 test); unfolded to folded; frames recorded from Back until the older page has landed, with no scroll | Every frame from the first after Back draws the box wholly in view, its distance within 2 px of its distance in that first frame | Playwright, recording frames as the Love Notes first-frame spec does; fails with the fix reverted |
| Must not change | The Back spec and the Love Notes first-frame spec as they stand | Every test passes with each check kept | Playwright |
| Must not change | The story's diff of the message list | No scroll position read or set, and no row height kept, outside Virtuoso's own settings and methods | Reviewer reads the diff |

Verify: at the Duo's unfolded size, tap a reply's question box, change the browser to the folded size on Daily, and press Back: the reply's question box is fully on screen. Each new test fails with the fix reverted.

```bash
npm run typecheck && npm run lint && npm run test:unit
npx playwright test tests/e2e/notes/love-notes-back-to-reply.spec.ts tests/e2e/notes/love-notes-first-frame.spec.ts
```

Plus any new spec file, and every spec that imports a helper this story moves.

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-edit-a-sent-love-note/epic-edit-a-sent-love-note.md, sections Requirements, Boundaries and Notes (Decisions 2026-12-04)
- epic — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso.md, R4, R5 and C2
- ledger — _bmad-output/initiative-my-love/deferred-work.md, entry DW-618
- retrospective — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md, finding R6
- story — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/tickets/story-back-from-a-reply-s-question-returns-the-thread-to-the-tappe.md
- bug — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/tickets/bug-back-lands-a-page-too-high-while-older-notes-load.md (the same restore; its plan left DW-618 open)
- test — tests/e2e/notes/love-notes-back-to-reply.spec.ts
- test — tests/e2e/notes/love-notes-first-frame.spec.ts
- rule — AGENTS.md, section Known pitfalls (a new test fails with its fix reverted; no test file passes 1,000 lines)
- rule — AGENTS.md, section Maintained by hand (saved data on the first frame; screenshots of each changed state)

## Notes

- Decision: 2026-12-04 (owner) after a width change the box may sit anywhere on screen, as long as it is wholly in view. Declined: the same height on screen as at the tap (E18-REQ-36, retired; epic Notes).
- Decision: 2026-12-04 (owner) this story is approved, built last after story 3.
- Decision: 2026-12-04 (PO) risk medium: a wrong build moves where Back lands on every path the Back spec covers, but loses no note.
- Evidence: 2026-12-04, the deferred-work round, Chromium, with a test that was not committed because it would be red. A thread of 30 notes of about 350 characters around one reply to today's question; a long note's row is 145 px high unfolded and 313 px folded; the thread's view is 479 px high unfolded and 495 px folded. The box's distance from the top of the view, before the tap and after Back: unfolded to folded with the reply low, 298 then 634 (off screen: Back showed two long notes and no reply); unfolded to folded with the reply near the top, 109 then 277; folded to unfolded with the reply low, 370 then 34; folded to unfolded with the reply near the top, cut off at the top in one run and unmoved (5 then 5) in another, depending on how much of the note above was in view. The scroll position was the same number before and after each time (2040, 2229, 4320, 4685).
- The folded-to-unfolded row is UNVERIFIED on today's code. The round's own run of that direction had the box 5 px down and gave two results. The row puts the box about 100 px down with the long note above it partly in view, where that note losing about 168 px of height should carry the box above the view's top. The builder watches the test fail with the fix reverted before keeping it; if it cannot be made to fail every time, the row is dropped and the plan says why.
- Unfolded to folded with the reply near the top, and folded to unfolded with the reply low, leave the box in view on today's code (277 and 34 px down), so neither is a case: its test could not fail with the fix reverted.
- Code, read 2026-12-04 at `3e2c7f1f`: the kept place is Virtuoso's snapshot, every measured row size with a scroll distance (`keepNoteThreadPlace` in `src/stores/slices/notesSlice.ts`, taken in `src/components/love-notes/MessageList.tsx`), handed back as `restoreStateFrom`. On Back the rows in view are measured again at the new width, so the reply moves by the change in height of the rows between the top of the view and the reply. `ThreadStandIn.tsx` draws the first frames from the same snapshot. The likely shape is to keep the tapped note, not the scroll distance alone; the builder decides, inside the Boundaries. `restoreStateFrom` sets its own starting place (row 0 plus the scroll distance), so a restore by note cannot simply sit beside the snapshot.
- If no setting or method of Virtuoso's meets both requirements, the build stops as blocked and reports what it tried; it adds no scroll or height code (epic 14, Notes, Decision 2026-11-30).
- The Back spec is 692 lines. If the new tests would take it past 1,000, they go in a spec of their own with the shared steps moved to `tests/support/helpers/love-notes-thread.ts`.
- The fix covers any change of the thread's width: a fold, a turn, or the side column appearing (ledger DW-618 names all three). The tests change the screen between the two fold sizes only: they are the sizes the thread helper has, and it sets the side column before the page opens.
- No control or block is added or resized, so there is no 390x844 measuring check. The plan names Playwright screenshots of the thread before the tap and after Back at both Duo sizes, opened and compared.
- The plan declares `closes_deferred: [DW-618]`.
- Waits on story 2 (owner, 2026-12-04) and story 3: all three may change the message list.
