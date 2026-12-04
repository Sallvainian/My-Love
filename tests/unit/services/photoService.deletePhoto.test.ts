/**
 * photoService.deletePhoto (epic 17, story 17.8; E17-REQ-36, E17-REQ-37).
 *
 * The stored file is deleted first, then the album row. When Storage answers
 * the file delete with an error the row stays and the caller hears `false`:
 * the row used to be deleted anyway, which left a stored file nobody could see
 * or remove.
 *
 * Storage's answers are the ones measured on the local stack on 2026-12-03
 * (storage-api v1.98.8), given here as the HTTP status and body. Each is run
 * through supabase-js's real Storage client (`removeAnswer`), so the service
 * gets exactly what supabase-js makes of it, the `StorageUnknownError` of a
 * request that never got an answer included. A file that is already gone
 * answers 200 `[]`, which is no error (as does a delete a policy refuses).
 *
 * The backend, its builder and the Storage fake live in
 * `./fakePhotosBackend.ts`, shared with the upload files: the bucket's
 * `remove` answers `backend.removeAnswer`, the builder's `delete()` removes the
 * album row, and `backend.asked` holds every delete in the order it was asked.
 */
import { createClient } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  USER_ID,
  backend,
  photosQuery,
  photosStorage,
  seedPhotoRow,
  type AskedDelete,
  type PhotoRow,
} from './fakePhotosBackend';

vi.mock('@/api/supabaseClient', () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: { id: USER_ID } } }) },
    from: (table: string) => {
      if (table !== 'photos') throw new Error(`unmodelled table ${table}`);
      return photosQuery();
    },
    storage: { from: (bucket: string) => photosStorage(bucket) },
  },
}));

import { photoService } from '@/services/photoService';

/** The one album row, the signed-in user's own, seeded before each test. */
let photo: PhotoRow;

/** How the HTTP request of the next `removeAnswer` ends. */
let respond: () => Promise<Response>;

/** supabase-js's real Storage client, over a fetch that never leaves the test. */
const realStorage = createClient('https://unit-tests.invalid', 'test-anon-key-for-unit-tests', {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch: () => respond() },
}).storage.from('photos');

/** What supabase-js answers `storage.remove` when its HTTP request ends as `ending` does. */
async function removeAnswer(ending: () => Promise<Response>) {
  respond = ending;
  return realStorage.remove([photo.storage_path]);
}

const answered = (status: number, body: unknown) => async () =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

/** A token with a bad signature: HTTP 400, with Storage's own 403 in the body. */
const REFUSED = answered(400, {
  statusCode: '403',
  error: 'Unauthorized',
  message: 'signature verification failed',
  code: 'AccessDenied',
});
/** The request never got an answer: a dropped connection. */
const UNANSWERED = () => Promise.reject(new TypeError('Failed to fetch'));
/** The file is already gone: nothing was removed, and that is no error. */
const ALREADY_GONE = answered(200, []);
/**
 * The file was there: Storage answers the object it removed (measured on a
 * file the service role uploaded, so it names no owner).
 */
const REMOVED = () =>
  answered(200, [
    {
      name: photo.storage_path,
      bucket_id: 'photos',
      owner: '',
      owner_id: '',
      version: '00000000-0000-4000-8000-0000000000f1',
      id: '00000000-0000-4000-8000-0000000000f2',
      updated_at: '2026-12-03T10:00:00.000Z',
      created_at: '2026-12-03T10:00:00.000Z',
      last_accessed_at: '2026-12-03T10:00:00.000Z',
      metadata: {
        eTag: '"3bdaf5969285188ac756c339f69f5c79"',
        size: 4,
        mimetype: 'image/png',
        cacheControl: 'max-age=3600',
        lastModified: '2026-12-03T10:00:00.000Z',
        contentLength: 4,
        httpStatusCode: 200,
      },
      user_metadata: {},
      archived_at: null,
      is_delete_marker: false,
      is_versioned: false,
    },
  ])();

const fileDelete = (): AskedDelete => ({
  delete: 'file',
  bucket: 'photos',
  paths: [photo.storage_path],
});
/** The row delete names the photo by its id and by nothing else. */
const rowDelete = (): AskedDelete => ({
  delete: 'row',
  filters: [{ column: 'id', value: photo.id }],
});

beforeEach(() => {
  backend.reset();
  photo = seedPhotoRow(USER_ID, 4);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('photoService.deletePhoto', () => {
  describe.each([
    {
      failure: 'the measured StorageApiError',
      ending: REFUSED,
      error: {
        name: 'StorageApiError',
        message: 'signature verification failed',
        status: 400,
        statusCode: '403',
      },
    },
    {
      failure: 'the StorageUnknownError of a request that got no answer',
      ending: UNANSWERED,
      error: { name: 'StorageUnknownError', message: 'Failed to fetch' },
    },
  ])('when Storage answers the file delete with $failure', ({ ending, error }) => {
    let storageError: unknown;

    beforeEach(async () => {
      const answer = await removeAnswer(ending);
      // Premise: supabase-js gives this failure as `{ data: null, error }`
      expect(answer.data).toBeNull();
      expect(answer.error).toMatchObject(error);
      storageError = answer.error;
      backend.removeAnswer = answer;
    });

    it('answers false (E17-REQ-36)', async () => {
      await expect(photoService.deletePhoto(photo.id)).resolves.toBe(false);
    });

    it('asks for no row delete, so the row stays in the album (E17-REQ-36)', async () => {
      await photoService.deletePhoto(photo.id);

      // The file delete was asked for and its failure logged; nothing came after it
      expect(console.error).toHaveBeenCalledWith(
        '[PhotoService] Storage delete error:',
        storageError
      );
      expect(backend.asked).toEqual([fileDelete()]);
      expect(backend.rows).toEqual([photo]);
    });
  });

  it('deletes the row of a photo whose file is already gone (E17-REQ-37)', async () => {
    const answer = await removeAnswer(ALREADY_GONE);
    // Premise: a missing file is `{ data: [], error: null }`, not an error
    expect(answer).toEqual({ data: [], error: null });
    backend.removeAnswer = answer;

    await expect(photoService.deletePhoto(photo.id)).resolves.toBe(true);

    expect(backend.asked).toEqual([fileDelete(), rowDelete()]);
    expect(backend.rows).toEqual([]);
    expect(console.error).not.toHaveBeenCalled();
  });

  it('deletes the file, then the row, when the file delete succeeds', async () => {
    const answer = await removeAnswer(REMOVED);
    // Premise: the removed object comes back with no error
    expect(answer.error).toBeNull();
    expect(answer.data).toEqual([expect.objectContaining({ name: photo.storage_path })]);
    backend.removeAnswer = answer;

    await expect(photoService.deletePhoto(photo.id)).resolves.toBe(true);

    expect(backend.asked).toEqual([fileDelete(), rowDelete()]);
    expect(backend.rows).toEqual([]);
    expect(console.error).not.toHaveBeenCalled();
  });
});
