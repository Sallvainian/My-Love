/**
 * Held images — the love-note and Photos pictures kept loaded in memory.
 *
 * A picture note's row used to start with no image, show a 192 px loading box,
 * read the blob from the image cache (IndexedDB), make a fresh blob URL and let
 * the `<img>` load it asynchronously, so the row changed height when the picture
 * landed, every time the row was drawn. Here each saved picture is loaded once:
 * one blob URL per account and storage path, with a loaded `HTMLImageElement`
 * holding it. An `<img>` given a URL that an `Image` already loaded is
 * `complete`, with its natural size, as it is inserted (the browser's list of
 * available images), so a row that starts with the held URL draws the picture
 * at its final size in its first frame.
 *
 * ## API
 *
 * - `heldImageUrl(userId, path)` — the held URL, or `null`. Synchronous, so a
 *   row can start with it.
 * - `holdImage(userId, path, blob)` — hold `blob`; one URL per key, so a second
 *   call answers the first one's. `loaded` settles once the image has loaded or
 *   failed, and never rejects.
 * - `unheldImagePaths(userId, paths)` — the paths of `paths` not held yet,
 *   without repeats. Synchronous, so a caller can skip an `await` when none.
 * - `holdSavedImages(userId, paths, isCurrent)` — read the image cache for the
 *   unheld `paths` and hold what it has, waiting for the loads under one
 *   timeout. `isCurrent(path)` says whether the caller's session is still the
 *   signed-in one and `path` is still wanted (a love-note caller's
 *   zero-argument function fits). Never throws.
 * - `releaseImages(userId, paths)` — revoke and forget those pictures.
 * - `releaseAllImages()` — revoke and forget every picture, whatever the
 *   account: sign-out and account switch (`discardAccountState`).
 *
 * ## Rules
 *
 * - IDENTITY. An entry is keyed by `userId` and path, and a row reads only the
 *   signed-in `userId`'s. `holdSavedImages` re-checks `isCurrent(path)` after
 *   its cache read and before every hold, so a read that settles after a
 *   sign-out, or for a photo that has left the list, holds nothing.
 * - OWNERSHIP. This module owns every URL it makes (see `imageCache.ts`'s
 *   rule): a row never revokes one. They are revoked by `releaseImages` and
 *   `releaseAllImages`, and when the warm-up load of a blob fails.
 * - PHOTOS. Photos' tiles use it too, for the gallery's first page and each
 *   page it reveals (`photosSlice.ts`); `photoImageCache.ts` holds a first-page
 *   image as it is cached and releases it with the cache entry.
 */
import { logger } from '../utils/logger';
import { readCachedImage } from './imageCache';

/** The longest a batch of saved pictures is waited for, so start-up cannot hang on a bad blob. */
export const HOLD_TIMEOUT_MS = 2000;

interface HeldImage {
  url: string;
  /** Kept so the browser keeps the loaded resource alive for rows that mount later. */
  image: HTMLImageElement | null;
  loaded: Promise<void>;
}

const held = new Map<string, HeldImage>();

const keyOf = (userId: string, path: string) => `${userId}\u0000${path}`;

/** The URL of the picture held for `userId` at `path`, or `null`. */
export function heldImageUrl(userId: string, path: string): string | null {
  return held.get(keyOf(userId, path))?.url ?? null;
}

function forget(key: string, entry: HeldImage): void {
  if (held.get(key) !== entry) return;
  held.delete(key);
  URL.revokeObjectURL(entry.url);
}

/**
 * Hold `blob` as the picture at `path` for `userId`: one blob URL per key, kept
 * with a loading `Image`. A blob that fails to load is dropped and revoked, and
 * its `loaded` still settles.
 */
export function holdImage(
  userId: string,
  path: string,
  blob: Blob
): { url: string; loaded: Promise<void> } {
  const key = keyOf(userId, path);
  const existing = held.get(key);
  if (existing) return { url: existing.url, loaded: existing.loaded };

  const url = URL.createObjectURL(blob);
  const entry: HeldImage = { url, image: null, loaded: Promise.resolve() };
  if (typeof Image !== 'undefined') {
    const image = new Image();
    entry.image = image;
    entry.loaded = new Promise<void>((resolve) => {
      image.onload = () => resolve();
      image.onerror = () => {
        logger.debug('[heldImages] A cached picture failed to load; dropping it', path);
        forget(key, entry);
        resolve();
      };
    });
    image.src = url;
  }
  held.set(key, entry);
  return { url, loaded: entry.loaded };
}

/** The paths in `paths` that are not held for `userId`, once each; blanks left out. */
export function unheldImagePaths(
  userId: string,
  paths: ReadonlyArray<string | null | undefined>
): string[] {
  const unheld = new Set<string>();
  for (const path of paths) {
    if (path && !held.has(keyOf(userId, path))) unheld.add(path);
  }
  return [...unheld];
}

/**
 * Hold the images the cache has for `paths` (those not held already), and wait
 * for them to load, but no longer than `HOLD_TIMEOUT_MS` for the whole batch.
 * `isCurrent(path)` says whether the caller's session is still the signed-in
 * one and the path still wanted; it is re-checked before each hold. Never
 * throws: a cache read that fails, or a picture that does not load, only leaves
 * that picture unheld.
 */
export async function holdSavedImages(
  userId: string,
  paths: ReadonlyArray<string | null | undefined>,
  isCurrent: (path: string) => boolean
): Promise<void> {
  const todo = unheldImagePaths(userId, paths);
  if (todo.length === 0) return;

  const work = Promise.all(
    todo.map(async (path) => {
      try {
        const blob = await readCachedImage(userId, path);
        if (!blob || !isCurrent(path)) return;
        await holdImage(userId, path, blob).loaded;
      } catch (error) {
        logger.debug('[heldImages] Could not hold a saved picture', path, error);
      }
    })
  ).then(() => undefined);

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, HOLD_TIMEOUT_MS);
  });
  try {
    await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** Revoke and forget the pictures held for `userId` at `paths`. */
export function releaseImages(userId: string, paths: readonly string[]): void {
  for (const path of paths) {
    const key = keyOf(userId, path);
    const entry = held.get(key);
    if (entry) forget(key, entry);
  }
}

/** Revoke and forget every held picture, whatever the account. */
export function releaseAllImages(): void {
  for (const [key, entry] of [...held]) forget(key, entry);
}
