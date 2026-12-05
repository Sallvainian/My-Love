---
title: 'Start-up holds only the newest page of saved love-note pictures'
type: bugfix
ticket: '12'
created: '2026-12-04'
status: built
baseline_revision: '128835c0e3941c652346410803e290edd13e8985'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: true
context:
  - AGENTS.md
  - _bmad-output/backlog/bug-start-up-waits-longer-for-every-love-note-picture-saved-on-the-d.md
warnings: [oversized]
deferred: []
closes_deferred: [DW-628]
---

<intent-contract>

## Intent

**Traces:** BUG-01, BUG-02, BUG-03, BUG-04, BUG-05, BUG-06, BUG-07

**Problem:** At start-up `applySavedNotes` puts the whole saved `love-notes` copy in the thread and holds (loads into memory) the picture of every note in it before the start-up screen clears, so start-up time and memory grow with every saved picture (1,621 ms against 530 ms at 300 pictures).

**Approach:** Start-up puts only the newest page (50 notes) of the saved copy in the thread and holds only its pictures. The older saved notes wait in the store's slice, outside the thread, and join it a page at a time when the list asks for older notes (online or offline), each page's pictures held before the page joins, as server pages already are. The copy keeps writing every confirmed note, the waiting older ones included.

## Boundaries & Constraints

**Always:**
- A saved picture shows at its final size, with no loading box and no row-height change, on every way into the thread that `tests/e2e/notes/love-notes-saved-pictures.spec.ts` covers; every test in that spec passes with each of its checks kept.
- The `love-notes` copy keeps every confirmed note, older pages included: every `saveNotesCopy` writes the waiting older saved notes below the thread's confirmed notes. Offline, every saved note is still reached by scrolling up.
- Back lands where it did, a reply on an older page included; a saved page asked for before a reply's box was tapped never lands (`notesPlaceGen`), and one that no longer joins onto the thread's oldest note never lands (`notesThreadGen`).
- The message list keeps and restores its place only through Virtuoso's own settings and methods: no height or scroll code of its own (epic 14, R4 and C2).
- A picture is held only for the signed-in account; the waiting older notes belong to one `{ userId, authSessionVersion }` and are never used or saved under another; sign-out still releases every held picture; a removed note's picture is not held again.
- Every new or changed test fails with the code it covers reverted (watch it red once).

**Never:**
- No change to Photos (`photosSlice`, `photoImageCache`) or to `heldImages.ts`'s API.
- No cap or eviction of held pictures during a session, and no change to the second copy a row that fetched its own picture makes (ticket Out items; filed as new ledger entries).
- No loading box for a saved picture to make scrolling unbroken (owner declined).
- No committed timing test; the measurement script is not committed.
- Never build test web code into `dist/`; never reset or migrate the local Supabase stack (shared with a running loop); never touch `/Users/sallvain/Projects/My-Love` or the `loop/integration` branch.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| BUG-01 | Start-up with a long saved thread | Copy of 60 notes, pictures at 5 (older) and 30 (newest page) | `showSavedNotes` holds only 30's picture; thread = notes 10-59; `notesOlderSaved` true | No error expected |
| BUG-01 | Short saved thread | Copy of 3 notes | Unchanged: all 3 shown, all pictures held, `notesOlderSaved` false | No error expected |
| BUG-03 | Older saved page asked for, offline or online | Thread = newest page, older notes waiting | `fetchOlderNotes` holds the page's pictures, then prepends the page (up to 50, newest of the waiting ones); no server read made for it | Sign-out, place kept, or thread replaced during the hold: page dropped, nothing set |
| BUG-03 | Copy written while older notes wait | Any `saveNotesCopy` (server answer, send, removal) | Copy = waiting older notes + thread's confirmed notes, in order, removed notes left out | Other session: nothing written (existing guard) |
| BUG-03 | Server refresh that joins | `fetchNotes(50, {keepOlder})` full page overlapping the thread or reaching into the waiting notes (a note removed elsewhere) | Waiting notes not in the page stay waiting; those the page holds leave the waiting list; copy keeps them all | — |
| BUG-03 | Server answer that does not join | Short page, full page overlapping nothing, or `fetchNotes()` without `keepOlder` | Waiting notes dropped, as today's thread drops its older pages in these cases | — |
| BUG-03 | Removal empties the thread | Last shown note removed, older notes waiting | The next waiting page joins instead of `fetchNotes()` | Loading flag lowered as today |
| BUG-04 | Reload, Love Notes opened | Newest page with saved pictures | First frame shows each picture at its final size (unchanged) | — |

</intent-contract>

## Code Map

- `src/stores/slices/notesSlice.ts` -- `applySavedNotes` (~999): applies and holds the whole copy; split here. `saveNotesCopy` (~765): writes only the thread; add the waiting notes. `holdPicturesOf` (~874): reuse as is. `fetchNotes` (~1442): the `keepOlder` `olderKept` block (~1560) must compute its overlap over waiting-plus-thread. `fetchOlderNotes` (~1690): returns early on `notesIsLoading`/`!notesHasMore`/`knownOffline()`; the saved branch goes before those; copy its server-page pattern (`Promise.all([readReplyDaysOf, holdPicturesOf])`, `threadGen`/`placeGen` re-check, `notesThreadGen += 1` on prepend). `removeNote` refill (~2640). Module doc comment (Persistence, Note images bullets) must describe the new behaviour. `notesThreadGen`, `notesPlaceGen`, `isFresh`, `ownsSession` are the existing guards to reuse.
- `src/stores/slices/authSlice.ts` (~193) -- `signedOutState()` notes block: add the new state field.
- `src/components/love-notes/MessageList.tsx` (~412-433) -- `askForOlderNotes` gates on `isOnline`; offline it must still ask while saved older notes wait. Leave every other condition (`hasShownEnd`, `!isLoading`, `olderAskedFrom`, `askWhenLoaded`, back-online ask) as is.
- `src/components/love-notes/LoveNotes.tsx` (~329) and `src/hooks/useLoveNotes.ts` -- pass the new flag down to `MessageList`.
- `src/services/heldImages.ts` -- read-only: `HOLD_TIMEOUT_MS` 2 s per batch.
- `src/stores/slices/settingsSlice.ts` (~163) -- read-only: `initializeApp` awaits `showSavedNotes`.
- `src/config/images.ts:85` -- `NOTES_CONFIG.PAGE_SIZE` = 50, the page.
- `tests/unit/stores/notesSlice.heldImages.test.ts` + `tests/unit/stores/notesSliceCopyFixture.ts` -- BUG-01 unit tests go here (fake `heldImages`, `openHold`, `savedCopies`, `row`, `stateIds`).
- `src/components/love-notes/__tests__/MessageList.offlineLoadMore.test.tsx` -- the offline-ask tests; add the saved-older case.
- `tests/e2e/notes/love-notes-saved-pictures.spec.ts` -- 60-note fixture, pictures at 4/20/55; `prime`, `scrollThroughPictures`, `atThreadTop`, `expectPicturesShownAtOnce`. Its "reload with the reads aborted, then offline, then scrolled offline" test is BUG-03's offline proof.
- `tests/e2e/notes/love-notes-back-to-reply.spec.ts`, `tests/e2e/notes/love-notes-first-frame.spec.ts`, `tests/e2e/offline/love-notes-offline-copy.spec.ts` -- must stay green.
- `_bmad-output/initiative-my-love/deferred-work.md` -- DW-628 to close; next free id DW-751 (DW-723 to DW-750 are taken by epic 18's run and main).

## Tasks & Acceptance

**Execution:**
- [x] `src/stores/slices/notesSlice.ts` -- add the waiting-older-notes state (Design Notes), split in `applySavedNotes`, include it in `saveNotesCopy`, reconcile it in `fetchNotes`, add the saved branch to `fetchOlderNotes` and the `removeNote` refill, add `notesOlderSaved` to the slice interface and initial state, update the doc comments -- the fix.
- [x] `src/stores/slices/authSlice.ts` -- `notesOlderSaved: false` in `signedOutState()` -- account-scoped field rule.
- [x] `src/components/love-notes/MessageList.tsx`, `LoveNotes.tsx`, `src/hooks/useLoveNotes.ts` -- new optional prop (e.g. `olderSaved`); `askForOlderNotes` asks when `isOnline || olderSaved` -- offline scrolling still reaches every saved note.
- [x] `tests/unit/stores/notesSlice.heldImages.test.ts` -- BUG-01 test (copy of 60 notes, a picture each side of the page edge: only the newest-page picture is asked of the hold, thread is the newest 50), plus unit tests for each matrix row above (saved page held before it joins, offline, no server read; dropped on sign-out/place kept/thread replaced during its hold; copy keeps waiting notes after a server answer and after a removal; join/no-join reconciliation; removal refill). Split into a new `notesSlice.savedOlderPages.test.ts` if the file would pass 1,000 lines.
- [x] `src/components/love-notes/__tests__/MessageList.offlineLoadMore.test.tsx` -- offline with `olderSaved` asks; offline without it still asks nothing.
- [x] `tests/e2e/notes/love-notes-saved-pictures.spec.ts` -- new test "[P0] a reload online, then scrolled up to the older page's picture": prime, reload, wait for the opening to settle and `notesIsLoading` false, check (premise) the store does not hold note 0, record frames, `scrollThroughPictures`, `expectPicturesShownAtOnce` for a, b, c. Update the header comment's list.
- [x] Red checks -- with the older-page hold removed from the saved branch (one-page start-up kept), watch the new e2e test and the existing offline-scroll test fail; with `applySavedNotes` reverted to the whole copy, watch the BUG-01 unit test fail; record both in Implementation Notes.
- [x] Measurement (BUG-02, BUG-06) -- uncommitted script in the scratchpad (Design Notes); record medians at 20, 50, 100, 300 and memory at 300 (and with nothing saved) in Implementation Notes.
- [x] `_bmad-output/initiative-my-love/deferred-work.md` -- DW-628 `status: done 2026-12-04` + `resolution:` (what changed, the measured medians); append DW-751 (held pictures are never let go during a session, no cap) and DW-752 (a row that fetched its own picture makes a second blob URL for the same blob), each severity low, origin this build, location, reason from DW-628.

**Acceptance Criteria:**
- BUG-01: WHEN the app starts with saved picture notes older than the newest 50 saved notes, start-up shall hold no picture of those older notes.
- BUG-02: WHEN the measurement runs on this build with 300 saved pictures, the median reload time shall be within 100 ms of the median with 50.
- BUG-03: WHEN an older-page note with a picture saved on the device comes into view (online or offline), its first frame shall show the picture at its final size.
- BUG-04: WHEN Love Notes opens after a reload, the first frame shall show each newest-page picture note's saved picture at its final size.
- BUG-05: WHEN the test suite runs, the tests for BUG-01 and BUG-03 shall fail without the code they cover and pass with it.
- BUG-06: WHEN the fix is built, this plan shall record the medians at 20, 50, 100 and 300 pictures and the memory at 300.
- BUG-07: Not applicable: today's medians are 1,621 ms at 300 against 702 at 100 (ticket Notes), so the condition is false.

## Implementation Notes

- Built as the Design Notes say: `savedOlder` (closure, one session) plus `notesOlderSaved` (store flag), both set only through `waitingOlder`, so they never disagree; `joinSavedPage` does the saved join for `fetchOlderNotes` (before its loading/hasMore/offline guards) and for the `removeNote` refill; one join at a time (`savedJoin`); it lands only while the session, `notesThreadGen`, `notesPlaceGen` and the waiting object are unchanged. `setNotes` drops the waiting notes too (a replaced thread). `signedOutState()` and the sign-out suite's `EXPECTED_RESET` list gain `notesOlderSaved`.
- Unit tests: `tests/unit/stores/notesSlice.heldImages.test.ts` (now 586 lines, so no split): BUG-01 "holds only the newest page's pictures when the copy is longer than a page", the short-copy case added to the existing first test, and the "saved notes older than the newest page" block, one test per matrix row. `MessageList.offlineLoadMore.test.tsx`: offline with `olderSaved` asks; offline without it asks nothing.
- Red checks, each revert applied to the source alone and the tests run, then restored: `applySavedNotes` back to the whole copy fails BUG-01 and 13 more of the new store tests; the saved join without its hold fails 7 (the offline join, the online join, the three drops, the kept place, the removal refill); `saveNotesCopy` without the waiting notes fails 3; the reconcile over the thread only fails 2; the removal refill back to `fetchNotes()` fails 1; `fetchOlderNotes` without the saved branch fails 7; non-joining answers that keep the waiting notes fail the 3 "does not join" tests; the join's four guards removed fail the 4 drop tests; the list asking only online fails the new `olderSaved` test.
- E2E red checks (`love-notes-saved-pictures.spec.ts`): with the saved join's hold removed and the one-page start-up kept, "a reload with the reads aborted, then offline, then scrolled offline" failed ("pic-a" shows loading, then changed height 253 to 317), as planned. The new online test, first written as the plan specified, passed under that revert: online, the Love Notes mount fetch (`fetchNotes()` without `keepOlder`) drops the waiting notes (matrix row "Server answer that does not join"), so its scroll took the server path. After review it became "a reload online with the reads failing, then scrolled up to the older page's picture": the thread reads are aborted before the reload so the opening fetches fail, the device stays online, and its premises are `navigator.onLine` true with no network status label, `notesOlderSaved` true and note 0 not in the store. Watched green, then red with the saved join's hold removed (one-page start-up kept: "pic-a" shows loading at frame 60, then changed height 253 to 317), then green with it back.
- Review fixes: a pending saved join is reused only by the same `{ userId, authSessionVersion }`, and its `finally` clears `savedJoin` only while it is still that join; the join lands when, after its awaits, the session's waiting notes still end with the page's notes (ids compared), taking the rest from that current list, so a keepOlder refresh that leaves them unchanged no longer drops it (new unit test "a refresh that leaves the waiting notes as they were, landing while a page is held, lets the page join", red with the old identity check); the removal refill lowers `notesIsLoading` only while the session and the removal's `notesLoadTicket` still own it.
- Screenshots opened: `first-picture-reload-scroll.png` (new test) and `first-picture-offline-scroll.png`, both under `test-results/`, show picture b at full size above notes 21-29; no layout change in this ticket.
- Measurement (BUG-02, BUG-06), uncommitted script `/private/tmp/claude-501/s/926257377184/scratchpad/perf12/perf.mjs`: `npx vite build --mode test` into the scratchpad with the local stack's re-signed publishable key (as `playwright.config.ts` sets it for the dev server), served by `vite preview --mode test`; a couple created for the run at `example.test`, linked as global setup links pool pairs, N picture notes on the server and in the copy, each with the same 2048x1536 JPEG (445 KB) in the image cache; headless Chromium in a persistent profile, CPU slowed 4x, on Home, 3 warm-ups then 30 reloads per N, timed from navigation start to the first animation frame with `nav-dock` visible and `app-data-loading-screen` gone. Medians: 20 pictures 161 ms (149-205), 50: 188 ms (174-221), 100: 188 ms (178-225), 300: 185 ms (178-213). BUG-02: 300 is 3 ms under 50. Memory (renderer RSS by `ps`, fresh browser, after start-up on Home): about 177 MB with 300 saved, about 187 MB with nothing saved (that profile's first start, which then reads the server's newest page). Sanity build with only the one-page start-up reverted, same script, 15 reloads: 191 ms at 50 and 440 ms at 300, about 301 MB at 300, so the method sees the hold. The couple's rows and users were deleted after each run (0 users left). Limits as the ticket's: desktop Chromium on the owner's Mac, not Safari or the iPhone app; other sessions on the Mac may have been running.
- After the review fixes, the dev server's type checker (`vite-plugin-checker`) reported TS2454 at `joinSavedPage`'s `finally` (`join` read inside its own initializer), and its overlay blocked taps in 12 Love Notes e2e tests; the earlier `npm run typecheck` checks had been read through a pipe whose exit code was `tail`'s. Fixed by making the pending-join entry before the page starts and comparing the entry in `finally`; `npx tsc -p tsconfig.app.json --noEmit` is clean.
- Verification: `npm ci`, `npm run typecheck` (exit 0), `npm run lint` (exit 0), `npm run test:unit` (359 files, 6,781 tests passed), the four named Playwright specs (47 passed), `npx playwright test tests/e2e/notes` (125 passed).

## Plan Change Log

- 2026-12-04 (review): the new online e2e test now aborts the thread reads before its reload, so it reaches the saved branch online; the entry below records why the first version could not.
- 2026-12-04 (build): the red check "with the older-page hold removed from the saved branch, watch the new e2e test fail" cannot hold as written. The new online test waits for the opening to settle, and the matrix makes the mount fetch (`fetchNotes()` without `keepOlder`) drop the waiting notes, so online the older page comes from the server's `fetchOlderNotes` path, and the saved branch is used online only when the reader reaches the top before the mount fetch answers. The test was kept as specified; its red was watched with the server page's hold removed instead. The offline test is the saved branch's end-to-end proof, and the saved branch's online use is proven in the unit test "online, the waiting notes join a page at a time before the server is asked".

## Review Triage Log

### 2026-12-04 — Review pass
- verdicts: 4 findings — high 0, medium 2, low 2, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` The new online e2e test passes with the whole fix reverted: Love Notes' opening fetch (no `keepOlder`) drops the waiting notes, so its scroll takes the server path the "older page from the server" test already covers (BUG-05, AGENTS.md red-test rule) — confirmed from `LoveNotes.tsx:65` (`useLoveNotes(true, restoreFrom !== null)`) and the matrix's no-join row; fixed: the test aborts the thread reads before its reload and stays online, premises `notesOlderSaved` true and note 0 absent, renamed "a reload online with the reads failing, then scrolled up to the older page's picture"; watched red with the saved join's hold removed and green with it back.
  - `[low]` `[patch]` A pending saved join is handed to a later ask from another session (sign-out then sign-in during the hold), which then loads nothing until the reader scrolls away — confirmed: `savedJoin` carried no session; fixed: the join is keyed by `{ userId, authSessionVersion }` and its `finally` clears only its own entry (applied under the owner's fix-every-finding rule rather than deferred).
  - `[low]` `[patch]` Any keepOlder refresh landing during a saved join's hold drops the page, because `waitingOlder` always makes a new object and the join compared identity; the list's `olderAskedFrom` then blocks a re-ask — confirmed; fixed: the join lands when the session's current waiting notes still end with the page's ids, rest taken from that list; new unit test, red with the identity check.
  - `[medium]` `[patch]` The `removeNote` refill lowers `notesIsLoading` after awaiting the join with no session re-check (AGENTS.md Known pitfalls) and no `notesLoadTicket` check, so a load raised meanwhile loses its spinner — confirmed; fixed: lowered only while `ownsSession` holds and `notesLoadTicket` is still the removal's.

## Design Notes

**State.** A per-slice closure, like `notesFreshFor`: `let savedOlder: { userId; authSessionVersion; notes: LoveNote[] } | null` (chat order, oldest first), read only through a helper that checks the session (`savedOlderOf(userId, version)`), plus a store boolean `notesOlderSaved` mirroring "non-empty for the signed-in session" for the list. Set them together in one helper so they never disagree.

**Start-up (`applySavedNotes`).** `visible = saved` minus pending removals; `shown = visible.slice(-NOTES_PAGE_SIZE)`; `older = visible.slice(0, visible.length - shown.length)`. Hold `holdPicturesOf(shown, …)` only; after the existing re-checks set `notes: shown`, `notesHasMore` as today (`saved.length >= NOTES_PAGE_SIZE`), and the waiting list = `older`.

**Joining a saved page (`fetchOlderNotes`, first thing, before the loading/hasMore/offline guards).** If waiting notes exist for this session and no saved join is in flight: take `threadGen`/`placeGen` and the waiting object; `page = waiting.notes.slice(-limit)`; await `Promise.all([readReplyDaysOf(page), holdPicturesOf(page)])` (`readReplyDaysOf` makes no read offline); then if the session, `notesThreadGen`, `notesPlaceGen` and the waiting object are all unchanged, prepend the page (minus pending removals, reply days applied), set the waiting list to the rest, `notesThreadGen += 1`, and `saveNotesCopy` only if a reply day was filled in. It does not raise `notesIsLoading` (a local page must not flash the spinner over saved data); an in-flight flag stops a second join. When nothing waits, the existing server path runs unchanged.

**`saveNotesCopy`.** `[...savedOlderOf(userId, version)?.notes ?? [], ...get().notes.filter(isConfirmedNote)].map(toSavedNote)`, pending removals left out.

**`fetchNotes` reconcile.** In the `keepOlder && rows.length === limit` block, find `firstOverlap` over `[...waiting, ...current]`; `olderKeptAll = joined.slice(0, firstOverlap)` filtered as today; the part from `waiting` stays waiting, the part from `current` is `olderKept` as today; `hasMore` uses `olderKeptAll.length`. Every other outcome (short page, no overlap, no `keepOlder`) drops the waiting list, matching how today's thread loses its older pages there. Set the waiting list in the same synchronous run as the `set({ notes })`.

**`removeNote` refill.** When the thread is empty and notes wait, join the next saved page instead of `fetchNotes()`, then lower the flag as `willEmptyWindow` does today.

**Measurement (BUG-02/06), uncommitted, in the scratchpad.** Build with `npx vite build --mode test --outDir <scratchpad>/perf-dist --emptyOutDir` (`.env.test`, local stack, never `dist/`) and serve it with `npx vite preview --mode test --outDir <same> --port <free port>`. Seed a dedicated couple you create for this run with the local service-role key (addresses at `example.test`, linked the way `tests/support` links pool pairs; never the pool pairs a Playwright run may be using), N picture notes, and write the image cache and the `love-notes` copy straight into IndexedDB in the app's own formats (`tests/support/helpers/indexed-db.ts`, `local-copy.ts`; one 2048x1536 JPEG of about 450 KB reused under N paths is fine). Headless Chromium, CDP `Emulation.setCPUThrottlingRate` 4, on Home: 3 warm-ups then 30 reloads per N in 20/50/100/300, each timed from navigation start to the first animation frame with `nav-dock` visible and the start-up screen gone. Memory: renderer RSS from `ps` in a fresh browser after start-up on Home, 300 saved against nothing saved. Delete the couple's rows and users afterwards.

## Verification

Run every command from the project root, `/Users/sallvain/Projects/My-Love-worktrees/bug-12`.

**Commands:**
- `npm ci` (the worktree has no `node_modules`) -- expected: installs.
- `npm run typecheck` -- expected: exit 0.
- `npm run lint` -- expected: exit 0.
- `npm run test:unit` -- expected: all pass.
- `npx playwright test tests/e2e/notes/love-notes-saved-pictures.spec.ts tests/e2e/notes/love-notes-back-to-reply.spec.ts tests/e2e/notes/love-notes-first-frame.spec.ts tests/e2e/offline/love-notes-offline-copy.spec.ts` (local stack already running; do not start, reset or migrate it) -- expected: all pass.
- `npx playwright test tests/e2e/notes` -- expected: all pass (other Love Notes specs touch the same store paths).

## Corrections

- 2026-12-04: the e2e task above names the new test "[P0] a reload online, then scrolled up to the older page's picture" and says it waits for the opening to settle; the committed test is "[P0] a reload online with the reads failing, then scrolled up to the older page's picture" and aborts the thread reads before the reload (an online opening fetch drops the waiting notes, so the plan's version could not fail without the fix).
- 2026-12-04: the Auto Run Result says the session-keyed join reuse has no unit test of its own; PR #596's second review added one ("a join left from an earlier sign-in is neither handed to the next one nor lets it start a second"), watched red with `savedJoinFor`'s session check removed and with the join's `finally` always clearing, green with both back.

## Auto Run Result

Status: built

**Summary:** Start-up now puts only the newest page (50 notes) of the saved love-notes thread in the thread and holds only that page's pictures. The older saved notes wait in the notes store for the signed-in session and join the thread a page at a time when the list asks for older notes, online or offline, with no server read; each page's pictures are held before it joins. The saved copy still keeps every confirmed note. Measured median reload: 161 ms at 20 saved pictures, 188 at 50, 188 at 100, 185 at 300 (was 1,621 at 300); renderer memory about 177 MB at 300 (was about 480-490 MB).

**Files changed:**
- `src/stores/slices/notesSlice.ts` -- one-page start-up, waiting older notes (`savedOlder`/`notesOlderSaved`), `joinSavedPage`, copy writes include waiting notes, `fetchNotes` reconcile, removal refill, doc comments.
- `src/stores/slices/authSlice.ts` -- `notesOlderSaved` reset on sign-out.
- `src/components/love-notes/MessageList.tsx`, `LoveNotes.tsx`, `src/hooks/useLoveNotes.ts` -- `olderSaved` prop; the list asks offline while saved notes wait.
- `tests/unit/stores/notesSlice.heldImages.test.ts` -- BUG-01 test and one test per matrix row, plus the review's refresh-during-hold test.
- `src/components/love-notes/__tests__/MessageList.offlineLoadMore.test.tsx` -- offline ask with and without saved older notes.
- `tests/unit/stores/signOutClearsAccountState.test.ts` -- the new field in the reset list (3 lines; the file was already over 1,000 lines and excluded until DW-603).
- `tests/e2e/notes/love-notes-saved-pictures.spec.ts` -- new BUG-03 online test.
- `_bmad-output/initiative-my-love/deferred-work.md` -- DW-628 done; DW-751 and DW-752 added for the ticket's two Out items.

**Review findings:** 4 findings, all patched (2 medium, 2 low); none deferred, none rejected. See Review Triage Log.

**Follow-up review recommendation:** true -- two medium entries were patched. Unverified risk: the review fixes reworked the saved join's concurrency (session-keyed reuse, tail-match landing), and the session-keyed reuse has no unit test of its own.

**Verification:** `npm run typecheck` exit 0; `npm run lint` exit 0; `npm run test:unit` exit 0; `npx playwright test tests/e2e/notes tests/e2e/offline/love-notes-offline-copy.spec.ts` 127 passed (after the TS2454 fix; an earlier run had 12 failures caused only by the checker overlay). Red checks recorded in Implementation Notes.

**Residual risks:** Online, the saved older notes are used only until Love Notes' opening fetch answers (it drops them, as today's opening fetch drops the thread's older pages and cuts the copy to the newest page); measurements are desktop Chromium only. Built before epic 18's stories, against the ticket's note that it follows story 18.6, at the dispatcher's direction: expect merge conflicts in `notesSlice.ts` and the Love Notes specs with epic 18.
