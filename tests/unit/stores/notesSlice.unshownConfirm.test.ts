/**
 * notesSlice — a queued note the drain confirms before the thread shows it
 * (review follow-up to DW-662)
 *
 * A note left in the queue from an earlier session is sent by the drain the
 * app starts, apart from the thread's load. `fetchNotes` sends its server
 * read before it shows the saved thread and the queued notes, so the drain
 * can confirm the note while the thread shows nothing: its queue row is gone,
 * and an answer the server wrote before the insert does not hold it. The
 * confirmed row is then added when that answer lands, to the thread and the
 * saved copy, once, unless it was removed meanwhile.
 *
 * The saved thread's read is held, so the thread shows nothing while the
 * drain runs. The fake server computes a held read's answer when the hold is
 * released, so each test puts back the rows as they stood when the read was
 * sent before it releases the hold: the answer the server wrote then.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: { from: (table: string) => fakeFrom(table) },
  getPartnerId: () => getPartnerId(),
  lookupPartnerId: () => lookupPartnerId(),
}));

vi.mock('../../../src/api/ephemeralBroadcast', () => ({
  sendEphemeralBroadcast: vi.fn(async () => undefined),
}));

vi.mock('../../../src/services/localCopy', () => ({
  readLocalCopy: (userId: string, kind: string) => readLocalCopy(userId, kind),
  writeLocalCopy: (userId: string, kind: string, value: unknown) =>
    writeLocalCopy(userId, kind, value),
  registerLocalCopy: (kind: string, refresh: () => Promise<void>) =>
    registerLocalCopy(kind, refresh),
}));

import 'fake-indexeddb/auto';
import { openMyLoveDB } from '../../../src/services/dbSchema';
import { enqueueNote, listQueuedNotes } from '../../../src/services/noteQueue';
import {
  USER_A,
  PARTNER,
  server,
  fakeFrom,
  getPartnerId,
  lookupPartnerId,
  readLocalCopy,
  writeLocalCopy,
  registerLocalCopy,
  savedCopies,
  createTestStore,
  row,
  key,
  savedIds,
  stateIds,
  deferred,
  readsHeld,
} from './notesSliceCopyFixture';

/** The two reads that redraw the thread: Love Notes opening, and the refresher. */
const READS = [
  ['the read Love Notes sends as it opens', undefined],
  ['the refresh on signed-in start and reconnect', { keepOlder: true }],
] as const;

const QUEUED = 'left from an earlier session';

/**
 * A start with one note left in the queue and a saved thread of one note. The
 * thread's read is parked on the server and its saved copy is still being
 * read, so the thread shows nothing, when the drain sends the queued note and
 * the server confirms it as `server-1`. `showSaved` lets the saved thread
 * show; `land` answers the read with the rows the server held when it was
 * sent, or with `rows`.
 */
async function confirmedWhileUnshown(options?: { keepOlder?: boolean }) {
  await enqueueNote({
    id: 'temp-earlier',
    userId: USER_A,
    toUserId: PARTNER,
    content: QUEUED,
    createdAt: '2026-09-24T09:00:00.000Z',
    failed: false,
  });
  server.rows = [row('1')];
  savedCopies.set(key(USER_A), [row('1')]);
  const store = createTestStore();
  const copyRead = deferred();
  readLocalCopy.mockImplementation(async (userId: string, kind: string) => {
    await copyRead.promise;
    return savedCopies.has(`${userId}|${kind}`) ? savedCopies.get(`${userId}|${kind}`) : null;
  });

  const answer = deferred();
  server.hold = answer.promise;
  const reading = store.getState().fetchNotes(undefined, options);
  await readsHeld(1);
  const whenSent = [...server.rows];
  // Only that read is held: a read sent later is answered at once.
  server.hold = null;

  await store.getState().drainQueuedNotes();
  // Confirmed: the server stored it and its queue row is gone, and the thread
  // never showed it.
  expect(server.rows.map((stored) => stored.id)).toEqual(['1', 'server-1']);
  expect(await listQueuedNotes(USER_A)).toEqual([]);
  expect(stateIds(store)).toEqual([]);

  const showSaved = async () => {
    copyRead.resolve();
    await vi.waitFor(() => expect(stateIds(store)).toEqual(['1']));
  };
  const land = async (rows = whenSent) => {
    server.rows = rows;
    answer.resolve();
    await reading;
    expect(store.getState().notesIsLoading).toBe(false);
  };
  return { store, showSaved, land };
}

describe('notesSlice: a queued note confirmed before the thread shows it', () => {
  beforeEach(async () => {
    const db = await openMyLoveDB();
    await db.clear('note-queue');
    db.close();
    vi.resetAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    savedCopies.clear();
    server.rows = [];
    server.hold = null;
    server.heldReads = 0;
    server.readError = null;
    server.insertError = null;
    server.removalError = null;
    server.insertHold = null;
    server.seq = 0;
    readLocalCopy.mockImplementation(async (userId: string, kind: string) =>
      savedCopies.has(`${userId}|${kind}`) ? savedCopies.get(`${userId}|${kind}`) : null
    );
    writeLocalCopy.mockImplementation(async (userId: string, kind: string, value: unknown) => {
      savedCopies.set(`${userId}|${kind}`, value);
    });
    lookupPartnerId.mockResolvedValue({ status: 'linked', partnerId: PARTNER });
    getPartnerId.mockResolvedValue(PARTNER);
  });

  it.each(READS)(
    'stays in the thread and the saved copy when %s is answered as the server stood before it',
    async (_name, options) => {
      const { store, showSaved, land } = await confirmedWhileUnshown(options);
      await showSaved();

      await land();

      expect(stateIds(store)).toEqual(['1', 'server-1']);
      expect(store.getState().notes[1]).toMatchObject({ content: QUEUED, from_user_id: USER_A });
      expect(store.getState().notes[1].tempId).toBeUndefined();
      expect(savedIds()).toEqual(['1', 'server-1']);
    }
  );

  it('comes before a note still sending', async () => {
    const { store, showSaved, land } = await confirmedWhileUnshown();
    await showSaved();
    const reply = deferred();
    server.insertHold = reply.promise;
    await store.getState().sendNote('typed now');
    // On its way: the save reached the server and its reply is held.
    await vi.waitFor(() => expect(server.seq).toBe(2));

    await land();

    expect(store.getState().notes.map((note) => note.content)).toEqual([
      'note 1',
      QUEUED,
      'typed now',
    ]);
    expect(store.getState().notes[2]).toMatchObject({ sending: true });

    reply.resolve();
    await store.getState().drainQueuedNotes();
    expect(stateIds(store)).toEqual(['1', 'server-1', 'server-2']);
    expect(savedIds()).toEqual(['1', 'server-1', 'server-2']);
  });

  it('shows once when the answer holds it', async () => {
    const { store, showSaved, land } = await confirmedWhileUnshown();
    await showSaved();

    // The server wrote this answer after the insert.
    await land([...server.rows]);

    expect(stateIds(store)).toEqual(['1', 'server-1']);
    expect(savedIds()).toEqual(['1', 'server-1']);
  });

  it('shows once when a later read brought it to the thread before the answer lands', async () => {
    const { store, showSaved, land } = await confirmedWhileUnshown();
    await showSaved();
    await store.getState().fetchNotes();
    expect(stateIds(store)).toEqual(['1', 'server-1']);

    await land();

    expect(stateIds(store)).toEqual(['1', 'server-1']);
    expect(savedIds()).toEqual(['1', 'server-1']);
  });

  it('stays out when it was removed before the answer lands', async () => {
    const { store, showSaved, land } = await confirmedWhileUnshown();
    await showSaved();
    await store.getState().fetchNotes();
    expect(stateIds(store)).toEqual(['1', 'server-1']);
    await store.getState().removeNote('server-1');
    expect(stateIds(store)).toEqual(['1']);

    await land();

    expect(stateIds(store)).toEqual(['1']);
    expect(savedIds()).toEqual(['1']);
  });

  it('adds nothing for a note the thread showed when it was confirmed and a later answer dropped', async () => {
    server.rows = [row('1')];
    const store = createTestStore();
    await store.getState().fetchNotes();
    const answer = deferred();
    server.hold = answer.promise;
    const reading = store.getState().fetchNotes();
    await readsHeld(1);
    server.hold = null;
    await store.getState().sendNote('sent meanwhile');
    await store.getState().drainQueuedNotes();
    expect(stateIds(store)).toEqual(['1', 'server-1']);
    expect(store.getState().notes[1].tempId).toBeUndefined();
    // A read sent after it was confirmed is answered without it: removed on
    // this account's other device.
    server.rows = [row('1')];
    await store.getState().fetchNotes();
    expect(stateIds(store)).toEqual(['1']);

    answer.resolve();
    await reading;

    expect(store.getState().notesIsLoading).toBe(false);
    expect(stateIds(store)).toEqual(['1']);
    expect(savedIds()).toEqual(['1']);
  });
});
