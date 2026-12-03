---
id: 14
type: story
title: "Sign-out tests show what is kept and what is deleted"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-19, E17-REQ-31, E17-REQ-32]
invariants: [INV-1, INV-2, INV-5, INV-6, INV-7]
context: [_bmad-output/test-artifacts/trace/traceability-matrix-system.md]
after: []
refined: true
hitl: false
risk: low
---

# Sign-out tests show what is kept and what is deleted

## Description

What sign-out keeps and deletes is proven mostly as store values. This story runs the real sign-out with an unsent note and a device setting in place, draws Home after an account change, and logs out in a browser with no server and with saved data on the device.

## Requirements

Item ids and "Missing" lines are those of the trace's Gap Analysis.

- **E17-REQ-19 — AUTH-11, saved data stays:** A browser test shall reload with the stored sign-in expired and its renewal aborted, and assert that a screen's saved data still shows.
- **E17-REQ-19 — AUTH-13, log out with no server:** A browser test shall tap "Log out" offline, and again with the request aborted, and assert that the sign-in screen shows each time.
- **E17-REQ-19 — AUTH-16, unsent note kept:** A test shall run the real sign-out with a love note in the send queue and assert that the note is still queued afterwards.
- **E17-REQ-19 — AUTH-16, device settings kept:** A test shall run the real sign-out and assert that the welcome screen's saved last-shown time is unchanged.
- **E17-REQ-19 — AUTH-17, Home after an account change:** A test shall draw Home after a different account signs in and assert that the first account's custom message is not shown.
- **E17-REQ-19 — HOME-07, Home after sign-out:** A test shall draw Home after a sign-out and the next sign-in and assert that the earlier account's custom message is not shown.
- **E17-REQ-19 — NOTES-23, unsent note sent later:** The unsent-note test shall sign that account in again, drain the queue, and assert that the note is sent once.
- **E17-REQ-19 — NOTES-23, saved thread and pictures gone:** A browser test shall seed the saved thread, photo list and a saved picture, log out, and assert all three are gone.
- **E17-REQ-31 — Line already covered:** IF an existing test already covers a Missing line, THEN the builder shall record that test in the plan instead of adding one.
- **E17-REQ-32 — App differs from the trace:** IF the app differs from what a trace item states, THEN the builder shall record it in the ledger and leave that line open.

## Invariants & Boundaries

- Binding invariants: `INV-1` (test files only), `INV-2` (app change needed), `INV-5` (nothing narrowed), `INV-6` (file limits), `INV-7` (new test red on break)
- Must not: link or unlink partners, reset a password, or null a shared row in a browser spec.
- Must not: end a unit test while sign-out's deletes are still running; wait for them, as `signOutClearsAccountState.test.ts` does in `afterEach`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| AUTH-11, INV-7 | The app made to empty a screen when its sign-in cannot be renewed | Its test fails | Playwright (`chromium`); break once, see red; restore, see green; both runs in the plan |
| AUTH-13, INV-7 | Log out made to fail when the server cannot be reached | Its test fails | Playwright (`chromium`); break once, see red; restore, see green; both runs in the plan |
| AUTH-16, INV-7 | Sign-out's deletes made to empty the note queue; then to remove the welcome screen's saved time | Its 2 tests fail, each on its own break | Unit test on the real store; break once, see red; restore, see green; both runs in the plan |
| AUTH-17, INV-7 | The first account's custom messages left in the store on an account change | Its test fails | Component test or Playwright (`chromium`); break once, see red; restore, see green; both runs in the plan |
| HOME-07, INV-7 | The custom messages left in the store on sign-out | Its test fails | Component test or Playwright (`chromium`); break once, see red; restore, see green; both runs in the plan |
| NOTES-23, INV-7 | The queued note deleted on sign-out; then the saved thread, photo list and pictures left on the device | Its 2 tests fail, each on its own break | Unit test on the real store, and Playwright (`chromium`); break once, see red; restore, see green; both runs in the plan |
| E17-REQ-31, E17-REQ-32 | A Missing line already covered, or the app differing from the item | No test added for that line | The plan names the existing test, or the ledger entry |

Verify: run the commands below, with any new file the story adds; the plan lists each of the 8 Missing lines with its test and its red and green runs.

```bash
npx vitest run tests/unit/stores
npx playwright test tests/e2e/auth/logout.spec.ts tests/e2e/account-data --project=chromium
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- source — _bmad-output/test-artifacts/trace/traceability-matrix-system.md, sections Gap Analysis and Detailed Mapping (AUTH-11, AUTH-13, AUTH-16, AUTH-17, HOME-07, NOTES-23)
- rule — AGENTS.md, section Known pitfalls
- rule — AGENTS.md, section Maintained by hand (sign-out deletes account data only through `deleteAccountData()`; an unreachable server never signs anyone out)

## Notes

- Decision: 2026-12-03 (PO) risk low: new tests of sign-out; no app change.
- `tests/unit/stores/signOutClearsAccountState.test.ts` is 1,173 lines, over the limit of INV-6, so the new unit tests go in a new file and import its helpers.
- AUTH-16's second Missing line gives the theme as its example of a device setting, but the app has no theme setting (`themeName` is a removed key, `src/stores/useAppStore.ts:92-97`). The device settings that exist are the mobile-data photo choice, already tested, and the welcome screen's last-shown time (`lastWelcomeView`, `src/App.tsx:99`); the test uses that one, and the plan records the wrong example.
- AUTH-16's first Missing line and NOTES-23's first are the same behaviour, the unsent note surviving the real sign-out; one test covers both, and the plan lists it under each.
- `tests/e2e/auth/logout.spec.ts:245-251` already puts the stored sign-in into the cannot-be-renewed state; AUTH-11 adds a seeded saved copy and the check that it still shows.
