/**
 * photosSlice — `showSavedPhotos`, start-up's read of the saved photo list.
 *
 * Start-up awaits it so a reload onto Photos opens on the grid. It puts the
 * saved `photos` copy in the store only while the list is empty and this
 * session has no server answer, and it reads no tile picture: each tile fills
 * in from the image cache (story 15.4's held pictures were reverted by the
 * owner, 2026-12-04).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { create, type StateCreator } from 'zustand';

vi.mock('../../../src/services/photoService', () => ({
  photoService: {
    listAllPhotos: vi.fn(async () => []),
    uploadPhoto: vi.fn(),
    deletePhoto: vi.fn(),
    checkStorageQuota: vi.fn(),
  },
}));

const savedCopies = new Map<string, unknown>();
const readLocalCopy = vi.fn();
vi.mock('../../../src/services/localCopy', () => ({
  readLocalCopy: (userId: string, kind: string) => readLocalCopy(userId, kind),
  writeLocalCopy: vi.fn(async () => {}),
  registerLocalCopy: vi.fn(),
}));

vi.mock('../../../src/services/photoImageCache', () => ({
  deletePhotoImages: vi.fn(async () => {}),
  requestPhotoImageFill: vi.fn(async () => {}),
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

function createTestStore() {
  const created = create<TestStore>()(createPhotosSlice as unknown as StateCreator<TestStore>);
  created.setState({ userId: USER_A, authSessionVersion: 1 });
  return created;
}

let store: ReturnType<typeof createTestStore>;

/** A server row; `n` orders them (a higher n is older). */
function row(n: number): SupabasePhoto {
  return createPhotoRow({
    id: `photo-${n}`,
    user_id: USER_A,
    storage_path: `${USER_A}/photo-${n}.jpg`,
    caption: null,
    mime_type: 'image/jpeg',
    created_at: new Date(Date.UTC(2026, 8, 20) - n * 60_000).toISOString(),
  });
}

const rows = (count: number) => Array.from({ length: count }, (_, n) => row(n));
const shown = (r: SupabasePhoto): PhotoWithUrls => ({ ...r, signedUrl: null, isOwn: true });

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
  readLocalCopy.mockImplementation(async (userId: string, kind: string) =>
    savedCopies.has(`${userId}|${kind}`) ? savedCopies.get(`${userId}|${kind}`) : null
  );
  store = createTestStore();
});

describe('showSavedPhotos', () => {
  it('shows the whole saved list as loaded', async () => {
    savedCopies.set(`${USER_A}|${PHOTOS_COPY_KIND}`, rows(26).map(shown));

    await store.getState().showSavedPhotos();

    expect(store.getState().photos).toEqual(rows(26).map(shown));
    expect(store.getState().photosLoaded).toBe(true);
    expect(readLocalCopy).toHaveBeenCalledWith(USER_A, PHOTOS_COPY_KIND);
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
  });

  it('ignores a malformed copy and never throws', async () => {
    savedCopies.set(`${USER_A}|${PHOTOS_COPY_KIND}`, [{ id: 1 }]);

    await expect(store.getState().showSavedPhotos()).resolves.toBeUndefined();

    expect(store.getState().photosLoaded).toBe(false);
    expect(console.error).toHaveBeenCalledWith('[PhotosSlice] Ignoring a malformed photos copy');
  });

  it('never throws when the copy read fails', async () => {
    readLocalCopy.mockRejectedValue(new Error('IDB is gone'));

    await expect(store.getState().showSavedPhotos()).resolves.toBeUndefined();

    expect(console.error).toHaveBeenCalledWith(
      '[PhotosSlice] Failed to show the saved photos:',
      expect.any(Error)
    );
  });

  it('shows nothing of the old account when the session changes during the read', async () => {
    const read = deferred<unknown>();
    readLocalCopy.mockReturnValue(read.promise);

    const done = store.getState().showSavedPhotos();
    store.setState({ userId: USER_B, authSessionVersion: 2 });
    read.resolve(rows(2).map(shown));
    await done;

    expect(store.getState().photos).toEqual([]);
    expect(store.getState().photosLoaded).toBe(false);
  });
});
