---
id: 1
type: story
title: "A text reply sent from the reveal shows with its question in both partners' Love Notes"
parent: epic-reply-in-love-notes
covers: [R1, R2, R3]
after: ['6.12', '7.5', '8.11', '11.3']
refined: true
hitl: false
risk: medium
---

# A text reply sent from the reveal shows with its question in both partners' Love Notes

## Description

Reply in Love Notes on the reveal opens Love Notes with the day's question and both picks attached, and the sent text reply shows that question box in both partners' threads, live, after a reload and offline, keeping its question when it was written offline. This story lays the whole path a reply takes, from the reveal to the stored note to both threads; story 2 adds picture replies on top of it and story 3 makes the box tappable.

## Requirements

1. **Reply is the reveal's one action** (R1)
   **Given** both partners have picked today's question and the reveal shows on Daily
   **When** the person looks at the reveal card
   **Then** Reply in Love Notes is the card's one action and spans its full width

2. **Reply opens Love Notes with the reply bar** (R1)
   **Given** the reveal shows
   **When** the person taps Reply in Love Notes
   **Then** Love Notes opens with a reply bar above the message box showing that day's question and both picks, the person's own named "You" and the partner's by name, and an X

3. **X stops replying** (R1)
   **Given** the reply bar shows
   **When** the person taps X and then sends a note
   **Then** the bar is gone, and the note shows with no question box in either partner's thread

4. **The bar stays until sent, X or sign-out** (Decision 2026-11-28)
   **Given** the reply bar shows
   **When** the person goes to another screen and comes back to Love Notes
   **Then** the bar still shows
   **And** after a reload, or after signing out and back in, no bar shows

5. **The sender sees the reply with its question box** (R2)
   **Given** the reply bar shows
   **When** the person sends a text note
   **Then** their thread shows the note with a question box on top giving the day's date, the question and both picks ("You: Coffee · Jessie: Tea")
   **And** the reply bar is gone

6. **The partner sees it live, named from their side** (R2)
   **Given** the partner has Love Notes open
   **When** the reply is sent
   **Then** it arrives in the partner's thread without a reload, with the same date and question and the picks named from the partner's side ("You: Tea · Casey: Coffee")

7. **Both see the box after a reload** (R2)
   **Given** a reply has been sent
   **When** each partner reloads Love Notes
   **Then** each still sees the box, with the picks named from their own side

8. **Every reply to a day shows the same full box** (R2, Decision 2026-11-28)
   **Given** a reply to a day has been sent
   **When** a second reply to the same day is sent
   **Then** both notes show the box with the date, the question and both picks

9. **The saved thread keeps the box offline** (R2)
   **Given** a partner has loaded a thread holding a reply
   **When** they go offline and reopen Love Notes
   **Then** the reply still shows its box

10. **A reply written offline keeps its question** (R3)
    **Given** the person is offline with the reply bar showing
    **When** they send a text note
    **Then** it shows as waiting to send with its box
    **And** once the connection is back it is sent, and shows with its box in both threads

11. **A refused queued reply is marked failed and keeps its day** (R3)
    **Given** a queued reply that the server refuses
    **When** the queue sends it
    **Then** it is marked failed with Retry, as any refused queued note is
    **And** a Retry that the server accepts shows the note with its box

12. **A note can name only its own couple's day** (AD-14)
    **Given** a signed-in partner
    **When** they store a note naming a day that belongs to another couple
    **Then** the note is refused
    **And** a note naming their own couple's day, or no day, is stored as before

13. **A reply whose day is gone shows as an ordinary note** (Decision 2026-11-28)
    **Given** a reply whose day the server no longer gives the reader, deleted or from an earlier pairing
    **When** the reader opens Love Notes
    **Then** the note shows with no box, and the rest of the thread shows as usual

## Boundaries

- Out: picture replies (story 2); tapping the box (story 3); replying from any screen but the reveal.
- Must not change: a note with no reply shows no box.
- Must not change: the +1, the milestone screen and the write-tomorrow's-question prompt show as they did before.
- Must not change: a reply's push is the ordinary love-note push, and `send-push` does not change.
- Must not change: queued notes send oldest first, each exactly once.
- Must not change: an installed build from before this story shows a reply as an ordinary note until it takes the live update (Decision 2026-11-28).

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-reply-in-love-notes/epic-reply-in-love-notes.md, sections Requirements (R1, R2, R3), Constraints, Notes
- architecture — _bmad-output/initiative-my-love/architecture-daily-question/architecture-daily-question.md (AD-14, AD-15, AD-16)
- design — https://claude.ai/artifact/8wnGn8SjpqJwSckSUVBaEh, screens 4 · Both answered: reveal, 11 · Love Notes: replying to the question, 12 · Love Notes: reply sent (every box shows both picks, per the epic's Decision 2026-11-28, not the question-only second box on screen 12)

## Notes

- Waits on 6.12 because: the reply sits on its reveal card and names its stored day.
- Waits on 7.5 because: both change the reveal card.
- Waits on 8.11 and 11.3 because: their epics' migrations and database types come before this story's.
- Risk: medium because a wrong build either refuses notes the couple should be able to send or lets a note name another couple's day.
