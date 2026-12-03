---
id: 13
type: story
title: "Sign-in screen tests check every message and button the screen has"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-18, E17-REQ-31, E17-REQ-32]
invariants: [INV-1, INV-2, INV-5, INV-6, INV-7]
context: [_bmad-output/test-artifacts/trace/traceability-matrix-system.md]
after: []
refined: true
hitl: false
risk: low
---

# Sign-in screen tests check every message and button the screen has

## Description

The sign-in screen can show five messages and one state that no test reads, and nothing proves it has no reset-password control. Seven component tests pin them.

## Requirements

Item ids and "Missing" lines are those of the trace's Gap Analysis.

- **E17-REQ-18 — AUTH-01, no reset control:** The sign-in screen test shall assert that the screen's only buttons and links are "Sign in" and "Continue with Google".
- **E17-REQ-18 — AUTH-02, disabled until filled:** The test shall assert that "Sign in" is disabled while either field is empty.
- **E17-REQ-18 — AUTH-02, short password:** The test shall assert that a 5-character password shows "Password must be at least 6 characters" and sends no sign-in call.
- **E17-REQ-18 — AUTH-02, unconfirmed email:** The test shall assert that the service's "Email not confirmed" answer shows "Please confirm your email before signing in."
- **E17-REQ-18 — AUTH-02, service's own message:** The test shall assert that any other failure message from the sign-in service is shown as given.
- **E17-REQ-18 — AUTH-02, thrown failure:** The test shall assert that a sign-in call that throws shows "An unexpected error occurred. Please try again."
- **E17-REQ-18 — AUTH-04, redirect cannot start:** The test shall assert that a Google sign-in call answering an error shows "Failed to initiate Google sign-in. Please try again." and re-enables the button.
- **E17-REQ-31 — Line already covered:** IF an existing test already covers a Missing line, THEN the builder shall record that test in the plan instead of adding one.
- **E17-REQ-32 — App differs from the trace:** IF the app differs from what a trace item states, THEN the builder shall record it in the ledger and leave that line open.

## Invariants & Boundaries

- Binding invariants: `INV-1` (test files only), `INV-2` (app change needed), `INV-5` (nothing narrowed), `INV-6` (file limits), `INV-7` (new test red on break)

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| AUTH-01, INV-7 | A "Forgot password?" button, then a "Reset password" link, added to the screen | Its test fails | Component test; break once, see red; restore, see green; both runs in the plan |
| AUTH-02, INV-7 | Each rule or message removed or reworded in turn | Its 5 tests fail, each on its own break | Component test; break once, see red; restore, see green; both runs in the plan |
| AUTH-04, INV-7 | The redirect-failure message removed | Its test fails | Component test; break once, see red; restore, see green; both runs in the plan |
| E17-REQ-31, E17-REQ-32 | A Missing line already covered, or the app differing from the item | No test added for that line | The plan names the existing test, or the ledger entry |

Verify: run the commands below, with any new file the story adds; the plan lists each of the 7 Missing lines with its test and its red and green runs.

```bash
npx vitest run src/components/LoginScreen
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- source — _bmad-output/test-artifacts/trace/traceability-matrix-system.md, sections Gap Analysis and Detailed Mapping (AUTH-01, AUTH-02, AUTH-04)
- rule — AGENTS.md, section Known pitfalls

## Notes

- Decision: 2026-12-03 (PO) risk low: component tests of one screen.
- A `resetPassword` function still exists in `src/api/auth/actionService.ts` and a unit test calls it (trace, AUTH-01); this story tests only that the screen offers no way to reach it.
