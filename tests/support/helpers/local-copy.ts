/**
 * Read one account's saved local copy (`services/localCopy.ts`) straight from
 * the app's IndexedDB, as a spec's witness that a copy was or was not saved,
 * and delete or replace one so a reload starts from the copy a spec needs.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 */
import type { Page } from '@playwright/test';
import type { CoupleStreak } from '../../../src/api/validation/dailyQuestionSchemas';

declare global {
  interface Window {
    /** How many reads of each saved kind {@link slowLocalCopyRead} has slowed in this document. */
    __slowedCopyReads?: Record<string, number>;
  }
}

/** `notificationsSlice`'s local-copy kind for the bell's lines (`BELL_LINES_COPY_KIND`). */
export const BELL_LINES_KIND = 'bell-lines';

/** One row of the `local-copies` store, as the app writes it (`services/localCopy.ts`). */
interface SavedCopyRow<T> {
  value?: T;
  savedAt?: number;
}

/**
 * The saved row of `kind` in the `local-copies` store, or `null` when there is
 * none to read: no signed-in account (when `owner` is left out), no
 * `my-love-db` yet, no `local-copies` store, no row, or a failed read.
 *
 * The database is never opened before the app has created it: opening it first
 * would create an empty one ahead of the app's own upgrade.
 */
async function savedCopyRow<T>(
  page: Page,
  kind: string,
  owner?: string
): Promise<SavedCopyRow<T> | null> {
  return page.evaluate(
    async ({ copyKind, copyOwner }) => {
      const userId = copyOwner ?? window.__APP_STORE__?.getState().userId;
      if (!userId) return null;
      if (!(await indexedDB.databases()).some(({ name }) => name === 'my-love-db')) return null;
      return new Promise<SavedCopyRow<T> | null>((resolve) => {
        const open = indexedDB.open('my-love-db');
        open.onerror = () => resolve(null);
        open.onsuccess = () => {
          const db = open.result;
          if (!db.objectStoreNames.contains('local-copies')) {
            db.close();
            resolve(null);
            return;
          }
          const get = db
            .transaction('local-copies')
            .objectStore('local-copies')
            .get([userId, copyKind]);
          get.onsuccess = () => {
            db.close();
            resolve((get.result as SavedCopyRow<T> | undefined) ?? null);
          };
          get.onerror = () => {
            db.close();
            resolve(null);
          };
        };
      });
    },
    { copyKind: kind, copyOwner: owner ?? null }
  );
}

/**
 * The saved `value` of `kind` in the `local-copies` store, or `null` when there
 * is none to read (see {@link savedCopyRow}). `owner` defaults to the signed-in
 * account.
 */
export async function savedLocalCopy<T>(
  page: Page,
  kind: string,
  owner?: string
): Promise<T | null> {
  return (await savedCopyRow<T>(page, kind, owner))?.value ?? null;
}

/**
 * Whether the document `page` now shows has itself written the signed-in
 * account's saved `kind`: the row's `savedAt` (`Date.now()` at every write) is
 * later than the moment this document finished parsing, read from its own
 * navigation timing and put on the same `Date.now()` clock.
 *
 * The app writes a copy right after its store takes a server answer, so `true`
 * after a reload shows that the reloaded document's own answer is in the store.
 * A write by the page the reload left cannot pass: that page stopped running
 * when the new document was committed, before it was parsed. Every write of the
 * loaded document does pass: its scripts run only once it is parsed. For a read
 * whose slice has no loading flag to wait on; call it after the `reload` or
 * `goto` has returned. `false` while there is no row or no signed-in account.
 *
 * Not for a page whose clock is faked (`page.clock`): the faked `performance`
 * holds no navigation timing, so the answer would be `false` for ever and a
 * poll on it would only time out. It throws there instead.
 */
export async function savedByLoadedDocument(page: Page, kind: string): Promise<boolean> {
  const parsedAt = await page.evaluate(() => {
    // A faked clock swaps `Date` for a script's own, which is not native code.
    if (!/\[native code\]/.test(Function.prototype.toString.call(Date.now))) return 'faked';
    const [navigation] = performance.getEntriesByType('navigation');
    const parsed = (navigation as PerformanceNavigationTiming | undefined)?.domInteractive ?? 0;
    return parsed > 0 ? Date.now() - (performance.now() - parsed) : null;
  });
  if (parsedAt === 'faked') {
    throw new Error(
      `savedByLoadedDocument: the page's clock is faked (page.clock), so when its document was parsed cannot be read; wait for the saved "${kind}" another way`
    );
  }
  if (parsedAt === null) return false;
  const savedAt = (await savedCopyRow<unknown>(page, kind))?.savedAt;
  return savedAt !== undefined && savedAt > parsedAt;
}

/**
 * Every later document of `page` answers a read of the saved `kind` copy
 * `delayMs` late. The read takes a few milliseconds otherwise, so this is what
 * keeps a screen waiting on the device long enough for a frame to catch it, and
 * what shows whether start-up waits for that read. The app reads a copy through
 * `idb`, which listens for the request's `success` event; that listener is what
 * runs late. {@link slowedCopyReads} counts the reads slowed, so a spec can show
 * the delay was in play: a read is counted as its answer is held back, so one
 * listened to another way (`onsuccess`) is neither slowed nor counted.
 */
export async function slowLocalCopyRead(page: Page, kind: string, delayMs: number): Promise<void> {
  await page.addInitScript(
    ({ copyKind, ms }) => {
      const get = IDBObjectStore.prototype.get;
      IDBObjectStore.prototype.get = function (query: IDBValidKey | IDBKeyRange) {
        const request = get.call(this, query);
        if (this.name === 'local-copies' && Array.isArray(query) && query[1] === copyKind) {
          const listen = request.addEventListener.bind(request);
          let counted = false;
          const late = (listener: EventListener) => (event: Event) => {
            // Counted here, where the answer is held back, and once for a read.
            if (!counted) {
              counted = true;
              const slowed = (window.__slowedCopyReads ??= {});
              slowed[copyKind] = (slowed[copyKind] ?? 0) + 1;
            }
            setTimeout(() => listener(event), ms);
          };
          request.addEventListener = ((type: string, listener: EventListener, options?: unknown) =>
            listen(
              type,
              type === 'success' ? late(listener) : listener,
              options as AddEventListenerOptions
            )) as typeof request.addEventListener;
        }
        return request;
      };
    },
    { copyKind: kind, ms: delayMs }
  );
}

/**
 * How many reads of the saved `kind` copy {@link slowLocalCopyRead} has slowed in
 * the document `page` shows.
 */
export async function slowedCopyReads(page: Page, kind: string): Promise<number> {
  return page.evaluate((copyKind) => window.__slowedCopyReads?.[copyKind] ?? 0, kind);
}

/**
 * Delete the signed-in account's saved `kind` from the `local-copies` store, so
 * a reload starts with nothing saved for it. Does nothing when there is no
 * signed-in account or no `local-copies` store.
 */
export async function forgetSavedCopy(page: Page, kind: string): Promise<void> {
  await page.evaluate(
    (copyKind) =>
      new Promise<void>((resolve, reject) => {
        const userId = window.__APP_STORE__?.getState().userId;
        const open = indexedDB.open('my-love-db');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          if (!userId || !db.objectStoreNames.contains('local-copies')) {
            db.close();
            resolve();
            return;
          }
          const tx = db.transaction('local-copies', 'readwrite');
          tx.objectStore('local-copies').delete([userId, copyKind]);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    kind
  );
}

/**
 * Replace the signed-in account's saved `kind` in the `local-copies` store with
 * `value`, as the app stores a row (`{ userId, kind, value, savedAt }`, keyed
 * `[userId, kind]`), so a reload starts from a copy the spec chose. The app's
 * write listeners are not told, and the running page keeps what it shows until
 * it reads the copy again. Fails when there is no signed-in account or no
 * `local-copies` store: a write that did nothing would leave the spec on the
 * app's own copy.
 */
export async function writeSavedCopy<T>(page: Page, kind: string, value: T): Promise<void> {
  await page.evaluate(
    ({ copyKind, copyValue }) =>
      new Promise<void>((resolve, reject) => {
        const userId = window.__APP_STORE__?.getState().userId;
        const open = indexedDB.open('my-love-db');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          if (!userId || !db.objectStoreNames.contains('local-copies')) {
            db.close();
            reject(new Error('writeSavedCopy: no signed-in account or no local-copies store'));
            return;
          }
          const tx = db.transaction('local-copies', 'readwrite');
          tx.objectStore('local-copies').put({
            userId,
            kind: copyKind,
            value: copyValue,
            savedAt: Date.now(),
          });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    { copyKind: kind, copyValue: value }
  );
}

/** One entry of the `daily-days` copy, as a spec reads it. */
export interface SavedDailyDay {
  day_id: string;
  day: string;
  state: string;
  partner_id?: string | null;
}

/** The `daily-streak` copy: the server's streak and the partner it was read with. */
export type SavedStreak = CoupleStreak & { partner_id?: string | null };

/** The signed-in account's saved `daily-days` entries, or `[]` when there is no copy. */
export async function savedDailyDays(page: Page): Promise<SavedDailyDay[]> {
  return Object.values(
    (await savedLocalCopy<Record<string, SavedDailyDay>>(page, 'daily-days')) ?? {}
  );
}

/** How many saved `daily-days` entries are done days (`both`) read with `partnerId`. */
export async function savedDoneDayCount(page: Page, partnerId: string): Promise<number> {
  return (await savedDailyDays(page)).filter(
    (entry) => entry.state === 'both' && entry.partner_id === partnerId
  ).length;
}
