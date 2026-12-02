---
id: 6
type: bug
title: "Signing in again after a log-out opens the screen you left, not Home"
parent: epic-screens-show-the-truth-the-moment-they-open
covers: ["R6"]
after: []
assignee: ""
refined: true
hitl: false
risk: low
severity: P3
---

# Signing in again after a log-out opens the screen you left, not Home

## Description

Signing in should open Home unless the person arrived through a link to a page. Today, after a log-out, signing in again on the same page opens the screen they left, usually Settings, where Log out is. Story 3 relies on this: its sign-in after a log-out must land on Home.

## Reproduction

1. Sign in, open Settings and tap Log out.
2. Sign in again on the same page, with no reload.

Actual: the app opens on Settings. Reported by the owner.
Expected: the app opens on Home at /.

## Cause Hypothesis

A log-out clears the account's data but not which screen is showing or the address, so the next sign-in shows the screen the last one left.

## Acceptance Criteria

1. **Log out from Settings, sign in, see Home** (R6)
   **Given** a person signed in and on Settings
   **When** they tap Log out and sign in again on the same page
   **Then** Home shows and the address is /

2. **Every way a session ends on the page** (R6)
   **Given** a person signed in on any screen other than Home
   **When** their session ends on the page by Log out of all devices, or by a session ended elsewhere (signed out from another device), and they sign in again
   **Then** Home shows and the address is /

3. **A link opened while signed out still wins** (R6)
   **Given** a signed-out person who opens a /settings/... link
   **When** they sign in
   **Then** that Settings page shows, as now

4. **Tests and pictures**
   **Given** the test suite
   **When** it runs
   **Then** the log-out Playwright tests log out from Settings, sign in and check Home at /, and cover criteria 2 and 3
   **And** it saves a screenshot (`page.screenshot()` into `test-results/`) of the screen after sign-in, and the review opens it and checks it is Home
   **And** criterion 1's check fails with the fix reverted

5. **Or: no change is needed, with proof**
   **Given** the reproduction
   **When** it is run on the current code
   **Then** Home already shows at /, with the evidence recorded in Notes; this supersedes 1 to 4

## Boundaries

- Must not change: an unreachable server never signs anyone out (AGENTS.md).
- Must not change: what a log-out deletes from the device, and the login screen's notices.

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-screens-show-the-truth-the-moment-they-open/epic-screens-show-the-truth-the-moment-they-open.md (R6)
- rule — AGENTS.md, Maintained by hand, the line on an unreachable server never signing anyone out

## Notes

- Decision: 2026-12-02 (owner) reset the screen and address when the session ends, not at sign-in, so a link opened while signed out still lands on its page.
- Test file (owner): extend `tests/e2e/auth/logout.spec.ts`.
- Decision: 2026-12-02 (PO) risk low: which screen opens after sign-in; no data is touched.
- Decision: 2026-12-02 (owner, through the coordinator) acceptance criteria approved.
- Code: the sign-out state does not include the current view (`src/stores/slices/authSlice.ts` `signedOutState`, `discardAccountState`), and the signed-out branch in `src/App.tsx` (line 431) does not change it; Log out has sat in Settings since `da0c1d32`, at `f359a922`.
