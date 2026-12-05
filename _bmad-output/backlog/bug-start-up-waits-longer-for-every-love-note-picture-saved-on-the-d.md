---
id: 12
type: bug
title: "Start-up waits longer for every love-note picture saved on the device"
parent:
covers: []
after: []
refined: true
hitl: false
risk: medium
severity: P3
---

# Start-up waits longer for every love-note picture saved on the device

## Description

When the app starts, it loads every love-note picture saved on the device into memory and waits for all of them before the start-up screen clears. The wait and the memory grow with the thread: about 0.015 s at 20 saved pictures, 0.33 s at 100 and 1.09 s at 300, and about 300 MB more memory at 300 (measured 2026-12-04). Start-up must wait only for the pictures of the newest page of notes (a page is 50 notes), and an older note's saved picture must still show at its final size the first time the note is on screen.

## Reproduction

Measured on 2026-12-04 on main at `3e2c7f1f` (ledger DW-628 and DW-633).

1. Make a production-optimised build of the app that points at the local Supabase stack, outside `dist/`, and a second one in which start-up does not wait for the saved note pictures. Never seed the couple's real thread.
2. Sign in on a linked couple whose saved thread holds N picture notes, each a 2048x1536 JPEG of about 450 KB, with every picture in the device's image cache. Use N = 20, 100 and 300.
3. In headless desktop Chromium with the CPU slowed 4x, reload on Home 30 times after 3 warm-ups. Time each reload from the start of navigation to the first frame with the dock on screen and the start-up screen gone.
4. Read the renderer's resident memory with `ps`, in a fresh browser, after start-up on Home with 300 pictures saved, and with nothing saved.

Actual, median with the wait against without it: 299 against 284 ms at 20 pictures, 702 against 376 ms at 100, 1,621 against 530 ms at 300. At 300 the wait itself ran 1,458 ms at the median and 1,637 ms at most, of a 2 s cap. Memory was about 480 to 490 MB at 300 pictures against about 183 MB with nothing saved.

Expected: the wait does not grow with the number of saved pictures past the newest page of notes.

Limits of the measurement: desktop Chromium on the owner's Mac, not Safari or the iPhone app. Pictures decoded for drawing are not in the memory figure, as Home draws none. UNVERIFIED: whether the CPU slowdown also slows the device reads and picture loads that run off the main thread. The ledger does not name the reload's screen or the stack the builds pointed at; Home is read from its "as Home draws none".

## Cause Hypothesis

The copy of the thread saved on the device keeps every confirmed note, older pages included. At start-up the app holds the picture of every note in that copy in memory before it shows the thread, and start-up waits for those loads, up to 2 s. Nothing lets go of a held picture before sign-out, except the removal of its note. The same wait for Photos holds only the first page of 20 and costs about 0.01 s (DW-633, closed).

## Acceptance Criteria

- **BUG-01 — Start-up holds one page:** WHEN the app starts with saved picture notes older than the newest 50 saved notes, start-up shall hold no picture of those older notes.
- **BUG-02 — The wait stops growing:** WHEN the reproduction runs on the fix with 300 saved pictures, the median reload time shall be within 100 ms of the median with 50.
- **BUG-03 — Older pictures on their first frame:** WHEN an older-page note with a picture saved on the device comes into view, its first frame shall show the picture at its final size.
- **BUG-04 — Newest page unchanged:** WHEN Love Notes opens after a reload, the first frame shall show each newest-page picture note's saved picture at its final size.
- **BUG-05 — Regression tests:** WHEN the test suite runs, the tests for BUG-01 and BUG-03 shall fail without the code they cover and pass with it.
- **BUG-06 — Measurement recorded:** WHEN the fix is built, the plan shall record the reproduction's medians at 20, 50, 100 and 300 pictures and the memory at 300.
- **BUG-07 — No-change proof:** IF current code's medians at 300 and 50 pictures are within 100 ms, THEN the implementer shall record proof in `Notes` (superseding `BUG-01`, `BUG-02`, `BUG-05`).

## Boundaries

- Must not change: a saved picture shows at its final size, with no loading box and no change of the row's height, on every way into the thread that the saved-pictures spec covers (scrolling, the dock, Back from Daily and from Past questions, a reload online and offline, an older page from the server); every test in that spec passes with each of its checks kept.
- Must not change: where Back lands in the thread, a reply on an older page included.
- Must not change: the saved copy of the thread keeps every confirmed note, older pages included, and offline every saved note is still reached by scrolling up.
- Must not change: the message list keeps and restores its place only through Virtuoso's own settings and methods, with no height or scroll code of its own (epic 14, R4 and C2).
- Must not change: a picture is shown only for the signed-in account, sign-out lets go of every held picture, and a removed note's picture is let go and not held again.
- Must not change: Photos, whose start-up wait is measured and closed (DW-633).
- Out: letting go of held pictures during a session (a cap on how many are held), and the second copy made by a row that fetched its own picture. DW-628 names both.

## References

- parent — none
- ledger — _bmad-output/initiative-my-love/deferred-work.md, entries DW-628 and DW-633 (the measurement and its method)
- bug — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/tickets/bug-a-love-note-s-picture-shows-a-spinner-box-and-changes-the-row-s.md (story 15.2, which added the hold; its criterion 1 is BUG-03 and BUG-04 here)
- epic — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso.md, R4 and C2
- test — tests/e2e/notes/love-notes-saved-pictures.spec.ts
- test — tests/e2e/notes/love-notes-back-to-reply.spec.ts (Back to a reply on an older page)
- test — tests/e2e/notes/love-notes-first-frame.spec.ts
- test — tests/e2e/offline/love-notes-offline-copy.spec.ts
- test — tests/unit/stores/notesSlice.heldImages.test.ts
- rule — AGENTS.md, section Maintained by hand (saved data on the first frame; the start-up screen stays until the saved data is read)
- rule — AGENTS.md, section Known pitfalls (a new test fails with its fix reverted; never leave a test build in `dist/`)

## Notes

- Decision: 2026-12-04 (owner) filed from the deferred-work round as a backlog bug, kept out of epic 18. The shape of the fix is the one the ledger entry suggests: at start-up hold only the newest page of note pictures, and hold older ones as their page is drawn.
- Decision: 2026-12-04 (PO) risk medium, as story 15.2 had: the fix changes when saved pictures are held, and a wrong build shows loading boxes, changes row heights and so moves where Back lands; no note is lost. Severity P3: nothing fails, and start-up is slower only for a thread with many saved pictures.
- Decision: 2026-12-04 (PO; accepted by the owner the same day) the 100 ms in BUG-02 and BUG-07 is the pass mark. It sits between the run's noise and the smallest wrong build: the ledger's medians of 30 reloads differ by 12 to 15 ms between builds at 20 pictures, single reloads of one build ranged over 59 ms (273 to 332), and medians without the wait still grow from 376 ms at 100 pictures to 530 ms at 300 while every picture is loaded at start-up. UNVERIFIED: how much of that growth is the longer saved thread and not the picture loads; 50 pictures has not been measured.
- BUG-07's condition is already known false on today's code: 1,621 ms at 300 pictures against 702 ms at 100. Today's code needs no run at 50.
- Decision: 2026-12-04 (owner) the build closes DW-628 (`closes_deferred: [DW-628]` in its plan) and adds a new ledger entry for each of the two Out items that still holds, so neither is lost with the entry.
- BUG-02 and BUG-06 are a measuring run of the fix's build alone, recorded in the plan, not a committed test: a timing check in the test suite would fail by chance. The run adds 50 pictures, which the 2026-12-04 run did not measure, and needs no second build without the wait. No script from that run is in the repo; the builder writes one and does not commit it. BUG-01 is the committed proof that start-up holds one page only.
- The saved-pictures spec's thread is already longer than a page: 60 notes, the newest page notes 10 to 59, pictures at 4 (the older page), 20 and 55. Its test "a reload with the reads aborted, then offline, then scrolled offline" is BUG-03's proof offline: it passes on today's code and is watched failing with the fix's hold of older pictures removed and its one-page start-up kept. BUG-03 adds one new test, watched failing the same way: a reload online, then a scroll up to the picture at 4. BUG-01's test is new, in the notes store's held-pictures unit test: a saved thread longer than a page with a picture on each side of the page's edge; it fails on today's code.
- Decision: 2026-12-04 (owner) never a loading box for a picture saved on the device (BUG-03 as written). To show none, an older saved note's picture has to be held before the note joins the thread, so older saved notes may join a page (50 notes) at a time, as pages from the server do, and on a very fast scroll up the thread may stop for a moment at a page's edge, offline too. Declined: unbroken scrolling with a loading box showing when a very fast scroll outruns the hold.
- Read 2026-12-04: a row decides on its first draw whether it has a held picture (`LoveNoteMessage.tsx`), and the hold is a device read and a picture load that finish later (`heldImages.ts`), so a hold started when a row is already drawn is too late. If older saved notes are kept out of the thread, the first server answer must not rewrite the saved copy without them (`saveNotesCopy` saves the thread's confirmed notes).
- Decision: 2026-12-04 (PO; accepted by the owner the same day) built after story 18.6, the last story of epic 18: epic 18's stories change the same files (the notes store and the message list) and the Love Notes specs. The ticket tool cannot make a backlog ticket wait on an epic's story, so `after` is empty and this line carries the order.
- Code, read 2026-12-04 at `ccf8a501`: `applySavedNotes` and `holdPicturesOf` in `src/stores/slices/notesSlice.ts` hold the whole saved copy; `saveNotesCopy` writes every confirmed note; `initializeApp` in `src/stores/slices/settingsSlice.ts` awaits `showSavedNotes`; `src/services/heldImages.ts` holds the pictures and caps one batch's wait at `HOLD_TIMEOUT_MS` (2 s).
- Decision: 2026-12-04 (owner) acceptance criteria approved.
