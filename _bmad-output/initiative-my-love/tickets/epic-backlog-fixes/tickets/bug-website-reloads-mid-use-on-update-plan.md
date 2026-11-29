---
title: 'The website reloads without warning when a new build arrives, losing a half-typed love note'
type: bugfix
ticket: '1'
created: '2026-11-29'
status: ready-for-dev
baseline_revision: 'bfab0b49dd47f9f5861849c268baf3e47721fb90'
route: full
route_source: auto
risk: medium
review: ''
review_source: ''
lenses_ran: []
review_loop_iteration: 0
context: []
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

## Tasks & Acceptance

**Execution:**
- [ ] `tests/e2e/offline/web-update-no-reload.spec.ts` -- write first and run against the unfixed code; it must fail on the reload. `beforeAll` builds two copies (A, B) into a per-worker folder under `test-results/` and starts a small Node static server on a free `localhost` port that serves one copy at a time (unknown paths answer `index.html`) and can be stopped. Sign in on that address, open Love Notes, type without sending, mark `window`, count main-frame navigations. Cases: (1) switch to B, call `registration.update()`, wait for a waiting worker: no navigation, marker and text kept, no `update-toast`/`update-confirm-layer` and no update text, then open an unopened view (Settings) and it renders with no error screen; (2) one `page.reload()`: no waiting worker, the page is controlled, no further navigation, then stop the server, `goOffline`, open an unopened view (Mood) and it renders; (3) after B installs, close every page and open a new one: same offline check; (4) launch straight after a deploy: close on A, switch to B, open a new page, type at once, B installs: no navigation, text kept, offline unopened view renders. -- criterion 4.
- [ ] `src/sw.ts` -- remove the top-level `skipWaiting()`; add a `message` listener for `{ type: 'TAKE_OVER', script }` that calls `skipWaiting()` only when `getCacheKeyForURL(script)` finds it and only when that page is the one open window (decision 1a). -- criteria 1–3.
- [ ] `src/services/webUpdates.ts`, `src/main.tsx`, `vite.config.ts` -- `registerSW({ immediate: true, onNeedRefresh: offer, onNeedReload: () => {}, onOfflineReady, onRegisterError })`; `offer` posts `TAKE_OVER` with `import.meta.url` (the main bundle's address) to `registration.waiting`. Switch to `prompt`. -- criteria 1–2.
- [ ] `tests/unit/services/swTakeOver.test.ts`, `tests/unit/services/webUpdates.test.ts` -- unit-test the matrix rows: take over for the page's own build, refuse another build, a second open window and a malformed message, never reload, offer on every waiting worker. -- criterion 4.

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

Note: the deploy carrying this fix is delivered by today's worker, but the fixed worker no longer skips waiting, so that update should not reload either; the browser test proves only builds after it.

## Verification

**Commands:**
- `npm run typecheck`, `npm run lint`, `npm run test:unit` -- expected: all green.
- `npx playwright test tests/e2e/offline/web-update-no-reload.spec.ts tests/e2e/offline/love-notes-offline-send.spec.ts` -- expected: red on the baseline, green after the fix (local Supabase running, port 5173 free or this worktree's).
- The same spec once in WebKit through a throwaway config in the scratchpad that adds a webkit project -- expected: green, or UNVERIFIED in the report if Playwright's WebKit cannot run service workers.


## Implementation Notes

## Plan Change Log

## Review Triage Log
