/**
 * photoService.checkStorageQuota, and the limits `uploadPhoto` takes from it
 * (trace PHOTO-04).
 *
 * How full storage is was never worked out in a test: every other file mocks
 * `checkStorageQuota` and hands the store a ready-made percent (97, 85, 87).
 * Here the real service adds up the signed-in person's own `file_size`s over
 * the in-memory backend, and the real store action (`createPhotosSlice`) runs
 * over that service, so the 1 GB figure, "own photos only" and the 80 and 95
 * percent lines are each decided by the app's code.
 *
 * Each limit is decided once, by the level the service names (`approaching`,
 * `critical`): the action reads it before the upload, and the upload itself and
 * the action's second read go by it too. The service's own answers pin its two
 * lines; the action's are pinned by an upload on each side of them.
 *
 * The service works its level out from the exact percent and answers the
 * percent rounded to one decimal, for the messages. From 94.95 and from 79.95
 * the rounded figure already reads 95 and 80 while the level is still the one
 * below, so an upload at each of those two byte counts pins that the action
 * goes by the level (DW-682).
 *
 * No whole percent of 1 GB is a whole number of bytes, so `bytesAt` gives the
 * smallest byte count at or above a percent. An upload here adds 1,024 bytes,
 * which moves no percent. The partner always holds 900 MB, which never counts.
 *
 * The backend, its builder and the Storage fake live in
 * `./fakePhotosBackend.ts`, shared with `./photoService.idempotency.test.ts`.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CHECK_VIOLATION_CODE } from '../../support/sqlstate';
import {
  PARTNER_ID,
  USER_ID,
  backend,
  photosQuery,
  photosStorage,
  photosStore,
  seedPhotoRow,
  uploadInput as jpegInput,
} from './fakePhotosBackend';

vi.mock('@/api/supabaseClient', () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: { id: USER_ID } } }) },
    from: (table: string) => {
      if (table !== 'photos') throw new Error(`unmodelled table ${table}`);
      return photosQuery();
    },
    storage: { from: () => photosStorage() },
  },
}));

import { photoService } from '@/services/photoService';

const MB = 1024 * 1024;
const ONE_GB = 1024 * 1024 * 1024;

/** The smallest number of bytes that is at least `percent` of 1 GB. */
function bytesAt(percent: number): number {
  return Math.ceil((percent / 100) * ONE_GB);
}

/**
 * Own photos adding up to exactly `bytesAt(percent)`, in two rows so the sum
 * is the service's, beside a partner's 900 MB.
 */
function fillOwnStorageTo(percent: number) {
  const total = bytesAt(percent);
  seedPhotoRow(USER_ID, 300 * MB);
  seedPhotoRow(USER_ID, total - 300 * MB);
  seedPhotoRow(PARTNER_ID, 900 * MB);
}

/** The shared 1,024-byte JPEG, under a key that names where its file lands. */
const uploadInput = () => jpegInput({ idempotencyKey: 'quota-key' });

/** The backend's own rows of USER_ID and its stored files, counted. */
function stored() {
  return {
    ownRows: backend.rows.filter((r) => r.user_id === USER_ID).length,
    files: backend.objects.size,
  };
}

beforeEach(() => {
  backend.reset();
  // The service logs a refused or failed upload and a storage warning; what
  // the action answers and the store holds is under test, not the noise.
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('photoService.checkStorageQuota', () => {
  it("adds up the person's own photos against 1 GB, and leaves the partner's out", async () => {
    seedPhotoRow(USER_ID, 300 * MB);
    seedPhotoRow(USER_ID, 212 * MB);
    seedPhotoRow(PARTNER_ID, 900 * MB);

    await expect(photoService.checkStorageQuota()).resolves.toEqual({
      used: 536_870_912,
      quota: 1_073_741_824,
      percent: 50,
      warning: 'none',
    });
  });

  it.each([
    [79, 848_256_041, 'none'],
    [80, 858_993_460, 'approaching'],
    [94, 1_009_317_315, 'approaching'],
    [95, 1_020_054_733, 'critical'],
  ])('at %i percent of 1 GB (%i bytes) answers %s', async (percent, bytes, warning) => {
    // Premise: the bytes written out here are what `fillOwnStorageTo` seeds.
    expect(bytesAt(percent)).toBe(bytes);
    fillOwnStorageTo(percent);

    await expect(photoService.checkStorageQuota()).resolves.toEqual({
      used: bytes,
      quota: 1_073_741_824,
      percent,
      warning,
    });
  });
});

describe('uploadPhoto at the 95 percent line', () => {
  it('uploads at 94 percent', async () => {
    fillOwnStorageTo(94);
    const before = stored();
    expect(before).toEqual({ ownRows: 2, files: 0 });
    const store = photosStore();

    await expect(store.getState().uploadPhoto(uploadInput())).resolves.toEqual({ success: true });

    expect(store.getState().error).toBeNull();
    expect(stored()).toEqual({ ownRows: 3, files: 1 });
    expect(backend.objects.get(`${USER_ID}/quota-key.jpeg`)).toEqual({ size: 1024 });
    expect(backend.rows.at(-1)).toEqual(
      expect.objectContaining({
        user_id: USER_ID,
        storage_path: `${USER_ID}/quota-key.jpeg`,
        file_size: 1024,
      })
    );
  });

  it('refuses at 95 percent with the reason, and stores nothing', async () => {
    fillOwnStorageTo(95);
    expect(stored()).toEqual({ ownRows: 2, files: 0 });
    const store = photosStore();

    const refusal = 'Storage nearly full (95%) - delete photos to continue';
    await expect(store.getState().uploadPhoto(uploadInput())).resolves.toEqual({
      success: false,
      error: refusal,
    });

    // The refusal has been answered and stored before anything is counted absent.
    expect(store.getState().error).toBe(refusal);
    expect(stored()).toEqual({ ownRows: 2, files: 0 });
    expect(store.getState().photos).toEqual([]);
  });

  it('uploads at 94.95 percent, where the rounded figure already reads 95 (DW-682)', async () => {
    expect(bytesAt(94.95)).toBe(1_019_517_862);
    fillOwnStorageTo(94.95);
    // Premise: the service still names this `approaching`, beside a percent of 95.
    await expect(photoService.checkStorageQuota()).resolves.toEqual({
      used: 1_019_517_862,
      quota: 1_073_741_824,
      percent: 95,
      warning: 'approaching',
    });
    expect(stored()).toEqual({ ownRows: 2, files: 0 });
    const store = photosStore();

    await expect(store.getState().uploadPhoto(uploadInput())).resolves.toEqual({ success: true });

    expect(store.getState().error).toBeNull();
    expect(stored()).toEqual({ ownRows: 3, files: 1 });
    expect(backend.objects.get(`${USER_ID}/quota-key.jpeg`)).toEqual({ size: 1024 });
    // Under the line it is warned about, with the same rounded figure.
    expect(store.getState().storageWarning).toBe(
      'Storage 95% full - consider deleting old photos'
    );
  });
});

describe('uploadPhoto at the 80 percent line', () => {
  it('raises no warning at 79 percent', async () => {
    fillOwnStorageTo(79);
    const store = photosStore();

    await expect(store.getState().uploadPhoto(uploadInput())).resolves.toEqual({ success: true });

    // The upload finished (its row and file are stored) before the warning is
    // checked absent.
    expect(stored()).toEqual({ ownRows: 3, files: 1 });
    expect(store.getState().storageWarning).toBeNull();
  });

  it('raises no warning at 79.95 percent, where the rounded figure already reads 80 (DW-682)', async () => {
    expect(bytesAt(79.95)).toBe(858_456_589);
    fillOwnStorageTo(79.95);
    // Premise: the service still names this `none`, beside a percent of 80.
    await expect(photoService.checkStorageQuota()).resolves.toEqual({
      used: 858_456_589,
      quota: 1_073_741_824,
      percent: 80,
      warning: 'none',
    });
    const store = photosStore();

    await expect(store.getState().uploadPhoto(uploadInput())).resolves.toEqual({ success: true });

    // The upload finished (its row and file are stored) before the warning is
    // checked absent.
    expect(stored()).toEqual({ ownRows: 3, files: 1 });
    expect(store.getState().storageWarning).toBeNull();
  });

  it('warns at 80 percent after a finished upload', async () => {
    fillOwnStorageTo(80);
    const store = photosStore();

    await expect(store.getState().uploadPhoto(uploadInput())).resolves.toEqual({ success: true });

    expect(stored()).toEqual({ ownRows: 3, files: 1 });
    expect(store.getState().storageWarning).toBe(
      'Storage 80% full - consider deleting old photos'
    );
  });

  it('warns at 80 percent when the upload then fails', async () => {
    fillOwnStorageTo(80);
    const store = photosStore();
    // The row write is refused, so the only warning is the one raised before
    // the upload: the read after it never runs.
    backend.errorCode = CHECK_VIOLATION_CODE;
    backend.failNextInsert = true;

    const failure = 'Some values are not allowed - check length and format limits';
    await expect(store.getState().uploadPhoto(uploadInput())).resolves.toEqual({
      success: false,
      error: failure,
    });

    expect(store.getState().error).toBe(failure);
    expect(stored()).toEqual({ ownRows: 2, files: 0 });
    expect(store.getState().storageWarning).toBe(
      'Storage 80% full - consider deleting old photos'
    );
  });
});
