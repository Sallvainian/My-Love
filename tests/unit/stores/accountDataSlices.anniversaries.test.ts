/**
 * Anniversaries moved to Supabase — the store side: server-first writes, the
 * identity guard around every await, the settings-mirror refresh, and the
 * anniversaries local copy.
 *
 * The server is faked per module; the local copies are real (fake-indexeddb),
 * so the refresh's effect on disk is read back, not assumed. Each case signs
 * in as a fresh user id, because the copies share one database for the whole
 * file — exactly as they do on a shared device.
 */
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const server = vi.hoisted(() => ({
  createAnniversary: vi.fn(),
  updateAnniversary: vi.fn(),
  deleteAnniversary: vi.fn(),
  fetchAnniversaries: vi.fn(),
  fetchCustomMessages: vi.fn(),
  createCustomMessage: vi.fn(),
  updateCustomMessage: vi.fn(),
  deleteCustomMessage: vi.fn(),
  fetchFavoriteKeys: vi.fn(),
  addFavorite: vi.fn(),
  removeFavorite: vi.fn(),
}));

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: { from: vi.fn(), auth: {}, channel: vi.fn(), removeChannel: vi.fn(), rpc: vi.fn() },
  getPartnerId: vi.fn(),
}));

/**
 * When set, `readLocalCopy` answers through this instead of IndexedDB, so a
 * case can hold the copy read open while something newer lands.
 */
const copyRead = vi.hoisted(() => ({ hook: null as null | (() => Promise<unknown>) }));
vi.mock('../../../src/services/localCopy', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/services/localCopy')>();
  return {
    ...actual,
    readLocalCopy: (userId: string, kind: string) =>
      copyRead.hook ? copyRead.hook() : actual.readLocalCopy(userId, kind),
  };
});

vi.mock('../../../src/services/anniversariesService', () => ({
  anniversariesService: {
    createAnniversary: server.createAnniversary,
    updateAnniversary: server.updateAnniversary,
    deleteAnniversary: server.deleteAnniversary,
    fetchAnniversaries: server.fetchAnniversaries,
  },
}));

vi.mock('../../../src/services/customMessagesApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/services/customMessagesApi')>()),
  customMessagesApi: {
    fetchCustomMessages: server.fetchCustomMessages,
    createCustomMessage: server.createCustomMessage,
    updateCustomMessage: server.updateCustomMessage,
    deleteCustomMessage: server.deleteCustomMessage,
  },
}));

vi.mock('../../../src/services/messageFavoritesApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/services/messageFavoritesApi')>()),
  messageFavoritesApi: {
    fetchFavoriteKeys: server.fetchFavoriteKeys,
    addFavorite: server.addFavorite,
    removeFavorite: server.removeFavorite,
  },
}));

import { moodSyncService } from '../../../src/api/moodSyncService';
import { AccountDataError } from '../../../src/services/accountDataError';
import type { ServerAnniversary } from '../../../src/services/anniversariesService';
import { readLocalCopy, refreshLocalCopies, writeLocalCopy } from '../../../src/services/localCopy';
import { ACCOUNT_OWNER_STORAGE_KEY } from '../../../src/stores/slices/authSlice';
import { ANNIVERSARIES_COPY_KIND } from '../../../src/stores/slices/datesSlice';
import { useAppStore } from '../../../src/stores/useAppStore';
import type { Anniversary } from '../../../src/types';
import { deferred, offline, setAnniversaries, setOnline, type StoreState } from './accountDataFixtures';

let counter = 0;
let A = '';

function anniversaries(): Anniversary[] {
  return useAppStore.getState().settings!.relationship.anniversaries;
}

const ANNIVERSARY_DATE = '2024-02-14';

/** What the settings form submits to add or edit an anniversary. */
function anniversaryInput(label = 'First date') {
  return { date: ANNIVERSARY_DATE, label };
}

/** A settings-mirror row owned by A; `fields` adds a serverId, a description or another date. */
function anniversary(id: number, label: string, fields: Partial<Anniversary> = {}): Anniversary {
  return { id, userId: A, date: ANNIVERSARY_DATE, label, ...fields };
}

/** A row as `anniversariesService` answers it. */
function serverAnniversary(
  serverId: string,
  label: string,
  fields: Partial<ServerAnniversary> = {}
): ServerAnniversary {
  return { serverId, userId: A, date: ANNIVERSARY_DATE, label, ...fields };
}

beforeEach(() => {
  for (const fn of Object.values(server)) fn.mockReset();
  copyRead.hook = null;
  A = `user-${++counter}`;
  useAppStore.setState({ messages: [], currentMessage: null } as StoreState);
  useAppStore.getState().clearAuth();
  useAppStore.getState().setAuthUser(A);
  localStorage.removeItem(ACCOUNT_OWNER_STORAGE_KEY);
  setAnniversaries([]);
  setOnline(true);
});

describe('anniversaries changed or deleted by the partner', () => {
  it('drops an anniversary whose edit finds no row, and still reports the failure', async () => {
    setAnniversaries([
      anniversary(4, 'Gone', { serverId: 'ann-4' }),
      anniversary(5, 'Kept', { serverId: 'ann-5' }),
    ]);
    server.updateAnniversary.mockRejectedValue(new AccountDataError('not-found', 'Anniversary not found'));

    await expect(
      useAppStore.getState().updateAnniversary(4, { date: '2024-02-15', label: 'Renamed' })
    ).rejects.toMatchObject({ code: 'not-found' });

    expect(anniversaries().map((a) => a.serverId)).toEqual(['ann-5']);
    expect(((await readLocalCopy(A, ANNIVERSARIES_COPY_KIND)) as Anniversary[]).map((a) => a.serverId)).toEqual([
      'ann-5',
    ]);
  });

  it('tells the partner after an add, an edit and a delete', async () => {
    const announce = vi.spyOn(moodSyncService, 'announceDatesChanged').mockResolvedValue();
    useAppStore.setState({ partner: { id: 'PARTNER-ID' } } as Partial<StoreState>);
    setAnniversaries([anniversary(4, 'Old', { serverId: 'ann-4' })]);
    server.createAnniversary.mockResolvedValue(serverAnniversary('ann-9', 'New'));
    server.updateAnniversary.mockResolvedValue(serverAnniversary('ann-4', 'Renamed'));
    server.deleteAnniversary.mockResolvedValue(undefined);

    await useAppStore.getState().addAnniversary(anniversaryInput('New'));
    await useAppStore.getState().updateAnniversary(4, { date: ANNIVERSARY_DATE, label: 'Renamed' });
    await useAppStore.getState().removeAnniversary(4);

    expect(announce.mock.calls).toEqual([['PARTNER-ID'], ['PARTNER-ID'], ['PARTNER-ID']]);
    announce.mockRestore();
    useAppStore.setState({ partner: null } as Partial<StoreState>);
  });
});

describe('anniversaries: server first, then the settings mirror', () => {
  // Built per test: A changes in every beforeEach.
  const created = () => serverAnniversary('ann-1', 'First date');

  it('writes the server, then mirrors the row with its server id', async () => {
    server.createAnniversary.mockResolvedValue(created());

    await useAppStore.getState().addAnniversary(anniversaryInput());

    expect(server.createAnniversary).toHaveBeenCalledWith(
      A,
      anniversaryInput(),
      expect.any(String)
    );
    expect(anniversaries()).toEqual([anniversary(1, 'First date', { serverId: 'ann-1' })]);
  });

  it('a retried add that resolves to an already mirrored row does not list it twice', async () => {
    setAnniversaries([anniversary(3, 'First date', { serverId: 'ann-1' })]);
    server.createAnniversary.mockResolvedValue(created());

    await useAppStore.getState().addAnniversary(anniversaryInput(), 'submit-1');

    expect(server.createAnniversary).toHaveBeenCalledWith(A, anniversaryInput(), 'submit-1');
    expect(anniversaries()).toEqual([anniversary(3, 'First date', { serverId: 'ann-1' })]);
  });

  it('offline: rejects with the reason and leaves the mirror as it was', async () => {
    setAnniversaries([anniversary(3, 'Kept', { date: '2020-01-01', serverId: 's' })]);
    server.createAnniversary.mockRejectedValue(offline());

    await expect(
      useAppStore.getState().addAnniversary(anniversaryInput())
    ).rejects.toThrow(/offline/i);

    expect(anniversaries()).toEqual([anniversary(3, 'Kept', { date: '2020-01-01', serverId: 's' })]);
  });

  it('refuses invalid input before any request', async () => {
    await expect(useAppStore.getState().addAnniversary(anniversaryInput(''))).rejects.toThrow();
    expect(server.createAnniversary).not.toHaveBeenCalled();
  });

  it('does not mirror into another account that signed in mid-flight', async () => {
    const pending = deferred<ServerAnniversary>();
    server.createAnniversary.mockReturnValue(pending.promise);

    const inFlight = useAppStore.getState().addAnniversary(anniversaryInput());
    useAppStore.setState({ userId: 'USER-C' } as StoreState);
    setAnniversaries([anniversary(9, 'C only', { date: '2021-01-01' })]);
    pending.settle(created());
    await inFlight;

    expect(anniversaries()).toEqual([anniversary(9, 'C only', { date: '2021-01-01' })]);
  });

  it('does not mirror into a later session of the SAME account', async () => {
    const pending = deferred<ServerAnniversary>();
    server.createAnniversary.mockReturnValue(pending.promise);

    const inFlight = useAppStore.getState().addAnniversary(anniversaryInput());
    useAppStore.getState().clearAuth();
    useAppStore.getState().setAuthUser(A);
    const before = anniversaries();
    pending.settle(created());
    await inFlight;

    expect(anniversaries()).toEqual(before);
  });

  it('edits and deletes by server id', async () => {
    setAnniversaries([anniversary(4, 'Old', { serverId: 'ann-4' })]);
    server.updateAnniversary.mockResolvedValue(serverAnniversary('ann-4', 'New', { date: '2024-02-15' }));

    await useAppStore.getState().updateAnniversary(4, { date: '2024-02-15', label: 'New' });
    expect(server.updateAnniversary).toHaveBeenCalledWith('ann-4', { date: '2024-02-15', label: 'New' });
    expect(anniversaries()).toEqual([anniversary(4, 'New', { date: '2024-02-15', serverId: 'ann-4' })]);

    server.deleteAnniversary.mockResolvedValue(undefined);
    await useAppStore.getState().removeAnniversary(4);
    expect(server.deleteAnniversary).toHaveBeenCalledWith('ann-4');
    expect(anniversaries()).toEqual([]);
  });

  it('keeps the row when the delete fails', async () => {
    setAnniversaries([anniversary(4, 'Old', { serverId: 'ann-4' })]);
    server.deleteAnniversary.mockRejectedValue(offline());

    await expect(useAppStore.getState().removeAnniversary(4)).rejects.toThrow(/offline/i);
    expect(anniversaries()).toHaveLength(1);
  });

  it('a queued edit or delete that starts after an account switch sends nothing', async () => {
    setAnniversaries([anniversary(4, 'A row', { serverId: 'ann-a' })]);
    // Hold the queue with a refresh whose read has not come back yet.
    const read = deferred<ServerAnniversary[]>();
    server.fetchAnniversaries.mockReturnValue(read.promise);
    const refresh = useAppStore.getState().loadAnniversariesFromServer();
    await vi.waitFor(() => expect(server.fetchAnniversaries).toHaveBeenCalled());

    const edit = useAppStore.getState().updateAnniversary(4, { date: '2024-02-15', label: 'Edited' });
    const removal = useAppStore.getState().removeAnniversary(4);
    // C signs in; C's own row happens to carry the same device-local id.
    useAppStore.setState({ userId: 'USER-C' } as StoreState);
    setAnniversaries([anniversary(4, 'C row', { date: '2021-01-01', serverId: 'ann-c' })]);
    read.settle([]);
    await Promise.all([refresh, edit, removal]);

    expect(server.updateAnniversary).not.toHaveBeenCalled();
    expect(server.deleteAnniversary).not.toHaveBeenCalled();
    expect(anniversaries()).toEqual([anniversary(4, 'C row', { date: '2021-01-01', serverId: 'ann-c' })]);
  });

  it('refuses to edit or delete a row with no server id', async () => {
    setAnniversaries([anniversary(5, 'No server id')]);

    await expect(
      useAppStore.getState().updateAnniversary(5, anniversaryInput('x'))
    ).rejects.toMatchObject({ code: 'not-synced' });
    await expect(useAppStore.getState().removeAnniversary(5)).rejects.toMatchObject({ code: 'not-synced' });
    expect(server.updateAnniversary).not.toHaveBeenCalled();
    expect(server.deleteAnniversary).not.toHaveBeenCalled();
    expect(anniversaries()).toHaveLength(1);
  });
});

describe('loadAnniversariesFromServer', () => {
  it('replaces the mirror, keeping the local id of a row it already had', async () => {
    setAnniversaries([
      anniversary(7, 'Stale label', { serverId: 'ann-1' }),
      anniversary(8, 'No server id', { date: '2024-03-01' }),
    ]);
    server.fetchAnniversaries.mockResolvedValue([
      serverAnniversary('ann-1', 'Fresh label'),
      serverAnniversary('ann-2', 'From the other phone', { date: '2025-01-01', description: 'x' }),
    ]);

    await useAppStore.getState().loadAnniversariesFromServer();

    expect(server.fetchAnniversaries).toHaveBeenCalledWith();
    expect(anniversaries()).toEqual([
      anniversary(7, 'Fresh label', { serverId: 'ann-1' }),
      anniversary(9, 'From the other phone', { date: '2025-01-01', description: 'x', serverId: 'ann-2' }),
    ]);
  });

  it('keeps the mirror when the read fails (offline display)', async () => {
    setAnniversaries([anniversary(1, 'Kept', { serverId: 'ann-1' })]);
    server.fetchAnniversaries.mockRejectedValue(offline());
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await useAppStore.getState().loadAnniversariesFromServer();

    expect(anniversaries()).toEqual([anniversary(1, 'Kept', { serverId: 'ann-1' })]);
  });

  it('discards a read that lands after the account changed', async () => {
    const pending = deferred<ServerAnniversary[]>();
    server.fetchAnniversaries.mockReturnValue(pending.promise);

    const inFlight = useAppStore.getState().loadAnniversariesFromServer();
    useAppStore.setState({ userId: 'USER-C' } as StoreState);
    setAnniversaries([anniversary(1, 'C only', { date: '2021-01-01' })]);
    pending.settle([serverAnniversary('ann-a', 'A private')]);
    await inFlight;

    expect(anniversaries()).toEqual([anniversary(1, 'C only', { date: '2021-01-01' })]);
  });
});

describe('loadAnniversariesFromServer answer', () => {
  it('resolves true when the server\'s rows were applied, even an empty list', async () => {
    server.fetchAnniversaries.mockResolvedValue([]);

    await expect(useAppStore.getState().loadAnniversariesFromServer()).resolves.toBe(true);
  });

  it('resolves true offline when a saved copy was applied', async () => {
    await writeLocalCopy(A, ANNIVERSARIES_COPY_KIND, [anniversary(2, 'Saved', { serverId: 'ann-s' })]);
    setOnline(false);

    await expect(useAppStore.getState().loadAnniversariesFromServer()).resolves.toBe(true);
  });

  it('resolves true offline when the session already has an answer', async () => {
    server.fetchAnniversaries.mockResolvedValue([serverAnniversary('ann-1', 'From server')]);
    await useAppStore.getState().loadAnniversariesFromServer();
    setOnline(false);

    await expect(useAppStore.getState().loadAnniversariesFromServer()).resolves.toBe(true);
  });

  it('resolves false offline with no copy', async () => {
    setOnline(false);

    await expect(useAppStore.getState().loadAnniversariesFromServer()).resolves.toBe(false);
    expect(server.fetchAnniversaries).not.toHaveBeenCalled();
  });

  it('resolves false when the read fails, even with a saved copy shown', async () => {
    await writeLocalCopy(A, ANNIVERSARIES_COPY_KIND, [anniversary(1, 'Saved', { serverId: 'ann-1' })]);
    server.fetchAnniversaries.mockRejectedValue(new Error('500'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(useAppStore.getState().loadAnniversariesFromServer()).resolves.toBe(false);
  });

  it('resolves false with no signed-in user', async () => {
    useAppStore.setState({ userId: null } as StoreState);

    await expect(useAppStore.getState().loadAnniversariesFromServer()).resolves.toBe(false);
    expect(server.fetchAnniversaries).not.toHaveBeenCalled();
  });

  it('resolves false when the account changed during the read', async () => {
    const pending = deferred<ServerAnniversary[]>();
    server.fetchAnniversaries.mockReturnValue(pending.promise);

    const inFlight = useAppStore.getState().loadAnniversariesFromServer();
    await vi.waitFor(() => expect(server.fetchAnniversaries).toHaveBeenCalled());
    useAppStore.setState({ userId: 'USER-C' } as StoreState);
    pending.settle([serverAnniversary('ann-a', 'A private')]);

    await expect(inFlight).resolves.toBe(false);
  });
});

describe('showSavedAnniversaries (awaited by start-up)', () => {
  const saved = () => [anniversary(2, 'Saved', { serverId: 'ann-s' })];

  it('lays the saved copy on the mirror and asks the server nothing, online too', async () => {
    await writeLocalCopy(A, ANNIVERSARIES_COPY_KIND, saved());

    await expect(useAppStore.getState().showSavedAnniversaries()).resolves.toBeUndefined();

    expect(anniversaries()).toEqual(saved());
    expect(server.fetchAnniversaries).not.toHaveBeenCalled();
  });

  it('leaves the mirror as it is when there is no saved copy', async () => {
    setAnniversaries([anniversary(7, 'Shown', { serverId: 'ann-7' })]);
    const read = vi.fn(async () => null);
    copyRead.hook = read;

    await expect(useAppStore.getState().showSavedAnniversaries()).resolves.toBeUndefined();

    // The read was made, and found nothing.
    expect(read).toHaveBeenCalledTimes(1);
    expect(anniversaries()).toEqual([anniversary(7, 'Shown', { serverId: 'ann-7' })]);
  });

  it('a copy read that lands after a confirmed write does not replace it', async () => {
    const read = deferred<unknown>();
    copyRead.hook = () => read.promise;

    const shown = useAppStore.getState().showSavedAnniversaries();
    server.createAnniversary.mockResolvedValue(serverAnniversary('ann-new', 'Added'));
    await useAppStore.getState().addAnniversary(anniversaryInput('Added'));
    read.settle([anniversary(1, 'Old copy', { serverId: 'ann-old' })]);
    await shown;

    expect(anniversaries().map((a) => a.label)).toEqual(['Added']);
  });

  it('reads nothing once this session has a server answer', async () => {
    server.fetchAnniversaries.mockResolvedValue([serverAnniversary('ann-1', 'From server')]);
    await useAppStore.getState().loadAnniversariesFromServer();
    const read = vi.fn(async () => [anniversary(1, 'Old copy', { serverId: 'ann-old' })]);
    copyRead.hook = read;

    await useAppStore.getState().showSavedAnniversaries();

    expect(read).not.toHaveBeenCalled();
    expect(anniversaries().map((a) => a.label)).toEqual(['From server']);
  });

  it('writes nothing when another account signed in during the read', async () => {
    const read = deferred<unknown>();
    copyRead.hook = () => read.promise;

    const shown = useAppStore.getState().showSavedAnniversaries();
    useAppStore.setState({ userId: 'USER-C' } as StoreState);
    setAnniversaries([anniversary(9, 'C only', { date: '2021-01-01' })]);
    read.settle([anniversary(1, 'A private', { serverId: 'ann-a' })]);
    await shown;

    expect(anniversaries()).toEqual([anniversary(9, 'C only', { date: '2021-01-01' })]);
  });

  it('writes nothing into a later session of the SAME account', async () => {
    const read = deferred<unknown>();
    copyRead.hook = () => read.promise;

    const shown = useAppStore.getState().showSavedAnniversaries();
    useAppStore.getState().clearAuth();
    useAppStore.getState().setAuthUser(A);
    const before = anniversaries();
    read.settle([anniversary(1, 'Earlier session', { serverId: 'ann-a' })]);
    await shown;

    expect(anniversaries()).toEqual(before);
  });

  it('reads nothing with no signed-in user', async () => {
    const read = vi.fn(async () => saved());
    copyRead.hook = read;
    useAppStore.setState({ userId: null } as StoreState);

    await expect(useAppStore.getState().showSavedAnniversaries()).resolves.toBeUndefined();

    expect(read).not.toHaveBeenCalled();
    expect(anniversaries()).toEqual([]);
  });

  it('never throws: a read that fails is logged and the mirror stays', async () => {
    const failure = new Error('IndexedDB is gone');
    copyRead.hook = () => Promise.reject(failure);
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(useAppStore.getState().showSavedAnniversaries()).resolves.toBeUndefined();

    expect(logged).toHaveBeenCalledWith(
      '[Settings] Could not read the saved anniversaries:',
      failure
    );
    expect(anniversaries()).toEqual([]);
    logged.mockRestore();
  });
});

describe('anniversaries local copy', () => {
  it('shows the saved copy offline, without asking the server', async () => {
    await writeLocalCopy(A, ANNIVERSARIES_COPY_KIND, [anniversary(2, 'Saved', { serverId: 'ann-s' })]);
    setOnline(false);

    await useAppStore.getState().loadAnniversariesFromServer();

    expect(anniversaries()).toEqual([anniversary(2, 'Saved', { serverId: 'ann-s' })]);
    expect(server.fetchAnniversaries).not.toHaveBeenCalled();
  });

  it('saves the server rows as the copy, and a later session starts from it', async () => {
    server.fetchAnniversaries.mockResolvedValue([serverAnniversary('ann-1', 'From server')]);

    await useAppStore.getState().loadAnniversariesFromServer();

    const saved = [anniversary(1, 'From server', { serverId: 'ann-1' })];
    expect(anniversaries()).toEqual(saved);
    expect(await readLocalCopy(A, ANNIVERSARIES_COPY_KIND)).toEqual(saved);

    // The same account in a new session, offline: the copy, not the blob.
    useAppStore.getState().clearAuth();
    useAppStore.getState().setAuthUser(A);
    // clearAuth deleted A's copies as the outgoing account; save it again as
    // the refresh above did, then start the new session from it.
    await vi.waitFor(async () => expect(await readLocalCopy(A, ANNIVERSARIES_COPY_KIND)).toBeNull());
    await writeLocalCopy(A, ANNIVERSARIES_COPY_KIND, saved);
    expect(anniversaries()).toEqual([]);
    setOnline(false);
    await useAppStore.getState().loadAnniversariesFromServer();
    expect(anniversaries()).toEqual(saved);
  });

  it('a failed read leaves the shown list and the copy unchanged', async () => {
    const saved = [anniversary(1, 'Saved', { serverId: 'ann-1' })];
    await writeLocalCopy(A, ANNIVERSARIES_COPY_KIND, saved);
    server.fetchAnniversaries.mockRejectedValue(new Error('500'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await useAppStore.getState().loadAnniversariesFromServer();

    expect(anniversaries()).toEqual(saved);
    expect(await readLocalCopy(A, ANNIVERSARIES_COPY_KIND)).toEqual(saved);
  });

  it('an empty server answer is shown and saved as []', async () => {
    await writeLocalCopy(A, ANNIVERSARIES_COPY_KIND, [
      anniversary(1, 'Deleted elsewhere', { serverId: 'ann-1' }),
    ]);
    server.fetchAnniversaries.mockResolvedValue([]);

    await useAppStore.getState().loadAnniversariesFromServer();

    expect(anniversaries()).toEqual([]);
    expect(await readLocalCopy(A, ANNIVERSARIES_COPY_KIND)).toEqual([]);
  });

  it('a copy read that lands after a confirmed write does not replace it', async () => {
    // The copy read is held open; a confirmed add lands while it is pending;
    // then the read resolves with an older list. The newer rows must stay.
    const read = deferred<unknown>();
    copyRead.hook = () => read.promise;
    server.fetchAnniversaries.mockRejectedValue(new Error('500'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const refresh = useAppStore.getState().loadAnniversariesFromServer();
    server.createAnniversary.mockResolvedValue(serverAnniversary('ann-new', 'Added'));
    await useAppStore.getState().addAnniversary(anniversaryInput('Added'));
    read.settle([anniversary(1, 'Old copy', { serverId: 'ann-old' })]);
    await refresh;

    expect(anniversaries().map((a) => a.label)).toEqual(['Added']);
  });

  it('a copy read that lands after a server answer does not replace it', async () => {
    const read = deferred<unknown>();
    copyRead.hook = () => read.promise;
    const slowRefresh = useAppStore.getState().loadAnniversariesFromServer();
    // A second refresh, reading no copy, gets the server answer first.
    copyRead.hook = async () => null;
    server.fetchAnniversaries.mockResolvedValueOnce([serverAnniversary('ann-new', 'Server')]);
    await useAppStore.getState().loadAnniversariesFromServer();
    server.fetchAnniversaries.mockRejectedValue(new Error('500'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    read.settle([anniversary(1, 'Old copy', { serverId: 'ann-old' })]);
    await slowRefresh;

    expect(anniversaries().map((a) => a.label)).toEqual(['Server']);
  });

  it('each confirmed write updates the copy', async () => {
    server.createAnniversary.mockResolvedValue(serverAnniversary('ann-1', 'Added'));
    await useAppStore.getState().addAnniversary(anniversaryInput('Added'));
    expect(await readLocalCopy(A, ANNIVERSARIES_COPY_KIND)).toEqual([
      anniversary(1, 'Added', { serverId: 'ann-1' }),
    ]);

    server.updateAnniversary.mockResolvedValue(serverAnniversary('ann-1', 'Edited'));
    await useAppStore.getState().updateAnniversary(1, anniversaryInput('Edited'));
    expect(await readLocalCopy(A, ANNIVERSARIES_COPY_KIND)).toEqual([
      anniversary(1, 'Edited', { serverId: 'ann-1' }),
    ]);

    server.deleteAnniversary.mockResolvedValue(undefined);
    await useAppStore.getState().removeAnniversary(1);
    expect(await readLocalCopy(A, ANNIVERSARIES_COPY_KIND)).toEqual([]);
  });

  it('a failed write leaves the copy unchanged', async () => {
    const saved = [anniversary(1, 'Saved', { serverId: 'ann-1' })];
    await writeLocalCopy(A, ANNIVERSARIES_COPY_KIND, saved);
    setAnniversaries(saved);
    server.deleteAnniversary.mockRejectedValue(offline());

    await expect(useAppStore.getState().removeAnniversary(1)).rejects.toThrow(/offline/i);

    expect(await readLocalCopy(A, ANNIVERSARIES_COPY_KIND)).toEqual(saved);
  });

  it('a read raised for one account is neither shown nor saved under the next', async () => {
    const pending = deferred<ServerAnniversary[]>();
    server.fetchAnniversaries.mockReturnValue(pending.promise);

    const inFlight = useAppStore.getState().loadAnniversariesFromServer();
    await vi.waitFor(() => expect(server.fetchAnniversaries).toHaveBeenCalled());
    useAppStore.getState().setAuthUser('USER-C');
    pending.settle([serverAnniversary('ann-a', 'A private')]);
    await inFlight;

    expect(anniversaries()).toEqual([]);
    expect(await readLocalCopy(A, ANNIVERSARIES_COPY_KIND)).toBeNull();
    expect(await readLocalCopy('USER-C', ANNIVERSARIES_COPY_KIND)).toBeNull();
  });

  it('refreshLocalCopies reaches the anniversaries (start and reconnect)', async () => {
    server.fetchAnniversaries.mockResolvedValue([serverAnniversary('ann-r', 'Added on the other phone')]);

    await refreshLocalCopies();

    expect(server.fetchAnniversaries).toHaveBeenCalledWith();
    expect(anniversaries().map((a) => a.label)).toEqual(['Added on the other phone']);
  });
});
