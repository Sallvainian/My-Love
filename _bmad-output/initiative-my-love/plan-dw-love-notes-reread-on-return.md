---
title: 'Love Notes re-reads its thread when the app returns to the front'
type: bugfix
ticket: ''
created: '2026-12-05'
status: built
baseline_revision: '6addb95d424d681eb9f2d45c90a9b305242287d2'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: []
deferred:
  - summary: >-
      Five unit test files still keep a local copy of setVisibility instead of importing tests/support/visibility.ts.
    evidence: |-
      DW-714's review moved the NotificationsBell kit's setVisibility into tests/support/visibility.ts and imported it from the new
      useRealtimeMessages.return.test.ts. These pre-existing files still define their own copy, against AGENTS.md's "Shared test
      helpers" rule (import, don't copy): src/components/Settings/__tests__/NotificationsPage.test.tsx:89,
      src/hooks/__tests__/useLoveNotesReadMarker.test.ts:38, src/hooks/__tests__/useBellVisitReads.test.ts:32,
      src/hooks/__tests__/useDailyDayRereads.test.ts:50, tests/unit/stores/dateRemindersAtLaunch.triggers.test.ts:158.
      Some differ (getter vs value, a narrower state type), so each needs a check that its restore still works once it imports the shared one.
    location: >-
      tests/support/visibility.ts
    severity: low
closes_deferred: [DW-714]
---

<intent-contract>

## Intent

**Problem:** Love Notes never re-reads its thread when the app comes back to the front. A phone suspends the Realtime socket in the background without a re-join, so a partner's note broadcast meanwhile is lost and waits for the next load; DW-607's catch-up (`catchUpOnJoin` → `refreshLocalCopy(LOVE_NOTES_COPY_KIND)` in `src/hooks/useRealtimeMessages.ts:423-426`) runs only on a re-join (DW-714).

**Approach:** In `useRealtimeMessages`, while the feed is enabled and signed in, listen for `visibilitychange` and, when the page is `visible`, call the same `refreshLocalCopy(LOVE_NOTES_COPY_KIND)` the re-join catch-up calls, mirroring `src/hooks/useBellListener.ts:54-62`. The refresher runs `fetchNotes(NOTES_PAGE_SIZE, { keepOlder: true })`, which merges by id into the shown thread, so no note shows twice and the shown thread stays on screen.

## Boundaries & Constraints

**Always:** Re-read only through `refreshLocalCopy(LOVE_NOTES_COPY_KIND)` (the catch-up path), never a direct `fetchNotes` or Supabase read in the hook. The listener exists only while `enabled && userId`, and is removed on unmount, sign-out, account switch and disable. A change to `hidden` reads nothing.

**Never:** Touch the thread's rendering (`MessageList.tsx`, epic 19's virtual list) or `notesSlice.ts`. No re-join, channel or snapshot change on return. No timer or polling. Do not edit the deferred-work ledger.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| R1 | Return to front | Feed enabled, signed in; `visibilitychange` with `visibilityState === 'visible'` | `refreshLocalCopy('love-notes')` called once | Refresher failures are logged by `localCopy` and never thrown |
| R2 | Going to background | Same, `visibilityState === 'hidden'` | No call | — |
| R3 | Not listening | `enabled: false`, or `userId` null, or after unmount | No call on `visible` | — |
| R4 | Note sent while hidden | A partner note inserted with no broadcast while the page is hidden | Shows after the page becomes visible, without a reload, once; notes already shown stay shown | — |

</intent-contract>

## Code Map

- `src/hooks/useRealtimeMessages.ts` -- the hook; `refreshLocalCopy` and `LOVE_NOTES_COPY_KIND` are already imported (lines 47-49). The catch-up at 423-426 is the path to reuse. Add the listener as its own `useEffect` after the main one (main effect ends at 816), keyed on `[enabled, userId]`. Add one line to the module header doc saying a return to the front re-reads the thread.
- `src/hooks/useBellListener.ts:53-62` -- the pattern to mirror.
- `src/stores/slices/notesSlice.ts:1302-1305` -- the love-notes refresher (`fetchNotes(..., { keepOlder: true })`, session-checked); read only, do not change.
- `src/hooks/__tests__/useRealtimeMessages.test.ts:1-104` -- the mock setup to copy for a new unit file; `src/hooks/__tests__/useRealtimeMessages.retry.test.ts:37-44` shows how `services/localCopy` is mocked; `src/hooks/__tests__/realtimeMessagesKit.ts` -- `USER_ID`, `PARTNER_ID`.
- `tests/e2e/notes/love-notes-read-marker.spec.ts:45-53` -- seeding a partner note through `supabaseAdmin` (an insert sends no broadcast); `tests/support/helpers/love-notes-partner.ts` -- `countThreadReads`, `openNotesUntilSubscribed`; `tests/support/helpers/love-notes.ts` -- `noteBubble`, `deleteOwnPairNotes`; `tests/support/helpers/events.ts` -- `resolveOwnPair`.

## Tasks & Acceptance

**Execution:**
- [x] `src/hooks/useRealtimeMessages.ts` -- add the `visibilitychange` effect (R1-R3) and the header line -- the fix.
- [x] `src/hooks/__tests__/useRealtimeMessages.return.test.ts` -- new unit file covering R1-R3: after the first clean join `refreshLocalCopy` has not been called; a `visible` event calls it once with `'love-notes'`; a `hidden` event does not; disabled, signed out and unmounted hooks do not. Set `document.visibilityState` with `Object.defineProperty` (configurable) and restore it after each test.
- [x] `tests/e2e/notes/love-notes-reread-on-return.spec.ts` -- new spec covering R4 on the worker's own pair: seed one earlier partner note, count thread reads before the goto, open `/notes` until SUBSCRIBED and every thread read has settled, see the earlier note; make the page hidden (`visibilityState` overridden to `hidden` + `visibilitychange`), insert a partner note with a unique uuid through `supabaseAdmin`, make it visible again and dispatch; wait for a new thread read to start (positive signal), then assert the new note's bubble is visible exactly once and the earlier note is still visible, with no reload. Teardown deletes both rows by content with `deleteOwnPairNotes`.

**Acceptance Criteria:**
- WHEN the change in `useRealtimeMessages.ts` is reverted, the new unit test and the new Playwright test shall fail.
- WHILE Love Notes is open, WHEN the app returns to the front, the thread shall show a note sent while it was away, without a reload.

## Implementation Notes

- Full route; implemented by a subagent. The fix is a separate `useEffect` in `src/hooks/useRealtimeMessages.ts` keyed on `[enabled, userId]`, calling `refreshLocalCopy(LOVE_NOTES_COPY_KIND)` on `visibilitychange` to `visible`, plus one header line.
- New unit file `src/hooks/__tests__/useRealtimeMessages.return.test.ts` (7 tests) and new spec `tests/e2e/notes/love-notes-reread-on-return.spec.ts` (note inserted through `supabaseAdmin`, which sends no broadcast; a `window.__sameDocument` marker proves no reload).
- Review patch: `setVisibility` moved from `NotificationsBellKit.tsx` into `tests/support/visibility.ts` (the kit re-exports it), imported by the new unit file.
- Revert check run on 2026-12-05: with the hook at the baseline, the unit file failed 2 of 7 (the two `visible` cases) and the spec failed at its wait for the re-read; restored afterwards.

## Plan Change Log

## Review Triage Log

### 2026-12-05 — Review pass
- verdicts: 2 findings — high 0, medium 0, low 1, false 1, maybe-false 0
- findings:
  - `[low]` `[patch]` The new unit file defines its own `setVisibility` although `NotificationsBellKit.tsx:23` exports one (AGENTS.md shared test helpers rule) — moved the helper to `tests/support/visibility.ts`, the kit re-exports it, the new file imports it; the five older local copies are pre-existing and filed in `deferred`.
  - `[false]` `[reject]` The plan records no result for the revert check the first acceptance criterion needs — the check was run in this build (unit file 2 of 7 failed, spec failed at the re-read wait, fix restored) and is now recorded in Implementation Notes and the Auto Run Result; the finding names no defect in the code.

## Design Notes

A separate effect rather than a branch inside the main effect: the main effect's re-run deps include the message handlers, and the return re-read needs none of its channel bookkeeping. A return and a socket re-join can both fire; two `fetchNotes` merging by id is already what an `online` refresh plus a re-join catch-up does.

```ts
useEffect(() => {
  if (!enabled || !userId) return;
  const onVisibility = () => {
    if (document.visibilityState !== 'visible') return;
    void refreshLocalCopy(LOVE_NOTES_COPY_KIND);
  };
  document.addEventListener('visibilitychange', onVisibility);
  return () => document.removeEventListener('visibilitychange', onVisibility);
}, [enabled, userId]);
```

## Verification

**Commands:**
- `npm run typecheck` -- expected: exit 0
- `npm run lint` -- expected: exit 0
- `npx vitest run src/hooks/__tests__/useRealtimeMessages` -- expected: all pass
- `npm run test:unit` -- expected: all pass
- `npx playwright test tests/e2e/notes/love-notes-reread-on-return.spec.ts tests/e2e/notes/love-notes-realtime.spec.ts` -- expected: all pass (needs `supabase start` on the pinned CLI)
- Revert the hook change, re-run the new unit file and the new spec -- expected: both fail; restore.

## Auto Run Result

Status: built

**Summary:** Love Notes now re-reads its thread whenever the app comes back to the front (`visibilitychange` to `visible`), through the same `refreshLocalCopy('love-notes')` catch-up a Realtime re-join runs, so a partner's note sent while the phone had the socket suspended shows without a reload, merged by id so it shows once (DW-714).

**Files changed:**
- `src/hooks/useRealtimeMessages.ts` -- the return-to-front re-read effect and a header line.
- `src/hooks/__tests__/useRealtimeMessages.return.test.ts` -- new: 7 unit tests (visible reads once, hidden reads nothing, disabled / signed out / unmounted / after disable / after sign-out read nothing).
- `tests/e2e/notes/love-notes-reread-on-return.spec.ts` -- new: a note inserted while the page is hidden shows once after it becomes visible, the earlier note stays, no reload.
- `tests/support/visibility.ts` -- new shared `setVisibility` for unit tests.
- `src/components/Navigation/__tests__/NotificationsBellKit.tsx` -- re-exports `setVisibility` from the shared file instead of defining it.

**Review findings:** 1 patch applied (low: duplicated `setVisibility` helper); 1 deferred (low: five older local `setVisibility` copies, pre-existing); 1 rejected as false (revert check unrecorded: it was run and is now recorded).

**Follow-up review recommendation:** false -- patched counts: high 0, medium 0, low 1.

**Verification:**
- `npm run typecheck` -- exit 0 (after the patch).
- `npm run lint` -- exit 0 (after the patch).
- `npx vitest run src/hooks/__tests__/useRealtimeMessages` -- 8 files, 85 tests passed.
- `npm run test:unit` -- 368 files, 6957 tests passed (after the patch).
- `npx playwright test tests/e2e/notes/love-notes-reread-on-return.spec.ts tests/e2e/notes/love-notes-realtime.spec.ts --project=chromium` -- 2 passed, row audit clean, local stack on CLI 3.5.0.
- Revert check: hook at baseline -> unit file 2 of 7 failed, spec failed at its re-read wait; fix restored.

**Residual risks:** Not checked on a real phone (the suspended socket is simulated by overriding `document.visibilityState`); the re-read path itself is the one reconnects already use. While the re-read is in flight the thread header shows its existing small loading spinner above the oldest note, as every reconnect refresh already does.
