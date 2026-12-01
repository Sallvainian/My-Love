/**
 * eventsSlice — `eventsSavedEmpty`, the fact Home needs before any server answer
 *
 * `showSavedEvents` (awaited by start-up) and `loadEvents`' own copy read set it
 * when this account's saved `events` copy was read and holds no upcoming event (it
 * is empty, or holds only past events). It never lays saved rows into `events`, and
 * it is never written from a missing, malformed or upcoming-holding copy, nor after
 * the session changed during the read.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const getEventsPage = vi.fn();
const readLocalCopy = vi.fn();

vi.mock('../../../src/services/eventsService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/services/eventsService')>()),
  eventsService: {
    getEventsPage: (pagination: unknown) => getEventsPage(pagination),
  },
}));

vi.mock('../../../src/services/localCopy', () => ({
  readLocalCopy: (userId: string, kind: string) => readLocalCopy(userId, kind),
  writeLocalCopy: vi.fn(async () => {}),
  registerLocalCopy: vi.fn(),
}));

import { deferred, event, pagination, saved, USER_ID, createTestStore } from './eventsSliceFixture';
import { setOnline } from './navigatorFixtures';

const USER_B = 'USER-B-ID';

// The clock is fixed at noon on this day, so "today or later" is exact.
const TODAY = '2026-12-01';
const YESTERDAY = '2026-11-30';
const LATER = '2026-12-25';

describe('eventsSlice eventsSavedEmpty', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 1, 12, 0, 0) });
    setOnline(true);
    readLocalCopy.mockResolvedValue(null);
    getEventsPage.mockResolvedValue({ events: [], pagination: pagination(false) });
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('starts false', () => {
    expect(createTestStore().getState().eventsSavedEmpty).toBe(false);
  });

  describe('showSavedEvents', () => {
    it('sets the flag for a saved empty list, and lays no events', async () => {
      readLocalCopy.mockResolvedValue([]);
      const store = createTestStore();

      await store.getState().showSavedEvents();

      expect(readLocalCopy).toHaveBeenCalledWith(USER_ID, 'events');
      expect(store.getState().eventsSavedEmpty).toBe(true);
      expect(store.getState().events).toEqual([]);
      expect(getEventsPage).not.toHaveBeenCalled();
    });

    it.each([
      ['no copy', null],
      ['a malformed copy', [{ id: 'broken' }]],
      ['a copy that is not a list', { not: 'a list' }],
      ['a copy with an impossible date', [{ ...saved(event('a', LATER)), date: '2026-02-30' }]],
    ])('leaves the flag false for %s', async (_name, copy) => {
      readLocalCopy.mockResolvedValue(copy);
      const store = createTestStore();

      await store.getState().showSavedEvents();

      expect(store.getState().eventsSavedEmpty).toBe(false);
    });

    it('sets the flag for a copy that holds only past events, and lays none', async () => {
      readLocalCopy.mockResolvedValue([saved(event('a', YESTERDAY)), saved(event('b', '2026-06-01'))]);
      const store = createTestStore();

      await store.getState().showSavedEvents();

      expect(store.getState().eventsSavedEmpty).toBe(true);
      expect(store.getState().events).toEqual([]);
    });

    it.each([
      ['an event dated today', TODAY],
      ['an event dated later', LATER],
    ])('leaves the flag false for a copy that holds %s, and lays none', async (_name, date) => {
      readLocalCopy.mockResolvedValue([saved(event('past', YESTERDAY)), saved(event('a', date))]);
      const store = createTestStore();

      await store.getState().showSavedEvents();

      expect(store.getState().eventsSavedEmpty).toBe(false);
      expect(store.getState().events).toEqual([]);
    });

    it('reads nothing with no signed-in account', async () => {
      const store = createTestStore();
      store.setState({ userId: null });

      await store.getState().showSavedEvents();

      expect(readLocalCopy).not.toHaveBeenCalled();
      expect(store.getState().eventsSavedEmpty).toBe(false);
    });

    it('does not write the flag when the account signs out during the read', async () => {
      const read = deferred<unknown>();
      readLocalCopy.mockReturnValue(read.promise);
      const store = createTestStore();

      const shown = store.getState().showSavedEvents();
      store.setState({ userId: null, authSessionVersion: 2 });
      read.resolve([]);
      await shown;

      expect(store.getState().eventsSavedEmpty).toBe(false);
    });

    it('does not write the flag when the same account signs back in during the read', async () => {
      const read = deferred<unknown>();
      readLocalCopy.mockReturnValue(read.promise);
      const store = createTestStore();

      const shown = store.getState().showSavedEvents();
      store.setState({ authSessionVersion: 2 });
      read.resolve([]);
      await shown;

      expect(store.getState().eventsSavedEmpty).toBe(false);
    });

    it('does not write the flag when another account takes over during the read', async () => {
      const read = deferred<unknown>();
      readLocalCopy.mockReturnValue(read.promise);
      const store = createTestStore();

      const shown = store.getState().showSavedEvents();
      store.setState({ userId: USER_B, authSessionVersion: 2 });
      read.resolve([]);
      await shown;

      expect(store.getState().eventsSavedEmpty).toBe(false);
    });

    it('logs a failed read and never throws', async () => {
      const failure = new Error('IndexedDB is gone');
      readLocalCopy.mockRejectedValue(failure);
      const store = createTestStore();

      await expect(store.getState().showSavedEvents()).resolves.toBeUndefined();

      expect(console.error).toHaveBeenCalledWith(
        '[EventsSlice] Could not read the saved events:',
        failure
      );
      expect(store.getState().eventsSavedEmpty).toBe(false);
    });
  });

  describe('loadEvents', () => {
    it('sets the flag from an empty copy before the server answers', async () => {
      readLocalCopy.mockResolvedValue([]);
      const server = deferred<{ events: never[]; pagination: ReturnType<typeof pagination> }>();
      getEventsPage.mockReturnValue(server.promise);
      const store = createTestStore();

      const load = store.getState().loadEvents();
      await vi.waitFor(() => expect(store.getState().eventsSavedEmpty).toBe(true));
      expect(store.getState().eventsIsLoading).toBe(true);
      expect(store.getState().events).toEqual([]);

      server.resolve({ events: [], pagination: pagination(false) });
      expect(await load).toEqual({ status: 'success' });
    });

    it('sets the flag from a past-only copy before the server answers', async () => {
      readLocalCopy.mockResolvedValue([saved(event('a', YESTERDAY))]);
      const server = deferred<{ events: never[]; pagination: ReturnType<typeof pagination> }>();
      getEventsPage.mockReturnValue(server.promise);
      const store = createTestStore();

      const load = store.getState().loadEvents();
      await vi.waitFor(() => expect(store.getState().events.map((e) => e.id)).toEqual(['a']));
      expect(store.getState().eventsSavedEmpty).toBe(true);

      server.resolve({ events: [], pagination: pagination(false) });
      await load;
    });

    it('clears the flag when the copy holds an upcoming event', async () => {
      readLocalCopy.mockResolvedValue([saved(event('a', LATER))]);
      const store = createTestStore();
      store.setState({ eventsSavedEmpty: true });
      const server = deferred<{ events: never[]; pagination: ReturnType<typeof pagination> }>();
      getEventsPage.mockReturnValue(server.promise);

      const load = store.getState().loadEvents();
      await vi.waitFor(() => expect(store.getState().events.map((e) => e.id)).toEqual(['a']));
      expect(store.getState().eventsSavedEmpty).toBe(false);

      server.resolve({ events: [], pagination: pagination(false) });
      await load;
    });

    it('leaves the flag alone when there is no copy', async () => {
      const server = deferred<{ events: never[]; pagination: ReturnType<typeof pagination> }>();
      getEventsPage.mockReturnValue(server.promise);
      const store = createTestStore();

      const load = store.getState().loadEvents();
      await vi.waitFor(() => expect(readLocalCopy).toHaveBeenCalled());

      server.resolve({ events: [event('x', LATER)] as never[], pagination: pagination(false) });
      expect(await load).toEqual({ status: 'success' });
      expect(store.getState().eventsSavedEmpty).toBe(false);
    });
  });
});
