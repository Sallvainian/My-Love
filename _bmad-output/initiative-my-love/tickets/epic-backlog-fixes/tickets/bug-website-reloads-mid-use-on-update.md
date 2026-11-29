---
id: 1
type: bug
title: "The website reloads without warning when a new build arrives, losing a half-typed love note"
parent: epic-backlog-fixes
covers: ["R1"]
after: []
refined: true
hitl: false
risk: medium
severity: P2
---

# The website reloads without warning when a new build arrives, losing a half-typed love note

## Description

On the website and the Home Screen web app, when a newer build has been deployed, the page reloads by itself once the new service worker takes over, with no notice. Anything in progress is lost, such as a love note half-typed in the composer. An open page should never reload or announce an update; the new build should be used on the next page load instead, quietly.

## Reproduction

Confirmed still present on main on 2026-11-28 (owner); the code path is in the Cause Hypothesis. Environment: Chrome and Safari, on the deployed site or a local production build served twice on one address (a dev server registers no service worker).

1. Open the website (or the Home Screen web app) and sign in; close it.
2. Deploy a new build.
3. Open it again and, straight away, start typing a love note.
4. Actual: once the new service worker finishes installing and takes over, the page reloads and the typed text is gone. Expected: the page stays as it is, and the new build is used on the next page load.

## Cause Hypothesis

`vite.config.ts:76` sets `registerType: 'autoUpdate'`. In that mode vite-plugin-pwa's register code reloads the page itself (`window.location.reload()`) when the new service worker activates, because no `onNeedReload` is passed. `src/sw.ts:52-53` calls `skipWaiting()` and `clientsClaim()`, so the new worker activates and takes over the open page as soon as it installs, which fires that reload. The `onNeedRefresh` handler at `src/main.tsx:27-31` never runs in `autoUpdate` mode, so it is not the source. The window is mostly the seconds after launch while the new worker downloads and installs. Later in a session the browser checks again only on a navigation, or on an event such as background sync when its last check was over 24 hours ago; and another open tab that installs the new worker reloads this one too.

## Acceptance Criteria

1. **An open page never reloads or announces an update** (R1)
   **Given** the website or the Home Screen web app is open on one build, with a love note half-typed
   **When** a newer build is deployed and the browser finds and installs it
   **Then** the page does not reload, the typed text is still there, and no toast, banner, dialog or other message about an update appears

2. **One refresh runs the new build** (R1)
   **Given** a newer build has been found and installed while the page was open on the older one
   **When** the person refreshes the page once
   **Then** the page runs the newer build after that one refresh, without a second refresh or a reload by itself
   **And** the newer build's service worker is the one in charge of the page, so going offline straight after and opening a view not yet opened in that session works on the newer build
   **And** closing the Home Screen web app and opening it again runs the newer build the same way (in a browser test, closing every open page and opening a new one stands for this)

3. **The older build keeps working until the next load** (R1)
   **Given** the page is still open on the older build after the newer one has been installed
   **When** the person opens a view they had not yet opened in that session
   **Then** it loads and works as on the older build, with no error screen

4. **Tests cover the condition found and fixed** (R1)
   **Given** the test suite
   **When** it runs
   **Then** a browser test that installs a newer build's service worker on an open page fails on the defect and passes on the fix, proving the page did not reload (criterion 1) and that one refresh runs the newer build with its service worker in charge (criterion 2), and a test covers each related case the fix touched

5. **Or: no change is needed, with proof** (R1)
   **Given** the reproduction
   **When** it is run on the current code
   **Then** the expected behavior already holds, or the report was mistaken, with the evidence recorded in Notes — this supersedes 1 to 4

## Boundaries

- Must not change: the native iOS shell's updates (backlog story 1, `story-native-shell-live-update-prompt.md`), which do not use the service worker.
- Must not change: the website and the Home Screen web app open and work offline, and moods logged offline still sync in the background through the service worker.
- Must not change: a page load online fetches the page fresh from the network, falling back to the saved copy only when offline or when the network takes over 3 seconds.
- Out: keeping a half-typed love note across a refresh the person makes; that refresh still drops it.

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-backlog-fixes/epic-backlog-fixes.md, R1
- story — _bmad-output/backlog/story-native-shell-live-update-prompt.md, Requirements 10. The website is unchanged
- ux — _bmad-output/initiative-my-love/ux-live-update-prompt/EXPERIENCE.md, Out of scope and follow-ups

## Notes

- Decision: 2026-10-30 recorded as its own ticket, out of the native shell's live-update story.
- Decision: 2026-11-28 (owner) the website and the Home Screen web app never reload or announce an update while open; a new build is used on the next page load (a refresh, or reopening the Home Screen app), with no message. This answers the 2026-10-30 open question: the website gets no toast or confirm like the native shell's.
- Note for the build: by default a waiting service worker does not take over on a plain refresh, because the old page stays a client of the old worker until the new page replaces it; criterion 2 must prove one refresh is enough. A refresh fetches the page itself fresh from the network even while the older worker is in charge, so new code on screen alone does not prove it; the offline check in criterion 2 does.
- Note for the build: switching back to a Home Screen web app that is still running in the background is not a page load, so it stays on the build it was opened with; only a refresh, or reopening it after it was closed, uses the new build (criterion 2).
- Decision: 2026-11-29 severity P2 (the owner left the rating to the PO): the lost work is unsent text from a few seconds after launch, the app keeps working, and retyping is the workaround; no sent note, mood or pick is lost.
- Note for the build: the Playwright web server runs the dev mode, which removes every service worker, so criterion 4's browser test needs a production build served on its own.
- Note for the build: the deploy that carries the fix is delivered by the code already on each device, so that one update may still reload an open page; the behavior holds from the next deploy.
