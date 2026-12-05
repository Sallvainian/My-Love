---
title: 'Photos shows every saved photo fully on its first frame'
type: bugfix
ticket: '4'
created: '2026-12-01'
status: done
baseline_revision: '5a95df041b902d87a02634ab6ac86e7079392026'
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
deferred:
  - summary: >-
      A Photos tile can start on a held image that has not finished loading, so it shows an empty card and then the photo with no fade, or a broken image if the load fails.
    evidence: |-
      Found in story 15.4's review. `holdImage` (src/services/heldImages.ts) puts the entry in the map, so `heldImageUrl` answers with its URL, as soon as the blob is read, before its `Image` has loaded. A batch that passed `HOLD_TIMEOUT_MS`, or a hold made by `holdIfOnFirstPage` (src/services/photoImageCache.ts), can leave an entry still loading when a tile mounts; `PhotoGridItem` then treats it as held (opacity 1, no placeholder, hook off). If that load then fails, `forget()` revokes the URL and the tile keeps a broken image at opacity 1 and never shows "Not saved on this device", because its `onError` sets `loadedUrl` to the same null. Rare: it needs a tile to mount within the load time of an image held moments before, or a corrupt cached blob. The fix (answer `heldImageUrl` only for a loaded entry) changes the module story 15.2's love-note rows share and their tests, which is more than a direct correction.
    location: >-
      src/services/heldImages.ts (holdImage, heldImageUrl); src/components/PhotoGallery/PhotoGridItem.tsx
    severity: low
  - summary: >-
      Start-up and each photo-list answer now wait for the first page's saved images to be held (up to 2 s), and that wait was never measured.
    evidence: |-
      Found in story 15.4's review. `initializeApp` (src/stores/slices/settingsSlice.ts) now awaits `showSavedPhotos()`, which reads up to 20 cached images from IndexedDB and waits for them to load, capped at `HOLD_TIMEOUT_MS` (2 s), before the start-up screen clears, on every reload whatever the route. Each `loadPhotos` server answer (also the sign-in refresher) waits on `holdPage` before it is shown and saved, though already-held paths are skipped at once. The build measured only dock tap to Photos' first frame (no slower than the baseline). Unverified: medium if true. Would settle: reload-to-first-dock-frame timings on a production build with 20 seeded 2048x1536 JPEGs and the CPU slowed 4x, fix against baseline.
    location: >-
      src/stores/slices/settingsSlice.ts:150-160; src/stores/slices/photosSlice.ts (showSavedPhotos, loadPhotos)
    severity: medium (unverified)
  - summary: >-
      Two e2e tests failed once in a full run and passed in four later runs: love-notes-saved-pictures Back from Past questions, and photos-offline with storage refused.
    evidence: |-
      Seen in story 15.4's verification, 2026-12-01: the first full run of the Verification Playwright set (38 tests, 2 workers) failed "[P0] Back from Past questions, after tapping an earlier day's reply" in tests/e2e/notes/love-notes-saved-pictures.spec.ts on `toBeInViewport`, and "[P1] with storage refused, the oldest image is left out and shows a placeholder offline" in tests/e2e/offline/photos-offline.spec.ts. Both passed in the next four runs (24, 38 and 60 tests, repeat-each up to 3). The later runs overwrote the failure artifacts, so the errors beyond the first line are lost. Cause UNVERIFIED: load on the shared local stack, or a timing gap in either spec. Would settle: a burn-in of both specs with `--repeat-each=20` keeping the traces of any failure.
    location: >-
      tests/e2e/notes/love-notes-saved-pictures.spec.ts:245; tests/e2e/offline/photos-offline.spec.ts:137
    severity: low (unverified)
---

> **Withdrawn 2026-12-04 (owner).** `20864cfb` reverted this story's held photo tiles: holding the first page's full-size photos and drawing them with `decoding="sync"` made a Photos dock tap wait in the iPhone app, and AGENTS.md's first-frame rule now exempts the Photos grid's pictures. R4 is withdrawn in the epic file's Notes. This plan is history, not a template; only start-up laying the saved photo list survives.

<intent-contract>

## Intent

**Problem:** Each Photos tile starts with no image: it waits for an IntersectionObserver report (`isVisible`), then `usePhotoImage` reads the blob from IndexedDB and makes a fresh blob URL, and the `<img>` starts at opacity 0 and fades in over 300 ms, so every visit shows grey pulsing tiles, then fades. A reload onto `/photos` can also show the skeleton grid, because the photo list is read from its copy only after start-up.

**Approach:** Reuse story 15.2's `src/services/heldImages.ts` (one loaded blob URL per account and path, which an `<img>` draws complete at insertion). Hold the saved images of the gallery's first page (20 tiles) before that list enters the store (start-up, the copy, a server answer, and when a first-page image is cached), and hold each next page before the gallery reveals it. A tile that starts on a held URL draws it at opacity 1, with no placeholder, no fade and no on-screen wait. Start-up reads the saved photo list beside the other saved reads.

## Boundaries & Constraints

**Always:** Held entries are keyed by `userId` and storage path. A tile reads only the signed-in `userId`'s, and a hold re-checks the session and that the path is still in `photos` right before holding, so a deleted or pruned photo, or another account's, is never held. Held pictures are released on sign-out (already `releaseAllImages`), on a photo delete or prune (`deletePhotoImages`), and the pages after the first when the gallery unmounts, so the held set is the first page plus the pages revealed on this visit (do not repeat DW-628's hold-everything pattern). Holds never throw and wait at most `HOLD_TIMEOUT_MS` per batch. A photo whose image is not saved keeps today's path exactly: loading placeholder and download online, "Not saved on this device" offline, the fade after a download.

**Never:** No change to `PhotoViewer`, `usePhotoImage`'s behaviour for the viewer, the upload flow, or the fill's order or mobile-data rule. No change to `LoveNoteMessage` or the notes slice. Photos' subtitle and badge names belong to story 15.5: do not touch `loadNames` or the initials. No new IndexedDB store or localStorage key; no fixed or guessed sizes; no thumbnail generation.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Saved, held | tile mounts, (userId, path) held | first render `<img src=held>` opacity 1, no loading div; hook disabled, no cache read | none |
| Saved, hold timed out | tile mounts unheld, image cached | today's path (observer, cache read, fade) | none |
| Not saved, online | cache miss | loading placeholder, download, cache, fade in | download fails → not-saved box, as today |
| Not saved, offline | cache miss, offline | "Not saved on this device" | as today |
| Next page revealed | load trigger intersects | page held first, then `visibleCount` grows; one reveal at a time | hold resolves on failure/timeout; reveal still happens |
| Delete / prune | photo leaves `photos` | its held image released; a hold in flight for it holds nothing | none |
| Sign-out / switch | entries held | all released (`discardAccountState`) | none |

</intent-contract>

## Code Map

- `src/components/PhotoGallery/PhotoGridItem.tsx:38-131` -- tile. Add: `userId` from the store; `const [heldUrl] = useState(() => userId ? heldImageUrl(userId, photo.storage_path) : null)`, used while `heldImageUrl(...)` still returns it; when held, `usePhotoImage(..., { enabled: false })`, `isVisible`/observer irrelevant, `<img src={heldUrl} decoding="sync">` with no `loading="lazy"`, opacity 1, no loading div. Unheld: unchanged.
- `src/services/heldImages.ts` -- `holdSavedImages(userId, paths, isCurrent)`: call `isCurrent(path)` (type `(path: string) => boolean`; love-note callers' zero-argument functions still fit). Header: photos use it too (drop "Photos' tiles do not use this module").
- `src/services/photoImageCache.ts` -- export `PHOTOS_PER_PAGE = 20` (moved from `PhotoGallery.tsx:20`). `cachePhotoImage` (~207): on a successful write whose path is in `session.photos().slice(0, PHOTOS_PER_PAGE)`, `holdImage(session.userId, path, blob)` (blob in hand; covers the fill and a tile's download). `deletePhotoImages` (196): also `releaseImages(userId, paths)`. Header: the hold rule.
- `src/stores/slices/photosSlice.ts` -- helper holding `photos.slice(from, from + PHOTOS_PER_PAGE)` paths with `isCurrent = (path) => owns() && get().photos.some(p => p.storage_path === path)` for the list being set (for a hold before `set`, check against the list about to be set). Hold the first page before `set` in `loadPhotos`' copy branch (~360) and server branch (~398). New actions: `showSavedPhotos()` (copy into an empty, not-fresh list, first page held first; never throws), `holdPhotoPage(from)` (resolves when held or timed out), `releasePhotoPages()` (releases paths of `photos.slice(PHOTOS_PER_PAGE)`). Header updated. No new state field.
- `src/stores/slices/settingsSlice.ts:150-157` -- add `get().showSavedPhotos()` to start-up's `Promise.all`; header line 20-22.
- `src/components/PhotoGallery/PhotoGallery.tsx:19-20,103-132` -- import `PHOTOS_PER_PAGE`; observer: if no reveal in flight, `holdPhotoPage(visibleCount)` then (if mounted) `setVisibleCount(c => c + PHOTOS_PER_PAGE)`; an effect cleanup calling `releasePhotoPages()` on unmount.
- `src/stores/slices/authSlice.ts` `discardAccountState` -- already `releaseAllImages()`; no change.
- Tests to reuse, not copy: `tests/support/helpers/first-frames.ts` (`installFirstFrames` with `watch`, `startFrames`, `startFramesOnNextLoad`, `stopRecording`, `letFramesPass`); `love-notes-first-frame.ts` `homeShown`; `navigation.ts` `navigateTo`; `offline.ts` `goOffline`; `indexed-db.ts` `imageCached`; `local-copy.ts` `savedLocalCopy`; `love-notes.ts` `PNG_BYTES`; `reads.ts` `PHOTOS_LIST_READ`; `events.ts` `resolveOwnPair`; factory `createPhotoInsert`. `tests/e2e/offline/photos-offline.spec.ts` defines `seedPhotos`, `expectAlbumIsSeeded`, `tile`, `expectTileShowsImage`, `reloadWithoutServerThenGoOffline` locally: move the ones the new spec needs to `tests/support/helpers/photos.ts` and import them in both.
- `tests/e2e/navigation/views-first-frame.spec.ts` -- Photos' reload/tap checks must still pass (empty album there).
- Unit tests: `src/components/PhotoGallery/__tests__/` (`fakePhotoStore.ts`, `PhotoImageStates.test.tsx`, `PhotoGallery.pagination.test.tsx`), `tests/unit/stores/photosSlice.localCopy.test.ts`, `tests/unit/stores/settingsSlice.initializeApp.test.ts`, `src/services/__tests__/heldImages.test.ts`. jsdom never loads an `Image`, so a hold with a cached blob waits the 2 s timeout: stub `Image` or mock the module where a test holds.

## Tasks & Acceptance

**Execution:**
- [x] `tests/support/helpers/first-frames.ts` -- per frame `tiles`: each `[data-testid="photo-grid-item"]` in view with `caption` (aria-label), `image` (`shown` = `<img>` complete with naturalWidth, `pending`, `loading` = `photo-grid-item-loading`, `not-saved`) and the `<img>`'s computed opacity; `expectTilesShownAtOnce(recording, { captions, reload? })`: from the first counted frame (as `expectPicturesShownAtOnce` counts), every frame has the gallery grid, no `photo-gallery-skeleton`, no spinner or loading screen, every tile in view `shown` at opacity 1, and each named caption is seen -- the check
- [x] `tests/support/helpers/photos.ts` (new) + `tests/e2e/offline/photos-offline.spec.ts` -- shared seeding and tile helpers, moved -- no copies
- [x] `tests/e2e/photos/photos-saved-tiles.spec.ts` (new) -- write first, run on the baseline, watch each criterion-1/2 check fail. Seed 26 photos for the worker pair (newest page 20, next 6), prime by opening `/photos` online until all paths are `imageCached` and the `photos` copy holds them. Ways, each recorded with `expectTilesShownAtOnce` and a `page.screenshot` into `testInfo.outputPath` as Photos first shows: dock from Home (first since load, and again later), reload on `/photos`, dock offline, reload with the photos REST read and Storage aborted then offline. Criterion 2: scroll to the bottom (mouse wheel, stepwise), recorded from frame 0, every tile in view shown and all 26 captions seen. Criterion 3: a photo seeded after priming shows `photo-grid-item-loading` while its Storage GET is held, then its image; offline with its image never cached it shows `photo-grid-item-not-saved` -- AC 1-4
- [x] `src/services/heldImages.ts` + `src/services/__tests__/heldImages.test.ts` -- `isCurrent(path)`; a test that a path refused by `isCurrent` is not held while others are -- per-path guard
- [x] `src/services/photoImageCache.ts` + its tests -- `PHOTOS_PER_PAGE`, hold on a first-page cache write, release in `deletePhotoImages` -- held set follows the cache
- [x] `src/stores/slices/photosSlice.ts` + `tests/unit/stores/photosSlice.heldImages.test.ts` (new) -- holds before `set` (copy, server, `showSavedPhotos`), `holdPhotoPage`, `releasePhotoPages`, a deleted photo's in-flight hold holds nothing -- store order and scoping
- [x] `src/stores/slices/settingsSlice.ts` + `settingsSlice.initializeApp.test.ts` -- start-up awaits `showSavedPhotos` -- reload's first frame
- [x] `src/components/PhotoGallery/PhotoGridItem.tsx` + `__tests__/PhotoGridItem.heldImage.test.tsx` (new) -- held: `<img>` with the held src and opacity 1 on first render, no loading div, no cache read; unheld tests unchanged -- the tile
- [x] `src/components/PhotoGallery/PhotoGallery.tsx` + `PhotoGallery.pagination.test.tsx` -- reveal waits for `holdPhotoPage`, one at a time; unmount calls `releasePhotoPages` -- AC 2

**Acceptance Criteria:**
- Given photos whose images are saved, when Photos opens from the dock (first since load and later), by a reload, and both offline, then every frame from the action shows the previous screen or the grid with every tile in view showing its photo at opacity 1: no skeleton, grey or pulsing box, or fade.
- Given more saved photos than fit, when the person scrolls down, through the next revealed page too, then each tile comes into view showing its photo at opacity 1.
- Given a photo whose image is not saved, when its tile shows online and then offline, then online it shows the loading placeholder until the download lands, and offline "Not saved on this device".
- Given the new spec's criterion-1/2 checks, when run on the baseline, then each fails; with the fix each passes and each way saved a first-frame screenshot.
- Given `photos-offline.spec.ts`, `photo-gallery.spec.ts`, `photo-upload.spec.ts` and `views-first-frame.spec.ts`, when run, then all pass.

## Implementation Notes

- `cachePhotoImage` (`photoImageCache.ts`) also releases the evicted victim's held image (`releaseImages` before its `deleteCachedImages`), so the held set follows the cache on an eviction as it does on a delete or prune.
- `loadPhotos` holds the server answer's first page before replay, so a photo that a replayed delete removes is released after the `set` (`releaseStrays`); a replayed upload that shifts a photo into the first page is not held and takes today's path.
- The held first page is a tile's start only: `PhotoGridItem` keeps the URL it mounted with (`startedHeld`) and leaves the hook on once that URL is released.
- Existing tests touched: `fakePhotoStore.ts` (`holdPhotoPage`, `releasePhotoPages`), `photosSlice.localCopy.test.ts` (mock export `PHOTOS_PER_PAGE`; the stale-session test waits for the copy with `vi.waitFor`, because the copy now shows after its first page is held; same assertion), `settingsSlice.initializeApp.test.ts` (`showSavedPhotos` stub and the held-read case), `PhotoGridItem.recovery.test.tsx` (`releaseAllImages()` in `beforeEach`, since the fill now holds a first-page image it caches).

## Plan Change Log

## Review Triage Log

### 2026-12-01 — Review pass
- verdicts: 6 findings — high 0, medium 0, low 5, false 0, maybe-false 1
- findings:
  - `low` `patch` A page hold still running when the gallery unmounts holds its page after `releasePhotoPages()` ran, so it stays held until the next unmount or sign-out — patched: the reveal's `finally` calls `releasePhotoPages()` again when the gallery is gone; the pagination test now checks two releases.
  - `low` `patch` A cache read landing after `HOLD_TIMEOUT_MS` checked the frozen list in `applySavedPhotos` and the server branch, so a photo deleted or pruned meanwhile (or a copy never shown) was held until sign-out, against the plan's matrix row "a hold in flight for it holds nothing" — patched: `holdPage` sets `settled` after the await and the per-path check then reads the store's live `photos`; two unit tests added.
  - `low` `defer` A tile can start on a held image still loading (a timed-out batch, or `holdIfOnFirstPage`), showing an empty card then a pop-in, or a broken image that never becomes "Not saved" if the load fails — real; met only when a tile mounts within the load time of a just-held image or the cached blob is corrupt; the fix changes the shared `heldImages.ts` contract and story 15.2's tests. Filed under `deferred`.
  - `low` `patch` `savedPhotoIds` was defined in both `photos-saved-tiles.spec.ts` and `photos-offline.spec.ts` (AGENTS.md shared-helper rule) — patched: moved to `tests/support/helpers/photos.ts`, both specs import it.
  - `low` `patch` The offline not-saved test passed before going offline, because an aborted online download already ends in `error`, which shows the same box — patched: the test now goes Home, goes offline, opens Photos from the dock, and asserts "Not saved on this device" on a tile that mounted offline, keeping the saved-photo check beside it.
  - `maybe-false` `defer` Start-up and each list answer now wait on holding the first page (capped at 2 s), and only the dock tap was measured — would settle: reload-to-first-dock-frame timings with 20 large JPEGs, fix against baseline; medium if true. Filed under `deferred` as unverified.

## Design Notes

First page held, later pages on reveal: the first frame after a dock tap needs the images held before the tap, but only the 20 tiles the gallery draws on opening exist then; later pages are held before they are revealed (the trigger sits 200 px ahead, so the wait is rarely felt, and an unrevealed tile is not drawn at all, never grey) and released on unmount. This is DW-628's suggested shape, not its hold-everything pattern.

```tsx
// PhotoGridItem, first render
const [heldUrl] = useState(() => (userId ? heldImageUrl(userId, photo.storage_path) : null));
const held = heldUrl !== null && userId !== null && heldImageUrl(userId, photo.storage_path) === heldUrl;
const image = usePhotoImage(photo.storage_path, { enabled: isVisible && !held });
```

Measured (2026-12-01, production builds of the fix and of the baseline served with `vite preview --mode test`, 20 seeded 2048x1536 JPEGs of about 130 KB, CPU slowed 4x through CDP, six dock taps from Home after a reload, 6 tiles in view): fix, dock tap to the first frame with the grid 22-38 ms (median 23) and to every tile in view shown at opacity 1 the same frame, longest frame gap 17-19 ms; baseline, first grid frame 19-41 ms (median 23) but every tile shown at opacity 1 only 373-403 ms after the tap (grey tiles, then the fade), longest gap 18-20 ms. The fix is not slower, so no `deferred` item.

Exposure to measure: `decoding="sync"` draws up to 20 full-size images (up to 2048 px JPEG) in Photos' first frame. Once green, probe a production build (`fnox exec -- npx vite build --outDir <scratch> --emptyOutDir`) with 20 seeded 2048x1536 JPEGs, CPU slowed 4x: dock tap to first Photos frame, fix vs baseline; record it here, and file a `deferred` item if the fix is more than 100 ms slower.

## Verification

**Commands:**
- `npx playwright test tests/e2e/photos/photos-saved-tiles.spec.ts` -- expected: pass; criterion-1/2 checks failed on the baseline first
- `npx playwright test tests/e2e/photos tests/e2e/offline/photos-offline.spec.ts tests/e2e/navigation/views-first-frame.spec.ts tests/e2e/notes/love-notes-saved-pictures.spec.ts` -- expected: pass
- `npm run typecheck && npm run lint && npm run test:unit` -- expected: pass

**Manual checks (if no CLI):**
- Open every first-frame screenshot the new spec saved under `test-results/`: each tile shows its photo, no grey box.

## Auto Run Result

Status: built

**Summary:** Photos now shows every saved photo fully on its first frame. No grey or pulsing tile, no skeleton, and no fade, whether Photos opens from the dock (the first time and later), by a reload, or offline. Scrolling down works the same, including the next set of 20 tiles revealed by the scroll. The saved images of the gallery's first 20 tiles are kept loaded in memory (`heldImages.ts`, from story 15.2) before the photo list reaches the screen: at start-up, from the saved list, from a server answer, and as an image is saved. The gallery loads each next 20 the same way before it reveals them. A tile that starts on a loaded image draws it at full opacity in its first frame. Start-up also reads the saved photo list, so a reload onto Photos opens on the grid. A photo whose image is not saved works exactly as before: a loading placeholder while it downloads, and "Not saved on this device" offline. Loaded images are let go of on sign-out, on a photo delete or prune, on an eviction, and for the tiles after the first 20 when Photos closes.

**Files changed:**
- `src/components/PhotoGallery/PhotoGridItem.tsx` — a tile that starts on a held image draws it at once (opacity 1, `decoding="sync"`, no placeholder, no cache read).
- `src/components/PhotoGallery/PhotoGallery.tsx` — each next page is held before it is revealed, one at a time; later pages released on unmount, or when a hold settles after it.
- `src/stores/slices/photosSlice.ts` — first page held before the copy or a server answer shows; new `showSavedPhotos`, `holdPhotoPage`, `releasePhotoPages`; a late hold checks the live list.
- `src/stores/slices/settingsSlice.ts` — start-up awaits `showSavedPhotos`.
- `src/services/photoImageCache.ts` — `PHOTOS_PER_PAGE`; a first-page image is held as it is cached; delete and eviction release.
- `src/services/heldImages.ts` — `isCurrent(path)`; header covers Photos.
- `tests/e2e/photos/photos-saved-tiles.spec.ts` — new: five ways in plus the scroll, frame by frame with first-frame screenshots; the not-saved cases online and offline.
- `tests/support/helpers/first-frames.ts` — per-frame Photos tiles and `expectTilesShownAtOnce`.
- `tests/support/helpers/photos.ts` — new: photo seeding and tile helpers shared with `tests/e2e/offline/photos-offline.spec.ts`.
- Unit tests: `PhotoGridItem.heldImage.test.tsx`, `photosSlice.heldImages.test.ts` (new); `PhotoGallery.pagination.test.tsx`, `photoImageCache.test.ts`, `heldImages.test.ts`, `settingsSlice.initializeApp.test.ts`, `photosSlice.localCopy.test.ts`, `PhotoGridItem.recovery.test.tsx`, `fakePhotoStore.ts` extended (assertions kept; reasons in Implementation Notes).

**Review findings:** 6 from the Quick lens. Four were patched (all low): a page held after the gallery unmounted, a late hold that checked a fixed list, a duplicated test helper, and an offline not-saved test that never reached the offline path. Two were deferred: a tile starting on a held image still loading (low), and the unmeasured start-up wait (medium, unverified). None was rejected. Patched entries by verdict: low 4.

**Follow-up review recommendation:** false. No high or medium entry was patched.

**Verification:**
- `npm run typecheck` exit 0, `npm run lint` exit 0, `npm run test:unit`: 319 files and 6171 tests passed after the patches.
- `npx playwright test tests/e2e/photos tests/e2e/offline/photos-offline.spec.ts tests/e2e/navigation/views-first-frame.spec.ts tests/e2e/notes/love-notes-saved-pictures.spec.ts`: 38 passed after the patches. The run before that had 2 failures (see Residual risks). Then 24 of 24 and 60 of 60 passed on repeats of the three photo and picture specs.
- Before the patches, the implementer ran the new spec on the baseline: its six first-frame checks failed (pending, grey and fading tiles), and the two not-saved checks passed, as they guard unchanged behaviour.
- The review opened all six first-frame screenshots (`first-frame-dock-first`, `-dock-later`, `-reload`, `-reload-aborted-offline`, `-dock-offline`, `-scroll-end`). Every tile shows the seeded photo, with no grey box and no fade.
- Probe on production builds with 20 seeded 2048x1536 JPEGs and the CPU slowed 4x: from a dock tap to Photos' first frame took about 23 ms with every tile shown. The baseline also drew its first frame at about 23 ms, but its tiles finished only at about 380 ms.

**Residual risks:** all three are filed under `deferred`:
- A tile can start on a held image that is still loading.
- The start-up and list-answer wait was not measured (UNVERIFIED).
- Two e2e tests failed once and then passed in four later runs; the cause is UNVERIFIED.
