/**
 * Counts the app's events loads inside the page, so a spec can wait for one
 * that started and finished between two of its own reads of the store.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 */
import type { Page } from '@playwright/test';

declare global {
  interface Window {
    /** Loads counted by {@link countEventsLoads} in this document. */
    __eventsLoads?: { started: number; finished: number };
  }
}

/**
 * Count the events loads of the document `page` shows, from now, and of every
 * later document, from its start: a rise of the store's `eventsIsLoading` is a
 * load started (every load raises it in the tick it starts), and its fall is a
 * load finished. A later document starts counting as the app creates its store,
 * before anything can load, so no load of that document is missed however late
 * the spec's next read comes. A load started while another still runs raises
 * nothing, and the two count as one.
 */
export async function countEventsLoads(page: Page): Promise<void> {
  const count = () => {
    if (window.__eventsLoads) return;
    const loads = (window.__eventsLoads = { started: 0, finished: 0 });
    type Store = NonNullable<Window['__APP_STORE__']>;
    const watch = (store: Store) => {
      store.subscribe((state, previous) => {
        if (state.eventsIsLoading && !previous.eventsIsLoading) loads.started += 1;
        if (!state.eventsIsLoading && previous.eventsIsLoading) loads.finished += 1;
      });
    };
    if (window.__APP_STORE__) {
      watch(window.__APP_STORE__);
      return;
    }
    // The app assigns its store once, as its module loads (`useAppStore.ts`)
    let assigned: Store | undefined;
    Object.defineProperty(window, '__APP_STORE__', {
      configurable: true,
      enumerable: true,
      get: () => assigned,
      set: (store: Store) => {
        assigned = store;
        watch(store);
      },
    });
  };
  await page.addInitScript(count);
  await page.evaluate(count);
}

/**
 * The loads {@link countEventsLoads} has counted in the document `page` shows
 * (none where it is not counting), and whether one is running now (`null` with
 * no store).
 */
export async function eventsLoads(
  page: Page
): Promise<{ started: number; finished: number; loading: boolean | null }> {
  return page.evaluate(() => ({
    started: window.__eventsLoads?.started ?? 0,
    finished: window.__eventsLoads?.finished ?? 0,
    loading: window.__APP_STORE__?.getState().eventsIsLoading ?? null,
  }));
}
