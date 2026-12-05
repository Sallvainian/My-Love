/**
 * Photo tile copy — the reduced copy of a photo (`photoTileImage.ts`) that the
 * gallery's tiles are held with (`heldImages.ts`), saved beside the photo's
 * image in its image-cache row (`imageCache.ts`), so it is made once per photo.
 *
 * - `photoTileReader(userId, isCurrent, onTileSaved)` — the reader a page's
 *   hold reads each photo through (`photosSlice.ts`): `read(path)` answers
 *   the saved copy, or else the original, and asks for its copy; `holdEnded()`
 *   starts making the copies asked for, one at a time, and each saved copy is
 *   handed to `onTileSaved`. A read that lands after `holdEnded()` (the hold
 *   timed out) starts its copy at once.
 * - `saveTileImage(userId, path, original, isCurrent)` — make the copy of an
 *   image and save it in its row (also `photoImageCache.ts`, a first-page
 *   write). Resolves the copy, or `null` when the original is to be used.
 * - `waitForGalleryToClose(userId, path, tile)` / `takeWaitingTiles(userId)` —
 *   copies made while the gallery was open, kept until it closes.
 * - `forgetTileCopies()` — sign-out (`discardAccountState`): drop the waiting
 *   copies and what this session learned.
 * - `tileCopiesSettled()` — resolves once the copies started so far are made
 *   (for tests).
 *
 * A copy is never made while a hold waits: making twenty of them took over a
 * second in WebKit on a Mac, and a page's hold, start-up's included, waits for
 * its pictures. Copies are made after it, for photos cached before copies
 * existed. One copy is made per photo at a time, however many ask. A photo
 * whose copy is not needed (not a JPEG, already small) or could not be made or
 * saved is not tried again until the next start or sign-in, so a small or
 * broken picture is not decoded on every hold. Where there is no copy the
 * original stays held, as before. The copy goes with its row: a new write of
 * the image, a prune, a delete, an eviction and sign-out need nothing more.
 */
import { logger } from '../utils/logger';
import { readCachedImageEntry, writeCachedTile } from './imageCache';
import { makeTileImage } from './photoTileImage';

const keyOf = (userId: string, path: string) => `${userId}\u0000${path}`;

/** Copies being made, by account and path: a second ask joins the first. */
const making = new Map<string, Promise<Blob | null>>();

/** Photos tried this session whose copy is not needed or could not be made or saved. */
const noCopy = new Set<string>();

/** Copies made while the gallery was open, by account and path. */
const waiting = new Map<string, { userId: string; path: string; tile: Blob }>();

/** The background copies, made one at a time. */
let queue: Promise<void> = Promise.resolve();

export function tileCopiesSettled(): Promise<void> {
  return queue;
}

function enqueue(job: () => Promise<void>): void {
  queue = queue.then(job).catch((error: unknown) => {
    logger.debug('[photoTileCopy] Could not make a tile image', error);
  });
}

/**
 * Make the tile copy of `original`, the image cached at `path`, and save it in
 * that image's row while `isCurrent()`. Resolves the copy, or `null` when the
 * original is to be used (no copy needed, or none could be made). A copy whose
 * save fails is still answered, and not made again this session.
 */
export function saveTileImage(
  userId: string,
  path: string,
  original: Blob,
  isCurrent: () => boolean
): Promise<Blob | null> {
  const key = keyOf(userId, path);
  if (noCopy.has(key)) return Promise.resolve(null);
  const inFlight = making.get(key);
  if (inFlight) return inFlight;
  const job = (async () => {
    const tile = await makeTileImage(original);
    if (!tile || tile === original) {
      noCopy.add(key);
      return null;
    }
    if (!isCurrent()) return tile;
    try {
      await writeCachedTile(userId, path, tile);
    } catch (error) {
      noCopy.add(key);
      logger.debug('[photoTileCopy] Could not save a tile image', error);
    }
    return tile;
  })().finally(() => {
    making.delete(key);
  });
  making.set(key, job);
  return job;
}

export interface PhotoTileReader {
  /** The picture to hold for `path`: its saved copy, else the original; `null` when not cached. */
  read: (path: string) => Promise<Blob | null>;
  /** The hold has ended: make the copies its reads asked for. */
  holdEnded: () => void;
}

/**
 * The reader for one hold of `userId`'s photos. `isCurrent(path)` says whether
 * the session is still the signed-in one and the photo still wanted;
 * `onTileSaved(path, tile)` gets each copy made for an original it answered.
 * Never throws.
 */
export function photoTileReader(
  userId: string,
  isCurrent: (path: string) => boolean,
  onTileSaved: (path: string, tile: Blob) => void
): PhotoTileReader {
  let ended = false;
  const asked: Array<() => Promise<void>> = [];

  const copyLater = (path: string) => {
    const job = async () => {
      if (!isCurrent(path)) return;
      // Read again: a first-page write may have saved the copy meanwhile.
      const entry = await readCachedImageEntry(userId, path);
      if (!entry || !isCurrent(path)) return;
      const tile =
        entry.tile ?? (await saveTileImage(userId, path, entry.blob, () => isCurrent(path)));
      if (tile && isCurrent(path)) onTileSaved(path, tile);
    };
    if (ended) enqueue(job);
    else asked.push(job);
  };

  return {
    read: async (path) => {
      const entry = await readCachedImageEntry(userId, path);
      if (!entry) return null;
      if (entry.tile) return entry.tile;
      if (!noCopy.has(keyOf(userId, path))) copyLater(path);
      return entry.blob;
    },
    holdEnded: () => {
      ended = true;
      for (const job of asked.splice(0)) enqueue(job);
    },
  };
}

/** Keep `tile`, the copy of `userId`'s photo at `path`, until the gallery closes. */
export function waitForGalleryToClose(userId: string, path: string, tile: Blob): void {
  waiting.set(keyOf(userId, path), { userId, path, tile });
}

/** The copies kept for `userId` until the gallery closed, now handed over and forgotten. */
export function takeWaitingTiles(userId: string): Array<{ path: string; tile: Blob }> {
  const taken: Array<{ path: string; tile: Blob }> = [];
  for (const [key, entry] of [...waiting]) {
    if (entry.userId !== userId) continue;
    waiting.delete(key);
    taken.push({ path: entry.path, tile: entry.tile });
  }
  return taken;
}

/** Sign-out: forget the waiting copies and the photos tried this session. */
export function forgetTileCopies(): void {
  waiting.clear();
  noCopy.clear();
}
