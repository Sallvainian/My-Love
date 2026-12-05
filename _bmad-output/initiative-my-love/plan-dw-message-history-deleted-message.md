---
title: "Swiping Home's message card to a day whose message was deleted shows a message for that day"
type: bugfix
ticket: ''
created: '2026-12-05'
status: built
baseline_revision: 'b402182f7fe107a5629f5c2633a96d61fd60611c'
route: oneshot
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
      Deleting the custom message Home's card shows on a past day sends the card back to today, while switching it off keeps the card on that day.
    evidence: |-
      Pre-existing, seen while fixing DW-700, not caused by it. deleteCustomMessage calls loadMessages (src/stores/slices/messagesSlice.ts:800); loadMessages sets currentMessage to null because the shown id has left messages (:312); `!shown` then calls updateCurrentMessage (:335), which sets currentIndex to 0 (:497). The switch-off path keeps the card on the earlier day (test "keeps Home's card on an earlier day when the message shown for it is switched off" in tests/unit/stores/updateCurrentMessageStaleCache.test.ts), so the two paths disagree. Read in code, not run in the app; the delete happens on a Settings page, so the user sees the jump only on returning to Home.
    location: >-
      src/stores/slices/messagesSlice.ts:299-338
    severity: low
closes_deferred: [DW-700]
---

<intent-contract>

## Intent

**Problem:** In `src/stores/slices/messagesSlice.ts`, `navigateToPreviousMessage` and `navigateToNextMessage` use the id remembered for the target day in `messageHistory.shownMessages` whenever one exists. `deleteCustomMessage` never removes a deleted custom message's id from that map, so for a day whose remembered message was deleted the lookup in `messages` finds nothing and `currentMessage` is not set: the day counter moves and Home's card keeps the previous day's message (DW-700).

**Approach:** In both navigation actions, treat a remembered id that is not in `messages` as a miss: pick that day's message from the rotation pool with `getDailyMessage` and remember it in place of the stale id, as `updateCurrentMessage` already does for today. A remembered id that is still loaded but is now a draft keeps showing on the past day it was shown (the ledger notes that may be intended, and the intent fixes only the not-found case).

</intent-contract>

## Tasks & Acceptance

**Execution:**
- [x] `src/stores/slices/messagesSlice.ts` -- in `navigateToPreviousMessage` and `navigateToNextMessage`, change the cache-miss condition from `!messageId` to also cover an id absent from `messages`, so the re-pick runs and overwrites the stale entry -- the not-found case currently sets nothing.
- [x] `tests/unit/stores/updateCurrentMessageStaleCache.test.ts` -- in the "today's custom message made a draft while the app is open" describe (real `deleteCustomMessage` over the faked server and fake-indexeddb copy), add two tests: (1) yesterday remembers MINE, MINE is deleted while Home is on today, swipe back → `currentIndex` 1, `currentMessage` is `getDailyMessage(rotation pool, yesterday)` and that id replaces MINE for yesterday; (2) the same with the card two days back when MINE is deleted, swipe forward → the same checks for yesterday. Each test asserts first that the re-pick differs from the message on screen before the swipe, so a no-op swipe fails. Both must fail with the source change reverted.

**Acceptance Criteria:**
- WHEN the user swipes Home's message card back to a day whose remembered message was deleted, the card shall show that day's pick from the current rotation pool and the day counter shall move to that day.
- WHEN the user swipes Home's message card forward to a day whose remembered message was deleted, the card shall show that day's pick from the current rotation pool.
- WHEN such a day is re-picked, the new pick shall be remembered for that day in place of the deleted message's id, so returning to the day shows the same message.
- WHILE a remembered message for a past day is still loaded, swiping to that day shall keep showing it.

## Implementation Notes

Oneshot: a two-line condition change in one file plus two unit tests, well under 100 lines.

- `src/stores/slices/messagesSlice.ts`: both swipe actions now treat a remembered id missing from `messages` as a miss (re-pick with `getDailyMessage` over the rotation pool, remembered in place of the stale id). Kept inline in both actions rather than a shared helper: the two already repeat the same lookup block, and the change is one condition each.
- `tests/unit/stores/updateCurrentMessageStaleCache.test.ts`: nested describe "swiping to a day whose remembered message was deleted (DW-700)" inside the existing draft describe, using the real `deleteCustomMessage` over the faked server; header note updated. Both tests failed with the source change reverted (`expected 2 not to be 2`, `expected 1 not to be 1`: the card kept the previous message) and pass with it.
- Observed, not changed: deleting the custom message while the card is on the day that shows it makes `loadMessages` find no shown message and call `updateCurrentMessage`, which sends the card back to today. That is existing behaviour outside this intent.
- Verification: the spec file 10/10, `npm run typecheck` 0, `npm run lint` 0, `npm run test:unit` 367 files / 6949 tests passed.
- Review patch: added "keeps showing a message remembered for the day that is now a draft", covering the fourth acceptance criterion through both swipe actions. Swapping `messages` for `rotationPool` in either action's condition turns it red (checked once per action).

## Plan Change Log

## Review Triage Log

### 2026-12-05 — Review pass
- verdicts: 2 findings — high 0, medium 0, low 2, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` The fourth acceptance criterion (a remembered message still loaded as a draft keeps showing on its past day) has no test, so checking `rotationPool` instead of `messages` would pass every test — confirmed: no test swiped to a day remembering a draft. Added "keeps showing a message remembered for the day that is now a draft" (swipe back, back, forward), which fails with either action's condition switched to `rotationPool`. The reviewer's side note that the second test's setup does not prove MINE was shown from memory is setup only; that test's checks after the delete do not depend on it.
  - `[low]` `[defer]` Deleting the message Home's card shows on a past day sends the card back to today, and the plan noted it only in Implementation Notes — confirmed in code (`messagesSlice.ts:800`, `:312`, `:335`, `:497`); pre-existing, not caused by this change. Added to `deferred` for the ledger.

## Verification

**Commands:**
- `npx vitest run tests/unit/stores/updateCurrentMessageStaleCache.test.ts` -- expected: all tests pass; the two new tests fail with the `messagesSlice.ts` change reverted.
- `npm run typecheck` -- expected: exit 0.
- `npm run lint` -- expected: exit 0.
- `npm run test:unit` -- expected: all tests pass.

## Auto Run Result

Status: built

**Summary:** Swiping Home's message card back or forward to a day whose remembered message was deleted now shows that day's pick from the rotation pool and remembers it in place of the deleted id (DW-700). A remembered message that is still loaded, even as a draft, keeps showing on its past day.

**Files changed:**
- `src/stores/slices/messagesSlice.ts` -- `navigateToPreviousMessage` and `navigateToNextMessage` treat a remembered id missing from `messages` as a miss.
- `tests/unit/stores/updateCurrentMessageStaleCache.test.ts` -- three tests: swipe back and swipe forward to a day whose message was deleted (both red with the fix reverted), and a draft remembered for a past day still shows (red with either condition switched to the rotation pool).
- `_bmad-output/initiative-my-love/plan-dw-message-history-deleted-message.md` -- this plan.

**Review (quick lens):** 2 findings, both low. 1 patch applied (test for the draft case). 1 deferred (deleting the message shown on a past day sends the card to today; pre-existing). None rejected.

**Follow-up review recommended:** false (patched: high 0, medium 0, low 1).

**Verification:** `npx vitest run tests/unit/stores/updateCurrentMessageStaleCache.test.ts` 11/11 passed; `npm run typecheck` exit 0; `npm run lint` exit 0; `npm run test:unit` 367 files, 6950 tests passed.

**Residual risks:** the deferred card-to-today jump above, filed in `deferred`. Not run in the app; the store is covered by unit tests only, as the intent asked.
