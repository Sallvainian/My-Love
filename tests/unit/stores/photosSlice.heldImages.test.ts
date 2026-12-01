/**
 * photosSlice — the held images of the gallery's pages (epic 15, story 15.4).
 *
 * The saved images of a list's first page (20 photos) are held in memory
 * BEFORE the list enters the store (the saved copy in `loadPhotos` and
 * `showSavedPhotos`, and a server answer), so a tile draws its photo in its
 * first frame. `holdPhotoPage(from)` holds each next page before the gallery
 * reveals it, and `releasePhotoPages()` lets the pages after the first go.
 * A photo that left the list, or another account's photo, is never held.
 *
 * `heldImages` is replaced by recording spies, so what is asserted is the order
 * (hold, then the list shows) and the scoping the slice passes, not the loads.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { create, type StateCreator } from 'zustand';

const listAllPhotos = vi.fn();
const deletePhotoService = vi.fn();
vi.mock('../../../src/services/photoService', () => ({
  photoService: {
    listAllPhotos: () => listAllPhotos(),
    uploadPhoto: vi.fn(),
    deletePhoto: (photoId: string) => deletePhotoService(photoId),
    checkStorageQuota: vi.fn(),
  },
}));

const savedCopies = new Map<string, unknown>();
const readLocalCopy = vi.fn();
vi.mock('../../../src/services/localCopy', () => ({
  readLocalCopy: (userId: string, kind: string) => readLocalCopy(userId, kind),
  writeLocalCopy: async (userId: string, kind: string, value: unknown) => {
    savedCopies.set(`${userId}|${kind}`, value);
  },
  registerLocalCopy: vi.fn(),
}));

vi.mock('../../../src/services/photoImageCache', () => ({
  PHOTOS_PER_PAGE: 20,
  deletePhotoImages: vi.fn(async () => {}),
  requestPhotoImageFill: vi.fn(async () => {}),
}));

/** What `holdSavedImages` was asked, with the list the store showed at that moment. */
interface HoldCall {
  userId: string;
  paths: string[];
  isCurrent: (path: string) => boolean;
  /** The store's list when the hold started */
  shownThen: string[];
}
const holds: HoldCall[] = [];
/** Pending holds the test settles by hand; empty means a hold settles at once. */
let holdGate: Promise<void> | null = null;
const releaseImages = vi.fn();
vi.mock('../../../src/services/heldImages', () => ({
  holdSavedImages: async (
    userId: string,
    paths: string[],
    isCurrent: (path: string) => boolean
  ) => {
    holds.push({ userId, paths, isCurrent, shownThen: shownPaths() });
    await holdGate;
  },
  releaseImages: (userId: string, paths: string[]) => releaseImages(userId, paths),
}));

import type { PhotoWithUrls, SupabasePhoto } from '../../../src/services/photoService';
import {
  createPhotosSlice,
  PHOTOS_COPY_KIND,
  type PhotosSlice,
} from '../../../src/stores/slices/photosSlice';
import { createPhotoRow } from '../../support/factories/photos';

const USER_A = 'USER-A-ID';
const USER_B = 'USER-B-ID';

type TestStore = PhotosSlice & { userId: string | null; authSessionVersion: number };

let store: ReturnType<typeof createTestStore>;

function createTestStore() {
  const created = create<TestStore>()(createPhotosSlice as unknown as StateCreator<TestStore>);
  created.setState({ userId: USER_A, authSessionVersion: 1 });
  return created;
}

const shownPaths = () => (store ? store.getState().photos.map((p) => p.storage_path) : []);

/** A server row; `n` orders them (a higher n is older). */
function row(n: number, owner = USER_A): SupabasePhoto {
  return createPhotoRow({
    id: `photo-${n}`,
    user_id: owner,
    storage_path: `${owner}/photo-${n}.jpg`,
    caption: null,
    mime_type: 'image/jpeg',
    created_at: new Date(Date.UTC(2026, 8, 20) - n * 60_000).toISOString(),
  });
}

const pathOf = (n: number, owner = USER_A) => `${owner}/photo-${n}.jpg`;
const rows = (count: number) => Array.from({ length: count }, (_, n) => row(n));
const shown = (r: SupabasePhoto): PhotoWithUrls => ({ ...r, signedUrl: null, isOwn: true });
const firstPage = (count: number) =>
  Array.from({ length: Math.min(count, 20) }, (_, n) => pathOf(n));

function deferred<T = void>() {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  savedCopies.clear();
  holds.length = 0;
  holdGate = null;
  readLocalCopy.mockImplementation(async (userId: string, kind: string) =>
    savedCopies.has(`${userId}|${kind}`) ? savedCopies.get(`${userId}|${kind}`) : null
  );
  listAllPhotos.mockResolvedValue([]);
  store = createTestStore();
});

describe('showSavedPhotos', () => {
  it('holds the first page of the saved list before the list shows', async () => {
    savedCopies.set(`${USER_A}|${PHOTOS_COPY_KIND}`, rows(26).map(shown));
    const gate = deferred();
    holdGate = gate.promise;

    const done = store.getState().showSavedPhotos();
    await vi.waitFor(() => expect(holds).toHaveLength(1));

    // Held for the first 20 paths; the list is not on screen yet
    expect(holds[0].userId).toBe(USER_A);
    expect(holds[0].paths).toEqual(firstPage(26));
    expect(holds[0].shownThen).toEqual([]);
    expect(store.getState().photosLoaded).toBe(false);

    gate.resolve();
    await done;
    expect(store.getState().photos).toHaveLength(26);
    expect(store.getState().photosLoaded).toBe(true);
  });

  it('shows an empty saved list as loaded, so the empty state has no skeleton', async () => {
    savedCopies.set(`${USER_A}|${PHOTOS_COPY_KIND}`, []);

    await store.getState().showSavedPhotos();

    expect(store.getState().photos).toEqual([]);
    expect(store.getState().photosLoaded).toBe(true);
  });

  it('does nothing when there is no copy, no session, or a list is already shown', async () => {
    await store.getState().showSavedPhotos();
    expect(store.getState().photosLoaded).toBe(false);

    savedCopies.set(`${USER_A}|${PHOTOS_COPY_KIND}`, rows(2).map(shown));
    store.setState({ userId: null });
    await store.getState().showSavedPhotos();
    store.setState({ userId: USER_A, photos: [shown(row(7))] });
    await store.getState().showSavedPhotos();

    expect(store.getState().photos).toEqual([shown(row(7))]);
    // Only the first call read the device: signed out and an already shown list do not
    expect(readLocalCopy).toHaveBeenCalledTimes(1);
    expect(holds).toHaveLength(0);
  });

  it('ignores a malformed copy and never throws', async () => {
    savedCopies.set(`${USER_A}|${PHOTOS_COPY_KIND}`, [{ id: 1 }]);

    await expect(store.getState().showSavedPhotos()).resolves.toBeUndefined();

    expect(store.getState().photosLoaded).toBe(false);
    expect(holds).toHaveLength(0);
  });

  it('never throws when the copy read fails', async () => {
    readLocalCopy.mockRejectedValue(new Error('IDB is gone'));

    await expect(store.getState().showSavedPhotos()).resolves.toBeUndefined();

    expect(console.error).toHaveBeenCalledWith(
      '[PhotosSlice] Failed to show the saved photos:',
      expect.any(Error)
    );
  });

  it('shows nothing of the old account when the session changes during the hold', async () => {
    savedCopies.set(`${USER_A}|${PHOTOS_COPY_KIND}`, rows(2).map(shown));
    const gate = deferred();
    holdGate = gate.promise;

    const done = store.getState().showSavedPhotos();
    await vi.waitFor(() => expect(holds).toHaveLength(1));
    store.setState({ userId: USER_B, authSessionVersion: 2 });
    gate.resolve();
    await done;

    expect(store.getState().photos).toEqual([]);
    expect(store.getState().photosLoaded).toBe(false);
    // The hold's own re-check refuses the old session's paths
    expect(holds[0].isCurrent(pathOf(0))).toBe(false);
  });
});

describe('loadPhotos', () => {
  it("holds the copy's first page before the copy shows", async () => {
    savedCopies.set(`${USER_A}|${PHOTOS_COPY_KIND}`, rows(3).map(shown));
    listAllPhotos.mockReturnValue(new Promise(() => {}));
    const gate = deferred();
    holdGate = gate.promise;

    void store.getState().loadPhotos();
    await vi.waitFor(() => expect(holds).toHaveLength(1));

    expect(holds[0].paths).toEqual(firstPage(3));
    expect(holds[0].shownThen).toEqual([]);
    expect(store.getState().photos).toEqual([]);
    gate.resolve();
    await vi.waitFor(() => expect(store.getState().photos).toHaveLength(3));
  });

  it("holds the server answer's first page before the answer shows", async () => {
    // Fresh in this session: the copy is skipped, the answer is what shows
    listAllPhotos.mockResolvedValue(rows(25));
    await store.getState().loadPhotos();
    holds.length = 0;
    const answer = deferred<SupabasePhoto[]>();
    listAllPhotos.mockReturnValue(answer.promise);
    const gate = deferred();
    holdGate = gate.promise;

    const done = store.getState().loadPhotos();
    answer.resolve(rows(25).slice(1));
    await vi.waitFor(() => expect(holds).toHaveLength(1));

    expect(holds[0].paths).toEqual(Array.from({ length: 20 }, (_, n) => pathOf(n + 1)));
    // The earlier answer is still what shows while the new one is held
    expect(store.getState().photos).toHaveLength(25);
    gate.resolve();
    await done;
    expect(store.getState().photos).toHaveLength(24);
  });

  it('releases the image of a photo deleted while its page was held', async () => {
    const answer = deferred<SupabasePhoto[]>();
    listAllPhotos.mockReturnValue(answer.promise);
    const gate = deferred();
    holdGate = gate.promise;

    const done = store.getState().loadPhotos();
    answer.resolve(rows(3));
    await vi.waitFor(() => expect(holds).toHaveLength(1));
    // The delete is confirmed while the answer's page is still being held
    deletePhotoService.mockResolvedValue(true);
    await store.getState().deletePhoto('photo-1');
    gate.resolve();
    await done;

    // The answer is shown without it, and its image does not stay held
    expect(shownPaths()).toEqual([pathOf(0), pathOf(2)]);
    expect(releaseImages).toHaveBeenCalledWith(USER_A, [pathOf(1)]);
  });

  it('releases nothing when every held photo is in the shown list', async () => {
    listAllPhotos.mockResolvedValue(rows(3));

    await store.getState().loadPhotos();

    expect(shownPaths()).toEqual([pathOf(0), pathOf(1), pathOf(2)]);
    expect(releaseImages).toHaveBeenCalledWith(USER_A, []);
  });

  it('a read landing after the wait timed out holds nothing for a photo the store lacks', async () => {
    const answer = deferred<SupabasePhoto[]>();
    listAllPhotos.mockReturnValue(answer.promise);
    const done = store.getState().loadPhotos();
    answer.resolve(rows(3));
    await done;
    // The hold has returned (its wait ended); a photo is deleted before a late read lands
    deletePhotoService.mockResolvedValue(true);
    await store.getState().deletePhoto('photo-1');

    const { isCurrent } = holds[0];
    expect(isCurrent(pathOf(0))).toBe(true);
    expect(isCurrent(pathOf(1))).toBe(false);
  });

  it('a late read for a saved list that was never shown holds nothing', async () => {
    savedCopies.set(`${USER_A}|${PHOTOS_COPY_KIND}`, rows(2).map(shown));
    // A list is on screen by the time the copy's hold returns, so the copy is not shown
    store.setState({ photos: [] });
    const gate = deferred();
    holdGate = gate.promise;

    const done = store.getState().showSavedPhotos();
    await vi.waitFor(() => expect(holds).toHaveLength(1));
    store.setState({ photos: [shown(row(7))], photosLoaded: true });
    gate.resolve();
    await done;

    const { isCurrent } = holds[0];
    expect(store.getState().photos).toEqual([shown(row(7))]);
    expect(isCurrent(pathOf(0))).toBe(false);
    expect(isCurrent(pathOf(7))).toBe(true);
  });

  it('a list answered after sign-out holds and shows nothing', async () => {
    const answer = deferred<SupabasePhoto[]>();
    listAllPhotos.mockReturnValue(answer.promise);
    const done = store.getState().loadPhotos();
    await vi.waitFor(() => expect(listAllPhotos).toHaveBeenCalled());
    store.setState({ userId: null, authSessionVersion: 2 });

    answer.resolve(rows(3));
    await done;

    expect(holds).toHaveLength(0);
    expect(store.getState().photos).toEqual([]);
  });
});

describe('holdPhotoPage', () => {
  it('holds the page that starts at `from`, for the signed-in account', async () => {
    store.setState({ photos: rows(45).map(shown) });

    await store.getState().holdPhotoPage(20);

    expect(holds).toHaveLength(1);
    expect(holds[0].userId).toBe(USER_A);
    expect(holds[0].paths).toEqual(Array.from({ length: 20 }, (_, n) => pathOf(n + 20)));
  });

  it('holds only the photos that remain, on the last page', async () => {
    store.setState({ photos: rows(26).map(shown) });

    await store.getState().holdPhotoPage(20);

    expect(holds[0].paths).toEqual(Array.from({ length: 6 }, (_, n) => pathOf(n + 20)));
  });

  it('holds nothing for a photo that left the list, or after the session changed', async () => {
    store.setState({ photos: rows(25).map(shown) });
    const gate = deferred();
    holdGate = gate.promise;

    const done = store.getState().holdPhotoPage(20);
    await vi.waitFor(() => expect(holds).toHaveLength(1));
    const { isCurrent } = holds[0];
    expect(isCurrent(pathOf(21))).toBe(true);

    store.setState({ photos: rows(25).map(shown).filter((p) => p.id !== 'photo-21') });
    expect(isCurrent(pathOf(21))).toBe(false);
    expect(isCurrent(pathOf(22))).toBe(true);

    store.setState({ userId: USER_B, authSessionVersion: 2 });
    expect(isCurrent(pathOf(22))).toBe(false);
    gate.resolve();
    await done;
  });

  it('resolves when the hold resolves, and does nothing signed out', async () => {
    store.setState({ photos: rows(25).map(shown) });
    const gate = deferred();
    holdGate = gate.promise;
    let settled = false;

    const done = store.getState().holdPhotoPage(20).then(() => (settled = true));
    await vi.waitFor(() => expect(holds).toHaveLength(1));
    expect(settled).toBe(false);
    gate.resolve();
    await done;
    expect(settled).toBe(true);

    holds.length = 0;
    store.setState({ userId: null });
    await store.getState().holdPhotoPage(20);
    expect(holds).toHaveLength(0);
  });
});

describe('releasePhotoPages', () => {
  it('releases every photo after the first page, not the first page', () => {
    store.setState({ photos: rows(45).map(shown) });

    store.getState().releasePhotoPages();

    expect(releaseImages).toHaveBeenCalledTimes(1);
    expect(releaseImages).toHaveBeenCalledWith(
      USER_A,
      Array.from({ length: 25 }, (_, n) => pathOf(n + 20))
    );
  });

  it('does nothing signed out', () => {
    store.setState({ photos: rows(45).map(shown), userId: null });

    store.getState().releasePhotoPages();

    expect(releaseImages).not.toHaveBeenCalled();
  });
});
