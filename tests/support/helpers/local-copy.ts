/**
 * Read one account's saved local copy (`services/localCopy.ts`) straight from
 * the app's IndexedDB, as a spec's witness that a copy was or was not saved.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 */
import type { Page } from '@playwright/test';

/**
 * The saved `value` of `kind` in the `local-copies` store, or `null` when there
 * is none to read: no signed-in account (when `owner` is left out), no
 * `my-love-db` yet, no `local-copies` store, no row, or a failed read.
 *
 * `owner` defaults to the signed-in account. The database is never opened
 * before the app has created it: opening it first would create an empty one
 * ahead of the app's own upgrade.
 */
export async function savedLocalCopy<T>(
  page: Page,
  kind: string,
  owner?: string
): Promise<T | null> {
  return page.evaluate(
    async ({ copyKind, copyOwner }) => {
      const userId = copyOwner ?? window.__APP_STORE__?.getState().userId;
      if (!userId) return null;
      if (!(await indexedDB.databases()).some(({ name }) => name === 'my-love-db')) return null;
      return new Promise<T | null>((resolve) => {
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
            resolve((get.result?.value as T | undefined) ?? null);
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

/** One entry of the `daily-days` copy, as a spec reads it. */
export interface SavedDailyDay {
  day_id: string;
  day: string;
  state: string;
  partner_id?: string | null;
}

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
