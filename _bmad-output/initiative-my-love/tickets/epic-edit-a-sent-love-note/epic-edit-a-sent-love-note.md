---
type: epic
title: "Edit a Sent Love Note"
parent: initiative-my-love
covers: []
okrs: []
invariants: ["INV-1", "INV-2", "INV-3", "INV-4"]
sources: []
companions: []
after: []
refined: true
risk: high
status: done
---

# Edit a Sent Love Note

## Description

A love note cannot be changed once it is sent: the database refuses every change to a stored note, and the partner's device listens only for new notes. The owner wants to fix a note after sending it (owner, 2026-12-03). This epic lets the sender change the words of a note for 15 minutes after the server stored it: press and hold the note, choose Edit, change the words inside the bubble as Apple Messages does, and save. Both partners then see the new words with "Edited" beside the note's time. Nothing announces the edit, and a notification of the note already on the partner's iPhone keeps the words it arrived with. Story 6 is a Love Notes fix that rides along and adds nothing to editing (owner, 2026-12-04; ledger DW-618): Back from a reply's question returns to the tapped reply also when the screen's width changed in between.

## Outcome

Either partner corrects a note they sent within 15 minutes, both threads show the corrected words marked "Edited", and the partner gets no alert for the correction. Signal: the two-session browser test, the database tests and the simulator proof named in Done when pass.

## Invariants

- **INV-1 — Sender only:** The server shall refuse an edit of a love note from anyone but the note's sender.
- **INV-2 — Words only:** An edit shall change a love note's words and its edited time, and nothing else on the note.
- **INV-3 — Fifteen minutes:** The server shall refuse an edit that arrives more than 15 minutes after the server stored the note.
- **INV-4 — No alert for an edit:** An edit shall send no push and raise no banner, sound, badge change or bell line on either partner's device.

## Requirements

"Stored" means the server has the note; the 15 minutes run from that moment. The server decides every save by its own clock; the device's clock decides only whether Edit is offered.

- **E18-REQ-01 — Hold opens Edit:** WHEN a person presses and holds a note they sent, stored under 15 minutes ago, the app shall show a menu offering Edit.
- **E18-REQ-02 — No menu otherwise:** The app shall show no menu on a partner's note, a note stored over 15 minutes ago, or a note not yet stored.
- **E18-REQ-03 — Picture with no words:** WHEN a person presses and holds a picture they sent with no words, the app shall show no menu.
- **E18-REQ-04 — Menu dismissed:** WHEN the person taps outside the open menu, the app shall close the menu and change nothing.
- **E18-REQ-05 — Field in the bubble:** WHEN the person chooses Edit, the app shall replace the note's words with a text field holding them, between cancel and save buttons.
- **E18-REQ-06 — Save disabled:** WHILE the field's words are empty, unchanged or longer than 1,000 characters, the app shall keep the save button disabled.
- **E18-REQ-07 — Cancel:** WHEN the person taps cancel, the app shall close the field and show the note as it was.
- **E18-REQ-08 — Save stores:** WHEN the person taps save while online, the server shall store the new words and the time of the edit on the note.
- **E18-REQ-09 — Sender sees the edit:** WHEN the server accepts an edit, the sender's thread shall show the new words and "Edited" after the note's time.
- **E18-REQ-10 — Kept on the device:** WHEN the sender opens Love Notes after an accepted edit, online or offline, the thread's first frame shall show the edited words and "Edited".
- **E18-REQ-11 — Picture note's words:** WHERE a note has a picture and words, the app shall offer Edit for the words and leave the picture unchanged.
- **E18-REQ-12 — Offline refusal:** IF the device is offline when the person taps save, THEN the app shall show its needs-a-connection message, keep the field open and send nothing.
- **E18-REQ-13 — Late save refused:** IF the server refuses an edit as too late, THEN the app shall close the field, keep the old words and say why.
- **E18-REQ-14 — Failed save:** IF a save fails for any other reason, THEN the app shall keep the field open with the typed words and show an error.
- **E18-REQ-15 — Live on the partner's thread:** WHEN the server accepts an edit while the partner's thread is open, the partner's thread shall show the new words and "Edited" without a reload.
- **E18-REQ-16 — On the partner's next open:** WHEN the partner opens Love Notes after an edit their device missed, the thread shall show the new words and "Edited" once the server answers.
- **E18-REQ-17 — Partner's saved copy:** WHEN the partner's device has shown an edit, the partner's thread shall show the edited words and "Edited" on its first frame while offline.
- **E18-REQ-18 — Removed stays removed:** WHERE the partner removed the note from their history, the partner's thread shall not show the note after an edit.
- **E18-REQ-19 — Reader's place kept:** WHEN an edit changes a note's height on the partner's open thread, the thread shall keep the note the reader was on where it was.
- **E18-REQ-20 — Edit of a note not loaded:** IF a live edit names a note the partner's thread has not loaded, THEN the app shall ignore it and log no error.
- **E18-REQ-21 — Bubble widens:** WHEN the field opens, the app shall animate the bubble from its own width to the field's width, and back when the field closes.
- **E18-REQ-22 — Reduce Motion:** WHERE the device asks for reduced motion, the app shall open and close the field with a fade and no movement.
- **E18-REQ-23 — Field's size and place:** The open field and its two 44 px buttons shall fit inside the screen at 390x844, clear of the dock and the safe areas.
- **E18-REQ-24 — No zoom:** The field's text shall be at least 16 px, so iOS never zooms the page.
- **E18-REQ-25 — Cursor and keyboard:** WHEN the field opens, the app shall put the cursor at the end of the words and raise the keyboard.
- **E18-REQ-26 — Above the keyboard:** WHILE the on-screen keyboard is up, the app shall keep the whole open field above the keyboard.
- **E18-REQ-27 — Edited note stays on screen:** WHEN the field opens or closes, the thread shall keep the edited note on screen.
- **E18-REQ-28 — No system selection:** WHEN a person presses and holds a note in the iPhone app, the app shall show its own menu and no system text selection.
- **E18-REQ-34 — Menu's size and place:** The menu's Edit item shall be at least 44 px tall, inside the screen at 390x844, clear of the dock and safe areas.
- **E18-REQ-35 — Reply on screen:** WHEN the screen's width changed between a tap on a reply's question box and Back, the thread shall show that box wholly in view.
- **E18-REQ-37 — No move when older notes land:** WHEN older notes land after that Back and before the person scrolls, the thread shall keep the box where Back first showed it.

## Story Coverage Matrix

| Ticket | Slice | Requirements Covered | Binding Invariants |
| --- | --- | --- | --- |
| **1** (story) | The sender edits a note's words inside its bubble, and the server's rules | E18-REQ-01 to E18-REQ-14, E18-REQ-23, E18-REQ-24, E18-REQ-34 | INV-1, INV-2, INV-3, INV-4 |
| **2** (story) | The partner sees the edit: live, on next open, offline | E18-REQ-15 to E18-REQ-20 | INV-2, INV-4 |
| **3** (story) | The field moves like Apple Messages; press and hold in the iPhone app | E18-REQ-21, E18-REQ-22, E18-REQ-25 to E18-REQ-28 | INV-4 |
| **6** (story) | Back returns to the tapped reply after the screen's width changed | E18-REQ-35, E18-REQ-37 | none |

## Done when

- `npm run typecheck`, `npm run lint`, `npm run test:unit`, `supabase test db` and each story's named Playwright specs pass.
- A two-session Playwright test passes: the sender edits a note, and the partner's open thread shows the new words and "Edited" with no reload (E18-REQ-09, E18-REQ-15).
- Database tests show the server refusing the partner's edit, an edit of anything but the words, and an edit at an instant more than 15 minutes after the note was stored (INV-1, INV-2, INV-3).
- A test shows that an accepted edit adds no push request and no bell line (INV-4).
- The plans of stories 1 to 3 name Playwright screenshots at 390x844, light and dark, of the menu, the open field and the "Edited" caption, opened and compared with the layout in Notes; story 6's plan names screenshots of the thread before the tap and after Back at both Duo sizes; measuring tests cover the menu, the field and its buttons (E18-REQ-23, E18-REQ-34).
- On the simulator, press and hold on a sent note opens the app's menu with no system selection (E18-REQ-28).
- Playwright tests change the screen between the Duo's unfolded and folded sizes, each way, between a tap on a reply's question box and Back, and the box is wholly in view each time and stays where it is while an older page lands (E18-REQ-35, E18-REQ-37).
- After the deploy, a read-only read of the hosted database shows the note's edited time and the edit path as the migration made them.
- One review of the whole epic, aimed at the seams between its tickets, has run before it closes (initiative Notes, Decision 2026-11-29).

## Boundaries

- Non-goal: editing while offline; an edit is never queued (owner, 2026-12-03).
- Non-goal: editing after 15 minutes, by anyone.
- Non-goal: changing, removing or adding a note's picture, and adding words to a picture sent with none.
- Non-goal: a history of edits, or showing the words a note had before.
- Non-goal: any notification, banner, sound, badge change or bell line announcing an edit.
- Non-goal: changing a notification already delivered to the partner's iPhone; it keeps the words it arrived with until it is cleared (owner, 2026-12-03; Notes, Evidence).
- Non-goal: other menu items (copy, reply to a note, remove for both). The menu holds Edit alone.
- Non-goal: live delivery of an edit to a second device of the sender; it shows the edit on its next read of the thread.
- Must not change: the trash button and what it does, Retry on a failed note, tapping a picture, the question box on a reply, and a note's time and place in the thread.
- Must not change: the composer at the bottom, which stays as it is while a field is open.
- Must not change: where Back from a reply's question box puts the thread when the width did not change, and Love Notes opening at the newest note from the dock (epic 14, R5).
- Must not change: the message list keeps and restores its place only through Virtuoso's own settings and methods (epic 14, R4 and C2). It may read its own width and call Virtuoso's methods from an observer, but it writes no scroll position and keeps no row height.
- Must not change: date reminders' scheduled notifications (AGENTS.md, Maintained by hand, the date-reminder cancel rule).
- Must not change: `send-push` and the love-note push, which still sends once for each note.
- Touch point: the simulator driver (`scripts/sim-driver`) — story 3 adds a press-and-hold step; owner: epic-iphone-duo-native-tab-bar (done).

## References

- parent — _bmad-output/initiative-my-love/initiative-my-love.md, section Notes (Decision 2026-12-03, epic 18)
- rule — AGENTS.md, sections Known pitfalls (Supabase policy work, pgTAP `policies_are`, offline refusals, overlays and safe areas) and Maintained by hand (love notes' data model, first frame, screenshots, hand checks, date-reminder cancel rule)
- tool — scripts/sim-driver/README.md (the driver's commands)
- earlier — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso.md (the thread keeps the reader's place)
- earlier — _bmad-output/initiative-my-love/tickets/epic-push-notifications/epic-push-notifications.md (the love-note push, which this epic leaves as it is)
- ledger — _bmad-output/initiative-my-love/deferred-work.md, entry DW-618 (story 6)
- retrospective — _bmad-output/initiative-my-love/tickets/epic-love-notes-thread-on-virtuoso/epic-love-notes-thread-on-virtuoso-retrospective.md, finding R6 (story 6)
- apple — https://developer.apple.com/documentation/usernotifications/sending-notification-requests-to-apns (the `apns-collapse-id` header)
- apple — https://developer.apple.com/documentation/usernotifications/unnotificationrequest/identifier (a remote notification's identifier is its `apns-collapse-id`)
- apple — https://developer.apple.com/documentation/usernotifications/unnotificationinterruptionlevel/passive
- apple — https://developer.apple.com/documentation/usernotifications/pushing-background-updates-to-your-app (limits of background notifications)
- apple — https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.developer.usernotifications.filtering
- apple — https://developer.apple.com/videos/play/wwdc2016/707/ (Introduction to Notifications, notification management)

## Notes

- Decision: 2026-12-03 (owner) editing starts with press and hold on your own note; a small menu offers Edit. Declined: a pencil button beside the trash button.
- Decision: 2026-12-03 (owner) the words are edited inside the bubble, "exactly like Apple does it": on Edit the bubble widens into a text field, as wide as a message being written, with a round X button (cancel) on its left and a round check button (save) on its right; the check is grey while the words are unchanged; the composer stays below it. The owner's screenshot of Apple Messages is the reference and is not in the repo (it shows personal data). Declined: editing in the composer at the bottom.
- Decision: 2026-12-03 (owner) both partners see "Edited" beside the note's time, as in "Casey · 9:14 PM · Edited". Declined: no mark.
- Decision: 2026-12-03 (owner) a note can be edited for 15 minutes after sending; after that, press and hold does nothing. Declined: any time, 24 hours, and a menu that says why.
- Decision: 2026-12-03 (owner) with no connection the app says the edit needs a connection and changes nothing. Declined: saving the edit on the device to send later.
- Decision: 2026-12-03 (owner) the words of a note with a picture can be edited and the picture never changes; a picture sent with no words offers no Edit.
- Decision: 2026-12-03 (owner) an edit sends no notification that a note was edited, and the notification of the note already on the partner's phone changes to the new words. This replaces the same day's first answer, "no notification", which left the old words on the lock screen.
- Decision: 2026-12-03 (owner) the epic and its five tickets are approved. The build starts only on a separate yes.
- Decision: 2026-12-03 (PO) a new epic, not a story in an existing one: epics 9 and 14, the Love Notes epics, are done and closed.
- Decision: 2026-12-03 (PO) three stories for the edit itself, not one: story 12.1 passed the loop's token cap, and the initiative's 2026-11-29 decision splits a story likely to run oversized before it is built. Story 1 is the tracer and holds the server's rules; story 2 is the partner's side; story 3 is the motion, the keyboard and the iPhone app's press and hold.
- Decision: 2026-12-03 (PO) the notification work is a spike and a story after the edit: whether a delivered notification can be rewritten quietly, and kept from reappearing once gone, is unproven, and stories 1 to 3 ship without it. If the spike's answer is no, story 5 stops (E18-REQ-33) and the PO takes the answer to the owner.
- Decision: 2026-12-03 (PO) build order 1 to 5. Stories 2 and 3 wait on story 1 (the edit they extend); story 3 also waits on story 2 (both change the note's bubble); the spike waits on story 3 (both change the simulator driver); story 5 waits on story 1, the spike and story 17.5 (both change `supabase/functions/send-push/payload.test.ts`). Story 1 waits on stories 17.3, 17.5 and 17.6, which change test files this epic's stories are likely to change too (`tests/support/helpers/reads.ts`, `tests/api/push-love-note-trigger.spec.ts`, `src/components/love-notes/__tests__/NoteReply.test.tsx`), so epic 17 is built first.
- Decision: 2026-12-03 (PO) the epic sits after epic 17 and before epic 10. Epic 10's `after` names this epic: both add migrations and regenerate the database types, and both change `send-push`.
- Decision: 2026-12-03 (PO) risk high, from stories 1 and 5 and the spike: story 1 opens a write path the database closed on purpose, and a wrong notification answer ships an alert the owner ruled out.
- Decision: 2026-12-03 (PO) no epic PRD, UX or architecture run: personal stakes, and the owner settled each product and layout choice above.
- Decision: 2026-12-03 (PO) built in one unattended run; no ticket needs a person and none has a checkpoint. Press and hold in the iPhone app and the notification are proven on the simulator, which Playwright cannot do (AGENTS.md, hand checks order).
- Decision: 2026-12-03 (owner, shown in the draft and approved with it) the 15 minutes count from when the note reached the server: a note written offline at 9:00 and sent at 11:00 can be edited until 11:15. A save that arrives after the 15 minutes is refused with a message and the old words stay. The check is greyed out while the words are unchanged or empty, and the 1,000-character limit stays. No Edit on the partner's notes, or on a note still sending or failed. The trash button stays where it is and the menu holds only Edit.
- Decision: 2026-12-03 (owner) the offline refusal comes at save, with the field left open, so typed words are not lost (E18-REQ-12). The owner asked again about keeping an offline edit on the phone to send later, marked as not sent yet, and declined it a second time: an edit made inside the 15 minutes whose connection returns after them would need its own rule, and that is too much for this feature.
- Decision: 2026-12-03 (owner) a note can be edited more than once inside its 15 minutes; the 15 minutes never restart.
- Decision: 2026-12-03 (owner) while one field is open, press and hold on another note shows no menu.
- Decision: 2026-12-03 (owner) a reply's question box stays on an edited reply (INV-2).
- Code: read 2026-12-03 at `bbb2260d`. `love_notes` has no edited-time column and two policies, one SELECT and one INSERT; no UPDATE policy and no function changes `content`, and comments in `20260727000000` and `notesSlice.ts` say an UPDATE path was left out on purpose. `supabase/tests/database/26_love_notes_and_users_policies.sql` asserts that exact policy set. The partner's device handles one live event, `new_message`, and `addNote` ignores a note whose id is already shown. The words are at most 1,000 characters and may be empty only with a picture (`20261128120000`). The love-note push carries the note's id, `send-push` reads the words, and its requests set no `apns-collapse-id`, and it sends once for each note and device (`push_requests` is unique on the source row and device token), so a second call for the same note sends nothing today. No component handles press and hold today. The simulator driver has no press-and-hold step.
- Decision: 2026-12-03 (owner, after the evidence below) an edit leaves the old words on a notification already delivered, and sends nothing. The owner left the choice to the PO if the alternatives were not worth their work; the PO chose this. Declined: a quiet rewrite that puts a quiet entry back in Notification Center once the first was cleared; a rewrite through a background push that works only when iOS wakes the app. This replaces the same day's decision that the delivered notification changes to the new words.
- Evidence: Apple's documentation, read 2026-12-03 (References, the six `apple` lines). Possible: a push with the same `apns-collapse-id` as a delivered notification replaces it "right in the notification list" (WWDC 2016 session 707; the header "merges multiple notifications into a single notification"). `send-push` sets no such header, so only notes sent after a change could be rewritten. UNVERIFIED: a replacement with no banner; the `passive` level adds to the list "without lighting up the screen or playing a sound", but Apple does not say how a passive push behaves when it replaces one, and Apple's forum threads 851827 and 669860 asking this have no answer. Not possible: keeping the edit's push off the phone once the first notification is cleared; no document gives the server that knowledge, and the push then shows as a new notification. Showing nothing for a push needs the filtering entitlement, which Apple grants on application and the app does not hold (its entitlements are the App Group and `aps-environment`). A background push that lets the app check first is not guaranteed delivery, is limited to "two or three per hour", is discarded when the app was force quit, and needs a background mode the shell does not have.
- Dropped: 2026-12-03 (owner) ticket 4, the spike on rewriting a delivered notification, and ticket 5, the story that built it: the evidence above answers the spike's questions from Apple's documentation, and the owner chose to leave the delivered notification as it is. Their requirements E18-REQ-29, E18-REQ-30, E18-REQ-31, E18-REQ-32 and E18-REQ-33 are retired and their ids are not reused. Nothing was built.
- Decision: 2026-12-03 (PO) with tickets 4 and 5 dropped the build order is 1 to 3, and INV-4 now says an edit sends no push at all. Risk stays high, from story 1 alone. The only simulator proof left is story 3's press and hold. This replaces the same day's PO decisions above on the spike and story 5, build order 1 to 5, the risk's sources and the notification's simulator proof. This epic no longer changes `send-push`; epic 10's reasons to wait are those in its own Notes.
- Decision: 2026-12-03 (owner) this epic waits on four more stories of epic 17, each because both change the same files: story 1 on 17.7 (the love-note send code), 17.12 (the server test that nobody can edit a note, which story 1 rewrites for the sender) and 17.19 (the Love Notes tests); story 3 on 17.23 (the simulator driver and its manual).
- Decision: 2026-12-04 (owner, after the deferred-work round) ledger entry DW-618 is built in this epic as story 6: after the screen's width changes between a tap on a reply's question box and Back (the Duo folded, unfolded or turned), Love Notes restores a scroll distance measured at the old width and the reply can be off screen. It adds E18-REQ-35 and E18-REQ-37 and nothing to editing. The deferred-work round reproduced it in Chromium on 2026-12-04; the measurements are in story 6's Notes.
- Decision: 2026-12-04 (PO) story 6 is built last, after stories 2 and 3. The owner asked for it after story 2; it also waits on story 3 because all three may change the message list (story 2 keeps the reader's place under an edit, story 3 keeps the edited note on screen), and last means a stop in it never holds the edit back. Risk medium; the epic's risk stays high, from story 1.
- Decision: 2026-12-04 (owner) after a width change the reply's question box may sit anywhere on screen, as long as it is wholly in view (E18-REQ-35), and it does not move when older notes land (E18-REQ-37). Declined: the same height on screen as at the tap. That requirement, E18-REQ-36, was drafted the same day and is retired before any build; its id is not reused.
- Decision: 2026-12-04 (owner) story 6 is approved, built last after story 3.
- Decision: 2026-12-05 (owner) E18-REQ-19's remaining case is accepted as rare for this epic (retrospective action 7, finding S1, ledger DW-727): when an edited note half above the partner's view grows, their screen moves down by the growth. No place-keeping code of our own is added; the `test.fail` case in `tests/e2e/notes/love-notes-partner-edit-place.spec.ts` stays as the tripwire that turns red when a fix lands.
- Decision: 2026-12-05 (owner) epic closed as done. Retrospective actions 1 to 6 landed on PR #595's branch `feat/edit-a-sent-love-note`, not `loop/integration`: `b85f5ee5` (the server sets `created_at` on insert, S2, so INV-3 holds for direct inserts), `589df939` (an edit refuses a note with no stored words, S3), `a4a72db1` (edit a note just sent from the composer, R1), `e1f8485b` (a late save closes only its own field, R2), `b4196fb3` (a reply's question box is inert while its field is open, R4), `143a5ff5` (shared thread helpers and RPC path, A2). PO checked 2026-12-05: all 25 checks on `143a5ff5` passed and Claude review run 47500252610 found no blocking issues. Open after closure: the Done-when read of the hosted database waits on the merge and deploy (retrospective action 11).
