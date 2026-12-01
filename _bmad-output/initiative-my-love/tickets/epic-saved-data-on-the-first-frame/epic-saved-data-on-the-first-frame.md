---
type: epic
title: "Saved Data on the First Frame"
parent: initiative-my-love
covers: []
sources: ["_bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/tickets/bug-back-lands-a-page-too-high-while-older-notes-load.md", "_bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/tickets/bug-a-love-note-s-picture-shows-a-spinner-box-and-changes-the-row-s.md", "_bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/tickets/bug-daily-photos-partner-and-settings-show-a-full-screen-spinner.md", "_bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/tickets/bug-photos-shows-grey-tiles-and-fades-every-photo-in-on-each-visit.md", "_bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/tickets/bug-photos-shows-y-and-p-and-no-partner-name-until-a-network-read.md", "_bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/tickets/bug-past-questions-wait-for-the-server-although-the-answered-days.md", "_bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/tickets/bug-home-s-no-upcoming-events-yet-waits-for-the-server-although-the.md", "_bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/tickets/bug-settings-profile-shows-the-email-a-moment-after-the-page.md"]
companions: []
after: []
refined: true
risk: medium
---

# Saved Data on the First Frame

## Description

Eight approved backlog bugs, built here so the loop takes them in one unattended run (owner, 2026-11-30). Story 1 (once backlog bug 10) makes Back from a reply's question land on the tapped reply when older notes were loading at the tap. Stories 2 to 8 (once backlog bugs 13, 15, 11, 12, 14, 16 and 17) make a screen show the data already saved on the device on its first frame: Love Notes' picture notes, the first opening of Daily, Photos, Partner and Settings, Photos' tiles, Photos' names, Past questions, Home's empty events line and Profile's email. Each story's file holds its criteria. The epic waits on backlog bug 9 (Love Notes shows its notes at once), being built now: stories 2 and 3 change Love Notes and share its cause, and story 3 follows the approach bug 9 sets.

## Outcome

The couple open any of these screens and see what the device already holds at once, with no spinner, placeholder, fallback name or fade, and Back from a reply's question always lands on the reply. Signal: each story's first-frame tests pass.

## Requirements

R1 (bug-back-lands-a-page-too-high-while-older-notes-load): Back from a reply's question box lands on the tapped reply when an older page of notes was still loading at the tap. Met when a test that holds the older-page read across the tap passes from Daily and from Past questions.

R2 (bug-a-love-note-s-picture-shows-a-spinner-box-and-changes-the-row-s): A picture saved on the device shows at its final size whenever its note is on screen. Met when no saved picture note shows a spinner box or changes height from its first frame.

R3 (bug-daily-photos-partner-and-settings-show-a-full-screen-spinner): Daily, Photos, Partner and Settings show with no full-screen spinner the first time each opens after a load. Met when no frame between the tap and each screen is a spinner, offline included.

R4 (bug-photos-shows-grey-tiles-and-fades-every-photo-in-on-each-visit): Photos shows every saved photo fully on its first frame and as tiles scroll into view. Met when no saved tile shows a grey box or a fade.

R5 (bug-photos-shows-y-and-p-and-no-partner-name-until-a-network-read): Photos' subtitle and owner badges show the saved names on the first frame, online and offline. Met when neither shows a fallback for a person with a saved name.

R6 (bug-past-questions-wait-for-the-server-although-the-answered-days): Partner's Past questions card and page show the saved answered days on their first frame. Met when neither shows the loading state or an empty card while days are saved, and no earlier pairing's day shows.

R7 (bug-home-s-no-upcoming-events-yet-waits-for-the-server-although-the): Home shows "No upcoming events yet" on its first frame when the saved copy holds no events. Met when the line is there on Home's first frame.

R8 (bug-settings-profile-shows-the-email-a-moment-after-the-page): Settings › Profile shows the email on its first frame. Met when the email is there on Profile's first frame.

## Done when

- Back lands on the tapped reply after an older page lands during the round trip, and story 14.2's Back tests still pass (R1).
- Each screen in R2 to R8 passes its first-frame tests on every way in its story names, online and offline, with a screenshot of each first frame checked in review (R2 to R8).
- A screen with nothing saved on the device still shows its loading state as today (R2 to R8).

## Boundaries

- Out: Love Notes' notes appearing late or fading in, which backlog bug 9 covers.
- Out: the app's start-up screen after a reload, and the sign-in "Loading..." wait of up to 1.5 s (owner, 2026-11-30).
- Out: Home's swipe hint and Home's cards popping in (owner, 2026-11-30: not seen).

## References

- parent — _bmad-output/initiative-my-love/initiative-my-love.md
- rule — AGENTS.md, Maintained by hand, the line on saved data showing on a screen's first frame
- prerequisite — _bmad-output/backlog/bug-love-notes-shows-its-notes-late-and-fades-them-in-when-it-opens.md (backlog bug 9)
- story — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/tickets/bug-back-lands-a-page-too-high-while-older-notes-load.md
- story — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/tickets/bug-a-love-note-s-picture-shows-a-spinner-box-and-changes-the-row-s.md
- story — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/tickets/bug-daily-photos-partner-and-settings-show-a-full-screen-spinner.md
- story — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/tickets/bug-photos-shows-grey-tiles-and-fades-every-photo-in-on-each-visit.md
- story — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/tickets/bug-photos-shows-y-and-p-and-no-partner-name-until-a-network-read.md
- story — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/tickets/bug-past-questions-wait-for-the-server-although-the-answered-days.md
- story — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/tickets/bug-home-s-no-upcoming-events-yet-waits-for-the-server-although-the.md
- story — _bmad-output/initiative-my-love/tickets/epic-saved-data-on-the-first-frame/tickets/bug-settings-profile-shows-the-email-a-moment-after-the-page.md

## Notes

- Decision: 2026-11-30 (owner) backlog bugs 10 to 17 move into one epic so the loop builds them in one unattended run; each keeps its description, criteria and approval. No ticket needs a person and none has a checkpoint: tests decide done.
- Decision: 2026-11-30 (owner) the epic waits on backlog bug 9: stories 2 and 3 change Love Notes and share its cause, and story 3 follows the approach bug 9 sets. tickets.py cannot name a backlog ticket as a prerequisite, so no after line carries it: start this epic's run only once bug 9 is done.
- Decision: 2026-11-30 (owner) story 2 waits on story 1, because a picture row changing height moves where Back lands; story 5 waits on story 4, because both change Photos.
- Decision: 2026-11-30 (PO) build order 1 to 8: the Love Notes lane first (story 1, then story 2), story 3 next while bug 9's approach is fresh, then Photos (stories 4 and 5), Past questions, Home and Profile. The epic sits last in the initiative, after epic 10.
- Decision: 2026-11-30 (PO) risk medium: five of the eight stories are medium (saved images, saved days and when screens' code loads), and a wrong build could show another account's or an earlier pairing's data; nothing is lost.
- Covers no initiative R line, as epics 12 and 14 do not.
