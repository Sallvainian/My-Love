/**
 * The in-memory `photos` backend shared by the photoService test files.
 *
 * The Supabase client is faked per file — `tests/setup.ts` installs no Supabase
 * mock — over a tiny in-memory backend, so the chained PostgREST builder and
 * the Storage calls are exercised rather than asserted on. Each test file keeps
 * its own `vi.mock('@/api/supabaseClient')`, whose factory calls
 * `photosQuery()` and `photosStorage()` lazily; this module holds the backend
 * they drive.
 *
 * The fake models the real constraint: photos.storage_path is UNIQUE, so a
 * stable path is what makes a retried upload resolve instead of duplicating.
 *
 * A delete is modelled too: the builder's `delete()` removes the rows its `eq`s
 * name, the bucket's `remove()` answers `backend.removeAnswer` once a test sets
 * one (a failed file delete, a file already gone), and `backend.asked` records
 * every file and row delete in the order the service asked for them.
 *
 * `uploadInput` and `photosStore` are what the upload files hand the service
 * and run it under: a 1,024-byte JPEG, and the real photos slice signed in as
 * USER_ID.
 */
import { create, type StateCreator } from 'zustand';
import type { PhotoUploadInput } from '@/services/photoService';
import { createPhotosSlice, type PhotosSlice } from '@/stores/slices/photosSlice';

export const USER_ID = '00000000-0000-4000-8000-0000000000c0';
export const PARTNER_ID = '00000000-0000-4000-8000-0000000000d0';

export interface PhotoRow {
  id: string;
  user_id: string;
  storage_path: string;
  filename: string;
  caption: string | null;
  mime_type: string;
  file_size: number;
  width: number;
  height: number;
}

/** A delete the service asked the backend for. */
export type AskedDelete =
  | { delete: 'file'; bucket: string | undefined; paths: string[] }
  | { delete: 'row'; filters: Array<{ column: string; value: unknown }> };

export const backend = {
  errorCode: '',
  rows: [] as PhotoRow[],
  objects: new Map<string, { size: number }>(),
  seq: 0,
  /** Fail the next photos write, committing nothing */
  failNextInsert: false,
  /** Fail the next plain read, as a dead network would */
  failNextLookup: false,
  /**
   * What Storage answers a file delete, as supabase-js gives it. Unset, the
   * delete succeeds. An answer holding an error removes no stored file.
   */
  removeAnswer: undefined as { data: unknown; error: unknown } | undefined,
  /** Every file delete and row delete asked for, in order */
  asked: [] as AskedDelete[],
  reset() {
    this.errorCode = '';
    this.rows = [];
    this.objects = new Map();
    this.seq = 0;
    this.failNextInsert = false;
    this.failNextLookup = false;
    this.removeAnswer = undefined;
    this.asked = [];
  },
};

/**
 * Put a stored photo of `user_id` holding `file_size` bytes into the backend,
 * as an earlier upload left it. The row has no stored object: nothing here
 * reads one, and `backend.objects` then counts only what a test uploads.
 */
export function seedPhotoRow(user_id: string, file_size: number): PhotoRow {
  const id = `photo-${++backend.seq}`;
  const row: PhotoRow = {
    id,
    user_id,
    storage_path: `${user_id}/seeded-${id}.jpeg`,
    filename: `seeded-${id}.jpg`,
    caption: null,
    mime_type: 'image/jpeg',
    file_size,
    width: 800,
    height: 600,
  };
  backend.rows.push(row);
  return row;
}

/** A 1,024-byte JPEG to upload; a retry test passes its `idempotencyKey`. */
export function uploadInput(overrides: Partial<PhotoUploadInput> = {}): PhotoUploadInput {
  return {
    file: new Blob(['x'.repeat(1024)], { type: 'image/jpeg' }),
    filename: 'sunset.jpg',
    mimeType: 'image/jpeg',
    width: 800,
    height: 600,
    ...overrides,
  };
}

/** The real photos slice for USER_ID, over the real service. */
export function photosStore() {
  type Store = PhotosSlice & { userId: string; error: string | null };
  const store = create<Store>()(createPhotosSlice as unknown as StateCreator<Store>);
  store.setState({ userId: USER_ID });
  return store;
}

export function photosQuery() {
  const filters: Array<{ column: string; value: unknown }> = [];
  let columns: string | undefined;
  let pending: PhotoRow | null = null;
  let isInsert = false;
  let isDelete = false;
  let writeRejected = false;

  const matches = (r: PhotoRow) =>
    filters.every((f) => (r as unknown as Record<string, unknown>)[f.column] === f.value);

  const api = {
    upsert(
      values: Omit<PhotoRow, 'id'>,
      options?: { ignoreDuplicates?: boolean; onConflict?: string }
    ) {
      isInsert = true;
      if (backend.failNextInsert) {
        backend.failNextInsert = false;
        writeRejected = true;
        return api;
      }
      // Dedup on the column the CALLER named. Postgres sends `on_conflict`
      // verbatim, so a fake that hardcodes the key green-lights a source that
      // asks the server to dedup on the wrong one.
      if (!options?.onConflict) throw new Error('upsert without onConflict');
      const conflictColumns = options.onConflict.split(',').map((c) => c.trim());
      const clash = backend.rows.find((r) =>
        conflictColumns.every(
          (col) =>
            (r as unknown as Record<string, unknown>)[col] ===
            (values as unknown as Record<string, unknown>)[col]
        )
      );
      if (clash) {
        if (!options?.ignoreDuplicates) throw new Error('expected ignoreDuplicates');
        pending = null; // ON CONFLICT DO NOTHING
      } else {
        pending = { ...values, id: `photo-${++backend.seq}` };
        backend.rows.push(pending);
      }
      return api;
    },
    /** The row delete (`delete().eq('id', id)`); it runs when awaited, in `then`. */
    delete() {
      isDelete = true;
      return api;
    },
    select(selected?: string) {
      columns = selected;
      return api;
    },
    eq(column: string, value: unknown) {
      filters.push({ column, value });
      return api;
    },
    async maybeSingle() {
      if (writeRejected) {
        return {
          data: null,
          error: {
            code: backend.errorCode,
            message: 'insert rejected raw constraint',
            details: '',
            hint: '',
          },
        };
      }
      if (isInsert) return { data: pending, error: null };

      if (backend.failNextLookup) {
        backend.failNextLookup = false;
        return { data: null, error: { message: 'network error' } };
      }
      const match = backend.rows.find(matches);
      return { data: match ?? null, error: null };
    },
    async single() {
      const match = backend.rows.find(matches);
      if (!match) return { data: null, error: { code: 'PGRST116', message: 'No rows found' } };
      return { data: match, error: null };
    },
    /**
     * The awaited list read (`select('file_size').eq('user_id', id)`): every
     * row that passes every `eq`, holding only the columns the caller named, as
     * PostgREST answers it. After `delete()` it is the awaited row delete
     * instead: every row that passes every `eq` goes, and no rows come back.
     */
    then(
      onFulfilled: (value: { data: Partial<PhotoRow>[] | null; error: null }) => unknown,
      onRejected?: (reason: unknown) => unknown
    ) {
      if (isDelete) {
        // The server refuses a delete that names no rows to match.
        if (filters.length === 0) throw new Error('delete without a filter');
        backend.asked.push({ delete: 'row', filters: [...filters] });
        backend.rows = backend.rows.filter((r) => !matches(r));
        return Promise.resolve({ data: null, error: null }).then(onFulfilled, onRejected);
      }
      const named = columns && columns !== '*' ? columns.split(',').map((c) => c.trim()) : null;
      const data = backend.rows.filter(matches).map((r): Partial<PhotoRow> => {
        if (!named) return { ...r };
        const record = r as unknown as Record<string, unknown>;
        return Object.fromEntries(named.map((column) => [column, record[column]]));
      });
      return Promise.resolve({ data, error: null }).then(onFulfilled, onRejected);
    },
  };
  return api;
}

/**
 * The `photos` bucket: what `supabase.storage.from()` answers. `bucket` is the
 * name the service passed `from()`, recorded with each file delete.
 */
export function photosStorage(bucket?: string) {
  return {
    async upload(path: string, file: Blob, options?: { upsert?: boolean }) {
      if (backend.objects.has(path) && !options?.upsert) {
        return { error: { message: 'The resource already exists', statusCode: '409' } };
      }
      backend.objects.set(path, { size: file.size });
      return { error: null };
    },
    async remove(paths: string[]) {
      backend.asked.push({ delete: 'file', bucket, paths });
      const answer = backend.removeAnswer;
      if (answer?.error) return answer;
      paths.forEach((p) => backend.objects.delete(p));
      return answer ?? { error: null };
    },
    async list() {
      return { data: [], error: null };
    },
  };
}
