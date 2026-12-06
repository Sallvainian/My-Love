---
type: initiative
title: "My-Love"
sources: ["_bmad-output/initiative-my-love/brainstorm-mood-partner-reasons-to-open/brainstorm-mood-partner-reasons-to-open.md", "AGENTS.md"]
companions: ["_bmad-output/initiative-my-love/architecture-daily-question/architecture-daily-question.md"]
after: []
status: in-progress
risk: low
---

# My-Love

## Description

My-Love is a progressive web app for couples: daily messages, photos, love-notes chat and dates, deployed at https://my-love.sallvain.workers.dev/. This initiative holds every epic of the product. Its Requirements come from the 2026-11-05 brainstorm, which found the Mood and Partner pages are read-only mirrors that leave nothing waiting for either partner: it replaces mood tracking and Poke/Kiss/Fart with a daily this-or-that question both answer blind, a shared streak, and a Partner page built around both. The rest of the product predates the ticket tree; requirements are added feature by feature as each is taken up.

## Outcome

Each partner has a reason to open the app every day, an open loop from the other: today's question, the partner's hidden pick and the shared streak. Signal: the shared streak, which counts the days both partners picked.

## Requirements

- R1 (Decided: The daily question): each day the couple gets one this-or-that question with two options and each partner picks one option for themselves; met when both partners see the same question that day and each saved pick belongs to its picker alone.
- R2 (Decided: The daily question; Notes, Decision 2026-11-05): a partner's choice stays hidden from the other until the other has picked, then both choices show together (the reveal); that the partner has picked is shown; met when nothing the app shows or receives carries the partner's choice before your own pick exists.
- R3 (Decided: The daily question; Mock-up assumptions; Notes, Decision 2026-11-06): each day one partner is asked "Write tomorrow's question?", the partners taking turns by date; the prompt shows right after that partner's own pick; yes lets them type its two options (This / That) and it becomes the couple's next question, "No thanks, pick one for us" gives a random pool question; a turn not used, because its partner did not pick or declined, is not carried over: the next day gets a pool question and the next date's turn goes to the other partner as usual; met when a written question is asked of both the next day, a declined or unused turn yields a pool question, and consecutive dates prompt alternate partners.
- R4 (Decided: The daily question; Mock-up assumptions): the pool, written by the coach, holds about 500 this-or-that questions; no question repeats for the couple until every pool question has been used; questions partners write join the pool; met by the pool count and by consecutive days drawing distinct questions until the pool is used up.
- R5 (Decided: Streak; Mock-up assumptions): the couple shares one streak that goes up by one for each day both partners picked; a day without both picks is missed and holds the count, never resetting or raising it; met by the count over a sequence of done and missed days.
- R6 (Decided: Streak): a second counter shows the current run, days in a row with no miss; it resets to zero on a miss and shows beside the held total.
- R7 (Decided: Streak; design, After a missed day): the streak shows grey until today's question is done, fire orange once done, and blue after a missed day, staying blue through missed days in a row until both partners pick again.
- R8 (Decided: Streak; Mock-up assumptions): after each finished day a short Duolingo-style animation shows the streak going up by one, at once for whoever picks second and on the next open for whoever picked first.
- R9 (Decided: Streak; Notes, Decision 2026-11-05): milestones every 25 days of the held total (R5), not the current run; each has a flaming-heart badge, greyed while locked and full colour once reached; reaching one shows the approved milestone screen with an emoji-style heart wrapped in flames whose flames flicker and heart beats; the flaming heart appears only on milestones, while the streak counter, the +1 animation and the dock keep the plain flame.
- R10 (Decided: Reveal and reply; design, Love Notes reply sent): the reveal's one action is Reply in Love Notes, spanning its card's full width; it opens Love Notes with the reply visibly attached to that day's question, as replying to a message in iPhone Messages, and both partners see the sent note with the question attached.
- R11 (Decided: Partner page): the Partner page holds the streak and the past questions in place of the partner's mood card and recent-moods list; each past day is marked Same or Different with a running count ("Same pick on 9 of your 13 days").
- R12 (Mock-up assumptions; Consequences): the Mood dock tab becomes Daily and the dock keeps five destinations.
- R13 (Mock-up assumptions; Notes, Decisions 2026-11-05 and 2026-11-26): while a partner has picked and the other has not, the app asks "Do you want to nudge your partner?" right after the pick is confirmed, after the write sheet on the writer's day, or when an offline pick sends while Daily is open, and the waiting screen's Nudge button also nudges; a nudge sends the partner a push, held until 8 AM on the partner's clock when sent earlier; each partner has one nudge per daily question from the prompt and one from the button, and Not now or closing the prompt ends only the prompt's; met when a second nudge from the same place for the same question is refused and using one leaves the other open.
- R14 (Mock-up assumptions; Notes, Decisions 2026-11-05 and 2026-11-26): pushes arrive for the partner nudged you, an 8 PM reminder, and both answered, each timed on the recipient's own clock; the 8 PM reminder goes only to a recipient who has not picked; there is no 8 AM new-question push and no push when the partner picks first; met when each of the three arrives as worded and none of the removed pushes is sent.
- R15 (Decided: The daily question; Consequences): the whole mood system is gone (the check-in with its 12 moods, note, Timeline and Calendar; the partner mood card and recent-moods list; mood realtime and mood notifications) and every stored mood is deleted, on the server and in each device's offline copies; met when no mood UI, mood row or device mood copy remains.
- R16 (Decided: Partner page; Consequences): Poke, Kiss and Fart are gone with their interaction history, on the server and on devices.
- R17 (Notes, Decision 2026-11-05): a pick made offline is kept on the device with the time it was made and sent the moment a connection returns; it counts for the date it was made even when it reaches the server after that day's midnight, and the streak is corrected when it lands; the reveal shows only once the server has it; met when a pick made offline at 11:50 PM and sent at 12:10 AM counts for the earlier date.
- R18 (Notes, Decision 2026-11-05): an account with no linked partner sees an invitation to link on the Daily page and no question.
- R19 (Notes, Decisions 2026-11-05 and 2026-11-26): each daily push kind has its own Settings switch (Nudges, Evening reminder, Both answered), and the mood, poke and kiss switches are gone; met when turning a switch off stops that kind for that person and no other.
- R20 (Notes, Decision 2026-11-05): each partner's day runs on their own phone's local clock; the couple's day for a date counts when each partner picked during that date on their own clock, so it closes only when the later partner's midnight passes; met when partners an hour apart each pick at 11:30 PM local and the day counts.

## Constraints

- C1 (Consequences): the server enforces the hidden choice, releasing the partner's choice only once the reader's own pick exists; hiding it in the UI alone does not meet R2.
- C2 (Consequences; Notes, Decision 2026-11-26): the nudge, the 8 PM reminder and both-answered build on the existing `send-push` Edge Function and Broadcast realtime, not on a new push service or channel.
- C3 (project-context, Known pitfalls; `src/api/moodSyncService.ts`): `moodSyncService` hosts the refcounted Realtime registry that AGENTS.md routes new Realtime work through, and the `partner_linked` event that `partnerSlice` and `usePartnerLinkListener` use; removing moods keeps both working.
- C4 (project-context, Maintained by hand; `src/services/dateReminders.ts` `reminderIdsToCancel`): every date-reminder re-plan cancels every pending local notification on the phone; if the 8 AM and 8 PM pushes are scheduled on the phone, the same change reserves their own ids and narrows that cancel, or each re-plan deletes them.

## Done when

- In production both partners pick today's question, and a request made as the partner before their own pick gets no trace of the first pick's choice.
- An automated test over faked days shows the streak, current run, colours, +1 animation and 25-day badges behaving as R5 to R9 say across done and missed days.
- A reply sent from the reveal shows in both partners' Love Notes attached to its question.
- Production has no mood or Poke/Kiss/Fart screen, server row or device copy left, and the dock reads Home, Daily, Love Notes, Photos, Partner.
- Each push kind in R13 and R14 arrives on the owner's iPhone in the iOS shell.

## Boundaries

- Out: guessing the partner's pick; any mood step; a send-a-heart button on the reveal; the streak freeze (one free missed day a month), not taken up; the flaming heart outside milestones; a sixth dock destination.
- Must not change: Home's bundled daily message, which the Daily tab does not replace.
- Tracer path: a question shown on Daily, picked by both partners, revealed, and counted on the Partner page's streak.

## References

- project-context — AGENTS.md, section My Love
- brainstorm — _bmad-output/initiative-my-love/brainstorm-mood-partner-reasons-to-open/brainstorm-mood-partner-reasons-to-open.md, sections Decided, Mock-up assumptions, Consequences for existing code
- design — https://claude.ai/artifact/8wnGn8SjpqJwSckSUVBaEh, the owner-approved mock-up canvas (12 screens)
- architecture — _bmad-output/initiative-my-love/architecture-daily-question/architecture-daily-question.md, sections Invariants & Rules, Capability → Architecture Map

## Notes

- Assumption: the calls under the source's Mock-up assumptions that the owner has not confirmed are the coach's: R3's two-option form, R4's pool size, no-repeat rule and partner questions joining it, R8's timing and R12.
- Assumption: the pushes in R13 and R14 reach the iOS shell only, as every existing push does (epic-push-notifications); the web app gets none.
- Assumption: a question a partner writes joins only that couple's pool, never another couple's.
- Assumption: the phone's clock is trusted for a pick's time (R17); changing the phone's clock to rescue a streak is not guarded against.
- Decision: 2026-10-28 epic-test-review-remediation reopened with stories 10–12. Its 2026-10-03 re-reviews still report findings, and its Done when now requires the 2026-10-03 rows fixed and no Critical or High on fresh folder re-reviews, instead of zero findings, because the reviewer varies between runs.
- Decision: 2026-10-30 epic 2 retitled "iPhone Duo Side-Column Dock" and its description rewritten: the owner's Duo shows the shell drawing web content into the side column, so the native tab bar was dropped for the app's own HTML dock in the column (see the epic's Notes). Its folder slug stays `epic-iphone-duo-native-tab-bar`.
- Decision: 2026-10-30 after the Duo replan dropped stories 2.1 and 2.3, epic 3 waits on epic 2 only through story 3.1 on story 2.7 (its live-update simulator setup and its answer on whether the side column needs native code), and epic 4 no longer waits on epic 2: the Duo sweep and ship (2.4, 2.5) no longer share the Xcode project or a shell install. If story 2.7 finds native code is needed, 3.1 also waits on 2.2 and epic 4 gets epic 2 back (4.1 on 2.4, 4.5 on 2.5).
- Decision: 2026-10-30 story 2.7 found the side column needs no native code, so neither conditional wait above applies. Epics 3 and 4 now wait on epic 2 for story 2.9's simulator driver, which stories 3.12 and 4.7 extend, so a bmad-loop run can check the shell on the simulator with no person; simulator checks are trusted for the shell only, and each epic's ship story stays with a person (see each epic's Notes).
- Decision: 2026-11-02 no platform-baseline epic opens the breakdown: the product predates the ticket tree, which was migrated from v6 on 2026-10-28, so its scaffold, CI and deployment already exist.
- Decision: 2026-11-02 epic 5, epic-settings-rework, added from the Settings UX run (`ux-settings-page/`), DW-399 and DW-416, as one epic (see its Notes).
- Decision: 2026-11-05 the owner chose to put the daily question work from the brainstorm into this initiative as new epics, not a separate initiative, because it is part of My-Love; bmad-loop also reads one active initiative, and the work rewrites pages existing epics built.
- Decision: 2026-11-05 the owner confirmed a day counts only when both partners pick (R5), kept the Nudge button (R13), set milestones on the held total (R9), wants an offline pick sent on reconnect (R17), and took the PO's picks for two written questions (R3), no linked partner (R18) and push switches (R19).
- Decision: 2026-11-05 the owner ruled out one couple time zone, since the partners are sometimes an hour apart and a streak must not end at 11 PM for one of them: each partner's day runs on their own clock (R20). The owner kept all five pushes (R14) and wants an offline pick to carry the time it was made, so it counts for that date (R17).
- Decision: 2026-11-05 no app-wide PRD: the product exists and its code records what it does, so requirements are added feature by feature from each input (a brainstorm, a brief) when it is taken up.
- Decision: 2026-11-05 the daily question work is sliced into epics 6 to 10 by outcome, not by module, because the site, migrations and Edge Functions deploy together through `deploy.yml`: 6 Daily Question, 7 Streak and Partner Page, 8 Daily Pushes and Nudge, 9 Reply in Love Notes, 10 Remove Moods and Poke/Kiss/Fart. The tracer path runs through 6 and ends in 7.
- Decision: 2026-11-05 an architecture pass (`bmad-architecture`) settles the decisions epics 6, 7 and 8 share (how a day is settled across the partners' clocks, how the 8 AM and 8 PM pushes are scheduled, how questions and picks are stored) before epic 6 is refined; its spine lands beside this file and the adopting epics cite it. Declined: a decision story opening epic 6.
- Decision: 2026-11-05 Reply in Love Notes is its own epic, not part of epic 6, which already holds about ten stories; removal goes last, so the dock never loses its second destination.
- Decision: 2026-11-05 during the architecture pass the owner made the 8 PM push depend on who has picked (R14) and capped nudges at two per partner per day, one offered right after their own pick and one from 8 PM, the waiting screen's button spending the same two (R13). "No trace" means the partner's choice: that the partner picked is shown, as the mock-up's "made their pick" push does (R2, C1).
- Decision: 2026-11-05 the architecture spine, `architecture-daily-question/`, is a companion of this initiative and of epics 6 to 10, which build on its decisions.
- Decision: 2026-11-06 the owner made writing tomorrow's question one partner's turn a day, alternating by date, offered right after that partner's own pick rather than at the reveal, so a partner who never picks does not stop it; an unused turn is not carried over (R3). This replaces each partner being asked every day and the 2026-11-05 pick for two written questions, and settles the open question on R3 (spine AD-4).
- Decision: 2026-11-26 the owner simplified the daily pushes and nudges in backlog story 6 ("A daily question has one nudge, one 8 PM reminder and the both-answered push"): R13, R14 and R19 are reworded to it, replacing the 2026-11-05 choices to keep all five pushes and the two daily nudge slots.
- Decision: 2026-11-26 (owner) R14 says "no 8 AM new-question push": every nudge sent before 8 AM on the partner's clock is held and pushed at 8 AM there (epic-simpler-daily-pushes-and-nudge, story 1). Backlog story 6 is now that epic, between epics 8 and 9 in build order.
- Decision: 2026-11-26 (owner, change of decision) the waiting screen's Nudge button stays beside the after-pick prompt, each with its own nudge per daily question (R13). This replaces the same day's removal of the button.
- Decision: 2026-11-26 (owner) the Done when line that each R13 and R14 push arrives on the owner's iPhone stays unchanged: the owner checks the new pushes on the iPhone informally after epic 11's deploy, and it gates neither epic 11 nor its stories; a failure comes back as a new ledger entry.
- Decision: 2026-11-26 (owner) C2 names the nudge, the 8 PM reminder and both answered, since the partner-picked push is removed (R14).
- Source conflict: R9 ("the streak counter, the +1 animation and the dock keep the plain flame") — owner 2026-11-29, backlog story 8: the dock's Daily flame takes the streak's state, filled orange or blue.
- Decision: 2026-11-29 (owner) settles the conflict above; R9 still keeps the flaming heart on milestones alone.
- Decision: 2026-11-29 (owner) epic 12, Every Notification in the Bell, is added: every notification in the header's bell on the website and in the iPhone app, from the rewrite of backlog story 4 (the dock's unread counts). It covers no R line above.
- Decision: 2026-11-29 (owner) epic 13, Backlog Fixes, is added from the open backlog tickets (bug 2, stories 5, 6 and 8) so nothing sits loose in the backlog and the loop builds them; it sits after epic 12, whose story 3 its story 3 waits on, and before epic 10, which waits on its story 2 (owner, 2026-11-29; see its Notes).
- Decision: 2026-11-29 (PO, from epic 12's retrospective, action 7) an epic sliced with no refactor-sweep story gets one review of the whole epic, aimed at the seams between its stories, before it closes. Epics 9 and 12 both found their defects at those seams and had neither.
- Decision: 2026-11-29 (PO, from epic 12's retrospective, action 8) a story likely to run oversized is split before it is built, for example one story per group of kinds when it adds triggers in several insert paths. Four of epic 12's five plans were flagged oversized, and story 12.1 passed the loop's token cap.
- Decision: 2026-11-30 (owner) epic 14, Love Notes Thread on Virtuoso, is added: one story moves the Love Notes thread from react-window to react-virtuoso's free Virtuoso and removes the message list's hand-written height and scroll code. It covers no R line above. It sits before epic 13 in build order, because story 13.4 waits on story 14.1 so Back to the tapped reply is built once on Virtuoso; epic 10 waits on it to uninstall react-window with the mood Timeline.
- Decision: 2026-11-30 (owner) story 13.4 is split so a stop in the Virtuoso switch never holds epic 13 back: 13.4 keeps only the half-written note; Back returning the thread to the tapped reply becomes story 14.2. Epic 14 now sits after epic 13 and before epic 10, replacing the same day's order with epic 14 before epic 13.
- Decision: 2026-11-30 (owner) epic 15, Saved Data on the First Frame, is added from approved backlog bugs 10 to 17 so the loop builds them in one run; it sits last, after epic 10, and waits on backlog bug 9 (see its Notes). It covers no R line above.
- Decision: 2026-12-03 (owner) epic 17, Test Review Fixes, December 2026, is added from the checked findings of the 2026-12-02 test review (`_bmad-output/test-artifacts/test-review/verified-findings-2026-12-02.md`, sections A to G): the tests its 43 findings name are fixed, in test files only. It covers no R line above and sits after epic 16 and before epic 10, whose `after` names its story 5.
- Decision: 2026-12-03 (owner) epic 18, Edit a Sent Love Note, is added: the sender changes a note's words inside its bubble for 15 minutes after sending, both partners see it marked "Edited", and the note's notification on the partner's iPhone takes the new words with nothing announcing the edit. It covers no R line above and sits after epic 17 and before epic 10, whose `after` names it (see its Notes).
- Decision: 2026-12-03 (owner) epic 18 no longer changes the note's notification on the partner's iPhone: it keeps the words it arrived with, and an edit sends nothing. Apple's documentation gives no way to keep an edit's push off the phone once the first notification is cleared (epic 18's Notes, Evidence). Its spike and story 5 are dropped.
- Decision: 2026-12-04 (owner, after the deferred-work round) epic 18 takes ledger entry DW-618 as story 6, built last: Back from a reply's question lands on the tapped reply also when the screen's width changed between the tap and Back (epic 18's Notes).
- Decision: 2026-12-05 (owner, after the deferred-work round after epic 15) epic 19 takes ledger entry DW-702 as story 3 (each repeated piece of shared test code gets one home), built after its stories 1 and 2, and epic 10 now also waits on story 19.3. The standing WebKit speed check for Photos and Love Notes is backlog story 14, kept out of epic 19 so that epic's run never stops on it, and not ready until its proof's numbers are in the ticket.
- Decision: 2026-12-05 (owner) backlog story 14, the standing WebKit speed check for Photos and Love Notes, is dropped after its proof ran (its Notes hold the result). The agent-judged picture and start-up rules removed in PRs #613 and #614 have no replacement check.
- Decision: 2026-12-06 (owner) the 2026-11-29 decision above, that an epic sliced with no refactor-sweep story gets one review of the whole epic before it closes, is withdrawn: no epic's closing waits on a review of the whole epic. Epic 19 closed the same day without one and without a retrospective (its Notes).
