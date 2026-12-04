/**
 * notesSlice — a retried send must not post the note twice
 *
 * Vector: the INSERT commits in Postgres but the response never reaches the
 * browser (dropped connection, backgrounded tab, timeout). The client marks the
 * note failed and offers Retry; the retry used to insert a second identical row,
 * and the partner's chat showed the note twice forever.
 *
 * No test file imported notesSlice before this one — sendNote and
 * retryFailedMessage were only ever reached through MessageInput tests that
 * mock the store wholesale, so the real insert never executed.
 *
 * The fake models the `(from_user_id, idempotency_key)` unique constraint and
 * ON CONFLICT DO NOTHING, so "how many rows exist afterwards" is an observable
 * outcome rather than an assertion about call shapes.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { create, type StateCreator } from 'zustand';
import { CHECK_VIOLATION_CODE, NOT_NULL_VIOLATION } from '../../support/sqlstate';

interface FakeRow {
  id: string;
  from_user_id: string;
  to_user_id: string;
  content: string;
  image_url: string | null;
  idempotency_key: string;
  created_at: string;
}

const PARTNER_ID = '00000000-0000-4000-8000-0000000000b0';
const USER_ID = '00000000-0000-4000-8000-0000000000a0';

/** Rows the "server" holds, plus a switch to drop the next response */
const backend = {
  writeError: null as { code: string; message: string; details: string; hint: string } | null,
  waitForWrite: null as Promise<void> | null,
  rows: [] as FakeRow[],
  seq: 0,
  /** Commit the next write, then fail the client's response path */
  loseNextResponse: false,
  /** Reject the next write outright — nothing is committed */
  failNextWrite: false,
  /** Fail the next plain read, as a dead network would */
  failNextLookup: false,
  reset() {
    this.writeError = null;
    this.waitForWrite = null;
    this.rows = [];
    this.seq = 0;
    this.loseNextResponse = false;
    this.failNextWrite = false;
    this.failNextLookup = false;
  },
};

/** upsert(...).select().maybeSingle() and select().eq().eq().single() */
function fakeFrom(table: string) {
  if (table !== 'love_notes') throw new Error(`unmodelled table ${table}`);

  const filters: Array<{ column: string; value: unknown }> = [];
  let pending: FakeRow | null = null;
  let isInsert = false;
  let writeRejected = false;

  const api = {
    upsert(
      values: Omit<FakeRow, 'id' | 'created_at'>,
      options?: { ignoreDuplicates?: boolean; onConflict?: string }
    ) {
      isInsert = true;
      if (backend.failNextWrite) {
        backend.failNextWrite = false;
        writeRejected = true;
        return api;
      }
      // Dedup on the columns the CALLER asked for, not on a hardcoded key.
      // Postgres uses `on_conflict` verbatim, so a fake that ignores it passes
      // no matter which column the source names — and the conflict target is
      // the entire mechanism these tests exist to protect.
      if (!options?.onConflict) throw new Error('upsert without onConflict');
      const conflictColumns = options.onConflict.split(',').map((c) => c.trim());
      const clash = backend.rows.find((r) =>
        conflictColumns.every(
          (col) =>
            (r as unknown as Record<string, unknown>)[col] ===
            (values as unknown as Record<string, unknown>)[col]
        )
      );

      if (clash) {
        // ON CONFLICT DO NOTHING: no row written, no row returned.
        if (!options?.ignoreDuplicates) throw new Error('expected ignoreDuplicates');
        pending = null;
      } else {
        const row: FakeRow = {
          ...values,
          id: `row-${++backend.seq}`,
          created_at: new Date('2026-07-27T00:00:00.000Z').toISOString(),
        };
        backend.rows.push(row);
        pending = row;
      }
      return api;
    },
    select() {
      return api;
    },
    eq(column: string, value: unknown) {
      filters.push({ column, value });
      return api;
    },
    abortSignal() {
      return api;
    },
    async maybeSingle() {
      if (writeRejected) {
        await backend.waitForWrite;
        if (backend.writeError) return { data: null, error: backend.writeError };
        return { data: null, error: { message: 'insert rejected' } };
      }
      if (isInsert && backend.loseNextResponse) {
        backend.loseNextResponse = false;
        // Row is committed; only the response is lost.
        return { data: null, error: { message: 'network error' } };
      }
      if (isInsert) {
        await backend.waitForWrite;
        return { data: pending, error: null };
      }

      if (backend.failNextLookup) {
        backend.failNextLookup = false;
        return { data: null, error: { message: 'network error' } };
      }

      // A plain read: apply the filters, and report "no such row" as an absence
      // rather than an error — that is what maybeSingle is for.
      const match = backend.rows.find((r) =>
        filters.every((f) => (r as unknown as Record<string, unknown>)[f.column] === f.value)
      );
      return { data: match ?? null, error: null };
    },
    async single() {
      const match = backend.rows.find((r) =>
        filters.every((f) => (r as unknown as Record<string, unknown>)[f.column] === f.value)
      );
      if (!match) return { data: null, error: { code: 'PGRST116', message: 'No rows found' } };
      return { data: match, error: null };
    },
  };

  return api;
}

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: { from: (table: string) => fakeFrom(table) },
  getPartnerId: vi.fn(async () => PARTNER_ID),
  lookupPartnerId: vi.fn(async () => ({ status: 'linked', partnerId: PARTNER_ID })),
}));

vi.mock('../../../src/services/loveNoteImageService', () => ({
  uploadCompressedBlob: vi.fn(),
  deleteLoveNoteImage: vi.fn(async () => undefined),
}));

vi.mock('../../../src/services/imageCompressionService', () => ({
  imageCompressionService: {
    validateImageFile: vi.fn(() => ({ valid: true })),
    compressImage: vi.fn(async (file: Blob) => ({ blob: file, originalSize: 3, compressedSize: 3 })),
  },
}));

import 'fake-indexeddb/auto';
import { openMyLoveDB } from '../../../src/services/dbSchema';
import { deleteLoveNoteImage, uploadCompressedBlob } from '../../../src/services/loveNoteImageService';
import { lookupPartnerId, type PartnerLookup } from '../../../src/api/supabaseClient';
import {
  createNotesSlice,
  NOTE_REFUSED_MESSAGE,
  NoteRefusedError,
  type NotesSlice,
} from '../../../src/stores/slices/notesSlice';
import { copyWritesEnded } from './notesSliceQueueFixture';

const mockedLookupPartnerId = vi.mocked(lookupPartnerId);
const mockedUploadCompressedBlob = vi.mocked(uploadCompressedBlob);
const mockedDeleteLoveNoteImage = vi.mocked(deleteLoveNoteImage);

type TestStore = NotesSlice & { userId: string | null };

function createTestStore() {
  const store = create<TestStore>()(createNotesSlice as unknown as StateCreator<TestStore>);
  store.setState({ userId: USER_ID });
  return store;
}

/**
 * Text notes go through the send queue: sendNote enqueues and starts a drain
 * without awaiting it. This sends and waits for that drain to settle.
 */
async function sendText(store: ReturnType<typeof createTestStore>, content: string) {
  await store.getState().sendNote(content);
  await store.getState().drainQueuedNotes();
}

/**
 * The key a retry needs: the tempId of the note composed as `content`, read
 * once `sendText` has waited for the drain. Found by content rather than by
 * position, and checked still queued and not sending, so a row the drain had
 * confirmed (which drops its tempId) or was still sending fails here.
 */
function queuedKey(store: ReturnType<typeof createTestStore>, content: string): string {
  const note = store.getState().notes.find((n) => n.content === content);
  expect(note).toMatchObject({ queued: true, sending: false, tempId: expect.any(String) });
  return note!.tempId!;
}

async function clearNoteQueue(): Promise<void> {
  const db = await openMyLoveDB();
  try {
    await db.clear('note-queue');
  } finally {
    db.close();
  }
}

describe('notesSlice send idempotency', () => {
  beforeEach(async () => {
    backend.reset();
    vi.clearAllMocks();
    await clearNoteQueue();
  });

  afterEach(async () => {
    // A send or a drain may have left the thread's copy save running.
    await copyWritesEnded();
  });

  const friendly = NOTE_REFUSED_MESSAGE;
  const checkError = { code: CHECK_VIOLATION_CODE, message: 'new row violates love_notes constraint', details: 'raw table', hint: '' };

  /** Sends a note with `image` whose row the server refuses with CHECK; resolves to the rejection. */
  async function checkRefusedSend(
    store: ReturnType<typeof createTestStore>,
    image = new File(['abc'], 'image.jpg', { type: 'image/jpeg' })
  ) {
    mockedUploadCompressedBlob.mockResolvedValue({ storagePath: `${USER_ID}/image.jpg`, compressedSize: 3 });
    backend.failNextWrite = true;
    backend.writeError = checkError;
    return store.getState().sendNote('hello', image).then(
      () => null,
      (error: unknown) => error
    );
  }

  /**
   * Sends a note with `image` whose insert fails with no SQLSTATE, as a dropped
   * connection does; returns the failed note, which keeps Retry.
   */
  async function failTransientSend(
    store: ReturnType<typeof createTestStore>,
    image = new File(['abc'], 'image.jpg', { type: 'image/jpeg' })
  ) {
    mockedUploadCompressedBlob.mockResolvedValue({ storagePath: `${USER_ID}/image.jpg`, compressedSize: 3 });
    backend.failNextWrite = true;
    backend.writeError = null;
    await expect(store.getState().sendNote('hello', image)).resolves.toBeUndefined();
    return store.getState().notes[0];
  }

  /** Clears the banner, then retries the failed note into a CHECK refusal. */
  async function failCheckRetry(store: ReturnType<typeof createTestStore>, failed: TestStore['notes'][number]) {
    store.setState({ notesError: null });
    backend.failNextWrite = true;
    backend.writeError = checkError;
    await expect(store.getState().retryFailedMessage(failed.tempId!)).resolves.toBeUndefined();
  }

  it('a CHECK failure on send takes the note out of the thread, shows the friendly banner and rejects', async () => {
    const store = createTestStore();
    const refusal = await checkRefusedSend(store);
    // The composer keeps the text and picture; nothing is left to Retry.
    expect(refusal).toBeInstanceOf(NoteRefusedError);
    expect(store.getState().notes).toEqual([]);
    expect(store.getState().notesError).toBe(friendly);
  });

  it('a CHECK failure on send deletes the uploaded image', async () => {
    const store = createTestStore();
    await checkRefusedSend(store);
    expect(mockedDeleteLoveNoteImage).toHaveBeenCalledWith(`${USER_ID}/image.jpg`);
  });

  it('a send that fails on the way keeps a failed note with its image and no banner', async () => {
    const store = createTestStore();
    const file = new File(['abc'], 'image.jpg', { type: 'image/jpeg' });
    const failed = await failTransientSend(store, file);
    expect(failed.error).toBe(true);
    // The compressImage mock hands back the File it was given.
    expect(failed.imageBlob).toBe(file);
    expect(store.getState().notesError).toBeNull();
  });

  it('a CHECK failure on retry shows the banner and keeps the same image blob', async () => {
    const store = createTestStore();
    const failed = await failTransientSend(store);
    await failCheckRetry(store, failed);
    expect(store.getState().notesError).toBe(friendly);
    expect(store.getState().notes[0].error).toBe(true);
    expect(store.getState().notes[0].imageBlob).toBe(failed.imageBlob);
  });

  it("a retry that lands clears the banner and stores one row under the note's tempId", async () => {
    const store = createTestStore();
    const failed = await failTransientSend(store);
    await failCheckRetry(store, failed);
    backend.writeError = null;
    await store.getState().retryFailedMessage(failed.tempId!);
    expect(store.getState().notesError).toBeNull();
    expect(backend.rows).toHaveLength(1);
    expect(backend.rows[0].idempotency_key).toBe(failed.tempId);
    expect(store.getState().notes[0].error).toBe(false);
  });

  it.each(['send', 'retry'] as const)('ignores a delayed old-account CHECK response during %s', async (action) => {
    const store = createTestStore();
    if (action === 'retry') {
      // A rejected note: failed, and offered for Retry.
      backend.failNextWrite = true;
      backend.writeError = checkError;
      await sendText(store, 'first');
      store.setState({ notesError: null });
    }
    backend.failNextWrite = true;
    backend.writeError = checkError;
    let resolve!: () => void;
    backend.waitForWrite = new Promise<void>((done) => { resolve = done; });
    const pending = action === 'send' ? sendText(store, 'hello') : store.getState().retryFailedMessage(queuedKey(store, 'first'));
    await vi.waitFor(() => expect(backend.failNextWrite).toBe(false));
    store.setState({ userId: PARTNER_ID, notes: [], notesError: 'new account error' });
    resolve();
    await pending;
    expect(store.getState().notesError).toBe('new account error');
    expect(store.getState().notes).toEqual([]);
  });

  it.each(['send', 'retry'] as const)('ignores a delayed old-account successful response during %s', async (action) => {
    const store = createTestStore();
    if (action === 'retry') {
      backend.failNextWrite = true;
      backend.writeError = checkError;
      await sendText(store, 'first');
      backend.writeError = null;
    }
    let resolve!: () => void;
    backend.waitForWrite = new Promise<void>((done) => { resolve = done; });
    const pending = action === 'send'
      ? sendText(store, 'hello')
      : store.getState().retryFailedMessage(queuedKey(store, 'first'));
    await vi.waitFor(() => expect(backend.rows).toHaveLength(1));

    const newAccountNotes = [{
      id: 'new-account-note',
      from_user_id: PARTNER_ID,
      to_user_id: USER_ID,
      content: 'new account message',
      created_at: new Date().toISOString(),
    }];
    const newAccountTimestamps = [Date.now() - 100];
    store.setState({
      userId: PARTNER_ID,
      notes: newAccountNotes,
      notesError: friendly,
      sentMessageTimestamps: newAccountTimestamps,
    });
    resolve();
    await pending;

    expect(store.getState().notesError).toBe(friendly);
    expect(store.getState().notes).toBe(newAccountNotes);
    expect(store.getState().sentMessageTimestamps).toBe(newAccountTimestamps);
  });

  it.each(['send', 'retry'] as const)('preserves unrelated errors on %s recovery', async (action) => {
    const store = createTestStore();
    // Refused, not transient: a transient failure is sent again by the drain
    // pass sendText joins, so 'first' would be confirmed before any retry.
    backend.writeError = { ...checkError, code: NOT_NULL_VIOLATION };
    backend.failNextWrite = true;
    await sendText(store, 'first');
    store.setState({ notesError: 'unrelated error' });
    if (action === 'send') await sendText(store, 'second');
    else await store.getState().retryFailedMessage(queuedKey(store, 'first'));
    // The recovery happened: the note sent second, or the retried one, landed.
    expect(backend.rows.map((row) => row.content)).toEqual([action === 'send' ? 'second' : 'first']);
    expect(store.getState().notesError).toBe('unrelated error');
  });

  it('clears the CHECK banner on a successful new send', async () => {
    const store = createTestStore();
    backend.failNextWrite = true;
    backend.writeError = checkError;
    await sendText(store, 'first');
    expect(store.getState().notesError).toBe(friendly);
    await sendText(store, 'second');
    expect(store.getState().notesError).toBeNull();
  });

  it('retains non-CHECK failure presentation on send and retry', async () => {
    const store = createTestStore();
    store.setState({ notesError: 'existing error' });
    backend.writeError = { ...checkError, code: NOT_NULL_VIOLATION };
    backend.failNextWrite = true;
    await sendText(store, 'first');
    backend.failNextWrite = true;
    await store.getState().retryFailedMessage(queuedKey(store, 'first'));
    expect(store.getState().notesError).toBe('existing error');
    expect(store.getState().notes[0].error).toBe(true);
  });

  it('sends a note with the composed message tempId as its idempotency key', async () => {
    const store = createTestStore();
    await store.getState().sendNote('i love you');
    // Read before the drain settles: confirming the note drops its tempId.
    const tempId = store.getState().notes[0].tempId;
    await store.getState().drainQueuedNotes();

    expect(backend.rows).toHaveLength(1);
    // The key has to be the tempId, because that is the value the retry path
    // still has in hand after a failure.
    expect(backend.rows[0].idempotency_key).toBe(tempId);
  });

  it('a resend after a lost response resolves to the committed row', async () => {
    const store = createTestStore();

    // The row commits; the client sees a network failure, so the note stays
    // queued (pending, not failed) and the next drain pass sends it again
    // under the same key. sendText's own drain call is that next pass.
    backend.loseNextResponse = true;
    await sendText(store, 'i love you');

    // The whole point: still one row, and the queued note is now resolved
    // against the row that was already there.
    expect(backend.rows).toHaveLength(1);
    const settled = store.getState().notes.find((n) => n.id === backend.rows[0].id);
    expect(settled).toBeDefined();
    expect(settled!.error).toBe(false);
    expect(settled!.sending).toBe(false);
    expect(settled!.queued).toBeUndefined();
  });

  it('two genuinely different sends both land', async () => {
    const store = createTestStore();
    await sendText(store, 'first');
    await sendText(store, 'second');

    expect(backend.rows).toHaveLength(2);
    expect(backend.rows[0].idempotency_key).not.toBe(backend.rows[1].idempotency_key);
  });

  it('the same text sent twice is two notes, not a suppressed duplicate', async () => {
    // Uniqueness is on the client key, never on content — saying "i love you"
    // twice must produce two notes.
    const store = createTestStore();
    await sendText(store, 'i love you');
    await sendText(store, 'i love you');

    expect(backend.rows).toHaveLength(2);
  });

  describe('image attached to a retried note', () => {
    // The upload Edge Function names the object server-side and takes no
    // idempotency key, so every retry produces a NEW storage path while the
    // note itself deduplicates on tempId. Whichever object the resolved row
    // does not point at is referenced by nothing.

    function imageFile(): File {
      return new File([new Uint8Array([1, 2, 3])], 'photo.jpg', { type: 'image/jpeg' });
    }

    /** Hand out a distinct storage path per upload, like the Edge Function */
    function uploadsDistinctPaths(): void {
      let n = 0;
      mockedUploadCompressedBlob.mockImplementation(async () => ({
        storagePath: `${USER_ID}/upload-${++n}.jpg`,
        compressedSize: 3,
      }));
    }

    it('deletes the object the resolved row does not reference', async () => {
      uploadsDistinctPaths();
      const store = createTestStore();

      backend.loseNextResponse = true;
      await store.getState().sendNote('look at this', imageFile());

      const failed = store.getState().notes.find((n) => n.error);
      expect(failed).toBeDefined();
      // The committed row points at the first upload.
      expect(backend.rows).toHaveLength(1);
      expect(backend.rows[0].image_url).toBe(`${USER_ID}/upload-1.jpg`);

      await store.getState().retryFailedMessage(failed!.tempId as string);

      // Still one note, and the second object — which nothing references — was
      // cleaned up rather than left to sit against the user's quota.
      expect(backend.rows).toHaveLength(1);
      expect(backend.rows[0].image_url).toBe(`${USER_ID}/upload-1.jpg`);
      expect(mockedDeleteLoveNoteImage).toHaveBeenCalledWith(`${USER_ID}/upload-2.jpg`);
      expect(mockedDeleteLoveNoteImage).toHaveBeenCalledTimes(1);
    });

    it('keeps the object when the retry is the attempt that lands', async () => {
      uploadsDistinctPaths();
      const store = createTestStore();

      // Nothing committed the first time, so the retry writes the row and its
      // own upload is the one the row points at.
      backend.failNextWrite = true;
      await store.getState().sendNote('look at this', imageFile());

      const failed = store.getState().notes.find((n) => n.error);
      expect(failed).toBeDefined();
      expect(backend.rows).toHaveLength(0);
      // The first attempt's own object was discarded on its failure path.
      expect(mockedDeleteLoveNoteImage).toHaveBeenCalledWith(`${USER_ID}/upload-1.jpg`);
      mockedDeleteLoveNoteImage.mockClear();

      await store.getState().retryFailedMessage(failed!.tempId as string);

      expect(backend.rows).toHaveLength(1);
      expect(backend.rows[0].image_url).toBe(`${USER_ID}/upload-2.jpg`);
      // Deleting this one would break the note that just landed.
      expect(mockedDeleteLoveNoteImage).not.toHaveBeenCalled();
    });

    it('keeps the image when the first attempt committed but its response was lost', async () => {
      uploadsDistinctPaths();
      const store = createTestStore();

      backend.loseNextResponse = true;
      await store.getState().sendNote('look at this', imageFile());

      // A failed insert is not proof that nothing was written. Here the row did
      // land and points at this object, so the failure path must leave it
      // alone -- deleting it leaves a delivered note with no picture.
      expect(backend.rows).toHaveLength(1);
      expect(backend.rows[0].image_url).toBe(`${USER_ID}/upload-1.jpg`);
      expect(mockedDeleteLoveNoteImage).not.toHaveBeenCalled();
    });

    it('deletes the image when the insert genuinely wrote nothing', async () => {
      uploadsDistinctPaths();
      const store = createTestStore();

      backend.failNextWrite = true;
      await store.getState().sendNote('look at this', imageFile());

      // Nothing references it, so it must not sit against the user's quota.
      expect(backend.rows).toHaveLength(0);
      expect(mockedDeleteLoveNoteImage).toHaveBeenCalledWith(`${USER_ID}/upload-1.jpg`);
    });

    it('keeps the image when the reference check itself fails', async () => {
      // The insert most likely failed because the network did, which is exactly
      // when the lookup fails too. An orphaned object costs quota; a wrong
      // delete costs the picture, so an unreadable answer must mean "keep".
      // The photoService twin has covered this since it was written; this fake
      // could not previously produce a failing read at all.
      uploadsDistinctPaths();
      const store = createTestStore();

      backend.failNextWrite = true;
      backend.failNextLookup = true;
      await store.getState().sendNote('look at this', imageFile());

      expect(backend.rows).toHaveLength(0);
      expect(mockedDeleteLoveNoteImage).not.toHaveBeenCalled();
    });

    it('retry in flight, then delete: the delete is refused and the resend lands', async () => {
      uploadsDistinctPaths();
      const store = createTestStore();

      backend.failNextWrite = true;
      await store.getState().sendNote('look at this', imageFile());
      const failed = store.getState().notes.find((n) => n.error);
      expect(failed).toBeDefined();
      const tempId = failed!.tempId as string;

      // Hold the partner lookup: until it answers, the retry has not touched
      // the note, which still reads as failed and not sending.
      let answerLookup: (lookup: PartnerLookup) => void = () => {};
      mockedLookupPartnerId.mockImplementationOnce(
        () => new Promise<PartnerLookup>((resolve) => {
          answerLookup = resolve;
        })
      );
      const lookupsBefore = mockedLookupPartnerId.mock.calls.length;
      const retry = store.getState().retryFailedMessage(tempId);
      // The retry is parked on that held lookup.
      await vi.waitFor(() =>
        expect(mockedLookupPartnerId).toHaveBeenCalledTimes(lookupsBefore + 1)
      );
      expect(store.getState().notes.find((n) => n.tempId === tempId)).toMatchObject({
        error: true,
        sending: false,
      });

      // The user confirms Delete now. Dropping the note here would let the
      // resend below store a note this device had just deleted.
      expect(() => store.getState().removeFailedMessage(tempId)).toThrow(
        'That message is sending again'
      );
      expect(store.getState().notes.some((n) => n.tempId === tempId)).toBe(true);

      answerLookup({ status: 'linked', partnerId: PARTNER_ID });
      await retry;

      expect(backend.rows).toHaveLength(1);
      expect(store.getState().notes).toHaveLength(1);
      expect(store.getState().notes[0].error).toBe(false);
    });

    it('allows the delete again once a retry has failed', async () => {
      uploadsDistinctPaths();
      const store = createTestStore();

      backend.failNextWrite = true;
      await store.getState().sendNote('look at this', imageFile());
      const tempId = store.getState().notes[0].tempId as string;

      backend.failNextWrite = true;
      await store.getState().retryFailedMessage(tempId);
      expect(store.getState().notes[0].error).toBe(true);

      store.getState().removeFailedMessage(tempId);
      expect(store.getState().notes).toEqual([]);
    });

    it('refuses to delete a note that is not failed', async () => {
      const store = createTestStore();
      store.setState({
        notes: [
          {
            id: 'temp-9-sending',
            tempId: 'temp-9-sending',
            from_user_id: USER_ID,
            to_user_id: PARTNER_ID,
            content: 'on its way',
            created_at: '2026-07-27T00:00:00.000Z',
            sending: true,
            error: false,
          },
        ],
      });

      expect(() => store.getState().removeFailedMessage('temp-9-sending')).toThrow(
        'That message is sending again'
      );
      expect(() => store.getState().removeFailedMessage('temp-gone')).toThrow(
        'That message is no longer loaded'
      );
      expect(store.getState().notes).toHaveLength(1);
    });

    it('deletes nothing when the resent note had no image', async () => {
      const store = createTestStore();

      backend.loseNextResponse = true;
      await sendText(store, 'no picture');

      await store.getState().drainQueuedNotes();

      expect(backend.rows).toHaveLength(1);
      expect(mockedDeleteLoveNoteImage).not.toHaveBeenCalled();
    });
  });
});
