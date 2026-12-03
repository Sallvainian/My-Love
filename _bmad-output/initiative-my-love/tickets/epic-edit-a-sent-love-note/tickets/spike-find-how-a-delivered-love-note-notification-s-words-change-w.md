---
id: 4
type: spike
title: "Find how a delivered love-note notification's words change with no new alert"
parent: epic-edit-a-sent-love-note
covers: [E18-REQ-29, E18-REQ-30]
invariants: [INV-4]
context: [scripts/sim-driver/README.md]
after: [3]
refined: true
hitl: false
risk: high
---

# Find how a delivered love-note notification's words change with no new alert

## Description

The owner wants an edit to change the words of the note's notification already on the partner's iPhone, with nothing announcing the edit (owner, 2026-12-03). Two things are unproven. Can a push rewrite a delivered notification with no banner, sound or badge change? And once that notification is gone from the phone, can an edit be kept from putting a new one there? Story 5 waits on both answers and builds only what this spike proves.

## Approach

1. Read `scripts/sim-driver/README.md`, section "A real push through Apple's sandbox", before running or changing the driver.
2. List the candidates from Apple's documentation and the shell's code, with each one's source.
3. Send a love-note push to the signed-in shell through Apple's sandbox; confirm Notification Center holds it.
4. For each candidate, send the rewrite with new words; read Notification Center and watch for a banner.
5. Run step 4 with the shell in front, behind another app, and closed.
6. List every way a love-note notification leaves the iPhone, from the code and Apple's documentation; run each on the simulator.
7. With the notification gone, send each candidate's rewrite; record whether a notification appears.
8. Record what story 5 must change: the server alone, or the iPhone app too.
9. Stop when both questions have an answer with its run, or a recorded reason the simulator cannot answer one.

## Acceptance Criteria

1. **E18-REQ-29 — Quiet rewrite:** The plan states yes or no: a push can rewrite a delivered love-note notification's words with no banner, sound or badge change, and with which settings.
   Verify: the plan's table of candidates, each with its simulator run (Notification Center before and after, the banner watch's result) for the shell in front, behind and closed.
2. **E18-REQ-30 — Gone notification:** The plan lists each way a love-note notification leaves the iPhone, and states yes or no: an edit can be kept from adding a notification after that.
   Verify: the plan's list, each way with its source and its simulator run, and the run of a rewrite sent after the notification was gone.
3. **INV-4 — Nothing shipped that alerts:** The spike changes no app, server or shell code that ships; a driver option for the rewrite is the only kept change.
   Verify: the branch's changed files are under `scripts/sim-driver/` and ticket files only; a kept option is described in `scripts/sim-driver/README.md`, and `fnox exec -- zsh scripts/sim-driver/test-sandbox-push.zsh` passes after the change.
4. **Recorded answer:** The plan ends with one section, "Answer for story 5": the method proven, what it changes (server, iPhone app, a reinstall), and whether E18-REQ-31, E18-REQ-32 and INV-4 can all hold.
   Verify: the section exists in this spike's plan, and story 5's plan cites it.

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-edit-a-sent-love-note/epic-edit-a-sent-love-note.md, sections Requirements (E18-REQ-29 to E18-REQ-33) and Notes (Decision 2026-12-03, the notification)
- tool — scripts/sim-driver/README.md, section "A real push through Apple's sandbox" (`sandbox-push`, `banner --sandbox`, `center`, their needs and limits)
- rule — AGENTS.md, section Running and verifying (a push is proven on the simulator only through Apple's sandbox; never print or pass the three `APNS_*` values or a device's push token)
- apple — https://developer.apple.com/documentation/usernotifications/sending-notification-requests-to-apns (the request headers, `apns-collapse-id` among them)
- apple — https://developer.apple.com/documentation/usernotifications/generating-a-remote-notification (the payload keys, `interruption-level` among them)

## Notes

- Dropped: 2026-12-03 (owner) a notification already delivered keeps the words it arrived with. Apple's documentation, read the same day, gives no way to keep an edit's push from adding a notification once the first one is cleared, and never says a replacement arrives with no banner (epic Notes, Evidence). Nothing was built.
- Decision: 2026-12-03 (PO) risk high: a wrong yes makes story 5 ship an alert the owner ruled out.
- One check beyond the criteria: every yes is shown twice, on two separate sends, since Apple can delay or drop a sandbox push.
- Decision: 2026-12-03 (PO) no person signs the answer off: the simulator runs are the proof. If the answer is no, story 5 stops (E18-REQ-33) and the PO takes it to the owner.
- UNVERIFIED candidates, for step 2, not a decision: Apple's `apns-collapse-id` request header, which replaces a delivered notification that carries the same identifier (`send-push` sets none today, so the first push would need one); a quiet interruption level on the rewrite; a background push that lets the app change or remove its own delivered notifications; the notification service extension.
- Code, read 2026-12-03: the love-note push carries the note's id and `send-push` reads the words; `send-push` sends once for each note and device (`push_requests` is unique on the source row and device token), so a rewrite is a second send it refuses today; the local stack's `send-push` has no Apple key and only records the request, so every simulator push in this spike is a hand-made file sent with `sandbox-push`; the app removes its delivered notifications at sign-out and on an account switch (`clearDeliveredNotifications`); other removals were not read.
- The simulator proves the shell, not a real phone's timing; a difference seen on a phone comes back as a deferred-work entry, as the initiative's 2026-11-26 decision treats the daily pushes.
- No device clock is moved, and no real phone is used.
- Waits on story 3: both change the simulator driver.
