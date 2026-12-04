---
title: 'A love note stays in the box when the partner lookup fails'
type: bugfix
ticket: '7'
created: '2026-12-03'
status: done
baseline_revision: 'f0649d46e1cf9bc54ef791199e1b833fbee7fcb3'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: ['src/stores/slices/notesSlice.ts', 'src/components/love-notes/MessageInput.tsx']
warnings: ['oversized']
deferred:
  - summary: >-
      A love-note send's failure banner stays on screen after a later send succeeds, because a successful send clears only the database-refusal banner.
    evidence: |-
      `notesSlice.ts` clears `notesError` after a successful send only when it equals `NOTE_REFUSED_MESSAGE` (the text drain at 1018-1020, the picture send at 1924-1926, the retry at 2174-2176). Any other send reason ("TypeError: Failed to fetch", an offline sentence, "Failed to send note") stays until Dismiss is tapped or the thread loads again. So a failed partner lookup shows its reason, the person taps Send again, the note is delivered, and the failure still shows above it.
      Not caused by story 17.7: before it, a text note whose lookup failed set the same banner and a retyped note that then sent left it up in the same way, as an offline refusal followed by a send still does. Story 17.7 makes the sequence more likely, since the kept note is now re-sent with one tap. No test covers a refused send followed by a successful one; the new browser spec taps Dismiss between its sends.
      A fix changes when the banner clears, which E17-REQ-33 to E17-REQ-43 do not name (INV-9), so it was not made here.
    location: >-
      src/stores/slices/notesSlice.ts:1924
    severity: low
  - summary: >-
      The composer's picture preview box stretches across the whole row, leaving an empty grey area beside a thumbnail that is at most 200px wide.
    evidence: |-
      Seen in story 17.7's 390x844 screenshots `picture-lookup-failed.png` and `no-partner.png`: a 160px-wide picture sits at the left of a full-width grey box, and the remove button is at the row's far right, away from the picture.
      `ImagePreview.tsx:80` wraps the preview in `relative inline-block`, but the wrapper is a child of the composer's `flex flex-col` column (`MessageInput.tsx`), which stretches it to the row's width; the inner `bg-card2` box (84) fills it while the image is capped at `max-w-50` (89). A real photo is capped at the same 200px, so the grey area shows for every attached picture.
      Pre-existing: story 17.7 does not touch `ImagePreview.tsx`. UNVERIFIED against a design: no design board for the preview was checked, so whether the box was meant to hug the thumbnail is the reading of `inline-block`, not a confirmed spec.
    location: >-
      src/components/love-notes/ImagePreview.tsx:80
    severity: low
---

<intent-contract>

## Intent

**Traces:** E17-REQ-33, E17-REQ-34, E17-REQ-35, E17-REQ-42, E17-REQ-43, INV-5, INV-6, INV-8, INV-9

**Problem:** When a love-note send fails before the note reaches the thread (the partner lookup fails, the account has no partner, nobody is signed in, the store's own picture check refuses the file), `sendNote` stores the reason and returns normally, so the composer empties the box and the typed words and picture are lost. A picture note and a failed picture note's retry also say "Partner not configured" for a lookup that merely failed, because they read the partner through `getPartnerId`, which answers a failed read as no partner.

**Approach:** In `sendNote`, any failure before a note is in the thread puts its reason in the banner and is thrown as the existing `NoteRefusedError`, which the composer already answers by keeping the words and picture and showing no message of its own. The picture send and the picture retry read the partner with `lookupPartnerId`, so a failed lookup shows the offline sentence when the lookup found the device offline, else the lookup's reason, else "Failed to send note"; only a conclusive "no partner" answer says "Partner not configured".

## Boundaries & Constraints

**Always:** INV-5 (every rewritten assertion keeps every check the old one made, with the reason recorded in this plan). INV-6 (no changed test file passes 1,000 lines or waits on a fixed `setTimeout` pause). INV-8 (each behaviour the fix changes has a test that fails with the fix reverted; both runs recorded here). INV-9 (only the behaviour the requirements name changes). Capture and re-check `{ userId, authSessionVersion }` as `sendNote` already does; a send whose session ended writes no banner. Mock only answers the server can return. An absence check (thread unchanged, queue empty, no upload, no insert, no composer message) runs only after the send has settled. A break made for a red run is temporary and never committed.

**Never:** change a picture note whose upload or save fails after it is in the thread (it stays there failed, with Retry); the offline refusals; the rate-limit refusal and its composer message; the text-note queue or its order; the thread load's own "Partner not configured" (`tests/e2e/partner/partner-connect.spec.ts`); `getPartnerId` or `lookupPartnerId` in `src/api/supabaseClient.ts`; the Love Notes tests story 17.19 adds (NOTES-06, NOTES-11 to NOTES-13, NOTES-16, NOTES-20); a screen-reader or keyboard check; `prettier --write`.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E17-REQ-33, E17-REQ-35, INV-8 | Picture note, lookup fails online | Online, words and a picture; `lookupPartnerId` answers `error` with a reason | `sendNote` rejects with `NoteRefusedError`; composer keeps words and picture; banner is the reason, not "Partner not configured" | Red with the fix reverted |
| E17-REQ-33, INV-8 | Text note, no partner loaded, lookup fails | Online, store `partner` null; lookup answers `error` with a reason | Rejects with `NoteRefusedError`; composer keeps the words; banner is the reason | Red with the fix reverted |
| E17-REQ-34 | Nothing sent | Both rows above, after the send settled | Thread unchanged, `note-queue` holds no new row, no upload and no insert asked for | Guard: holds today |
| E17-REQ-35 | Lookup found the device offline | Lookup answers `error` with `offline: true` (connection dropped after Send) | Banner: `IMAGE_NOTE_NEEDS_CONNECTION` for a picture note, "You are offline. Love notes need a connection to send." for a text note | Composer keeps the note |
| E17-REQ-35 | Lookup gives no reason | Lookup answers `error` with an empty reason | Banner: "Failed to send note" | Composer keeps the note |
| E17-REQ-35, INV-8 | Retry of a failed picture note, lookup fails | A failed picture note in the thread; lookup answers `error` with a reason | Banner is the reason; the note is still `error: true` with Retry, not sending; no upload, no insert | Red with the fix reverted (banner read "Partner not configured") |
| E17-REQ-35 | One message | Every failed send above, in the composer | No "Failed to send. Try again." under the box; the banner's is the only message | Composer test |
| E17-REQ-42, INV-8 | No partner | Lookup answers `unlinked`; a text note, then a picture note | Rejects with `NoteRefusedError`; composer keeps words and picture; banner "Partner not configured" | Red with the fix reverted |
| E17-REQ-43 | Any failed send | `sendNote` called directly with a picture `validateImageFile` refuses; and with `userId` null | Rejects with `NoteRefusedError`; banner holds the check's reason / "User not authenticated" | Guard on the rule (the screen cannot reach either state) |

</intent-contract>

## Code Map

- `src/stores/slices/notesSlice.ts` -- `sendNote` (1646-1958). Plain errors thrown before the note is in the thread: 1653 (nobody signed in), 1685 (text, `unlinked`), 1687-1689 (text, lookup `error`, already through `lookupFailure`), 1759 (picture, `getPartnerId` null), 1773 (refused picture). The note enters the thread at the `set` of 1719 (text) and 1795 (picture). The catch at 1941 rethrows rate-limit and `NoteNotAcceptedError`, otherwise sets `notesError` and returns: that return is the bug. `retryFailedMessage` (1965-2182) looks up at 2033 before "Mark as sending again", so a throw there leaves the note failed; its catch (2168) shows the message and never throws (the Retry button has no catch). Reuse `lookupFailure` (277), `PARTNER_NOT_CONFIGURED` (219), `IMAGE_NOTE_NEEDS_CONNECTION` (222), `NOTES_SEND_NEEDS_CONNECTION` (228), `NoteRefusedError` (252). `getPartnerId` is imported at 116 and used only at 1757 and 2033.
- `src/components/love-notes/MessageInput.tsx` -- `handleSend` (135-186): `await sendNote` returning empties the box (`endNoteComposerSend(send, true)`); a thrown `NoteRefusedError` keeps it and sets no message (181). No behaviour change needed; the comment at 176-180 lists the refusals.
- `src/api/supabaseClient.ts` -- `lookupPartnerId` (366): `{ status: 'error', reason: error.message }` for a failed read, `{ status: 'error', reason: 'offline', offline: true }` when offline, `unlinked` for no `partner_id`. Read only.
- `src/components/love-notes/LoveNotes.tsx` -- the banner, `data-testid="notes-error-banner"` (286-301), shows `notesError`. Read only.
- `tests/unit/stores/notesSliceQueueFixture.ts` -- `server.lookup`, `createTestStore({ partnerLoaded: false })`, `queuedIds`, `contents`, `uploadCompressedBlob`, `server.upserts`; the mocks each test file declares are in `notesSlice.offlineQueue.test.ts` (51-95). Reuse for the new store test.
- Existing tests the fix turns red because the send now rejects or because the picture path now calls `lookupPartnerId`: `notesSlice.offlineQueue.test.ts` "an unlinked lookup refuses the note and queues nothing" (513), `notesSlice.reply.test.ts` "a note that could not be queued keeps the draft" (196), and any picture-send test whose `supabaseClient` mock gives only `getPartnerId` (find them by running the suites).
- `src/components/love-notes/__tests__/MessageInput.keptDraft.test.tsx`, `MessageInput.test.tsx` -- composer test setup (mocks of `motion/react`, `useVibration`, `imageCompressionService`, `URL`). `MessageInput.test.tsx` mocks `sendNote`, so it cannot prove the store fix.
- `tests/support/helpers/love-notes.ts` (attach a picture), `tests/support/helpers/reads.ts` (`USERS_READS` and the other read globs; a new glob goes here), `tests/support/helpers/throwaway-account.ts` (`createThrowaway`, `signIn`: a real account with no partner, as `partner-connect.spec.ts` uses), `tests/support/merged-fixtures.ts`.

## Tasks & Acceptance

**Execution:**
- [x] `src/stores/slices/notesSlice.ts` -- in `sendNote`, read the partner for a picture note with `lookupPartnerId` (`unlinked` throws `PARTNER_NOT_CONFIGURED`, `error` throws `lookupFailure(lookup, IMAGE_NOTE_NEEDS_CONNECTION, 'Failed to send note')`); in the catch, when the note never reached the thread and the session still owns the request, set `notesError` and throw `NoteRefusedError` with that message. In `retryFailedMessage`, read the partner the same way. Drop the unused `getPartnerId` import. -- the fix (E17-REQ-33, 35, 42, 43).
- [x] `src/components/love-notes/MessageInput.tsx` -- bring the comment above `setImageError` in line with the refusals that now reach it; no code change. -- the comment would otherwise name two refusals of five.
- [x] `tests/unit/stores/notesSlice.sendRefused.test.ts` (new) -- one test per matrix row through the real slice, real queue and the fixture's fakes; absence checks after the rejection is awaited. -- store proof.
- [x] `src/components/love-notes/__tests__/MessageInput.sendRefused.test.tsx` (new) -- render `MessageInput` on the real store and the real `useLoveNotes` send, with only the Supabase client module faked; type words, attach a picture, Send: the box keeps the words, the thumbnail stays, `notesError` is the reason, no "Failed to send. Try again.". Rows: picture + lookup error, text + no partner loaded + lookup error, no partner (text, then picture). -- composer proof that fails with the fix reverted.
- [x] `tests/unit/stores/notesSlice.offlineQueue.test.ts`, `tests/unit/stores/notesSlice.reply.test.ts` and each other existing test the fix turns red -- expect the rejection (`NoteRefusedError`) and keep every check the test made; give a picture-send mock `lookupPartnerId` where it had only `getPartnerId`. List each rewrite and why it narrows nothing in Implementation Notes. -- INV-5.
- [x] `tests/e2e/notes/love-notes-send-refused.spec.ts` (new) -- at 390x844, three tests that assert and then save a screenshot with `testInfo.outputPath`: `picture-lookup-failed.png` (the partner read fails during a picture send), `text-lookup-failed.png` (the same during a text send with no partner loaded), `no-partner.png` (a throwaway account with no partner; close the thread load's banner first so the send is what raises it). Each asserts the box's value, the thumbnail where there is one, the banner's exact text, that no "Failed to send. Try again." shows, and that no `love_notes` write went out. Fail the partner read as a request that errors; attach routes and counters before sign-in. -- the screen proof and the real read failure.
- [x] this plan -- for each matrix row marked INV-8, record the red run (fix reverted in `notesSlice.ts`, temporary) and the green run; open each screenshot with the Read tool, compare it with this plan, and name the three files. -- INV-8 and the screenshot rule.

**Acceptance Criteria:**
- E17-REQ-34: IF the partner lookup fails during a love-note send, THEN Love Notes shall add no note to the thread, queue none and ask for no upload or insert.
- E17-REQ-35: IF the partner lookup fails, THEN Love Notes shall not show "Partner not configured".
- E17-REQ-35: WHEN Love Notes shows a failed send's reason in its banner, the composer shall show no message of its own.
- INV-9: WHEN a picture note fails after it is in the thread, Love Notes shall keep it in the thread as failed with Retry and empty the composer, as before.
- INV-9: WHEN a send is refused for the rate limit, the composer shall keep the note and show "Failed to send. Try again.", as before.
- INV-8: WHEN the `notesSlice.ts` fix is reverted, each test of a matrix row marked INV-8 shall fail.
- INV-6: No test file this change touches shall pass 1,000 lines.

## Implementation Notes

Read at `f0649d46`: `sendNote`'s catch still set `notesError` and returned, and the picture send and picture retry still read the partner through `getPartnerId`, so every matrix row held as written.

**Fix (`src/stores/slices/notesSlice.ts`).**
- `sendNote` has a local `inThread`, false until the line before each of the two `set` calls that add the note (text 1728, picture 1811). The catch (1978) is as the Design Notes give it: rate limit and `NoteNotAcceptedError` rethrown as before, a session that ended returns with no banner, otherwise the banner is set and, when `inThread` is false, `NoteRefusedError` is thrown with the same message.
- The picture send (1767-1776) and the picture retry (2054-2063) read the partner with `lookupPartnerId`: `unlinked` throws `PARTNER_NOT_CONFIGURED`, `error` throws `lookupFailure(lookup, IMAGE_NOTE_NEEDS_CONNECTION, 'Failed to send note')`. The retry's lookup is still before "Mark as sending again", and its catch still shows the message without throwing.
- The `getPartnerId` import is gone. One bullet in the file's header comment states the rule.
- `src/components/love-notes/MessageInput.tsx`: comment only, naming the refusals that now reach `setImageError(null)` and the two failures that still show the composer's own message.

**What `inThread = true` guards.** No answer the server can give reaches `sendNote`'s catch once the note is in the thread: a failed compression or upload returns from its own catch, a failed insert comes back as a value, a database refusal takes the note out and throws `NoteRefusedError` itself, and the copy write and broadcast catch their own failures. So with the two `inThread = true` lines removed every test still passes (checked: `npx vitest run tests/unit/stores src/components/love-notes` gave 2,064 passed without them, and the lines were put back). They are there by the Design Notes' rule, for a throw site added after the thread later; a test for them would have to mock a state the app cannot reach, which this plan forbids. Left as a known gap, not a deferred finding.

**New tests.**
- `tests/unit/stores/notesSlice.sendRefused.test.ts` (16 tests, 356 lines): the real slice and the real `note-queue` on the queue fixture's fakes. A shared `expectRefused` awaits the send's rejection first, then checks the banner, the thread unchanged (it holds one confirmed note), an empty queue, no preview URL, no upload, no upsert and no table request. Rows: lookup `error` with a reason, `offline: true` and an empty reason, each for a picture note and for a text note with no partner loaded; `unlinked` for both; a picture `validateImageFile` refuses; `userId` null; a lookup that fails after the session ended (resolves, no banner); a picture whose upload fails after it is in the thread (resolves, failed in the thread, no banner); Retry of a failed picture note for the three `error` shapes and `unlinked` (resolves, note still `error: true` and not sending, no upload, no upsert).
- `src/components/love-notes/__tests__/MessageInput.sendRefused.test.tsx` (7 tests, 325 lines): the real composer, app store, `useLoveNotes` send, slice and queue, with the Supabase client module faked. The send is settled when the slice has logged `[NotesSlice] Error sending note:` and `noteComposerSending` is false; then the box's value, the thumbnail, `notesError`, no "Failed to send. Try again.", no `role="alert"`, and nothing sent. Rows: picture + lookup error, text + no partner loaded + lookup error, the lookup answering offline for a picture note and for a text note, no partner (text, then picture). Two "as before" guards also fake the picture's compression and upload: a rate-limit refusal keeps the note and shows the composer message; a picture whose upload fails stays in the thread failed and the composer empties.
- `tests/e2e/notes/love-notes-send-refused.spec.ts` (3 tests, 258 lines), at 390x844. The partner read is failed with `route.abort()` on `PARTNER_ID_READS`, routed before the page loads; the counters for `love_notes` POSTs, upload POSTs and `users` reads are attached before the page loads or the sign-in. A real failed read gives the banner `TypeError: Failed to fetch` in Chromium. The text test fails every partner read from the first load, so the store holds no partner (checked as a premise) and the thread load's own banner is closed before the send. The no-partner test signs in a throwaway account, closes the thread load's banner, sends the words, closes the banner, adds a picture and sends again.

**Test support.**
- `tests/support/helpers/reads.ts`: `PARTNER_ID_READS`, the glob of the three reads of the signed-in user's `partner_id` (`lookupPartnerId`, `partnerService.getPartner`, `partnerService.sendPartnerRequest`), and `LOVE_NOTES_PATH`, the table's path for a counter that matches a request's path; `LOVE_NOTE_SEND` is now built from it and has the same value.
- `tests/support/helpers/love-notes.ts`: `composerInput` (the composer's text box, moved here from three specs), `solidPngFile(width, height, rgb)`, which builds a one-colour PNG, and an optional file for `attachPicture`. The composer draws a picture at its own size, so the shared 2x2 PNG was a dot in the first screenshots; the spec attaches a 160x120 picture and checks the thumbnail is at least 100x80 on screen.

**Rewritten tests (INV-5).** Each keeps every check it made.
- `notesSlice.offlineQueue.test.ts` "an unlinked lookup refuses the note and queues nothing": `await sendNote` became `await expect(...).rejects.toBeInstanceOf(NoteRefusedError)`; the banner, queue and thread checks are unchanged.
- `notesSlice.offlineQueue.test.ts` "offline: Retry is refused before the partner lookup": the cleared and checked mock is now `lookupPartnerId`, the function the retry calls; on `getPartnerId` the check could no longer fail.
- `notesSlice.reply.test.ts` "a note that could not be queued keeps the draft": expects the rejection; the draft check is unchanged.
- `notesSlice.reply.test.ts` "a reply started before the partner lookup settles survives a send that succeeds": the held lookup is `lookupPartnerId`, answering `linked`; both checks unchanged.
- `notesSlice.localCopyWrites.test.ts` "a failed lookup refuses the send with its reason and the copy is unchanged": expects the rejection; the five checks after it are unchanged.
- `notesSlice.idempotency.test.ts` "retry in flight, then delete": the held lookup is `lookupPartnerId`, answered `linked`; every check unchanged.
- `notesSlice.queueRateLimit.test.ts` "a Retry failure after the session changed writes no banner": the lookup that ends the session is `lookupPartnerId`, answering `unlinked`; the check is unchanged. With the fix reverted this one passes, because the reverted retry never calls the lookup the test holds; it guards the session check, which the fix did not touch. Proven by removing that check (break B below).

**Red runs with the fix reverted (INV-8).** `git apply -R` of the `notesSlice.ts` diff alone, the runs below, then the diff applied again; `git diff --stat` showed the fix back each time.

| Matrix row | Test | Failed with |
| --- | --- | --- |
| Picture note, lookup fails | store "a picture note is refused with the lookup reason" | `expected null to be an instance of NoteRefusedError` (the send resolved) |
| | composer "keeps the words and the picture..." | `expected 'Partner not configured' to be 'TypeError: Failed to fetch'` |
| | browser "a picture note stays in the box..." | banner expected `TypeError: Failed to fetch`, received `Partner not configured` |
| Text note, no partner loaded, lookup fails | store "a text note with no partner loaded..." | `expected null to be an instance of NoteRefusedError` |
| | composer "keeps the words when the partner lookup fails during a text send" | box expected `keep these words`, received `` |
| | browser "a text note stays in the box..." | box expected `E2E-REFUSED-TEXT-...`, received `` |
| Retry of a failed picture note | store "a failed lookup shows its reason and leaves the note failed" (and the offline and no-reason rows) | `expected 'Partner not configured' to be 'TypeError: Failed to fetch'` |
| No partner | store "a text note / a picture note is refused with "Partner not configured"" | `expected null to be an instance of NoteRefusedError` |
| | composer "keeps a text note, then a picture note..." | box expected `nobody yet`, received `` |
| | browser "a text note, then a picture note, stays in the box..." | box expected `E2E-REFUSED-UNLINKED-...`, received `` |

- Unit, the two new files and the five rewritten ones: `23 failed | 148 passed`. 15 of the store file's 16 (the in-thread guard passes), 3 of the composer file's 5 (the two "as before" guards pass), the rewritten offlineQueue, reply, localCopyWrites and idempotency tests, and one knock-on in `idempotency.test.ts` (the test after "retry in flight" timed out on the lookup the reverted code never answered).
- Browser, `npx playwright test tests/e2e/notes/love-notes-send-refused.spec.ts --project=chromium`: `3 failed`.

**Breaks for the guards the rewritten tests cover.** Each made alone in `notesSlice.ts`, the one test run, the file restored from a copy (`cmp` equal after the last):

| Break | Test | Failed with |
| --- | --- | --- |
| A: `sendNote`'s catch without its session check | store "a lookup that fails after the session ended writes no banner" | `promise rejected ... instead of resolving` |
| B: the retry's catch without its session check | queueRateLimit "a Retry failure after the session changed writes no banner" | `expected 'Partner not configured' to be null` |
| C: the picture send clears any reply draft | reply "a reply started before the partner lookup settles..." | `expected null to deeply equal {...}` |
| D: an offline picture retry not refused up front | offlineQueue "offline: Retry is refused before the partner lookup" | `expected null to be 'You are offline. Notes with a picture...'` |

**Green runs, fix in place.**
- `npx vitest run tests/unit/stores src/components/love-notes`: 110 files, 2,064 tests passed.
- `npm run test:unit`: exit 0, 339 files, 6,509 tests passed. `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npx knip`: exit 0.
- `npx playwright test tests/e2e/notes tests/e2e/partner/partner-connect.spec.ts --project=chromium`: `105 passed`, row audit clean.
- The other browser specs that send a love note (`offline/needs-a-connection`, `offline/love-notes-offline-send`, `offline/web-update-no-reload`, `errors/check-error-path-consistency`): `23 passed`.
- Sizes (INV-6): the largest changed test file is `notesSlice.reply.test.ts` at 805 lines; none waits on a `setTimeout`.

**Screenshots.** Opened with the Read tool after the last green run; each is under `test-results/<the test's folder>/`. No colour changed, so light mode only.
- `picture-lookup-failed.png`: one banner, "TypeError: Failed to fetch" with Dismiss; the pink 160x120 thumbnail with its remove button above the box; the box holds `E2E-REFUSED-PICTURE-...`; the thread is empty.
- `text-lookup-failed.png`: one banner, "TypeError: Failed to fetch"; the box holds `E2E-REFUSED-TEXT-...`; no thumbnail; the header shows "Partner" with no status line, because every partner read failed.
- `no-partner.png`: one banner, "Partner not configured"; the thumbnail above the box; the box holds `E2E-REFUSED-UNLINKED-...`.
- In none is there a message under the box. The first run's `no-partner.png` caught the banner mid fade-in, so the spec now waits for the banner's opacity to reach 1 before it reads or pictures it.

**Review patch, 2026-12-03.** Four findings from the review, each fixed with no assertion changed in an existing test.
- Shared helpers in the browser specs: `composerInput` moved to `tests/support/helpers/love-notes.ts` and is imported by `love-notes-send-refused.spec.ts`, `love-notes-picture-only.spec.ts` and `love-notes-kept-draft.spec.ts`, whose local copies are gone. The new spec's two counters take their paths from `LOVE_NOTES_PATH` and `UPLOAD_FUNCTION.replace('**', '')`. `LOVE_NOTE_SEND` ends in `?*`, so it cannot give the table's path; `LOVE_NOTES_PATH` was added beside it and `LOVE_NOTE_SEND` is built from it.
- Shared helpers in the composer tests: `jpegFile`, `textbox` and `sendButton` are in `__tests__/loveNotesTestKit.ts`; `MessageInput.sendRefused.test.tsx` and `MessageInput.keptDraft.test.tsx` import all three and `MessageInput.test.tsx` imports `jpegFile`, each in place of its own copy.
- `PARTNER_ID_READS`: its comment names the three senders (`lookupPartnerId`, `partnerService.getPartner`, `partnerService.sendPartnerRequest` at `partnerService.ts:277-281`; `grep "select('partner_id')" src` finds only these three). The eight typed copies in seven specs now use the constant: `settings/partner-page`, `settings/date-pages`, `settings/dates-list`, `partner/partner-streak` (two), `errors/check-error-path-consistency`, `offline/needs-a-connection` and `auth/login`. `login.spec.ts` ended its copy in `**` where the constant ends in `*`: in a route glob `*` stops at a `/` and `**` does not, and the text after `partner_id` in this read is `&id=eq.<uuid>`, which has no `/`, so both match the same requests and the constant replaced it.
- Composer tests for the lookup answering offline (matrix row "Lookup found the device offline"): one for a picture note and one for a text note with no partner loaded. `navigator.onLine` stays true, so the up-front offline refusal does not fire; each test checks the lookup was asked once, `notesError` is the offline sentence for that kind of note, the box keeps the words (and the thumbnail and `noteComposerImage` for the picture), no "Failed to send. Try again.", no `role="alert"` in the composer, and nothing sent.
  - Red, `notesSlice.ts` fix reverted (`git apply -R`), `npx vitest run src/components/love-notes/__tests__/MessageInput.sendRefused.test.tsx`: `5 failed | 2 passed`. Picture: `expected 'Partner not configured' to be 'You are offline. Notes with a picture need a connection to send.'`. Text: box expected `keep these words`, received ``. The other three failures are the rows recorded above; the two "as before" guards pass.
  - Green, fix applied again (`cmp` equal to the copy taken before the revert), same command: `7 passed`.
- Runs after the patch, limited to what covers the edited files: the eight unit files that import the kit or cover `reads.ts`, `88 passed`; the ten edited browser specs (`--project=chromium`), `46 passed`, row audit clean; `npm run typecheck` exit 0; `eslint` on the sixteen edited files exit 0.

**Seen, not changed.** The composer's picture preview box spans the whole row while the thumbnail stays at its own width (at most 200px), which leaves an empty grey area to its right; `ImagePreview.tsx` is untouched here. The banner for a failed partner read is the raw reason ("TypeError: Failed to fetch"), as this plan's matrix asks.

## Plan Change Log

## Review Triage Log

### 2026-12-03 — Review pass
- verdicts: 6 findings — high 0, medium 0, low 5, false 1, maybe-false 0
- findings:
  - `[low]` `[defer]` A refusal's banner stays up after the kept note is sent on the next tap (`notesSlice.ts`, the catch of `sendNote`) — real: a successful send clears `notesError` only when it is `NOTE_REFUSED_MESSAGE` (1018, 1924, 2174). Not caused by this change: before it, a failed text lookup set the same banner and the next successful send left it, as an offline refusal still does. A fix changes when the banner clears, which no requirement names (INV-9). No open ledger entry describes it; added to `deferred`.
  - `[false]` `[reject]` The two `inThread = true` lines are pinned by no test, so dropping one would keep a note in the box that the thread already shows — the bad outcome needs a throw that reaches `sendNote`'s catch after the note is in the thread, and there is none: compression and upload fail inside their own catch, `insertNoteOnce` and `discardUnreferencedImage` answer errors as values, `discardOrphanedImage` catches, the database refusal throws `NoteRefusedError` itself, and the broadcast has its own try (the reviewer's own inspection found the same). A test for the lines would have to mock a state the app cannot reach, which AGENTS.md forbids.
  - `[low]` `[defer]` Deferred items are recorded only in the plan, not in the ledger — two parts. The picture preview box's empty grey area is a real, pre-existing layout fault in `ImagePreview.tsx` (untouched here), seen in two of the screenshots: added to `deferred`, so the loop files it. The untested-guard part is the finding above and is rejected with it.
  - `[low]` `[patch]` The new browser spec and composer test copied helpers siblings already define, and the spec typed two paths that constants hold — `composerInput` moved to `tests/support/helpers/love-notes.ts` and imported by the three specs that defined it; `jpegFile`, `textbox` and `sendButton` moved to `__tests__/loveNotesTestKit.ts` and imported by the three composer test files; the upload counter's path comes from `UPLOAD_FUNCTION`, and the table's from a new `LOVE_NOTES_PATH` in `reads.ts`, which `LOVE_NOTE_SEND` is now built from (same value). No assertion changed.
  - `[low]` `[patch]` `PARTNER_ID_READS` left typed copies of its glob in seven specs, and its comment named two of the read's three senders — the comment names all three (`lookupPartnerId`, `partnerService.getPartner`, `partnerService.sendPartnerRequest`); the eight typed copies in `partner-page`, `date-pages`, `dates-list`, `partner-streak` (two), `check-error-path-consistency`, `needs-a-connection` and `login` use the constant. `login.spec.ts` ended in `**`: the same match, since what follows `partner_id` in this read (`&id=eq.<uuid>`) has no `/`. All seven specs pass.
  - `[low]` `[patch]` The story's "one message" row asks the composer test to cover every failed send in its table, and the row where the lookup answers offline had no composer test — two tests added to `MessageInput.sendRefused.test.tsx` (a picture note, and a text note with no partner loaded); both fail with the `notesSlice.ts` fix reverted and pass with it back, recorded under Implementation Notes.
- Checked by the main session, as this project's review rules ask: the diff adds no `eslint-disable` comment and no fixed pause; the seven rewritten tests listed under Implementation Notes each keep every check they made (a send that now rejects is awaited with `rejects.toBeInstanceOf(NoteRefusedError)` ahead of the same assertions, and a mock moved from `getPartnerId` to `lookupPartnerId` holds the same call the test held before); the review patch moved helpers and changed no assertion; the plan names no exposure or race, and no patch changed timing.

## Design Notes

One rule in the catch rather than a refusal at each throw site: E17-REQ-43 names every failure before the thread, and a per-site throw would miss the next one added. A local flag set beside each of the two `set` calls that add the note says which side of the thread the failure fell on; a failure after it keeps today's handling exactly, so a note already in the thread is never also kept in the box (which would send it twice).

```ts
} catch (error) {
  // rate limit, NoteNotAcceptedError: rethrown as today
  if (!ownsRequest()) return;
  set({ notesError: errorMessage });
  // Nothing reached the thread: the composer keeps the words and picture.
  if (!inThread) throw new NoteRefusedError(errorMessage);
}
```

The retry uses the same fallback, "Failed to send note", as the owner's decision gives one wording for a failed lookup; its catch already shows the message without throwing. The existing store fixtures answer `lookupPartnerId` with the shapes the real function returns for a failed read; the browser spec fails the real read.

## Verification

**Commands:**
- `npx vitest run tests/unit/stores src/components/love-notes` -- expected: all pass
- `npx playwright test tests/e2e/notes tests/e2e/partner/partner-connect.spec.ts --project=chromium` -- expected: all pass (local Supabase running)
- `npm run typecheck`, `npm run lint`, `npm run test:unit` -- expected: clean

**Manual checks (if no CLI):**
- Open the three screenshots under `test-results/` (`picture-lookup-failed.png`, `text-lookup-failed.png`, `no-partner.png`): each shows the kept words (and thumbnail) and exactly one banner.

## Auto Run Result

Status: built

**Summary.** A love note whose send fails before it reaches the thread now stays in the composer, words and picture, with the reason in the Love Notes banner and no second message under the box. That covers a failed partner lookup (picture note, or text note with no partner loaded), an account with no partner, and the two states only a direct call reaches (a picture the store's own check refuses, nobody signed in). A picture send and a failed picture note's retry no longer say "Partner not configured" for a lookup that merely failed: they show the offline sentence, the lookup's reason, or "Failed to send note".

**Files changed.**
- `src/stores/slices/notesSlice.ts` -- the fix: `sendNote` throws `NoteRefusedError` for a failure before the thread; the picture send and picture retry read the partner with `lookupPartnerId`.
- `src/components/love-notes/MessageInput.tsx` -- comment only.
- `tests/unit/stores/notesSlice.sendRefused.test.ts` (new, 16 tests) -- every matrix row at the store.
- `src/components/love-notes/__tests__/MessageInput.sendRefused.test.tsx` (new, 7 tests) -- the composer on the real store and send.
- `tests/e2e/notes/love-notes-send-refused.spec.ts` (new, 3 tests) -- the three screen states at 390x844, with a real failed partner read, and their screenshots.
- `tests/unit/stores/notesSlice.offlineQueue.test.ts`, `notesSlice.reply.test.ts`, `notesSlice.localCopyWrites.test.ts`, `notesSlice.idempotency.test.ts`, `notesSlice.queueRateLimit.test.ts` -- seven tests rewritten for the rejection or the new lookup call, each keeping every check.
- `tests/support/helpers/reads.ts` -- `PARTNER_ID_READS` and `LOVE_NOTES_PATH`; `tests/support/helpers/love-notes.ts` -- `solidPngFile`, `composerInput`, `attachPicture` takes a file.
- `src/components/love-notes/__tests__/loveNotesTestKit.ts`, `MessageInput.test.tsx`, `MessageInput.keptDraft.test.tsx` -- the composer test helpers shared from the kit.
- `tests/e2e/notes/love-notes-picture-only.spec.ts`, `love-notes-kept-draft.spec.ts` -- import `composerInput`.
- `tests/e2e/settings/partner-page.spec.ts`, `settings/date-pages.spec.ts`, `settings/dates-list.spec.ts`, `partner/partner-streak.spec.ts`, `errors/check-error-path-consistency.spec.ts`, `offline/needs-a-connection.spec.ts`, `auth/login.spec.ts` -- the typed partner-read glob replaced by `PARTNER_ID_READS`.

**Review (quick, one pass): 6 findings.**
- Patched, 3 (all low; high 0, medium 0): shared helpers and constants instead of copies; `PARTNER_ID_READS`'s comment and its seven typed copies; two composer tests for the lookup answering offline.
- Deferred, 2 (both low, pre-existing, in `deferred`): a send's failure banner stays up after a later send succeeds; the picture preview box's empty grey area.
- Rejected, 1 (false): the two `inThread = true` lines have no test. No throw reaches `sendNote`'s catch after the note is in the thread, so the bad outcome cannot happen today, and a test would need a state the app cannot reach.
- Follow-up review recommended: false (no high and fewer than two medium entries patched).

**Verification, run by the main session after the review patch.**
- `npm run typecheck`: exit 0. `npm run lint`: exit 0.
- `npx vitest run tests/unit/stores src/components/love-notes`: 110 files, 2,066 tests passed.
- `npm run test:unit`: 339 files, 6,511 tests passed.
- `npx playwright test tests/e2e/notes tests/e2e/partner/partner-connect.spec.ts tests/e2e/auth/login.spec.ts tests/e2e/errors/check-error-path-consistency.spec.ts tests/e2e/offline/needs-a-connection.spec.ts tests/e2e/partner/partner-streak.spec.ts tests/e2e/settings/date-pages.spec.ts tests/e2e/settings/dates-list.spec.ts tests/e2e/settings/partner-page.spec.ts --project=chromium`: 141 passed, row audit clean. Before the patch the plan's own command (`tests/e2e/notes` and `partner-connect.spec.ts`) gave 105 passed.
- Red runs with the fix reverted are under Implementation Notes: 23 unit tests and the 3 browser tests failed before the review patch, and the two composer tests the patch added failed in the same way.
- Matrix audit: every matrix row has a passing test in `notesSlice.sendRefused.test.ts`; the composer rows also in `MessageInput.sendRefused.test.tsx`; the three screen states in the browser spec.
- Screenshots opened by the main session from the first verification run (`test-results/<the test's folder>/`): `picture-lookup-failed.png`, `text-lookup-failed.png`, `no-partner.png`. Each shows the kept words, the thumbnail where there is one, one banner, and nothing under the box.

**Residual risks.**
- The banner for a failed partner read is the raw reason ("TypeError: Failed to fetch"), as the owner's decision of 2026-12-03 asks (the lookup's own reason).
- The two deferred items above.
- UNVERIFIED: the builder reports that one early `no-partner.png` showed a small spinner pill over the dock's left edge. It was not in the page when probed and is in none of the later screenshots, including the three the main session opened; what drew it is unknown, so no defect is named.
