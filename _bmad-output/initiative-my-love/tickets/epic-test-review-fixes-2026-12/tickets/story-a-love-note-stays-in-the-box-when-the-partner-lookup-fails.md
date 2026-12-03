---
id: 7
type: story
title: "A love note stays in the box when the partner lookup fails"
parent: epic-test-review-fixes-2026-12
covers: [E17-REQ-33, E17-REQ-34, E17-REQ-35, E17-REQ-42, E17-REQ-43]
invariants: [INV-5, INV-6, INV-8, INV-9]
context: [src/stores/slices/notesSlice.ts, src/components/love-notes/MessageInput.tsx]
after: []
refined: true
hitl: false
risk: medium
---

# A love note stays in the box when the partner lookup fails

## Description

A send that cannot find out who the partner is must not cost the person what they typed. The words and the picture stay in the box, nothing is sent, and Love Notes says why; the same holds for an account with no partner and for any send that fails before a note reaches the thread.

## Requirements

- **E17-REQ-33 — Picture note kept:** IF the partner lookup fails during a picture note's send, THEN Love Notes shall keep the text and the picture in the composer.
- **E17-REQ-33 — Text note kept:** IF the partner lookup fails during a text note's send, THEN Love Notes shall keep the text in the composer.
- **E17-REQ-34 — Nothing sent:** IF the partner lookup fails during a love-note send, THEN Love Notes shall add no note to the thread and send none.
- **E17-REQ-35 — Offline reason:** IF the failed lookup reports the device offline, THEN Love Notes shall show the offline sentence for that kind of note.
- **E17-REQ-35 — Lookup's reason:** IF the lookup fails while online, THEN Love Notes shall show the lookup's reason, or "Failed to send note" when it has none.
- **E17-REQ-35 — Retry's reason:** IF the partner lookup fails during a failed picture note's retry, THEN Love Notes shall show the lookup's reason and leave the note failed.
- **E17-REQ-35 — Never the wrong words:** IF the partner lookup fails, THEN Love Notes shall not show "Partner not configured".
- **E17-REQ-35 — One message:** WHEN Love Notes shows a failed send's reason in its banner, the composer shall show no message of its own.
- **E17-REQ-42 — No partner:** IF an account with no partner sends a love note, THEN Love Notes shall keep the text and the picture in the composer.
- **E17-REQ-42 — Its words stay:** IF an account with no partner sends a love note, THEN Love Notes shall show "Partner not configured".
- **E17-REQ-43 — Any failed send:** IF a love-note send fails before a note reaches the thread, THEN Love Notes shall keep the text and the picture in the composer.

## Invariants & Boundaries

- Binding invariants: `INV-5` (nothing narrowed), `INV-6` (file limits), `INV-8` (fix proven), `INV-9` (fix stays narrow)
- Must not change: a picture note whose upload or save fails after it is in the thread; it stays there as failed, with Retry.
- Must not change: the offline refusals, the rate-limit refusal, the queue of text notes and the order they are sent in.
- Must not change: the thread's own "Partner not configured" for an account with no partner (`tests/e2e/partner/partner-connect.spec.ts` asserts it).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E17-REQ-33, E17-REQ-35, INV-8 | Online, a picture note with words; the partner read fails (the request errors) | The box holds the words and the picture; the banner shows the lookup's reason, not "Partner not configured" | Store test and composer test; both fail with the fix reverted |
| E17-REQ-33, INV-8 | Online, a text note, no partner loaded in the store; the partner read fails | The box holds the words; the banner shows the lookup's reason | Same |
| E17-REQ-34 | Both cases above | The thread is unchanged, the queue holds no new note, and no upload or insert was asked for | Asserted in the same tests, after the send has settled; holds today, so it is a guard |
| E17-REQ-35, INV-8 | A failed picture note is retried; the partner read fails | The banner shows the lookup's reason; the note is still failed with Retry | Store test; fails with the fix reverted |
| E17-REQ-35 | The lookup answers offline (the connection dropped after Send) | The banner shows the offline sentence for a picture note, or for a text note | Store test |
| E17-REQ-35 | Every failed send in this table | One message on screen: the banner's; no "Failed to send. Try again." under the box | Composer test |
| E17-REQ-42, INV-8 | An account with no partner sends a text note, then a picture note | The box keeps the words and the picture; the banner reads "Partner not configured" | Store test and composer test; fail with the fix reverted |
| E17-REQ-43 | The store's send called directly with a picture its own check refuses, and with nobody signed in | The send answers refused, so a composer would keep the words and the picture | Store test; a guard on the rule. The screen cannot reach either state (the composer refuses such a picture when it is chosen, and sign-out leaves the screen), so the rows above carry the red and green proof |
| Screen | Playwright at 390x844, three states: the partner read failed during a picture send; the same during a text send with no partner loaded; a send from an account with no partner | A screenshot of each shows the kept words (and thumbnail) and the one banner | The builder opens each and names them in the plan; the reviewer opens them |

Verify: run the commands below with the new test files; the plan lists each row with its red run (fix reverted) and green run, and names the screenshots.

```bash
npx vitest run tests/unit/stores src/components/love-notes
npx playwright test tests/e2e/notes tests/e2e/partner/partner-connect.spec.ts --project=chromium
```

## References

- parent — _bmad-output/initiative-my-love/tickets/epic-test-review-fixes-2026-12/epic-test-review-fixes-2026-12.md, sections Requirements and Invariants
- rule — AGENTS.md, section Known pitfalls (a test fails with its fix reverted; mock only answers the server can return; an absence check runs after a positive signal)
- rule — AGENTS.md, section Maintained by hand (a screenshot of each changed state at 390x844)

## Notes

- Decision: 2026-12-03 (owner) the note stays in the box for an account with no partner too: typed words never vanish on a failed Send, whatever the reason.
- Decision: 2026-12-03 (owner) the reason shown is what a text note already shows for a failed lookup: the offline sentence when offline, otherwise the lookup's own reason, or "Failed to send note". It shows once, in the Love Notes banner.
- Decision: 2026-12-03 (PO) risk medium: this is the love-note send path; a wrong fix loses a note or sends one twice.
- Code, read at `48712296`: `src/stores/slices/notesSlice.ts` throws a plain error at 1653 (nobody signed in), 1685 (no partner), 1687-1689 (failed lookup, text note), 1759 (picture note, where `getPartnerId` answers a failed read as no partner) and 1773 (refused picture); the catch at 1941 stores the words and returns, and `src/components/love-notes/MessageInput.tsx:164-167` empties the box when the send returns. A thrown `NoteRefusedError` keeps the box and leaves the banner as the one message. The retry looks up at 2033.
- The failed lookup in a test is the partner read failing, as the server can answer it. Every row but E17-REQ-43's is a state a person can reach on the screen.
- Assumption: the one-message rule holds for an account with no partner too: the banner reads "Partner not configured" and the composer adds no "Failed to send. Try again.", as the app's other refused sends do.
