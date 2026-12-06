---
type: epic
title: "Love Notes Thread on TanStack Virtual"
parent: initiative-my-love
covers: []
okrs: []
invariants: ["INV-1", "INV-2", "INV-3", "INV-4"]
sources: ["_bmad-output/initiative-my-love/deferred-work.md", "_bmad-output/initiative-my-love/tickets/epic-edit-a-sent-love-note/epic-edit-a-sent-love-note-retrospective.md"]
companions: ["_bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-tanstack-virtual/prototype-messagelist-tanstack.patch"]
after: []
refined: true
risk: high
status: done
---

# Love Notes Thread on TanStack Virtual

## Description

When the partner has scrolled up and stopped, a note half off the top of their view that grows with an edit pushes everything they are reading down by the growth: 147 px measured (ledger DW-727; epic 18 retrospective, finding S1). Apple Messages keeps the reader still. react-virtuoso 4.18.24 corrects a size change above the reader only while the reader scrolls up, no setting turns that on for a reader who has stopped, and the browser's own scroll anchoring did not fix it (owner, 2026-12-05). A prototype on TanStack Virtual (`@tanstack/react-virtual` 3.14.32, `@tanstack/virtual-core` 3.19.17, both MIT) kept the reader still with the library's own size-change callback. This epic moves the thread onto TanStack Virtual, keeps everything the thread does today, and uninstalls react-virtuoso. Story 1 is the whole move, the half-off-the-top case first. Since the deferred-work round after epic 15 the epic also carries one story outside the thread: story 3 gives repeated test code one home (ledger DW-702). Story 2, a simulator proof in the iPhone app, was dropped on 2026-12-06 (Notes).

## Outcome

A partner reading older notes stays exactly where they are when a note above them changes height, as in Apple Messages, and the thread otherwise opens, scrolls and keeps its place as today. Signal: the half-off-the-top case of `tests/e2e/notes/love-notes-partner-edit-place.spec.ts` passes as a normal test and every Love Notes test passes.

## Invariants

- **INV-1 — Library only:** The message list shall keep the reader's place only through TanStack Virtual's options, callbacks and methods, never through its own scroll positions or row heights.
- **INV-2 — Tripwire stays green:** The half-off-the-top case of `love-notes-partner-edit-place.spec.ts` shall pass, as a normal test, at the end of every story of this epic.
- **INV-3 — Checks kept:** A thread test moved to the new list shall keep every check it made.
- **INV-4 — Library-only tests:** IF a test checked only react-virtuoso, THEN the builder shall delete it and give the reason in the plan.

## Requirements

"The reader's note" is the first note wholly in view. "Where it was" means within the 2 px tolerance the place-keeping specs use.

- **E19-REQ-01 — Half off the top:** WHEN a note partly above the view grows while the reader has stopped scrolling, the thread shall keep the reader's note where it was.
- **E19-REQ-02 — Wholly above:** WHEN a note wholly above the view grows, the thread shall keep the reader's note where it was.
- **E19-REQ-03 — Opens at the newest note:** WHEN Love Notes opens other than through Back, the thread shall show the newest note, its bubble 40 px above the text field.
- **E19-REQ-04 — Row layout:** The thread shall keep notes 12 px apart, with no overlap, and a reply's question box adding only its own height.
- **E19-REQ-05 — Follows at the end:** WHILE the reader is at the newest note, the thread shall keep it in view when a note arrives or a picture finishes loading.
- **E19-REQ-06 — Not pulled down:** WHILE the reader is above the newest note, the thread shall stay still when a note arrives.
- **E19-REQ-07 — New message button shows:** WHEN a note arrives while the reader is above the newest note, the thread shall show the "New message" button.
- **E19-REQ-08 — New message button tapped:** WHEN the reader taps the "New message" button, the thread shall show the newest note and hide the button.
- **E19-REQ-09 — Older pages:** WHEN the reader nears the top of the loaded notes, the thread shall load the older page and keep the reader's note where it was.
- **E19-REQ-10 — Beginning of the conversation:** WHEN every older note is loaded, the thread shall show the beginning-of-conversation line above the oldest note.
- **E19-REQ-11 — Back at the same width:** WHEN Back returns from a reply's question box at the width of the tap, the thread shall show the reply where it was.
- **E19-REQ-12 — Back at another width:** WHEN the screen's width changed between the tap and Back, the thread shall show the reply's question box wholly in view.
- **E19-REQ-13 — Older notes after Back:** WHEN older notes land after Back and before the person scrolls, the thread shall keep the reply where Back first showed it.
- **E19-REQ-14 — First frame:** WHEN Love Notes opens with saved notes, its first frame shall show them at the newest note, with no loading state or fade.
- **E19-REQ-15 — Entrance for a new note:** WHEN a note arrives while the thread is open, the thread shall play that note's bubble entrance.
- **E19-REQ-16 — No replayed entrance:** WHEN Love Notes opens or Back returns to it, the thread shall play no entrance for notes already shown.
- **E19-REQ-17 — Edit field in view:** WHILE an edit field is open, the thread shall keep the whole field in view, also when the list's height changes.
- **E19-REQ-18 — On TanStack Virtual:** Love Notes' message list shall run on TanStack Virtual.
- **E19-REQ-19 — No react-virtuoso:** The app shall not depend on react-virtuoso.
- **E19-REQ-23 — One home for shared test code:** Each of the nine kinds of test code that ledger entry DW-702 lists shall exist once, in a shared helper its tests import.
- **E19-REQ-24 — Tidied tests keep their checks:** A test changed for E19-REQ-23 shall keep every check it made.

## Story Coverage Matrix

| Ticket | Slice | Requirements Covered | Binding Invariants |
| --- | --- | --- | --- |
| **1** (story) | The thread runs on TanStack Virtual, the half-off-the-top case first, everything else ported, react-virtuoso uninstalled | E19-REQ-01 to E19-REQ-19 | INV-1, INV-2, INV-3, INV-4 |
| **3** (story) | Each of the nine kinds of repeated test code has one shared home; test files only | E19-REQ-23, E19-REQ-24 | INV-2 |

## Done when

- `npm run typecheck`, `npm run lint`, `npm run test:unit` and every spec in `tests/e2e/notes/` pass, with no `test.fail` left on the half-off-the-top case (E19-REQ-01 to E19-REQ-17, INV-2, INV-3, INV-4).
- `react-virtuoso` is gone from `package.json` and from every import in `src/` and `tests/` (E19-REQ-18, E19-REQ-19).
- The searches in story 3's Verification table find each of DW-702's nine kinds of test code only in its shared helper (Supabase paths in `tests/e2e`, as DW-702 scopes them), and the unit and browser tests story 3 changed pass with the test counts they had before it (E19-REQ-23, E19-REQ-24).
- Ledger entries DW-727 and DW-702 are closed.

## Boundaries

- Allowed: TanStack Virtual's documented options (such as `anchorTo`, `followOnAppend`, `scrollEndThreshold`, `overscan`, `paddingStart`, `paddingEnd`, `initialOffset`, `initialMeasurementsCache`), its `shouldAdjustScrollPositionOnItemSizeChange` callback set as its docs show (`item.start < scrollOffset`), and its methods (`scrollToIndex`, `scrollToEnd`, `isAtEnd`, `takeSnapshot`, `measureElement`), called from the app's own events (owner, 2026-12-05).
- Out: place-keeping code of our own: a scroll position, offset, row height or distance from the end that the list computes, stores or writes (owner, 2026-12-05). The prototype's own end check (`scrollHeight - clientHeight - scrollTop`) is one; the library's `isAtEnd` replaces it.
- Out: patching or forking TanStack Virtual.
- Out: any change to how the thread looks, the 120 px box above the oldest note included (ledger DW-624).
- Out: other lists: the Photos grid, and the mood Timeline's react-window, which epic 10 removes.
- Out: an edit that lands while an older page is being fetched (ledger DW-728), a store issue, not the list's.
- Out, done in PR #615: the open edit field's typed words surviving its row leaving the screen (ledger DW-724), and the Copy/Edit menu following its note (ledger DW-725).
- Out: app code in story 3, which changes test files and shared test helpers only.
- Out: a WebKit speed check for Photos and Love Notes: it was backlog story 14, which the owner dropped on 2026-12-05.
- Out: a simulator proof of the thread in the iPhone app: it was story 2, which the owner dropped on 2026-12-06.
- Out: keeping an open edit field in view when a note arrives (E19-REQ-22), and showing the "New message" button for a note that lands below the view because a field is open (E19-REQ-30); the owner withdrew both on 2026-12-06. With an edit field open the thread follows a new note as it did before the move.
- Must not change: everything the thread does today besides the library under it: opening, sending, Retry, removal, pictures, replies and their question boxes, the read marker, editing, and the composer.

## References

- parent — _bmad-output/initiative-my-love/initiative-my-love.md, section Notes
- ledger — _bmad-output/initiative-my-love/deferred-work.md, entry DW-727
- retrospective — _bmad-output/initiative-my-love/tickets/epic-edit-a-sent-love-note/epic-edit-a-sent-love-note-retrospective.md, finding S1 and decision 7
- earlier — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso.md (R1 to R5, which this epic keeps)
- earlier — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/adr-love-notes-thread-uses-free-react-virtuoso.md (the choice this epic replaces)
- earlier — _bmad-output/initiative-my-love/tickets/epic-edit-a-sent-love-note/epic-edit-a-sent-love-note.md (E18-REQ-19, E18-REQ-26, E18-REQ-27, E18-REQ-35, E18-REQ-37)
- earlier — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/epic-saved-data-on-the-first-frame.md (R1, Back while older notes load)
- prototype — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-tanstack-virtual/prototype-messagelist-tanstack.patch
- test — tests/e2e/notes/love-notes-partner-edit-place.spec.ts
- test — tests/e2e/notes/love-notes-row-heights.spec.ts
- test — tests/e2e/notes/love-notes-place-keeping.spec.ts
- test — tests/e2e/notes/love-notes-edit-layout.spec.ts (the DW-725 fold tests)
- ledger — _bmad-output/initiative-my-love/deferred-work.md, entries DW-702, DW-724, DW-725 and DW-784
- library — https://github.com/tanstack/virtual/blob/main/docs/api/virtualizer.md (shouldAdjustScrollPositionOnItemSizeChange, anchorTo, followOnAppend, isAtEnd, scrollToEnd, takeSnapshot, initialMeasurementsCache)
- library — https://github.com/tanstack/virtual/blob/main/docs/chat.md (the chat setup)

## Notes

- Evidence: 2026-12-05 (owner) the prototype passed the half-off-the-top case 3 of 3 in Chromium and 3 of 3 in WebKit with the callback, and failed it 0 of 3 in both with the library's default. It stubbed older-page loading, the place kept for Back (story 18.6's width-change opening included), the first-frame stand-in, keeping the edit field in view (story 18.3), the "New message" button and the new-note entrance. Its opening left 19.5 px under the newest note instead of 40 px. Its run of the other specs failed 9 tests in `love-notes-place-keeping.spec.ts` and `love-notes-row-heights.spec.ts`, all in the stubbed parts.
- Evidence: 2026-12-05 (PO) the packed `@tanstack/virtual-core` 3.19.17 contains `shouldAdjustScrollPositionOnItemSizeChange`, `anchorTo`, `followOnAppend`, `isAtEnd`, `scrollToEnd`, `takeSnapshot` and `initialMeasurementsCache`; both packages are MIT. The library's docs, read the same day, are GitHub `main`'s and may run ahead of the release; 3.14.32 is npm's latest and pins `@tanstack/virtual-core` 3.19.17.
- Evidence: 2026-12-05 (library docs) on iOS WebKit the library defers scroll writes, whatever the callback says, while a finger is down, during a glide and during the edge bounce, and makes one write once the scroll settles; meanwhile the rows it draws are shifted by the held amount so the rows on screen do not move. Untested in this app.
- Decision: 2026-12-05 (owner, Boundaries) calling the library's methods from the app's own events (a tap, a field opening, the list's height changing, the width read at Back) is allowed, as epic 18 accepted for Virtuoso (retrospective finding S6).
- Decision: 2026-12-05 (owner) the list moves to TanStack Virtual, and only the library's own settings, callbacks and methods keep the reader's place; no place-keeping code of our own. The half-off-the-top case is proven first and stays green through every story.
- Decision: 2026-12-05 (PO) a new epic, not a story in epic 14 or 18: both are done and closed.
- Decision: 2026-12-05 (PO) two stories. Story 1 is the whole move: a list half on each library works in neither, as epic 14 found for its own move (its Notes, Decision 2026-11-30). Story 2 is the iPhone app, a separate failure domain that only the simulator can show. Declined: splitting story 1 by behaviour (opening, older pages, Back, editing), because each part would leave the others' tests red between stories. This is an exception to the initiative's 2026-11-29 rule that a story likely to run oversized is split first.
- Decision: 2026-12-05 (PO) story 1 waits on stories 18.2 (the partner-edit spec and the live edit), 18.3 (the edit field kept in view, E19-REQ-17) and 18.6 (Back at another width, E19-REQ-12 and E19-REQ-13), all done; story 2 waits on story 1's list. The epic is built before epic 10, which now waits on story 19.1 (both change `package.json`, and story 19.1 changes the kept place `signOutClearsAccountState.test.ts` builds). Risk high: story 1 replaces the list under every Love Notes path, nine component test files that name Virtuoso, and the store's kept place for Back; nothing on the server changes.
- Decision: 2026-12-05 (PO) no epic PRD, UX or architecture run: personal stakes, no change to how anything looks, and the owner settled the library and its limits.
- Decision: 2026-12-05 (PO, test tooling) story 1 adds a `webkit` project to `playwright.config.ts` that runs only `love-notes-partner-edit-place.spec.ts`, and its plan records the 3 Chromium and 3 WebKit runs of the half-off-the-top case. CI picks projects by name, so it does not run the new project. WebKit is already in the local Playwright browser cache.
- Decision: 2026-12-05 (PO) story 2 builds its own simulator setup: the partner's edit is refused after 15 minutes (epic 18, INV-3) and the driver's seeded notes are old, so it sends a fresh note and newer notes below it, scrolls up, and fires the partner's edit through the local stack during the stop, the touch and the glide.
- Decision: 2026-12-05 (PO) built in one unattended run; no ticket needs a person and none has a checkpoint. The iPhone app's touch and glide are proven on the simulator, which Playwright cannot do (AGENTS.md, hand checks order).
- Code: read 2026-12-05 at `c102c5ef`. `src/components/love-notes/MessageList.tsx` is 777 lines on Virtuoso (780 at `fdfbab66`). Virtuoso is also named in `LoveNoteMessage.tsx`, `NoteEditField.tsx`, `NoteEditMenu.tsx`, `ThreadStandIn.tsx` and `src/stores/slices/notesSlice.ts` (the kept place for Back), in nine component tests (eight through `__tests__/virtuosoKit.tsx`, plus `ThreadStandIn.test.tsx`), in three store tests, in `tests/unit/stores/signOutClearsAccountState.test.ts` through the kept place's type (1,180 lines, exempt from the test-length hook until DW-603 splits it), in `LoveNotes.restore.test.tsx` the same way, in ten specs in `tests/e2e/notes/` and in three helpers in `tests/support/helpers/` (the `virtuoso-scroller` test id). `playwright.config.ts` has no WebKit project; the prototype ran WebKit by hand.
- Decision: 2026-12-05 (owner, after the deferred-work round after epic 15) the epic takes three changes. Story 1 gains E19-REQ-22 and E19-REQ-30 (a note arriving while an edit field is open; ledger DW-724's triage and epic 18's retrospective, R3) and keeps passing the note's bubble to the edit callback. Ledger entry DW-702 becomes story 3; it is outside the thread and sits here so one run builds it, as epic 18 took DW-618.
- Decision: 2026-12-05 (owner) the standing WebKit speed check for Photos and Love Notes is backlog story 14, not a story of this epic, so this epic's run never stops on it. E19-REQ-25 to E19-REQ-29, drafted for it the same day, left the epic before any build and are not used again; E19-REQ-30 keeps its id.
- Decision: 2026-12-05 (owner) build order 1, 2, 3: the tidying comes after story 2, so a stop in it cannot hold the iPhone proof back (as the initiative's 2026-11-30 split of story 13.4 did for epic 13).
- Decision: 2026-12-05 (owner) story 3 is one story, an exception to the initiative's 2026-11-29 rule that a story likely to run oversized is split first; DW-313's tidy-up of the same kind (56 files) built as one plan. If it passes the size cap, it splits into the Supabase paths typed in browser specs and the other eight kinds.
- Decision: 2026-12-05 (owner) when a note lands below the view because an edit field is open, the "New message" button shows, as it does for a reader who has scrolled up (E19-REQ-30).
- Decision: 2026-12-05 (PO) story 3 waits on story 1: both change the Love Notes tests and `tests/support/helpers/first-frames.ts`. It touches nothing story 2 touches. Epic 10 now also waits on story 19.3, which edits store and browser tests beside the mood tests epic 10 deletes.
- Decision: 2026-12-05 (owner) already done in PR #615, so not planned here: the open edit field's typed words survive its row leaving the screen (ledger DW-724), and the Copy/Edit menu follows its note on a scroll and on a Duo fold (ledger DW-725).
- Evidence: 2026-12-05 (library docs through Context7: GitHub `main`'s `docs/api/virtualizer.md` and `docs/chat.md`) `followOnAppend` is an option, `boolean | 'auto' | 'smooth' | 'instant'`, that follows appended items only when the view was within `scrollEndThreshold` of the end; `scrollToIndex` is a method. E19-REQ-22 can be met inside INV-1 with the option off, or the method called for the edited note, when a note arrives while a field is open. Not tested: whether a changed option takes effect on the next arriving note; if neither meets it, story 1 stops as blocked.
- Evidence: 2026-12-05 (PO, code read at `7084885f`) `MessageList.tsx` declares `onRequestEdit` with two arguments in both of its prop types (lines 101 and 242), while `LoveNoteMessage.tsx` calls it with the bubble as a third and `LoveNotes.tsx`'s `requestEdit` reads it. The bubble reaches the menu only because TypeScript accepts the extra argument, so a rewrite can drop it with no type error.
- Code: read 2026-12-05 at `7084885f` for story 3. Of DW-702's places, `expectTilesShownAtOnce` went with the 15.4 revert (`20864cfb`), so two first-frame expectations are left; `PHONE_VIEWPORT` is named in 36 files; 128 lines in 51 files of `tests/e2e` contain a Supabase path (`/rest/v1`, `/storage/v1`, `/auth/v1`, `/functions/v1`, `/realtime/v1`); "Partner not configured" is typed on 27 lines of 10 test files outside `love-note-sentences.ts`. Story 1 changes several of these files first, so story 3 recounts.
- Decision: 2026-12-05 (PO) E19-REQ-17 and E19-REQ-22 bind what the thread does by itself. The person's own scroll, or their tap on "New message" (E19-REQ-08), may move an open field out of view; its typed words are kept (ledger DW-724).
- Decision: 2026-12-05 (PO) the "New message" button over an open edit field is not a new state: it shows today when a note arrives while a field is open and the reader is above the newest note. Story 1 screenshots and measures it; if the button covers the field's Save or Cancel, that goes to the ledger, not into this epic, whose Boundaries keep the thread's look unchanged.
- Decision: 2026-12-05 (PO, after the validation check by a fresh agent) 6 fixes and 5 suggestions applied to stories 1 and 3 and the backlog story; story 3 keeps its wait on story 1 only (its Notes).
- Decision: 2026-12-05 (owner) backlog story 14, the WebKit speed check, is dropped after its proof ran; the epic stays at stories 1, 2 and 3. One finding of that proof is kept: Love Notes once opened away from its newest note on a device with nothing saved (ledger entry DW-784), to be rechecked once story 1 has moved the list.
- Decision: 2026-12-06 (owner) story 2, the simulator proof in the iPhone app, is dropped with E19-REQ-20 and E19-REQ-21; the Signal and "Done when" lose the simulator proof, and the ids are not used again. Nothing waited on story 2. Story 3 is built next; it waits on story 1 only. The Assumption about the simulator driver's glide went with the story, and the 2026-12-05 lines above that name story 2 are kept as the record.
- Decision: 2026-12-06 (owner) E19-REQ-22 and E19-REQ-30 are withdrawn: with an edit field open the thread follows a new note as it did before the move. Story 1 was built with both; the change that takes them back out, with `love-notes-edit-arrival.spec.ts` now checking that the thread follows, is on pull request #629. E19-REQ-17 stays as it held before the move and does not stop the thread following a new note. The Assumption that set E19-REQ-22 over E19-REQ-05 went with the two requirements. The ids are not used again, and this line replaces the 2026-12-05 lines above on the two requirements.
- Decision: 2026-12-06 (owner) "Done when" loses the item asking for the half-off-the-top case 3 of 3 in Chromium and 3 of 3 in WebKit, and the item asking for screenshots and a button-measuring test (E19-REQ-07). The epic asks for no run made to fail on purpose, no repeated run, and no screenshot or measuring check: a test passes once on the finished code. This line replaces the 2026-12-05 lines above that ask for the 3 Chromium and 3 WebKit runs, the screenshots and the measuring.
- Decision: 2026-12-06 (owner) the epic closes with no review of the whole epic and no retrospective. "Done when" loses the item asking for one review of the whole epic before it closes, and the initiative's 2026-11-29 decision that asked for it is withdrawn the same day (initiative Notes).
- Evidence: 2026-12-06 (PO, closure check) pull request #636, story 3 on top of story 1 merged in #629, has every check green, the four browser-test shards included; `love-notes-partner-edit-place.spec.ts` holds no `test.fail`; `react-virtuoso` has no match in `package.json`, `package-lock.json`, `src/` or `tests/`; the searches for kinds 1, 4, 7, 8 and 9 of story 3's Verification table find each in one shared helper; ledger entries DW-727 and DW-702 read done. Not rerun: kinds 2, 3, 5 and 6 and the test counts, which story 3's plan records.
