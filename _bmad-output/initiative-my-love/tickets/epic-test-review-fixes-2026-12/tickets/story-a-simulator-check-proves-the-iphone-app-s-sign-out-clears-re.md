---
id: 23
type: story
title: "A simulator check proves the iPhone app's sign-out clears reminders, notifications and the badge"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-30, E17-REQ-31, E17-REQ-32]
invariants: [INV-1, INV-2, INV-6, INV-7]
context: [_bmad-output/test-artifacts/trace/traceability-matrix-system.md, scripts/sim-driver/README.md]
after: []
refined: true
hitl: false
risk: medium
---

# A simulator check proves the iPhone app's sign-out clears reminders, notifications and the badge

## Description

Signing out of the iPhone app must cancel the phone's date reminders, empty Notification Center, clear the icon badge and remove the device's push registration. Every test of that replaces the iPhone code with a stand-in; this story adds a check that runs the app itself on a simulator and reads the phone's own state.

## Requirements

Item ids and "Missing" lines are those of the trace's Gap Analysis.

- **E17-REQ-30 — AUTH-15, reminders gone:** The check shall sign out of the iPhone app with a date reminder scheduled and assert that none is scheduled afterwards.
- **E17-REQ-30 — AUTH-15, notifications and badge gone:** The check shall sign out with a delivered notification and a badge and assert that Notification Center and the badge are empty.
- **E17-REQ-30 — AUTH-15, pushes stop:** The check shall assert that the device's push registration is gone from the local server after the sign-out.
- **E17-REQ-30 — AUTH-15, dates stay:** The check shall sign in again and assert that the dates are still listed.
- **E17-REQ-30 — SHELL-25, the iPhone code runs:** The check shall make each assertion by reading the simulator's own state, with no stand-in for an iPhone plugin.
- **E17-REQ-30 — SHELL-25, server unreachable:** The check shall sign out with the server unreachable and assert that reminders, Notification Center and the badge are still cleared.
- **E17-REQ-30 — SHELL-25, account switch:** The check shall switch accounts without a log out and assert that Notification Center and the badge are empty.
- **E17-REQ-30 — Failure named:** IF a step fails, THEN the check shall name the step, run the remaining steps, and exit 1.
- **E17-REQ-31 — Line already covered:** IF an existing test already covers a Missing line, THEN the builder shall record that test in the plan instead of adding one.
- **E17-REQ-32 — App differs from the trace:** IF the app differs from what a trace item states, THEN the builder shall record it in the ledger and leave that line open.

## Invariants & Boundaries

- Binding invariants: `INV-1` (test files only), `INV-2` (app change needed), `INV-6` (file limits), `INV-7` (new test red on break)
- Must not: run on a real phone, change any clock, or erase, delete or shut down a simulator; simulators are shared across the Mac.
- Must not: print, write or pass as an argument the three `APNS_*` values or a device's push token.
- Must not change: the iPhone app's Swift code or the web code; a break made for the proof is in a local build only and never committed.
- The check's needs and limits are written in the driver's manual, `scripts/sim-driver/README.md`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| AUTH-15 | The app built against the driver's proxy; signed in with dates that plan a reminder, a delivered notification and a badge; then `sim signout` | `sim pending` lists no reminder; `sim center` and `sim badge` are empty; the local server holds no registration for the device | The check script on a booted simulator; exit 0 |
| AUTH-15 | Then `sim signin` as the same account | The dates are listed again | Same run |
| SHELL-25 | The same sign-out with the driver's proxy stopped, so the server cannot be reached | Reminders, Notification Center and the badge are cleared; the script says the registration could not be removed | Same run |
| SHELL-25 | A notification and a badge put back; the first account's sign-in ended on the local server, then a sign-in as the driver's other couple | Notification Center and the badge are empty | Same run |
| INV-7 | A local build with the sign-out's clearing calls taken out | Each step above fails and is named, in one run | One run of the script against that build; the build is discarded |

Verify: run the command below on a booted simulator with the local stack up; the plan records the passing run and the failing run against the broken build.

```bash
zsh scripts/sim-driver/check-sign-out.zsh
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- source — _bmad-output/test-artifacts/trace/traceability-matrix-system.md, sections Gap Analysis and Detailed Mapping (AUTH-15, SHELL-25)
- driver — scripts/sim-driver/README.md (the commands `signin`, `signout`, `pending`, `center`, `badge`, `push`, `dates`; their needs and limits)
- example — scripts/sim-driver/check-pushed-streak.zsh (a check script of the same kind, with a log-out case)
- rule — AGENTS.md, sections Running and verifying and Maintained by hand (the simulator rules; hand checks run by the builder)
- rule — AGENTS.md, section Known pitfalls (never change a device's date or time; read what is scheduled with `sim pending`)

## Notes

- Decision: 2026-12-03 (owner) these two items are proven by a simulator check, not a test compiled on the Mac: the sign-out code runs only inside iOS.
- Decision: 2026-12-03 (owner) "log out offline" is shown with the server unreachable; the Mac is never taken offline. The app then still believes it is online and gives up on the server after 3 seconds; the iPhone code that clears is the same either way.
- Decision: 2026-12-03 (owner) "pushes stop" is proven by the registration being gone from the local server, not by waiting for a push from Apple that never comes.
- Assumption: the account switch without a log out is made by ending the first account's sign-in on the local server and signing in as the driver's other couple; if the driver needs a new step for it, the step is added to the driver (INV-1 allows it).
- Decision: 2026-12-03 (PO) risk medium: the check depends on a booted simulator, the Mac unlocked and the driver's tools; it is last in the build order so nothing waits behind it.
- Before running the driver or editing anything under `scripts/sim-driver/`, read its manual. Check for other sessions using a simulator before booting one. The app's own reminders fire only at 9:00, so the check reads what is scheduled with `sim pending` and never waits for one to fire; iOS writes that file some time after a schedule, so an empty list read at once is not proof.
- The script's name is the builder's to choose; `check-sign-out.zsh` is a suggestion.
