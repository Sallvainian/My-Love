/**
 * Newer version open: whether another window of the website, running a newer
 * build, has moved `my-love-db` past this build's `DB_VERSION` (DW-610).
 *
 * An open page stays on its build (webUpdates.ts), so with two windows open a
 * newer build's higher `DB_VERSION` upgrades the database under the older one.
 * `openMyLoveDB` then closes the older window's handle (its `blocking`
 * handler), and every later open there asks for the older version, which
 * IndexedDB refuses with a `VersionError`: that window can no longer read or
 * save anything on the device until it is refreshed. `openMyLoveDB` marks
 * both moments here, and `NewerVersionToast` shows the message with Refresh.
 * Nothing reloads by itself, so typed text stays.
 *
 * Once set it stays set: only a refresh brings this window onto the new build.
 */
let open = false;
const listeners = new Set<() => void>();

/** Records that a newer version holds the database; tells every listener once. */
export function markNewerVersionOpen(): void {
  if (open) return;
  open = true;
  for (const listener of listeners) listener();
}

export function getNewerVersionOpen(): boolean {
  return open;
}

export function subscribeNewerVersionOpen(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** True for the error IndexedDB gives an open that asks for a lower version than it holds. */
export function isVersionError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name: unknown }).name === 'VersionError'
  );
}
