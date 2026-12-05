/**
 * A photo's tile copy (src/services/photoTileImage.ts): saved beside its image
 * in the image cache (src/services/imageCache.ts), read or made by
 * `readPhotoTileImage` (src/services/photoTileCopy.ts) and held for a
 * just-cached first-page photo by `cachePhotoImage`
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

vi.mock('../../../src/services/photoTileImage', () => ({
  TILE_SHORT_SIDE: 768,
  makeTileImage: (blob: Blob) => makeTile(blob),
}));
vi.mock('../../../src/services/photoService', () => ({
  photoService: { downloadPhoto: vi.fn() },
}));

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
  writeCachedTile,
} from '../../../src/services/imageCache';
import { cachePhotoImage } from '../../../src/services/photoImageCache';
import { readPhotoTileImage, tileCopiesSettled } from '../../../src/services/photoTileCopy';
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

describe('a photo tile copy', () => {
  beforeEach(async () => {
    vi.stubGlobal('Blob', NodeBlob);
    stubImage();
    makeTile.mockReset();
    await clearImages();
  });

  afterEach(async () => {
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

    it('goes with its image: a new write of the image leaves no stale copy', async () => {
      await writeCachedImage(A, PATH, jpeg('ORIGINAL'));
      await writeCachedTile(A, PATH, jpeg('TILE'));
      await writeCachedImage(A, PATH, jpeg('REPLACED'));

      const entry = await readCachedImageEntry(A, PATH);
      expect(await textOf(entry?.blob)).toBe('REPLACED');
      expect(entry?.tile).toBeNull();
    });

    it('is not saved for an image that is no longer cached', async () => {
      await writeCachedImage(A, PATH, jpeg('ORIGINAL'));
      await deleteCachedImages(A, [PATH]);
      await writeCachedTile(A, PATH, jpeg('TILE'));

      expect(await readCachedImageEntry(A, PATH)).toBeNull();
    });
  });

  describe('readPhotoTileImage', () => {
    it('answers the saved copy without making another', async () => {
      await writeCachedImage(A, PATH, jpeg('ORIGINAL'));
      await writeCachedTile(A, PATH, jpeg('TILE'));

      expect(await textOf(await readPhotoTileImage(A, PATH, () => true))).toBe('TILE');
      expect(makeTile).not.toHaveBeenCalled();
    });

    it('answers the original at once, then makes and saves its copy once, after it', async () => {
      await writeCachedImage(A, PATH, jpeg('ORIGINAL'));
      let finish!: (tile: Blob) => void;
      makeTile.mockReturnValue(new Promise((resolve) => (finish = resolve)));
      const saved = vi.fn<(tile: Blob) => void>();

      // The hold does not wait for the copy
      expect(await textOf(await readPhotoTileImage(A, PATH, () => true, saved))).toBe('ORIGINAL');
      await vi.waitFor(() => expect(makeTile).toHaveBeenCalledTimes(1));
      expect(await textOf(makeTile.mock.calls[0][0])).toBe('ORIGINAL');
      expect(saved).not.toHaveBeenCalled();

      finish(jpeg('MADE'));
      await tileCopiesSettled();
      expect(await textOf((await readCachedImageEntry(A, PATH))?.tile)).toBe('MADE');
      expect(saved).toHaveBeenCalledTimes(1);
      expect(await textOf(saved.mock.calls[0][0])).toBe('MADE');

      expect(await textOf(await readPhotoTileImage(A, PATH, () => true, saved))).toBe('MADE');
      await tileCopiesSettled();
      expect(makeTile).toHaveBeenCalledTimes(1);
    });

    it('makes and saves nothing once the photo is no longer wanted', async () => {
      await writeCachedImage(A, PATH, jpeg('ORIGINAL'));
      makeTile.mockResolvedValue(jpeg('MADE'));
      const saved = vi.fn<(tile: Blob) => void>();

      expect(await textOf(await readPhotoTileImage(A, PATH, () => false, saved))).toBe('ORIGINAL');
      await tileCopiesSettled();
      expect(makeTile).not.toHaveBeenCalled();
      expect((await readCachedImageEntry(A, PATH))?.tile).toBeNull();
      expect(saved).not.toHaveBeenCalled();
    });

    it('keeps the original where no copy can be made', async () => {
      await writeCachedImage(A, PATH, jpeg('ORIGINAL'));
      makeTile.mockResolvedValue(null);
      const saved = vi.fn<(tile: Blob) => void>();

      expect(await textOf(await readPhotoTileImage(A, PATH, () => true, saved))).toBe('ORIGINAL');
      await tileCopiesSettled();
      expect((await readCachedImageEntry(A, PATH))?.tile).toBeNull();
      expect(saved).not.toHaveBeenCalled();
    });

    it('answers null when the image is not saved', async () => {
      expect(await readPhotoTileImage(A, PATH, () => true)).toBeNull();
      expect(makeTile).not.toHaveBeenCalled();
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

  it('a just-cached first-page photo is held as its copy, not the original', async () => {
    const made = jpeg('MADE');
    makeTile.mockResolvedValue(made);
    const createObjectURL = vi.spyOn(URL, 'createObjectURL');

    const result = await cachePhotoImage(
      { userId: A, isCurrent: () => true, photos: () => [{ id: 'p0', storage_path: PATH }] },
      PATH,
      jpeg('ORIGINAL')
    );
    loadImages();

    expect(result).toBe('cached');
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(createObjectURL).toHaveBeenCalledWith(made);
    expect(heldImageUrl(A, PATH)).toBe(createObjectURL.mock.results[0].value);
    expect(await textOf((await readCachedImageEntry(A, PATH))?.tile)).toBe('MADE');
  });
});
