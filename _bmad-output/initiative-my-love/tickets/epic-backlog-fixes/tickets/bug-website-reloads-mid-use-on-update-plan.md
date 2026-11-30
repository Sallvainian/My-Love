---
title: 'The website reloads without warning when a new build arrives, losing a half-typed love note'
type: bugfix
ticket: '1'
created: '2026-11-29'
status: done
baseline_revision: '862c431ccfc15d5b34be9cdb63bfe9ef7507f851'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context: []
deferred:
  - summary: >-
      NotificationsBell.kinds.test.tsx's "a tap on a daily_both_answered line reads its kind and opens daily" fails on main.
    evidence: |-
      `npx vitest run src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx` fails 1 of 55 on 862c431ccfc15d5b34be9cdb63bfe9ef7507f851 with no changes applied (2026-11-30): `setView` is never called with 'daily'. 1a803406 made an earlier day's both-answered line open Past questions at that day, and the test's line fixture is likely dated to a day other than the host's today, so the expectation depends on the host clock.
    location: >-
      src/components/Navigation/__tests__/NotificationsBell.kinds.test.tsx:189-204
    severity: medium
  - summary: >-
      A web page's take-over ask is sent once per waiting worker, so after a refusal it is never repeated and the page stays under the older worker until a refresh.
    evidence: |-
      `src/services/webUpdates.ts` asks from `onNeedRefresh`, which vite-plugin-pwa calls once per waiting worker (workbox-window `waiting`). When the worker refuses because a second window is open, and that window later closes, nothing asks again; the newer build's page stays under the older worker, whose precache lacks the newer build's lazy views, so opening one offline fails until the next refresh. Unverified half: whether an ask sent at the 15 s `MAX_WAIT_MS` cap on a page that never goes quiet also stays waiting for good, as an ask during the startup burst did in Playwright's Chromium.
    location: >-
      src/services/webUpdates.ts
    severity: low

followup_review_recommended: false
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `src/sw.ts:52` calls `skipWaiting()` at the top level, so every new service worker takes over open pages the moment it installs, and vite-plugin-pwa's `autoUpdate` register code (`vite.config.ts:76`, no `onNeedReload`) then calls `window.location.reload()`, dropping whatever the person was typing.

**Approach:** A new worker waits after installing and takes over a page only when that page already runs the worker's own build; the page never reloads itself. A refresh fetches the newer build's page from the network, that page asks the waiting worker to take over, and it does so without a reload.

**Decisions (owner, 2026-11-29):**
- 1a: the waiting worker takes over only when the asking page is the one open window (`self.clients.matchAll({ type: 'window', includeUncontrolled: true })` returns one); with more windows open it keeps waiting, so no older window loses its files.

## Boundaries & Constraints

**Always:** Background Sync for moods, offline launch and the navigation rule (network first, saved copy when offline or after 3 s) behave as today. `clientsClaim()` stays, so a first-ever install still controls the page it was installed from. No toast, banner or dialog about a web update.

**Never:** Touch the native shell's updater (`src/services/nativeUpdates.ts`, `UpdateToast`, `UpdateConfirmDialog`). Keep a typed note across a refresh the person makes. Put a test build in `dist/`. Add a webkit project to `playwright.config.ts`.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Update found mid-session | Page runs build A; worker B installs | B waits; no reload; A's lazy views still load from A's saved files | No error expected |
| Refresh after B installed | Page reloads, network serves B's page | B's page asks, B takes over, no second load | No error expected |
| Launch straight after a deploy | Page opened on B under worker A; B installs seconds later | B takes over that page with no reload, typed text kept | No error expected |
| Page came from the saved copy | Network slow or offline, page is build A, B waiting | B refuses and keeps waiting | No error expected |
| All pages closed | B waiting, last page closes | Browser activates B; next open runs B | No error expected |
| Two windows open | One window refreshed onto B, another still on A | B refuses and keeps waiting | No error expected |
| Malformed message | Message without the page's script address | Ignored | No error expected |

</frozen-after-approval>

## Code Map

- `src/sw.ts:50-53` -- top-level `self.skipWaiting()` (remove) and `clientsClaim()` (keep); `precacheAndRoute(self.__WB_MANIFEST)` at :61 (the injection point must appear exactly once, so do not read `__WB_MANIFEST` a second time).
- `workbox-precaching` `getCacheKeyForURL(url)` -- returns a key only for addresses in this worker's own precache list: the "is this page my build" test.
- `src/main.tsx:21-40` -- registers via `virtual:pwa-register`; its `onNeedRefresh` never runs in `autoUpdate` mode. Move the web branch into a new `src/services/webUpdates.ts` (beside `nativeUpdates.ts`) so it can be unit-tested; `main.tsx` calls `startWebUpdates()`.
- `node_modules/vite-plugin-pwa/dist/client/build/register.js` -- in `prompt` mode every waiting worker (one already waiting at load included, via workbox-window's `wasWaitingBeforeRegister`) calls `onNeedRefresh`, and a later `controlling` update calls `onNeedReload`, or `window.location.reload()` when none is passed.
- `vite.config.ts:76` -- `registerType: 'autoUpdate'` becomes `'prompt'`; update the comment at `sw.ts:50`.
- `tests/unit/services/swMoodSync.test.ts:13-22,188-193` -- the harness for importing `@/sw` with workbox mocked; add `getCacheKeyForURL` to its `workbox-precaching` mock and copy the harness for the new test.
- `tests/support/helpers/offline.ts` `goOffline`, `welcome-splash.ts` `dismissWelcomeSplash`, `auth/worker-pool.ts` `getWorkerPairEmails`; sign-in through the form as `tests/e2e/auth/login.spec.ts:171-175` does, with `TEST_USER_PASSWORD`.
- Measured: `npx vite build --mode test --outDir <dir> --emptyOutDir` takes about 3 s, and two builds differ in every lazy view's file name (`Settings-*.js`, `MoodTracker-*.js`, `love-notes-*.js`…), so an unopened view offline tells which worker is in charge.
- `src/sw.ts:89-95` -- the navigation route: `NetworkFirst` into the runtime cache `navigation-cache`, shared by every worker and holding whatever page the network last returned, whichever worker fetched it. `vite.config.ts:83-89` keeps HTML out of the precache (`globIgnores: ['**/*.html']`) so `PrecacheRoute` cannot answer navigations; `src/sw.ts:63` `precacheAndRoute` is registered before the navigation route, and Workbox answers with the first registered route that matches.
- `workbox-precaching` `matchPrecache(url)` -- reads this worker's own precached copy of `url`, keyed by its own revision, so two workers' copies of `index.html` never mix.
- `vite.config.ts:128-132` -- `visualizer({ filename: 'dist/stats.html' })` writes that path relative to the working directory whatever `--outDir` is (`node_modules/rollup-plugin-visualizer/dist/plugin/index.js:139-140`), so every test build writes `dist/stats.html`; `emitFile: true` with `filename: 'stats.html'` writes it into the build's own output folder instead (still `dist/stats.html` for `npm run build`; `public/.assetsignore` keeps it off the site).
- Measured 2026-11-30 (orchestrator): in this Playwright harness a new page opened with the context offline, or with the copy server stopped, fails its navigation with `net::ERR_FAILED` even with no update at all, so a cold offline launch cannot be checked here as written; an offline `page.reload()` of a page the worker controls was not tried.

## Tasks & Acceptance

**Execution:**
- [x] `tests/e2e/offline/web-update-no-reload.spec.ts` -- write first and run against the unfixed code; it must fail on the reload. `beforeAll` builds two copies (A, B) into a per-worker folder under `test-results/` and starts a small Node static server on a free `localhost` port that serves one copy at a time (unknown paths answer `index.html`) and can be stopped. Sign in on that address, open Love Notes, type without sending, mark `window`, count main-frame navigations. Cases: (1) switch to B, call `registration.update()`, wait for a waiting worker: no navigation, marker and text kept, no `update-toast`/`update-confirm-layer` and no update text, then open an unopened view (Settings) and it renders with no error screen; (2) one `page.reload()`: no waiting worker, the page is controlled, no further navigation, then stop the server, `goOffline`, open an unopened view (Mood) and it renders; (3) after B installs, close every page and open a new one: same offline check; (4) launch straight after a deploy: close on A, switch to B, open a new page, type at once, B installs: no navigation, text kept, offline unopened view renders. In case (1), before opening the unopened views, wait past the page's take-over ask (longer than `QUIET_MS` after the worker starts waiting, with nothing loading) and check the new worker is still waiting and the navigation count unchanged, so the case goes red if the worker took over a page of another build; check the navigation count again at the end. The spec's two builds must not write anything into `dist/` (see the `vite.config.ts` visualizer task). -- criterion 4.
- [x] `src/sw.ts` -- remove the top-level `skipWaiting()`; add a `message` listener for `{ type: 'TAKE_OVER', script }` that calls `skipWaiting()` only when `getCacheKeyForURL(script)` finds it and only when that page is the one open window (decision 1a). -- criteria 1–3.
- [x] `src/sw.ts`, `vite.config.ts` -- the page served offline, or after the 3 s network timeout, is the precached `index.html` of the worker in charge, never another build's: precache `index.html` (let it into `injectManifest` `globPatterns`, keep other HTML out), register the navigation route before `precacheAndRoute` so an online navigation still goes to the network first and never to the precache, and make the navigation handler's fallback (offline, a network error, or the 3 s timeout) `matchPrecache('index.html')`; stop writing navigations into `navigation-cache` and delete that cache on activate. Check the precache install still caches `index.html` when the host answers `/index.html` with a redirect to `/` (Cloudflare Workers assets' default `html_handling`). -- Boundaries (offline launch), criteria 2–3.
- [x] `vite.config.ts` -- the visualizer writes `stats.html` into the build's own output folder (`emitFile: true`, `filename: 'stats.html'`), so a test build into `test-results/` never touches `dist/`. -- Never list.
- [x] `src/services/webUpdates.ts`, `src/main.tsx`, `vite.config.ts` -- `registerSW({ immediate: true, onNeedRefresh: offer, onNeedReload: () => {}, onOfflineReady, onRegisterError })`; `offer` posts `TAKE_OVER` with `import.meta.url` (the main bundle's address) to `registration.waiting`, once the page has gone quiet (see Plan Change Log, KEEP). Switch to `prompt`. -- criteria 1–2.
- [x] `tests/unit/services/swTakeOver.test.ts`, `tests/unit/services/webUpdates.test.ts`, `tests/unit/services/swNavigation.test.ts` -- unit-test the matrix rows: take over for the page's own build, refuse another build, a second open window and a malformed message, never reload, offer on every waiting worker; and the navigation handler: online it answers from the network, offline, on a network error and after 3 s it answers with this worker's precached `index.html`, and it never writes a navigation into a runtime cache. A browser check of an offline load of the page goes in the spec too if Playwright can make one (try an offline `page.reload()` of a controlled page; see the Code Map's measured note); if it cannot, say so in Implementation Notes. -- criterion 4.

**Acceptance Criteria:**
- Given a newer build installs while a page is open, when it is found, then the page does not reload, typed text stays, and no update message appears.
- Given a newer build installed during the session, when the person refreshes once, then the newer build runs with its worker in charge, and an unopened view loads offline straight after.
- Given the page is still on the older build, when an unopened view is opened, then it works as on the older build.

## Design Notes

Why wait instead of keeping `skipWaiting()` and dropping only the reload: activating a new worker deletes the old build's files from the shared precache, and the server no longer has them, so the still-open older page would hit an error screen on its next unopened view (criterion 3).

```ts
self.addEventListener('message', (event) => {
  const { type, script } = (event.data ?? {}) as { type?: string; script?: string };
  if (type === 'TAKE_OVER' && script && getCacheKeyForURL(script)) void self.skipWaiting();
});
```

Why the offline page must come from the worker's own precache: once a new worker can wait, the shared `navigation-cache` and the worker in charge drift apart. A page refreshed onto B while B waits (a second window open, or the page saved after the 3 s timeout) leaves B's page in that cache under worker A, whose precache has none of B's files; and an update found mid-session, then the app closed, activates B with A's page still in that cache, while B's activation deletes A's files. Either way the next offline load gets a page whose main script nothing can serve, and the app does not start offline. Each worker's own precached `index.html` always matches the files that worker holds.

Note: the deploy carrying this fix is delivered by today's worker, but the fixed worker no longer skips waiting, so that update should not reload either; the browser test proves only builds after it.

## Verification

**Commands:**
- `npm run typecheck`, `npm run lint`, `npm run test:unit` -- expected: all green (`NotificationsBell.kinds.test.tsx`'s `daily_both_answered` tap fails on the baseline too; deferred).
- `npx vitest run tests/unit/services/swNavigation.test.ts tests/unit/services/swTakeOver.test.ts tests/unit/services/webUpdates.test.ts tests/unit/services/swMoodSync.test.ts` -- expected: green.
- After the spec runs, `dist/` holds nothing the spec wrote (no new `dist/stats.html`) -- expected: unchanged.
- `npx playwright test tests/e2e/offline/web-update-no-reload.spec.ts tests/e2e/offline/love-notes-offline-send.spec.ts` -- expected: red on the baseline, green after the fix (local Supabase running, port 5173 free or this worktree's).
- The same spec once in WebKit through a throwaway config in the scratchpad that adds a webkit project -- expected: green, or UNVERIFIED in the report if Playwright's WebKit cannot run service workers.


## Implementation Notes

- 2026-11-30: `baseline_revision` moved from `bfab0b49dd47f9f5861849c268baf3e47721fb90` (the plan's approval, 79 commits back) to `862c431ccfc15d5b34be9cdb63bfe9ef7507f851`, the HEAD the build started from, so the review diff holds only this build.
- Deviation from the plan's Design Notes: the page does not post `TAKE_OVER` at once. Measured in Playwright's Chromium, a take-over asked during a freshly loaded page's burst of requests stayed waiting for good, while the same ask a few seconds later took over at once. `src/services/webUpdates.ts` asks once the page has loaded nothing for `QUIET_MS` (1 s), or after `MAX_WAIT_MS` (15 s) at the latest; one pending ask covers every worker found meanwhile. Not measured in stock Chrome or Safari.
- `/mood` now opens Daily, so the spec's unopened-view checks use Settings and Photos instead of Mood.
- Outside the Code Map: `vitest.config.ts` aliases `virtual:pwa-register` to `tests/support/stubs/pwa-register.ts` so `webUpdates.ts` loads in a unit test; the spec's `buildCopy` retries inside `expect(...).toPass`, because Vite refuses two simultaneous builds of the project and each Playwright worker builds its own pair into `test-results/`.
- In the "one refresh" case the browser may hand the reloaded page to the new worker by itself, so that test proves nothing is waiting any more and the page is controlled, then proves the new worker serves an unopened view offline; it does not require a `controllerchange`.
- Verified by the orchestrating session: typecheck and lint clean; `npm run test:unit` 5935 of 5936, the one failure (`NotificationsBell.kinds.test.tsx`, the `daily_both_answered` tap) fails identically on the baseline `862c431ccfc15d5b34be9cdb63bfe9ef7507f851`; the two Playwright specs 7 of 7 green; the new spec 4 of 4 red with `src/sw.ts`, `src/main.tsx` and `vite.config.ts` reverted to the baseline; the new spec 4 of 4 green once in WebKit through a throwaway scratchpad config.
- 2026-11-30 (rebuild after the loopback): `src/sw.ts` answers a navigation with its own handler (network, then `matchPrecache('index.html')` offline, on a network error or after 3 s; no runtime cache) registered before `precacheAndRoute`, and deletes `navigation-cache` on activate; `vite.config.ts` precaches the root `index.html` only and the visualizer uses `emitFile`. Workbox copies a redirected precache response (`PrecacheStrategy.js:220`), so a host redirecting `/index.html` to `/` still caches it (read, not run against Cloudflare). Playwright could make an offline `page.reload()` of a controlled page, so the spec has a fifth case (two windows, one refreshed onto B while A is in charge, then reloaded offline); it goes red with the old `NetworkFirst` + `navigation-cache` handler. The spec counts document `load` events (an SPA view push also fires `framenavigated`), and waits past the take-over ask on a quiet-page signal rather than a pause. Unit tests, typecheck and lint green except the deferred `NotificationsBell.kinds` failure; both Playwright specs 8 of 8 green, new spec 5 of 5 green in WebKit; `dist/` untouched.
- Verified by the orchestrating session after the rebuild: typecheck and lint clean; `npm run test:unit` 5943 of 5944 (only the deferred `NotificationsBell.kinds` failure); the four service-worker unit files 46 of 46; both Playwright specs 8 of 8 in Chromium; the new spec 5 of 5 red with `src/sw.ts`, `src/main.tsx` and `vite.config.ts` at the baseline, case (1) red with the worker's `getCacheKeyForURL` check disabled, 5 of 5 green once in WebKit through a throwaway scratchpad config; no `dist/` after the runs.

## Plan Change Log

### 2026-11-30 — Review pass 1 loopback (bad_plan)
- Trigger: review finding "the offline saved copy can be a build the controlling worker cannot run" (`src/sw.ts` `navigation-cache`), verified `medium`. Folded in with it, so the re-derived code does not repeat them: test builds writing `dist/stats.html` (Never list), case (1) of the browser spec ending before the page's take-over ask, and the wrong comment in `webUpdates.test.ts`.
- Amended: Code Map (navigation route, `matchPrecache`, the visualizer, the harness's offline-launch measurement); Tasks (new `src/sw.ts`/`vite.config.ts` offline-fallback task, new visualizer task, case (1) waits past the ask, `swNavigation.test.ts`); Design Notes (why the offline page comes from the worker's own precache); Verification (the new unit file).
- Known-bad state avoided: the shared runtime `navigation-cache` holding a different build's page from the worker in charge, so the next offline load gets a page whose main script nothing serves and the app does not start offline.
- KEEP (the first attempt, saved for this rebuild at `/private/tmp/claude-501/-Users-sallvain-Projects-My-Love--bmad-loop-runs-20261130-000012-53ba-worktrees-13-1/908918dc-e507-41d7-8317-13940a375481/scratchpad/attempt-1-code.patch`, a temporary file; apply it with `git apply` as the starting point):
  - `src/sw.ts` `TAKE_OVER` listener as written (type and non-empty string check, `getCacheKeyForURL`, `event.waitUntil` around `matchAll({ type: 'window', includeUncontrolled: true })`, `skipWaiting()` only for one window), `clientsClaim()` kept, the rewritten comments.
  - `src/services/webUpdates.ts` as written, including the quiet-page ask (`QUIET_MS` 1 s, `MAX_WAIT_MS` 15 s, one pending ask): asking during a freshly loaded page's burst of requests left the worker waiting for good in Playwright's Chromium. `src/main.tsx` calling `startWebUpdates(import.meta.url)`; `registerType: 'prompt'`.
  - `vitest.config.ts` alias of `virtual:pwa-register` to `tests/support/stubs/pwa-register.ts`; the `getCacheKeyForURL` addition to `swMoodSync.test.ts`'s mock; `swTakeOver.test.ts` and `webUpdates.test.ts` (fix the `beforeEach` comment, which says a faked `setTimeout` stalls `vi.waitFor` right above code that fakes it).
  - The browser spec's harness (`CopyServer`, `buildCopy` retrying inside `toPass` because Vite refuses two builds at once, per-worker folders under `test-results/`), its four cases, and the Settings and Photos unopened-view checks (`/mood` now opens Daily). All four cases went red with `src/sw.ts`, `src/main.tsx` and `vite.config.ts` at the baseline, and green in Chromium and once in WebKit.

## Review Triage Log

### 2026-11-30 — Review pass
- verdicts: 6 findings — high 0, medium 2, low 4, false 0, maybe-false 0
- findings:
  - `[low]` `[bad_plan]` The spec's test builds write `dist/stats.html`, against the plan's Never list — confirmed: `dist/` in this worktree holds only `stats.html`, written by `visualizer({ filename: 'dist/stats.html' })` relative to the working directory; `public/.assetsignore` keeps it off the site, so the harm is a test build's stats overwriting a real build's. Amended: visualizer task (`emitFile: true`).
  - `[low]` `[defer]` A failing unit test was recorded only in Implementation Notes, not the ledger — `NotificationsBell.kinds.test.tsx`'s `daily_both_answered` tap fails identically on the baseline; filed in this plan's `deferred` list for the loop to put in the ledger.
  - `[low]` `[defer]` A refused or stuck take-over ask is never repeated, so a page can stay under the older worker until the next refresh — real: `onNeedRefresh` fires once per waiting worker and nothing asks again after a second window closes; rare (two windows, then offline before a refresh) and the fix adds a re-ask path. The "cap fired on a busy page" half is unverified. Filed in `deferred`.
  - `[medium]` `[bad_plan]` The offline saved copy can be a build the controlling worker cannot run — confirmed by reading: `navigation-cache` is one runtime cache written by whichever worker is in charge, HTML is not precached, no route serves scripts outside the precache, and a new worker's activation deletes the old build's files; waiting creates both drifted states (Design Notes). Not measurable in this harness: a cold offline launch fails here even with no update. Amended: offline-fallback task.
  - `[medium]` `[bad_plan]` Case (1) of the browser spec ends before the page's take-over ask, so it stays green if the worker wrongly takes over another build's page — confirmed: the ask fires at least `QUIET_MS` after `waiting`, and the views opened next push it back. Amended: case (1) waits past the ask.
  - `[low]` `[bad_plan]` The `beforeEach` comment in `webUpdates.test.ts` says a faked `setTimeout` stalls `vi.waitFor`, right above code that fakes it — confirmed (Vitest's `vi.waitFor` polls on timers saved before faking); a direct correction, folded into the loopback. Amended: KEEP note to fix the comment.

### 2026-11-30 — Review pass
- verdicts: 4 findings — high 0, medium 2, low 2, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` The `beforeEach` comment in `webUpdates.test.ts` still says a faked `setTimeout` stalls `vi.waitFor`, against the loopback's KEEP note — confirmed at the comment above `vi.useFakeTimers`. Fixed: the comment now gives the real reason (only the quiet wait's timers are faked; `vi.waitFor` polls on timers saved before faking).
  - `[medium]` `[patch]` Case (1) and the two-window case check "still waiting" after a quiet wait alone, with no sign the page posted `TAKE_OVER`, so both pass if the page never asks — confirmed: nothing in either case observed the post. Fixed: `watch()` counts the page's own `TAKE_OVER` posts, and both cases poll that count above 0 before the quiet wait and the waiting check; with the page posting another message type instead, both cases go red.
  - `[medium]` `[patch]` Case (2) checks the load count right after the take-over, before a reload set off by the control change could land — confirmed: the check ran as soon as `hasWaitingWorker` turned false. Fixed: a window marker is set after the take-over, the case waits past it on the quiet-page signal, then checks the load count and the marker.
  - `[low]` `[patch]` Style: four test lines over 100 columns, an escaped single quote in a `swNavigation.test.ts` title, and a `NetworkFirst` mock `src/sw.ts` no longer imports — confirmed with `awk` (105, 102, 103, 102 columns) and the files. Fixed: wrapped, double-quoted, mock entry dropped.

### 2026-11-30 — Review pass
- verdicts: 4 findings — high 0, medium 0, low 3, false 1, maybe-false 0
- findings:
  - `[low]` `[patch]` `swNavigation.test.ts`'s "[network error after 3 s, page saved] does not leave an unhandled rejection" cannot fail, and the `network.catch(() => {})` in `src/sw.ts` `handleNavigation` it covers does nothing — confirmed: `Promise.race([network, timeout])` attaches its own rejection handler to `network`, so a late rejection is already handled, and the test only re-checks the answer the test above it checks. Fixed: the dead `.catch` line deleted and its comment corrected; the test, which can never go red, deleted.
  - `[low]` `[patch]` `webUpdates.test.ts`'s "[no worker is waiting any more]" asserts only that `getRegistration` was called, so it stays green if `offer` drops its null guard (the TypeError is swallowed and logged) — confirmed at `src/services/webUpdates.ts` `offer`'s `try/catch`. Fixed: the test now reads `waiting` through a spy as the positive signal that the ask ran, then checks `console.error` was not called with the take-over failure message; it goes red with `registration?.waiting.postMessage`.
  - `[low]` `[patch]` Case (4) of the browser spec reads its load baseline after typing, so a reload between the launch and the typing is folded into it — confirmed: `before` is read after `openLoveNotes`/`typeNote`, and `watch` counts from before `goto`; a regression that reloads while B waits, then lets the reloaded page be taken over, stays green. Fixed: the case asserts the total load count is exactly 1 (the launch itself; `dismissWelcomeSplash` only adds an init script).
  - `[false]` `[reject]` `src/sw.ts`'s `TAKE_OVER` listener checks that one window is open without checking it is the asker — refuted: the asker is a window of this scope (only `webUpdates.ts` posts `TAKE_OVER`, from the page), and `matchAll({ type: 'window', includeUncontrolled: true })` lists every such window, so one window is always the asker; `swTakeOver.test.ts` drives both one window and two.

## Auto Run Result

Status: built

**Summary:** An open website or Home Screen web app no longer reloads when a newer build arrives. The new service worker waits after installing and takes over only when the one open window runs its own build and asks (`TAKE_OVER` with the page's main script, checked against the worker's precache); the page asks once it has gone quiet and never reloads or shows a message. One refresh puts the newer build and its worker in charge. The page served offline or after the 3 s network timeout is the worker's own precached `index.html`, so it always matches the files that worker holds.

**Files changed:**
- `src/sw.ts` -- no top-level `skipWaiting()`; `TAKE_OVER` listener (own build, one window); navigation handler before `precacheAndRoute`, network first with `matchPrecache('index.html')` as the saved page; `navigation-cache` deleted on activate.
- `src/services/webUpdates.ts` (new) -- registers the worker in `prompt` mode, replaces the default reload with nothing, asks a waiting worker to take over once the page is quiet (1 s, at most 15 s).
- `src/main.tsx` -- calls `startWebUpdates(import.meta.url)`.
- `vite.config.ts` -- `registerType: 'prompt'`; root `index.html` precached; the visualizer emits `stats.html` into the build's own folder, so test builds never touch `dist/`.
- `vitest.config.ts`, `tests/support/stubs/pwa-register.ts` (new) -- `virtual:pwa-register` alias for unit tests.
- `tests/e2e/offline/web-update-no-reload.spec.ts` (new) -- five cases on two real builds served by a stoppable Node server.
- `tests/unit/services/swTakeOver.test.ts`, `swNavigation.test.ts`, `webUpdates.test.ts` (new); `swMoodSync.test.ts` -- mock additions.

**Review findings:** pass 1, 6 findings: 4 folded into one bad_plan loopback, 2 deferred (the baseline `NotificationsBell.kinds` failure; a refused take-over ask is never repeated). Pass 2, 4 findings, all patched (2 medium, 2 low). Follow-up pass 3, 4 findings: 3 patched (all low: a dead `.catch` and the test that could not fail on it, a null-guard test that could not fail, case (4)'s load baseline read after typing), 1 rejected as false (the one-window check is always the asker, see the triage log). Nothing deferred this pass.

**Follow-up review recommended:** false. Follow-up pass patched high 0, medium 0, low 3; the work has converged.

**Verification (follow-up pass):** `npm run typecheck` and `npm run lint` clean. `npm run test:unit` 5942 of 5943; the one failure, `NotificationsBell.kinds.test.tsx`'s `daily_both_answered` tap, fails on the baseline too and is deferred. The four service-worker unit files 45 of 45 (one test deleted); the rewritten `webUpdates` test red with `offer`'s null guard removed, green with it. `npx playwright test tests/e2e/offline/web-update-no-reload.spec.ts tests/e2e/offline/love-notes-offline-send.spec.ts` 8 of 8 in Chromium; the new spec 5 of 5 in WebKit through a throwaway scratchpad config. No `dist/` after any run.

**Residual risks:**
- The two deferred items in frontmatter (filed by the loop).
- UNVERIFIED: the quiet-page delay before the take-over ask was measured only in Playwright's Chromium and WebKit, not in stock Chrome or Safari on a phone; the precache of `index.html` against a host that redirects `/index.html` to `/` (Cloudflare Workers assets) was read in Workbox's source, not run.
- A cold offline launch (a new page opened with no network) cannot be driven in this Playwright harness; the offline saved page is covered by `swNavigation.test.ts` and the spec's offline `page.reload()` case.
- As the ticket notes, the deploy carrying this fix is delivered by the worker already on each device; the behavior holds from the next deploy.
