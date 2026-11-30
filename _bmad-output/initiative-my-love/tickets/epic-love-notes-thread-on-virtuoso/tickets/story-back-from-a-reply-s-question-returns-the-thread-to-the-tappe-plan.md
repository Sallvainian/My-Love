---
title: "Back from a reply's question returns the thread to the tapped reply"
type: feature
ticket: '2'
created: '2026-11-30'
status: done
baseline_revision: '4aefb934fb776769e43ef2d5a9c32a6f030f4c82'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: [oversized]
deferred:
  - summary: >-
      Back from a reply's question box pressed before the lazy Daily or Partner chunk has loaded can leave Love Notes at the newest note.
    evidence: |-
      Seen in the dev server's first run of love-notes-back-to-reply.spec.ts: with the Daily chunk not yet loaded, a box tap followed at once by Back did not remount Love Notes (its state, `restoreFrom` among it, was kept under the suspended boundary in App.tsx and its effects ran again), so the place kept by the tap was dropped by LoveNotes' effect and the list showed the newest note, not the tapped reply. The spec now waits for the opened page to show before pressing Back, so no test covers it. Needs a cold lazy chunk and a Back within its load time; production chunks are cached after the first visit. UNVERIFIED on a production build or a device.
    location: >-
      src/App.tsx (Suspense around the lazy views), src/components/love-notes/LoveNotes.tsx
    severity: low
---

<intent-contract>

## Intent

**Problem:** Tapping a reply's question box in Love Notes opens Daily (today's day) or Past questions (an earlier day); Back remounts Love Notes, whose mount fetch keeps only the newest 50 notes and whose list opens at the newest note, so the reader loses the reply they tapped.

**Approach:** When a box is tapped, keep Virtuoso's own snapshot (`VirtuosoHandle.getState`) in `notesSlice` (memory only). When Love Notes next mounts with a kept snapshot, take it (clearing it), refresh with `fetchNotes(PAGE_SIZE, { keepOlder: true })` so the loaded older pages stay, and hand it to `Virtuoso` as `restoreStateFrom` instead of opening at the newest note. Any view the person picks (`setView` without `skipHistory`: the dock, Daily's Reply button, a push tap) and sign-out drop the snapshot, so only Back (popstate, `setView(view, true)`) restores it.

## Boundaries & Constraints

**Always:**
- The thread's place is saved and restored only through `getState` and `restoreStateFrom`; MessageList keeps no scroll offset, size or measurement of its own and never reads or sets `scrollTop` (C2, R4, criterion 5).
- The snapshot is in memory only (no localStorage, IndexedDB or local-copy kind) and is reset in `signedOutState()` (`authSlice.ts`) and added to `EXPECTED_RESET` in `tests/unit/stores/signOutClearsAccountState.test.ts` in the same commit. A reload opens at the newest notes.
- A restored list starts not at the bottom (`isAtBottom` false), so a note the Back refresh brings in shows the New message button and does not scroll the list (criterion 3); Virtuoso's own `atBottomStateChange(true)` still applies if the restored place is the bottom.
- A restored list counts the end as already seen (`hasShownEnd` true). Once the Back refresh's load settles, it asks for older notes once if the last reported range is within `LOAD_THRESHOLD` rows of the top (criterion 2's allowed exception). No other new ask path.
- Everything story 14.1's Boundaries keep (opens at newest, older paging thresholds, offline, entrance only for new notes, button, header/footer, test ids, `rowKeyOf` keys) holds for every opening that is not a restore.
- Back from a reply box still lands on Love Notes; Back from Daily opened from the dock still lands on Home; the half-written note (13.4) is untouched.
- Tests import `{ test, expect }` from `tests/support/merged-fixtures.ts`, reuse `tests/support/helpers/love-notes-thread.ts`, `love-notes.ts` (`boxOn`, `openNotes`) and the day-seeding pattern of `love-notes-reply-open.spec.ts`; a helper two specs need moves to `tests/support/helpers/`. No file over 1,000 lines; no fixed `setTimeout`; call `waitClearOfDailyTurns(testInfo)` before date-dependent seeds.

**Never:**
- No hand-written scroll code: no `scrollTop`, `scrollTo`, `scrollIntoView`, ResizeObserver, measured heights or saved offsets in app code. Never `@virtuoso.dev/message-list`.
- If any test of this story still fails after Virtuoso's own settings are tried (for example `increaseViewportBy`, `defaultItemHeight`, `skipAnimationFrameInResizeObserver`, keeping or dropping `firstItemIndex` from the snapshot moment, not passing `initialTopMostItemIndex` beside `restoreStateFrom`), HALT with status `blocked`, naming the failing test and the settings tried, so the owner decides (owner decision 2026-11-30).
- No change to `fetchOlderNotes`, `resolveReplyDays`, `LoveNoteMessage.tsx`'s look, or the 13.4 composer fields.
- No keeping the place across a reload, no history-state stamps, no `pushState`/`replaceState` of our own.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Back from Daily | reader scrolled up to a reply to today's day (newest page), taps its box, Back | Love Notes shows that reply at the same screen position (±2 px) | — |
| Back from Past questions | same with a reply to an earlier day | same | — |
| Older page reply | reader scrolled up, older page loaded, reply in it tapped, Back | the older page is still loaded and the reply is where it was (±2 px) | refresh replaces the thread (over a page of new notes): opens wherever Virtuoso lands, no crash |
| #1405 | Back puts the reply within 10 rows of the loaded top, more on server, no scroll | older page asked once after the refresh settles, lands above; reply has not moved (±2 px) | offline: nothing asked |
| Arrived meanwhile | partner note inserted while on Daily/Past questions | after Back the reply is where it was and the New message button shows | — |
| Dock / Reply button | box tapped, then Love Notes opened from the dock (or Daily's Reply) | opens at the newest note; snapshot dropped | — |
| Sign-out | box tapped, sign-out, anyone signs in | snapshot gone; Love Notes opens at the newest note | — |

</intent-contract>

## Code Map

- `src/components/love-notes/MessageList.tsx` -- add prop `restoreFrom?: StateSnapshot | null`. With it: pass `restoreStateFrom={restoreFrom}` and do NOT pass `initialTopMostItemIndex` (react-virtuoso 4.18.24 `dist/index.mjs` ~2120 pipes `restoreStateFrom` into the same `initialTopMostItemIndex` stream as `{ align: 'start', index: 0, offset: snapshot.scrollTop }`; spread the prop conditionally rather than passing `undefined`); `useState(isAtBottom)` starts `!restoreFrom`; `hasShownEnd` starts `!!restoreFrom`; ask-once-after-load per Design Notes. Provide the "keep the place" callback to rows through a new React context (Design Notes). Keep `FIRST_ITEM_INDEX` as the starting `firstItemIndex` (snapshot `ranges` are data-index based, from `sizeTree`).
- `src/components/love-notes/threadPlace.ts` (new) -- `export const KeepThreadPlaceContext = createContext<(() => void) | null>(null)`; tiny, no components (react-refresh lint).
- `src/components/love-notes/NoteReplyBox.tsx:85-93` -- `open()` calls `useContext(KeepThreadPlaceContext)?.()` before `openViewAbove('daily')` / `openPartnerPage(...)`; update the header comment's "Back returns here" to say Back returns Love Notes with this note where it was.
- `src/components/love-notes/LoveNotes.tsx` -- at mount read `noteThreadPlace` once (`useState` from the selector), clear it in an effect (`dropNoteThreadPlace`) so a second mount does not reuse it (main.tsx runs `StrictMode`: state survives its double mount, the effect's second run is a no-op); pass `keepOlder` to `useLoveNotes` and `restoreFrom` to `MessageList`.
- `src/hooks/useLoveNotes.ts:139-144` -- `useLoveNotes(autoFetch = true, keepOlder = false)`: the mount fetch is `fetchNotesAction(NOTES_CONFIG.PAGE_SIZE, { keepOlder: true })` when `keepOlder`; otherwise unchanged.
- `src/stores/slices/notesSlice.ts` -- interface beside `noteComposer*` (:118-133), initial state (~:1010), actions: `noteThreadPlace: StateSnapshot | null` (null), `keepNoteThreadPlace(snapshot)`, `dropNoteThreadPlace()`. Extend the header doc's composer bullet (:84-87). `import type { StateSnapshot } from 'react-virtuoso'`. `fetchNotes` keepOlder already keeps the older pages when the newest page overlaps them (:1238-1247) and carries known boxes over (:1202-1220) — no change.
- `src/stores/slices/navigationSlice.ts:247-262` -- in `setView`'s non-`skipHistory` `set`, add `noteThreadPlace: null`; update the header's "Cross-slice dependencies: None" to name it. `openViewAbove`/`openPartnerPage`/`show*` leave it. Check `AppStateCreator` (`src/stores/types.ts:76`) lets the slice set an `AppState` key; if not, have the dock path clear it via `get().dropNoteThreadPlace()` instead.
- `src/stores/slices/authSlice.ts:186-196` -- `signedOutState()` notes block: `noteThreadPlace: null` with a one-line why.
- `src/components/DailyQuestion/DailyQuestion.tsx:385` -- Reply calls `navigateNotes()` → `setView('notes')`, so it drops the place (read-only; no change).
- `src/components/love-notes/__tests__/virtuosoKit.tsx` -- stand-in: add `restoreStateFrom` to `StandInProps` and a `getState` `vi.fn` on the handle that calls back with a fixed snapshot.
- `tests/support/helpers/love-notes-thread.ts` -- `seedThread`, `threadScroller`, `layout`, `expectNear`, `frames`, `olderPageShift`, `TOLERANCE`; `tests/e2e/notes/love-notes-place-keeping.spec.ts` shows scrolling to the top with the wheel and holding a read with `page.route`.
- `tests/e2e/notes/love-notes-reply-open.spec.ts` -- seeds today's and an earlier day with both picks (`seedPairDays`, `readPairDayIdsByDate`, `clearPairDays`) and replies naming them; Daily may show `daily-streak-up` before `daily-reveal`.
- `LoveNoteMessage.tsx:309` -- the bubble rises 10 px over 0.2 s on mount, and a remount animates every note: e2e measures after the position settles (`expect.poll`), never a fixed pause.

## Tasks & Acceptance

**Execution:**
- [x] `src/stores/slices/notesSlice.ts`, `src/stores/slices/authSlice.ts`, `src/stores/slices/navigationSlice.ts` -- add `noteThreadPlace` with `keepNoteThreadPlace`/`dropNoteThreadPlace`; reset in `signedOutState()`; dropped by `setView` without `skipHistory` -- criterion 4
- [x] `src/components/love-notes/threadPlace.ts` (new), `NoteReplyBox.tsx` -- tap keeps the place before navigating; comment updated -- criterion 1
- [x] `src/hooks/useLoveNotes.ts`, `src/components/love-notes/LoveNotes.tsx` -- take the place at mount, refresh with `keepOlder`, pass `restoreFrom` -- criteria 1, 3
- [x] `src/components/love-notes/MessageList.tsx` -- `restoreFrom` per Code Map and Design Notes; provide `KeepThreadPlaceContext` calling `listRef.current?.getState(keepNoteThreadPlace)` -- criteria 1, 2, 3, 5
- [x] `src/components/love-notes/__tests__/virtuosoKit.tsx` + new `MessageList.restore.test.tsx` -- with `restoreFrom`: `restoreStateFrom` passed and `initialTopMostItemIndex` absent; without it the reverse; an arriving note shows the button and `followOutput(false)` path; after `isLoading` true→false with the last range within 10 rows of the top `onLoadMore` is called once and not again until the range leaves and returns; no ask when the range is far; no ask while offline; the context callback calls `getState` and stores the snapshot -- each red with its code reverted
- [x] `src/components/love-notes/__tests__/NoteReplyBox.keepPlace.test.tsx` (new; `NoteReply.test.tsx` shows how the box is rendered) -- tapping a box calls the context callback before `openViewAbove`/`openPartnerPage`; no provider: still navigates
- [x] `tests/unit/stores/` (a new `notesSlice.threadPlace.test.ts`) and `tests/unit/stores/signOutClearsAccountState.test.ts` -- keep/drop; `setView('notes')` drops, `setView('notes', true)`, `openViewAbove`, `openPartnerPage` keep; seed a snapshot in `seedSignedInSession` and add the key to `EXPECTED_RESET`; `useLoveNotes`/`LoveNotes` mount with a kept place calls `fetchNotes(50, { keepOlder: true })` and clears the place, without one calls `fetchNotes()` as today
- [x] `tests/e2e/notes/love-notes-back-to-reply.spec.ts` (new) -- one fixture seeding today and an earlier day (both picks) and a thread of more than 50 notes with replies naming each day placed so that: (a) a today-reply on the newest page, scrolled up off the bottom, box → Daily → `page.goBack()` → reply's `love-note-message` top within ±2 px of before, newest note not in view; (b) the same with an earlier-day reply → Past questions; (c) a reply in the older page (scroll to the top, older page lands, scroll to the reply) → box → Back → older page still loaded and reply within ±2 px; (d) #1405: reaching a reply within 10 rows of the loaded top asks for the older page, so make that read fail (`page.route` aborting the `love_notes_visible` read whose URL carries `created_at=lt.`, as `fetchOlderNotes` pages; the newest-page read has no such filter) until the box is tapped; with more on the server, scroll to the top, see the failed read, box → Daily → unroute → Back, no wheel or scroll → the older read is seen (`page.waitForResponse` on `LOVE_NOTES_READ`), it lands (an older note's text visible in the DOM or row count grows) and the reply is still within ±2 px; (e) while on Daily, insert a partner note through `supabaseAdmin` → Back → reply within ±2 px and `new-message-indicator` visible; (f) box → Daily → dock Love Notes → the newest note is visible at the bottom (its bubble 40 ±2 px above the field) and the tapped reply's position is not kept -- criteria 1-4. Sign-out is proven at store level (pooled accounts cannot sign out in Playwright, as 13.4 found)

**Acceptance Criteria:**
- Given a reply's box on screen after scrolling up (newest page or an older page), when it is tapped and Back is pressed from Daily and from Past questions, then that reply is on screen within ±2 px of where it was, not the newest notes.
- Given Back put the tapped reply near the top of the loaded notes and the reader has not scrolled, when older notes are asked for and land above it, then the reply has not moved (±2 px).
- Given a note arrived while on Daily or Past questions, when the person goes Back, then the reply is where it was and the New message button shows.
- Given a box was tapped earlier, when Love Notes is opened from the dock, or after sign-out and sign-in, then it opens at the newest notes.
- Given the finished change, when `MessageList.tsx` is read, then the place moves only through `getState`/`restoreStateFrom` and Virtuoso's other props and handle, with no scroll reads or writes of its own.

## Implementation Notes

- Files: `notesSlice.ts`, `authSlice.ts`, `navigationSlice.ts`, `threadPlace.ts` (new), `NoteReplyBox.tsx`, `useLoveNotes.ts`, `LoveNotes.tsx`, `MessageList.tsx`; tests `virtuosoKit.tsx`, `MessageList.restore.test.tsx`, `LoveNotes.restore.test.tsx`, `NoteReplyBox.keepPlace.test.tsx`, `src/hooks/__tests__/useLoveNotes.keepOlder.test.ts`, `tests/unit/stores/notesSlice.threadPlace.test.ts`, `signOutClearsAccountState.test.ts`, three `LoveNotes.*` mocks given the new store fields, and `tests/e2e/notes/love-notes-back-to-reply.spec.ts`.
- Deviation: with `restoreStateFrom` alone the list followed its end back to the newest note after Back (Virtuoso's `followOutput` and `totalListHeightChanged` path). `holdPlace = restoring && !isAtBottom` turns both off until Virtuoso itself reports the bottom. Still only Virtuoso's props and handle.
- Deviation: on a restore the first range report came before the refresh started, with `hasShownEnd` already true, so the list asked for the older page early; a restored list now makes no range-driven ask until the ask-once effect has run.
- Test traps: Back pressed before the lazy Daily or Partner page loaded returns to a Love Notes kept under the suspended boundary (filed in `deferred`); the specs wait for the opened page first. postgrest-js retries an aborted read with an `X-Retry-Count` header, which scenario (d) ignores so the retry is not mistaken for the ask-once.
- Revert checks (implementer): without `restoreStateFrom` (a)-(c) and (e) fail; without the ask-once effect (d) fails; without `setView`'s drop (f) fails; the new unit tests fail with their code reverted. `holdPlace` was not reverted on its own.

## Plan Change Log

## Review Triage Log

### 2026-11-30 — Review pass
- verdicts: 2 findings — high 0, medium 1, low 1, false 0, maybe-false 0
- findings:
  - `[medium]` `[patch]` `MessageList.restore.test.tsx:142` checked `holdPlace` only through `followOutputAt(false)`, which was already `false`, so removing `holdPlace` passed every test (AGENTS.md revert rule) — added separate tests that a restored list not yet at the bottom answers `followOutputAt(true)` with `false` and makes no `autoscrollToBottom` call on `totalListHeightChanged`, each red with its `holdPlace` term removed, plus the reverse once the bottom is reported and on a list opened at the newest note.
  - `[low]` `[patch]` if the Back refresh settled before Virtuoso's first `rangeChanged`, the ask-once effect returned on `!rangeSeen` and every later range report returned early without re-rendering, so the restored list made no older-page ask until an unrelated re-render — `onRangeChanged` now makes the one ask itself when `askWhenLoaded && sawLoad && !isLoading`; a new test (settle first, then report row 4, exactly one `onLoadMore`) is red without it.

## Design Notes

Ask-once after the Back refresh: the range is reported while `fetchNotes` holds `isLoading`, which blocks the normal ask, and nothing reports again without a scroll. Keep it restore-only so story 14.1's "no older read until the reader scrolls up" holds elsewhere, and so a landed older page never chains another ask:

```tsx
const askWhenLoaded = useRef(restoreFrom != null); // cleared after one use
const sawLoad = useRef(false);
const rangeSeen = useRef(false); // set in onRangeChanged
useEffect(() => {
  if (!askWhenLoaded.current) return;
  if (isLoading) { sawLoad.current = true; return; }
  if (!sawLoad.current || !rangeSeen.current) return;
  askWhenLoaded.current = false;
  askForOlderNotes();
});
```

(Child effects run before LoveNotes' fetch effect, so the first run sees `isLoading` false and must wait for the load it has not started yet.)

Why the store field and `setView`: Back arrives as `popstate` → App's handler → `setView(view, true)`; every person-picked opening goes through `setView(view)`. Dropping the place there covers the dock walk too (its intermediate `popstate` mounts Love Notes on an old entry only after the drop). Taking it at mount means Forward-then-Back later opens at the newest notes, which is acceptable.

Context, not a prop: NoteReplyBox sits inside LoveNoteMessage inside Virtuoso's rows; a context provided around `<Virtuoso>` reaches it without touching `LoveNoteMessage`'s props.

## Verification

**Commands:**
- `npm run typecheck && npm run lint` -- expected: clean.
- `npm run test:unit` -- expected: all pass.
- `npx playwright test tests/e2e/notes/love-notes-back-to-reply.spec.ts tests/e2e/notes/love-notes-reply-open.spec.ts tests/e2e/notes/love-notes-kept-draft.spec.ts tests/e2e/notes/love-notes-place-keeping.spec.ts tests/e2e/notes/love-notes-row-heights.spec.ts tests/e2e/notes/love-notes.spec.ts tests/e2e/notes/love-notes-realtime.spec.ts --project=chromium` (local `supabase start` on the pinned CLI) -- expected: all pass.
- `grep -nE "scrollTop|scrollTo\(|scrollIntoView|ResizeObserver\(|getBoundingClientRect" src/components/love-notes/MessageList.tsx src/components/love-notes/LoveNotes.tsx src/components/love-notes/NoteReplyBox.tsx` -- expected: no output.
- Revert checks: with `restoreStateFrom` not passed, (a)-(c) and (e) fail; with the ask-once effect removed, (d) fails; with `setView`'s drop removed, (f) fails.

## Auto Run Result

Status: built

**Summary.** Tapping a reply's question box in Love Notes now keeps the thread's place as Virtuoso's own snapshot (`getState`, through a `KeepThreadPlaceContext` that `MessageList` provides) in `notesSlice.noteThreadPlace`, memory only. The next Love Notes mount takes it (and clears it), refreshes with `fetchNotes(50, { keepOlder: true })` so the loaded older pages stay, and hands it to `Virtuoso` as `restoreStateFrom` instead of `initialTopMostItemIndex`. A restored list starts not at the bottom (a note the refresh brings in shows the New message button), holds its place until Virtuoso reports the bottom, and asks once for older notes after the refresh settles when it sits within 10 rows of the top (#1405). `setView` without `skipHistory` (the dock, Daily's Reply, a push tap) and `signedOutState()` drop the place, so only Back restores it.

**Files changed.**
- `src/stores/slices/notesSlice.ts` — `noteThreadPlace`, `keepNoteThreadPlace`, `dropNoteThreadPlace`; header doc.
- `src/stores/slices/authSlice.ts` — `signedOutState()` resets `noteThreadPlace`.
- `src/stores/slices/navigationSlice.ts` — `setView` (not a history restore) drops the place; cross-slice note.
- `src/components/love-notes/threadPlace.ts` (new) — `KeepThreadPlaceContext`.
- `src/components/love-notes/NoteReplyBox.tsx` — keeps the place before navigating; header comment.
- `src/components/love-notes/LoveNotes.tsx` — takes the place at mount, passes `keepOlder` and `restoreFrom`.
- `src/hooks/useLoveNotes.ts` — `keepOlder` mount fetch.
- `src/components/love-notes/MessageList.tsx` — `restoreFrom` (`restoreStateFrom`, start not at bottom, `holdPlace`, ask-once), provides the context.
- Tests: `virtuosoKit.tsx` (`restoreStateFrom`, `getState`), new `MessageList.restore.test.tsx`, `LoveNotes.restore.test.tsx`, `NoteReplyBox.keepPlace.test.tsx`, `src/hooks/__tests__/useLoveNotes.keepOlder.test.ts`, `tests/unit/stores/notesSlice.threadPlace.test.ts`; `signOutClearsAccountState.test.ts` (reset list and seed); three `LoveNotes.*` test mocks given the new store fields; new e2e `tests/e2e/notes/love-notes-back-to-reply.spec.ts` (scenarios a-f).

**Review.** Quick lens, 2 findings: 2 patched (medium 1: `holdPlace` untested; low 1: ask-once could stall when the refresh settled before the first range report), 0 deferred, 0 rejected.

**Follow-up review recommendation:** false — patched entries: high 0, medium 1, low 1.

**Verification.** After the patches: `npm run typecheck` exit 0; `npm run lint` exit 0; `npm run test:unit` 310 files, 6042 tests pass; the Verification list's Playwright run on chromium (local Supabase on the pinned CLI): 30 passed (1.2m); the scroll-code grep prints nothing. Revert checks (implementer): without `restoreStateFrom` e2e (a)-(c) and (e) fail, without the ask-once effect (d) fails, without `setView`'s drop (f) fails; each `holdPlace` term and the `onRangeChanged` ask turn their unit tests red when removed.

**Residual risks.** Filed in `deferred`: Back pressed before the lazy Daily or Partner chunk has loaded can leave Love Notes at the newest note (UNVERIFIED on a production build or device). Sign-out is proven at store level, not in Playwright (pooled accounts cannot sign out). A Back refresh that replaces the whole thread (more than a page of new notes while away) opens wherever Virtuoso lands; unit-tested to render the new thread, not measured in a browser.
