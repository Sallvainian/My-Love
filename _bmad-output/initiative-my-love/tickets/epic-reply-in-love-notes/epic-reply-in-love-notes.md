---
type: epic
title: "Reply in Love Notes"
parent: initiative-my-love
covers: ["R10"]
sources: ["_bmad-output/initiative-my-love/initiative-my-love.md"]
companions: ["_bmad-output/initiative-my-love/architecture-daily-question/architecture-daily-question.md"]
after: []
refined: true
risk: medium
status: done
---

# Reply in Love Notes

## Description

The reveal's one action is Reply in Love Notes, spanning its card's full width. It opens Love Notes with the reply attached to that day's question, as replying to a message in iPhone Messages, and both partners see the sent note with the question and both picks attached; tapping the attachment opens that day's reveal, on Daily for today's question and on the Past questions page, scrolled to that day, for an earlier one. A reply can carry a picture, and its push is the ordinary love-note push. It adds the button to the reveal card epic 6 builds, after epic 7 adds its +1 animation there and after epic 8's and epic 11's migrations; epic 10 follows its migrations in turn.

## Outcome

Partners talk about the day's answers where they already talk. Signal: the two-partner E2E spec shows a reply with its question in both partners' Love Notes.

## Requirements

R1 (parent R10; design screens 4 and 11): The reveal's one action, Reply in Love Notes, spans its card's full width and opens Love Notes with a reply bar above the message box that shows that day's question and both picks, with an X that stops replying. Met when Reply shows the bar and X leaves an ordinary note.

R2 (parent R10; design screen 12; Decision 2026-11-28): A sent reply shows in both partners' threads with a question box on top giving the day's date, the question and both picks, named from the reader's side ("You: Tea · Casey: Coffee" for the partner); every reply to the same day shows the same box. Met when the sender and the partner each see it, live and after a reload, and in the saved thread offline.

R3 (Done when): A reply written offline keeps its question when the queued note sends. Met when a reply sent with no connection arrives with its box after reconnect, and a refused one is marked failed like any queued note.

R4 (Decision 2026-11-28): A reply can carry a picture and, like any picture note, sends only online. Met when a picture reply shows its box in both threads.

R5 (design screen 12; Decision 2026-11-28): Tapping a reply's question box opens Daily when its day is the one Daily shows for today, and otherwise the Past questions page scrolled to that day's row, loading older days until it is reached. Met by one tap of each kind, one of them on a day older than the first 30 the page loads.

## Constraints

- Spine AD-14: the note stores only the day, `love_notes.couple_day_id` (null, `on delete set null`), never the question's text. The pair check is added with `alter policy "love_notes_sender_to_partner_insert"` calling the definer helper `couple_day_in_pair`, listed in FN-GRANT-008; the same migration recreates `love_notes_visible`. The box is read through `get_daily_day_by_id`, the `love-notes` copy keeps the joined text for offline use, and a queued note carries the day id.
- The live love-note message check (`src/api/validation/broadcastSchemas.ts`) drops every field it does not list, so the day id is added there, or the partner's live copy of a reply loses its box.
- Spine AD-15 and AD-16: no client reads `couple_days`; the box's question and picks come only from the day snapshot, through the pick gate.
- `src/types/database.types.ts` is regenerated with `npm run db:types`, never edited by hand, and `26_love_notes_and_users_policies.sql`, `17_love_note_removals.sql` and `18_function_execute_grants.sql` stay green in the same commit as the migration, each edited only where the migration changes what it asserts (AGENTS.md, Policy and Known pitfalls).

## Done when

- A reply sent from the reveal shows in both partners' Love Notes attached to its question, with both picks.
- A reply written offline keeps its attached question when the queued note sends.
- A picture reply shows its attached question in both threads.
- Tapping a reply's question opens Daily for today's question and the Past questions page, scrolled to that day, for an earlier one.

## Boundaries

- Out: any other reveal action, a send-a-heart button among them; replying from the Past questions page or any screen but the reveal; a page showing one past day's reveal; a push that mentions the question.
- Must not change: the love-note push and `send-push`; a note with no reply, which shows no box; the queue's oldest-first, exactly-once sending.

## References

- parent — _bmad-output/initiative-my-love/initiative-my-love.md, section Requirements (R10)
- architecture — _bmad-output/initiative-my-love/architecture-daily-question/architecture-daily-question.md, sections AD-14, AD-15, AD-16
- design — https://claude.ai/artifact/8wnGn8SjpqJwSckSUVBaEh, the owner-approved mock-up canvas, screens 4 · Both answered: reveal, 11 · Love Notes: replying to the question, 12 · Love Notes: reply sent

## Notes

- Waits on epic 6 because: the reply points at its stored question and sits on its reveal card.
- Waits on epic 7 because: both change the reveal card.
- Waits on epic 8 because: both add migrations, regenerate the database types and change epic 6's screens.
- Waits on epic 11 because: both add migrations, regenerate the database types and change Daily's screens.
- Decision: 2026-11-26 (owner) backlog story 6 ("A daily question has one nudge, one 8 PM reminder and the both-answered push") is built before this epic starts: it changes epic 8's migrations, the database types and Daily's screens. On 2026-11-26 it became epic 11 (`epic-simpler-daily-pushes-and-nudge`), in this epic's `after`.
- Decision: 2026-11-28 (owner) tapping a reply's question box opens Daily for today's day and the Past questions page for an earlier one, scrolled to that day's row rather than its top. Declined: a page showing one past day's reveal; Daily for every box; the Past questions page at its top.
- Decision: 2026-11-28 (owner) every question box shows the question and both picks, every reply to the same day alike. Declined: the mock-up's box with the question only on the second reply to a day (screen 12); boxes with the question only.
- Decision: 2026-11-28 (owner) a reply's push is the ordinary love-note push, so `send-push` does not change in this epic and spine AD-14's `send-push` join has nothing to build.
- Decision: 2026-11-28 (owner) a reply can carry a picture, as the photo button beside the reply bar in screen 11 shows.
- Decision: 2026-11-28 (PO) no epic PRD: R10, spine AD-14 to AD-16 and mock-up screens 4, 11 and 12 settle the epic, and the owner settled its four open points on 2026-11-28. No UX or architecture pass is offered: the spine and the approved screens exist.
- Decision: 2026-11-28 (PO, the owner's standing rule that Done when holds implementation only, as epic 11's fa747748 and e8456ede did) the Done when line "Shipped to production through `deploy.yml`" is removed, and the Outcome signal names the E2E spec instead of a reply on the live site.
- Decision: 2026-11-28 (owner) three stories in one lane: 1 text replies, offline included, 2 picture replies, 3 the box's tap. Photos are split out because a picture note is sent by separate code and its test fakes the upload. Story 2 waits on story 1, whose box it reuses; story 3 waits on story 2 because both change the note bubble, and on 7.8, whose Past questions page it opens; story 1 pins the epic's four waits to 6.12, 7.5, 8.11 and 11.3.
- Decision: 2026-11-28 (owner) backlog bug 3 (`_bmad-output/backlog/bug-a-picture-only-love-note-never-sends.md`) is fixed in its own session before story 2 starts, so a picture reply with no text sends. Declined: folding the fix into story 2; requiring text on a picture reply. `tickets.py` cannot pin an `after` on a backlog ticket, so story 2's entry carries the wait in its notes.
- Decision: 2026-11-28 (owner) offline, when the replied day is not in the saved history, the Past questions page opens at its top.
- Decision: 2026-11-28 (owner) Back from the Daily or Past questions page a reply's question box opened returns to Love Notes, where the person was. Declined: Back from Daily landing on Home, as it does from the dock.
- Decision: 2026-11-28 (owner) the reply bar stays while the person moves around the app until the reply is sent, X is tapped or they sign out; a reload drops it.
- Decision: 2026-11-28 (owner) a reply whose day the server no longer gives the reader (deleted, or from an earlier pairing) shows as an ordinary note.
- Decision: 2026-11-28 (owner) an installed build from before this epic shows a reply as an ordinary note until it takes the live update.
- Decision: 2026-11-28 (owner) the pair check alters `love_notes_sender_to_partner_insert`, which `20261128130000_love_notes_partner_only_insert.sql` created that day in place of "Users can insert their own messages"; Constraints and spine AD-14 now name it.
- Decision: 2026-11-28 the epic is closed and its Done when accepted as met (owner). Every Done when line and R1 to R5 have evidence at `loop/integration` `86847789`; R3's refused-reply case is proved by unit tests only, which its Met when allows. Two deviations: of the three pgTAP files the Constraints name, only `18_function_execute_grants.sql` changed, as altering the policy keeps its name and the recreated view passes `17_love_note_removals.sql`, so `26` and `17` stayed green unedited; and spine AD-14's `send-push` join was not built, per the push decision above, though the spine still states it (retrospective action 5). Nothing was dropped. The retrospective's verdict is accepted-with-open-items; its findings R1 to R4 and R7 are not yet in the deferred-work ledger (action 2), and R5 became backlog story 6 (`_bmad-output/backlog/story-back-from-a-reply-s-question-keeps-the-half-written-love-note.md`). Record: `epic-reply-in-love-notes-retrospective.md`, on PR #540's branch.
- Decision: 2026-11-28 (owner) after the retrospective: the Constraints line on the three pgTAP files now asks that they stay green, each edited only where the migration changes what it asserts, which is what the build did (only `18` needed an edit); it had said all three change. Spine AD-14's `send-push` join is removed, per the push decision above. The retrospective's findings R1 to R4 and R7 (a)-(c) are DW-574 to DW-578 in the deferred-work ledger, and R7 (d) is a `progress:` line on DW-572.
