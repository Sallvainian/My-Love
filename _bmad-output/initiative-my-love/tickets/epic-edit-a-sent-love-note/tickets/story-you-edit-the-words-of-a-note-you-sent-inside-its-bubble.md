---
id: 1
type: story
title: "You edit the words of a note you sent, inside its bubble"
parent: epic-edit-a-sent-love-note
covers: [E18-REQ-01, E18-REQ-02, E18-REQ-03, E18-REQ-04, E18-REQ-05, E18-REQ-06, E18-REQ-07, E18-REQ-08, E18-REQ-09, E18-REQ-10, E18-REQ-11, E18-REQ-12, E18-REQ-13, E18-REQ-14, E18-REQ-23, E18-REQ-24, E18-REQ-34]
invariants: [INV-1, INV-2, INV-3, INV-4]
after: ["17.3", "17.5", "17.6", "17.7", "17.12", "17.19"]
refined: true
hitl: false
risk: high
---

# You edit the words of a note you sent, inside its bubble

## Description

The tracer for the epic: a sender presses and holds a note stored in the last 15 minutes, chooses Edit, changes the words in the bubble and saves, and their own thread shows the new words with "Edited". It opens the one write path the database allows on a stored note: the sender, the words, 15 minutes.

## Requirements

- **E18-REQ-01 — Hold opens Edit:** WHEN a person presses and holds their own note, stored under 15 minutes ago, the app shall show a menu whose one item is Edit.
- **E18-REQ-01 — Server's time:** The app shall count the 15 minutes from the time the server stored the note, never from the time the note was written.
- **E18-REQ-02 — No menu otherwise:** The app shall show no menu on a partner's note, a note stored over 15 minutes ago, or a note not yet stored.
- **E18-REQ-02 — Window ends on screen:** WHEN a note's 15 minutes end while the thread is open, the app shall stop offering Edit for that note without a reload.
- **E18-REQ-02 — One field at a time:** WHILE an edit field is open, the app shall show no menu on any other note.
- **E18-REQ-03 — Picture with no words:** WHEN a person presses and holds a picture they sent with no words, the app shall show no menu.
- **E18-REQ-04 — Menu dismissed:** WHEN the person taps outside the open menu, the app shall close the menu and change nothing.
- **E18-REQ-05 — Field in the bubble:** WHEN the person chooses Edit, the app shall replace the note's words with a text field holding them.
- **E18-REQ-05 — Buttons' sides:** The open field shall have a cancel button on its left and a save button on its right.
- **E18-REQ-06 — Save disabled:** WHILE the field's words are empty, unchanged or longer than 1,000 characters, the app shall keep the save button disabled.
- **E18-REQ-07 — Cancel:** WHEN the person taps cancel, the app shall close the field and show the note as it was.
- **E18-REQ-08 — Save stores:** WHEN the person taps save while online, the server shall store the new words and the time of the edit on the note.
- **E18-REQ-09 — Server first:** The sender's thread shall show the new words only after the server has accepted the edit.
- **E18-REQ-09 — Sender sees the edit:** WHEN the server accepts an edit, the sender's thread shall close the field and show the new words and "Edited" after the note's time.
- **E18-REQ-09 — Time and place kept:** WHEN the server accepts an edit, the note shall keep its sent time and its place in the thread.
- **E18-REQ-10 — Kept on the device:** WHEN the sender opens Love Notes after an accepted edit, online or offline, the thread's first frame shall show the edited words and "Edited".
- **E18-REQ-11 — Picture note's words:** WHERE a note has a picture and words, the app shall offer Edit for the words and leave the picture unchanged.
- **E18-REQ-12 — Offline refusal:** IF the device is offline when the person taps save, THEN the app shall show its needs-a-connection message, keep the field open and send nothing.
- **E18-REQ-13 — Late save refused:** IF the server refuses an edit as too late, THEN the app shall close the field, keep the old words and say why.
- **E18-REQ-14 — Failed save:** IF a save fails for any other reason, THEN the app shall keep the field open with the typed words and show an error.
- **E18-REQ-23 — Field's size and place:** The open field and its two 44 px buttons shall fit inside the screen at 390x844, clear of the dock and the safe areas.
- **E18-REQ-24 — No zoom:** The field's text shall be at least 16 px.
- **E18-REQ-34 — Menu's size and place:** The menu's Edit item shall be at least 44 px tall, inside the screen at 390x844, clear of the dock and safe areas.
- **INV-1 — Sender only:** IF the partner or a signed-out caller sends an edit of a note, THEN the server shall refuse it and leave the note unchanged.
- **INV-2 — Words only:** IF an edit request names any field but the words, THEN the server shall leave that field unchanged.
- **INV-2 — Words' limits:** IF an edit's words are empty or longer than 1,000 characters, THEN the server shall refuse the edit.
- **INV-3 — Fifteen minutes:** IF an edit arrives more than 15 minutes after the server stored the note, THEN the server shall refuse it.
- **INV-4 — No alert:** WHEN the server accepts an edit, the server shall add no push request and no bell line.

## Invariants & Boundaries

- Binding invariants: `INV-1` (sender only), `INV-2` (words only), `INV-3` (fifteen minutes), `INV-4` (no alert for an edit)
- Must not change: the trash button, Retry on a failed note, tapping a picture, the question box on a reply, the composer, and how a new note is sent or queued.
- Must not change: any other way to write a stored note; the database still refuses every change but this one, and every delete.
- Not in this story: the partner's live update (story 2); the widening animation, the keyboard and the iPhone app's press and hold (story 3); a notification already delivered, which no ticket changes (epic Boundaries).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E18-REQ-01, E18-REQ-04 | Press and hold a text note just sent; tap outside | A menu with the one item Edit; it closes and the note is unchanged | Playwright |
| E18-REQ-02, E18-REQ-03 | Press and hold the partner's note, a note stored 16 minutes ago, a note still sending, a picture with no words | No menu, checked after the hold has ended | Playwright, stored time seeded on the local stack |
| E18-REQ-02 | A note's 15 minutes end while the thread is open (faked page clock, behind real time) | Press and hold shows no menu, with no reload | Playwright |
| E18-REQ-02 | A field is open; press and hold another own note | No menu | Playwright |
| E18-REQ-05, E18-REQ-06, E18-REQ-07 | Choose Edit; leave the words, empty them, type 1,001 characters; then cancel | The field holds the words between cancel and save; save is disabled each time; cancel shows the note as it was and no request was sent | Playwright |
| E18-REQ-08, E18-REQ-09 | Change the words and save, with the server's answer held | Old words stay while held; once answered the field closes, the new words and "Edited" show after the sent time, the note keeps its place | Playwright, waiting on the response, then the store, then the screen |
| E18-REQ-09 | The sender's caption with "Edited" at 390x844, the trash button beside it | The caption line keeps its one-line height; "Edited" and the trash button sit inside the screen without overlapping | Playwright measuring test; fails with the caption's size or place changed |
| E18-REQ-08, INV-3 | Edit a note, then edit it again, both inside its 15 minutes; then once more after them | Both edits are stored; the third is refused, the 15 minutes having never restarted | Playwright and a database test |
| E18-REQ-10 | Reload after the edit, online and then offline | The edited words and "Edited" show on every frame from start-up's end | Playwright first-frame test |
| E18-REQ-11 | Edit the words of a note with a picture | New words and "Edited"; the same picture | Playwright |
| E18-REQ-12 | Save while offline | The needs-a-connection message; the field open with the typed words; no request | Playwright |
| E18-REQ-13 | Save answered with the server's too-late refusal | The field closes, the old words stay, a message says the note can no longer be edited | Playwright, the refusal the server really gives |
| E18-REQ-14 | Save answered with a failure the server can give | The field open with the typed words; an error shown | Playwright |
| E18-REQ-23, E18-REQ-24, E18-REQ-34 | The menu, then the open field, at 390x844 | Edit at least 44 px tall; both buttons 44 px; field text at least 16 px; menu, field and buttons inside the screen, clear of the dock and all four safe areas | Playwright measuring test; fails with the size or place changed |
| INV-1 | The partner, and a signed-out caller, try the edit and a direct change to the row | Refused; the row is unchanged | Database test and an API test on the local stack |
| INV-2 | The sender's edit also names the sender, the receiver, the picture, the sent time or the reply's day | Only the words and the edited time change | Database test |
| INV-2 | The sender's edit is empty, or 1,001 characters | Refused | Database test |
| INV-3 | An edit at an instant 15 minutes and 1 second after the stored time; one at 14 minutes 59 seconds | The first refused, the second accepted | Database test that passes the instant |
| INV-4 | An accepted edit, then a new note sent after it | The partner's bell lines are unchanged after the edit's answer; once the sender has recorded the later note's push requests, the edited note has only those its sending made | API test in the `api` Playwright project, where the push sender runs |
| Policy set | `supabase test db` | Passes, with the policy sets its files assert brought up to date | Command |

Verify: on the local stack a sender edits a just-sent note in the browser and sees the new words and "Edited" after a reload; the commands below pass, and each new test fails with the code it covers reverted.

```bash
npm run typecheck && npm run lint && npm run test:unit && supabase test db
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-edit-a-sent-love-note/epic-edit-a-sent-love-note.md, sections Requirements, Invariants and Notes (the owner's decisions and the layout)
- rule — AGENTS.md, section Known pitfalls (Supabase policy work, a new public table and RLS, pgTAP `policies_are`, the hosted catalog before a policy migration, offline refusals, session re-check after an await, overlays and safe areas, tests that must fail)
- rule — AGENTS.md, section Maintained by hand (love notes' data model, the first frame, screenshots of each changed state)

## Notes

- Decision: 2026-12-03 (PO) risk high: this opens a write path the database closed on purpose; a wrong rule lets a partner rewrite the other's notes, or lets notes change for ever.
- One check beyond the criteria: an API test on the local stack signs in as the partner, and as the sender past 15 minutes, and tries every route to the row (the edit path and a direct table update); after the deploy, a read-only read of the hosted catalog confirms `love_notes` has no wider write policy or grant than the migration made.
- Layout: the epic's Notes, Decision 2026-12-03 (inside the bubble, as Apple Messages does). The plan names Playwright screenshots at 390x844, light and dark, of the menu, the open field (enabled and disabled save) and the "Edited" caption, each opened and compared with that layout.
- The 15-minute cases seed the stored time or pass an instant; no device clock is moved, and the page clock is installed at or behind real time.
- Code, read 2026-12-03: `love_notes` has no edited-time column; `supabase/tests/database/26_love_notes_and_users_policies.sql` asserts its two policies; the thread's saved copy is the `love-notes` kind; the note's caption line is "name · time" with the trash button beside it; no component handles press and hold today. The database types are regenerated with `npm run db:types`, never by hand. The `love_notes_visible` view lists its columns as they were when it was made, so a new column reaches the thread only once the view is recreated, as migration `20260924010000` did.
- Waits on stories 17.3, 17.5 and 17.6: they change test files this story is likely to change too (epic Notes).
- Waits on stories 17.7, 17.12 and 17.19 (2026-12-03): 17.7 changes the love-note send code, 17.12 adds a server test that nobody can edit a note, which this story rewrites for the sender, and 17.19 changes the Love Notes tests.
- Decision: 2026-12-03 (owner) the offline refusal comes at save, with the field left open; an offline edit is never kept to send later (epic Notes).
- Decision: 2026-12-03 (owner) a note can be edited more than once inside its 15 minutes; the 15 minutes never restart (epic Notes).
