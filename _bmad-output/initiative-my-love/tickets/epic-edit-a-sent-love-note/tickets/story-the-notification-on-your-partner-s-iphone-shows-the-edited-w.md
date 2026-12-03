---
id: 5
type: story
title: "The notification on your partner's iPhone shows the edited words"
parent: epic-edit-a-sent-love-note
covers: [E18-REQ-31, E18-REQ-32, E18-REQ-33]
invariants: [INV-4]
context: [scripts/sim-driver/README.md]
after: [1, 4, "17.5"]
refined: true
hitl: false
risk: high
---

# The notification on your partner's iPhone shows the edited words

## Description

A love note's notification shows the note's words on the partner's iPhone. After an edit, a notification still there shows the new words, quietly; one that is gone stays gone. The story builds the method the spike proved. If the spike proved none, the story changes nothing and stops.

## Requirements

- **E18-REQ-31 — Notification rewritten:** WHEN the server accepts an edit while the note's notification is still on the partner's iPhone, that notification shall show the new words.
- **E18-REQ-31 — Picture note:** WHEN the edited note has a picture, the rewritten notification shall show the new words.
- **E18-REQ-31 — Edit never lost:** IF the rewrite cannot be sent, THEN the server shall keep the accepted edit.
- **E18-REQ-32 — Gone stays gone:** IF the note's notification is no longer on the partner's iPhone, THEN the edit shall put no notification there.
- **E18-REQ-33 — Stop rather than alert:** IF the spike records that E18-REQ-31, E18-REQ-32 and INV-4 cannot all hold, THEN the builder shall change nothing and block this story with the reason.
- **INV-4 — Quiet:** WHEN the notification is rewritten, the iPhone shall show no banner, play no sound and leave the badge unchanged.
- **INV-4 — Sender untouched:** WHEN the server accepts an edit, the sender's devices shall receive no notification.

## Invariants & Boundaries

- Binding invariants: `INV-4` (no alert for an edit)
- Must not change: the first notification of a new love note (its words, sound, banner and grouping), every other push kind, and date reminders' scheduled notifications.
- Must not change: what sign-out and an account switch remove from the phone.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E18-REQ-33 | The spike's "Answer for story 5" says the three cannot all hold | No code changes; the story is blocked with the spike's reason | The plan and the branch's changed files |
| E18-REQ-31, INV-4 | For an accepted edit, the request `send-push` builds for the partner's devices | It equals the request the spike proved, with the new words, and carries no sound | Edge Function test |
| E18-REQ-31, INV-4 | A love note's notification is in Notification Center; that proven request, hand-made, is sent; shell in front, behind and closed | Notification Center shows the new words; the banner watch ends in no banner; the badge is unchanged | Simulator, the push sent through Apple's sandbox |
| E18-REQ-31 | The same for a note with a picture and words | The notification shows the new words | Simulator |
| E18-REQ-32 | The notification is gone, by each way the spike listed; the proven request is sent | Notification Center holds no notification of the note, read after the edit's push was accepted by Apple | Simulator |
| E18-REQ-31 | The rewrite's send fails or is refused | The edit is stored and both threads show it | Edge Function or API test |
| INV-4 | An accepted edit | Nothing is sent to the sender's devices | Edge Function test |
| First push unchanged | A new love note | Its notification has the same words, sound and banner as before this story | The existing push tests pass with every check kept |

Verify: on the simulator, a note's notification in Notification Center changes to the edited words with no banner, and an edit after the notification is gone adds none; or the story is blocked with the spike's reason.

```bash
deno test --no-lock supabase/functions/send-push/ && supabase test db && npm run typecheck && npm run lint && npm run test:unit
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-edit-a-sent-love-note/epic-edit-a-sent-love-note.md, sections Requirements, Invariants and Notes (Decision 2026-12-03, the notification)
- spike — _bmad-output/initiative-my-love/tickets/epic-edit-a-sent-love-note/tickets/spike-find-how-a-delivered-love-note-notification-s-words-change-w.md, criterion 4 (its plan's "Answer for story 5")
- tool — scripts/sim-driver/README.md, section "A real push through Apple's sandbox"
- rule — AGENTS.md, sections Running and verifying (Edge Function tests, pushes on the simulator, the `APNS_*` values) and Maintained by hand (`deploy.yml` deploys every Edge Function; native changes and older installed shells; the date-reminder cancel rule)
- earlier — _bmad-output/initiative-my-love/tickets/epic-push-notifications/epic-push-notifications.md (the love-note push)

## Notes

- Dropped: 2026-12-03 (owner) a notification already delivered keeps the words it arrived with. Apple's documentation, read the same day, gives no way to keep an edit's push from adding a notification once the first one is cleared, and never says a replacement arrives with no banner (epic Notes, Evidence). Nothing was built.
- Decision: 2026-12-03 (PO) risk high: a wrong build alerts the partner for an edit, or leaves the old words on the lock screen.
- One check beyond the criteria: the simulator proof is run for the shell in front, behind another app and closed, each twice.
- Code, read 2026-12-03: `send-push` sends once for each note and device (`push_requests` is unique on the source row and device token), so a second call for an edited note sends nothing today. The local stack's `send-push` has no Apple key and only records the request it would send, so the simulator proof sends that request as a hand-made file through `sandbox-push`.
- If the spike's method needs a change in the iPhone app, an installed shell lacks it until a reinstall: the web code checks for it before use, and the PO raises the reinstall with the owner. The story is done on the simulator proof.
- If the method schedules or changes notifications on the device, it reserves its own identifiers, so a date-reminder re-plan never removes them (AGENTS.md, the date-reminder cancel rule).
- Waits on story 1 (the edit), the spike (the method) and story 17.5 (both change `supabase/functions/send-push/payload.test.ts`).
