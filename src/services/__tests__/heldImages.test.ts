/**
 * Held images (src/services/heldImages.ts): the love-note and Photos pictures kept loaded
 * in memory, one blob URL per account and storage path.
 *
 * `Image` is stubbed, because no test environment loads a blob: each stub
 * is recorded in `FakeImage.all`, and a test says when (and whether) it loads.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeImage, loadImages, stubImage } from '../../../tests/unit/services/heldImagesFixture';
import {
  HOLD_TIMEOUT_MS,
  heldImageUrl,
  holdImage,
  holdSavedImages,
  releaseAllImages,
  releaseImages,
  unheldImagePaths,
} from '../heldImages';

const mockReadCachedImage = vi.fn();
vi.mock('../imageCache', () => ({
  readCachedImage: (userId: string, path: string) => mockReadCachedImage(userId, path),
}));

const A = 'USER-A';
const B = 'USER-B';
const P1 = 'folder/one.jpg';
const P2 = 'folder/two.jpg';

/** Whether the promise has settled, without waiting on it. */
async function settled(promise: Promise<unknown>): Promise<boolean> {
  let done = false;
  void promise.then(() => (done = true));
  await Promise.resolve();
  await Promise.resolve();
  return done;
}

describe('heldImages', () => {
  let createObjectURL: ReturnType<typeof vi.fn>;
  let revokeObjectURL: ReturnType<typeof vi.fn>;
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;
  let made = 0;

  beforeEach(() => {
    made = 0;
    stubImage();
    createObjectURL = vi.fn(() => `blob:held/${++made}`);
    revokeObjectURL = vi.fn();
    URL.createObjectURL = createObjectURL as unknown as typeof URL.createObjectURL;
    URL.revokeObjectURL = revokeObjectURL as unknown as typeof URL.revokeObjectURL;
    mockReadCachedImage.mockReset();
    mockReadCachedImage.mockResolvedValue(null);
    releaseAllImages();
    revokeObjectURL.mockClear();
  });

  afterEach(() => {
    releaseAllImages();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
  });

  describe('holdImage', () => {
    it('makes one URL per account and path, however often it is asked', () => {
      const first = holdImage(A, P1, new Blob(['x']));
      const again = holdImage(A, P1, new Blob(['y']));

      expect(again.url).toBe(first.url);
      expect(createObjectURL).toHaveBeenCalledTimes(1);
      expect(FakeImage.all).toHaveLength(1);
      expect(FakeImage.all[0].src).toBe(first.url);
      loadImages();
      expect(heldImageUrl(A, P1)).toBe(first.url);
    });

    it("keeps the accounts' pictures apart", () => {
      const mine = holdImage(A, P1, new Blob(['x']));
      loadImages();

      expect(heldImageUrl(B, P1)).toBeNull();
      const theirs = holdImage(B, P1, new Blob(['x']));
      loadImages();
      expect(theirs.url).not.toBe(mine.url);
      expect(heldImageUrl(A, P1)).toBe(mine.url);
      expect(heldImageUrl(B, P1)).toBe(theirs.url);
    });

    it('settles `loaded` when the picture loads', async () => {
      const { loaded } = holdImage(A, P1, new Blob(['x']));
      expect(await settled(loaded)).toBe(false);

      FakeImage.all[0].onload?.();

      expect(await settled(loaded)).toBe(true);
      expect(heldImageUrl(A, P1)).not.toBeNull();
    });

    it('drops and revokes a picture that fails to load, and still settles `loaded`', async () => {
      const { url, loaded } = holdImage(A, P1, new Blob(['bad']));

      FakeImage.all[0].onerror?.();

      expect(await settled(loaded)).toBe(true);
      expect(heldImageUrl(A, P1)).toBeNull();
      // Gone from the held list, not only unanswered: the next batch reads it again
      expect(unheldImagePaths(A, [P1])).toEqual([P1]);
      expect(revokeObjectURL).toHaveBeenCalledWith(url);
    });
  });

  describe('heldImageUrl', () => {
    it('answers only once the picture has loaded (DW-632)', () => {
      const { url } = holdImage(A, P1, new Blob(['x']));

      // Read, but still loading: a row or a tile that starts now takes its own path
      expect(heldImageUrl(A, P1)).toBeNull();

      FakeImage.all[0].onload?.();

      expect(heldImageUrl(A, P1)).toBe(url);
    });

    it('answers one account and path at a time: a loaded picture beside a loading one', () => {
      const one = holdImage(A, P1, new Blob(['x']));
      holdImage(A, P2, new Blob(['y']));

      FakeImage.all[0].onload?.();

      expect(heldImageUrl(A, P1)).toBe(one.url);
      expect(heldImageUrl(A, P2)).toBeNull();
    });
  });

  describe('release', () => {
    it('revokes and forgets the listed pictures only', () => {
      const one = holdImage(A, P1, new Blob(['x']));
      const two = holdImage(A, P2, new Blob(['y']));
      loadImages();
      expect(heldImageUrl(A, P1)).toBe(one.url);

      releaseImages(A, [P1, 'folder/never-held.jpg']);

      expect(revokeObjectURL).toHaveBeenCalledTimes(1);
      expect(revokeObjectURL).toHaveBeenCalledWith(one.url);
      expect(heldImageUrl(A, P1)).toBeNull();
      expect(heldImageUrl(A, P2)).toBe(two.url);
    });

    it("releases only the named account's picture", () => {
      holdImage(A, P1, new Blob(['x']));
      const theirs = holdImage(B, P1, new Blob(['y']));
      loadImages();

      releaseImages(A, [P1]);

      expect(heldImageUrl(B, P1)).toBe(theirs.url);
    });

    it('releaseAllImages revokes and forgets every account’s pictures', () => {
      const one = holdImage(A, P1, new Blob(['x']));
      const two = holdImage(B, P2, new Blob(['y']));
      loadImages();
      expect(heldImageUrl(A, P1)).toBe(one.url);
      expect(heldImageUrl(B, P2)).toBe(two.url);

      releaseAllImages();

      expect(revokeObjectURL).toHaveBeenCalledWith(one.url);
      expect(revokeObjectURL).toHaveBeenCalledWith(two.url);
      expect(heldImageUrl(A, P1)).toBeNull();
      expect(heldImageUrl(B, P2)).toBeNull();
    });

    it('a picture that finishes loading after the release is not held again', () => {
      holdImage(A, P1, new Blob(['x']));
      releaseAllImages();

      FakeImage.all[0].onload?.();
      FakeImage.all[0].onerror?.();

      expect(heldImageUrl(A, P1)).toBeNull();
      expect(revokeObjectURL).toHaveBeenCalledTimes(1);
    });
  });

  describe('unheldImagePaths', () => {
    it('lists each path not held for the account once, leaving blanks out', () => {
      holdImage(A, P1, new Blob(['x']));

      expect(unheldImagePaths(A, [P1, P2, P2, null, undefined, ''])).toEqual([P2]);
      expect(unheldImagePaths(B, [P1])).toEqual([P1]);
    });

    it('counts a picture still loading as held, so it is not read a second time', () => {
      holdImage(A, P1, new Blob(['x']));
      expect(heldImageUrl(A, P1)).toBeNull();
      expect(unheldImagePaths(A, [P1])).toEqual([]);

      FakeImage.all[0].onload?.();

      expect(unheldImagePaths(A, [P1])).toEqual([]);
    });
  });

  describe('holdSavedImages', () => {
    it('reads the cache for the unheld paths, holds what it has, waits for the load', async () => {
      holdImage(A, P1, new Blob(['already']));
      FakeImage.all[0].onload?.();
      mockReadCachedImage.mockImplementation(async (_user: string, path: string) =>
        path === P2 ? new Blob(['two']) : null
      );

      const done = holdSavedImages(A, [P1, P2, 'folder/not-cached.jpg'], () => true);
      // P2's picture is made (the second, after P1's) and the batch waits for its load
      await vi.waitFor(() => expect(FakeImage.all).toHaveLength(2));
      expect(await settled(done)).toBe(false);
      loadImages();
      await done;

      expect(heldImageUrl(A, P2)).not.toBeNull();

      // The held path is skipped synchronously: no read for it
      expect(mockReadCachedImage).not.toHaveBeenCalledWith(A, P1);
      expect(mockReadCachedImage).toHaveBeenCalledWith(A, P2);
      expect(heldImageUrl(A, 'folder/not-cached.jpg')).toBeNull();
    });

    it('holds nothing, and reads nothing, when every path is held already', async () => {
      holdImage(A, P1, new Blob(['already']));

      await holdSavedImages(A, [P1], () => true);

      expect(mockReadCachedImage).not.toHaveBeenCalled();
    });

    it('holds nothing when the session is no longer current after the read', async () => {
      mockReadCachedImage.mockResolvedValue(new Blob(['x']));

      await holdSavedImages(A, [P1, P2], () => false);

      expect(createObjectURL).not.toHaveBeenCalled();
      expect(heldImageUrl(A, P1)).toBeNull();
      expect(heldImageUrl(A, P2)).toBeNull();
    });

    it('asks `isCurrent` per path: a refused path is not held, the others are', async () => {
      mockReadCachedImage.mockResolvedValue(new Blob(['x']));
      const asked: string[] = [];
      const isCurrent = (path: string) => {
        asked.push(path);
        return path !== P1;
      };

      const done = holdSavedImages(A, [P1, P2], isCurrent);
      await vi.waitFor(() => expect(FakeImage.all).toHaveLength(1));
      loadImages();
      await done;

      expect(asked.sort()).toEqual([P1, P2]);
      expect(heldImageUrl(A, P2)).not.toBeNull();
      expect(heldImageUrl(A, P1)).toBeNull();
      expect(FakeImage.all).toHaveLength(1);
    });

    it('re-checks the session before each hold: a sign-out mid-batch stops the rest', async () => {
      mockReadCachedImage.mockResolvedValue(new Blob(['x']));
      let current = true;
      const isCurrent = () => {
        const answer = current;
        current = false;
        return answer;
      };

      const done = holdSavedImages(A, [P1, P2], isCurrent);
      await vi.waitFor(() => expect(createObjectURL).toHaveBeenCalledTimes(1));
      loadImages();
      await done;

      expect(FakeImage.all).toHaveLength(1);
    });

    it('swallows a cache read that rejects', async () => {
      mockReadCachedImage.mockRejectedValue(new Error('IDB is gone'));

      await expect(holdSavedImages(A, [P1], () => true)).resolves.toBeUndefined();

      expect(heldImageUrl(A, P1)).toBeNull();
    });

    it('swallows a cache read that throws at once, as a missing function does', async () => {
      mockReadCachedImage.mockImplementation(() => {
        throw new TypeError('readCachedImage is not a function');
      });

      await expect(holdSavedImages(A, [P1, P2], () => true)).resolves.toBeUndefined();

      expect(heldImageUrl(A, P1)).toBeNull();
    });

    it('waits at most the timeout on a picture that never loads, and never throws', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      mockReadCachedImage.mockResolvedValue(new Blob(['never loads']));

      const done = holdSavedImages(A, [P1], () => true);
      await vi.advanceTimersByTimeAsync(HOLD_TIMEOUT_MS - 1);
      expect(await settled(done)).toBe(false);
      await vi.advanceTimersByTimeAsync(1);

      await expect(done).resolves.toBeUndefined();
      // The picture is still held, so nothing reads it again, but no row starts
      // on it while it loads: it may load later, and a row can use it then
      expect(unheldImagePaths(A, [P1])).toEqual([]);
      expect(heldImageUrl(A, P1)).toBeNull();
      loadImages();
      expect(heldImageUrl(A, P1)).not.toBeNull();
    });

    it('a picture that fails to load is dropped and the batch still ends', async () => {
      mockReadCachedImage.mockResolvedValue(new Blob(['bad']));

      const done = holdSavedImages(A, [P1], () => true);
      await vi.waitFor(() => expect(FakeImage.all).toHaveLength(1));
      FakeImage.all[0].onerror?.();
      await done;

      expect(heldImageUrl(A, P1)).toBeNull();
      // Gone from the held list, not only unanswered: the next batch reads it again
      expect(unheldImagePaths(A, [P1])).toEqual([P1]);
      expect(revokeObjectURL).toHaveBeenCalledTimes(1);
    });
  });
});
