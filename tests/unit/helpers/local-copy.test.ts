/**
 * `tests/support/helpers/local-copy.ts`, the two guards a spec's own safety
 * check leans on: `slowLocalCopyRead` counts only the reads it held back, and
 * `savedByLoadedDocument` refuses a page whose clock is faked. The fake `Page`
 * runs the helper's page-side function in this process, against
 * `fake-indexeddb` (loaded by tests/setup.ts).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BELL_LINES_KIND,
  savedByLoadedDocument,
  slowedCopyReads,
  slowLocalCopyRead,
} from '../../support/helpers/local-copy';
import { inProcessPage as page } from './inProcessPage';

const DB = 'local-copy-helper-test';
const OWNER = 'user-1';
const DELAY_MS = 25;
const LINES_ROW = { userId: OWNER, kind: BELL_LINES_KIND, value: ['a line'], savedAt: 1 };
const EVENTS_ROW = { userId: OWNER, kind: 'events', value: ['an event'], savedAt: 1 };

const realGet = IDBObjectStore.prototype.get;

/** Create `DB` with a `local-copies` store, keyed as the app keys it, holding both rows. */
function seededDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => {
      open.result.createObjectStore('local-copies', { keyPath: ['userId', 'kind'] });
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('local-copies', 'readwrite');
      tx.objectStore('local-copies').put(LINES_ROW);
      tx.objectStore('local-copies').put(EVENTS_ROW);
      tx.oncomplete = () => resolve(db);
      tx.onerror = () => reject(tx.error);
    };
  });
}

const readOf = (db: IDBDatabase, kind: string) =>
  db.transaction('local-copies').objectStore('local-copies').get([OWNER, kind]);

/** The read's answer, listened for with `addEventListener`, as `idb` listens. */
const answeredByListener = (request: IDBRequest) =>
  new Promise<unknown>((resolve, reject) => {
    request.addEventListener('success', () => resolve(request.result));
    request.addEventListener('error', () => reject(request.error));
  });

/** The read's answer, taken from `onsuccess`, which the helper does not slow. */
const answeredByHandler = (request: IDBRequest) =>
  new Promise<unknown>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

describe('slowLocalCopyRead and slowedCopyReads', () => {
  let db: IDBDatabase | undefined;

  afterEach(async () => {
    IDBObjectStore.prototype.get = realGet;
    delete window.__slowedCopyReads;
    db?.close();
    db = undefined;
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.deleteDatabase(DB);
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  });

  it('holds back the answer of a read listened to as idb listens, and counts it once', async () => {
    const timeouts = vi.spyOn(globalThis, 'setTimeout');
    await slowLocalCopyRead(page, BELL_LINES_KIND, DELAY_MS);
    db = await seededDatabase();
    expect(await slowedCopyReads(page, BELL_LINES_KIND)).toBe(0);

    const request = readOf(db, BELL_LINES_KIND);
    const second = vi.fn();
    const answered = answeredByListener(request);
    request.addEventListener('success', second);

    expect(await answered).toEqual(LINES_ROW);
    await vi.waitFor(() => expect(second).toHaveBeenCalledTimes(1));
    expect(timeouts).toHaveBeenCalledWith(expect.any(Function), DELAY_MS);
    expect(await slowedCopyReads(page, BELL_LINES_KIND)).toBe(1);
  });

  it('does not count a read it did not slow: one answered through onsuccess', async () => {
    const timeouts = vi.spyOn(globalThis, 'setTimeout');
    await slowLocalCopyRead(page, BELL_LINES_KIND, DELAY_MS);
    db = await seededDatabase();

    expect(await answeredByHandler(readOf(db, BELL_LINES_KIND))).toEqual(LINES_ROW);

    expect(timeouts).not.toHaveBeenCalledWith(expect.any(Function), DELAY_MS);
    expect(await slowedCopyReads(page, BELL_LINES_KIND)).toBe(0);
  });

  it('neither slows nor counts a read of another kind', async () => {
    const timeouts = vi.spyOn(globalThis, 'setTimeout');
    await slowLocalCopyRead(page, BELL_LINES_KIND, DELAY_MS);
    db = await seededDatabase();

    expect(await answeredByListener(readOf(db, 'events'))).toEqual(EVENTS_ROW);

    expect(timeouts).not.toHaveBeenCalledWith(expect.any(Function), DELAY_MS);
    expect(await slowedCopyReads(page, BELL_LINES_KIND)).toBe(0);
    expect(await slowedCopyReads(page, 'events')).toBe(0);
  });
});

describe('savedByLoadedDocument', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('answers false, without refusing, on a real clock with no navigation timing', async () => {
    await expect(savedByLoadedDocument(page, BELL_LINES_KIND)).resolves.toBe(false);
  });

  it('refuses a page whose clock is faked, where it could only answer false for ever', async () => {
    // Only the clock is faked, as `page.clock` fakes it: `Date.now` is a script's own.
    vi.useFakeTimers({ toFake: ['Date'] });

    await expect(savedByLoadedDocument(page, BELL_LINES_KIND)).rejects.toThrow(
      `savedByLoadedDocument: the page's clock is faked (page.clock)`
    );
  });
});
