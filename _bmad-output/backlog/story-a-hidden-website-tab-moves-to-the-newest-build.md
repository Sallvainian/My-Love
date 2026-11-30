---
id: 8
type: story
title: "A hidden website tab moves to the newest build"
parent:
covers: []
after: []
refined: true
hitl: false
risk: medium
---

# A hidden website tab moves to the newest build

## Description

On the website and the Home Screen web app, a page left open stays on the build it was opened with until someone refreshes it. Since bug 13.1, that can be for days. After a deploy that also changes the database, such a page can call a server function that has changed. With this story, a page moves to the newest build on its own whenever it is hidden (another tab in front, the browser minimised, or the Home Screen web app sent to the background), so the person comes back to the newest build. While the page is on screen it still never reloads or announces an update, as bug 13.1 made it. A half-typed love note is lost when the page moves; the owner accepts that.

## Requirements

1. **A hidden page moves to the newest build**
   **Given** the website or the Home Screen web app is open on one build, and a newer build has been deployed since it opened
   **When** the page is hidden
   **Then** when the person comes back to it, it runs the newer build, without them refreshing
   **And** no toast, banner, dialog or other message about an update appears, before or after

2. **It works however long the page has been open**
   **Given** a page that has been open for hours and has not yet found the newer build by itself
   **When** it is hidden
   **Then** it still runs the newer build when the person comes back

3. **A page on the newest build is left alone**
   **Given** the page already runs the newest deployed build
   **When** it is hidden and shown again, any number of times
   **Then** it does not reload, and what was on screen, including a half-typed love note, is still there

4. **A page on screen never moves**
   **Given** a newer build is deployed while the page is on screen
   **When** the person keeps using it without hiding it
   **Then** the page does not reload and shows no message, as bug 13.1 requires, until it is next hidden

5. **The newer build runs in full after the move**
   **Given** a hidden page has moved to the newer build and it is the only open page of the site
   **When** the person comes back, goes offline straight after, and opens a view not yet opened since coming back
   **Then** the view works on the newer build, which shows the newer build's service worker is in charge of the page

6. **Unsent work survives the move**
   **Given** a love note and a daily pick are waiting to be sent, and a mood is waiting to sync, when the page is hidden
   **When** the page moves to the newer build
   **Then** it is still waiting afterwards and is sent as before, and the person is still signed in on the view they left

7. **A half-typed note may be lost**
   **Given** a love note half-typed in the composer when the page is hidden
   **When** the page moves to the newer build
   **Then** the page runs the newer build even though the note is lost, and no question or warning is shown first

8. **Tests cover it**
   **Given** the test suite
   **When** it runs
   **Then** a browser test, run in Chromium and WebKit, serves an older and a newer production build on one address, hides the page on the older one, and proves criteria 1, 2 (a page opened before the newer build was deployed), 3, 4 and 6 (a waiting note, pick and mood survive the move and are sent afterwards)
   **And** each of those checks fails with the change reverted

## Boundaries

- Must not change: the native iOS shell's updates (backlog story 1), which do not use the service worker.
- Must not change: the website and the Home Screen web app open and work offline, and moods logged offline still sync in the background.
- Must not change: a page on screen never reloads or announces an update (epic 13, R1), and one refresh still runs the newest build.
- Out: keeping a half-typed love note across the move or a refresh.

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-backlog-fixes/epic-backlog-fixes.md, R1
- story — _bmad-output/initiative-my-love/tickets/epic-backlog-fixes/tickets/bug-website-reloads-mid-use-on-update.md, Acceptance Criteria and Notes
- retrospective — _bmad-output/initiative-my-love/tickets/epic-backlog-fixes/epic-backlog-fixes-retrospective.md, Findings C3 and Open questions 2
- story — _bmad-output/backlog/story-native-shell-live-update-prompt.md, Boundaries

## Notes

- Decision: 2026-11-30 (owner) an open website or Home Screen web app page moves to the newest build whenever it is hidden, whether or not something is typed, and a half-typed love note lost that way is accepted; the alternatives, keeping the note through the move or moving only when nothing is typed, were declined. This answers the epic 13 retrospective's open question 2 (C3) and narrows epic 13 R1's "never reloads" to a page on screen.
- Decision: 2026-11-30 (PO) risk medium: a fault could reload a page on screen or reload over and over, and the service worker that runs offline is changed; but no sent note, mood or pick is lost.
- Decision: 2026-11-30 (owner) the story is done when its browser tests pass in Chromium and WebKit; no phone check and no report back to the owner.
- Note for the build: with two pages of the site open, one still on screen on the older build, the hidden one moves to the newer build but the newer service worker cannot take over yet (DW-597); criterion 5 asks for it only with one page open.
