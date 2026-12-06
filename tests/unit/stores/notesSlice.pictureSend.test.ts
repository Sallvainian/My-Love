/**
 * notesSlice — a picture note is marked as uploading while it uploads, and a
 * Retry sends the shrunk picture kept on the note (trace NOTES-12, NOTES-13).
 * A picture the shrink left over the size the upload function stores (a failed
 * shrink answers the chosen file) is refused before any upload, with the
 * reason in the banner and no note left in the thread to retry (DW-692).
 * A save, or the requests around it, that gets no answer is abandoned when its
 * time limit runs out, so the send settles and the note is left failed with
 * Retry (DW-606). The delete of an uploaded picture nothing points at has the
 * same limit, through the real service (DW-709).
 *
 * Every other store test file's shrink mock hands back the file it was given,
 * so none can tell the picture kept on the note from the one the person chose.
 * Here the mock answers a blob of its own, `shrunk`, and the tests follow that
 * blob by identity. Runs through the real slice on fake-indexeddb; Supabase,
 * the upload and the broadcast are the fakes of `notesSliceQueueFixture.ts`.
 */
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { REQUEST_TIMEOUT_MS } from '../../../src/services/accountDataError';
import { imageCompressionService } from '../../../src/services/imageCompressionService';
import { writeLocalCopy } from '../../../src/services/localCopy';
import { deleteLoveNoteImage } from '../../../src/services/loveNoteImageService';
import { LOVE_NOTES_COPY_KIND, NoteRefusedError } from '../../../src/stores/slices/notesSlice';
import type { NoteReplyDraft } from '../../../src/types/models';
import {
  A,
  clearStores,
  copyIds,
  copyWritesEnded,
  createTestStore,
  deferred,
  fakeFrom,
  NOTE_IMAGE_MAX_BYTES,
  SAVED_COPY_ROW,
  sendEphemeralBroadcast,
  server,
  setOnline,
  signOutLiveStores,
  stubOnline,
  uploadCompressedBlob,
} from './notesSliceQueueFixture';
import { PICTURE_TOO_LARGE } from '../../support/love-note-sentences';

/** Storage's `remove()`, which the real `deleteLoveNoteImage` calls. */
const storageRemove = vi.fn();

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: {
    from: (table: string) => fakeFrom(table),
    storage: { from: () => ({ remove: (paths: string[]) => storageRemove(paths) }) },
  },
  lookupPartnerId: vi.fn(async () => server.lookup),
  // As the real one: a lookup that did not answer `linked` is no partner.
  getPartnerId: vi.fn(async () =>
    server.lookup.status === 'linked' ? server.lookup.partnerId : null
  ),
}));

vi.mock('../../../src/api/ephemeralBroadcast', () => ({
  sendEphemeralBroadcast: (topic: string, event: string, payload: unknown) =>
    sendEphemeralBroadcast(topic, event, payload),
}));

vi.mock('../../../src/services/loveNoteImageService', () => ({
  uploadCompressedBlob: (blob: Blob, userId: string) => uploadCompressedBlob(blob, userId),
  deleteLoveNoteImage: vi.fn(async () => undefined),
}));

vi.mock('../../../src/services/imageCompressionService', () => ({
  imageCompressionService: {
    validateImageFile: vi.fn(() => ({ valid: true })),
    compressImage: vi.fn(),
  },
}));

const FIRST_PATH = `${A}/first.jpg`;
const SECOND_PATH = `${A}/second.jpg`;

/** The picture the person chose. */
const picture = () => new File(['the chosen picture'], 'p.png', { type: 'image/png' });

describe('notesSlice: sending a picture note', () => {
  /** What the shrink answers: a blob that is not the chosen file. */
  let shrunk: Blob;

  beforeEach(async () => {
    await clearStores();
    server.reset();
    vi.clearAllMocks();
    setOnline(true);
    stubOnline();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    sendEphemeralBroadcast.mockResolvedValue(undefined);
    shrunk = new Blob(['shrunk'], { type: 'image/jpeg' });
    vi.mocked(imageCompressionService.compressImage).mockResolvedValue({
      blob: shrunk,
      width: 2048,
      height: 1365,
      originalSize: 18,
      compressedSize: 6,
    });
    // Each upload answers the next path, as the upload function mints one per call.
    uploadCompressedBlob
      .mockReset()
      .mockResolvedValueOnce({ storagePath: FIRST_PATH, compressedSize: 6 })
      .mockResolvedValueOnce({ storagePath: SECOND_PATH, compressedSize: 6 });
  });

  afterEach(() => {
    signOutLiveStores();
    vi.restoreAllMocks();
  });

  it('marks the note in the thread as uploading while the upload runs, and not once it is sent', async () => {
    const store = createTestStore();
    const hold = deferred();
    uploadCompressedBlob.mockReset().mockImplementation(async () => {
      await hold.promise;
      return { storagePath: FIRST_PATH, compressedSize: 6 };
    });

    const sending = store.getState().sendNote('look', picture());
    await vi.waitFor(() => expect(uploadCompressedBlob).toHaveBeenCalledTimes(1));

    expect(store.getState().notes).toHaveLength(1);
    expect(store.getState().notes[0]).toMatchObject({
      content: 'look',
      sending: true,
      imageUploading: true,
    });

    hold.resolve();
    await sending;

    expect(server.rows).toEqual([expect.objectContaining({ image_url: FIRST_PATH })]);
    expect(store.getState().notes).toEqual([
      expect.objectContaining({ id: 'server-1', sending: false, imageUploading: false }),
    ]);
    // The send saves the thread's copy without waiting for it: the test ends
    // only once that write has landed.
    await vi.waitFor(async () => expect(await copyIds()).toEqual(['server-1']));
  });

  it('the wait every test ends on lasts until the copy save a sent picture started has ended', async () => {
    const SAVE_FAILED = '[NotesSlice] Failed to save the love-notes copy:';
    // The save fails as an IndexedDB write does, in its own time after it was
    // asked for: the copy is added rather than put, and the row saved before
    // refuses a second one under its key.
    await writeLocalCopy(A, LOVE_NOTES_COPY_KIND, [SAVED_COPY_ROW]);
    const put = IDBObjectStore.prototype.put;
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
      this: IDBObjectStore,
      ...args: Parameters<IDBObjectStore['put']>
    ) {
      return this.name === 'local-copies' ? this.add(...args) : put.apply(this, args);
    });
    const store = createTestStore();

    await store.getState().sendNote('pic', picture());

    // The send is over and the note confirmed, and its save has not answered.
    expect(store.getState().notes).toEqual([
      expect.objectContaining({ id: 'server-1', sending: false }),
    ]);
    expect(console.error).not.toHaveBeenCalledWith(SAVE_FAILED, expect.anything());

    await copyWritesEnded();

    expect(console.error).toHaveBeenCalledWith(
      SAVE_FAILED,
      expect.objectContaining({ name: 'ConstraintError' })
    );
    expect(await copyIds()).toEqual([SAVED_COPY_ROW.id]);
  });

  it('a test whose body ends while a sent picture’s copy save is out ends only once the save has', async () => {
    // The copy's database is open, as it is once a thread has been saved.
    await writeLocalCopy(A, LOVE_NOTES_COPY_KIND, [SAVED_COPY_ROW]);
    // The writes to the saved copies from here on: asked for, and ended.
    const saves = { started: 0, ended: 0 };
    const put = IDBObjectStore.prototype.put;
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (
      this: IDBObjectStore,
      ...args: Parameters<IDBObjectStore['put']>
    ) {
      if (this.name === 'local-copies') {
        saves.started += 1;
        const ended = () => {
          saves.ended += 1;
        };
        this.transaction.addEventListener('complete', ended);
        this.transaction.addEventListener('abort', ended);
      }
      return put.apply(this, args);
    });
    const store = createTestStore();

    await store.getState().sendNote('pic', picture());

    // The send is over and the note confirmed, and its save has not answered.
    expect(store.getState().notes).toEqual([
      expect.objectContaining({ id: 'server-1', sending: false }),
    ]);
    expect(saves).toEqual({ started: 1, ended: 0 });
    // The body ends here with the save out, and nothing in this file waits for
    // it. This runs after every `afterEach`, the fixture's among them: by then
    // the save has ended.
    onTestFinished(() => {
      expect(saves).toEqual({ started: 1, ended: 1 });
    });
  });

  describe('Retry of a failed picture note', () => {
    /** How the first send fails, leaving the note in the thread with Retry. */
    const FAILURES = [
      [
        'insert never reached the server',
        () => {
          server.outcomes = ['network'];
        },
      ],
      [
        'upload failed',
        () => {
          uploadCompressedBlob
            .mockReset()
            .mockRejectedValueOnce(new Error('UPLOAD-DOWN'))
            .mockResolvedValueOnce({ storagePath: SECOND_PATH, compressedSize: 6 });
        },
      ],
    ] as const;

    it.each(FAILURES)(
      'uploads the shrunk picture kept on a note whose %s, and shrinks nothing again',
      async (_name, failFirstSend) => {
        const store = createTestStore();
        const chosen = picture();
        failFirstSend();

        await store.getState().sendNote('pic', chosen);

        // The note is in the thread, failed, holding the shrunk picture and not the file.
        const failed = store.getState().notes[0];
        expect(failed).toMatchObject({ error: true, sending: false });
        expect(failed.imageBlob).toBe(shrunk);
        expect(failed.imageBlob).not.toBe(chosen);
        expect(uploadCompressedBlob).toHaveBeenCalledTimes(1);
        expect(server.rows).toEqual([]);

        await store.getState().retryFailedMessage(failed.tempId!);

        // The retry landed: one row, under the note's own key, at the second upload's path.
        expect(server.rows).toEqual([
          expect.objectContaining({ idempotency_key: failed.tempId, image_url: SECOND_PATH }),
        ]);
        expect(store.getState().notes).toEqual([
          expect.objectContaining({ id: 'server-1', error: false, sending: false }),
        ]);
        expect(store.getState().notesError).toBeNull();
        // The second upload was given the very blob the note kept, and the
        // shrink ran once in all.
        expect(uploadCompressedBlob).toHaveBeenCalledTimes(2);
        expect(uploadCompressedBlob.mock.calls[1][0]).toBe(failed.imageBlob);
        expect(imageCompressionService.compressImage).toHaveBeenCalledTimes(1);
        expect(imageCompressionService.compressImage).toHaveBeenCalledWith(chosen);
      }
    );
  });

  describe('a picture the shrink left over the size the upload function stores', () => {
    /** A chosen picture of `size` zero bytes. */
    const chosenOf = (size: number) =>
      new File([new Uint8Array(size)], 'p.jpg', { type: 'image/jpeg' });

    /** What the real shrink answers when it fails: the chosen file, flagged. */
    function shrinkFailsFor(chosen: File) {
      vi.mocked(imageCompressionService.compressImage).mockResolvedValue({
        blob: chosen,
        width: 0,
        height: 0,
        originalSize: chosen.size,
        compressedSize: chosen.size,
        fallbackUsed: true,
      });
    }

    /** A reply bar showing when Send is tapped. */
    const DRAFT: NoteReplyDraft = {
      dayId: '00000000-0000-4000-8000-0000000000d1',
      day: '2026-11-05',
      question: { this: 'Beach day', that: 'Mountain day' },
      myChoice: 'this',
      partnerChoice: 'that',
    };

    it('refuses one byte over with the reason, uploads nothing and leaves no note to retry', async () => {
      const store = createTestStore();
      const chosen = chosenOf(NOTE_IMAGE_MAX_BYTES + 1);
      expect(chosen.size).toBe(5_242_881);
      shrinkFailsFor(chosen);
      store.getState().startNoteReply(DRAFT);

      // The rejection is the signal that the send settled.
      const refusal: unknown = await store
        .getState()
        .sendNote('big', chosen)
        .then(
          () => null,
          (error: unknown) => error
        );

      // Refused as a note the composer keeps, with the reason in the banner
      expect(refusal).toBeInstanceOf(NoteRefusedError);
      expect((refusal as Error).message).toBe(PICTURE_TOO_LARGE);
      expect(store.getState().notesError).toBe(PICTURE_TOO_LARGE);
      // The shrink ran on the chosen file, and its answer was not uploaded
      expect(imageCompressionService.compressImage).toHaveBeenCalledWith(chosen);
      expect(uploadCompressedBlob).not.toHaveBeenCalled();
      expect(server.upserts).toBe(0);
      expect(server.rows).toEqual([]);
      // No note stays in the thread with a Retry, its preview is released and
      // the reply bar is back with the note
      expect(store.getState().notes).toEqual([]);
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview');
      expect(store.getState().noteReplyDraft).toEqual(DRAFT);
    });

    it('sends one of exactly that size', async () => {
      const store = createTestStore();
      const chosen = chosenOf(NOTE_IMAGE_MAX_BYTES);
      expect(chosen.size).toBe(5_242_880);
      shrinkFailsFor(chosen);

      await store.getState().sendNote('at the limit', chosen);

      expect(uploadCompressedBlob).toHaveBeenCalledTimes(1);
      expect(uploadCompressedBlob.mock.calls[0][0]).toBe(chosen);
      expect(server.rows).toEqual([expect.objectContaining({ image_url: FIRST_PATH })]);
      expect(store.getState().notes).toEqual([
        expect.objectContaining({ id: 'server-1', error: false, sending: false }),
      ]);
      expect(store.getState().notesError).toBeNull();
      // The send saves the thread's copy without waiting for it: the test ends
      // only once that write has landed.
      await vi.waitFor(async () => expect(await copyIds()).toEqual(['server-1']));
    });
  });

  describe('a save that gets no answer (DW-606)', () => {
    /** One per time limit the send started (`AbortSignal.timeout`), in the order they started. */
    let limits: AbortController[];
    /** The time limit runs out, as `AbortSignal.timeout` ends a request. */
    const runOut = (limit: AbortController) =>
      limit.abort(new DOMException('signal timed out', 'TimeoutError'));
    /** What the stalled request answers once its limit has run out. */
    const TIMED_OUT = expect.objectContaining({ message: 'TimeoutError: signal timed out' });

    beforeEach(() => {
      limits = [];
      vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => {
        const limit = new AbortController();
        limits.push(limit);
        return limit.signal;
      });
    });

    it('settles when the save runs out of time, leaving the note failed with its picture, and Retry sends it', async () => {
      const store = createTestStore();
      server.outcomes = ['stall'];

      const sending = store.getState().sendNote('pic', picture());
      await vi.waitFor(() => expect(server.upserts).toBe(1));

      // The save is pending under the usual request limit, the note still sending
      expect(limits).toHaveLength(1);
      expect(AbortSignal.timeout).toHaveBeenCalledExactlyOnceWith(REQUEST_TIMEOUT_MS);
      expect(store.getState().notes[0]).toMatchObject({ content: 'pic', sending: true });

      runOut(limits[0]);
      await sending;

      // Failed, with the shrunk picture kept for Retry; nothing was stored, so
      // the uploaded picture nothing points at is removed
      const failed = store.getState().notes[0];
      expect(failed).toMatchObject({ error: true, sending: false, imageUploading: false });
      expect(failed.imageBlob).toBe(shrunk);
      expect(server.rows).toEqual([]);
      expect(deleteLoveNoteImage).toHaveBeenCalledExactlyOnceWith(FIRST_PATH);

      await store.getState().retryFailedMessage(failed.tempId!);

      expect(server.rows).toEqual([
        expect.objectContaining({ idempotency_key: failed.tempId, image_url: SECOND_PATH }),
      ]);
      expect(store.getState().notes).toEqual([
        expect.objectContaining({ id: 'server-1', error: false, sending: false }),
      ]);
    });

    it('settles when the check for a stored note gets no answer either, and keeps the uploaded picture', async () => {
      const store = createTestStore();
      server.outcomes = ['stall'];
      server.stalledLookups = 1;

      const sending = store.getState().sendNote('pic', picture());
      await vi.waitFor(() => expect(server.upserts).toBe(1));
      runOut(limits[0]);
      // The check that no stored note points at the picture is pending in its turn
      await vi.waitFor(() => expect(limits).toHaveLength(2));
      expect(AbortSignal.timeout).toHaveBeenLastCalledWith(REQUEST_TIMEOUT_MS);
      expect(store.getState().notes[0]).toMatchObject({ sending: true });

      runOut(limits[1]);
      await sending;

      expect(store.getState().notes[0]).toMatchObject({ error: true, sending: false });
      expect(store.getState().notes[0].imageBlob).toBe(shrunk);
      // A check that failed keeps the picture: a stored note may point at it
      expect(deleteLoveNoteImage).not.toHaveBeenCalled();
      expect(console.warn).toHaveBeenCalledWith(
        '[NotesSlice] Keeping uploaded image: could not check whether a note references it',
        TIMED_OUT
      );
    });

    it('a Retry settles when the read of the note already stored gets no answer', async () => {
      const store = createTestStore();
      // The first send is stored, and only its reply is lost
      server.outcomes = ['lose'];
      await store.getState().sendNote('pic', picture());
      const failed = store.getState().notes[0];
      expect(failed).toMatchObject({ error: true, sending: false });
      expect(server.rows).toEqual([
        expect.objectContaining({ idempotency_key: failed.tempId, image_url: FIRST_PATH }),
      ]);
      const before = limits.length;

      // The Retry's save finds the stored row, and the read of that row stalls
      server.stalledLookups = 1;
      const retrying = store.getState().retryFailedMessage(failed.tempId!);
      await vi.waitFor(() => expect(limits).toHaveLength(before + 2));
      expect(server.upserts).toBe(2);
      expect(AbortSignal.timeout).toHaveBeenLastCalledWith(REQUEST_TIMEOUT_MS);
      expect(store.getState().notes[0]).toMatchObject({ sending: true });

      runOut(limits[before + 1]);
      await retrying;

      // Failed again, to retry later; still one stored row, and the second
      // upload, which that row does not point at, is removed
      expect(store.getState().notes[0]).toMatchObject({ error: true, sending: false });
      expect(server.rows).toHaveLength(1);
      expect(deleteLoveNoteImage).toHaveBeenCalledExactlyOnceWith(SECOND_PATH);
    });

    it('settles when the delete of the picture nothing points at gets no answer (DW-709)', async () => {
      const actual = await vi.importActual<
        typeof import('../../../src/services/loveNoteImageService')
      >('../../../src/services/loveNoteImageService');
      vi.mocked(deleteLoveNoteImage).mockImplementationOnce(actual.deleteLoveNoteImage);
      // storage-js remove() takes no signal: on a stalled socket it never answers
      storageRemove.mockReturnValue(new Promise(() => {}));
      const store = createTestStore();
      server.outcomes = ['stall'];

      const sending = store.getState().sendNote('pic', picture());
      await vi.waitFor(() => expect(server.upserts).toBe(1));
      runOut(limits[0]);
      // No stored note points at the picture: its delete is pending in its turn
      await vi.waitFor(() => expect(storageRemove).toHaveBeenCalledExactlyOnceWith([FIRST_PATH]));
      expect(limits).toHaveLength(3);
      expect(AbortSignal.timeout).toHaveBeenLastCalledWith(REQUEST_TIMEOUT_MS);
      expect(store.getState().notes[0]).toMatchObject({ content: 'pic', sending: true });

      runOut(limits[2]);
      await sending;

      // Failed, with the shrunk picture kept for Retry
      const failed = store.getState().notes[0];
      expect(failed).toMatchObject({ error: true, sending: false, imageUploading: false });
      expect(failed.imageBlob).toBe(shrunk);
      expect(server.rows).toEqual([]);
      expect(console.warn).toHaveBeenCalledWith(
        '[NotesSlice] Failed to delete orphaned image:',
        FIRST_PATH,
        expect.objectContaining({ message: 'Failed to delete image: no answer within 30 s' })
      );
    });
  });
});
