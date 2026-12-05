---
id: 13
type: story
title: "The simulator driver folds and turns the simulator with the hinge tool"
parent:
covers: []
context: [scripts/sim-driver/README.md]
after: []
refined: true
hitl: false
risk: low
---

# The simulator driver folds and turns the simulator with the hinge tool

## Description

The simulator driver (`scripts/sim-driver/sim`) folds, unfolds and turns the simulator by pressing buttons in Device Hub, Xcode's simulator window, through `ax`, a tool that presses those buttons. That works only while a Device Hub window shows the simulator, on the current desktop, with the Mac unlocked. `hinge` is a command-line tool that folds and turns an iPhone Duo simulator directly; its manual shows it on a simulator started from the command line, with no Device Hub. This ticket first proves on throwaway copies of the simulators that a fold and a turn made by `hinge` reach the iPhone app and stay. Only then does it move the driver's fold and turn steps (`sim pose`, `sim rotate`, and the fold and turn inside `sim center`) to `hinge`. If the proof fails, the ticket ends there: the findings are recorded in its plan and no driver file changes.

## Requirements

Step 1, the proof. It changes no file under `scripts/sim-driver/`.

- **REQ-01 — Throwaway copies:** WHEN the proof starts, the builder shall make its simulators with `xcrun simctl clone` from the iPhone Duo and the iPhone 18 Pro Max.
- **REQ-02 — A fold reaches the app:** WHEN `hinge` closes or opens the Duo copy, which no Device Hub window shows, the shell's page shall move to the matching display.
- **REQ-03 — A turn reaches the app:** WHEN `hinge` turns the Duo copy to portrait and to each landscape, folded and unfolded, the shell's page shall take that orientation's size.
- **REQ-04 — The change stays:** WHEN 10 s have passed after each fold and turn of REQ-02 and REQ-03, the shell's page shall still show the changed layout.
- **REQ-05 — Only the named simulator moves:** WHILE both copies are booted, a `hinge` command given the Duo copy's id shall change the Duo copy alone.
- **REQ-06 — The partial pose:** WHEN the Duo copy is half open, the proof shall record the `hinge` angle at which `ax state` prints today's `partial` pose.
- **REQ-07 — The phone with no fold:** WHEN `hinge` is asked to turn the iPhone 18 Pro Max copy, the proof shall record whether the shell's page turned.
- **REQ-08 — Findings recorded:** WHEN the proof ends, the plan shall hold each command run, its output and the page measurement behind each result.
- **REQ-09 — Copies removed:** WHEN the proof ends, passed or failed, the builder shall delete both copies.
- **REQ-10 — A failed proof ends the ticket:** IF REQ-02, REQ-03, REQ-04 or REQ-05 fails, THEN the builder shall close the ticket on the recorded findings with no driver file changed.

Step 2, the switch. Built only when REQ-02 to REQ-05 passed.

- **REQ-11 — Fold:** WHEN `sim pose closed|partial|open` runs on a Duo that no Device Hub window shows, the driver shall fold the Duo to that pose.
- **REQ-12 — Turn:** WHEN `sim rotate N` runs on a Duo that no Device Hub window shows, the driver shall turn the Duo N quarter turns.
- **REQ-13 — State after a change:** WHEN `sim state` runs after a fold or a turn, the driver shall print the new pose and orientation in the words it prints today.
- **REQ-14 — Notification Center read:** WHEN `sim center` unfolds, turns and puts back the Duo, the driver shall make each change the way `sim pose` and `sim rotate` do.
- **REQ-15 — An unconfirmed change fails:** IF a fold or a turn is not confirmed, THEN the step shall exit 5 naming the pose or orientation the device stayed in.
- **REQ-16 — A missing tool fails:** IF `hinge` is not installed, THEN `sim pose` and `sim rotate` shall exit non-zero naming `hinge` and the command that installs it.
- **REQ-17 — The phone with no fold keeps turning:** IF REQ-07 recorded no turn, THEN `sim rotate` shall turn a phone with no fold through Device Hub, as today.
- **REQ-18 — The center test keeps its checks:** WHEN `zsh scripts/sim-driver/test-center-exit.zsh` runs, every check it holds today shall pass against the tool `sim center` now calls.
- **REQ-19 — New test:** WHEN the driver's no-simulator tests run, a test with `hinge` stubbed shall prove REQ-15 and REQ-16.
- **REQ-20 — The new test can fail:** WHEN the switch is reverted, the test of REQ-19 shall fail.
- **REQ-21 — Manual:** WHEN the switch lands, the driver's manual and `sim help` shall name each step's tool, the proven `hinge` version and the steps still needing Device Hub.

## Invariants & Boundaries

- Must not change: the name, arguments and exit codes of every `sim` command.
- Must not change: pressing Home (`sim background`, and inside `sim center`) stays on Device Hub through `ax`, because `hinge` has no Home button. Those steps still need a Device Hub window.
- Must not change: `sim screenshot`, and every step that goes through the driver's test runner (tap, scroll, swipe, press, dump, sign-in, the notification steps), story 18.3's press-and-hold step included.
- Must not change: the two kept simulators (the iPhone Duo and the iPhone 18 Pro Max on iOS 27.2). The builder never erases or deletes them, never downloads a simulator runtime, and checks for other sessions using a simulator before cloning, booting or deleting one.
- Must not change: Device Hub keeps running if it is open; quitting it shuts down every simulator it shows.
- Out: taking `ax` out of the driver or out of its list of needed tools.
- Out: app code, the iPhone shell's code and `AGENTS.md`.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| REQ-01, REQ-09 | `xcrun simctl list devices` before the proof and after it | Before: the two kept simulators. During: two copies more. After: the two kept simulators only, in the state they were found | The lists, pasted into the plan |
| REQ-02, REQ-04 | Duo copy booted from the command line, shell in front, no Device Hub window showing it; `hinge close`, then `hinge open` | After each, at once and 10 s later, the shell's page has the outer display's size, then the inner display's | The driver's page dump or readout, and a screenshot of each, opened |
| REQ-03, REQ-04 | The same copy, folded and unfolded; `hinge orient` to portrait, landscape left and landscape right | After each, at once and 10 s later, the page's width, height and side column match that orientation | The same |
| REQ-05 | Both copies booted; a `hinge` fold and turn given the Duo copy's id | The Duo copy changes; the other copy's page and orientation do not | Page dump of both |
| REQ-06, REQ-07 | Duo copy half open; `hinge rotate` on the iPhone 18 Pro Max copy | The angle and `ax state`'s pose word; turned or not turned | Recorded in the plan |
| REQ-10 | One of REQ-02 to REQ-05 fails | `git diff --stat` shows no file under `scripts/sim-driver/`; the plan holds the findings | The diff and the plan |
| REQ-11 to REQ-13 | The kept Duo booted from the command line, shell in front, no Device Hub window showing it; `sim pose` each pose, `sim rotate` four times in each | Each step exits 0, `sim state` prints the new pose and orientation, and the page matches | `sim state`, the page dump and a screenshot of each |
| REQ-14 | `sim center` from folded landscape with the shell in front, with a Device Hub window showing the Duo | The groups are read; pose and orientation end as they started | `sim state` before and after |
| REQ-15, REQ-16, REQ-19, REQ-20 | The new test, with `hinge` stubbed to fail, and with `hinge` off the path | Exit 5 with the message; non-zero naming `hinge`; the test fails with the switch reverted | The no-simulator test, run both ways |
| REQ-17 | `sim rotate` on the iPhone 18 Pro Max | The page turns | `sim state` and the page dump |
| REQ-18 | `zsh scripts/sim-driver/test-center-exit.zsh` | Passes, with every check it holds today still in it | The test run and its diff |
| REQ-21 | `sim help` and the manual | Both name `hinge` for fold and turn, its version, and Device Hub for Home | Read |

Verify: with the Duo simulator started from the command line and no Device Hub window showing it, `scripts/sim-driver/sim pose open` then `scripts/sim-driver/sim rotate` each exit 0, and a screenshot shows the app unfolded and turned.

## References

- parent — none
- tool — scripts/sim-driver/README.md (what a run needs, the Device Hub window rule, and the 2026-11-04 finding that `devicectl` reports a turn that does not happen on the Duo)
- tool — https://github.com/artemnovichkov/hinge, README (commands, needs, the first-run helper build)
- story — _bmad-output/initiative-my-love/tickets/epic-edit-a-sent-love-note/tickets/story-the-edit-field-opens-like-apple-messages-and-press-and-hold.md, E18-REQ-28 (the press-and-hold step added to the same driver files)
- ledger — _bmad-output/initiative-my-love/deferred-work.md, entries DW-334 and DW-337 (earlier limits of driving through a Device Hub window, both done)
- test — scripts/sim-driver/test-center-exit.zsh
- rule — AGENTS.md, section Maintained by hand (the simulator driver; hand checks in the order Playwright, simulator, phone)
- rule — AGENTS.md, section Known pitfalls (a new test fails with its code reverted; a rewritten test keeps every check)

## Notes

- Decision: 2026-12-04 (owner) filed from the owner's note: switch the driver's fold, rotate and pose steps from Device Hub to the hinge tool; the first step is the proof on a throwaway simulator, and a failed proof ends the ticket with the findings recorded.
- Decision: 2026-12-04 (owner) built after epic 18. The note names story 18.1 as the story that changes the driver's files; read 2026-12-04, it is story 18.3 (E18-REQ-28, the press-and-hold step), and story 18.1's ticket does not name the driver. So this ticket is built after story 18.6, the last story of epic 18. The ticket tool cannot make a backlog ticket wait on an epic's story, so `after` is empty and this line carries the order.
- Decision: 2026-12-04 (PO) risk low: only the simulator driver and its manual change, nothing reaches the website or the phones, and a fault shows as a simulator step that fails. The one silent fault, a fold or turn reported that did not happen, is what REQ-02 to REQ-04 and REQ-15 are for.
- Decision: 2026-12-04 (PO) the throwaway simulators are copies made with `xcrun simctl clone`, the way the driver's manual already describes for a worktree; a clone downloads nothing. The iPhone 18 Pro Max copy is in the proof because `sim rotate` treats a phone with no fold differently today, and `hinge`'s manual asks for a foldable simulator.
- Read 2026-12-04: `hinge` 0.3.1 is installed on the owner's Mac from the Homebrew tap `artemnovichkov/tap` (installed 2026-12-04). Its commands: `open`, `close`, `half`, an angle from 0 to 180, `get`, `posture`, `rotate left|right`, `orient`, `orientation`, `screenshot`; `-d` names the simulator. It has no Home button. Its manual says it needs Xcode 27.1 or later, waits until the simulator reports the new angle and fails if it does not, uses a private protocol that can change with Xcode, and builds a small helper on first run into `~/.cache/hinge`. The manual was read from the copy Homebrew installed, not from the web page.
- UNVERIFIED, and what the proof is for: nothing was run against a simulator while writing this ticket. Not known: whether a `hinge` fold or turn reaches the shell and stays, whether it works with no Device Hub window, and whether it turns a phone with no fold.
- Code, read 2026-12-04 at `f34b24b1`: the driver calls `ax` for `pose`, `rotate`, `state`, `background` (Home), inside `center` (unfold, turn, Home, and the way back), for `screenshot`'s choice of display, and in `require_window`, which selects the simulator in a Device Hub window before each of those steps. `test-center-exit.zsh` checks `center` with `ax` stubbed.
- REQ-13 names what `sim state` prints, not the tool that reads it: the plan picks the reader after the proof.
- Decision: 2026-12-04 (owner) requirements and verification approved.
- Evidence (peer session, 2026-12-04): AXe 2.2.0, a second command-line tool, is installed at `/opt/homebrew/bin/axe`. `axe button home --udid <id>` sent Settings to the Home Screen on a throwaway iPhone Duo simulator, folded and unfolded, with Device Hub not running, confirmed by screenshots. That is the case where the test runner's own Home press (`XCUIDevice press(.home)`) failed. UNVERIFIED with the My Love shell in front, which is where that failure was recorded: the builder checks that first.
- Evidence (peer session, 2026-12-04): AXe also has `hinge`, `rotate` and `displays` (the fold angle and which display is active); none was tested. The builder compares them with `hinge` and picks one tool, or records why both are kept.
- Goal (peer session, 2026-12-04), if the checks above pass: no Device Hub at all. `sim background` and the two Home presses in `sim center` use `axe button home`, and folding, turning and reading the pose use `hinge` or AXe. This goal is not in the approved requirements: the Boundaries lines that keep Home on Device Hub and keep `ax` in the driver stand until the owner widens the scope.
- Evidence (peer session, 2026-12-04; untested): AXe's taps may land on the outer display of an unfolded Duo (duoctl's README says so); AXe 2.2.0 has `--input-mode selected` to choose the display.
- Evidence (peer session, 2026-12-04): a newly created simulator's wallpaper app (PosterBoard) crashed during its first-run setup while it was being folded. It is a simulator bug, not the app's: let a fresh simulator finish starting up before the driver folds it, the proof's copies included.
- Dropped: 2026-12-04 (owner) the owner moved the simulator driver's change out of the ticket flow; it is built directly after epic 18, with no scope change.
