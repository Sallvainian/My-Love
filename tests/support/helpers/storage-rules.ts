/**
 * Shared by the `api` specs that run Storage's own rules (who may store, read
 * and delete a file in a bucket) as real signed-in accounts on the local
 * stack: `tests/api/love-note-picture-access.spec.ts`,
 * `tests/api/love-notes-bucket-rules.spec.ts` and
 * `tests/api/photos-bucket-rules.spec.ts`. `removeObjects` is also the
 * teardown of `tests/api/upload-love-note-image-limits.spec.ts`.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 *
 * Test data: files in the folders of THIS worker's pair (`resolveOwnPair`,
 * keyed on TEST_PARALLEL_INDEX). The specs take their third account from
 * `createThrowaway` (`./throwaway-account.ts`). No partner is linked or
 * unlinked, no password reset, no shared row nulled.
 */
import type { TypedSupabaseClient } from '../factories';
import type { Cleanup } from '../fixtures/cleanup';
import { resolveOwnPair } from './events';
import { createUserClient } from './rls-security';

/** A 1x1 WebP: the real format, small enough to read here. */
export const WEBP_BYTES = Buffer.from('UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==', 'base64');

/** A 1x1 GIF: the real format, small enough to read here. */
export const GIF_BYTES = Buffer.from(
  'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
  'base64'
);

/** A body of `totalSize` bytes that starts as a JPEG does. */
export function jpegBody(totalSize: number): Buffer {
  const body = Buffer.alloc(totalSize);
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]).copy(body);
  return body;
}

/** A signed-in account's client, as far as these helpers use it. */
type StorageCaller = Pick<Awaited<ReturnType<typeof createUserClient>>, 'storage'>;

/**
 * This worker's pair, each half signed in with its own password, so every
 * request carries that person's own token and the bucket's rules apply.
 */
export async function signInOwnPair(supabaseAdmin: TypedSupabaseClient) {
  const { userId, partnerId } = await resolveOwnPair(supabaseAdmin);
  const [user, partner] = await Promise.all([
    createUserClient(supabaseAdmin, userId),
    createUserClient(supabaseAdmin, partnerId),
  ]);
  return { userId, partnerId, user, partner };
}

/**
 * Teardown for `cleanup.defer`: remove the files a test stored in `bucket`,
 * through the service client. An empty list is nothing to do, so a test can
 * defer this before its upload with a list it fills in.
 */
export async function removeObjects(
  supabaseAdmin: TypedSupabaseClient,
  bucket: string,
  paths: string[]
): Promise<void> {
  if (paths.length === 0) return;
  const { error } = await supabaseAdmin.storage.from(bucket).remove(paths);
  if (error) throw new Error(`Failed to clean up ${paths.join(', ')}`, { cause: error });
}

/**
 * Remove `paths` from `bucket` at teardown through the service client. Call it
 * BEFORE the upload: a path that was never stored is removed as nothing, and a
 * file a broken rule let through is still taken away.
 */
export function deferObjectRemoval(
  supabaseAdmin: TypedSupabaseClient,
  cleanup: Cleanup,
  bucket: string,
  paths: string[]
): void {
  cleanup.defer(`remove ${paths.length} stored file(s) from ${bucket}`, () =>
    removeObjects(supabaseAdmin, bucket, paths)
  );
}

/**
 * What `bucket` really holds at `path`, read through the service client, which
 * no bucket rule applies to: the file's size and content type, or `null` when
 * nothing is stored there.
 */
export async function storedObject(
  supabaseAdmin: TypedSupabaseClient,
  bucket: string,
  path: string
): Promise<{ size: number; mimetype: string } | null> {
  // A path with no folder is a file at the bucket's top level, listed as ''.
  const slash = path.lastIndexOf('/');
  const folder = slash < 0 ? '' : path.slice(0, slash);
  const name = path.slice(slash + 1);
  const { data, error } = await supabaseAdmin.storage.from(bucket).list(folder, { search: name });
  if (error) throw new Error(`Failed to list ${bucket}/${folder}`, { cause: error });

  // `search` matches names that contain the text, so the exact name is picked.
  const found = (data ?? []).find((object) => object.name === name);
  if (!found) return null;
  const metadata = found.metadata as { size: number; mimetype: string };
  return { size: metadata.size, mimetype: metadata.mimetype };
}

/**
 * `caller`'s own download of `path`: the bytes Storage served, or `null` with
 * the error it answered.
 */
export async function downloadAs(caller: StorageCaller, bucket: string, path: string) {
  const { data, error } = await caller.storage.from(bucket).download(path);
  return { bytes: data ? Buffer.from(await data.arrayBuffer()) : null, error };
}

/**
 * A Storage error reduced to the two fields these specs compare, or `null`
 * when the call was not refused, so a rule that stopped refusing fails as
 * "expected a refusal, received null".
 */
export function refusalOf(error: unknown): { statusCode: string; message: string } | null {
  if (!error) return null;
  const { statusCode, message } = error as { statusCode?: unknown; message?: unknown };
  return { statusCode: String(statusCode), message: String(message) };
}

/**
 * What Storage answers when the caller's read rules hide the file: the same
 * answer as for a file that does not exist. Measured on the local stack
 * (storage-api v1.98.8, 2026-12-03).
 */
export const HIDDEN_FROM_CALLER = { statusCode: '404', message: 'Object not found' };
