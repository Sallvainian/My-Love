/**
 * listFolderNames (DW-691): a folder's listing is read to its end.
 *
 * The photo upload specs find the file an upload stored by listing the worker
 * user's folder before and after it. The folder keeps what failed runs left
 * behind, and one request reads at most 1,000 names, so past that a single
 * read misses the new file on a working app.
 *
 * The helper runs over supabase-js's real Storage client. Its HTTP requests
 * are answered by a pretend server holding each folder's names, which answers
 * a listing as Storage does: the names under the prefix, in the order asked
 * for, from `offset`, at most `limit` of them. The refusal is the one measured
 * on the local stack on 2026-12-03 (storage-api v1.98.8, a token with a bad
 * signature).
 */
import { createClient } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_LIST_PAGE, listFolderNames } from '../../support/helpers/storage-list';

const FOLDER = '00000000-0000-4000-8000-0000000000c0';
const OTHER_FOLDER = '00000000-0000-4000-8000-0000000000d0';

interface ListRequest {
  prefix: string;
  limit: number;
  offset: number;
  sortBy: { column: string; order: string };
}

const server = {
  /** The names each folder of the `photos` bucket holds. */
  folders: new Map<string, string[]>(),
  /** Every listing asked for, in order. */
  asked: [] as ListRequest[],
  /** Answer every listing with this status and body instead. */
  refusal: null as { status: number; body: unknown } | null,
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

/** A listed file as Storage gives it. */
const listedFile = (name: string, index: number) => ({
  name,
  id: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
  updated_at: '2026-12-03T10:00:00.000Z',
  created_at: '2026-12-03T10:00:00.000Z',
  last_accessed_at: '2026-12-03T10:00:00.000Z',
  metadata: { size: 4, mimetype: 'image/jpeg', cacheControl: 'max-age=3600' },
});

/** supabase-js's real Storage client, over a fetch the pretend server answers. */
const bucket = createClient('https://unit-tests.invalid', 'test-anon-key-for-unit-tests', {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: {
    fetch: async (input, init) => {
      const url = String(input instanceof Request ? input.url : input);
      if (!url.endsWith('/storage/v1/object/list/photos')) {
        throw new Error(`unmodelled request ${url}`);
      }
      const request = JSON.parse(String(init?.body)) as ListRequest;
      server.asked.push(request);
      if (server.refusal) return json(server.refusal.status, server.refusal.body);
      if (request.sortBy.column !== 'name' || request.sortBy.order !== 'asc') {
        throw new Error(`unmodelled order ${JSON.stringify(request.sortBy)}`);
      }
      const names = [...(server.folders.get(request.prefix) ?? [])].sort();
      return json(
        200,
        names.slice(request.offset, request.offset + request.limit).map(listedFile)
      );
    },
  },
}).storage.from('photos');

/** `count` file names that sort in the order they are numbered. */
function fileNames(count: number): string[] {
  return Array.from({ length: count }, (_, i) => `photo-${String(i).padStart(5, '0')}.jpeg`);
}

/** The offset of each listing asked for, after checking each asked for one page by name. */
function offsetsAsked(): number[] {
  for (const request of server.asked) {
    expect(request).toEqual({
      prefix: FOLDER,
      limit: STORAGE_LIST_PAGE,
      offset: request.offset,
      sortBy: { column: 'name', order: 'asc' },
    });
  }
  return server.asked.map((request) => request.offset);
}

beforeEach(() => {
  server.folders = new Map();
  server.asked = [];
  server.refusal = null;
});

describe('listFolderNames', () => {
  it('gives every name of a folder that holds more than two pages, the last one included', async () => {
    const held = fileNames(2350);
    // Stored out of order: the listing's order is the one asked for, not this one.
    server.folders.set(FOLDER, [...held].reverse());
    server.folders.set(OTHER_FOLDER, ['elsewhere.jpeg']);

    const names = await listFolderNames(bucket, FOLDER);

    expect(names).toHaveLength(2350);
    expect(names).toEqual(held);
    // The file a single read of 1,000 names never reaches.
    expect(names.at(-1)).toBe('photo-02349.jpeg');
    expect(offsetsAsked()).toEqual([0, 1000, 2000, 2350]);
  });

  it('reads on after a page that came back full, to the empty page that ends it', async () => {
    const held = fileNames(1000);
    server.folders.set(FOLDER, held);

    await expect(listFolderNames(bucket, FOLDER)).resolves.toEqual(held);

    expect(offsetsAsked()).toEqual([0, 1000]);
  });

  it('gives the one more name a folder holds past a full page', async () => {
    const held = fileNames(1001);
    server.folders.set(FOLDER, held);

    const names = await listFolderNames(bucket, FOLDER);

    expect(names).toEqual(held);
    expect(names.at(-1)).toBe('photo-01000.jpeg');
    expect(offsetsAsked()).toEqual([0, 1000, 1001]);
  });

  it('gives no names for a folder that holds none', async () => {
    server.folders.set(OTHER_FOLDER, ['elsewhere.jpeg']);

    await expect(listFolderNames(bucket, FOLDER)).resolves.toEqual([]);

    expect(offsetsAsked()).toEqual([0]);
  });

  it('throws the error Storage answers a listing with', async () => {
    server.folders.set(FOLDER, fileNames(3));
    server.refusal = {
      status: 400,
      body: {
        statusCode: '403',
        error: 'Unauthorized',
        message: 'signature verification failed',
        code: 'AccessDenied',
      },
    };

    await expect(listFolderNames(bucket, FOLDER)).rejects.toMatchObject({
      name: 'StorageApiError',
      message: 'signature verification failed',
      status: 400,
      statusCode: '403',
    });

    expect(offsetsAsked()).toEqual([0]);
  });
});
