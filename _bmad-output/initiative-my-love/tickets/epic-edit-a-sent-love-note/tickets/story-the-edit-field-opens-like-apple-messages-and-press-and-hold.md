---
id: 3
type: story
title: "The edit field opens like Apple Messages, and press and hold works in the iPhone app"
parent: epic-edit-a-sent-love-note
covers: [E18-REQ-21, E18-REQ-22, E18-REQ-25, E18-REQ-26, E18-REQ-27, E18-REQ-28]
invariants: [INV-4]
context: [scripts/sim-driver/README.md]
after: [1, 2, "17.23"]
refined: true
hitl: false
risk: medium
---

# The edit field opens like Apple Messages, and press and hold works in the iPhone app

## Description

Story 1 puts a working edit field in the bubble. This story makes it move as the owner asked, "exactly like Apple does it": the bubble widens into the field and shrinks back, the keyboard rises with the cursor ready and never covers the field, and the edited note stays on screen. It also proves press and hold in the iPhone app, where the system would otherwise start selecting text.

## Requirements

- **E18-REQ-21 — Bubble widens:** WHEN the field opens, the app shall animate the bubble from its own width to the field's width.
- **E18-REQ-21 — Bubble shrinks back:** WHEN the field closes, the app shall animate the field back to the bubble's width.
- **E18-REQ-22 — Reduce Motion:** WHERE the device asks for reduced motion, the app shall open and close the field with a fade and no movement.
- **E18-REQ-25 — Cursor and keyboard:** WHEN the field opens, the app shall put the cursor at the end of the words and raise the keyboard.
- **E18-REQ-26 — Above the keyboard:** WHILE the on-screen keyboard is up, the app shall keep the whole open field and both buttons above the keyboard.
- **E18-REQ-27 — Edited note stays on screen:** WHEN the field opens or closes, the thread shall keep the edited note on screen.
- **E18-REQ-27 — Other notes keep their place:** WHEN the field closes, the thread shall show the notes around the edited note where they were before it opened.
- **E18-REQ-28 — No system selection:** WHEN a person presses and holds a note in the iPhone app, the app shall show its own menu and no system text selection.
- **E18-REQ-28 — Press-and-hold step:** The simulator driver shall offer a press-and-hold step on an element of the web view.
- **INV-4 — No alert:** The story shall add no banner, sound, badge change or bell line.

## Invariants & Boundaries

- Binding invariants: `INV-4` (no alert for an edit)
- Must not change: what story 1's field does (its words, buttons, disabled save, refusals), the composer, and the thread's place-keeping when notes arrive or older notes load.
- Must not change: the simulator driver's existing steps and their output.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E18-REQ-21 | Open the field on a short note, then cancel; again, then save; again, then a too-late refusal | The bubble's measured width grows frame by frame to the field's width, and shrinks back to the bubble's | Playwright at 390x844, measuring widths during and after; fails with the animation removed |
| E18-REQ-21 | The open field once the animation ends, at 390x844 | The field and its 44 px buttons span the thread's width, inside the screen, clear of the dock and all four safe areas | Playwright measuring test |
| E18-REQ-22 | The same with reduced motion asked for | The width does not change between frames; opacity does | Playwright with `reducedMotion` |
| E18-REQ-25 | Choose Edit | The field has focus and the cursor is after the last character | Playwright |
| E18-REQ-26 | The keyboard up, as the row-heights spec raises it, on the newest note and on one mid-thread | The field's and buttons' bottom edges are above the keyboard's top | Playwright measuring test |
| E18-REQ-27 | Open and close the field on a note at the top, middle and bottom of the view | The edited note is inside the view each time; a note two above it has not moved after the close | Playwright, measuring positions |
| E18-REQ-28 | On the simulator, the new step presses and holds, in the shell, a fixture note seeded with a stored time under 15 minutes old | The web view's elements show the menu with Edit; no system selection handles or callout are on screen (screenshot opened) | `scripts/sim-driver/sim`, the shell signed in as a fixture account |
| E18-REQ-28 | The driver's own checks after the new step is added | The existing driver tests pass, and `scripts/sim-driver/README.md` and `sim help` describe the new step and its limits | The `test-*.zsh` scripts the README names; reviewer reads the README |
| INV-4 | Open, cancel and save the field, the partner's session open | The partner's bell lines and unread marks are unchanged, read after the save shows | Playwright, two sessions |

Verify: in the browser at phone size the bubble visibly widens into the field and shrinks back; on the simulator a press and hold on a sent note opens the app's menu with no text selection. Each new test fails with the code it covers reverted.

```bash
npm run typecheck && npm run lint && npm run test:unit
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-edit-a-sent-love-note/epic-edit-a-sent-love-note.md, sections Requirements and Notes (Decision 2026-12-03, inside the bubble as Apple Messages does)
- tool — scripts/sim-driver/README.md (prerequisites, fixture accounts, each command's limits; one Duo story at a time)
- rule — AGENTS.md, section Maintained by hand (the dock's space and `--keyboard-inset`, hand checks order, screenshots, simulator results trusted for the shell only)
- rule — AGENTS.md, section Known pitfalls (overlays and safe areas; anything on screen when a page is pushed shows in the back swipe)
- test — tests/e2e/notes/love-notes-row-heights.spec.ts (how the thread is measured with the keyboard up)

## Notes

- Decision: 2026-12-03 (PO) risk medium: a wrong animation or a covered field is seen at once and loses no data.
- Decision: 2026-12-03 (PO) press and hold in the iPhone app is checked on the simulator: Playwright cannot show the system's text selection, and the driver has no press-and-hold step today, so this story adds one.
- The owner's reference is Apple Messages' edit: the bubble extends to the width a message has while it is being written. The plan names Playwright screenshots at 390x844 of the field half open and fully open, opened and compared with the epic's layout note.
- The driver cannot type a note, and `sim provision` seeds its newest note 5 minutes old, so the simulator check runs on a note seeded on the local stack with a fresh stored time.
- Simulators are shared across the Mac: check for other sessions before booting, erasing or deleting one.
- Waits on story 1 (the field) and story 2 (both change the note's bubble).
- Waits on story 17.23 (2026-12-03): both change the simulator driver and its manual.
