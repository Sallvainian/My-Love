---
title: "Love Notes tests run the real picture checks and read the dialog's words"
type: chore
ticket: '19'
created: '2026-12-04'
status: done
baseline_revision: 'de3cee67d4032d64cfab4b994391f00993b74e5e'
route: full
route_source: auto
risk: low
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: ['_bmad-output/test-artifacts/trace/traceability-matrix-system.md']
warnings: ['oversized']
deferred:
  - summary: >-
      Store tests that end right after a successful picture send do not wait for the send's unawaited love-notes copy write, which AGENTS.md's pitfall on fire-and-forget work forbids.
    evidence: |-
      A successful picture `sendNote` starts `void saveNotesCopy(userId, requestedInSession)` (`src/stores/slices/notesSlice.ts:1932`) and returns without waiting for it; `saveNotesCopy` logs `[NotesSlice] Failed to save the love-notes copy:` when the write fails (643). AGENTS.md, Known pitfalls: a test that starts fire-and-forget work a store action logs from waits for it to finish before it ends, because a line logged after a Vitest file ends is reported as an unhandled `EnvironmentTeardownError` and the run exits 1 with every test green.
      `tests/unit/stores/notesSlice.reply.test.ts` "stores the day, shows the box on the optimistic and the confirmed note, and clears the bar" (216-240) awaits the send, asserts and ends with no wait on the copy; its `afterEach` only signs the stores out. Story 17.19's review found the same in its own new test and fixed it there with `vi.waitFor(async () => expect(await copyIds()).toEqual(['server-1']))`.
      Pre-existing: story 17.19 does not touch `notesSlice.reply.test.ts`. UNVERIFIED: no failing run was seen, and how many other store tests end the same way was not counted (every test that awaits a successful picture `sendNote` and then ends is a candidate). CI shuffles the unit suite, so any of them can be the last test in its file.
    location: >-
      tests/unit/stores/notesSlice.reply.test.ts:216
    severity: low
---

<intent-contract>

## Intent

**Traces:** E17-REQ-26, E17-REQ-31, E17-REQ-32, INV-1, INV-2, INV-5, INV-6, INV-7

**Problem:** The whole-app trace of 2026-12-03 lists eleven Love Notes behaviours no test proves (its "Missing" lines under NOTES-06, NOTES-11, NOTES-12, NOTES-13, NOTES-16 and NOTES-20): where the character counter starts, the real picture check and its 25 MB limit, the real shrinking, the uploading mark, a retry reusing the shrunk picture, the vibration on arrival, and three sets of words on screen.

**Approach:** Add one test per requirement line (twelve tests for the eleven lines: the first NOTES-12 line has a browser test and a unit test), in test files only, and prove each by breaking the app code once, seeing the test fail, restoring the code and seeing it pass. Both runs go in this plan.

## Boundaries & Constraints

**Always:** INV-1 (change only test files and test support files). INV-2 (a change needed outside those files is recorded in `deferred`, never made). INV-5 (an existing assertion that is touched keeps every check it made). INV-6 (no changed test file passes 1,000 lines or waits on a fixed `setTimeout` pause). INV-7 (each added test fails while the behaviour it names is broken). Tests state the expected values as literals (`900`, `25 * 1024 * 1024`, `2048`, `0.8`, the type list, the words), never by importing the app's constant, or a moved constant moves the test with it. An absence check (no counter, no thumbnail, no vibration, nothing shrunk again) runs only after a positive signal that the action finished. Mock only answers the server can return. Reuse the shared helpers and fixtures named in the Code Map; a helper a sibling spec defines locally and this change needs moves to `tests/support/helpers/` and both import it.

**Never:** change `src/services/imageCompressionService.ts` or any file under `src/` that is not a test; commit a break made for a proof; add tests of the photo upload dialog or the Photos screens (story 17.21, which reuses this story's tests of the picture check and shrinking); change what the love-note sender may do with a note (epic 18 story 1); add a screen-reader or keyboard check; run `prettier --write`; skip a test or commit one failing (a test that fails because the app is wrong is not kept: its line goes to `deferred` and stays open, E17-REQ-32).

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| E17-REQ-26 NOTES-06 | Counter from 900 | 899 characters pasted in the composer; then one more typed | No `message-input-counter` at 899 (after the box holds 899 characters); it reads exactly "900/1000" at 900 | Red with `SHOW_COUNTER_AT` at 899, and at 901 |
| E17-REQ-26 NOTES-11 types | Real check, types | The real `validateImageFile` given a small JPEG, PNG, WebP, then a GIF | The three are valid; the GIF is refused with "Unsupported file format. Please select a JPEG, PNG, or WebP image." | Red with `image/gif` added to the allowed list, and with `image/webp` dropped |
| E17-REQ-26 NOTES-11 25 MB | Real check, size | A JPEG of exactly 25 * 1024 * 1024 bytes; one a byte larger | The first is valid; the second is refused with "File is too large (25.0 MB). Maximum file size is 25 MB." | Red with the limit raised, and lowered |
| E17-REQ-26 NOTES-11 no thumbnail | Refused file not attached | The composer with the real check; a GIF chosen (accept filter off) | After the real error shows as an alert: no "Selected image preview", `noteComposerImage` null | Red with the `return` after `setImageError` removed |
| E17-REQ-26 NOTES-12 shrinking | Real shrinking in a browser | A 3000x2000 PNG sent as a picture note in Chromium, the upload answered by the fake | The uploaded bytes are a JPEG (starts FF D8 FF) of 2048x1365 | Red with the 2048 limits raised, and with the output type changed |
| E17-REQ-26 NOTES-12 quality | Quality asked for | The real `compressImage` with a stand-in canvas and a 4000x3000 picture; then 3000x4000 | `toBlob` asked once for `'image/jpeg'` at `0.8`; canvas 2048x1536, then 1536x2048; no fallback | Red with the quality changed |
| E17-REQ-26 NOTES-12 uploading mark | Marked uploading | A picture send with the upload held open | The note in the thread has `sending: true, imageUploading: true`; after the upload and insert it no longer has | Red with `imageUploading: true` removed from the optimistic note |
| E17-REQ-26 NOTES-13 | Retry reuses the picture | A failed picture note (the shrink mock answers a blob that is not the file); Retry | The second upload is given the very blob kept on the note (`toBe`); the shrink was called once in all; one row lands | Red with the retry shrinking again, and with it uploading a different blob |
| E17-REQ-26 NOTES-16 vibration | Vibration on arrival | The receiving hook joined; an outsider's note, then the partner's | None after the hook has logged the drop; then `playHaptic` once with `[30], 'arrival'` | Red with the call removed, and with the call moved ahead of the drop |
| E17-REQ-26 NOTES-16 words | Button words | The list scrolled up when a note arrives | `new-message-indicator` has the text "New message" exactly | Red with the words changed |
| E17-REQ-26 NOTES-20 title | Dialog title | The remove dialog for a sent note | A heading "Remove this message?", which also names the dialog | Red with the title reworded |
| E17-REQ-26 NOTES-20 label | Button label | The same dialog | `note-remove-confirm` reads "Remove for me" exactly | Red with the label reworded |
| E17-REQ-31 | Line already covered | A Missing line an existing test covers | No test added; the existing test named in Implementation Notes | Checked at planning: none of the eleven is covered (Code Map) |
| E17-REQ-32 | App differs from the trace | A test that fails on unbroken app code | Not kept; the line goes to `deferred` and stays open | Recorded in Implementation Notes |

</intent-contract>

## Code Map

App code, read only (line numbers at `de3cee67`):

- `src/components/love-notes/MessageInput.tsx` -- `SHOW_COUNTER_AT = 900` (35), `showCounter` (220), the counter `data-testid="message-input-counter"` (263-271). `handleImageSelect` (88-115): the real check at 96, `setImageError` and `return` at 98-100, `setSelectedImage` at 108. The image error is a `role="alert"` (332-336). The preview's alt text is "Selected image preview".
- `src/services/imageCompressionService.ts` -- `validateImageFile` (135-163) reads only `file.type` and `file.size`; over 10 MB a valid file also carries a `warning`. `compressImage` (32-125): `loadImage` uses `new Image()` and `URL.createObjectURL`; `document.createElement('canvas')`, `getContext('2d')`, `drawImage`, `toBlob(cb, 'image/jpeg', opts.quality)` (72-82); any failure returns the file untouched with `fallbackUsed: true`.
- `src/config/images.ts` -- `IMAGE_COMPRESSION` 2048 / 2048 / 0.8 (16-23); `IMAGE_VALIDATION.MAX_FILE_SIZE_BYTES` 25 MB and `ALLOWED_MIME_TYPES` (29-40). The breaks for the check, the limit, the size and the quality are made here.
- `src/stores/slices/notesSlice.ts` -- picture send: the optimistic note with `imageUploading: true` (1796-1807), `compressImage` (1829), the blob kept on the note (1836-1840), `uploadCompressedBlob(imageBlob, userId)` (1843); a failed upload keeps `imageBlob` (1854). `retryFailedMessage` (1987-): uploads `failedNote.imageBlob` (2088-2090) and never calls `compressImage`.
- `src/hooks/useRealtimeMessages.ts` -- `handleNewMessage` (219-247): a dropped note logs `'[useRealtimeMessages] Dropped an unauthorized or malformed broadcast'` through `logger.debug` (231) and returns; an accepted one calls `addNote`, then `playHaptic([30], 'arrival')` (241).
- `src/components/love-notes/MessageList.tsx` -- the button `data-testid="new-message-indicator"`, `aria-label="Scroll to new message"`, visible words "New message" in a span beside an icon (519-530).
- `src/components/love-notes/NoteRemoveConfirmation.tsx` -- `role="dialog"` labelled by the `h2` "Remove this message?" (181-198); `note-remove-confirm` reads "Remove for me", or "Removing..." while removing (238-242).

Tests and helpers to build on:

- `src/components/love-notes/__tests__/MessageInput.test.tsx` (668 lines) -- mocks the picture check for the whole file; "Text Input" (122-176) pastes long text with `user.click` then `user.paste`. The counter test goes here.
- `src/components/love-notes/__tests__/loveNotesTestKit.ts` -- `jpegFile`, `textbox`, `sendButton`.
- `src/components/love-notes/__tests__/MessageInput.sendRefused.test.tsx` (60-90) -- how a composer test keeps the real check (`importOriginal`); `MessageInput.test.tsx:219-226` -- `userEvent.setup({ applyAccept: false })` to hand the input a refused type.
- `tests/unit/stores/notesSlice.sendRefused.test.ts` (1-135) -- the mocks a store test file declares, on `tests/unit/stores/notesSliceQueueFixture.ts` (`createTestStore`, `server`, `server.outcomes = ['network']`, `deferred`, `uploadCompressedBlob`, `clearStores`, `stubOnline`, `signOutLiveStores`, `A`). Every existing shrink mock hands back the file it was given, so none can tell the kept picture from the original. `notesSlice.reply.test.ts:216-232` holds an upload open; `notesSlice.sendRefused.test.ts` "Retry of a failed picture note" builds a failed picture note.
- `src/hooks/__tests__/useRealtimeMessages.messages.test.ts` (287 lines) -- `mountAndCaptureBroadcast`, `validNote`, `OUTSIDER_ID`; `beforeEach` runs `vi.resetAllMocks()`.
- `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx` (437 lines) -- "does not follow a reader who has scrolled up, and shows the New message button instead" (314-325).
- `src/components/love-notes/__tests__/NoteRemoval.test.tsx` (552 lines) -- "remove confirmation dialog" (151-), the `committed` note, `inertFallback`.
- `tests/e2e/notes/love-notes-picture-only.spec.ts` (97-150) -- a picture send in Chromium: `fakeUpload` stores the request body in the bucket at a path under the sender's folder, `attachPicture`, the wait on `notesAtPath`, `deleteNoteAndObject` in `cleanup.defer`, `dismissWelcomeSplash`, and a local `openNotes` that waits for the thread read.
- `tests/support/helpers/love-notes.ts` -- `solidPngFile(width, height, rgb)`, `attachPicture(page, file)`, `fakeUpload`, `LOVE_NOTE_IMAGES_BUCKET`, `notesAtPath`, `deleteNoteAndObject`, `composerInput`. Import by deep path, and `{ test, expect }` from `tests/support/merged-fixtures.ts`.
- `_bmad-output/test-artifacts/trace/traceability-matrix-system.md` -- the Missing lines at 365-381; each item's tests and recommended test at 4614, 4800, 4843, 4890, 5038 and 5227.

Checked at planning (E17-REQ-31): no test asserts "New message", "Remove this message?", "Remove for me", "900/1000" or a count of 899; no test of a store send reads `imageUploading`; no retry test reads the upload's argument or the shrink's call count; no hook test reads `playHaptic`; no test imports the real `validateImageFile` or `compressImage` unmocked for the type list, the 25 MB limit or the shrinking. All eleven lines need a test.

## Tasks & Acceptance

**Execution:**
- [x] `src/services/__tests__/imageCompressionService.test.ts` (new) -- the real service, unmocked. Types: a small JPEG, PNG and WebP are valid; a GIF is refused with the exact sentence. Size: a JPEG of exactly 25 * 1024 * 1024 bytes is valid, one a byte larger is refused with the exact sentence (the files hold real bytes). Quality: with `Image`, the canvas and `URL` stood in, a 4000x3000 picture asks `toBlob` once for `'image/jpeg'` at `0.8` on a 2048x1536 canvas and returns the canvas's blob with no `fallbackUsed`; 3000x4000 gives 1536x2048. -- NOTES-11 types and 25 MB, NOTES-12 quality; story 17.21 reuses this file.
- [x] `src/components/love-notes/__tests__/MessageInput.pictureCheck.test.tsx` (new) -- the composer with the real picture check (no mock of the service's `validateImageFile`): a GIF chosen with the accept filter off shows the real error as an alert, then no "Selected image preview" and `noteComposerImage` null. -- NOTES-11 no thumbnail.
- [x] `src/components/love-notes/__tests__/MessageInput.test.tsx` -- one test in "Text Input": 899 characters pasted, the box holds 899, no counter; one more typed, the counter reads `/^900\/1000$/`. -- NOTES-06.
- [x] `tests/unit/stores/notesSlice.pictureSend.test.ts` (new) -- on the queue fixture, with a shrink mock that answers a blob distinct from the file. (a) Upload held open: the thread's note is `sending: true, imageUploading: true`; released, the send settles and the confirmed note is not uploading. (b) Retry: a picture note whose insert failed keeps the shrunk blob; after `retryFailedMessage` one row has landed, the second upload's first argument is that blob by identity, and the shrink was called once in all; the same for a note whose first upload failed. -- NOTES-12 uploading mark, NOTES-13.
- [x] `src/hooks/__tests__/useRealtimeMessages.messages.test.ts` -- one test in "Message Handling" with `playHaptic` spied (keep the module's other exports): an outsider's note, the drop log seen, no vibration; then the partner's note, `addNote` called, `playHaptic` called once with `[30], 'arrival'`. -- NOTES-16 vibration, and the ticket's note that the absence check follows the hook handling the note.
- [x] `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx` -- a test (or one added assertion in the scrolled-up test, every existing check kept) that `new-message-indicator` has text `/^New message$/`. -- NOTES-16 words.
- [x] `src/components/love-notes/__tests__/NoteRemoval.test.tsx` -- two tests in "remove confirmation dialog": the heading "Remove this message?" names the dialog; `note-remove-confirm` has text `/^Remove for me$/`. -- NOTES-20.
- [x] `tests/support/helpers/love-notes.ts` -- `jpegSize(bytes)`, which reads a JPEG's width and height from its start-of-frame segment and throws on bytes that do not start FF D8 FF; move here any helper of `love-notes-picture-only.spec.ts` the new spec reuses, and import it in both. -- the browser test reads what was uploaded; story 17.21 reuses it.
- [x] `tests/e2e/notes/love-notes-picture-shrink.spec.ts` (new) -- one test: a 3000x2000 `solidPngFile` attached and sent, the upload answered by `fakeUpload`; once the row at the path exists, download the object from the bucket with the service client and assert it is a JPEG of 2048 by 1365; delete the note and the object at teardown. Routes and trackers attached before the page loads. -- NOTES-12 shrinking, the real code in a real browser.
- [x] this plan, Implementation Notes -- a table of the eleven Missing lines, each with its test (file and title), the break made (file, line, what changed), the red run's failing assertion, and the green run after the restore; after the last break, `git status --porcelain -- src` lists test files only and `git diff --stat` shows no app file. -- INV-7 and the ticket's Verify line.

**Acceptance Criteria:**
- INV-7: WHEN the app code a new test names is broken as its matrix row says, the test shall fail on its own assertion, not on a thrown stand-in or a timeout elsewhere.
- INV-1: WHEN the work is finished, `git diff --name-only <baseline>` shall list only test files, test support files and this plan.
- INV-6: No changed test file shall pass 1,000 lines or contain a fixed `setTimeout` pause.
- INV-5: WHERE an existing test gains an assertion, every assertion it had shall remain.
- E17-REQ-32: IF a new test fails on unbroken app code, THEN the build shall remove the test, add the line to `deferred` and name it in Implementation Notes.

## Implementation Notes

**What was added.** No app file changed. Four new test files, four existing test files with added tests, one helper file with two added helpers, and one spec that now imports a helper it used to define.

- `src/services/__tests__/imageCompressionService.test.ts` (new, 142 lines, 3 tests): the real service, nothing of it mocked. The shrink test stands in only `Image`, the canvas's 2D context and its `toBlob`; the canvas element itself is the unit environment's own, so the size read at `toBlob` is the size the real `compressImage` set.
- `src/components/love-notes/__tests__/MessageInput.pictureCheck.test.tsx` (new, 67 lines, 1 test): the composer with the picture service not mocked at all.
- `src/components/love-notes/__tests__/MessageInput.test.tsx` (668 to 686 lines): one test added in "Text Input"; no existing line changed.
- `tests/unit/stores/notesSlice.pictureSend.test.ts` (new, 180 lines, 2 tests, the second an `it.each` over the two ways a first send fails, so 3 cases run).
- `src/hooks/__tests__/useRealtimeMessages.messages.test.ts` (287 to 316 lines): one test added in "Message Handling", and a file-level `vi.mock` of `utils/haptics` that keeps the module's other exports and replaces `playHaptic` with a spy. The file's other tests never read the vibration, and all 8 still pass.
- `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx` (437 to 449 lines): one test added; the scrolled-up test beside it is untouched.
- `src/components/love-notes/__tests__/NoteRemoval.test.tsx` (552 to 572 lines): two tests added in "remove confirmation dialog".
- `tests/support/helpers/love-notes.ts` (255 to 303 lines): `jpegSize(bytes)` and `openNotesThread(page, interceptNetworkCall)`. The second is `love-notes-picture-only.spec.ts`'s local `openNotes`, moved here because the new spec reuses it; it has a new name because this file already exports an `openNotes(page, content)` that waits for a note's box.
- `tests/e2e/notes/love-notes-picture-only.spec.ts` (285 to 275 lines): its local `openNotes` removed, its three calls now `openNotesThread`. No assertion changed (INV-5): the helper's two checks moved with it.
- `tests/e2e/notes/love-notes-picture-shrink.spec.ts` (new, 89 lines, 1 test).

Twelve tests for the eleven lines, as planned; the retry test runs as two cases. No changed test file passes 1,000 lines (the longest is `MessageInput.test.tsx`, 686) and none adds a `setTimeout` (INV-6).

**E17-REQ-31 and E17-REQ-32.** No line was already covered (checked at planning, Code Map), so every line got a test. Every new test passes on the unbroken app, so nothing is deferred and `deferred` stays empty.

**Context file.** `traceability-matrix-system.md` is 7,212 lines (797 KB). Read: the Missing lines at 355-389 and the six items this story names, whole (4614-4653, 4800-4937, 5038-5083, 5227-5278). The rest of the file, which covers other screens, was not read.

**Red and green (INV-7).** Each break was a temporary edit of one app file (line numbers at `de3cee67`), run against the one test named in the row (`npx vitest run <file> -t <title>`, or `npx playwright test tests/e2e/notes/love-notes-picture-shrink.spec.ts --project=chromium` for the browser test), then undone with `git checkout -- <app file>` and the same test run again (the browser test's green run was one run, after its third break was undone). Every red run failed exactly the test named, on the assertion quoted; every green run passed.

| Line | Test | Break (temporary) | Red | Green |
|------|------|-------------------|-----|-------|
| NOTES-06 | `MessageInput.test.tsx` "shows no counter at 899 characters, and "900/1000" at 900" | `MessageInput.tsx:35`: `SHOW_COUNTER_AT` 900 to 899 | 1 failed: "expected `<div>` to be null" at line 161 (the counter shows at 899) | passes |
| NOTES-06 | same test | `MessageInput.tsx:35`: `SHOW_COUNTER_AT` 900 to 901 | 1 failed: "Unable to find an element by: [data-testid="message-input-counter"]" at line 166 (no counter at 900) | passes |
| NOTES-11 types | `imageCompressionService.test.ts` "accepts a JPEG, a PNG and a WebP, and refuses a GIF with the unsupported-format sentence" | `config/images.ts:37`: `'image/gif'` added to `ALLOWED_MIME_TYPES` | 1 failed: "expected { valid: true } to deeply equal { valid: false, … }" at line 59 | passes |
| NOTES-11 types | same test | `config/images.ts:37`: `'image/webp'` dropped | 1 failed: "expected { valid: false, … } to deeply equal { valid: true }" at line 55 | passes |
| NOTES-11 25 MB | `imageCompressionService.test.ts` "accepts a JPEG of exactly 25 MB and refuses one a byte larger with the too-large sentence" | `config/images.ts:31`: limit raised to `26 * 1024 * 1024` | 1 failed: "expected { valid: true, … } to deeply equal { valid: false, … }" at line 75 | passes |
| NOTES-11 25 MB | same test | `config/images.ts:31`: limit lowered to `24 * 1024 * 1024` | 1 failed: "expected false to be true" at line 72 | passes |
| NOTES-11 no thumbnail | `MessageInput.pictureCheck.test.tsx` "shows the check's own error for a GIF and attaches nothing" | `MessageInput.tsx:100`: the `return` after `setImageError` removed | 1 failed: "expected `<img>` to be null" at line 64 (the refused GIF is attached) | passes |
| NOTES-12 shrinking | `love-notes-picture-shrink.spec.ts` "[P1] uploads a 3000 by 2000 PNG as a JPEG of 2048 by 1365" | `config/images.ts:18,20`: `MAX_WIDTH` and `MAX_HEIGHT` raised to 4096 | 1 failed: `toEqual({ width: 2048, height: 1365 })` at line 87, received 3000 by 2000 | passes |
| NOTES-12 shrinking | same test | `config/images.ts:18,20`: both lowered to 1024 | 1 failed: the same assertion, received 1024 by 682 | passes |
| NOTES-12 shrinking | same test | `imageCompressionService.ts:80`: `'image/jpeg'` changed to `'image/png'` | 1 failed: "the upload starts as a JPEG does" at line 84, received 137, 80, 78 (a PNG's first bytes) | passes |
| NOTES-12 quality | `imageCompressionService.test.ts` "asks the canvas once for a JPEG at quality 0.8, on a canvas at most 2048 pixels a side" | `config/images.ts:22`: `QUALITY` 0.8 to 0.9 | 1 failed: "expected "toBlob" to be called with arguments: [ Any<Function>, 'image/jpeg', 0.8 ]" at line 112 | passes |
| NOTES-12 quality | same test | `config/images.ts:20`: `MAX_HEIGHT` alone raised to 4096 | 1 failed: the canvas sizes at line 132 (the 3000 by 4000 picture came out 2048 by 2730) | passes |
| NOTES-12 uploading mark | `notesSlice.pictureSend.test.ts` "marks the note in the thread as uploading while the upload runs, and not once it is sent" | `notesSlice.ts:1804`: `imageUploading: true` removed from the optimistic note | 1 failed: `toMatchObject({ content, sending: true, imageUploading: true })` at line 109 | passes |
| NOTES-12 uploading mark | same test | `notesSlice.ts:489`: the confirmed note's `imageUploading: false` changed to `true` | 1 failed: the confirmed note at line 119 | passes |
| NOTES-13 | `notesSlice.pictureSend.test.ts` "uploads the shrunk picture kept on a note whose insert never reached the server, and shrinks nothing again" and "… whose upload failed, …" | `notesSlice.ts:2090`: the retry shrinks again (`compressImage` on a file made from the kept blob) and uploads the result | 2 failed: "expected "vi.fn()" to be called 1 times, but got 2 times" at line 175 | both pass |
| NOTES-13 | same two cases | `notesSlice.ts:2090`: the retry uploads `new Blob([failedNote.imageBlob])` | 2 failed: "expected Blob{ type: '' } to be Blob{ type: 'image/jpeg' } // Object.is equality" at line 174 | both pass |
| NOTES-16 vibration | `useRealtimeMessages.messages.test.ts` "vibrates once when the partner's note arrives, and not for a note it drops" | `useRealtimeMessages.ts:241`: the `playHaptic` call removed | 1 failed: "expected "vi.fn()" to be called 1 times, but got 0 times" at line 227 | passes |
| NOTES-16 vibration | same test | `useRealtimeMessages.ts:230-241`: the call moved ahead of the drop | 1 failed: "expected "vi.fn()" to not be called at all, but actually been called 1 times" at line 221 | passes |
| NOTES-16 words | `MessageList.olderPages.test.tsx` "labels the button a scrolled-up reader gets "New message"" | `MessageList.tsx:528`: the words changed to "New note" | 1 failed: `toHaveTextContent(/^New message$/)` at line 336 | passes |
| NOTES-20 title | `NoteRemoval.test.tsx` "is titled "Remove this message?", and the title names the dialog" | `NoteRemoveConfirmation.tsx:197`: the title changed to "Delete this message?" | 1 failed: `toHaveTextContent(/^Remove this message\?$/)` at line 170 | passes |
| NOTES-20 title | same test | `NoteRemoveConfirmation.tsx:184`: `aria-labelledby` removed | 1 failed: `toHaveAccessibleName('Remove this message?')` at line 173 | passes |
| NOTES-20 label | `NoteRemoval.test.tsx` "labels the confirming button "Remove for me"" | `NoteRemoveConfirmation.tsx:242`: the label changed to "Remove" | 1 failed: `toHaveTextContent(/^Remove for me$/)` at line 181 | passes |

Four of these rows go beyond the matrix, so that each assertion of a two-part test is seen to fail on its own: the lowered size limit in the browser, `MAX_HEIGHT` alone in the unit shrink test, the confirmed note left marked uploading, and the dialog's `aria-labelledby`. The break in `imageCompressionService.ts` (line 80) was temporary like the rest: the plan's Never forbids changing that file in the result, and the output type lives nowhere else.

After the last restore, `git status --porcelain -- src` lists only files under `__tests__`, `git diff --stat` shows the six changed test and support files and no app file, and `git diff --name-only de3cee67 -- src ':!src/**/__tests__/**'` prints nothing (INV-1).

**The browser test's failed runs left nothing behind.** In all three red runs the teardown deleted the note and the stored picture: each run's row audit printed "no leftover rows".

**Verification run, after the last edit to a test file.**

- `npx vitest run src/components/love-notes src/hooks/__tests__ src/services/__tests__ tests/unit/stores`: 145 files, 2,561 tests passed.
- `npx playwright test tests/e2e/notes --project=chromium`: 103 passed (2.5 minutes, 4 workers), row audit clean.
- `npm run typecheck`: exit 0. `npm run lint`: exit 0. `npm run test:unit`: 349 files, 6,567 tests passed.

**Not done, for the reviewer to weigh.** `jpegSize` has no unit test of its own. The browser test read three different sizes through it (2048 by 1365, 3000 by 2000, 1024 by 682), which exercises its frame reading; its two throwing branches (bytes that are not a JPEG, a JPEG with no frame) are never run, because the spec asserts the first three bytes before it calls the helper.

**Review patch, 2026-12-04.** Five fixes from the review, applied by the same builder; no app file changed.

- `NoteRemoval.test.tsx` (581 lines): the title test no longer asserts the dialog's accessible name, a screen-reader check this plan's Never and AGENTS.md rule out; it is now titled `is titled "Remove this message?"` and keeps the heading assertion. The two added renders are wrapped one prop per line, within 100 columns.
- `notesSlice.pictureSend.test.ts`: after the send settles, the uploading-mark test waits for the saved copy (`vi.waitFor` on the fixture's `copyIds`), so the send's unawaited copy write has finished before the test ends.
- `jpegSize` moved unchanged from `tests/support/helpers/love-notes.ts` (now 271 lines, holding `openNotesThread` only of the two added helpers) to a new `tests/support/helpers/jpeg.ts` (40 lines), which imports nothing of Playwright so a unit test can load it; the shrink spec imports it from there. New `tests/unit/helpers/jpeg.test.ts` (63 lines, 4 tests on hand-built bytes): a JPEG with one segment before its frame, whose data holds a decoy 1 by 1 frame, gives 2048 by 1365; and each of the three throws gives its message. The builder broke `jpegSize` four ways (the length walk, the not-a-JPEG check, the marker check, the scan stop); each break failed its test, and the file was restored.
- `imageCompressionService.test.ts`: the header comment names `URL.createObjectURL` and `URL.revokeObjectURL` among what is stood in.

**Breaks repeated by the main session, 2026-12-04, after the review patch.** Each a temporary edit of one app file, the named test file run, then `git checkout -- <file>`; afterwards `git diff --name-only de3cee67 -- src ':!src/**/__tests__/**'` printed nothing.

| Break | Test | Result |
|-------|------|--------|
| `MessageInput.tsx`: `SHOW_COUNTER_AT` 901 | `MessageInput.test.tsx` "shows no counter at 899 characters, and "900/1000" at 900" | 1 failed |
| `useRealtimeMessages.ts`: the `playHaptic([30], 'arrival')` line deleted | `useRealtimeMessages.messages.test.ts` "vibrates once when the partner's note arrives, and not for a note it drops" | 1 failed: "expected "vi.fn()" to be called 1 times, but got 0 times" |
| `config/images.ts`: `QUALITY` 0.9 and the size limit 26 MB, together | `imageCompressionService.test.ts`, whole file | 2 failed (the 25 MB test and the quality test), the types test passed |
| `notesSlice.ts`: `imageUploading: true` removed at 1804, and the retry uploading `new Blob([failedNote.imageBlob])`, together | `notesSlice.pictureSend.test.ts`, whole file | 3 failed (the uploading-mark test and both retry cases) |

## Plan Change Log

## Review Triage Log

### 2026-12-04 — Review pass
- verdicts: 6 findings — high 0, medium 0, low 5, false 1, maybe-false 0
- findings:
  - `[low]` `[patch]` The dialog title test asserts the dialog's accessible name (`toHaveAccessibleName`), a screen-reader check this plan's Never forbids (`NoteRemoval.test.tsx`) — real: the assertion pins `aria-labelledby`, which only assistive technology reads, and AGENTS.md keeps screen-reader acceptance checks out of plans; the ticket asks only for the title's words. This plan's own matrix row asked for it ("which also names the dialog") against its Never; the Never and AGENTS.md settle it one way, so it is patched, not re-planned. The assertion and that half of the test's title are removed, the heading assertion stays, and the superseded matrix clause and red-run row are recorded under Corrections.
  - `[low]` `[patch]` `jpegSize` is a shared helper with three branches no test runs, and the gap was recorded only in the plan (`tests/support/helpers/love-notes.ts`) — real: the shrink spec checks the first three bytes before calling it, so the throws never ran, and story 17.21 reuses the helper. Moved unchanged to `tests/support/helpers/jpeg.ts` (the old file's Playwright imports keep a unit test from loading it) and covered by `tests/unit/helpers/jpeg.test.ts`: the walk over a segment before the frame, and each of the three throws. Each of four breaks of the helper failed its test. No ledger entry is needed now that the gap is closed.
  - `[low]` `[patch]` The uploading-mark test ends while the send's unawaited copy write may still be running (`notesSlice.pictureSend.test.ts`) — real: `sendNote` starts `void saveNotesCopy(...)` (`notesSlice.ts:1932`), which logs on failure, and AGENTS.md's pitfall asks a test that starts such work to wait for it. The test now waits for the saved copy with `vi.waitFor` on `copyIds`. The wait adds no exposure: the plan names none, and it runs after the send has settled. The same pattern in the untouched `notesSlice.reply.test.ts:216` is pre-existing, has no open ledger entry (searched for `saveNotesCopy`, `fire-and-forget`, `EnvironmentTeardown`), and is added to `deferred`.
  - `[low]` `[patch]` Two added lines run to about 126 columns (`NoteRemoval.test.tsx`, the one-line renders) — real: AGENTS.md has agents wrap by hand at 100 columns. Both renders are wrapped one prop per line, as the next test in the block is; the older line they copied is left as it was.
  - `[low]` `[patch]` The shrink test's header says only three things are stood in, but the test also stubs `URL.createObjectURL` and `URL.revokeObjectURL` (`imageCompressionService.test.ts`) — real, a wrong comment: the header now names them. The same statement in this plan's Implementation Notes is corrected under Corrections.
  - `[false]` `[reject]` The plan's red and green runs and pass counts are unverified, and three of its app line numbers are a line or two off — the reviewer worked by inspection and ran nothing, which is its brief, not a defect. The line numbers are right at `de3cee67`: `grep -n` gives `notesSlice.ts:489` for the confirmed note's `imageUploading: false`, `MessageList.tsx:528` for "New message", and `NoteRemoveConfirmation.tsx:184`, `197` and `242` for `aria-labelledby`, the title and the label. The main session ran every Verification command green before and after the patch, and repeated six of the breaks itself (Implementation Notes).
- Checked by the main session, as this project's review rules ask: the diff adds no `eslint-disable` comment and no fixed pause; it rewrites or removes no existing assertion (the `openNotes` helper of `love-notes-picture-only.spec.ts` moved to `openNotesThread` with both of its checks, and its three calls were renamed); the plan names no exposure or race, and the one patch that changes timing adds a wait after a settled send.

## Design Notes

New files where the existing one mocks what the test must run for real (the picture check in `MessageInput.test.tsx`; a shrink mock that returns the file in every store test file); otherwise the test goes beside its nearest sibling.

The browser test reads the picture the fake stored, not the request: `fakeUpload` already writes the request body to the bucket unchanged, so the stored object is the app's output byte for byte, and no helper changes. The expected size is exact (2048 by 1365, since 2000 * 2048 / 3000 rounds down to 1365), so both a raised limit and a lowered one fail.

The stand-in canvas test stands in only what the unit environment lacks (`Image` decoding, a 2D context, `toBlob`); the size arithmetic, the type and the quality come from the real `compressImage`.

Where a test has two sides (accept and refuse, show and hide, call and no call), a break is made for each side, so each assertion is seen to fail.

## Verification

**Commands:**
- `npx vitest run src/components/love-notes src/hooks/__tests__ src/services/__tests__ tests/unit/stores` -- expected: all pass
- `npx playwright test tests/e2e/notes --project=chromium` -- expected: all pass (local Supabase running)
- `npm run typecheck`, `npm run lint`, `npm run test:unit` -- expected: clean
- `git diff --name-only <baseline> -- src ':!src/**/__tests__/**'` -- expected: no output

## Corrections

- 2026-12-04: the matrix row "NOTES-20 title" says the heading "also names the dialog", and the red-run table has a row for `NoteRemoveConfirmation.tsx:184` (`aria-labelledby` removed) failing `toHaveAccessibleName` at line 173. That assertion was removed in review as a screen-reader check; the title test is now `is titled "Remove this message?"` and asserts the heading's words only, so that clause and that row no longer apply. The title row's break ("Delete this message?") still fails the test, now at the heading assertion in the renamed test.
- 2026-12-04: Implementation Notes say `tests/support/helpers/love-notes.ts` went from 255 to 303 lines and holds `jpegSize`. It is 271 lines; `jpegSize` is in `tests/support/helpers/jpeg.ts`.
- 2026-12-04: Implementation Notes say `jpegSize` has no unit test of its own. It has `tests/unit/helpers/jpeg.test.ts` (4 tests).
- 2026-12-04: Implementation Notes say the shrink test stands in only `Image`, the canvas's 2D context and its `toBlob`. It also stands in `URL.createObjectURL` and `URL.revokeObjectURL`.
- 2026-12-04: Implementation Notes say `NoteRemoval.test.tsx` went from 552 to 572 lines. It is 581 lines after the review patch.

## Auto Run Result

Status: built

**Summary.** The eleven Love Notes behaviours the whole-app trace of 2026-12-03 listed as proven by no test (its Missing lines under NOTES-06, NOTES-11, NOTES-12, NOTES-13, NOTES-16 and NOTES-20) each have a test now: twelve tests for the eleven lines, since the real shrinking has a browser test for the size and type and a unit test for the quality. Each was seen to fail with its behaviour broken and pass with the app code restored. No app file changed. No line was already covered (E17-REQ-31) and the app differs from the trace in none of them (E17-REQ-32).

**The eleven lines and their tests.**

| Trace line | Test |
|------------|------|
| NOTES-06, the counter starts at 900 | `MessageInput.test.tsx` "shows no counter at 899 characters, and "900/1000" at 900" |
| NOTES-11, the real check refuses other types | `imageCompressionService.test.ts` "accepts a JPEG, a PNG and a WebP, and refuses a GIF with the unsupported-format sentence" |
| NOTES-11, the 25 MB limit | `imageCompressionService.test.ts` "accepts a JPEG of exactly 25 MB and refuses one a byte larger with the too-large sentence" |
| NOTES-11, a refused file leaves no thumbnail | `MessageInput.pictureCheck.test.tsx` "shows the check's own error for a GIF and attaches nothing" |
| NOTES-12, the real shrinking | `love-notes-picture-shrink.spec.ts` "[P1] uploads a 3000 by 2000 PNG as a JPEG of 2048 by 1365" (size and type, in Chromium) and `imageCompressionService.test.ts` "asks the canvas once for a JPEG at quality 0.8, on a canvas at most 2048 pixels a side" (quality) |
| NOTES-12, the note is marked uploading | `notesSlice.pictureSend.test.ts` "marks the note in the thread as uploading while the upload runs, and not once it is sent" |
| NOTES-13, Retry reuses the shrunk picture | `notesSlice.pictureSend.test.ts` "uploads the shrunk picture kept on a note whose … , and shrinks nothing again" (two cases: the insert never reached the server; the upload failed) |
| NOTES-16, the vibration | `useRealtimeMessages.messages.test.ts` "vibrates once when the partner's note arrives, and not for a note it drops" |
| NOTES-16, "New message" | `MessageList.olderPages.test.tsx` "labels the button a scrolled-up reader gets "New message"" |
| NOTES-20, the title | `NoteRemoval.test.tsx` "is titled "Remove this message?"" |
| NOTES-20, "Remove for me" | `NoteRemoval.test.tsx` "labels the confirming button "Remove for me"" |

The red and green run of each is in the table under Implementation Notes (read with the first Corrections line).

**Files changed.**
- `src/services/__tests__/imageCompressionService.test.ts` (new, 3 tests) -- the real picture check and the real shrinking's size, type and quality.
- `src/components/love-notes/__tests__/MessageInput.pictureCheck.test.tsx` (new, 1 test) -- the composer with the real check: a refused file is not attached.
- `src/components/love-notes/__tests__/MessageInput.test.tsx` -- one test: the counter's start.
- `tests/unit/stores/notesSlice.pictureSend.test.ts` (new, 2 tests, 3 cases) -- the uploading mark; Retry uploads the kept picture and shrinks nothing again.
- `src/hooks/__tests__/useRealtimeMessages.messages.test.ts` -- one test and a spy on `playHaptic`: the vibration.
- `src/components/love-notes/__tests__/MessageList.olderPages.test.tsx` -- one test: the button's words.
- `src/components/love-notes/__tests__/NoteRemoval.test.tsx` -- two tests: the dialog's title and its button's label.
- `tests/e2e/notes/love-notes-picture-shrink.spec.ts` (new, 1 test) -- the real shrinking in Chromium.
- `tests/support/helpers/jpeg.ts` (new) -- `jpegSize`, a JPEG's width and height from its bytes; `tests/unit/helpers/jpeg.test.ts` (new, 4 tests) -- its unit tests.
- `tests/support/helpers/love-notes.ts` -- `openNotesThread`, moved from `love-notes-picture-only.spec.ts`; `tests/e2e/notes/love-notes-picture-only.spec.ts` -- imports it, no assertion changed.
- this plan.

**Review (quick, one pass): 6 findings.**
- Patched, 5 (all low; high 0, medium 0): a screen-reader assertion removed from the title test; unit tests for `jpegSize`, moved to its own module; the uploading-mark test waits for the send's copy write; two long lines wrapped; a test header comment corrected.
- Deferred, 1 (low, pre-existing, in `deferred`): `notesSlice.reply.test.ts` ends a successful picture send without waiting for its copy write, the pattern the review fixed in this story's own test.
- Rejected, 1 (false): "the plan's runs are unverified and three line numbers are off". The reviewer ran nothing by its brief; the line numbers match `grep -n` at `de3cee67`; the main session ran every command and repeated six breaks.
- Follow-up review recommended: false (no high and no medium entry patched).

**Verification, run by the main session after the review patch.**
- `npx vitest run src/components/love-notes src/hooks/__tests__ src/services/__tests__ tests/unit/stores`: 145 files, 2,561 tests passed.
- `npm run test:unit`: 350 files, 6,571 tests passed. `npm run typecheck`: exit 0. `npm run lint`: exit 0.
- `npx playwright test tests/e2e/notes --project=chromium`: 103 passed, row audit clean.
- `git diff --name-only de3cee67 -- src ':!src/**/__tests__/**'`: no output, before and after the main session's own breaks (INV-1).
- Six breaks repeated by the main session in four runs, each red on its test and restored (Implementation Notes).
- Matrix audit: every matrix row has a test that ran and passed in the runs above.
- Sizes (INV-6): the longest changed test file is `MessageInput.test.tsx` at 686 lines; the diff adds no `setTimeout` and no `eslint-disable`.

**Residual risks.**
- The deferred item above.
- The browser test proves the size and type of what Chromium uploads; the 0.8 quality is proven only as the value asked of a stand-in canvas, since a stored JPEG does not carry it (the ticket's Notes say the same).
