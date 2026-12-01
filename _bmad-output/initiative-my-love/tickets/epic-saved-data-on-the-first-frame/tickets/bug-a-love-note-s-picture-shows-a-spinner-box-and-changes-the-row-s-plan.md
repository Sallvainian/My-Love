---
title: "A saved love-note picture shows at its final size on the note's first frame"
type: bugfix
ticket: '2'
created: '2026-12-01'
status: done
baseline_revision: 'bccad33716bbba9c040b8fa9950cc58b5b6f7dd6'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
followup_review_recommended: false
context: []
warnings: [oversized]
closes_deferred: [DW-619]
deferred:
  - summary: >-
      Start-up loads every saved love-note picture into memory and holds them all for the session, with no cap or eviction.
    evidence: |-
      Found in story 15.2's review. `applySavedNotes` holds every picture in the `love-notes` copy, which keeps the whole confirmed thread (older pages included, `saveNotesCopy`); `heldImages.ts` never evicts before sign-out, and each entry keeps a blob URL and a loaded `HTMLImageElement` (pictures up to 2048 px). Start-up waits for the loads, bounded at 2 s (`HOLD_TIMEOUT_MS`). A row that fetched its picture itself makes a second URL for the same blob. Rare: it matters only for a thread with hundreds of saved pictures; for tens it costs milliseconds. A fix (hold only the newest page at start-up and the rest as their page draws, or an LRU cap) is more than a direct correction.
    location: >-
      src/services/heldImages.ts; src/stores/slices/notesSlice.ts (applySavedNotes, holdPicturesOf)
    severity: low
  - summary: >-
      A removed note's picture can be held again, until sign-out, when a page's picture read was already running as the removal confirmed.
    evidence: |-
      Found in story 15.2's review. `removeNote` calls `releaseImages` then `deleteCachedImages`; a `holdSavedImages` started by `fetchNotes` or `fetchOlderNotes` that read the blob before the delete checks only `isCurrent()` and holds it again. The note is filtered out by `notesPendingRemoval`, so the picture is never shown; the leak is one blob URL until sign-out. Rare: it needs a removal confirmed during a page's picture read. The fix needs a removal guard in the hold, more than a direct correction.
    location: >-
      src/services/heldImages.ts (holdSavedImages); src/stores/slices/notesSlice.ts (removeNote)
    severity: low
---

<intent-contract>

## Intent

**Problem:** Every time a picture note's row is drawn (scrolled into range, Love Notes opened from the dock or by Back, a reload, the stand-in), `LoveNoteMessage` starts with no image, shows the 192 px spinner box, reads the blob from the image cache (IndexedDB) and makes a fresh blob URL, which the `<img>` then loads asynchronously, so the row changes height when the picture lands.

**Approach:** Keep each saved picture loaded in memory for the session, one blob URL per account and storage path, with a loaded `HTMLImageElement` holding it (new `src/services/heldImages.ts`). Probed on 2026-12-01 in Playwright Chromium and WebKit: an `<img>` given a blob URL that an `Image` already loaded is `complete` with its natural size synchronously at insertion (lazy or not); a fresh URL is not. So the store loads the pictures of saved notes before those notes enter the thread (start-up's `showSavedNotes`, a server page, an older page), and a row starts with the held URL: picture at final size in its first frame, no spinner box.

## Boundaries & Constraints

**Always:** Entries are keyed by `userId` and storage path; a row only reads the signed-in `userId`'s entries, and holds a picture only after its existing `ownsSession()` check. Every held URL is revoked and forgotten on sign-out/account switch (`discardAccountState`) and when `removeNote` deletes the note's cached image. Loading saved pictures never throws and never blocks longer than a bounded timeout per batch (2 s), so start-up cannot hang on a bad blob. A picture not in the image cache keeps today's path: loading box, download, cache write, signed-URL fallback, error box, `onError` retry.

**Never:** Photos' tiles (`usePhotoImage.ts`, `photoImageCache.ts`) — story 15.4 covers them; do not wire Photos to the new module. Do not change where Back lands (`notesPlaceGen`, `keepNoteThreadPlace`, `restoreStateFrom`), the notes' fade or names (backlog bug 9), the uploading overlay, the optimistic preview path or `FullScreenImageViewer`. No new IndexedDB store or localStorage key. No fixed or guessed image box size.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Saved, held | row mounts, entry held for (userId, path) | first render: `<img src=heldUrl>`, no loading box; effect does no read/download | none |
| Saved, not yet held | row mounts before any hold (e.g. a note just arrived) | loading box, cache read, hold, show (today's order) | read failure → download, as today |
| Not saved | cache miss | loading box until download lands, then cached, held, shown | download fails → signed URL → error box, as today |
| Sign-out / switch | entries held for old account | all revoked and dropped; a late hold for the old session is never made (ownsSession) | none |
| Bad blob | cached blob fails to load in the warm | not awaited past the timeout; entry dropped and revoked on `error` | row falls back as today |
| jsdom / no image loading | `Image` never fires `load` | warm resolves after the timeout; never throws | logged at debug only |

</intent-contract>

## Code Map

- `src/components/love-notes/LoveNoteMessage.tsx:106-272` -- image state starts `null`/`false`; effect reads `readCachedImage`, `showBlob` makes a per-row blob URL revoked on unmount. Change: initial `imageUrl` = held URL; initial `imageLoading` = server image and not held; effect returns early when held; cache hit and download both go through `holdImage` instead of a row-owned URL (no revoke on unmount: the module owns it). `<img>` for a held URL: `decoding="sync"`, no `loading="lazy"`. `drawOnly` doc (lines 57-63) updated: a held picture shows; a cache hit is held.
- `src/services/imageCache.ts` -- IDB blobs; unchanged except the header's "A Blob handed to createObjectURL ... revoked by its consumer" rule, which must name `heldImages.ts` as the owner for love-note pictures.
- `src/stores/slices/notesSlice.ts` -- `applySavedNotes` (~776): hold the saved notes' pictures before its `set`. `fetchNotes` server page (~1352 `set`): hold the page's pictures before `set`. `fetchOlderNotes` (~1440 `readPageReplyDays`): hold the page's pictures in parallel with it, before the page joins (same reason as DW-577). `removeNote` (~2263 `deleteCachedImages`): also release that path. Header line 75-77 (images cached by `LoveNoteMessage`) updated.
- `src/stores/slices/settingsSlice.ts:~141` -- `initializeApp` already awaits `showSavedNotes`; no change needed if the hold is inside `applySavedNotes`.
- `src/stores/slices/authSlice.ts:376` `discardAccountState` -- call `releaseAllImages()` beside `revokePreviewUrlsFromNotes`.
- `tests/support/helpers/first-frames.ts` -- frame recorder; extend `FrameNote` with `height` and `picture` (`'shown'` when the note's `<img>` is `complete && naturalWidth > 0`, `'loading'` / `'error'` for the boxes, `'pending'` for an `<img>` not yet loaded, `null` for no picture), and add `expectPicturesShownAtOnce`.
- `tests/support/helpers/love-notes-thread.ts` `seedThread`/`Seed.imagePath`, `forgetSavedThread`, `threadScroller`; `tests/support/helpers/love-notes.ts` `PNG_BYTES`, `LOVE_NOTE_IMAGES_BUCKET`, `tapBox`, `boxOn`; `tests/support/helpers/indexed-db.ts` `imageCached`; `abort-reads.ts`, `offline.ts` `goOffline`; `reads.ts` `LOVE_NOTES_READ` -- reuse, do not copy.
- `tests/e2e/notes/love-notes-first-frame.spec.ts` -- the model for fixture, `saveThread`, `homeShown`, `firstFrameShot`, `openingSettled` and each way in (dock, Back, reload, aborted reads then offline). A helper the new spec needs from it moves to `tests/support/helpers/` and both import it.
- `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx:514` -- "releases the cached picture when the note unmounts": the URL is now the module's, so this becomes "keeps the held picture when the note unmounts" plus a sign-out release test; state the reason in the commit.

## Tasks & Acceptance

**Execution:**
- [x] `tests/e2e/notes/love-notes-saved-pictures.spec.ts` -- write first, run on the baseline and watch each check fail. Fixture as in the first-frame spec: today and three days ago both picked; 60 notes, newest page 10-59; picture notes (PNG uploaded to `love-notes-images` under the sender's folder, deleted at teardown) at 4 (older page), 20 (scrolled into view) and 55 (just above the reply at 56, on screen at open); replies at 56 (today) and 57 (three days ago). Prime: open `/notes`, scroll to the top so the older page lands, wait until all three paths are `imageCached` and the copy holds the older page. Ways, each recorded frame by frame with `expectPicturesShownAtOnce` and a `page.screenshot` into `testInfo.outputPath` as the first picture shows: scroll up through 20 and 4 and back down; dock (first since load, and again later); Back from Daily and from Past questions (reply 56 still unmoved: `expectNotesShownAtOnce` too); reload online; reload with thread and Storage reads aborted, then offline, then scroll offline; and an older page from the server (`forgetSavedThread`, reload, scroll to the top: picture 4 shows at once). Criterion 2: a picture note seeded after priming shows `love-note-image-loading` while its Storage GET is held, then the picture; with Storage GET and signing aborted it ends on `love-note-image-error` -- AC 1, 2, 3
- [x] `tests/support/helpers/first-frames.ts` -- `height` and `picture` per note; `expectPicturesShownAtOnce(recording, { pictures, reload? })`: from the first counted frame, every picture note in view (stand-in included) is `'shown'` and keeps the height it had in the first frame it appeared in (±1 px); each named picture is seen at least once -- the check the spec uses
- [x] `src/services/heldImages.ts` -- `heldImageUrl(userId, path)`, `holdImage(userId, path, blob)` (one URL per key; keeps a loading `Image`; returns `{ url, loaded }`), `holdSavedImages(userId, paths, isCurrent)` (cache reads for unheld paths, `isCurrent()` re-checked before each hold, awaits `loaded` under one 2 s timeout, never throws), `releaseImages(userId, paths)`, `releaseAllImages()` -- the fix's core
- [x] `src/services/__tests__/heldImages.test.ts` -- one URL per key, accounts kept apart, release revokes, `isCurrent()` false holds nothing, a cache read that throws or a missing function is swallowed, timeout resolves with a stubbed never-loading `Image` -- I/O matrix
- [x] `src/components/love-notes/LoveNoteMessage.tsx` -- as in Code Map -- the row draws held pictures on its first render
- [x] `src/components/love-notes/__tests__/LoveNoteMessage.test.tsx` -- held picture: `<img>` on first render and no loading box, no cache read; unheld: loading box first (today's tests kept); the unmount-revoke test rewritten as above -- row behaviour
- [x] `src/stores/slices/notesSlice.ts` -- holds in `applySavedNotes`, `fetchNotes`, `fetchOlderNotes`; release in `removeNote`; header -- pictures held before their notes enter the thread
- [x] `tests/unit/stores/notesSlice.heldImages.test.ts` (new) -- `showSavedNotes` and an older page hold their pictures before the notes are set; `removeNote` releases -- store order
- [x] `src/stores/slices/authSlice.ts` + `tests/unit/stores/signOutClearsAccountState.test.ts` -- `releaseAllImages()` in `discardAccountState`; a test that sign-out revokes held URLs -- account scoping
- [x] `src/services/imageCache.ts` header -- the revoke rule names `heldImages.ts` -- doc accuracy

**Acceptance Criteria:**
- Given picture notes whose images are saved on the device, when they come into view by scrolling (loaded notes and an older page), by the dock (first time and later), by Back from Daily and from Past questions, and by a reload online and with reads aborted then offline, then every frame with a picture note on screen shows its picture loaded, no spinner box, and the row's height never changes once drawn.
- Given a picture note whose image is not saved, when it comes into view online, then it shows the loading box until the download lands, and the error box when download and signed URL both fail.
- Given the new Playwright checks, when run on the baseline, then each fails; with the fix each passes, and each way in saved a first-frame screenshot.
- Given `love-notes-first-frame.spec.ts`, `love-notes-back-to-reply.spec.ts`, `love-notes-place-keeping.spec.ts`, `love-notes-row-heights.spec.ts` and `tests/e2e/offline/love-notes-offline-copy.spec.ts`, when run, then all pass.

## Implementation Notes

- 2026-12-01: Probe before planning (Playwright Chromium and WebKit): an `<img>` given a blob URL an `Image` already loaded is `complete` with its natural size at insertion, lazy or not; a fresh URL is not. The fix rests on that.
- Files: `src/services/heldImages.ts` (new), `src/components/love-notes/LoveNoteMessage.tsx`, `src/stores/slices/notesSlice.ts` (`holdPicturesOf` before the saved copy, a server page and an older page enter the thread; `releaseImages` in `removeNote`), `src/stores/slices/authSlice.ts` (`releaseAllImages` in `discardAccountState`), `src/services/imageCache.ts` header; tests `src/services/__tests__/heldImages.test.ts`, `src/components/love-notes/__tests__/LoveNoteMessage.heldImage.test.tsx`, `tests/unit/stores/notesSlice.heldImages.test.ts`, `tests/unit/stores/signOutClearsAccountState.test.ts`, `tests/e2e/notes/love-notes-saved-pictures.spec.ts`, `tests/support/helpers/first-frames.ts` (`height`, `picture`, `expectPicturesShownAtOnce`), `tests/support/helpers/love-notes-first-frame.ts` (the first-frame spec's fixture and steps, moved so both specs import them).
- Deviation: a row that fetched its picture itself (cache read or download) still shows it through a URL of its own, lazy, revoked on unmount, and also holds the blob for later rows. Showing the module's URL there made the picture complete inside the row's own commit, and `love-notes-place-keeping.spec.ts` "a picture loading at the bottom keeps the newest note in view" failed (the thread did not follow the growth). Only a row that starts on a held picture uses the module's URL, with `decoding="sync"` and no lazy load.
- Deviation: the new spec runs at 1280x1200; at the default 1280x720 picture 55 is not wholly on screen at open.
- Test rewrite: `LoveNoteMessage.test.tsx`'s "releases the cached picture when the note unmounts" moved to `LoveNoteMessage.heldImage.test.tsx` as "revokes its own URL when the note unmounts, and keeps the held picture": it still checks the row's own URL is revoked on unmount, and adds that the held one is not (moved because the original file would pass 1,000 lines). Nothing it checked was dropped.
- The aborted-reads reload aborts the thread read only, not Storage: held pictures come from the image cache, so no Storage request is made.
- Baseline check: with the three source files reverted the new spec fails 8 of 10 (loading box, no picture, a row growing from 61 to 317 px); the 2 criterion-2 tests pass on both, as they guard unchanged behaviour.

## Plan Change Log

## Review Triage Log

### 2026-12-01 — Review pass
- verdicts: 8 findings — high 0, medium 0, low 7, false 1, maybe-false 0
- findings:
  - `false` `reject` AC 3 unmet: the two criterion-2 tests pass on the baseline — the ticket's fail-first clause ("each of those checks fails on the current code") covers the per-way checks of criterion 1; criterion 2 requires today's behaviour, which no test can show failing on today's code. All 8 criterion-1 tests fail with the source reverted (rerun in this session).
  - `low` `patch` `signOutClearsAccountState.test.ts` (1,172 lines at baseline) grew to 1,220, against the 1,000-line rule — the two new tests moved to `tests/unit/stores/signOutReleasesHeldImages.test.ts`; the old file is back to its baseline content.
  - `low` `patch` `imageCache.ts` header said a row never revokes a love-note picture URL, but a row that fetched its picture still revokes its own — reworded to say both.
  - `low` `defer` Start-up holds every saved picture with no cap or eviction — real but bounded (2 s timeout, milliseconds for tens of pictures); met only with hundreds of saved pictures; the fix is a cap or staged holding, more than a direct correction. Filed under `deferred`.
  - `low` `defer` A removed note's picture can be re-held by a picture read already running — real race, one never-shown URL leaked until sign-out; needs a guard. Filed under `deferred`.
  - `low` `patch` A row test named "(sign-out)" calls `releaseAllImages()` directly — renamed to "a picture a row held is revoked and forgotten by releaseAllImages"; body unchanged (sign-out itself is covered in `signOutReleasesHeldImages.test.ts`).
  - `low` `patch` New test files' indentation and lines over 100 columns — fixed by hand; no line over 100 columns remains in the new files.
  - `low` `patch` `uploadPicture` duplicated `love-notes-offline-copy.spec.ts`'s local `seedPartnerImage` — moved to `tests/support/helpers/love-notes.ts`; the first-frame helper, the saved-pictures spec and the offline spec import it; the offline spec's local upload, delete, bucket and PNG copies removed.

## Design Notes

Why a held `Image` and not just a held URL: the browser's "list of available images" is what makes a re-inserted `<img>` complete synchronously; holding a loaded `HTMLImageElement` keeps that resource alive after every row using it has unmounted.

```ts
// LoveNoteMessage, first render
const held = userId && message.image_url && !message.imagePreviewUrl
  ? heldImageUrl(userId, message.image_url) : null;
const [imageUrl, setImageUrl] = useState<string | null>(held);
const [imageLoading, setImageLoading] = useState(!!message.image_url && !message.imagePreviewUrl && !held);
```

Pictures are held before notes are `set` (not after) so the rows never draw first; a held path is skipped synchronously, so repeat holds cost nothing. The start-up cost is one IndexedDB read and one image load per saved picture, in parallel, already inside the start-up screen the boundary leaves out. DW-619 (pictures above the restored reply growing on Back) is closed by the Back tests with picture 55 directly above reply 56.

## Verification

**Commands:**
- `npx playwright test tests/e2e/notes/love-notes-saved-pictures.spec.ts` -- expected: pass; each check failed on the baseline first
- `npx playwright test tests/e2e/notes/love-notes-first-frame.spec.ts tests/e2e/notes/love-notes-back-to-reply.spec.ts tests/e2e/notes/love-notes-place-keeping.spec.ts tests/e2e/notes/love-notes-row-heights.spec.ts tests/e2e/notes/love-notes-picture-only.spec.ts tests/e2e/offline/love-notes-offline-copy.spec.ts` -- expected: pass
- `npm run typecheck && npm run lint && npm run test:unit` -- expected: pass

**Manual checks (if no CLI):**
- Open every first-frame screenshot the new spec saved under `test-results/` and confirm each picture note shows its picture, no spinner box.

## Auto Run Result

Status: built

**Summary:** A love note's saved picture now shows loaded, at its final size, in every frame its note is on screen: no spinner box and no height change, whether the note is scrolled into view, Love Notes is opened from the dock or by Back, or the app reloads, online or offline. Each saved picture is kept loaded in memory for the session (`heldImages.ts`, one blob URL per account and path), and the store loads the pictures of saved notes, a server page and an older page before those notes enter the thread; a row that starts on a held picture draws it complete at once. Pictures not saved on the device keep today's loading box, download, signed-URL fallback and error box. Held pictures are released on sign-out, account switch and note removal. Closes DW-619 (pictures above a restored reply growing on Back).

**Files changed:**
- `src/services/heldImages.ts` — new: pictures held loaded in memory per account and path.
- `src/components/love-notes/LoveNoteMessage.tsx` — a row starts on a held picture (no loading box, `decoding="sync"`); a fetched picture is also held for later rows.
- `src/stores/slices/notesSlice.ts` — pictures held before saved notes, a server page and an older page join the thread; released on `removeNote`.
- `src/stores/slices/authSlice.ts` — `releaseAllImages()` in `discardAccountState`.
- `src/services/imageCache.ts` — header: URL ownership.
- `tests/e2e/notes/love-notes-saved-pictures.spec.ts` — new: every way in, frame by frame, with first-picture screenshots; criterion 2.
- `tests/support/helpers/first-frames.ts` — per-note height and picture state; `expectPicturesShownAtOnce`.
- `tests/support/helpers/love-notes-first-frame.ts` — new: the first-frame fixture and steps, shared by both specs.
- `tests/support/helpers/love-notes.ts` — `uploadPicture`, shared.
- `tests/e2e/notes/love-notes-first-frame.spec.ts`, `tests/e2e/offline/love-notes-offline-copy.spec.ts` — use the shared helpers.
- `src/services/__tests__/heldImages.test.ts`, `src/components/love-notes/__tests__/LoveNoteMessage.heldImage.test.tsx`, `tests/unit/stores/notesSlice.heldImages.test.ts`, `tests/unit/stores/signOutReleasesHeldImages.test.ts` — new unit tests; `LoveNoteMessage.test.tsx` — its unmount-revoke test moved to the held-image file and extended.

**Review findings:** 8 from the Quick lens: 5 patched (all low: a test file over 1,000 lines, the imageCache header, a misnamed test, formatting, a duplicated upload helper), 2 deferred (low: no cap on held pictures; a removal racing a picture read), 1 rejected as false (AC 3's fail-first clause covers criterion 1's checks, which all fail on the baseline). Patched entries by verdict: low 5.

**Follow-up review recommendation:** false — no high or medium entry was patched.

**Verification:**
- `npx playwright test` on the saved-pictures spec plus the first-frame, back-to-reply, place-keeping, row-heights, picture-only and offline-copy specs: 54 passed after the review patches.
- With the three source files reverted, the saved-pictures spec fails 8 of 10 (loading box, no picture, a row growing from 61 to 317 px); the 2 criterion-2 tests pass on both, as they guard unchanged behaviour.
- `npm run typecheck` exit 0, `npm run lint` exit 0, `npm run test:unit` 316 files, 6113 tests passed.
- The first-picture screenshots (`test-results/*/first-picture-*.png`) are written by every way in; the implementer opened the Back-from-Daily one (picture, no spinner).

**Residual risks:** both filed under `deferred` — no cap on held pictures; a removal racing a picture read leaks one URL. WebKit was not run as a Playwright project; a probe in Playwright WebKit showed the synchronous-load behaviour the fix rests on, but the iOS shell itself was not checked (UNVERIFIED there).
