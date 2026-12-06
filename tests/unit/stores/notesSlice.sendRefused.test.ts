/**
 * notesSlice — a send that fails before its note reaches the thread
 * (E17-REQ-33, 34, 35, 42, 43).
 *
 * The reason goes in the banner (`notesError`) and `sendNote` rejects with
 * `NoteRefusedError`, which the composer answers by keeping the words and the
 * picture. A partner lookup that failed is never "Partner not configured":
 * only a conclusive `unlinked` answer says that. A lookup that got no answer
 * from the server shows the app's connection sentence, never the browser's own
 * error text, on a send and on a Retry. No reason shown is an error's own
 * text: a lookup the server answered with an error reads the send's own
 * sentence, and a send with nobody signed in the sign-in one. Runs through the real slice
 * and the real `note-queue` on fake-indexeddb; Supabase, the upload and the
 * broadcast are the fakes of `notesSliceQueueFixture.ts`, and `server.lookup`
 * holds the shapes the real `lookupPartnerId` answers with.
 *
 * The reason a send or a Retry raised goes from the banner once a later note
 * is confirmed sent (DW-668); a thread load's banner stays.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { lookupPartnerId } from '../../../src/api/supabaseClient';
import { imageCompressionService } from '../../../src/services/imageCompressionService';
import {
  IMAGE_NOTE_NEEDS_CONNECTION,
  NoteRefusedError,
  PARTNER_NOT_CONFIGURED,
} from '../../../src/stores/slices/notesSlice';
import {
  A,
  clearStores,
  contents,
  createTestStore,
  fakeFrom,
  LOOKUP_FAILED,
  LOOKUP_LINKED,
  LOOKUP_OFFLINE,
  picture,
  queuedIds,
  sendEphemeralBroadcast,
  server,
  serverRow,
  setOnline,
  SHOWN,
  signOutLiveStores,
  stubOnline,
  uploadCompressedBlob,
  type Store,
} from './notesSliceQueueFixture';
import {
  SEND_FAILED,
  SERVER_UNREACHABLE,
  TEXT_NOTE_NEEDS_CONNECTION,
} from '../../support/love-note-sentences';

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
    compressImage: vi.fn(async (file: Blob) => ({
      blob: file,
      originalSize: 3,
      compressedSize: 3,
    })),
  },
}));

/**
 * A `users` read the server answered with an error: the reason is the error's
 * message, which is for the log and never shown. Its banner is `SEND_FAILED`,
 * the one for a send or a Retry that failed for a reason with no sentence of its
 * own.
 */
const LOOKUP_ERRORED = {
  status: 'error',
  reason: 'canceling statement due to statement timeout',
} as const;
/** The banner for a send or a Retry with nobody signed in. */
const SIGNED_OUT = 'Your sign-in has ended. Sign in again to send notes.';
/** A failed read whose error carries no message. */
const LOOKUP_NO_REASON = { status: 'error', reason: '' } as const;
/**
 * A store whose thread holds one confirmed note (`SHOWN`), so "thread
 * unchanged" has something to keep; `partnerLoaded: false` makes
 * a text send look the partner up.
 */
function storeWithThread(options: { partnerLoaded?: boolean } = {}): Store {
  const store = createTestStore(options);
  store.setState({ notes: [SHOWN] });
  return store;
}

/**
 * The positive signal that a send or a Retry landed: the server holds exactly
 * the note `content`, and the thread's last note is that row, confirmed.
 */
function expectSent(store: Store, content: string) {
  expect(server.rows.map((row) => row.content)).toEqual([content]);
  const last = store.getState().notes.at(-1);
  expect(last).toMatchObject({ id: server.rows[0].id, content, sending: false, error: false });
  expect(last?.tempId).toBeUndefined();
}

/**
 * Await the send's rejection (the positive signal that it settled), then
 * check that nothing was sent: the thread is as it was, the queue is empty,
 * and no preview, upload, insert or read was asked for.
 */
async function expectRefused(
  store: Store,
  sending: Promise<void>,
  banner: string,
  createObjectURL: ReturnType<typeof vi.spyOn>
) {
  const refusal = await sending.then(
    () => null,
    (error: unknown) => error
  );
  expect(refusal).toBeInstanceOf(NoteRefusedError);
  expect((refusal as Error).message).toBe(banner);

  expect(store.getState().notesError).toBe(banner);
  expect(store.getState().notes).toEqual([SHOWN]);
  expect(await queuedIds()).toEqual([]);
  expect(createObjectURL).not.toHaveBeenCalled();
  expect(uploadCompressedBlob).not.toHaveBeenCalled();
  expect(server.upserts).toBe(0);
  expect(server.requests).toEqual([]);
}

describe('notesSlice: a send refused before the note reaches the thread', () => {
  let createObjectURL: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    await clearStores();
    server.reset();
    vi.clearAllMocks();
    setOnline(true);
    stubOnline();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    sendEphemeralBroadcast.mockResolvedValue(undefined);
    createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  });

  afterEach(() => {
    signOutLiveStores();
    vi.restoreAllMocks();
  });

  describe('the partner lookup fails', () => {
    it('a picture note is refused with the connection sentence when the lookup got no answer, and nothing is sent', async () => {
      const store = storeWithThread();
      server.lookup = LOOKUP_FAILED;

      const sending = store.getState().sendNote('look at this', picture());

      await expectRefused(store, sending, SERVER_UNREACHABLE, createObjectURL);
      expect(lookupPartnerId).toHaveBeenCalledTimes(1);
      expect(store.getState().notesError).not.toBe(PARTNER_NOT_CONFIGURED);
    });

    it('a text note with no partner loaded is refused with the connection sentence when the lookup got no answer, and nothing is sent', async () => {
      const store = storeWithThread({ partnerLoaded: false });
      server.lookup = LOOKUP_FAILED;

      const sending = store.getState().sendNote('keep these words');

      await expectRefused(store, sending, SERVER_UNREACHABLE, createObjectURL);
      expect(lookupPartnerId).toHaveBeenCalledTimes(1);
      expect(store.getState().notesError).not.toBe(PARTNER_NOT_CONFIGURED);
    });

    it('a picture note is refused with the send sentence, never the reason of a lookup the server answered with an error', async () => {
      const store = storeWithThread();
      server.lookup = LOOKUP_ERRORED;

      const sending = store.getState().sendNote('look at this', picture());

      await expectRefused(store, sending, SEND_FAILED, createObjectURL);
      expect(lookupPartnerId).toHaveBeenCalledTimes(1);
      expect(store.getState().notesError).not.toBe(PARTNER_NOT_CONFIGURED);
    });

    it('a text note with no partner loaded is refused with the send sentence, never the reason of a lookup the server answered with an error', async () => {
      const store = storeWithThread({ partnerLoaded: false });
      server.lookup = LOOKUP_ERRORED;

      const sending = store.getState().sendNote('keep these words');

      await expectRefused(store, sending, SEND_FAILED, createObjectURL);
      expect(lookupPartnerId).toHaveBeenCalledTimes(1);
      expect(store.getState().notesError).not.toBe(PARTNER_NOT_CONFIGURED);
    });

    it('a lookup that found the device offline shows the picture sentence for a picture note', async () => {
      const store = storeWithThread();
      server.lookup = LOOKUP_OFFLINE;

      const sending = store.getState().sendNote('look at this', picture());

      expect(IMAGE_NOTE_NEEDS_CONNECTION).toBe(
        'You are offline. Notes with a picture need a connection to send.'
      );
      await expectRefused(store, sending, IMAGE_NOTE_NEEDS_CONNECTION, createObjectURL);
    });

    it('a lookup that found the device offline shows the love-notes sentence for a text note', async () => {
      const store = storeWithThread({ partnerLoaded: false });
      server.lookup = LOOKUP_OFFLINE;

      const sending = store.getState().sendNote('keep these words');

      await expectRefused(store, sending, TEXT_NOTE_NEEDS_CONNECTION, createObjectURL);
    });

    it('a lookup with no reason shows the send sentence for a picture note', async () => {
      const store = storeWithThread();
      server.lookup = LOOKUP_NO_REASON;

      const sending = store.getState().sendNote('look at this', picture());

      await expectRefused(store, sending, SEND_FAILED, createObjectURL);
    });

    it('a lookup with no reason shows the send sentence for a text note', async () => {
      const store = storeWithThread({ partnerLoaded: false });
      server.lookup = LOOKUP_NO_REASON;

      const sending = store.getState().sendNote('keep these words');

      await expectRefused(store, sending, SEND_FAILED, createObjectURL);
    });

    it('a lookup that fails after the session ended writes no banner', async () => {
      const store = storeWithThread();
      vi.mocked(lookupPartnerId).mockImplementationOnce(async () => {
        store.setState({ authSessionVersion: 2 });
        return LOOKUP_FAILED;
      });

      // Resolves: the composer's own session check leaves the new session's draft alone.
      await expect(store.getState().sendNote('look at this', picture())).resolves.toBeUndefined();

      expect(lookupPartnerId).toHaveBeenCalledTimes(1);
      expect(store.getState().notesError).toBeNull();
      expect(store.getState().notes).toEqual([SHOWN]);
      expect(uploadCompressedBlob).not.toHaveBeenCalled();
      expect(server.upserts).toBe(0);
    });
  });

  describe('the account has no partner', () => {
    it('a text note is refused with "Partner not configured"', async () => {
      const store = storeWithThread({ partnerLoaded: false });
      server.lookup = { status: 'unlinked' };

      const sending = store.getState().sendNote('keep these words');

      await expectRefused(store, sending, 'Partner not configured', createObjectURL);
    });

    it('a picture note is refused with "Partner not configured"', async () => {
      const store = storeWithThread({ partnerLoaded: false });
      server.lookup = { status: 'unlinked' };

      const sending = store.getState().sendNote('look at this', picture());

      await expectRefused(store, sending, 'Partner not configured', createObjectURL);
    });
  });

  describe('any other failure before the thread', () => {
    it("a picture the store's own check refuses is refused with the check's reason", async () => {
      const store = storeWithThread();
      const reason = 'Unsupported file format. Please select a JPEG, PNG, or WebP image.';
      vi.mocked(imageCompressionService.validateImageFile).mockReturnValueOnce({
        valid: false,
        error: reason,
      });

      const sending = store
        .getState()
        .sendNote('look at this', new File(['x'], 'p.gif', { type: 'image/gif' }));

      await expectRefused(store, sending, reason, createObjectURL);
      expect(imageCompressionService.validateImageFile).toHaveBeenCalledTimes(1);
    });

    it('a send with nobody signed in is refused with the sign-in sentence', async () => {
      const store = storeWithThread();
      store.setState({ userId: null });

      const sending = store.getState().sendNote('keep these words');

      await expectRefused(store, sending, SIGNED_OUT, createObjectURL);
      expect(lookupPartnerId).not.toHaveBeenCalled();
    });
  });

  describe('a picture note that fails after it is in the thread', () => {
    it('stays in the thread failed, and the send resolves so the composer empties', async () => {
      const store = storeWithThread();
      uploadCompressedBlob.mockRejectedValue(new Error('UPLOAD-DOWN'));

      await expect(store.getState().sendNote('look at this', picture())).resolves.toBeUndefined();

      expect(uploadCompressedBlob).toHaveBeenCalledTimes(1);
      expect(contents(store)).toEqual(['already shown', 'look at this']);
      expect(store.getState().notes[1]).toMatchObject({ error: true, sending: false });
      expect(store.getState().notesError).toBeNull();
      expect(server.upserts).toBe(0);
    });
  });

  describe('a note confirmed sent after a send was refused', () => {
    it('a text note that sends after its partner lookup failed takes the banner down', async () => {
      const store = storeWithThread({ partnerLoaded: false });
      server.lookup = LOOKUP_FAILED;
      const refused = store.getState().sendNote('keep these words');
      await expectRefused(store, refused, SERVER_UNREACHABLE, createObjectURL);

      // The banner is left up, Send is tapped again, and the lookup answers.
      server.lookup = LOOKUP_LINKED;
      await store.getState().sendNote('keep these words');
      await store.getState().drainQueuedNotes();

      expectSent(store, 'keep these words');
      expect(store.getState().notesError).toBeNull();
    });

    it('a picture note that sends after its partner lookup failed takes the banner down', async () => {
      const store = storeWithThread();
      server.lookup = LOOKUP_ERRORED;
      const refused = store.getState().sendNote('look at this', picture());
      await expectRefused(store, refused, SEND_FAILED, createObjectURL);

      server.lookup = LOOKUP_LINKED;
      uploadCompressedBlob.mockResolvedValue({ storagePath: `${A}/pic.jpg`, compressedSize: 3 });
      await store.getState().sendNote('look at this', picture());

      expectSent(store, 'look at this');
      expect(store.getState().notesError).toBeNull();
    });

    it('a text note that sends after a picture was refused offline takes the banner down', async () => {
      const store = storeWithThread();
      setOnline(false);
      const refused = store.getState().sendNote('look at this', picture());
      await expectRefused(store, refused, IMAGE_NOTE_NEEDS_CONNECTION, createObjectURL);

      setOnline(true);
      await store.getState().sendNote('words alone');
      await store.getState().drainQueuedNotes();

      expectSent(store, 'words alone');
      expect(store.getState().notesError).toBeNull();
    });

    it("leaves a thread load's banner up, even one that reads the same as the send's did", async () => {
      // An empty thread, so a failed load shows its reason.
      const store = createTestStore({ partnerLoaded: false });
      server.lookup = LOOKUP_FAILED;
      await expect(store.getState().sendNote('keep these words')).rejects.toBeInstanceOf(
        NoteRefusedError
      );
      expect(store.getState().notesError).toBe(SERVER_UNREACHABLE);
      // The thread load fails the same way: the banner is the load's now.
      await store.getState().fetchNotes();
      expect(store.getState().notesError).toBe(SERVER_UNREACHABLE);

      server.lookup = LOOKUP_LINKED;
      await store.getState().sendNote('keep these words');
      await store.getState().drainQueuedNotes();

      // The note is sent, and the thread has still not loaded.
      expectSent(store, 'keep these words');
      expect(store.getState().notesError).toBe(SERVER_UNREACHABLE);
    });

    it("keeps a send's banner up through an offline load, even one that reads the same as an earlier load's did (DW-710)", async () => {
      // A load over the empty thread fails: its reason goes up as the load's.
      const store = createTestStore({ partnerLoaded: false });
      server.lookup = LOOKUP_FAILED;
      await store.getState().fetchNotes();
      expect(store.getState().notesError).toBe(SERVER_UNREACHABLE);
      // The next load shows the thread, and saves it on the device.
      server.lookup = LOOKUP_LINKED;
      server.rows = [
        serverRow({
          id: 'stored-1',
          content: 'already stored',
          idempotency_key: 'temp-stored-1',
          created_at: '2026-09-20T10:00:00.000000+00:00',
        }),
      ];
      await store.getState().fetchNotes();
      expect(contents(store)).toEqual(['already stored']);
      expect(store.getState().notesError).toBeNull();
      // A send is refused with the same sentence: the banner is the send's.
      server.lookup = LOOKUP_FAILED;
      await expect(store.getState().sendNote('keep these words')).rejects.toBeInstanceOf(
        NoteRefusedError
      );
      expect(store.getState().notesError).toBe(SERVER_UNREACHABLE);

      // Love Notes loads again with the device offline: the saved thread shows,
      // and the send's reason stays.
      setOnline(false);
      await store.getState().fetchNotes();

      expect(contents(store)).toEqual(['already stored']);
      expect(store.getState().notesIsLoading).toBe(false);
      expect(store.getState().notesError).toBe(SERVER_UNREACHABLE);
    });
  });

  describe('Retry of a failed picture note', () => {
    /** A picture note whose insert never reached the server: in the thread, failed, with Retry. */
    async function failedPictureNote(store: Store): Promise<string> {
      uploadCompressedBlob.mockResolvedValue({ storagePath: `${A}/pic.jpg`, compressedSize: 3 });
      server.outcomes = ['network'];
      await store.getState().sendNote('pic', picture());
      const note = store.getState().notes[0];
      expect(note).toMatchObject({ error: true, sending: false });
      expect(note.queued).toBeUndefined();
      uploadCompressedBlob.mockClear();
      vi.mocked(lookupPartnerId).mockClear();
      server.upserts = 0;
      server.requests = [];
      store.setState({ notesError: null });
      return note.tempId!;
    }

    const FAILED_LOOKUPS = [
      [
        'the connection sentence when it got no answer from the server',
        LOOKUP_FAILED,
        SERVER_UNREACHABLE,
      ],
      [
        'the send sentence, never its reason, when the server answered with an error',
        LOOKUP_ERRORED,
        SEND_FAILED,
      ],
      [
        'the picture sentence when it found the device offline',
        LOOKUP_OFFLINE,
        IMAGE_NOTE_NEEDS_CONNECTION,
      ],
      ['the send sentence when it gives no reason', LOOKUP_NO_REASON, SEND_FAILED],
    ] as const;

    it.each(FAILED_LOOKUPS)(
      'a failed lookup shows %s and leaves the note failed',
      async (_name, lookup, banner) => {
        const store = createTestStore();
        const tempId = await failedPictureNote(store);
        server.lookup = lookup;

        // Resolves: the Retry button has no catch.
        await expect(store.getState().retryFailedMessage(tempId)).resolves.toBeUndefined();

        expect(store.getState().notesError).toBe(banner);
        expect(store.getState().notesError).not.toBe(PARTNER_NOT_CONFIGURED);
        expect(lookupPartnerId).toHaveBeenCalledTimes(1);
        expect(store.getState().notes).toHaveLength(1);
        expect(store.getState().notes[0]).toMatchObject({ tempId, error: true, sending: false });
        expect(uploadCompressedBlob).not.toHaveBeenCalled();
        expect(server.upserts).toBe(0);
        expect(server.requests).toEqual([]);
      }
    );

    it('an account with no partner shows "Partner not configured" and leaves the note failed', async () => {
      const store = createTestStore();
      const tempId = await failedPictureNote(store);
      server.lookup = { status: 'unlinked' };

      await expect(store.getState().retryFailedMessage(tempId)).resolves.toBeUndefined();

      expect(lookupPartnerId).toHaveBeenCalledTimes(1);
      expect(store.getState().notesError).toBe('Partner not configured');
      expect(store.getState().notes[0]).toMatchObject({ tempId, error: true, sending: false });
      expect(uploadCompressedBlob).not.toHaveBeenCalled();
      expect(server.upserts).toBe(0);
    });

    it('a Retry that lands after its partner lookup failed takes the banner down', async () => {
      const store = createTestStore();
      const tempId = await failedPictureNote(store);
      server.lookup = LOOKUP_FAILED;
      await expect(store.getState().retryFailedMessage(tempId)).resolves.toBeUndefined();
      expect(store.getState().notesError).toBe(SERVER_UNREACHABLE);

      // The banner is left up, Retry is tapped again, and the lookup answers.
      server.lookup = LOOKUP_LINKED;
      await expect(store.getState().retryFailedMessage(tempId)).resolves.toBeUndefined();

      expectSent(store, 'pic');
      expect(store.getState().notesError).toBeNull();
    });

    it('a text note that sends takes down the banner a failed Retry left up', async () => {
      const store = createTestStore();
      const tempId = await failedPictureNote(store);
      server.lookup = LOOKUP_ERRORED;
      await expect(store.getState().retryFailedMessage(tempId)).resolves.toBeUndefined();
      expect(store.getState().notesError).toBe(SEND_FAILED);

      await store.getState().sendNote('words alone');
      await store.getState().drainQueuedNotes();

      expect(server.rows.map((row) => row.content)).toEqual(['words alone']);
      expect(store.getState().notes.at(-1)).toMatchObject({
        id: server.rows[0].id,
        sending: false,
        error: false,
      });
      expect(store.getState().notesError).toBeNull();
    });

    it('with nobody signed in it shows the sign-in sentence and sends nothing', async () => {
      const store = createTestStore();
      const tempId = await failedPictureNote(store);
      store.setState({ userId: null });

      await expect(store.getState().retryFailedMessage(tempId)).resolves.toBeUndefined();

      // The lookup answered, so the Retry got as far as reading the account.
      expect(lookupPartnerId).toHaveBeenCalledTimes(1);
      expect(store.getState().notesError).toBe(SIGNED_OUT);
      expect(uploadCompressedBlob).not.toHaveBeenCalled();
      expect(server.upserts).toBe(0);
    });
  });
});
