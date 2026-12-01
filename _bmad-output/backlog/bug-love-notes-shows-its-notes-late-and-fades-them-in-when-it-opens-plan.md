---
title: 'Love Notes shows its notes at once, with no fade, whenever it opens'
type: bugfix
ticket: '9'
created: '2026-11-30'
status: built
baseline_revision: '749bdcb67fa4a4697d128fce314b41ce135de952'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 1
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** Opening Love Notes (dock, Back from a reply's question, reload) plays every note's fade-and-rise, and can show a spinner or an empty list first: the list marks every note it mounts with as new, the view's code is fetched behind a full-screen spinner the first time, and after a reload the saved thread is read after the first draw.

**Approach:** The list starts with no note marked new, so only notes that arrive after it appears play their entrance; Love Notes' code ships with the app instead of being fetched on first open; and the app's start-up reads the saved thread into the store before it ends, as it already does for the saved messages.

## Boundaries & Constraints

**Always:** Every acceptance criterion of ticket 9 (1–7) holds. A note that arrives after the list appears (realtime, a send, or the refresh the opening starts, which is how a note received on Daily or Past questions reaches Back) plays its entrance and, when the reader is scrolled up, shows the New message button, as today. The saved copy is applied only when the store's thread is empty, with the same identity and `isFresh` checks `fetchNotes` uses now. Start-up never waits on the network for notes.

**Decisions (owner, 2026-11-30):** Love Notes' code is downloaded with the rest of the app, not separately; the build reports the measured size increase. A note that reaches the thread after it shows (from the opening's own refresh on the dock, after a reload, or on Back) fades in; every saved note shows at once with no fade.

**Decisions (owner, 2026-11-30, second round):** The ~170 ms hidden list on every opening is fixed in this bug, not deferred. Try in order, never patching react-virtuoso: (a) flip the list so the newest note is index 0, so no initialTopMostItemIndex jump is needed (Virtuoso hides the list only for a non-top start, `dist/index.mjs` ~1233 and 2595); (b) draw the last screenful of notes as a plain list until Virtuoso is positioned, then swap with no visible change. Either must keep Back's saved place (story 14.2) and older notes loading on scroll-up. If neither works, stop and report why before touching the library. Also: remove the older-notes spinner flash; start the partner's and own names from the saved names (`partner.displayName`, `ownProfile.displayName`, `userEmail` prefix as fallback) instead of "Partner"/"You", and reserve the "Connected" line's space so it appearing moves nothing. First-frame tests: on every way in (dock, Back, reload), the first frame after the tap shows the saved notes and the partner's name: no spinner, no fade, no "Partner", no empty thread.

**Never:** No change to where Love Notes opens (newest note; the tapped reply on Back, story 14.2), how the thread looks, the older-page spinner at the top, or the no-fade landing of an older page. No hand-written scroll or height code in `MessageList` (epic 14 rule D1: library problems only through Virtuoso's own props, else stop and ask). Not in scope: Back landing a page too high while older notes load (backlog bug 10), the 120 px header (DW-624), the start-up screen itself, and Love Notes' spinner when nothing is saved on the device.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Dock, first time and later | signed in, saved copy present, on Home | first Love Notes frame shows the newest notes, opacity 1, no spinner | — |
| Back from Daily / Past questions | reply tapped, Back pressed | tapped reply and its neighbours shown at once, no fade | — |
| Back, note arrived while away | partner note sent while on Daily | that note fades in after the refresh, New message button shows; others do not fade | — |
| Reload online / reads aborted | on /notes, saved copy present | after start-up, notes shown at once, no spinner, no fade | failed read keeps the saved notes, no banner |
| No saved copy (first sign-in) | empty thread, server read pending | Love Notes' own spinner until the server answers (unchanged) | unchanged |
| Note arrives / is sent while open | list on screen | only that note fades in | — |
| Scroll through loaded notes / older page | list on screen | rows come into view with no fade | — |

</frozen-after-approval>

## Code Map

- `src/components/love-notes/MessageList.tsx` -- `thread` state initialiser (`keys: new Set(notes.map(rowKeyOf))`, ~line 303) marks every mounted note as entering; later changes already mark only `arrived` notes (`compareNotes`). Header spinner shows on any `isLoading`, but `showBeginning` wins on a short thread, and a long one opens far below it.
- `src/components/love-notes/LoveNoteMessage.tsx:309` -- `initial={animateEntrance ? { opacity: 0, y: 10 } : false}`; do not change.
- `src/App.tsx:79-81, 1061-1079` -- `LoveNotes = lazy(...)` inside the shared `<Suspense fallback={<LoadingSpinner />}>` (full-screen spinner). Other views stay lazy.
- `src/stores/slices/notesSlice.ts:1166-1189` -- copy step of `fetchNotes` (read `love-notes` copy, apply when `notes.length === 0` and not fresh, set `notesHasMore`, `hasMoreFromServerFor = null`, `notesThreadGen += 1`); extract into one closure helper used by `fetchNotes` and a new action `showSavedNotes()`.
- `src/stores/slices/settingsSlice.ts:65` `initializeApp` -- holds `isLoading` (the "Loading your data..." start-up screen) and already awaits `readMessageData(requestedBy)` behind `stillCurrent()`; add `showSavedNotes()` beside it, in parallel, before `setLoading(false)`.
- Tests to reuse: `src/components/love-notes/__tests__/MessageList.entrance.test.tsx` (kit stand-in; first case asserts the current fade and must flip), `MessageList.restore.test.tsx`, `virtuosoKit.tsx`; `tests/unit/stores/settingsSlice.initializeApp.test.ts`; e2e `tests/e2e/notes/love-notes-back-to-reply.spec.ts` (test e, "arrived while away", line 374, and its `e0c078a1` wait for the entrance), `tests/support/helpers/love-notes-thread.ts` (`seedThread`, `frames`, `forgetSavedThread`), `love-notes.ts` (`openNotes`, `boxOn`), `abort-reads.ts`, `offline.ts`, `local-copy.ts`, `reads.ts` (`LOVE_NOTES_READ`), and the offline-reload recipe in `love-notes-reply-open.spec.ts`'s header.

## Tasks & Acceptance

**Execution:**
- [x] `tests/support/helpers/first-frames.ts` (new) -- an init script that records every animation frame from a mark: Love Notes view present, note rows intersecting the viewport, any such row with computed opacity < 1 or a non-identity transform, any spinner or loading screen visible; plus an assertion helper that fails on a frame that is neither the previous screen nor Love Notes with visible, settled notes (start-up screens allowed only for a reload) -- the measuring tool AC 7 needs.
- [x] `tests/e2e/notes/love-notes-first-frame.spec.ts` (new) -- one test per way in (dock first time and later, Back from Daily, Back from Past questions, reload online, reload with `LOVE_NOTES_READ` aborted then offline), each saving a `page.screenshot()` into `test-results/` as Love Notes first appears; plus AC 5 (a note arriving and one sent fade, the rest do not) and AC 6 (scrolling and an older page, no fade). Run red on the baseline first.
- [x] `tests/e2e/notes/love-notes-back-to-reply.spec.ts` -- test e also asserts the arrived note plays its entrance and the notes around the reply do not (AC 4); keep every existing check.
- [x] `src/components/love-notes/MessageList.tsx` -- start `thread.keys` empty; update the comment block.
- [x] `src/App.tsx` -- import `LoveNotes` statically; comment why it alone is not lazy.
- [x] `src/stores/slices/notesSlice.ts` -- extract the copy step; add `showSavedNotes(): Promise<void>` to the slice type.
- [x] `src/stores/slices/settingsSlice.ts` -- await `showSavedNotes()` with the message-data read.
- [x] Unit tests -- flip the entrance test's first case to "no fade when the thread appears" and add "a restored list fades none"; `settingsSlice.initializeApp.test.ts` proves the saved thread is in the store before `isLoading` clears; a notesSlice test that `showSavedNotes` never lays a copy over a thread on screen or a fresh answer.

**Round 3 amendments (review pass 1):**
- [x] Start: `git apply /private/tmp/claude-501/-Users-sallvain-Projects-My-Love/7eae9a53-8a64-49aa-91f0-daf911e1bd37/scratchpad/bug9-round2-code.patch` in this worktree (the KEEP state; the code was reverted to `baseline_revision` for the loopback).
- [x] `src/components/love-notes/LoveNoteMessage.tsx`, `MessageList.tsx`, `ThreadStandIn.tsx` -- stand-in rows have no side effects: an optional `LoveNoteMessage` prop (for example `drawOnly`) makes the image effect read the image cache only (show a cached picture, else the usual loading box at its usual size) and never download, write the cache or ask for a signed URL; the stand-in passes it. Unit-test that a draw-only row with an uncached picture starts no download and writes nothing, and that it fails with the prop ignored.
- [x] `src/stores/slices/notesSlice.ts` -- `showSavedNotes` also adds the account's queued notes (the `fetchNotes` step 1b logic, shared, not copied), so unsent notes are in the store before start-up ends. A unit test, plus a reload case in the first-frame spec with a queued note that must show at once and not fade.
- [x] `tests/unit/stores/settingsSlice.initializeApp.test.ts` -- the partner half: settle the profile read first and assert `isLoading` stays true while only the partner read is held (and the mirror), so each half fails with its call un-awaited.
- [x] `tests/e2e/notes/love-notes-first-frame.spec.ts` -- the reads-aborted reload test waits for the failed read to settle (`notesIsLoading` false) before stopping the recording, and checks the banner's absence after that signal; split the two one-line object literals.
- [x] `src/components/love-notes/MessageList.tsx` -- correct the `replyPartnerName` prop comment.
- [x] `src/components/love-notes/ThreadStandIn.tsx` -- (owner, 2026-11-30) inside the iPhone app (`<html data-native>`, `utils/nativeShell.ts`), the stand-in's scroller draws no scroll bar: `index.css`'s `:root[data-native]` rule cannot match inside the shadow root, so set it on the stand-in's own scroller (`scrollbar-width: none` and a hidden `::-webkit-scrollbar`) when the page is native. On the website it keeps its bar, matching Virtuoso's. A unit test that the native stand-in scroller carries the rule and the web one does not.

**Acceptance Criteria:** ticket 9's criteria 1–7, verbatim in the ticket file.

## Implementation Notes

- Build (`fnox exec -- npm run build`, against a baseline `vite build` of 749bdcb6): the main chunk `index-*.js` grows from 86.11 kB (25.87 kB gzip) to 214.45 kB (68.76 kB gzip), +128.34 kB (+42.89 kB gzip). The `love-notes-*.js` chunk (127.82 kB, 43.25 kB gzip) and two small chunks it shared (`authService` 0.35 kB, `haptics` 1.10 kB) are gone; every other chunk is within 0.3 kB.
- `App.tsx`'s four unit test files (`App.callbackNotice`, `App.eventsSession`, `App.localCopyRefresh`, `App.pushRegistration`) mock `components/love-notes` to `() => null`, as they mock DailyMessage and the dock: App now imports Love Notes eagerly, and its imports hit their partial module mocks. None of them opens Love Notes.
- `tapBox` moved from `love-notes-back-to-reply.spec.ts` into `tests/support/helpers/love-notes.ts`, since the new spec uses it too.
- Back-to-reply test e holds the Back refresh until the thread is drawn: unheld, the refresh brought the arrived note before the rows mounted, which reset the entrance set, so the rows never faded and the check passed on the baseline.
- Red at the baseline (749bdcb6, every `src/` change stashed): all six ways in (full-screen spinner on the first dock open, "the app shows without Love Notes" after a reload, every note fading in on the dock later and on Back), the three scrolling tests (criterion 6) and test e. The three arrival and send tests (criterion 5) pass at the baseline, as they should, since that behaviour is kept.
- First round: the six criterion-5 and criterion-6 tests passed 30 of 30 with `--repeat-each=5`, and back-to-reply test e passed 5 of 5. After the second round, all 78 specs in `tests/e2e/notes/` pass, and so do the 57 tests elsewhere that open Love Notes (dock, dock walk, theme sweep, offline notes, display name setup, error paths, realtime renewal). Typecheck, lint and the unit suite (311 files, 6,065 tests) pass.
- First build stopped under D1: Virtuoso drew its list `visibility: hidden` for 11 to 13 frames (165 to 200 ms) on every opening, while it placed it at the newest note (`initialTopMostItemIndex`) or the kept place (`restoreStateFrom`). Source: react-virtuoso 4.18.24 `dist/index.mjs`, the hidden style (line 2595) until `initialItemFinalLocationReached`, set after a fixed four-frame wait (`Je(4, …)`, lines 1221-1225, 1263-1268); `restoreStateFrom` becomes `{ index: 0, offset: scrollTop }` (lines 2121, 2137-2139). No prop skips it. Resolved by the second-round decisions below.
- Second round, (a) the flipped list, not built: Virtuoso has no reversed order, so a flipped list means a CSS flip (`scaleY(-1)`), which reverses wheel scrolling and needs a hand-written wheel handler (D1). Back would also still restore through `restoreStateFrom`, a non-top start that Virtuoso hides the same way. Judged from the source, not tried in a browser.
- Second round, (b) built: `src/components/love-notes/ThreadStandIn.tsx` draws the same rows (`renderNote`, no entrance) as a plain list over Virtuoso's hidden list. At the newest note it is a column-reverse scroller with the last 40 rows above the footer space (a short thread sits under the header at the top, as Virtuoso draws it). At a kept place the rows start at the one at the top of the view, moved up by Virtuoso's own snapshot (its scroll position and measured row sizes, the numbers `restoreStateFrom` uses). `MessageList`'s list part (`ThreadList`) reads Virtuoso's `style` on every render and reports whether it is still hidden, so the stand-in goes in the commit where Virtuoso shows its list. Measured: the notes' tops differ by at most 0.5 px across the swap. The stand-in is drawn in a closed shadow root carrying a copy of the page's styles (one `CSSStyleSheet` built from `document.styleSheets`, cached), so its copies of each note's text and test ids are invisible to Playwright locators. Two of anything is a strict-mode failure in `expect(...).toBeVisible()`, checked in a scratch spec. It covers the thread (`bg-page`), so the header spinner flash under it is gone too. No react-virtuoso change.
- Names: `LoveNotes` shows the server's names once they answer, and until then `partner.displayName`, `ownProfile.displayName`, then the `userEmail` prefix, before "Partner"/"You". `initializeApp` now also awaits `showSavedPartner()` and `showSavedOwnProfile()` (new; same rules as `loadPartner`'s and `loadOwnProfile`'s copy steps: only into an empty store, identity re-checked, never throws), beside `showSavedNotes()`.
- The feed line's space: while the feed is connecting or idle, the partner row holds an invisible line of the same height (`notes-partner-line-space`), so "Connected" appearing moves nothing.
- First-frame tests, tightened: the recorder notes the action's own event (the click, the `popstate`), and from the first frame after it (after start-up on a reload) every frame must show drawn notes, the partner's final name, no "Partner"/"You" caption, no spinner and no fade, and nothing may move between frames (partner row height, every note's top within 1 px, through the swap). The Back ways in now first scroll the newest note out of view, so Back restores a place that is not the end. At the baseline (749bdcb6) all six ways in fail ("Partner", the spinner, the row growing, Love Notes not shown), as do the three scrolling tests and test e. After the fix the spec passed 60 of 60 with `--repeat-each=5`.
- Build after the second round: the main chunk is 216.88 kB (69.60 kB gzip), +130.77 kB (+43.73 kB gzip) over the baseline, and +2.43 kB (+0.84 kB gzip) over the first round.
- `tests/e2e/partner/partner-connect.spec.ts`: three tests fail here at the baseline too, with the same "known: false" error. They were not caused by this change and were left alone.

- Step-03 audit (orchestrator): matrix row "No saved copy" had no test; added "leaves an empty thread loading to its own spinner" to `MessageList.standIn.test.tsx`. Re-ran Verification: typecheck, lint, unit pass; first-frame spec 60/60 (`--repeat-each=5`), `tests/e2e/notes/` 78/78.

- Round 3 (amendments of review pass 1): applied the round-2 patch, then: `LoveNoteMessage`'s `drawOnly` (cache read only; no download, cache write or signed URL, including on an image error), passed by `MessageList`'s stand-in context; `applyQueuedNotes` shared by `fetchNotes` step 1b and `showSavedNotes`; the stand-in's scroller carries `[scrollbar-width:none] [&::-webkit-scrollbar]:hidden` when `<html data-native>` (checked in Chromium with a scratch spec: native computes `scrollbar-width: none` and `::-webkit-scrollbar` `display: none`, the website `thin`/`block`; not run in the iOS shell). Each new test was run red with its code reverted: the draw-only row (prop ignored), the queued notes (unit and the first-frame "reload online with an unsent note", where the note fades in at the swap), each start-up half (its call moved out of the awaited `Promise.all`), the native and web scroll-bar cases. The unsent-note e2e keeps the note queued by aborting every POST to `/rest/v1/love_notes` across the reload.
- Round 3 verification: typecheck, lint, unit (312 files, 6,074 tests) pass; first-frame spec 65/65 with `--repeat-each=5`; `tests/e2e/notes/` 79/79; `tests/e2e/offline/` 34/34; the seven first-frame screenshots show settled notes under the partner's name. Playwright ran on its own server at 5173 from this worktree (nothing else was on 5173; a second Vite on 5174 is refused by Vite's lock while Playwright starts its own). Build: main chunk 217.08 kB (69.71 kB gzip), +130.97 kB (+43.84 kB gzip) over the baseline, +0.20 kB over round 2.

## Plan Change Log

- 2026-11-30, owner renegotiation after the first build stopped under D1 (Virtuoso hides the list for 11–13 frames on a non-top start). Amended: the hidden-list gap, the spinner flash, the saved names and the reserved "Connected" line are in scope (frozen block, second-round decisions). Avoids: shipping notes that appear a moment after the page, as the owner sees on the phone. KEEP: the no-fade entrance set, the eager Love Notes import, `showSavedNotes()` at start-up, the frame recorder and the strict first-frame tests.
- 2026-11-30, review pass 1 (bad_plan). Trigger: finding 1 (stand-in rows start image downloads and cache writes), plus folded findings 2, 5, 6, 8 and 9. Amended: Tasks gain "Round 3 amendments". Known-bad state avoided: every opening downloading pictures twice, or downloading pictures Love Notes never shows; unsent notes fading in after a reload. KEEP: everything in `/private/tmp/claude-501/-Users-sallvain-Projects-My-Love/7eae9a53-8a64-49aa-91f0-daf911e1bd37/scratchpad/bug9-round2-code.patch` (the second-round code and every test: the shadow-root stand-in, `showSavedNotes`, `showSavedPartner`, `showSavedOwnProfile`, the eager import, the saved names and the reserved line). The code was reverted to `baseline_revision` for this loopback; the re-derivation starts by applying that patch and then makes only the amendments.

## Review Triage Log

### Pass 2 (quick lens), 2026-11-30 — high 0, medium 0, low 5, false 0, maybe-false 0 (fix every real finding, owner rule)

| # | Finding | Verdict | Route | Evidence |
|---|---|---|---|---|
| 1 | `LoveNotes.tsx` `fetchUserInfo`: a failed own-name read (`getOwnDisplayName` null) with `getUser` answering replaces the saved name with the email prefix | low | patch | `getOwnDisplayName` answers null for a failed read too; the email-prefix fallback should apply only when no saved name is known. |
| 2 | Criteria 5 and 6 are tested on three of the six ways in (not the dock later, Back from Past questions, the reads-aborted reload) | low | patch | `love-notes-first-frame.spec.ts` loop over `['dock', 'back', 'reload']`; AC 7 asks criteria 4-6 covered "each way in criteria 1 to 3". |
| 3 | AC 7 screenshot is not the first frame | low | reject (carried, pass 1 #7) | carried: the frame recorder proves every frame; a true first-frame capture needs a CDP screencast. Told the owner. |
| 4 | Lines over 100 columns (a 198-char comment in the first-frame spec; two JSX lines in `LoveNoteMessage.test.tsx`) and double-quoted titles with no apostrophe (`notesSlice.localCopy.test.ts`, `settingsSlice.initializeApp.test.ts`), an escaped quote in `LoveNotes.realtimeStatus.test.tsx` | low | patch | `.prettierrc.json` 100 columns, `singleQuote`; AGENTS.md matching style by hand. |
| 5 | `ThreadStandIn.pageStyleSheet()` rebuilds its copy only when the sheet count changes, so an in-place style change (dev hot reload) leaves it stale | low | patch | Keyed on `document.styleSheets.length` only; a changed `<style>` yields a new sheet object at the same count. |

### Pass 1 (quick lens), 2026-11-30 — high 0, medium 2, low 6, false 0, maybe-false 1

| # | Finding | Verdict | Route | Evidence |
|---|---|---|---|---|
| 1 | Stand-in mounts full `LoveNoteMessage` rows for up to 40 notes; each starts the image effect (cache read, download on miss, cache write), which runs on after unmount | medium | bad_plan | `LoveNoteMessage.tsx` image effect: `downloadLoveNoteImage` and `writeCachedImage` are gated only by `ownsSession()`, not `isMounted`, so downloads double beside Virtuoso's rows and run for rows Virtuoso never mounts. The plan never said stand-in rows must have no side effects. |
| 2 | Queued (unsent) notes are not in the start-up hold, so after a reload they arrive after the first frame and fade in | medium | bad_plan (folded into the amendment) | `showSavedNotes` applies only the `love-notes` copy; queued rows come only from `fetchNotes` step 1b (`listQueuedNotes`). Breaks AC 3 for a reload with unsent notes. |
| 3 | A note the opening refresh brings within the ~170 ms stand-in window shows fully, then dips into Virtuoso's mid-fade at the swap | low | defer (DW-625, owner 2026-11-30) | Needs a server answer carrying a new note inside the placing window; the fix (deferring entrance keys until placed) adds state and branches. |
| 4 | Copied page styles lose `:root[data-native]` rules inside the shadow root, so the shell may draw a scroll bar on the stand-in's scroller | maybe-false (low if true) | reject | Unverified on the shell. Owner, 2026-11-30: no change needed. Note: `index.css`'s `:root[data-native]` rule is copied into the shadow root but cannot match there (the shadow tree has no `:root`), so whether a bar shows rests on iOS ignoring the custom `::-webkit-scrollbar` width, also unverified. Would settle: a shell screenshot taken while the stand-in shows. |
| 5 | Start-up unit test's partner half passes with `showSavedPartner` un-awaited (the held profile read alone keeps `isLoading`) | low | bad_plan (folded) | `settingsSlice.initializeApp.test.ts:335-338`; breaks the AGENTS.md rule that a test fails with its code reverted. |
| 6 | Reads-aborted reload test: the banner-absence check after `goOffline` has no positive signal, and the recording stops without waiting for the failed read to settle | low | bad_plan (folded) | `love-notes-first-frame.spec.ts` ~340-347; AGENTS.md positive-signal rule. |
| 7 | The AC 7 screenshot is taken after `toBeVisible`, not of the first frame | low | reject | The frame recorder proves every frame from the first; a true first-frame capture needs a CDP screencast, more than a direct correction. Reported to the owner. |
| 8 | `MessageListProps.replyPartnerName` comment says it differs from `partnerName`; it no longer does | low | bad_plan (folded) | `LoveNotes.tsx` now passes `replyPartnerName = partnerName`. |
| 9 | Two object literals in the reload tests put two properties on one line | low | bad_plan (folded) | `love-notes-first-frame.spec.ts` reload calls; AGENTS.md says to match the surrounding style by hand. |

## Design Notes

Why each layer: the entrance fix alone leaves the first-time dock spinner (Suspense) and, after a reload, the list's own spinner or empty state when the copy read loses the race with the first draw. Holding the start-up screen for one IndexedDB read is the existing `message-data` precedent and is cheap; holding it for the network is not allowed.

Virtuoso may draw an empty first frame while it measures. If the frame test shows that, fix it only through Virtuoso's props (for example `initialItemCount`), or stop and ask (D1).

## Verification

**Commands:**
- Playwright runs against this worktree's own server: start `npx vite --mode test --port 5174 --strictPort` here, and prefix every `npx playwright test` with `BASE_URL=http://localhost:5174`. Port 5173 is the main checkout's dev server, which Playwright otherwise reuses (tests then exercise the wrong code). Stop the 5174 server when done.
- `npm run typecheck && npm run lint && npm run test:unit` -- expected: all pass
- `npx playwright test tests/e2e/notes/love-notes-first-frame.spec.ts --repeat-each=5` -- expected: red at the baseline for every way in, green after the fix, five times
- `npx playwright test tests/e2e/notes/` -- expected: every Love Notes spec green (back-to-reply, place-keeping, row-heights, reply-open, realtime)
- `fnox exec -- npm run build` -- expected: builds; record the main-chunk size change in Implementation Notes

**Manual checks:**
- Open every first-frame screenshot in `test-results/`: notes fully visible and in place.
