---
title: 'A refused web take-over ask is repeated when the page returns to the front'
type: bugfix
ticket: ''
created: '2026-12-05'
status: built
baseline_revision: '924dbafac45f4a73805a1b89196b66e331c6afed'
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
      UNVERIFIED: a web take-over ask sent at the 15 s MAX_WAIT_MS cap, on a page that never goes quiet, may stay waiting for good.
    evidence: |-
      Carried over from DW-597's unverified half, which this build (re-ask on return to the front or focus) does not settle. Measured with Playwright's Chromium, an ask sent during the start-up request burst stayed waiting for good (src/services/webUpdates.ts header); whether an ask forced at the MAX_WAIT_MS cap on a page that keeps loading does the same is untested. Since this build, a later return to the front or focus re-asks, so the page is stuck only while it stays in front and busy. What would settle it: a Playwright run in Chromium that keeps the page loading past 15 s with a worker waiting and one window open, then checks whether the waiting worker activates.
    location: >-
      src/services/webUpdates.ts
    severity: low (unverified)
closes_deferred: [DW-597]
---

<intent-contract>

## Intent

**Problem:** `src/services/webUpdates.ts` asks a waiting service worker to take over only from `onNeedRefresh`, which vite-plugin-pwa calls once per waiting worker. When the worker refuses because a second window is open, nothing asks again after that window closes, so the page stays under the older worker (whose precache lacks the newer build's lazy views) until a refresh (DW-597).

**Approach:** Whenever the page comes back to the front (`visibilitychange` to `visible`) or gains focus while `registration.waiting` is set, ask again through the same `whenQuiet` path and `offer()`, sharing the one-pending-ask guard with `onNeedRefresh`. Nothing reloads the page or shows a message.

</intent-contract>

## Tasks & Acceptance

- `src/services/webUpdates.ts` -- factor the guarded `whenQuiet` → `offer()` ask out of `onNeedRefresh`; add one `visibilitychange` listener on `document` and one `focus` listener on `window` that call it when `document.visibilityState === 'visible'` and `registration?.waiting` is set; update the module header to say a refused ask is repeated on return to the front.
- `tests/unit/services/webUpdates.test.ts` -- tests: after a first ask, `visibilitychange` (visible) and `focus` each ask again once quiet while a worker waits; neither asks when no worker is waiting (positive signal: the `waiting` getter was read); a `visibilitychange` to `hidden` does not ask (positive signal: `visibilityState` was read). Remove the listeners each test's `startWebUpdates` added in `afterEach`, so the shuffled CI order cannot let one test's listeners fire in another.

**Acceptance Criteria:**
- WHEN the page returns to the front or gains focus while a worker is waiting, the page shall post `TAKE_OVER` with its script to that worker once the page has gone quiet.
- WHEN the page returns to the front or gains focus while no worker is waiting, the page shall post nothing.
- WHILE the page is hidden, a visibility change shall post nothing.
- The page shall never reload or show a message.

## Implementation Notes

Oneshot: two files, about 80 changed lines, one localized behaviour. Risk low: the change only sends the ask more often; the worker still decides (`src/sw.ts` takes over only for its own build's script and one open window), and the page never reloads. The ledger entry's unverified half (an ask sent at the `MAX_WAIT_MS` cap on a page that never goes quiet may stay waiting for good) is not settled by this change; a later return to the front now re-asks, which narrows it.

Files touched: `src/services/webUpdates.ts` (the guarded ask moved into `ask()`, shared by `onNeedRefresh` and the new `askAgainIfWaiting` listener on `visibilitychange` and `focus`; header updated) and `tests/unit/services/webUpdates.test.ts` (five tests under "a refused ask", plus `afterEach` removal of the page listeners each test's `startWebUpdates` added). The listeners are never removed in the app: `startWebUpdates` runs once per page (`src/main.tsx`). A return while `registration` is not yet known (before `onRegisteredSW`) asks nothing, as no worker can be read then; `onNeedRefresh` still covers that start. With the `webUpdates.ts` change reverted, all five new tests fail (run 2026-12-05).

## Verification

**Commands:**
- `npx vitest run tests/unit/services/webUpdates.test.ts` -- expected: all pass; the new "asks again" tests fail with the `webUpdates.ts` change reverted.
- `npm run typecheck` -- expected: exit 0.
- `npm run lint` -- expected: exit 0.
- `npm run test:unit` -- expected: all pass.

## Review Triage Log

### 2026-12-05 — Review pass
- verdicts: 2 findings — high 0, medium 0, low 2, false 0, maybe-false 0
- findings:
  - `[low]` `[defer]` DW-597's unverified half (an ask at the `MAX_WAIT_MS` cap may stay waiting) is closed with the entry but recorded nowhere new — real: the Residual risks rule and AGENTS.md require it in the ledger; added to this plan's `deferred` list as an unverified item, which the loop files when DW-597 closes.
  - `[low]` `[patch]` The focus test did not check that the re-ask waits for a quiet page, so a focus handler calling `offer()` directly would pass — real (the visibility test checks it, the focus test did not); added `expect(postMessage).toHaveBeenCalledTimes(1)` right after the `focus` dispatch.


## Auto Run Result

Status: built

**Summary:** A page whose take-over ask a waiting service worker refused (a second window was open) now asks again, through the same quiet-page wait and `offer()`, each time it comes back to the front or gains focus while a worker still waits. Nothing reloads the page or shows a message. Resolves DW-597's reachable half.

**Files changed:**
- `src/services/webUpdates.ts` — the guarded ask is now `ask()`, shared by `onNeedRefresh` and a `visibilitychange`/`focus` listener that asks only while visible and a worker waits; header explains the repeat.
- `tests/unit/services/webUpdates.test.ts` — five tests for the repeat (back to the front, focus, both together share one ask, no worker waiting, page hidden), with per-test listener cleanup.

**Review findings:** 2 (quick lens). Patched 1 low: the focus test now checks nothing is posted before the page goes quiet. Deferred 1 low: DW-597's unverified half (an ask at the 15 s cap on a never-quiet page may stay waiting) is carried into this plan's `deferred` list. Rejected: none.

**Follow-up review recommended:** false — patched: high 0, medium 0, low 1.

**Verification:** `npx vitest run tests/unit/services/webUpdates.test.ts` 14/14 passed; with the `webUpdates.ts` change reverted the 5 new tests failed. `npm run typecheck` exit 0, `npm run lint` exit 0, `npm run test:unit` 367 files / 6946 tests passed (after the review patch).

**Residual risks:** UNVERIFIED whether an ask forced at the `MAX_WAIT_MS` cap on a page that keeps loading stays waiting for good (filed in `deferred`); a page that stays in front and busy is not re-asked until it next returns to the front or gains focus.
