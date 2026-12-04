/**
 * notesSlice — a picture note is marked as uploading while it uploads, and a
 * Retry sends the shrunk picture kept on the note (trace NOTES-12, NOTES-13).
 * A picture the shrink left over the size the upload function stores (a failed
 * shrink answers the chosen file) is refused before any upload, with the
 * reason in the banner and no note left in the thread to retry (DW-692).
 *
 * Every other store test file's shrink mock hands back the file it was given,
 * so none can tell the picture kept on the note from the one the person chose.
 * Here the mock answers a blob of its own, `shrunk`, and the tests follow that
 * blob by identity. Runs through the real slice on fake-indexeddb; Supabase,
 * the upload and the broadcast are the fakes of `notesSliceQueueFixture.ts`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { imageCompressionService } from '../../../src/services/imageCompressionService';
import { NoteRefusedError } from '../../../src/stores/slices/notesSlice';
import type { NoteReplyDraft } from '../../../src/types/models';
import {
  A,
  clearStores,
  copyIds,
  createTestStore,
  deferred,
  fakeFrom,
  sendEphemeralBroadcast,
  server,
  setOnline,
  signOutLiveStores,
  stubOnline,
  uploadCompressedBlob,
} from './notesSliceQueueFixture';

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: {
    from: (table: string) => fakeFrom(table),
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
    /** The upload function's limit, 5 MB, written out and never read from the app. */
    const NOTE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
    const TOO_LARGE = 'This picture is too large to send. Choose a smaller one.';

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
      expect((refusal as Error).message).toBe(TOO_LARGE);
      expect(store.getState().notesError).toBe(TOO_LARGE);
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
});
