---
id: 2
type: story
title: "Your partner sees the edit in their thread"
parent: epic-edit-a-sent-love-note
covers: [E18-REQ-15, E18-REQ-16, E18-REQ-17, E18-REQ-18, E18-REQ-19, E18-REQ-20]
invariants: [INV-2, INV-4]
after: [1]
refined: true
hitl: false
risk: medium
---

# Your partner sees the edit in their thread

## Description

Story 1 changes the note on the server and on the sender's device. This story brings the edit to the partner: their open thread shows the new words and "Edited" at once, a closed app shows them on its next open, and the copy saved on their device shows them offline. Nothing alerts the partner.

## Requirements

- **E18-REQ-15 — Live on the partner's thread:** WHEN the server accepts an edit while the partner's thread is open, the partner's thread shall show the new words and "Edited" without a reload.
- **E18-REQ-15 — Sent time kept:** WHEN the partner's thread shows an edit, the note shall keep its sent time and its place in the thread.
- **E18-REQ-16 — On the partner's next open:** WHEN the partner opens Love Notes after an edit their device missed, the thread shall show the new words and "Edited" once the server answers.
- **E18-REQ-17 — Partner's saved copy:** WHEN the partner's device has shown an edit, the partner's thread shall show the edited words and "Edited" on its first frame while offline.
- **E18-REQ-18 — Removed stays removed:** WHERE the partner removed the note from their history, the partner's thread shall not show the note after an edit.
- **E18-REQ-19 — Reader's place kept:** WHEN an edit changes a note's height on the partner's open thread, the thread shall keep the note the reader was on where it was.
- **E18-REQ-20 — Edit of a note not loaded:** IF a live edit names a note the partner's thread has not loaded, THEN the app shall ignore it and log no error.
- **E18-REQ-20 — Malformed edit:** IF a live edit fails the app's check of its shape, THEN the app shall ignore it and change no note.
- **INV-2 — Words only:** WHEN the partner's device applies a live edit, the app shall change the note's words and edited time and nothing else on the note.
- **INV-4 — No alert:** WHEN the partner's device receives an edit, the app shall raise no banner, sound, badge change or bell line.

## Invariants & Boundaries

- Binding invariants: `INV-2` (words only), `INV-4` (no alert for an edit)
- Must not change: how a new note arrives live, the unread marks a new note sets, and the partner's own half-written note in the composer.
- Not in this story: live delivery to a second device of the sender (epic Boundaries); a notification already on the partner's iPhone, which no ticket changes (epic Boundaries).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E18-REQ-15 | Two sessions; the sender edits a note the partner's open thread shows | The partner's thread shows the new words and "Edited" after the same sent time, in the same place, with no reload | Playwright, two sessions, every wait and check naming the page that acts |
| E18-REQ-15 | The partner's caption with "Edited" at 390x844 | The caption stays on one line, inside the screen | Playwright measuring test; fails with the caption's size or place changed |
| E18-REQ-16 | The partner's app is closed during the edit, then opens Love Notes | New words and "Edited" once the read answers | Playwright |
| E18-REQ-17 | The partner reloads offline after seeing the edit | Edited words and "Edited" on every frame from start-up's end | Playwright first-frame test |
| E18-REQ-18 | The partner removed the note; the sender edits it | The note stays out of the partner's thread, live and after a reload | Playwright or API test |
| E18-REQ-19 | The partner is reading older notes; an edit makes a note above them taller | The note the reader was on has not moved | Playwright, measuring its position before and after |
| E18-REQ-20 | A live edit for a note on a page not loaded; one with a wrong shape | No note changes and no error is logged; the first shows edited when its page loads | Unit test, and Playwright for the later load |
| INV-2 | A live edit carrying another sender, picture or time | Only the words and edited time change on the partner's device | Unit test |
| INV-4 | An accepted edit, partner's session open | The partner's bell lines and unread marks are unchanged, read after the edit shows | Playwright, two sessions |

Verify: with two browsers signed in as the couple, one edits a just-sent note and the other shows the new words and "Edited" without a reload; each new test fails with the code it covers reverted.

```bash
npm run typecheck && npm run lint && npm run test:unit
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-edit-a-sent-love-note/epic-edit-a-sent-love-note.md, sections Requirements, Invariants and Boundaries
- rule — AGENTS.md, section Known pitfalls (Realtime work through the shared registry or `sendEphemeralBroadcast`, never `realtime.send` in an RPC, two-session specs, listeners attached before sign-in, wait on all three layers)
- rule — AGENTS.md, section Maintained by hand (love notes' data model, the first frame)
- earlier — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso.md, section Requirements (R2, the reader's place)

## Notes

- Decision: 2026-12-03 (PO) risk medium: a wrong live update shows one partner words the other never saved, but the next read of the thread corrects it.
- Code, read 2026-12-03: the partner's device handles one live event, `new_message`, and `addNote` ignores a note whose id is already shown, so an edit needs its own handling; `useRealtimeMessages` calls `supabase.channel()` directly and is not a pattern to copy (AGENTS.md).
- Waits on story 1: the edit path, the edited time and the "Edited" caption it adds.
