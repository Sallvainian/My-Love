/**
 * E2E: a Photos tile draws a reduced copy of its photo, never the full-size
 * original.
 *
 * Photos are stored at up to 2048 px a side. Story 15.4 made each tile of the
 * gallery's first page start on the saved picture held in memory, drawn in
 * the frame the tile is inserted (`decoding="sync"`), and that picture was the
 * original. WebKit, the engine of Safari and the iOS shell, decodes such a
 * picture on the main thread inside that frame, so a dock tap on Photos waited
 * for twenty full-size decodes before Photos showed. Each photo is now held as
 * its tile copy, whose shorter side is 768 px (`src/services/photoTileImage.ts`),
 * made once from the saved original and saved beside it in the image cache.
 *
 * The drawn size is what this measures: the tile's `<img>` reports the
 * picture's own size (`naturalWidth`/`naturalHeight`), 2048 x 1536 when it
 * draws the original. A photo saved before copies existed is held as its
 * original at start-up (making copies would hold start-up up), gets its copy
 * just after, and the copy takes the original's place while the gallery is
 * closed, or as it closes, never under a tile on screen. Measured frame by frame as in
 * `photos-saved-tiles.spec.ts` (whose 2x2 PNGs never get a copy), the copy
 * still shows from the first frame, with no grey box or fade.
 */
import type { Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import {
  expectTilesShownAtOnce,
  installFirstFrames,
  letFramesPass,
  startFrames,
  startFramesOnNextLoad,
  stopRecording,
} from '../../support/helpers/first-frames';
import { imageCached, readStore, signedInUserId } from '../../support/helpers/indexed-db';
import { homeShown } from '../../support/helpers/love-notes-first-frame';
import { navigateTo } from '../../support/helpers/navigation';
import { expectAlbumIsSeeded, seedPhotos, tile } from '../../support/helpers/photos';
import { PHOTOS_LIST_READ } from '../../support/helpers/reads';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

/** The size a photo is stored at, after the upload's resize. */
const ORIGINAL = { width: 2048, height: 1536 };
/** Its tile copy: the shorter side 768 px, the same shape. */
const TILE_COPY = { width: 1024, height: 768 };

/** A JPEG of `width` x `height` with a gradient in it, made by the page's canvas. */
async function jpegOf(page: Page, width: number, height: number): Promise<Buffer> {
  const base64 = await page.evaluate(
    async ({ w, h }) => {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const context = canvas.getContext('2d')!;
      const gradient = context.createLinearGradient(0, 0, w, h);
      gradient.addColorStop(0, '#c83c5a');
      gradient.addColorStop(1, '#3c6ec8');
      context.fillStyle = gradient;
      context.fillRect(0, 0, w, h);
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('toBlob failed'))),
          'image/jpeg',
          0.8
        )
      );
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let binary = '';
      for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      }
      return btoa(binary);
    },
    { w: width, h: height }
  );
  return Buffer.from(base64, 'base64');
}

/** The size of the picture the photo's tile draws, once it has drawn one. */
async function drawnSize(page: Page, caption: string) {
  const image = tile(page, caption).getByTestId('photo-grid-item-image');
  await expect(image).toHaveJSProperty('complete', true);
  await expect(image).not.toHaveJSProperty('naturalWidth', 0);
  return image.evaluate((el: HTMLImageElement) => ({
    width: el.naturalWidth,
    height: el.naturalHeight,
  }));
}

interface BlobUrl {
  size: number;
  revoked: boolean;
  /** Loaded by an `<img>` not in the page: a picture being held in memory. */
  heldLoaded: boolean;
}

/**
 * Record, from the page's first line, each blob URL made with its blob's size,
 * whether it has been revoked (a held picture's URL is revoked when it is
 * replaced) and whether an `<img>` outside the page has loaded it (a picture
 * being held, or a copy loading to replace one).
 */
async function recordBlobUrls(page: Page) {
  await page.addInitScript(() => {
    const urls = new Map<string, BlobUrl>();
    (window as unknown as { __blobUrls: typeof urls }).__blobUrls = urls;
    const create = URL.createObjectURL.bind(URL);
    const revoke = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = (source: Blob | MediaSource) => {
      const url = create(source);
      urls.set(url, {
        size: source instanceof Blob ? source.size : -1,
        revoked: false,
        heldLoaded: false,
      });
      return url;
    };
    URL.revokeObjectURL = (url: string) => {
      const entry = urls.get(url);
      if (entry) entry.revoked = true;
      revoke(url);
    };
    const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')!;
    Object.defineProperty(HTMLImageElement.prototype, 'src', {
      configurable: true,
      enumerable: src.enumerable,
      get(this: HTMLImageElement) {
        return src.get!.call(this);
      },
      set(this: HTMLImageElement, value: string) {
        const entry = urls.get(value);
        if (entry && !this.isConnected) {
          this.addEventListener('load', () => (entry.heldLoaded = true), { once: true });
        }
        src.set!.call(this, value);
      },
    });
  });
}

/** The blob URLs made since the load for a blob of `size` bytes. */
async function blobUrlsOfSize(page: Page, size: number): Promise<BlobUrl[]> {
  return page.evaluate(
    (bytes) =>
      [...(window as unknown as { __blobUrls: Map<string, BlobUrl> }).__blobUrls.values()].filter(
        (entry) => entry.size === bytes
      ),
    size
  );
}

/** Whether every blob URL made for a blob of `size` bytes since the load has been revoked. */
async function urlsOfSizeRevoked(page: Page, size: number): Promise<boolean> {
  const made = await blobUrlsOfSize(page, size);
  return made.length > 0 && made.every((entry) => entry.revoked);
}

/** Whether a picture of `size` bytes has loaded outside the page, to be held. */
async function heldPictureLoaded(page: Page, size: number): Promise<boolean> {
  return (await blobUrlsOfSize(page, size)).some((entry) => entry.heldLoaded);
}

/** Take the tile copy out of the photo's image-cache row, as a device cached it before copies. */
async function dropSavedTileCopy(page: Page, path: string) {
  const userId = await signedInUserId(page);
  await page.evaluate(
    async ({ key }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open('my-love-db');
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      try {
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction('image-cache', 'readwrite');
          const store = tx.objectStore('image-cache');
          const get = store.get(key);
          get.onsuccess = () => {
            const row = get.result as Record<string, unknown>;
            delete row.tile;
            store.put(row);
          };
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error);
        });
      } finally {
        db.close();
      }
    },
    { key: [userId!, path] }
  );
}

/**
 * Take the photo's saved copy out, as on a device that cached the photo before
 * copies existed, with nothing left to write it back: the copy is saved, and a
 * reload that starts on it (so no copy is asked for, and the cached image is not
 * downloaded or written again) has drawn it.
 */
async function dropCopyWhileIdle(page: Page, photo: { path: string; caption: string }) {
  await expect.poll(() => savedTileCopyBytes(page, photo.path)).toBeGreaterThan(0);
  await page.reload();
  expect(await drawnSize(page, photo.caption), 'premise: started on the saved copy').toEqual(
    TILE_COPY
  );
  await dropSavedTileCopy(page, photo.path);
}

/**
 * Seed one 2048 x 1536 JPEG photo and open Photos online until its original
 * is saved on the device; the tile, with nothing saved yet, draws the
 * original it downloaded.
 */
async function seedAndPrime(
  page: Page,
  supabaseAdmin: Parameters<typeof seedPhotos>[0],
  cleanup: Parameters<typeof seedPhotos>[1]
) {
  await dismissWelcomeSplash(page);
  await installFirstFrames(page);
  await page.goto('/');
  await homeShown(page);
  const original = await jpegOf(page, ORIGINAL.width, ORIGINAL.height);
  const [photo] = await seedPhotos(supabaseAdmin, cleanup, 1, 'tile-copy', {
    bytes: original,
    contentType: 'image/jpeg',
    extension: 'jpg',
  });
  await expectAlbumIsSeeded(supabaseAdmin, [photo]);
  await page.goto('/photos');
  await expect(tile(page, photo.caption)).toBeVisible();
  await expect.poll(() => imageCached(page, photo.path)).toBe(true);
  expect(await drawnSize(page, photo.caption), 'premise: the stored photo is full size').toEqual(
    ORIGINAL
  );
  return { photo, original };
}

/** The dock opens Photos from Home on the tile copy, from the first frame. */
async function dockOpensOnTileCopy(page: Page, caption: string) {
  await startFrames(page);
  await navigateTo(page, 'photos');
  expect(await drawnSize(page, caption)).toEqual(TILE_COPY);
  await letFramesPass(page, 40);
  expectTilesShownAtOnce(await stopRecording(page), { captions: [caption] });
}

/** Bytes of the tile copy saved beside the photo's image on the device, or null. */
async function savedTileCopyBytes(page: Page, path: string): Promise<number | null> {
  const userId = await signedInUserId(page);
  const row = await readStore<{ tile?: { blobSize?: number } }>(page, 'image-cache', {
    op: 'get',
    key: [userId!, path],
  });
  return row?.tile?.blobSize ?? null;
}

test.describe('A Photos tile draws its photo from a reduced copy', () => {
  test('[P1] the dock and a reload open Photos on the tile copy, not the 2048 px original', async ({
    page,
    supabaseAdmin,
    cleanup,
  }) => {
    await recordBlobUrls(page);
    // GIVEN: Photos was opened online, so the original is saved on the device
    // and held; its copy is made, saved and loaded after the tile showed the
    // original, and takes the original's place once Photos closes
    const { photo, original } = await seedAndPrime(page, supabaseAdmin, cleanup);
    await expect.poll(() => savedTileCopyBytes(page, photo.path)).toBeGreaterThan(0);
    const copyBytes = (await savedTileCopyBytes(page, photo.path))!;
    await expect.poll(() => heldPictureLoaded(page, copyBytes)).toBe(true);
    await navigateTo(page, 'home');
    await homeShown(page);
    await expect.poll(() => urlsOfSizeRevoked(page, original.length)).toBe(true);

    // WHEN: the dock opens Photos from Home
    await startFrames(page);
    await navigateTo(page, 'photos');

    // THEN: the tile draws the reduced copy, saved beside the original, from
    // the first frame
    expect(await drawnSize(page, photo.caption)).toEqual(TILE_COPY);
    await letFramesPass(page, 40);
    expectTilesShownAtOnce(await stopRecording(page), { captions: [photo.caption] });

    // AND: after a reload, the copy saved on the device, from the first frame
    await startFramesOnNextLoad(page);
    await page.reload();
    expect(await drawnSize(page, photo.caption)).toEqual(TILE_COPY);
    await letFramesPass(page, 40);
    expectTilesShownAtOnce(await stopRecording(page), {
      reload: true,
      captions: [photo.caption],
    });
  });

  test('[P1] a photo saved before copies gets one after start-up, and the dock then opens on it', async ({
    page,
    supabaseAdmin,
    cleanup,
  }) => {
    await recordBlobUrls(page);
    const { photo, original } = await seedAndPrime(page, supabaseAdmin, cleanup);
    await dropCopyWhileIdle(page, photo);
    expect(await savedTileCopyBytes(page, photo.path), 'premise: no copy saved').toBeNull();

    // WHEN: the app starts on Home: the original is held, its copy made after
    await page.goto('/');
    await homeShown(page);
    await expect.poll(() => savedTileCopyBytes(page, photo.path)).toBeGreaterThan(0);
    // The held original is let go as its copy takes its place
    await expect.poll(() => urlsOfSizeRevoked(page, original.length)).toBe(true);

    // THEN: the dock opens Photos on the copy
    await dockOpensOnTileCopy(page, photo.caption);
  });

  test('[P1] a copy made while Photos is open takes the original’s place once Photos closes', async ({
    page,
    supabaseAdmin,
    cleanup,
  }) => {
    await recordBlobUrls(page);
    const { photo, original } = await seedAndPrime(page, supabaseAdmin, cleanup);
    await dropCopyWhileIdle(page, photo);

    // GIVEN: the app starts on Photos, which draws the original while the copy
    // is made; the list read is held so that its answer, which redraws the
    // tiles, lands only after the copy has loaded
    let releaseList!: () => void;
    const listHeld = new Promise<void>((resolve) => (releaseList = resolve));
    await page.route(PHOTOS_LIST_READ, async (route) => {
      await listHeld;
      await route.continue();
    });
    try {
      await startFramesOnNextLoad(page);
      await page.goto('/photos');
      await expect(tile(page, photo.caption)).toBeVisible();
      const image = tile(page, photo.caption).getByTestId('photo-grid-item-image');
      const shownSrc = await image.getAttribute('src');
      await expect.poll(() => savedTileCopyBytes(page, photo.path)).toBeGreaterThan(0);
      const copyBytes = (await savedTileCopyBytes(page, photo.path))!;
      // The copy has loaded to take the original's place: Photos is open, so it does not
      await expect.poll(() => heldPictureLoaded(page, copyBytes)).toBe(true);
      expect(await urlsOfSizeRevoked(page, original.length), 'the original stays held').toBe(false);

      // The list's answer redraws the tiles; the one on screen keeps its picture
      const listRead = page.waitForResponse(PHOTOS_LIST_READ);
      releaseList();
      await listRead;
      await letFramesPass(page, 40);
      expect(await image.getAttribute('src'), 'the tile keeps its picture').toBe(shownSrc);
      expect(await drawnSize(page, photo.caption)).toEqual(ORIGINAL);
      expectTilesShownAtOnce(await stopRecording(page), {
        reload: true,
        captions: [photo.caption],
      });
    } finally {
      releaseList();
      await page.unrouteAll({ behavior: 'ignoreErrors' });
    }

    // WHEN: Photos closes
    await navigateTo(page, 'home');
    await homeShown(page);
    await expect.poll(() => urlsOfSizeRevoked(page, original.length)).toBe(true);

    // THEN: the dock opens Photos on the copy
    await dockOpensOnTileCopy(page, photo.caption);
  });
});
