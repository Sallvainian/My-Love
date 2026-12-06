---
id: 2
type: story
title: "The thread keeps the reader still in the iPhone app, also during a touch or a glide"
parent: epic-love-notes-thread-on-tanstack-virtual
covers: [E19-REQ-20, E19-REQ-21]
invariants: [INV-1, INV-2]
context: ["scripts/sim-driver/README.md"]
after: [1]
refined: true
hitl: false
risk: medium
---

# The thread keeps the reader still in the iPhone app, also during a touch or a glide

## Description

On story 1's list, the iPhone app keeps a reader's note still when the partner's edit makes a note above it grow: when the reader has stopped, while their finger is on the thread, and while the thread glides, where the note ends where the glide alone would leave it. On iOS the library holds its corrections back during a touch or a glide and makes them in one go when scrolling stops, which no browser test can show, so this story proves it on the simulator with a check script anyone can rerun.

## Requirements

"The reader's note" is the first note wholly in view; its place is its frame's top in the simulator driver's `sim dump`, and "where it was" means within 2 points of its top before the edit, measured from the top of the thread's view.

- **E19-REQ-20 — iPhone app, stopped reader:** WHEN a note half off the top grows while the reader has stopped, the iPhone app shall keep the reader's note where it was.
- **E19-REQ-21 — iPhone app, touch or glide:** WHEN a note above the reader grows mid-touch or mid-glide, the iPhone app shall stop the reader's note where it would stop without the growth.

## Invariants & Boundaries

- Binding invariants: `INV-1` (library only), `INV-2` (tripwire stays green).
- Must not change: what story 1 built; every spec in `tests/e2e/notes/` still passes, the half-off-the-top case included.
- Must not change: the simulator driver's existing commands, their output and exit codes; a new step is added beside them.
- Must not change: the app's code, except an accessible label the check needs to find the top of the thread's view, unless a case fails.

## Verification

Each case runs in the iPhone app on a plain iPhone simulator, as `check-sign-out.zsh` uses, signed in as Casey (the reader), with a note from Jessie (the partner) sent through the local stack less than 15 minutes before the edit, and newer notes below it. The edit is Jessie's, through the local stack, making the note at least 100 points taller. Before each edit the script checks its premise: the edited note's frame crosses the top of the thread's view (half off the top), and the reader's note is below it. The script reaches that place by scrolling and re-checking until the premise holds, or by a finer scroll step it adds.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E19-REQ-20 | The reader scrolls up, stops, waits 1 s; the edit lands | The reader's note's top is within 2 points of where it was | Check script; fails with the library's size-change callback removed (the plan records the red run) |
| E19-REQ-21, touch | A new driver step presses a point of the thread between notes for a set time and prints a marker as the press starts; the edit is fired after the marker and lands during the press; the finger lifts | Once scrolling stops, the reader's note's top is within 2 points of where it was before the touch | Check script |
| E19-REQ-21, glide | A new driver step starts a swipe, prints a marker and returns at once; the edit is fired a set time after the marker and lands during the glide (the plan records the timing); the same swipe with no edit is run twice from the same place as the baseline | Once scrolling stops, the reader's note's top is within 2 points of the baseline's, provided the two baseline runs agree within 2 points | Check script |
| Premise | Each case's premise checks (half off the top, the edit accepted, the two baseline glides agreeing) | Each holds, or the script exits non-zero naming it | Check script |
| Must not change | `npx playwright test tests/e2e/notes/love-notes-partner-edit-place.spec.ts --project=chromium --project=webkit` | Passes | Playwright |
| Must not change | The driver's own no-simulator tests (`scripts/sim-driver/test-*.zsh`, except `test-sandbox-push.zsh`, which needs the Apple push secrets) | Pass | zsh |

Verify: run the check script; it prints each case's measured move in points and exits 0 when all three are within 2 points.

```bash
zsh scripts/sim-driver/check-thread-place.zsh
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-tanstack-virtual/epic-love-notes-thread-on-tanstack-virtual.md, sections Requirements, Boundaries and Notes
- tool — scripts/sim-driver/README.md (sim scroll, sim hold, sim dump, the fixture accounts, one runner per simulator)
- library — https://github.com/tanstack/virtual/blob/main/docs/api/virtualizer.md (shouldAdjustScrollPositionOnItemSizeChange: writes deferred on iOS WebKit during touch, momentum and edge bounce; scrollOffset during a held correction)
- story — _bmad-output/initiative-my-love/tickets/epic-edit-a-sent-love-note/tickets/story-the-edit-field-opens-like-apple-messages-and-press-and-hold.md (how `sim hold` was added)
- rule — AGENTS.md, section Maintained by hand (hand checks: the simulator only for what Playwright cannot test; read the driver's README first)

## Notes

- Decision: 2026-12-05 (PO) the check is a script beside `check-pushed-streak.zsh` and `check-sign-out.zsh`, named `check-thread-place.zsh`; CI does not run it, as it runs neither of those. The driver's README gets its line.
- Decision: 2026-12-05 (PO) the script builds its own setup (epic Notes): the edit window is 15 minutes and the driver's seeded notes are old.
- Decision: 2026-12-05 (PO, test tooling) the touch and glide cases get new driver steps that print a marker as the press or swipe starts and let the script time the edit from it. Today's `sim hold` cannot be timed (it waits up to 15 s for its text before pressing) and on a partner's note starts iOS text selection, since only notes that offer Edit turn selection off; today's `sim scroll` returns only after the screen has settled, and the driver runs one step at a time per simulator, so no `dump` can run during it. The swipe back hold step already prints such a marker.
- Assumption: a swipe from the driver makes the thread glide. If no driver step can make a glide, the build stops as blocked and reports.
- Assumption: `sim dump` shows an element at the top of the thread's view. It skips unlabelled plain elements; if it cannot see the top, the story adds an accessible label to the thread, the one app change allowed without a failing case.
- If the two baseline glides do not agree within 2 points after the plan's tries, the glide case cannot measure the requirement: the build stops as blocked and reports the spread.
- If a case fails, the fix uses only the library's options, callback and methods (INV-1); if none meets it, the build stops as blocked and reports the measurements.
- Decision: 2026-12-05 (PO) risk medium: a wrong result moves the reader in the iPhone app, but loses no note, and the story changes no app code beyond the label above unless a case fails.
- The simulator is shared across the Mac; check that no other session is using it before booting or erasing one, and run `sim runner stop` at the end.
- Dropped: 2026-12-06 (owner) the epic is proved by its Playwright and unit tests, and no simulator proof in the iPhone app is run. E19-REQ-20 and E19-REQ-21 leave the epic with this story; nothing waited on it.
