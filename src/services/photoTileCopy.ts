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
 * - `queueTileCopy(userId, path, isCurrent)` — make the copy of an
 *   image just cached in the same one-at-a-time queue (`photoImageCache.ts`, a
 *   first-page write, which holds the original at once) and hand it to the
 *   listener `setTileCopyListener` registered (`photosSlice.ts`, which swaps
 *   it in while the gallery is closed).
 * - `saveTileImage(userId, path, original, isCurrent)` — make the copy of an
 *   image and save it in its row. Resolves the copy, or `null` when the
 *   original is to be used. A second ask joins the copy being made, which is
 *   saved if any of the askers still wants it.
 * - `forgetTileRefusals()` — storage may have room again (`photoImageCache.ts`:
 *   a photo image deleted, evicted or written): copies whose save storage
 *   refused are tried again.
 * - `waitForGalleryToClose(userId, path, tile)` / `takeWaitingTiles(userId)` —
 *   copies made while the gallery was open, kept until it closes.
 * - `forgetTileCopies()` — sign-out (`discardAccountState`): drop the waiting
 *   copies and what this session learned; nothing a copy started before it
 *   finishes afterwards is kept.
 * - `tileCopiesSettled()` — resolves once the copies started so far are made
 *   (for tests).
 *
 * A copy is never made while a hold waits: making twenty of them took over a
 * second in WebKit on a Mac, and a page's hold, start-up's included, waits for
 * its pictures. Copies are made after it, for photos cached before copies
 * existed, and for each first-page image as it is cached: one copy at a time,
 * so the first online opening never decodes twenty originals at once, and one
 * per photo however many ask. A photo whose copy is not needed (not a JPEG,
 * already small) or could not be made is not tried again until the next start
 * or sign-in, so a small or broken picture is not decoded on every hold; one
 * whose save storage refused is tried again once room may have been freed.
 * Where there is no copy the
 * original stays held, as before. The copy goes with its row: a new write of
 * the image, a prune, a delete, an eviction and sign-out need nothing more.
 */
import { logger } from '../utils/logger';
import { readCachedImageEntry, writeCachedTile } from './imageCache';
import { makeTileImage } from './photoTileImage';

const keyOf = (userId: string, path: string) => `${userId}\u0000${path}`;

/**
 * Copies being made, by account and path: a second ask joins the first and
 * adds its own "still wanted?" check, and the copy is saved if any says yes.
 */
const making = new Map<string, { copy: Promise<Blob | null>; wanted: Array<() => boolean> }>();

/** Photos tried this session whose copy is not needed or could not be made. */
const noCopy = new Set<string>();

/** Photos whose copy's save storage refused, tried again once room may be freed. */
const refused = new Set<string>();

/** Bumped by `forgetTileCopies`: work started before it keeps nothing after it. */
let generation = 0;

type TileCopyListener = (userId: string, path: string, tile: Blob) => void;
let tileCopyListener: TileCopyListener | null = null;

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
 * that image's row while `isCurrent()`, or any other asker's check, says it is
 * still wanted. Resolves the copy, or `null` when the original is to be used
 * (no copy needed, or none could be made). A copy whose save fails is still
 * answered, and made again only once storage may have room.
 */
export function saveTileImage(
  userId: string,
  path: string,
  original: Blob,
  isCurrent: () => boolean
): Promise<Blob | null> {
  const key = keyOf(userId, path);
  if (noCopy.has(key) || refused.has(key)) return Promise.resolve(null);
  const inFlight = making.get(key);
  if (inFlight) {
    inFlight.wanted.push(isCurrent);
    return inFlight.copy;
  }
  const gen = generation;
  const entry = { copy: Promise.resolve<Blob | null>(null), wanted: [isCurrent] };
  entry.copy = (async () => {
    const tile = await makeTileImage(original);
    if (gen !== generation) return null;
    if (!tile || tile === original) {
      noCopy.add(key);
      return null;
    }
    if (!entry.wanted.some((wanted) => wanted())) return tile;
    try {
      await writeCachedTile(userId, path, tile);
    } catch (error) {
      if (gen === generation) refused.add(key);
      logger.debug('[photoTileCopy] Could not save a tile image', error);
    }
    return tile;
  })().finally(() => {
    if (making.get(key) === entry) making.delete(key);
  });
  making.set(key, entry);
  return entry.copy;
}

/** The listener each copy made by `queueTileCopy` is handed to; a later call replaces it. */
export function setTileCopyListener(listener: TileCopyListener | null): void {
  tileCopyListener = listener;
}

/**
 * Make, in the queue, the copy of the image just cached at `path` (read from
 * its row when the job's turn comes, and skipped if the row already has a
 * copy), and hand it to the listener while `isCurrent()`. Never throws.
 */
export function queueTileCopy(userId: string, path: string, isCurrent: () => boolean): void {
  const gen = generation;
  enqueue(async () => {
    if (gen !== generation || !isCurrent()) return;
    // Read the row again when its turn comes: the same image cached twice (a
    // tile's download and the background fill) queues two jobs, and the first
    // has saved the copy by now, which the swap has already been handed.
    const entry = await readCachedImageEntry(userId, path);
    if (!entry || entry.tile || gen !== generation || !isCurrent()) return;
    const tile = await saveTileImage(userId, path, entry.blob, isCurrent);
    if (tile && gen === generation && isCurrent()) tileCopyListener?.(userId, path, tile);
  });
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
  const gen = generation;
  const live = (path: string) => gen === generation && isCurrent(path);

  const copyLater = (path: string) => {
    const job = async () => {
      if (!live(path)) return;
      // Read again: a first-page write may have saved the copy meanwhile.
      const entry = await readCachedImageEntry(userId, path);
      if (!entry || !live(path)) return;
      const tile =
        entry.tile ?? (await saveTileImage(userId, path, entry.blob, () => isCurrent(path)));
      if (tile && live(path)) onTileSaved(path, tile);
    };
    if (ended) enqueue(job);
    else asked.push(job);
  };

  return {
    read: async (path) => {
      const entry = await readCachedImageEntry(userId, path);
      if (!entry) return null;
      if (entry.tile) return entry.tile;
      const key = keyOf(userId, path);
      if (!noCopy.has(key) && !refused.has(key)) copyLater(path);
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

/** Storage may have room again: copies whose save it refused are tried again. */
export function forgetTileRefusals(): void {
  refused.clear();
}

/**
 * Sign-out: forget the waiting copies and the photos tried this session. A
 * copy still being made keeps nothing it finds afterwards and hands nothing on.
 */
export function forgetTileCopies(): void {
  generation += 1;
  making.clear();
  waiting.clear();
  noCopy.clear();
  refused.clear();
}
