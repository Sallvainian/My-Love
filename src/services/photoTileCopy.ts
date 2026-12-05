/**
 * Photo tile copy — the reduced copy of a photo (`photoTileImage.ts`) that the
 * gallery's tiles are held with (`heldImages.ts`), saved beside the photo's
 * image in its image-cache row (`imageCache.ts`), so it is made once per photo.
 *
 * - `readPhotoTileImage(userId, path, isCurrent, onTileSaved?)` — the picture a
 *   tile of the photo is held with (`photosSlice.ts` holds each page through
 *   it): the saved copy, or else the original, whose copy is then made in the
 *   background and handed to `onTileSaved` once saved.
 * - `saveTileImage(userId, path, original, isCurrent)` — make the copy of an
 *   image just cached and save it (`photoImageCache.ts`, a first-page write).
 * - `tileCopiesSettled()` — resolves once the background copies asked for so
 *   far are made (for tests).
 *
 * A copy is never made while a hold waits for it: making twenty of them took
 * over a second in WebKit on a Mac, and a page's hold, start-up's included,
 * waits for its pictures. They are made one at a time after it, the first time
 * a page with no saved copies is held (photos cached before copies existed).
 * Where no copy can be made (a browser that cannot decode or draw it) the
 * original stays held, as before. The copy goes with its row: a new write of
 * the image, a prune, a delete, an eviction and sign-out need nothing more.
 */
import { logger } from '../utils/logger';
import { readCachedImageEntry, writeCachedTile } from './imageCache';
import { makeTileImage } from './photoTileImage';

/**
 * Make the tile copy of `original`, the image cached at `path`, and save it in
 * that image's row while `isCurrent()`. Resolves the copy (`original` itself
 * when it needs none, and then nothing is saved), or `null` when none could
 * be made; a failed save is logged and the copy still answered.
 */
export async function saveTileImage(
  userId: string,
  path: string,
  original: Blob,
  isCurrent: () => boolean
): Promise<Blob | null> {
  const tile = await makeTileImage(original);
  if (!tile || tile === original || !isCurrent()) return tile;
  try {
    await writeCachedTile(userId, path, tile);
  } catch (error) {
    logger.debug('[photoTileCopy] Could not save a tile image', error);
  }
  return tile;
}

/** The background copies, made one at a time. */
let queue: Promise<void> = Promise.resolve();

export function tileCopiesSettled(): Promise<void> {
  return queue;
}

/**
 * The picture a tile of the photo at `path` is held with: the tile copy saved
 * with its cached image, else the original, whose copy is then made in the
 * background, saved while `isCurrent()` and handed to `onTileSaved`. `null`
 * when the image is not cached. Never throws.
 */
export async function readPhotoTileImage(
  userId: string,
  path: string,
  isCurrent: () => boolean,
  onTileSaved?: (tile: Blob) => void
): Promise<Blob | null> {
  const entry = await readCachedImageEntry(userId, path);
  if (!entry) return null;
  if (entry.tile) return entry.tile;
  queue = queue.then(async () => {
    if (!isCurrent()) return;
    try {
      const tile = await saveTileImage(userId, path, entry.blob, isCurrent);
      if (tile && tile !== entry.blob && isCurrent()) onTileSaved?.(tile);
    } catch (error) {
      logger.debug('[photoTileCopy] Could not make a tile image', error);
    }
  });
  return entry.blob;
}
