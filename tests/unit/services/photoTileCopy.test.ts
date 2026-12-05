/**
 * A photo's tile copy (src/services/photoTileImage.ts): saved beside its image
 * in the image cache (src/services/imageCache.ts), read and made through a
 * hold's `photoTileReader` and `saveTileImage` (src/services/photoTileCopy.ts),
 * and held for a just-cached first-page photo by `cachePhotoImage`
 * (src/services/photoImageCache.ts).
 *
 * Runs against fake-indexeddb through the real `openMyLoveDB`. Making the copy
 * needs a browser's decode and canvas, which no unit test environment has, so
 * `makeTileImage` is a stand-in; the Playwright spec
 * `tests/e2e/photos/photos-tile-copy.spec.ts` checks the real one. Node's Blob
 * stands in for happy-dom's, which does not survive structured clone.
 */
import { Blob as NodeBlob } from 'node:buffer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';

const makeTile = vi.hoisted(() => vi.fn<(blob: Blob) => Promise<Blob | null>>());
const tileWrites = vi.hoisted(() => ({ refuse: false, count: 0 }));

vi.mock('../../../src/services/photoTileImage', () => ({
  TILE_SHORT_SIDE: 768,
  makeTileImage: (blob: Blob) => makeTile(blob),
}));
vi.mock('../../../src/services/photoService', () => ({
  photoService: { downloadPhoto: vi.fn() },
}));
vi.mock('../../../src/services/imageCache', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../../src/services/imageCache')>();
  return {
    ...original,
    writeCachedTile: async (userId: string, path: string, tile: Blob) => {
      tileWrites.count += 1;
      if (tileWrites.refuse) {
        throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      }
      return original.writeCachedTile(userId, path, tile);
    },
  };
});

import { openMyLoveDB } from '../../../src/services/dbSchema';
import {
  heldImageUrl,
  holdImage,
  releaseAllImages,
  upgradeHeldImage,
} from '../../../src/services/heldImages';
import {
  deleteCachedImages,
  readCachedImageEntry,
  writeCachedImage,
  writeCachedPhotoImage,
  writeCachedTile,
} from '../../../src/services/imageCache';
import { cachePhotoImage } from '../../../src/services/photoImageCache';
import { deletePhotoImages } from '../../../src/services/photoImageCache';
import {
  forgetTileCopies,
  photoTileReader,
  saveTileImage,
  setTileCopyListener,
  takeWaitingTiles,
  tileCopiesSettled,
  waitForGalleryToClose,
} from '../../../src/services/photoTileCopy';
import { FakeImage, loadImages, stubImage } from './heldImagesFixture';

const A = 'USER-A';
const PATH = 'owner/p0.jpg';

async function clearImages(): Promise<void> {
  const db = await openMyLoveDB();
  try {
    await db.clear('image-cache');
  } finally {
    db.close();
  }
}

const jpeg = (text: string) => new Blob([text], { type: 'image/jpeg' });
const textOf = async (blob: Blob | null | undefined) => (blob ? blob.text() : null);

/** A deferred answer for `makeTile`, so a test says when the copy is made. */
function deferredTile() {
  let resolve!: (tile: Blob | null) => void;
  const promise = new Promise<Blob | null>((r) => (resolve = r));
  return { promise, resolve };
}

/** One hold through a reader: read `PATH`, end the hold, wait for the copies it started. */
async function holdOnce(wanted = () => true, saved = vi.fn<(path: string, tile: Blob) => void>()) {
  const reader = photoTileReader(A, wanted, saved);
  const picture = await reader.read(PATH);
  reader.holdEnded();
  await tileCopiesSettled();
  return { picture, saved };
}

describe('a photo tile copy', () => {
  beforeEach(async () => {
    vi.stubGlobal('Blob', NodeBlob);
    stubImage();
    makeTile.mockReset();
    tileWrites.refuse = false;
    tileWrites.count = 0;
    forgetTileCopies();
    await clearImages();
  });

  afterEach(async () => {
    await tileCopiesSettled();
    setTileCopyListener(null);
    forgetTileCopies();
    releaseAllImages();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    await clearImages();
  });

  describe('in the image cache', () => {
    it('is saved beside the image and read back with it', async () => {
      await writeCachedImage(A, PATH, jpeg('ORIGINAL'));
      await writeCachedTile(A, PATH, jpeg('TILE'));

      const entry = await readCachedImageEntry(A, PATH);
      expect(await textOf(entry?.blob)).toBe('ORIGINAL');
      expect(await textOf(entry?.tile)).toBe('TILE');
    });

    it('keeps its copy on a re-save of the same path', async () => {
      await writeCachedPhotoImage(A, PATH, jpeg('ORIGINAL'));
      await writeCachedTile(A, PATH, jpeg('TILE'));
      await writeCachedPhotoImage(A, PATH, jpeg('SAVED AGAIN'));

      const entry = await readCachedImageEntry(A, PATH);
      expect(await textOf(entry?.blob)).toBe('SAVED AGAIN');
      expect(await textOf(entry?.tile)).toBe('TILE');
    });

    it('is not kept by the shared image write, which love-note pictures use', async () => {
      await writeCachedImage(A, PATH, jpeg('ORIGINAL'));
      await writeCachedTile(A, PATH, jpeg('TILE'));
      await writeCachedImage(A, PATH, jpeg('REPLACED'));

      expect((await readCachedImageEntry(A, PATH))?.tile).toBeNull();
    });

    it('is not saved for an image that is no longer cached', async () => {
      await writeCachedImage(A, PATH, jpeg('ORIGINAL'));
      await deleteCachedImages(A, [PATH]);
      await writeCachedTile(A, PATH, jpeg('TILE'));

      expect(await readCachedImageEntry(A, PATH)).toBeNull();
    });
  });

  describe("a hold's reader", () => {
    it('answers the saved copy without making another', async () => {
      await writeCachedImage(A, PATH, jpeg('ORIGINAL'));
      await writeCachedTile(A, PATH, jpeg('TILE'));

      const { picture } = await holdOnce();
      expect(await textOf(picture)).toBe('TILE');
      expect(makeTile).not.toHaveBeenCalled();
    });

    it('answers the original and makes its copy only once the hold has ended', async () => {
      await writeCachedImage(A, PATH, jpeg('ORIGINAL'));
      makeTile.mockResolvedValue(jpeg('MADE'));
      const saved = vi.fn<(path: string, tile: Blob) => void>();
      const reader = photoTileReader(A, () => true, saved);

      expect(await textOf(await reader.read(PATH))).toBe('ORIGINAL');
      // The hold has not ended: every copy started so far is made, and none was
      await tileCopiesSettled();
      expect(makeTile).not.toHaveBeenCalled();
      expect((await readCachedImageEntry(A, PATH))?.tile).toBeNull();

      reader.holdEnded();
      await tileCopiesSettled();
      expect(makeTile).toHaveBeenCalledTimes(1);
      expect(await textOf(makeTile.mock.calls[0][0])).toBe('ORIGINAL');
      expect(await textOf((await readCachedImageEntry(A, PATH))?.tile)).toBe('MADE');
      expect(saved).toHaveBeenCalledTimes(1);
      expect(saved.mock.calls[0][0]).toBe(PATH);
      expect(await textOf(saved.mock.calls[0][1])).toBe('MADE');

      const { picture } = await holdOnce();
      expect(await textOf(picture)).toBe('MADE');
      expect(makeTile).toHaveBeenCalledTimes(1);
    });

    it('starts the copy at once for a read that lands after the hold ended', async () => {
      await writeCachedImage(A, PATH, jpeg('ORIGINAL'));
      makeTile.mockResolvedValue(jpeg('MADE'));
      const reader = photoTileReader(A, () => true, vi.fn());

      reader.holdEnded();
      expect(await textOf(await reader.read(PATH))).toBe('ORIGINAL');
      await tileCopiesSettled();
      expect(makeTile).toHaveBeenCalledTimes(1);
    });

    it('makes and saves nothing once the photo is no longer wanted', async () => {
      await writeCachedImage(A, PATH, jpeg('ORIGINAL'));
      makeTile.mockResolvedValue(jpeg('MADE'));

      const { picture, saved } = await holdOnce(() => false);
      expect(await textOf(picture)).toBe('ORIGINAL');
      expect(makeTile).not.toHaveBeenCalled();
      expect((await readCachedImageEntry(A, PATH))?.tile).toBeNull();
      expect(saved).not.toHaveBeenCalled();
    });

    it.each([
      ['no copy can be made', () => null],
      ['the photo needs none (small, or not a JPEG)', (blob: Blob) => blob],
    ])('keeps the original and does not try again in a later hold when %s', async (_, answer) => {
      await writeCachedImage(A, PATH, jpeg('ORIGINAL'));
      makeTile.mockImplementation(async (blob) => answer(blob));

      const first = await holdOnce();
      expect(await textOf(first.picture)).toBe('ORIGINAL');
      expect(makeTile).toHaveBeenCalledTimes(1);
      expect(first.saved).not.toHaveBeenCalled();

      const second = await holdOnce();
      expect(await textOf(second.picture)).toBe('ORIGINAL');
      expect(makeTile).toHaveBeenCalledTimes(1);
      expect((await readCachedImageEntry(A, PATH))?.tile).toBeNull();
    });

    it('makes a copy whose save storage refused again only once room may be freed', async () => {
      await writeCachedImage(A, PATH, jpeg('ORIGINAL'));
      makeTile.mockResolvedValue(jpeg('MADE'));
      tileWrites.refuse = true;

      const first = await holdOnce();
      expect(tileWrites.count).toBe(1);
      // The copy made is still used this time
      expect(await textOf(first.saved.mock.calls[0]?.[1])).toBe('MADE');

      await holdOnce();
      expect(makeTile).toHaveBeenCalledTimes(1);
      expect(tileWrites.count).toBe(1);

      // Another photo's image is deleted: storage may have room
      tileWrites.refuse = false;
      await deletePhotoImages(A, ['owner/other.jpg']);
      await holdOnce();
      expect(makeTile).toHaveBeenCalledTimes(2);
      expect(await textOf((await readCachedImageEntry(A, PATH))?.tile)).toBe('MADE');
    });

    it('keeps nothing from a copy that finishes after sign-out', async () => {
      await writeCachedImage(A, PATH, jpeg('ORIGINAL'));
      const made = deferredTile();
      makeTile.mockReturnValueOnce(made.promise);
      const saved = vi.fn<(path: string, tile: Blob) => void>();
      const reader = photoTileReader(A, () => true, saved);
      await reader.read(PATH);
      reader.holdEnded();
      await vi.waitFor(() => expect(makeTile).toHaveBeenCalledTimes(1));

      forgetTileCopies();
      made.resolve(jpeg('MADE'));
      await tileCopiesSettled();
      expect(saved).not.toHaveBeenCalled();
      expect((await readCachedImageEntry(A, PATH))?.tile).toBeNull();
    });

    it('does not remember, after sign-out, a copy that finished as not needed', async () => {
      await writeCachedImage(A, PATH, jpeg('ORIGINAL'));
      const made = deferredTile();
      makeTile.mockReturnValueOnce(made.promise);
      const before = saveTileImage(A, PATH, jpeg('ORIGINAL'), () => true);

      forgetTileCopies();
      made.resolve(null);
      expect(await before).toBeNull();

      makeTile.mockResolvedValue(jpeg('MADE'));
      await holdOnce();
      expect(makeTile).toHaveBeenCalledTimes(2);
    });

    it('makes a new copy for the same account signed back in, not joining the old one', async () => {
      await writeCachedImage(A, PATH, jpeg('ORIGINAL'));
      const old = deferredTile();
      makeTile.mockReturnValueOnce(old.promise).mockResolvedValueOnce(jpeg('NEW'));
      const before = saveTileImage(A, PATH, jpeg('ORIGINAL'), () => true);

      // Signed out and the same account back in, with no reload
      forgetTileCopies();
      const again = saveTileImage(A, PATH, jpeg('ORIGINAL'), () => true);
      old.resolve(jpeg('OLD'));

      expect(await before).toBeNull();
      expect(await textOf(await again)).toBe('NEW');
      expect(makeTile).toHaveBeenCalledTimes(2);
      expect(await textOf((await readCachedImageEntry(A, PATH))?.tile)).toBe('NEW');
    });

    it('tries again after sign-out has forgotten the session', async () => {
      await writeCachedImage(A, PATH, jpeg('ORIGINAL'));
      makeTile.mockResolvedValue(null);
      await holdOnce();

      forgetTileCopies();
      await holdOnce();
      expect(makeTile).toHaveBeenCalledTimes(2);
    });
  });

  describe('one copy per photo at a time', () => {
    it('two asks for the same photo make one copy', async () => {
      await writeCachedImage(A, PATH, jpeg('ORIGINAL'));
      const made = deferredTile();
      makeTile.mockReturnValue(made.promise);

      const first = saveTileImage(A, PATH, jpeg('ORIGINAL'), () => true);
      const second = saveTileImage(A, PATH, jpeg('ORIGINAL'), () => true);
      made.resolve(jpeg('MADE'));

      expect(await textOf(await first)).toBe('MADE');
      expect(await textOf(await second)).toBe('MADE');
      expect(makeTile).toHaveBeenCalledTimes(1);
      expect(tileWrites.count).toBe(1);
    });

    it('is saved when one who joined it still wants it, though the first no longer does', async () => {
      await writeCachedImage(A, PATH, jpeg('ORIGINAL'));
      const made = deferredTile();
      makeTile.mockReturnValue(made.promise);

      const first = saveTileImage(A, PATH, jpeg('ORIGINAL'), () => false);
      const second = saveTileImage(A, PATH, jpeg('ORIGINAL'), () => true);
      made.resolve(jpeg('MADE'));
      await Promise.all([first, second]);

      expect(makeTile).toHaveBeenCalledTimes(1);
      expect(await textOf((await readCachedImageEntry(A, PATH))?.tile)).toBe('MADE');
    });

    it("a hold's copy joins the one a first-page write is making", async () => {
      await writeCachedImage(A, PATH, jpeg('ORIGINAL'));
      const made = deferredTile();
      makeTile.mockReturnValue(made.promise);
      const session = {
        userId: A,
        isCurrent: () => true,
        photos: () => [{ id: 'p0', storage_path: PATH }],
      };

      expect(await cachePhotoImage(session, PATH, jpeg('ORIGINAL'))).toBe('cached');
      await vi.waitFor(() => expect(makeTile).toHaveBeenCalledTimes(1));
      const saved = vi.fn<(path: string, tile: Blob) => void>();
      const reader = photoTileReader(A, () => true, saved);
      await reader.read(PATH);
      reader.holdEnded();

      made.resolve(jpeg('MADE'));
      await tileCopiesSettled();
      expect(makeTile).toHaveBeenCalledTimes(1);
      expect(tileWrites.count).toBe(1);
      expect(await textOf(saved.mock.calls[0]?.[1])).toBe('MADE');
    });
  });

  describe('copies kept until the gallery closes', () => {
    it('are handed over once, and only to their account', () => {
      const tile = jpeg('MADE');
      waitForGalleryToClose(A, PATH, tile);
      waitForGalleryToClose('USER-B', PATH, jpeg('OTHER'));

      expect(takeWaitingTiles(A)).toEqual([{ path: PATH, tile }]);
      expect(takeWaitingTiles(A)).toEqual([]);
    });

    it('are forgotten by forgetTileCopies', () => {
      waitForGalleryToClose(A, PATH, jpeg('MADE'));
      forgetTileCopies();
      expect(takeWaitingTiles(A)).toEqual([]);
    });
  });

  describe('upgradeHeldImage', () => {
    it('swaps the held picture for the copy once the copy has loaded', async () => {
      const original = holdImage(A, PATH, jpeg('ORIGINAL'));
      loadImages();
      const swap = upgradeHeldImage(A, PATH, jpeg('MADE'), () => true);
      // Still the original while the copy loads
      expect(heldImageUrl(A, PATH)).toBe(original.url);

      FakeImage.all.at(-1)!.onload?.();
      expect(await swap).toBe(true);
      expect(heldImageUrl(A, PATH)).not.toBe(original.url);
      expect(heldImageUrl(A, PATH)).toBe(FakeImage.all.at(-1)!.src);
    });

    it('keeps the held picture when the swap is no longer allowed once the copy loads', async () => {
      const original = holdImage(A, PATH, jpeg('ORIGINAL'));
      loadImages();
      let allowed = true;
      const swap = upgradeHeldImage(A, PATH, jpeg('MADE'), () => allowed);

      allowed = false;
      FakeImage.all.at(-1)!.onload?.();
      expect(await swap).toBe(false);
      expect(heldImageUrl(A, PATH)).toBe(original.url);
    });

    it('holds nothing where no picture is held', async () => {
      expect(await upgradeHeldImage(A, PATH, jpeg('MADE'), () => true)).toBe(false);
      expect(heldImageUrl(A, PATH)).toBeNull();
    });
  });

  describe('a just-cached first-page photo', () => {
    const session = {
      userId: A,
      isCurrent: () => true,
      photos: () => [
        { id: 'p0', storage_path: PATH },
        { id: 'p1', storage_path: 'owner/p1.jpg' },
      ],
    };

    it('is held as its original at once, before its copy is made', async () => {
      const made = deferredTile();
      makeTile.mockReturnValue(made.promise);
      const original = jpeg('ORIGINAL');
      const createObjectURL = vi.spyOn(URL, 'createObjectURL');

      expect(await cachePhotoImage(session, PATH, original)).toBe('cached');
      loadImages();
      expect(createObjectURL).toHaveBeenCalledWith(original);
      expect(heldImageUrl(A, PATH)).toBe(createObjectURL.mock.results[0].value);

      made.resolve(jpeg('MADE'));
      await tileCopiesSettled();
    });

    it('gets its copy made in the queue, saved and handed to the listener', async () => {
      const made = jpeg('MADE');
      makeTile.mockResolvedValue(made);
      const listener = vi.fn<(userId: string, path: string, tile: Blob) => void>();
      setTileCopyListener(listener);

      expect(await cachePhotoImage(session, PATH, jpeg('ORIGINAL'))).toBe('cached');
      await tileCopiesSettled();
      expect(listener).toHaveBeenCalledWith(A, PATH, made);
      expect(await textOf((await readCachedImageEntry(A, PATH))?.tile)).toBe('MADE');
    });

    it('saved again after its copy is saved, keeps that copy and gets no other', async () => {
      makeTile.mockResolvedValue(jpeg('MADE'));

      await cachePhotoImage(session, PATH, jpeg('ORIGINAL'));
      await tileCopiesSettled();
      expect(await textOf((await readCachedImageEntry(A, PATH))?.tile)).toBe('MADE');
      // The background fill's save of the same photo lands after the copy
      await cachePhotoImage(session, PATH, jpeg('ORIGINAL'));
      await tileCopiesSettled();

      expect(makeTile).toHaveBeenCalledTimes(1);
      expect(tileWrites.count).toBe(1);
      expect(await textOf((await readCachedImageEntry(A, PATH))?.tile)).toBe('MADE');
    });

    it('cached twice (its download and the fill), gets one copy and one copy save', async () => {
      makeTile.mockResolvedValue(jpeg('MADE'));
      const listener = vi.fn<(userId: string, path: string, tile: Blob) => void>();
      setTileCopyListener(listener);

      // Both writes land before the first copy is made: each queues a copy
      await cachePhotoImage(session, PATH, jpeg('ORIGINAL'));
      await cachePhotoImage(session, PATH, jpeg('ORIGINAL'));
      await tileCopiesSettled();

      expect(makeTile).toHaveBeenCalledTimes(1);
      expect(tileWrites.count).toBe(1);
      expect(listener).toHaveBeenCalledTimes(1);
    });

    it('has its copy made one at a time with the others', async () => {
      const first = deferredTile();
      const second = deferredTile();
      makeTile.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

      await cachePhotoImage(session, PATH, jpeg('ORIGINAL'));
      await cachePhotoImage(session, 'owner/p1.jpg', jpeg('ORIGINAL 1'));
      await vi.waitFor(() => expect(makeTile).toHaveBeenCalledTimes(1));
      // The second copy waits for the first
      expect(makeTile).toHaveBeenCalledTimes(1);

      first.resolve(jpeg('MADE'));
      await vi.waitFor(() => expect(makeTile).toHaveBeenCalledTimes(2));
      second.resolve(jpeg('MADE 1'));
      await tileCopiesSettled();
    });
  });
});
