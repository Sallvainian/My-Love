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
 * saved copy, once, in the server's order, unless it was removed meanwhile or
 * a later read was answered without it.
 *
 * The saved thread's read is held, so the thread shows nothing while the
 * drain runs. The fake server computes a held read's answer when the hold is
 * released, so each test puts back the rows as they stood when the read was
 * sent before it releases the hold: the answer the server wrote then.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { LoveNote } from '../../../src/types/models';

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: { from: (table: string) => fakeFrom(table) },
  getPartnerId: () => getPartnerId(),
  lookupPartnerId: () => lookupPartnerId(),
}));

vi.mock('../../../src/api/ephemeralBroadcast', () => ({
  sendEphemeralBroadcast: vi.fn(async () => undefined),
}));

// The real queue, except that a test can make the delete of a sent note's row
// fail, as a write the device's storage refuses does.
const queueFault = vi.hoisted(() => ({ removalFails: false }));
vi.mock('../../../src/services/noteQueue', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/services/noteQueue')>();
  return {
    ...actual,
    removeQueuedNote: async (id: string) => {
      if (queueFault.removalFails) throw new Error('QUEUE-DELETE-FAILED');
      await actual.removeQueuedNote(id);
    },
  };
});

vi.mock('../../../src/services/localCopy', () => ({
  readLocalCopy: (userId: string, kind: string) => readLocalCopy(userId, kind),
  writeLocalCopy: (userId: string, kind: string, value: unknown) =>
    writeLocalCopy(userId, kind, value),
  registerLocalCopy: (kind: string, refresh: () => Promise<void>) =>
    registerLocalCopy(kind, refresh),
}));

import 'fake-indexeddb/auto';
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
  resetCopyFixture,
  savedCopies,
  createTestStore,
  row,
  key,
  savedIds,
  stateIds,
  deferred,
  readsHeld,
  READS,
} from './notesSliceCopyFixture';

const QUEUED = 'left from an earlier session';

/**
 * A start with one note left in the queue and a saved thread of one note. The
 * thread's read is parked on the server and its saved copy is still being
 * read, so the thread shows nothing, when the drain sends the queued note and
 * the server confirms it as `server-1`. `showSaved` lets the saved thread
 * show; `land` answers the read with the rows the server held when it was
 * sent, or with `rows`. With `queueRowStays`, the delete of the sent note's
 * queue row fails, so the thread then shows the note still queued. With
 * `twoReads`, the refresh of a signed-in start is parked beside the read
 * `read` names, and `land` answers both.
 */
async function confirmedWhileUnshown({
  read,
  queueRowStays = false,
  twoReads = false,
}: {
  read?: { keepOlder?: boolean };
  queueRowStays?: boolean;
  twoReads?: boolean;
} = {}) {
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
  const reading = [store.getState().fetchNotes(undefined, read)];
  if (twoReads) reading.push(store.getState().fetchNotes(undefined, { keepOlder: true }));
  await readsHeld(reading.length);
  const whenSent = [...server.rows];
  // Only that read is held: a read sent later is answered at once.
  server.hold = null;

  queueFault.removalFails = queueRowStays;
  await store.getState().drainQueuedNotes();
  // Confirmed: the server stored it and its queue row is gone (unless its
  // delete failed), and the thread never showed it.
  expect(server.rows.map((stored) => stored.id)).toEqual(['1', 'server-1']);
  expect((await listQueuedNotes(USER_A)).map((queued) => queued.id)).toEqual(
    queueRowStays ? ['temp-earlier'] : []
  );
  expect(stateIds(store)).toEqual([]);

  const showSaved = async () => {
    copyRead.resolve();
    await vi.waitFor(() =>
      expect(stateIds(store)).toEqual(queueRowStays ? ['1', 'temp-earlier'] : ['1'])
    );
  };
  const land = async (rows = whenSent) => {
    server.rows = rows;
    answer.resolve();
    await Promise.all(reading);
    expect(store.getState().notesIsLoading).toBe(false);
  };
  return { store, showSaved, land };
}

describe('notesSlice: a queued note confirmed before the thread shows it', () => {
  beforeEach(async () => {
    queueFault.removalFails = false;
    await resetCopyFixture();
  });

  it.each(READS)(
    'stays in the thread and the saved copy when %s is answered as the server stood before it',
    async (_name, options) => {
      const { store, showSaved, land } = await confirmedWhileUnshown({ read: options });
      await showSaved();

      await land();

      expect(stateIds(store)).toEqual(['1', 'server-1']);
      expect(store.getState().notes[1]).toMatchObject({ content: QUEUED, from_user_id: USER_A });
      expect(store.getState().notes[1].tempId).toBeUndefined();
      expect(savedIds()).toEqual(['1', 'server-1']);
    }
  );

  it.each([
    ['', null],
    // The note still sending carries the device's time, here hours behind the
    // time the server stored the queued note at.
    [", whatever the device's clock says", '2026-09-24T08:00:00.000Z'],
  ])('comes before a note still sending%s', async (_name, deviceTime) => {
    const { store, showSaved, land } = await confirmedWhileUnshown();
    await showSaved();
    if (deviceTime) vi.spyOn(Date, 'now').mockReturnValue(Date.parse(deviceTime));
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

  it.each(READS)(
    'stays in the thread and the saved copy when %s fails (DW-718)',
    async (_name, options) => {
      const { store, showSaved, land } = await confirmedWhileUnshown({ read: options });
      await showSaved();
      // The read is answered with a PostgREST error.
      server.readError = { message: 'JWT expired', code: 'PGRST301' };

      await land();

      expect(console.error).toHaveBeenCalledWith(
        '[NotesSlice] Error fetching notes:',
        server.readError
      );
      expect(stateIds(store)).toEqual(['1', 'server-1']);
      expect(store.getState().notes[1]).toMatchObject({ content: QUEUED, from_user_id: USER_A });
      expect(store.getState().notes[1].tempId).toBeUndefined();
      // A failed read raises no banner over notes on screen.
      expect(store.getState().notesError).toBeNull();
      expect(savedIds()).toEqual(['1', 'server-1']);
    }
  );

  it('takes its place by when the server stored it among notes the partner sent meanwhile', async () => {
    const { store, showSaved, land } = await confirmedWhileUnshown();
    await showSaved();
    // The server stored the queued note at 12:00:01. The partner wrote one
    // note half a second before that and one a second after; both arrive
    // while the read is out.
    const before = row('before', { created_at: '2026-09-24T12:00:00.500000+00:00' });
    const after = row('after', { created_at: '2026-09-24T12:00:02.000000+00:00' });
    store.getState().addNote(before as LoveNote);
    store.getState().addNote(after as LoveNote);
    expect(stateIds(store)).toEqual(['1', 'before', 'after']);

    await land();

    expect(stateIds(store)).toEqual(['1', 'before', 'server-1', 'after']);
    expect(savedIds()).toEqual(['1', 'before', 'server-1', 'after']);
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

  it('shows once when two reads were out and both are answered as the server stood before it', async () => {
    const { store, showSaved, land } = await confirmedWhileUnshown({ twoReads: true });
    await showSaved();

    await land();

    expect(stateIds(store)).toEqual(['1', 'server-1']);
    expect(savedIds()).toEqual(['1', 'server-1']);
  });

  it('shows once when its queue row could not be deleted and the thread shows it still queued', async () => {
    const { store, showSaved, land } = await confirmedWhileUnshown({ queueRowStays: true });
    expect(console.error).toHaveBeenCalledWith(
      '[NotesSlice] Failed to remove a sent note from the queue:',
      expect.objectContaining({ message: 'QUEUE-DELETE-FAILED' })
    );
    // The saved thread shows, and with it the note still in the queue.
    await showSaved();

    await land();

    expect(stateIds(store)).toEqual(['1', 'temp-earlier']);
    expect(store.getState().notes.filter((note) => note.content === QUEUED)).toHaveLength(1);
    expect(savedIds()).toEqual(['1']);
  });

  it('stays out when a read sent after it was confirmed is answered without it', async () => {
    const { store, showSaved, land } = await confirmedWhileUnshown();
    await showSaved();
    // A read sent after the confirmation is answered without the note:
    // removed on this account's other device. Its answer has had its say.
    server.rows = [row('1')];
    await store.getState().fetchNotes();
    expect(server.heldReads).toBe(1);
    expect(stateIds(store)).toEqual(['1']);

    await land();

    expect(stateIds(store)).toEqual(['1']);
    expect(savedIds()).toEqual(['1']);
  });

  it('adds nothing for a note a read brought to the thread before its confirmation arrived and a later answer dropped', async () => {
    server.rows = [row('1')];
    const store = createTestStore();
    await store.getState().fetchNotes();
    const answer = deferred();
    server.hold = answer.promise;
    const reading = store.getState().fetchNotes();
    await readsHeld(1);
    server.hold = null;
    const reply = deferred();
    server.insertHold = reply.promise;
    await store.getState().sendNote('sent meanwhile');
    // The server has stored the note; its reply is held.
    await vi.waitFor(() => expect(server.seq).toBe(1));
    // A read sent after the insert lands first: the thread shows the stored
    // row before the confirmation arrives.
    await store.getState().fetchNotes();
    expect(stateIds(store)).toEqual(['1', 'server-1']);
    expect(store.getState().notes[1].tempId).toBeUndefined();
    reply.resolve();
    await store.getState().drainQueuedNotes();
    expect(await listQueuedNotes(USER_A)).toEqual([]);
    // A later read is answered without it: removed on this account's other device.
    server.rows = [row('1')];
    await store.getState().fetchNotes();
    expect(stateIds(store)).toEqual(['1']);

    answer.resolve();
    await reading;

    expect(store.getState().notesIsLoading).toBe(false);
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
