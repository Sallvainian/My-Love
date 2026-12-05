---
title: 'DW-719: the partner-events listener keeps retrying a refused subscribe instead of giving up'
type: bugfix
ticket: ''
created: '2026-12-05'
status: built
baseline_revision: '279b24659326b787a368aa782fad6788361cfaf7'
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
deferred: []
---

<intent-contract>

## Intent

**Problem:** `listenToPartnerEvents` (`src/api/listenToPartnerEvents.ts:71-76`) stops for good after `RETRY_CONFIG.maxRetries` refused subscribes (about half a minute), and its hooks restart it only when the session or the online flag changes, so after a start during a longer connection problem every routed partner-event listener (picks, `daily_nudge`, `partner_linked`, the re-join catch-up, streak, link, dates, bell) stays silent until the app is reopened.

**Approach:** Remove the give-up at its own layer: after the doubling backoff reaches its ceiling, keep retrying at the capped delay (`retryDelay`, capped at `RETRY_CONFIG.maxDelay`, 30 s) for as long as the listener is active and the device is online. Cancel, the offline stop, and the hand-back of a late subscription stay exactly as they are. Add a unit test that a subscribe refused more than `maxRetries` times still subscribes once the server accepts; it must fail with the change reverted.

</intent-contract>

## Tasks & Acceptance

- `src/api/listenToPartnerEvents.ts` -- drop the `maxRetries` give-up branch; keep counting retries (for the log and the delay), so the delay grows to and then stays at `maxDelay`; update the file comment and the debug log (no `/maxRetries` denominator).
- `tests/unit/api/listenToPartnerEvents.test.ts` -- replace "gives up after the retry ceiling and says so" with "keeps retrying at the capped delay past the retry ceiling and subscribes once the server accepts": reject `maxRetries + 2` times, then resolve; assert each retry after the ceiling waits exactly `maxDelay`, that the subscription is then held (no further attempts, `onRetry` count), and that `stop` releases it. The replaced test asserted the give-up this fix removes, so its narrowing is the point of the change.
- `src/hooks/useDailyPickListener.ts` -- correct the file comment (lines 13-17) that says the listener gives up; the `fullMountsSubscribed` fallback stays, as App's mount still holds no subscription while its retries run.

AC: WHEN `subscribePartnerEvents` is refused more than `RETRY_CONFIG.maxRetries` times and then accepted, while the listener is active and the device online, the listener shall subscribe and hold that subscription until cancelled.
AC: WHEN the listener is cancelled or the device is offline at a retry, the listener shall make no further attempt (existing tests stay green unchanged).

## Implementation Notes

Oneshot: about 30 changed lines across one source file, its test and one comment. Retrying forever is bounded by `maxDelay`: at most one session read, partner lookup and `setAuth` per 30 s per listener, and only while `subscribePartnerEvents` rejects (it resolves with a no-op when signed out, and a missing partner does not reject). `armMoodReopen` in `moodSyncService` keeps its own ceiling: a different layer (the registry's re-open after CLOSED), not named by DW-719.

Done 2026-12-05: removed the give-up branch in `src/api/listenToPartnerEvents.ts` (the import of `RETRY_CONFIG` went with it; the debug line no longer prints a `/5` denominator); replaced the give-up test in `tests/unit/api/listenToPartnerEvents.test.ts` with one that is refused 7 times (`maxRetries + 2`), checks each retry past the ceiling waits exactly 30 s, then subscribes, holds and releases; corrected the `src/hooks/useDailyPickListener.ts` file comment. Red check: with `src/api/listenToPartnerEvents.ts` restored from the baseline, the new test fails and the other 7 pass; with the change, all 8 pass. No surprises.

## Plan Change Log

## Review Triage Log

### 2026-12-05 — Review pass
- verdicts: 3 findings — high 0, medium 0, low 3, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` `src/api/realtimeRetry.ts` header still called the table a bounded backoff shared with the same stop by both users — verified at lines 1-10; rewrote it to say only `armMoodReopen` stops after `maxRetries` and `listenToPartnerEvents` keeps retrying at `maxDelay`.
  - `[low]` `[patch]` effect comments at `src/hooks/useDailyPickListener.ts:90` and `src/hooks/usePartnerStreakListener.ts:45` still said "on a bounded backoff" — verified; now "at a capped delay".
  - `[low]` `[patch]` the new inline comment in `src/api/listenToPartnerEvents.ts` tied the capped delay to `maxRetries`, which `retryDelay` never reads — verified against `realtimeRetry.ts:19-21`; reworded to "once `retryDelay` reaches `RETRY_CONFIG.maxDelay`, it stays there".

## Verification

**Commands:**
- `npx vitest run tests/unit/api/listenToPartnerEvents.test.ts src/hooks/__tests__/` -- expected: all pass; the new test fails with the source change reverted.
- `npm run typecheck` -- expected: exit 0.
- `npm run lint` -- expected: exit 0.
- `npm run test:unit` -- expected: all pass.

## Auto Run Result

Status: built

**Summary:** `listenToPartnerEvents` no longer gives up after `RETRY_CONFIG.maxRetries` refused subscribes; once its doubling backoff reaches 30 s it keeps retrying every 30 s while the listener is active and the device online, so every routed partner-event listener (picks, nudges, partner linked, re-join catch-up, streak, link, dates, bell) comes back by itself after a longer connection problem. Cancel, the offline stop and the hand-back of a late subscription are unchanged.

**Files changed:**
- `src/api/listenToPartnerEvents.ts` -- give-up branch removed; file comment and debug line updated.
- `tests/unit/api/listenToPartnerEvents.test.ts` -- the give-up test replaced by one refused 7 times (past the ceiling), checking the 30 s capped waits, the eventual held subscription and its release. The old test asserted the give-up this fix removes, so it could not be kept.
- `src/hooks/useDailyPickListener.ts` -- file comment and effect comment corrected.
- `src/hooks/usePartnerStreakListener.ts` -- effect comment corrected.
- `src/api/realtimeRetry.ts` -- header comment says which user stops at `maxRetries`.

**Review findings:** 3 low, all patched (stale or misleading comments); 0 deferred; 0 rejected. Patched counts by verdict: high 0, medium 0, low 3.

**Follow-up review recommended:** false (only low entries patched).

**Verification:** new test fails with `src/api/listenToPartnerEvents.ts` restored from the baseline and passes with the change; `npx vitest run tests/unit/api/listenToPartnerEvents.test.ts src/hooks/__tests__/` 24 files / 292 tests passed; `npm run typecheck` exit 0; `npm run lint` exit 0; `npm run test:unit` 368 files / 6958 tests passed (run again after the review patches, same results).

**Residual risks:** none. While the server keeps refusing, each active listener now makes one subscribe attempt (session read, partner lookup, `setAuth`) every 30 s and logs its failure line each time; that is the intended trade.
