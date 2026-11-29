---
id: 2
type: story
title: "A picture reply shows with its question in both partners' Love Notes"
parent: epic-reply-in-love-notes
covers: [R4]
after: [1]
refined: true
hitl: false
risk: low
---

# A picture reply shows with its question in both partners' Love Notes

## Description

While the reply bar shows, the photo button sends a picture reply that carries the day's question, and it shows story 1's question box in both partners' threads; like any picture note it needs a connection. A picture note is sent by separate code from a text note, so this story extends story 1's reply to that path without changing how a picture note uploads.

## Requirements

1. **A picture reply shows its box in both threads** (R4)
   **Given** both partners are online and the reply bar shows
   **When** the person attaches a picture, adds text and sends
   **Then** the sender's thread shows the picture note with story 1's question box on top
   **And** it arrives live in the partner's thread with the box, picks named from the partner's side
   **And** after a reload each partner still sees the picture and the box

2. **A picture reply with no text sends** (R4, Decision 2026-11-28)
   **Given** the reply bar shows
   **When** the person sends a picture with no text
   **Then** it shows with its box in both threads

3. **The bar closes once a picture reply is sent** (R4)
   **Given** the reply bar shows
   **When** a picture reply is sent
   **Then** the bar is gone, and the next note sent shows no box

4. **Offline, a picture reply is refused and the bar stays** (R4)
   **Given** the person is offline with the reply bar showing
   **When** they try to send a picture
   **Then** it is refused with the standard message that notes with a picture need a connection, and nothing is sent
   **And** the reply bar still shows

5. **A failed picture reply keeps its box on Retry** (R4)
   **Given** a picture reply whose upload failed and is marked failed
   **When** the person taps Retry and it succeeds
   **Then** the note shows with its picture and its box in both threads

## Boundaries

- Must not change: a picture note sent with no reply bar shows no box, and uploads and shows as before.
- Must not change: the picture upload and its limits.
- Must not change: a picture reply's push is the ordinary picture-note push.
- Must not change: tapping a note's picture opens it as before.

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-reply-in-love-notes/epic-reply-in-love-notes.md, sections Requirements (R4), Notes
- architecture — _bmad-output/initiative-my-love/architecture-daily-question/architecture-daily-question.md (AD-14)
- design — https://claude.ai/artifact/8wnGn8SjpqJwSckSUVBaEh, screens 11 · Love Notes: replying to the question (the photo button beside the reply bar), 12 · Love Notes: reply sent

## Notes

- Waits on 1 because: it reuses story 1's reply bar, stored day and question box.
- Waits on backlog bug 3 (`_bmad-output/backlog/bug-a-picture-only-love-note-never-sends.md`) because: criterion 2 needs a picture-only note to send (owner, 2026-11-28); `tickets.py` cannot pin an `after` on a backlog ticket.
- Decision: 2026-11-28 (owner, agreed breakdown) the Playwright spec answers the upload with `page.route` on `/functions/v1/upload-love-note-image`, since the chromium project runs no edge runtime, and the fake also stores the file through the admin client so the picture still shows after a reload.
- Risk: low because a wrong build loses only the box on a picture reply; text replies and ordinary picture notes are covered by their own checks.
