---
id: 7
type: story
title: "A red dot on Daily shows a question to answer or a partner's answer to see"
parent:
covers: []
after: []
refined: false
hitl: false
risk: medium
---

# A red dot on Daily shows a question to answer or a partner's answer to see

## Description

The dock's Daily button carries a red dot for two reasons: the person has not answered today's question yet, or the partner answered after them and the person has not opened Daily since. Both reasons are shared across the person's devices, so answering or opening Daily on the phone clears the dot on the website too. The dot is the one story 4 draws. This story also makes the dock learn of a partner's answer and of a new day while another view is on screen, which story 8's flame then uses.

## Requirements

1. **Not answered yet** (owner 2026-11-29, decision 2; decisions listed in story 4's Notes)
   **Given** the person has not answered today's question
   **When** any view is on screen, Daily included, in either dock form
   **Then** the dock's Daily button carries the red dot, and no number
   **And** opening Daily without answering keeps it

2. **Answering clears it, offline too** (owner 2026-11-29, decision 2)
   **Given** the dot shows because the person has not answered
   **When** they answer, online or offline with the answer waiting to send
   **Then** the dot goes at once on that device

3. **The partner answers after them** (owner 2026-11-29, decision 2)
   **Given** the person answered today's question and the partner had not
   **When** the partner answers while the person is on another view
   **Then** the Daily button carries the red dot without a reload, and it is there when the app starts or comes back to the front
   **And** it stays until the person opens Daily, which clears it

4. **No dot for an answer already seen** (owner 2026-11-29, decision 2)
   **Given** Daily is on screen, or the partner answered first
   **When** the partner's answer arrives, or the person then answers and sees both picks
   **Then** the Daily button carries no dot

5. **Shared across the person's devices** (owner 2026-11-29, decision 2)
   **Given** the dot shows on the phone and on the website
   **When** the person answers, or opens Daily after the partner's answer, on the phone
   **Then** the website shows no dot once its page is reloaded, and it need not clear before that
   **And** a device signed in for the first time shows the dot only for a reason that still holds

6. **The new question brings it back at midnight** (owner 2026-11-29, decision 6)
   **Given** the person has answered and the dot is gone
   **When** the person's midnight passes and the new question begins
   **Then** the dot returns without a reload, on whatever view is on screen

7. **Offline and failed reads** (AGENTS.md, Known pitfalls: only a successful read overwrites)
   **Given** the device is offline, or a read of today's question or of the seen state fails
   **When** the app starts or comes back to the front
   **Then** the dot follows the saved copy of today's question and any answer waiting to send, and a failure never clears or adds it

8. **No partner, no dot** (owner 2026-11-29, decision 6)
   **Given** the account has no partner linked
   **When** any view is on screen
   **Then** Daily carries no dot

9. **The seen state is the person's own** (AGENTS.md, Known pitfalls: Supabase policy work)
   **Given** the server keeps, per account, that the person has seen the partner's answer
   **When** any other account, the partner included, reads or writes it
   **Then** it is refused

10. **Signing out drops the dot** (AGENTS.md, Known pitfalls: sign-out resets every piece of account state)
    **Given** the dot shows
    **When** the person signs out and another account signs in on that device
    **Then** the dot shows only for that account's own reasons

11. **A tap on the dot is a tap on its button** (ux-settings-page/EXPERIENCE.md, Touch Floor: every target is at least 44pt)
    **Given** the dot shows on Daily
    **When** the person taps the dot
    **Then** Daily opens, and the button's tap area is still at least 44pt

## Boundaries

- Must not change: the +1 and the milestone screen still play once per device, from the device's own celebration record (epic-streak-and-partner-page R4, R5).
- Must not change: a pick is still made only through the existing answer flow, and an offline pick still waits in its queue and never shows a reveal before the server answers (architecture AD-12).
- Must not change: the daily pushes and the nudge.
- Out: Love Notes' dot (story 4) and the Daily flame's colours (story 8).

## References

- architecture — _bmad-output/initiative-my-love/architecture-daily-question/architecture-daily-question.md, AD-11 (live signals), AD-12 (offline pick queue), AD-13 (saved copies), AD-16 (day snapshot)
- epic — _bmad-output/initiative-my-love/tickets/epic-daily-question/epic-daily-question.md, R6 (Daily's place in the dock)
- epic — _bmad-output/initiative-my-love/tickets/epic-streak-and-partner-page/epic-streak-and-partner-page.md, R4 and R5 (the +1 and the milestone screen)
- design — _bmad-output/initiative-my-love/ux-settings-page/EXPERIENCE.md, Touch Floor
- story — _bmad-output/backlog/story-a-red-dot-on-love-notes-shows-a-partner-s-unread-note-and-th.md, requirement 1 (the dot's colour) and Notes (the six owner decisions of 2026-11-29)

## Notes

- Dropped: 2026-11-29 (owner) the dock carries no dots. Every notification is a line in the header's bell with its own read state (story 9), and the Daily flame shows whether the person has answered (story 8); the server record of a seen partner answer is no longer needed.
- Code: the partner-pick listener (`useDailyPickListener`) and the re-reads on return to the front and at midnight (`useDailyDayRereads`) mount only in `DailyQuestion`; the Partner page has its own streak listener (`usePartnerStreakListener`). So today, on other views, the dock learns of neither a partner's pick nor a new day.
- Code: nothing stores that the person has seen the partner's answer; it needs new per-account server state, readable and writable only by its owner.
- Decision: 2026-11-29 (owner) decisions 2 and 6, as written in story 4's Notes.
- Waited on backlog story 4 (the dock's red dot) until 2026-11-29, when this story was dropped and story 4 moved to epic 12 as story 5 (epic-notification-bell, "The update bell's dot turns red"); the prerequisite was removed then, since a dropped story waits on nothing.
- Decision: 2026-11-29 (owner) the partner-answer reason covers only the question of the person's current date. A partner's answer to an earlier date's question (a clock behind the person's, or an answer that waited offline past midnight) lights no Daily dot; it shows as an entry in the header's bell instead (story 9).
- Decision: 2026-11-29 (owner) a device left open on another screen keeps its Daily dot until its page is reloaded; it need not clear live.
- Risk: medium because it adds server state and its access rules; a wrong rule could let another account read or clear it.
