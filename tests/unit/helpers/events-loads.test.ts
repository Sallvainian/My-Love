/**
 * `tests/support/helpers/events-loads.ts`: the count holds a load that was over
 * before the spec's first read, which is what a spec waiting on it leans on. The
 * fake `Page` runs the helper's page-side function in this process.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { createStore } from 'zustand/vanilla';
import { countEventsLoads, eventsLoads } from '../../support/helpers/events-loads';
import { inProcessPage as page } from './inProcessPage';

type AppStore = NonNullable<Window['__APP_STORE__']>;

/** A store holding only the flag the helper watches. */
const storeHolding = (eventsIsLoading: boolean) => createStore(() => ({ eventsIsLoading }));

describe('countEventsLoads and eventsLoads', () => {
  afterEach(() => {
    delete window.__eventsLoads;
    delete window.__APP_STORE__;
  });

  it('answers no loads and no store in a document it is not counting', async () => {
    expect(await eventsLoads(page)).toEqual({ started: 0, finished: 0, loading: null });
  });

  it('counts a load that was over before the first read, in a store created after counting began', async () => {
    await countEventsLoads(page);
    const store = storeHolding(false);
    // As the app's module does once it has loaded
    window.__APP_STORE__ = store as unknown as AppStore;
    expect(window.__APP_STORE__, 'the store reads back as assigned').toBe(store);

    store.setState({ eventsIsLoading: true });
    store.setState({ eventsIsLoading: false });

    expect(await eventsLoads(page)).toEqual({ started: 1, finished: 1, loading: false });
  });

  it('counts from now in a document whose store exists, and a load running then only as finished', async () => {
    const store = storeHolding(true);
    window.__APP_STORE__ = store as unknown as AppStore;
    await countEventsLoads(page);
    expect(await eventsLoads(page)).toEqual({ started: 0, finished: 0, loading: true });

    // A second load starting while the first runs raises nothing
    store.setState({ eventsIsLoading: true });
    expect(await eventsLoads(page)).toEqual({ started: 0, finished: 0, loading: true });

    store.setState({ eventsIsLoading: false });
    expect(await eventsLoads(page)).toEqual({ started: 0, finished: 1, loading: false });
  });

  it('counts each load once when asked to count twice', async () => {
    const store = storeHolding(false);
    window.__APP_STORE__ = store as unknown as AppStore;
    await countEventsLoads(page);
    await countEventsLoads(page);

    store.setState({ eventsIsLoading: true });
    store.setState({ eventsIsLoading: false });

    expect(await eventsLoads(page)).toEqual({ started: 1, finished: 1, loading: false });
  });
});
