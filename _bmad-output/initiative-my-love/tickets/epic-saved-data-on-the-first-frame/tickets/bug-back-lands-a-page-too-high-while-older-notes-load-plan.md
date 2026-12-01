---
title: 'Back lands on the tapped reply when an older page was loading at the tap'
type: bugfix
ticket: '1'
created: '2026-12-01'
status: done
baseline_revision: 'bbcd700395e94d63f32e11ccd071a627a618cb55'
route: oneshot
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
closes_deferred: [DW-622]
deferred:
  - summary: >-
      Back from a reply's box opens Love Notes at the very top when the reader had scrolled exactly the 120 px header's height down at the tap.
    evidence: |-
      Found while building epic 15 story 1. react-virtuoso 4.18.24 saves a place as the scroll position minus the header's height (`getState`, dist/index.mjs:2119, `b -= C`) and restores it as `{ index: 0, align: 'start', offset: scrollTop }` (`ir`, :2137). A saved 0 matches `$e` (:1232), the "no initial location" check, so the restore never scrolls and the list opens at scroll 0, 120 px above the reply. The new Past questions test hit it because one wheel step is 120 px; the test now scrolls 150 px first. Rare: a finger scroll stops on an exact pixel only by chance. A fix must stay inside the epic 14 boundary (place kept only through Virtuoso's own settings), for example a header height Virtuoso cannot collide with, or a Virtuoso fix upstream.
    location: >-
      src/components/love-notes/MessageList.tsx:561-563 (restoreStateFrom); node_modules/react-virtuoso/dist/index.mjs:2119, :2137, :1232
    severity: low
  - summary: >-
      An older page dropped because a reply's box was tapped is neither shown nor saved to the device, and is not asked for again if the device is offline at Back.
    evidence: |-
      Found in epic 15 story 1's review. `fetchOlderNotes` returns before `saveNotesCopy` when `notesPlaceGen` moved, so the page read before the tap is thrown away and read again after Back. `askForOlderNotes` (MessageList.tsx) asks only online and within 10 rows of the top, so a device that goes offline between the tap and Back shows those older notes only once it is back online and the reader scrolls to the top. Before the fix the page was on screen and in the `love-notes` copy. Rare: it needs the connection to drop during the seconds on Daily or Past questions, and nothing is lost on the server. Keeping the page aside and landing it after Virtuoso has placed the restored list would fix it, which is more than a direct correction.
    location: >-
      src/stores/slices/notesSlice.ts (fetchOlderNotes, the notesPlaceGen drop)
    severity: low
---

<intent-contract>

## Intent

**Problem:** Tapping a reply's question box keeps the thread's place as Virtuoso's snapshot (`getState`: a scroll distance from the top of the notes then loaded, and row sizes). An older page still loading at the tap lands in the store while Love Notes is closed (`fetchOlderNotes`, `src/stores/slices/notesSlice.ts`), so on Back the same distance points about 50 notes higher and the tapped reply is off screen.

**Approach:** While a kept place is waiting for its Back (`noteThreadPlace` is set), an older page that finishes loading does not join the thread: `fetchOlderNotes` drops it, lowers the loading flag if it still owns it, and leaves `notesHasMore` as it was. On Back the thread is exactly the one the snapshot was taken over, Virtuoso restores the reply where it was, and the restore's one ask for older notes (`askWhenLoaded` in `MessageList.tsx`) fetches the page again, which lands through `firstItemIndex` like any older page arriving on screen.

</intent-contract>

## Tasks & Acceptance

**Execution:**
- [x] `tests/e2e/notes/love-notes-back-to-reply.spec.ts` -- add a reply near the newest page's top naming an earlier day, and one test per way back (Daily, Past questions): hold the older-page read, scroll to the top until it is asked for, tap the reply's box, release the read and wait until the load settles, go Back, check the reply is where it was; then the older page is asked for again, lands, and the reply still has not moved -- AC 1 and 3; must fail on the baseline before the fix is written (AC 4 if it does not)
- [x] `src/stores/slices/notesSlice.ts` -- in `fetchOlderNotes`, after the reads and beside the existing `notesThreadGen` drop, drop the page when `get().noteThreadPlace !== null`; update the slice header's `noteThreadPlace` paragraph to say so -- the fix
- [x] `src/stores/slices/__tests__/` or the existing notes slice unit tests -- a unit test that an older page resolving while a place is kept leaves `notes` and `notesHasMore` unchanged and lowers `notesIsLoading`, and one that without a kept place it still lands -- store-level guard

**Acceptance Criteria:**
- Given Love Notes with an older page loading at the top, when the person taps a reply's box, the page finishes loading, and the person presses Back (from Daily and from Past questions), then the tapped reply is on screen where it was before the tap.
- Given story 14.2's Back tests (Daily, Past questions, a reply on an older page, a note arriving while away, older notes landing before a scroll, the dock), when they run, then each still passes.
- Given the new Playwright tests, when run on the baseline code, then they fail; with the fix they pass.

## Implementation Notes

- 2026-12-01: The two new Playwright tests failed on the baseline before the fix: on Back the thread opened at note 0, the top of the older page, about a page above the tapped reply (screenshot in the run's test-results). With the fix all 8 tests in the spec pass; with the guard reverted the two new tests and the new unit test fail again.
- Files: `src/stores/slices/notesSlice.ts` (the drop in `fetchOlderNotes`, beside the existing `notesThreadGen` drop, and the slice header), `tests/e2e/notes/love-notes-back-to-reply.spec.ts` (an earlier day's reply at note 33 and test g for Daily and Past questions), `tests/unit/stores/notesSlice.olderPageReplies.test.ts` (a kept place drops the page; a later ask lands it). No test assertion was rewritten or removed; the fixture gained one reply, named `earlier-reply-near-top` because `reply-near-top-earlier` also matched the existing `reply-near-top` filter.
- The unit test for "without a kept place it still lands" is the file's existing first test (`holds the page back ... then lands it`), which runs with no kept place; no copy was added.
- Surprise: the Past questions case first failed 120 px low even with the fix. Virtuoso saves a place exactly the header's height down as 0 and then restores no place at all; the test's single 120 px wheel step landed on it. The test now scrolls 150 px first, and the edge case is filed under `deferred`.

Oneshot: one guard in the store plus its tests, well under 100 lines. Dropping the page in the store keeps the list untouched, so the boundary holds (the thread's place goes only through Virtuoso's snapshot and `firstItemIndex`; the list reads and sets no scroll position and keeps no heights). The alternative, opening the restored list on the notes as they were at the tap and adding the extra notes after Virtuoso places it, would need the stand-in (`ThreadStandIn`) changed as well and more code in `MessageList`. DW-618 (a width change) and DW-619 (pictures reloading) are not covered by this fix and stay open; they are not this ticket's criteria.

- 2026-12-01 (review): the guard first read `noteThreadPlace !== null` when the page landed, which missed a page landing just after Back (Love Notes takes the place at mount): the reply was lost in 2 of 3 runs. It now counts kept places (`notesPlaceGen`, bumped in `keepNoteThreadPlace`) and drops any older page asked for before the latest tap, whichever order things happen in. Test g runs in both orders (`before Back`, `as Back opens`); all four fail with no guard, and the two `as Back opens` tests fail with the first guard. A second unit test drops a page that lands after Back took the place.
- 2026-12-01 (review): DW-622's shared fix applied rather than repeating its pattern: `OLDER_NOTES_FILTER` and `isOlderNotesRead` in `tests/support/helpers/reads.ts`; `notesInStore` and `expectBubbleAtField` in `tests/support/helpers/love-notes-thread.ts` (header now names its four importers); the older-read filter, `notesInStore` and the 40 px bubble check replaced in `love-notes-thread.ts`, `love-notes-back-to-reply.spec.ts`, `love-notes-place-keeping.spec.ts` and `love-notes-row-heights.spec.ts`. Each replacement checks exactly what it replaced (same tolerance, same note, same count); the store-count poll in `olderPageShift` now reads `?? 0`, which fails the same `toBeGreaterThanOrEqual(total)` an `undefined` failed.

## Review Triage Log

### 2026-12-01 — Review pass
- verdicts: 7 findings — high 0, medium 2, low 5, false 0, maybe-false 0
- note: the Quick lens ran twice. The first launch set a different model than this session, which step 04 forbids; it was relaunched on the session's model. Both runs' findings are logged (rows 1-4 first run, 5-7 second).
- findings:
  - `low` `patch` New test g defines `notesInStore` again and types the older-read filter and response predicate by hand, the pattern open entry DW-622 records — applied DW-622's shared fix (helpers in `reads.ts` and `love-notes-thread.ts`, used in every Love Notes spec and the helper) and declared `closes_deferred: [DW-622]`.
  - `medium` `patch` The guard read `noteThreadPlace` at landing, so a page landing just after Back (Love Notes clears the place at mount) still landed above the restored reply — verified with a probe run: the reply was lost in 2 of 3 runs. Replaced with a count of kept places (`notesPlaceGen`) taken when the page is asked for; added the `as Back opens` order to test g and a unit test; both fail with the first guard.
  - `low` `defer` A dropped page is not saved to the device and, offline at Back, is not asked for again until online and near the top — real; rare (connection lost during the seconds on Daily or Past questions) and the fix (hold the page aside, land it after placing) is more than a direct correction, so filed under `deferred`. Its point that the comments overpromise the re-ask is the same as row 7.
  - `low` `patch` The plan's Verification command `npm run test:unit -- src/stores/slices` does not run the new unit test — recorded in `## Corrections`.
  - `low` `patch` Same as row 1 (duplicated `notesInStore`, filter, `*_READ` rule, DW-622) — fixed with row 1.
  - `medium` `patch` Same as row 2 (the reverse order, Back before the page lands) — fixed with row 2.
  - `low` `patch` The slice header and the new comment said the restored list asks for the page again unconditionally; it asks only online and within 10 rows of the top — reworded both: the comment names the conditions and the next scroll to the top, the header says "again near the top".

## Verification

**Commands:**
- `npx playwright test tests/e2e/notes/love-notes-back-to-reply.spec.ts` -- expected: all tests pass, the two new ones having failed on the baseline
- `npm run test:unit -- src/stores/slices` -- expected: pass
- `npm run typecheck && npm run lint && npm run test:unit` -- expected: pass

## Auto Run Result

Status: built

**Summary:** An older page of notes asked for before a reply's question box is tapped no longer joins the thread (`fetchOlderNotes` drops it when `notesPlaceGen`, bumped on each tap, has moved), so Back restores Virtuoso's snapshot over the same thread it was taken from and the tapped reply is where it was, whether the page finishes while Love Notes is closed or just as Back opens it. The restored list asks for the page again near the top and it lands above the reply without moving it. The bug was reproduced first: on the baseline Back opened at note 0, a page above the reply.

**Files changed:**
- `src/stores/slices/notesSlice.ts` — `notesPlaceGen`, bumped in `keepNoteThreadPlace`; the drop in `fetchOlderNotes`; slice header.
- `tests/e2e/notes/love-notes-back-to-reply.spec.ts` — an earlier day's reply at note 33; test g for Daily and Past questions, the page landing before Back and as Back opens (4 tests); DW-622 helpers.
- `tests/unit/stores/notesSlice.olderPageReplies.test.ts` — a tap during the read drops the page and a later ask lands it; a page landing after Back took the place is dropped too.
- `tests/support/helpers/reads.ts` — `OLDER_NOTES_FILTER`, `isOlderNotesRead` (DW-622).
- `tests/support/helpers/love-notes-thread.ts` — `notesInStore`, `expectBubbleAtField`, header; uses `isOlderNotesRead` (DW-622).
- `tests/e2e/notes/love-notes-place-keeping.spec.ts`, `tests/e2e/notes/love-notes-row-heights.spec.ts` — shared helpers in place of local copies (DW-622).

**Review findings:** 7 findings from two Quick lens runs: 6 patched (2 medium rows forming one entry, the reverse order; 4 low: the DW-622 duplication twice, the comment wording, the plan's Verification command via Corrections), 1 deferred (a dropped page is not saved and, offline at Back, not re-asked), 0 rejected. Patched entries by verdict: medium 1, low 3.

**Follow-up review recommendation:** false — one medium entry patched, verified by tests that fail without it.

**Verification:**
- `npx playwright test` on the four Love Notes specs that changed or import the changed helper (back-to-reply, place-keeping, row-heights, first-frame): 39 passed; the four new tests 12 of 12 with `--repeat-each=3`.
- Revert checks: no guard → all four new e2e tests and both new unit tests fail; the first guard (`noteThreadPlace !== null`) → the two `as Back opens` e2e tests and the second unit test fail.
- `npm run typecheck` exit 0, `npm run lint` exit 0, `npm run test:unit` 312 files, 6079 tests passed.

**Residual risks:** both filed under `deferred` — Virtuoso restores a place exactly the 120 px header's height down as the top of the thread; a dropped page is not saved and, offline at Back, not re-asked. DW-618 (a width change) and DW-619 (pictures reloading on Back) stay open; this fix does not touch them.

## Corrections

- 2026-12-01: Verification's `npm run test:unit -- src/stores/slices` does not run this build's unit test, which lives at `tests/unit/stores/notesSlice.olderPageReplies.test.ts`; run `npx vitest run tests/unit/stores/notesSlice.olderPageReplies.test.ts` (the full `npm run test:unit` also covers it).
