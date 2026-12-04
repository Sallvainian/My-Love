/**
 * Every name in one folder of a Storage bucket, however many it holds.
 *
 * Storage answers a listing one page at a time, and a test account's folder
 * keeps whatever failed runs left behind: once it holds more than one page, a
 * single read can miss the very file a test just uploaded. `listFolderNames`
 * asks for page after page, in name order, until one comes back empty. A page
 * shorter than asked for is not taken as the end, since nothing promises that
 * the server gives as many names as a request asks for.
 *
 * Nothing here imports Playwright, so a Vitest file runs it over supabase-js's
 * real Storage client and a pretend server
 * (`tests/unit/helpers/storage-list.test.ts`).
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 */

/** How many names one request asks for. */
export const STORAGE_LIST_PAGE = 1000;

/** The one call of supabase-js's `storage.from(bucket)` a listing needs. */
export interface ListedBucket {
  list(
    path: string,
    options: { limit: number; offset: number; sortBy: { column: string; order: string } }
  ): Promise<{ data: Array<{ name: string }>; error: null } | { data: null; error: Error }>;
}

/** The name of every file and folder directly inside `folder`, in name order. */
export async function listFolderNames(bucket: ListedBucket, folder: string): Promise<string[]> {
  const names: string[] = [];
  for (;;) {
    const page = await bucket.list(folder, {
      limit: STORAGE_LIST_PAGE,
      offset: names.length,
      sortBy: { column: 'name', order: 'asc' },
    });
    if (page.error) throw page.error;
    if (page.data.length === 0) return names;
    for (const entry of page.data) names.push(entry.name);
  }
}
