/**
 * photoService.uploadPhoto — a retried upload must not duplicate the photo
 *
 * Vector: the storage upload and the photos insert both succeed server-side but
 * the response is lost. The UI shows Retry; the retry used to mint a fresh
 * crypto.randomUUID() storage path, so the same picture landed in the shared
 * gallery twice, both copies counting against the 1GB quota.
 *
 * No test file referenced photoService before this one -- `uploadPhoto` had
 * zero hits anywhere in the suite, and the two photo E2E specs only open the
 * modal and accept a file, never driving handleRetry.
 *
 * The fake models the real constraint: photos.storage_path is UNIQUE, so a
 * stable path is what makes the retry resolve instead of duplicating. No
 * migration was needed for this fix.
 *
 * The backend, its builder and the Storage fake live in
 * `./fakePhotosBackend.ts`, shared with `./photoService.storageQuota.test.ts`.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CHECK_VIOLATION_CODE, NOT_NULL_VIOLATION } from '../../support/sqlstate';
import {
  USER_ID,
  backend,
  photosQuery,
  photosStorage,
  photosStore,
  uploadInput,
} from './fakePhotosBackend';

// The 1GB free tier: src/services/photoService.ts STORAGE_QUOTA (module-private).
const STORAGE_QUOTA_BYTES = 1024 * 1024 * 1024;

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

describe('photoService upload idempotency', () => {
  beforeEach(() => {
    backend.reset();
    // Quota check runs before every upload and hits storage.list()
    vi.spyOn(photoService, 'checkStorageQuota').mockResolvedValue({
      used: 0,
      quota: STORAGE_QUOTA_BYTES,
      percent: 0,
      warning: 'none',
    });
  });

  const insertFailures = [
    [CHECK_VIOLATION_CODE, 'Some values are not allowed - check length and format limits'],
    [NOT_NULL_VIOLATION, 'Upload failed - no photo returned'],
  ];

  /** A photos store for USER_ID whose next row insert fails with `code`. */
  function storeWithFailingInsert(code: string) {
    const store = photosStore();
    backend.errorCode = code;
    backend.failNextInsert = true;
    return store;
  }

  it.each(insertFailures)('routes %s through the real service into the store result', async (code, expected) => {
    const store = storeWithFailingInsert(code);
    const result = await store.getState().uploadPhoto(uploadInput({ idempotencyKey: 'check-key' }));
    expect(result).toEqual({ success: false, error: expected });
    expect(store.getState().error).toBe(expected);
  });

  it.each(insertFailures)('rolls back the stored object and row after a %s failure', async (code) => {
    const store = storeWithFailingInsert(code);
    await store.getState().uploadPhoto(uploadInput({ idempotencyKey: 'check-key' }));
    expect(backend.objects.size).toBe(0);
    expect(backend.rows).toHaveLength(0);
  });

  it.each(insertFailures)('a retry under the same key after a %s failure lands one row', async (code) => {
    const store = storeWithFailingInsert(code);
    await store.getState().uploadPhoto(uploadInput({ idempotencyKey: 'check-key' }));
    await expect(store.getState().uploadPhoto(uploadInput({ idempotencyKey: 'check-key' }))).resolves.toEqual({ success: true });
    expect(backend.rows[0].storage_path).toBe(`${USER_ID}/check-key.jpeg`);
    expect(backend.rows).toHaveLength(1);
  });

  it('keeps the service null contract and CHECK rollback safety for a committed row', async () => {
    const input = uploadInput({ idempotencyKey: 'committed-check' });
    await photoService.uploadPhoto(input);
    backend.errorCode = CHECK_VIOLATION_CODE;
    backend.failNextInsert = true;
    const callback = vi.fn();
    await expect(photoService.uploadPhoto(input, callback)).resolves.toBeNull();
    expect(callback).toHaveBeenCalledWith('Some values are not allowed - check length and format limits');
    expect(backend.objects.size).toBe(1);
    expect(backend.rows).toHaveLength(1);
  });

  it('a retry under the same key resolves to the first upload', async () => {
    const key = 'upload-key-1';

    const first = await photoService.uploadPhoto(uploadInput({ idempotencyKey: key }));
    // The response was lost, so the user taps Retry and the whole upload reruns.
    const retried = await photoService.uploadPhoto(uploadInput({ idempotencyKey: key }));

    expect(backend.rows).toHaveLength(1);
    expect(backend.objects.size).toBe(1);
    expect(retried?.id).toBe(first?.id);
  });

  it('does not delete the stored object when resolving a duplicate', async () => {
    // The rollback path removes the storage object on insert failure. A
    // conflict is not a failure -- deleting here would strand the surviving
    // row pointing at a file that no longer exists.
    const key = 'upload-key-2';
    await photoService.uploadPhoto(uploadInput({ idempotencyKey: key }));
    const path = backend.rows[0].storage_path;

    await photoService.uploadPhoto(uploadInput({ idempotencyKey: key }));

    expect(backend.objects.has(path)).toBe(true);
  });

  it('two genuinely different uploads both land', async () => {
    await photoService.uploadPhoto(uploadInput({ idempotencyKey: 'a' }));
    await photoService.uploadPhoto(uploadInput({ idempotencyKey: 'b' }));

    expect(backend.rows).toHaveLength(2);
    expect(backend.objects.size).toBe(2);
  });

  it('still works for a caller that supplies no key', async () => {
    // Absent a key each call is its own upload, which is the old behaviour and
    // must not start colliding.
    await photoService.uploadPhoto(uploadInput());
    await photoService.uploadPhoto(uploadInput());

    expect(backend.rows).toHaveLength(2);
  });

  it('treats an empty idempotency key as no key at all', async () => {
    // PhotoUpload clears its ref to '' on reset. Taken literally that yields
    // `${userId}/.jpeg` — one path shared by every upload this user makes.
    await photoService.uploadPhoto(uploadInput({ idempotencyKey: '' }));
    await photoService.uploadPhoto(uploadInput({ idempotencyKey: '' }));

    expect(backend.rows).toHaveLength(2);
    expect(backend.objects.size).toBe(2);
    expect([...backend.objects.keys()]).not.toContain(`${USER_ID}/.jpeg`);
  });

  describe('rollback after a failed photos write', () => {
    // The rollback was safe while every attempt uploaded to its own random
    // path. With a stable path a retry overwrites the object the first attempt
    // wrote, and that attempt may have committed its row before its response
    // was lost — so a blind delete strands a gallery entry with no image.

    it('keeps the object when a stored row already references it', async () => {
      const key = 'shared-key';
      const path = `${USER_ID}/${key}.jpeg`;

      // First attempt lands completely.
      await photoService.uploadPhoto(uploadInput({ idempotencyKey: key }));
      expect(backend.rows).toHaveLength(1);

      // The retry re-uploads to the same path, then its write fails outright.
      backend.failNextInsert = true;
      // uploadPhoto swallows its error and reports the failure as a null result.
      await expect(photoService.uploadPhoto(uploadInput({ idempotencyKey: key }))).resolves.toBeNull();

      // Deleting here would leave the committed row pointing at nothing.
      expect(backend.rows).toHaveLength(1);
      expect(backend.objects.has(path)).toBe(true);
    });

    it('deletes the object when no row references it', async () => {
      const key = 'lonely-key';
      const path = `${USER_ID}/${key}.jpeg`;

      backend.failNextInsert = true;
      // uploadPhoto swallows its error and reports the failure as a null result.
      await expect(photoService.uploadPhoto(uploadInput({ idempotencyKey: key }))).resolves.toBeNull();

      // Nothing points at it, so it must not linger against the user's quota.
      expect(backend.rows).toHaveLength(0);
      expect(backend.objects.has(path)).toBe(false);
    });

    it('keeps the object when the reference check itself fails', async () => {
      const key = 'unknowable-key';
      const path = `${USER_ID}/${key}.jpeg`;

      // The write failed because the network did; the check fails for the same
      // reason. An orphan costs quota, a wrong delete costs the photo.
      backend.failNextInsert = true;
      backend.failNextLookup = true;
      // uploadPhoto swallows its error and reports the failure as a null result.
      await expect(photoService.uploadPhoto(uploadInput({ idempotencyKey: key }))).resolves.toBeNull();

      expect(backend.objects.has(path)).toBe(true);
    });
  });
});
