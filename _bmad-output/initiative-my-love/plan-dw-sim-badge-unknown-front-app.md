---
title: 'sim badge fails when the icon is not on screen, whatever app is in front (DW-703)'
type: bugfix
ticket: ''
created: '2026-12-05'
status: built
baseline_revision: '96383b368327512986d611bdc63404f75b26bcd0'
route: oneshot
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: ['scripts/sim-driver/README.md']
warnings: []
deferred: []
closes_deferred: [DW-703]
---

<intent-contract>

## Intent

**Problem:** `sim badge` prints `badge: none` and exits 0 when an app the runner's front step does not know (Photos, say) is in front: the front step answers `none`, and the runner's badge step then reads an icon that is still listed on SpringBoard but is not on screen, which has no value (`scripts/sim-driver/RunnerUITests/Notify.swift` `badge`, `scripts/sim-driver/sim` `cmd_badge`). A check reading "no badge" can pass on a badge that is still there.

**Approach:** The runner's badge step reads only icons of the app's name that are on screen (hittable), waiting a few seconds for one, and fails with a clear message (an app in front or the icon on another Home Screen page; press Home first) when none is, so `sim badge` exits 1 instead of printing `none`. Keep `cmd_badge`'s front step (it names a known app and exits 5). Rebuild the runner and check on throwaway clones of the plain iPhone and the Duo simulators: Photos in front fails with the message (and printed `badge: none` before the change), the Home Screen still reads the badge. Update `sim help`, the `cmd_badge` comment, `test-badge-front.zsh`'s header and the README to drop the stated limit.

</intent-contract>

## Tasks & Acceptance

- WHEN `sim badge` runs with an app the front step does not know (Photos) in front, it shall print no `badge:` line on stdout, exit non-zero, and say on stderr that the icon is not on screen and to press Home first.
- WHEN `sim badge` runs on the Home Screen with the app's icon showing badge N, it shall print `badge: N new item(s)` and exit 0, on the plain iPhone and on the Duo.
- `sim help`, the `cmd_badge` comment and the README shall no longer say that another app in front is not caught.

## Implementation Notes

Oneshot: one runner step and its help and README text, well under 100 lines. Simulator checks run on `xcrun simctl clone`s of the two existing simulators (deleted afterwards), as the README asks for runs beside other work.

- Before the change (clones `dw703-phone` of the iPhone 18 Pro Max and `dw703-duo` of the iPhone Duo, iOS 27.2, 2026-12-05): with Photos or Calendar in front the old step already failed (`no My Love icon on SpringBoard`, exit 1); the ledger's `badge: none` with an unknown app in front did not reproduce. With the shell itself in front, the badge step run alone (the front guard skipped) printed `badge: none` on both devices.
- Root cause, from a temporary snapshot dump: the query `identifier == icon OR label == icon` matched any element, and with the shell in front the only match was the app switcher's card (`card:dev.sallvain.mylove:sceneID:...`, label `My Love`, type other, no value); Home Screen icons (type icon) are not listed while an app covers them. So the fix limits the query to `.icon` elements; the step then fails for any app in front.
- Tried first and dropped: `isHittable` on the icon. On the folded Duo the visible icon read not hittable (frame y=-140) and the switcher card read hittable; on the phone an icon on a page not showing read hittable. Frames and hittability are not usable there.
- An icon on a Home Screen page not showing is listed with its value: page 1 showing on the phone, My Love on page 2, read `3 new items`. One unfolded-Duo read gave `none` 2 s after a push, with the banner still up; 8 s after the next push it read `3 new items`, so that was the read coming before the badge.
- After the change (final build), phone and folded Duo: Home Screen `badge: 3 new items` exit 0; Photos in front exit 1 with `no My Love icon on the Home Screen, so its badge was not read: an app is in front (press Home first: sim background) or the app is not installed`, no `badge:` line; shell in front, step alone, the same failure. `sim badge` with the shell in front still exits 5 from the front guard. Unfolded Duo Home Screen read `3 new items`.
- Files: `scripts/sim-driver/RunnerUITests/Notify.swift` (badge step), `scripts/sim-driver/sim` (help, `cmd_badge` comment), `scripts/sim-driver/README.md` (badge sentences; the "not yet run on a simulator" clause, now false). `cmd_badge` and `test-badge-front.zsh` are unchanged: the shell logic did not change, and the Swift step has no test without a simulator. Clones deleted afterwards.

## Verification

**Commands:**
- `zsh scripts/sim-driver/test-badge-front.zsh` -- expected: every case ok
- `zsh scripts/sim-driver/test-runner-server.zsh` -- expected: every case ok

**Manual checks (if no CLI):**
- On a throwaway iPhone 18 Pro Max clone and a throwaway iPhone Duo clone: Photos in front → `sim badge` fails naming the icon not on screen (before the change: `badge: none`, exit 0); Home Screen with a badge → `badge: … new item(s)`.

## Review Triage Log

### 2026-12-05 — Review pass
- verdicts: 4 findings — high 0, medium 0, low 4, false 0, maybe-false 0
- findings:
  - `[low]` `[patch]` The Approach says the step reads hittable icons and fails for an icon on another page; the code filters on the icon element type and reads an off-page icon — the code matches the invocation intent (no false `none`), and the simulator runs disproved the Approach's means (`isHittable` wrong on the folded Duo; an off-page icon carries its value). The intent contract is read-only, so the wrong statement is corrected by a line under Corrections.
  - `[low]` `[patch]` `scripts/sim-driver/test-badge-front.zsh` header still says the badge step prints `none` with an app in front, though the plan listed it for an update — header rewritten to say the step fails with exit 1 and before 2026-12-05 read the switcher card; the 12 cases still pass.
  - `[low]` `[patch]` The Problem statement and the manual check's "before" result (Photos in front: `badge: none`, exit 0) contradict the notes, which record exit 1 there before the change — corrected under Corrections. DW-703 still closes: its own closing condition (the Swift step failing when no icon is on the Home Screen, a runner rebuild, a run on the plain iPhone and the Duo, help and README updated) is met, and the one case that did print a false `none` (the switcher card) is fixed.
  - `[low]` `[patch]` The README offered the Photos run as proof of the fix although the old step also exited 1 there — README reworded: the shell-in-front step failure is the change, and the old step's Photos failure is recorded.

## Auto Run Result

Status: built

- Summary: the runner's badge step (`sim badge`'s second step) now matches only Home Screen icon elements. The old query matched any element with the app's name, and with the app in front that was the app switcher's card, which has no value, so the step printed `badge: none` whatever the badge was. With any app in front the step now fails: exit 1, saying no icon is on the Home Screen and to press Home first. The ledger's case (Photos in front printing `none`) did not reproduce: the old step already failed there.
- Files changed:
  - `scripts/sim-driver/RunnerUITests/Notify.swift`: the badge step queries `.icon` elements and has a clearer failure message.
  - `scripts/sim-driver/sim`: `sim help` for `badge` and the `cmd_badge` comment no longer state the limit.
  - `scripts/sim-driver/README.md`: the badge sentences, the simulator evidence, and the stale "not yet run on a simulator" clause.
  - `scripts/sim-driver/test-badge-front.zsh`: header comment only.
- Review findings: 4 low, all patched (text only). Nothing deferred, nothing rejected.
- Follow-up review recommendation: false (4 low patched, 0 medium, 0 high).
- Verification:
  - `zsh scripts/sim-driver/test-badge-front.zsh`: 12 of 12 ok.
  - `zsh scripts/sim-driver/test-runner-server.zsh`: exit 0.
  - Runner rebuilt. Checked on throwaway clones of the iPhone 18 Pro Max and the iPhone Duo (iOS 27.2), before and after the change, as recorded under Implementation Notes. The clones were deleted afterwards.
- Residual risks: none that name a defect. The Swift step has no test that runs without a simulator, so a later change to it is proven only by another simulator run.

## Corrections

- 2026-12-05: The Approach's "only icons … that are on screen (hittable)" and "the icon on another Home Screen page" are wrong. The step reads only icon elements (`descendants(matching: .icon)`), because `isHittable` gave wrong answers on the folded Duo. An icon on a page that is not showing is listed with its value and is read, not refused.
- 2026-12-05: The Problem's "prints `badge: none` and exits 0 when … Photos is in front" and the manual check's "before the change: `badge: none`, exit 0" are wrong. Before the change, Photos in front exited 1 (`no My Love icon on SpringBoard`). The false `none` came from the shell in front, from the app switcher's card, when the badge step ran without the front guard.
