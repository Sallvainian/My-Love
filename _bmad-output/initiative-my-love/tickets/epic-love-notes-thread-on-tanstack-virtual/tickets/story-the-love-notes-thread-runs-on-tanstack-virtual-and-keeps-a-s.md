---
id: 1
type: story
title: "The Love Notes thread runs on TanStack Virtual and keeps a stopped reader still"
parent: epic-love-notes-thread-on-tanstack-virtual
covers: [E19-REQ-01, E19-REQ-02, E19-REQ-03, E19-REQ-04, E19-REQ-05, E19-REQ-06, E19-REQ-07, E19-REQ-08, E19-REQ-09, E19-REQ-10, E19-REQ-11, E19-REQ-12, E19-REQ-13, E19-REQ-14, E19-REQ-15, E19-REQ-16, E19-REQ-17, E19-REQ-18, E19-REQ-19]
invariants: [INV-1, INV-2, INV-3, INV-4]
context: ["src/components/love-notes/MessageList.tsx", "_bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-tanstack-virtual/prototype-messagelist-tanstack.patch", "tests/e2e/notes/love-notes-partner-edit-place.spec.ts"]
after: ["18.2", "18.3", "18.6"]
refined: true
hitl: false
risk: high
---

# The Love Notes thread runs on TanStack Virtual and keeps a stopped reader still

## Description

The Love Notes thread moves from react-virtuoso to TanStack Virtual. The first thing made to pass is the case the move is for: a partner who has scrolled up and stopped stays where they are when a note half off the top of their view grows with an edit. Then everything the thread does today is ported and every existing test passes with its checks kept, and react-virtuoso is uninstalled. Story 2 then proves the new list in the iPhone app.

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
- **E19-REQ-22 — Edit field kept when a note arrives:** WHEN a note arrives while an edit field is open, the thread shall keep the whole field in view.
- **E19-REQ-30 — New message button beside an open edit field:** WHEN a note arrives below the view while an edit field is open, the thread shall show the "New message" button.

## Invariants & Boundaries

- Binding invariants: `INV-1` (library only), `INV-2` (tripwire stays green), `INV-3` (checks kept), `INV-4` (library-only tests).
- Allowed, and the only tools for keeping the reader's place: the library's documented options, its size-change callback set as its docs show, and its methods, called from the app's own events (epic Boundaries, first line).
- Must not change: everything the thread does today besides the library under it, as the epic's Boundaries list it, and how the thread looks, the 120 px box above the oldest note included.
- Must not change: what epic 18 built (editing, the partner's live edit, Back after a width change), and every Love Notes test outside this story's list.
- Must not change: what PR #615 built: the open edit field's typed words survive its row leaving the screen (DW-724), and the Copy/Edit menu follows its note by the bubble the list hands to the edit callback (DW-725).

## Verification

Tolerance and premises are the existing specs' own. Each kept test keeps every check it has today (INV-3).

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E19-REQ-01 (first) | `love-notes-partner-edit-place.spec.ts`, case "mounted", with its `test.fail` removed | Passes; it is made green before any other part of the move | Playwright; red on today's list (it is the `test.fail` case) |
| E19-REQ-01 | The same case, 3 runs in the `chromium` project and 3 in a new `webkit` project that runs only this spec | 3 of 3 and 3 of 3, each run recorded in the plan | Playwright, `--repeat-each=3` |
| E19-REQ-01, INV-2 | The same case at the end of the story, after every other part is ported | Still passes, as a normal test | Playwright |
| E19-REQ-02 | Case "not mounted" of the same spec | Passes | Playwright |
| E19-REQ-03, E19-REQ-04 | `love-notes-row-heights.spec.ts`, every test, folded and unfolded, keyboard up and down | Passes; the prototype's 19.5 px under the newest note is 40 px again | Playwright |
| E19-REQ-05, E19-REQ-09 | `love-notes-place-keeping.spec.ts`: #1538 with the CPU slowed (both places), a picture loading at the bottom, DW-577 | Passes | Playwright |
| E19-REQ-06, E19-REQ-07, E19-REQ-08 | `MessageList.olderPages.test.tsx` follow and New message cases, and `love-notes-back-to-reply.spec.ts` "a note that arrived while away shows the New message button" | Pass, pointed at the new list | Vitest, Playwright |
| E19-REQ-07 | The "New message" button at 390x844 | Height, width and distance from the composer within 1 px of today's on `main`, inside the screen and clear of the dock and safe areas | New Playwright measuring test, a guard that passes on `main` too; the plan records one scratch run with the button moved in which it goes red |
| E19-REQ-09, E19-REQ-10 | `MessageList.olderPages.test.tsx`, `MessageList.offlineLoadMore.test.tsx`, `love-notes-thread-top.spec.ts` | Pass: one ask per page, no ask offline with nothing saved, the beginning line once all is loaded, 120 px down | Vitest, Playwright |
| E19-REQ-11, E19-REQ-13 | `love-notes-back-to-reply.spec.ts`, every test (#1405, DW-626, the box tapped while the older page loads, DW-617, the dock dropping the kept place) | Passes | Playwright |
| E19-REQ-12, E19-REQ-13 | `love-notes-back-after-resize.spec.ts`, every test | Passes | Playwright |
| E19-REQ-14, E19-REQ-16 | `love-notes-first-frame.spec.ts` and `love-notes-saved-pictures.spec.ts`, every test, frames recorded from the action | Pass: saved notes and pictures on the first frame, no spinner, fade or dim | Playwright |
| E19-REQ-15, E19-REQ-16 | `MessageList.entrance.test.tsx` | Passes, pointed at the new list | Vitest |
| E19-REQ-17 | `love-notes-edit-keyboard.spec.ts` and `love-notes-edit-motion.spec.ts` (E18-REQ-26, E18-REQ-27) | Pass | Playwright |
| E19-REQ-22 | New Playwright test at 390x844, keyboard down and keyboard up as `love-notes-edit-keyboard.spec.ts` sets it: the sender's own note has its edit field open with words typed, the thread at the newest note; the partner's page sends a note taller than the distance from the top of the thread's view to the field's top, a premise the test asserts | Once the note is in the sender's store, the whole field is inside the thread's view (2 px) and holds the typed words | Playwright, two sessions, each wait and check naming its page; fails on a build that follows the arriving note whatever is open (the plan records the red run) |
| E19-REQ-30 | The same test, the arrived note ending below the view | The "New message" button shows | Playwright |
| E19-REQ-05 with E19-REQ-22 | The same setup; the partner's page sends a one-line note that fits with the whole field in view | The whole field is in view; the thread shows the new note, or, where the library cannot do both, the "New message" button shows and the plan and a ledger entry say so | Playwright |
| E19-REQ-22 (second) | The E19-REQ-22 case on the new list, straight after the half-off-the-top case is green and before the rest of the port | Passes; the plan records the run | Playwright |
| E19-REQ-30, look | Screenshots at 390x844, light and dark, keyboard down and up: the "New message" button showing while an edit field is open | The button is its size on `main`, inside the screen and clear of the dock and safe areas; the plan records whether it covers the field's Save or Cancel | Screenshots named in the plan and opened; the button measuring test also runs in this state |
| Must not change (DW-725) | `love-notes-edit-layout.spec.ts`, both "DW-725" fold tests, and the "NoteEditMenu following its bubble (DW-725)" block of `NoteEditMenu.test.tsx` | Pass: the list hands the note's bubble to the edit callback as its third argument, declared in the list's prop type | Playwright, Vitest; reviewer reads the prop type |
| Must not change (DW-724) | `NoteEditField.remount.test.tsx` | Passes | Vitest |
| E19-REQ-18, E19-REQ-19 | `package.json`, `package-lock.json`, `src/`, `tests/` | `@tanstack/react-virtual` is a dependency; no `react-virtuoso` entry and no import of it | Reviewer runs a search |
| INV-1 | The story's diff of the message list | No scroll position, offset, row height or distance from the end computed, stored or written outside the library's options, callback and methods | Reviewer reads the diff |
| INV-3, INV-4 | Every component and store test that named Virtuoso (Notes, Code) | Each behaviour check kept against the new list; each test that checked only Virtuoso deleted, its name and reason listed in the plan | Reviewer compares the plan's list with the diff |
| Must not change | Every spec in `tests/e2e/notes/`, `npm run test:unit` | All pass | Playwright, Vitest |
| Must not change | Screenshots at 390x844, light and dark: the thread at the newest note; scrolled up with the "New message" button; after Back from a reply | Each matches the same screen on `main` | Screenshots named in the plan, opened and compared |

Verify: as the partner, scroll up so a note sits half off the top of the thread, stop, and have the sender edit that note into a much longer one: the note you were reading does not move.

```bash
npm run typecheck && npm run lint && npm run test:unit
npx playwright test tests/e2e/notes/ --project=chromium
npx playwright test tests/e2e/notes/love-notes-partner-edit-place.spec.ts --project=chromium --project=webkit --repeat-each=3
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-tanstack-virtual/epic-love-notes-thread-on-tanstack-virtual.md, sections Requirements, Boundaries and Notes
- prototype — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-tanstack-virtual/prototype-messagelist-tanstack.patch
- library — https://github.com/tanstack/virtual/blob/main/docs/chat.md (the chat setup)
- library — https://github.com/tanstack/virtual/blob/main/docs/api/virtualizer.md (shouldAdjustScrollPositionOnItemSizeChange, isAtEnd, scrollToEnd, scrollToIndex, takeSnapshot, initialMeasurementsCache, initialOffset)
- ledger — _bmad-output/initiative-my-love/deferred-work.md, entry DW-727
- epic — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso.md, R1 to R5 (what the thread does today)
- epic — _bmad-output/initiative-my-love/tickets/epic-edit-a-sent-love-note/epic-edit-a-sent-love-note.md, E18-REQ-19, E18-REQ-26, E18-REQ-27, E18-REQ-35, E18-REQ-37
- test — tests/e2e/notes/love-notes-partner-edit-place.spec.ts
- test — tests/e2e/notes/love-notes-row-heights.spec.ts
- test — tests/e2e/notes/love-notes-place-keeping.spec.ts
- test — tests/e2e/notes/love-notes-back-to-reply.spec.ts
- test — tests/e2e/notes/love-notes-back-after-resize.spec.ts
- test — tests/e2e/notes/love-notes-first-frame.spec.ts
- test — tests/e2e/notes/love-notes-edit-layout.spec.ts (the DW-725 fold tests)
- test — tests/e2e/notes/love-notes-edit-keyboard.spec.ts (how a spec puts the keyboard up)
- ledger — _bmad-output/initiative-my-love/deferred-work.md, entries DW-724 and DW-725 (done in PR #615)
- rule — AGENTS.md, sections Known pitfalls (rewriting a test assertion; a new test fails with its fix reverted; no test file passes 1,000 lines) and Maintained by hand (first frame; screenshots of each changed state)

## Notes

- Decision: 2026-12-05 (owner) the half-off-the-top case is proven first and stays green through the story; the plan records its first green run before the rest of the port starts.
- Decision: 2026-12-05 (PO) the prototype is a starting point, not a template. Its own end check (`scrollHeight - clientHeight - scrollTop`) is place-keeping code of our own (INV-1); the library's `isAtEnd` replaces it. Its `overscan: 1` was chosen so the "not mounted" case keeps its premise; the builder keeps any overscan under which both cases keep their premises.
- Decision: 2026-12-05 (PO, test tooling) the `webkit` project added to `playwright.config.ts` runs only `love-notes-partner-edit-place.spec.ts`; CI passes `--project` on every command and does not run it (epic Notes). Locally a run with no `--project`, `npm run test:p1` and `npm run test:e2e` run that spec in WebKit too, which is intended: the case stays checked on WebKit. The spec uses no Chromium-only helper on its path.
- Decision: 2026-12-05 (PO) risk high: the story replaces the list under every Love Notes path, the tests that named Virtuoso and the kept place for Back; a wrong build loses the reader's place or the newest note, but no note. Check beyond the criteria: the whole `tests/e2e` suite passes in the `chromium` project, since Daily's reply and Past questions open Love Notes too.
- If no option, callback or method of the library meets a requirement, the build stops as blocked and reports what it tried; it adds no place-keeping code (epic Notes, Decision 2026-12-05).
- How the first frame is drawn is the builder's choice: today's stand-in (`ThreadStandIn.tsx`) exists because Virtuoso hides its list while placing it. If the new list needs no stand-in, it goes with its tests, each listed in the plan (INV-4); the first-frame specs decide.
- The kept place for Back changes shape: today it is Virtuoso's snapshot with the tapped note and the width (`NoteThreadPlace` in the store). The library's `takeSnapshot` with its scroll offset, or the tapped note's index, may replace it. It is never saved on the device between launches, so no old data needs converting.
- `tests/unit/stores/signOutClearsAccountState.test.ts` and `src/components/love-notes/__tests__/LoveNotes.restore.test.tsx` build a kept place and fail the typecheck once its type changes, though neither names Virtuoso. The first is 1,180 lines and exempt from the test-length hook until epic 10 splits it (DW-603); the story changes only the lines that build the place.
- The `virtuoso-scroller` test id, which the test helpers find the scroller by, and the `data-item-index` attribute Virtuoso puts on each row, which 11 places in the specs and helpers read (`love-notes-partner-edit-place.spec.ts` and `love-notes-thread.ts` among them), may stay or be renamed; the new list sets them itself, as the prototype did, and a rename changes every helper and spec in the same commit.
- Code: read 2026-12-05 at `fdfbab66`. Virtuoso is named in `MessageList.tsx` (780 lines), `LoveNoteMessage.tsx`, `NoteEditField.tsx`, `NoteEditMenu.tsx`, `ThreadStandIn.tsx` and `notesSlice.ts`; in the component tests `MessageList.entrance`, `.offlineLoadMore`, `.olderPages`, `.openAtEnd`, `.restore` and `.standIn`, `FailedNoteRemoval`, `NoteRemoval` (these eight through `__tests__/virtuosoKit.tsx`) and `ThreadStandIn`; in the store tests `notesSlice.heldImages`, `.olderPageReplies` and `.threadPlace`; and in `tests/support/helpers/first-frames.ts`, `love-notes-thread.ts` and `love-notes.ts`.
- Out, staying open in the ledger: DW-712 (follow after Back unchecked on WebKit), DW-716 (a refresh in the first fifth of a second dims once), DW-753 (a resize at the newest note) and DW-784 (Love Notes once opened away from its newest note on a device with nothing saved; the owner asked for a recheck on the new list). The retrospective checks whether the move changed them.
- Decision: 2026-12-05 (owner, after the deferred-work round after epic 15) the story gains E19-REQ-22 and E19-REQ-30. A note arriving while an edit field is open never pushes the field out of view; when that leaves the new note below the view, the "New message" button shows. How the library does it is in the epic's Notes (Evidence, 2026-12-05); if no option or method of the library meets it, the build stops as blocked.
- Decision: 2026-12-05 (owner) the new list keeps passing the note's bubble element to its edit callback: `onRequestEdit`'s third argument, declared in the list's prop type. Today `MessageList.tsx` declares two arguments in both prop types and the bubble passes only because TypeScript accepts the extra one, so dropping it raises no type error. The Copy/Edit menu follows its note by that bubble; the "DW-725" fold tests in `love-notes-edit-layout.spec.ts` catch a break.
- Assumption: 2026-12-05 (PO, from the owner's answers; epic Notes) with a field open, the thread still follows a note that fits with the whole field in view (E19-REQ-05). If the library cannot do both, the field stays in view and the button shows for that note too; the build records it in the plan and a ledger entry and does not stop.
- A person's own scroll, or their tap on "New message", may move an open field out of view; E19-REQ-17 and E19-REQ-22 bind only what the thread does by itself (epic Notes, Decision 2026-12-05).
- If the button covers the field's Save or Cancel in the new screenshots, the build files a ledger entry with the screenshot and changes no layout: the button over an open field exists today, and the epic keeps the thread's look unchanged.
- Already done in PR #615 and not rebuilt here: the open field's typed words, saving flag and error live in `NoteEditDraftProvider`, which `LoveNotes` wraps around the list (DW-724), and `NoteEditMenu` places itself again from the bubble on a scroll, a resize and a Duo fold (DW-725). The rewrite keeps both working.
- The plan declares `closes_deferred: [DW-727]`.
- Decision: 2026-12-06 (owner) E19-REQ-22 and E19-REQ-30 are withdrawn and leave this story's `covers` (epic Notes): with an edit field open the thread follows a new note as it did before the move. The lines above that name them, the 3-of-3 runs, the screenshots and the button-measuring test record what the story was built and checked against; the change that takes the two requirements back out is on pull request #629. Story 2, which the Description names, was dropped the same day, and the epic's Assumption that the Assumption above cites was removed with the two requirements.
