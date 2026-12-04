/**
 * notesSlice — a thread read whose answer the server wrote before a note
 * existed (DW-662)
 *
 * `fetchNotes` redraws the thread from the server's page. A note that reaches
 * the thread while that read is out (a send confirmed, the partner's
 * broadcast) is not in an answer written before it existed, and has no
 * `tempId` to keep it as a note still sending: it stays in the thread and the
 * saved copy when the answer lands. A note that reached the thread before the
 * read was sent and that the answer lacks still goes.
 *
 * The fake server computes a held read's answer when the hold is released, so
 * each test puts back the rows as they stood when the read was sent before it
 * releases the hold: the answer the server wrote then.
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

vi.mock('../../../src/services/loveNoteImageService', () => ({
  uploadCompressedBlob: vi.fn(async () => ({
    storagePath: `${USER_A}/uploaded.jpg`,
    compressedSize: 3,
  })),
  deleteLoveNoteImage: vi.fn(async () => undefined),
}));

vi.mock('../../../src/services/imageCompressionService', () => ({
  imageCompressionService: {
    validateImageFile: vi.fn(() => ({ valid: true })),
    compressImage: vi.fn(async (file: Blob) => ({
      blob: file,
      originalSize: 3,
      compressedSize: 3,
    })),
  },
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

/**
 * A thread showing `shown`, with a second read parked on the server. `land`
 * answers it with the rows the server held when it was sent, or with `rows`.
 */
async function readInFlight(shown: string[], options?: { keepOlder?: boolean }) {
  server.rows = shown.map((id) => row(id));
  const store = createTestStore();
  await store.getState().fetchNotes();
  expect(stateIds(store)).toEqual(shown);

  const answer = deferred();
  server.hold = answer.promise;
  const reading = store.getState().fetchNotes(undefined, options);
  await readsHeld(1);
  const whenSent = [...server.rows];
  const land = async (rows = whenSent) => {
    server.rows = rows;
    answer.resolve();
    await reading;
    expect(store.getState().notesIsLoading).toBe(false);
  };
  return { store, land };
}

describe('notesSlice: a thread read answered before a note existed', () => {
  beforeEach(async () => {
    const db = await openMyLoveDB();
    await db.clear('note-queue');
    db.close();
    vi.resetAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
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

  describe.each(READS)('%s', (_name, options) => {
    it('keeps a text note sent and confirmed while the read was out', async () => {
      const { store, land } = await readInFlight(['1'], options);

      await store.getState().sendNote('sent meanwhile');
      await store.getState().drainQueuedNotes();
      // Confirmed: the server's row has replaced the note that was sending.
      expect(stateIds(store)).toEqual(['1', 'server-1']);
      expect(store.getState().notes[1].tempId).toBeUndefined();

      await land();

      expect(stateIds(store)).toEqual(['1', 'server-1']);
      expect(savedIds()).toEqual(['1', 'server-1']);
    });

    it('keeps a picture note sent and confirmed while the read was out', async () => {
      const { store, land } = await readInFlight(['1'], options);

      await store.getState().sendNote('look', new File(['abc'], 'p.jpg', { type: 'image/jpeg' }));
      expect(stateIds(store)).toEqual(['1', 'server-1']);
      expect(store.getState().notes[1].tempId).toBeUndefined();

      await land();

      expect(stateIds(store)).toEqual(['1', 'server-1']);
      expect(savedIds()).toEqual(['1', 'server-1']);
    });

    it('keeps a note the partner sent while the read was out', async () => {
      const { store, land } = await readInFlight(['1'], options);

      store.getState().addNote(row('2') as LoveNote);
      expect(stateIds(store)).toEqual(['1', '2']);

      await land();

      expect(stateIds(store)).toEqual(['1', '2']);
      expect(savedIds()).toEqual(['1', '2']);
    });
  });

  it('keeps only what the answer could not hold: a note it holds shows once, and a note that arrived before the read was sent and that it lacks goes', async () => {
    server.rows = [row('1')];
    const store = createTestStore();
    await store.getState().fetchNotes();
    // Note 2 arrives before the read below is sent. The answer does not hold
    // it (removed on this account's other device), so nothing keeps it.
    store.getState().addNote(row('2') as LoveNote);
    const answer = deferred();
    server.hold = answer.promise;
    const reading = store.getState().fetchNotes();
    await readsHeld(1);

    // Note 3 arrives and the server wrote its answer after it; note 4 arrives
    // after the answer was written.
    store.getState().addNote(row('3') as LoveNote);
    store.getState().addNote(row('4') as LoveNote);
    expect(stateIds(store)).toEqual(['1', '2', '3', '4']);

    server.rows = [row('1'), row('3')];
    answer.resolve();
    await reading;

    expect(stateIds(store)).toEqual(['1', '3', '4']);
    expect(savedIds()).toEqual(['1', '3', '4']);
  });

  it('a note still sending keeps its place before a note that arrived after it', async () => {
    const { store, land } = await readInFlight(['1']);
    const reply = deferred();
    server.insertHold = reply.promise;

    // The insert's reply is held, so the note is still sending when the
    // partner's note arrives and when the answer lands.
    await store.getState().sendNote('still sending');
    const sendingId = store.getState().notes[1].id;
    expect(store.getState().notes[1].tempId).toBe(sendingId);
    store.getState().addNote(row('2') as LoveNote);

    await land();

    expect(stateIds(store)).toEqual(['1', sendingId, '2']);
    expect(savedIds()).toEqual(['1', '2']);

    reply.resolve();
    await store.getState().drainQueuedNotes();
    expect(stateIds(store)).toEqual(['1', 'server-1', '2']);
    expect(savedIds()).toEqual(['1', 'server-1', '2']);
  });
});
