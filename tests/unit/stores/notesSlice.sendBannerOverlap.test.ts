/**
 * notesSlice — the banner of a refused send while other notes are on their way
 * (review follow-up to DW-668).
 *
 * A note confirmed sent takes down the reason a send or a Retry left in the
 * banner (`notesError`) only when its own Send or Retry was tapped after the
 * banner went up. A note already on its way, a text note on a slow connection,
 * leaves the reason a later note was refused with: that note is still in the
 * box, or still shows Retry. A "You are offline" reason is the exception: any
 * note that lands takes it down, since a note that reached the server shows
 * the device is online again. A failed older-page load takes the banner over as
 * a failed thread load does, so a note that sends afterwards leaves it up.
 *
 * Runs through the real slice and the real `note-queue` on fake-indexeddb;
 * Supabase, the upload and the broadcast are the fakes of
 * `notesSliceQueueFixture.ts`. A save "on its way" is one the server has
 * stored and whose reply is held (`{ hold }`).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { lookupPartnerId } from '../../../src/api/supabaseClient';
import { imageCompressionService } from '../../../src/services/imageCompressionService';
import {
  IMAGE_NOTE_NEEDS_CONNECTION,
  NoteRefusedError,
} from '../../../src/stores/slices/notesSlice';
import {
  A,
  clearStores,
  createTestStore,
  deferred,
  fakeFrom,
  LOOKUP_FAILED,
  LOOKUP_LINKED,
  LOOKUP_OFFLINE,
  NOTE_IMAGE_MAX_BYTES,
  picture,
  sendEphemeralBroadcast,
  server,
  setOnline,
  SHOWN,
  signOutLiveStores,
  stubOnline,
  uploadCompressedBlob,
  type Store,
} from './notesSliceQueueFixture';
import {
  NO_PARTNER,
  NOTE_REFUSED,
  PICTURE_TOO_LARGE,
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

const uploadAnswers = () =>
  uploadCompressedBlob.mockResolvedValue({ storagePath: `${A}/pic.jpg`, compressedSize: 3 });

/** The note `content` in the thread. */
const noteOf = (store: Store, content: string) =>
  store.getState().notes.find((note) => note.content === content);

/**
 * The positive signal that a note landed: the thread shows it as the row the
 * server stored, no longer sending.
 */
function expectConfirmed(store: Store, content: string) {
  const stored = server.rows.find((row) => row.content === content);
  expect(stored).toBeDefined();
  const shown = noteOf(store, content);
  expect(shown).toMatchObject({ id: stored!.id, sending: false, error: false });
  expect(shown?.tempId).toBeUndefined();
}

/**
 * Await a send's refusal (the positive signal that it settled) and check the
 * banner reads its reason.
 */
async function expectRefusedWith(store: Store, sending: Promise<void>, banner: string) {
  const refusal = await sending.then(
    () => null,
    (error: unknown) => error
  );
  expect(refusal).toBeInstanceOf(NoteRefusedError);
  expect((refusal as Error).message).toBe(banner);
  expect(store.getState().notesError).toBe(banner);
}

/**
 * Ways a picture note is refused while another note is on its way. Each sends
 * the picture, waits for its refusal and answers the banner it raised.
 */
const PICTURE_REFUSALS: Array<[string, (store: Store) => Promise<string>]> = [
  [
    'its partner read got no answer',
    async (store) => {
      server.lookup = LOOKUP_FAILED;
      const sending = store.getState().sendNote('look at this', picture());
      await expectRefusedWith(store, sending, SERVER_UNREACHABLE);
      return SERVER_UNREACHABLE;
    },
  ],
  [
    'it is too large',
    async (store) => {
      // What the real shrink answers when it fails: the chosen file, flagged.
      const chosen = new File([new Uint8Array(NOTE_IMAGE_MAX_BYTES + 1)], 'p.jpg', {
        type: 'image/jpeg',
      });
      vi.mocked(imageCompressionService.compressImage).mockResolvedValueOnce({
        blob: chosen,
        width: 0,
        height: 0,
        originalSize: chosen.size,
        compressedSize: chosen.size,
        fallbackUsed: true,
      });
      const sending = store.getState().sendNote('look at this', chosen);
      await expectRefusedWith(store, sending, PICTURE_TOO_LARGE);
      return PICTURE_TOO_LARGE;
    },
  ],
  [
    'the database refused it',
    async (store) => {
      uploadAnswers();
      // The next save to reach the server is the picture note's.
      server.outcomes.push({ reject: '23514' });
      const sending = store.getState().sendNote('look at this', picture());
      await expectRefusedWith(store, sending, NOTE_REFUSED);
      return NOTE_REFUSED;
    },
  ],
];

describe('notesSlice: the banner of a refused send while other notes are on their way', () => {
  beforeEach(async () => {
    await clearStores();
    server.reset();
    vi.clearAllMocks();
    setOnline(true);
    stubOnline();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    sendEphemeralBroadcast.mockResolvedValue(undefined);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  });

  afterEach(() => {
    signOutLiveStores();
    vi.restoreAllMocks();
  });

  describe('a note already on its way when the banner went up leaves it', () => {
    it.each(PICTURE_REFUSALS)(
      'a text note still sending leaves the reason of a picture refused because %s',
      async (_name, refusePicture) => {
        const store = createTestStore();
        const reply = deferred();
        server.outcomes = [{ hold: reply.promise }];
        await store.getState().sendNote('words alone');
        // On its way: the save reached the server and its reply is held.
        await vi.waitFor(() => expect(server.upserts).toBe(1));
        expect(noteOf(store, 'words alone')).toMatchObject({ sending: true });

        const banner = await refusePicture(store);

        reply.resolve();
        await store.getState().drainQueuedNotes();

        expectConfirmed(store, 'words alone');
        // The picture is still in the box: its reason stays.
        expect(store.getState().notesError).toBe(banner);
      }
    );

    it('a picture note still sending leaves the reason a text note was refused with', async () => {
      const store = createTestStore({ partnerLoaded: false });
      uploadAnswers();
      const reply = deferred();
      server.outcomes = [{ hold: reply.promise }];
      const sendingPicture = store.getState().sendNote('look at this', picture());
      await vi.waitFor(() => expect(server.upserts).toBe(1));
      expect(noteOf(store, 'look at this')).toMatchObject({ sending: true });

      // The connection drops: the text note's partner read gets no answer.
      server.lookup = LOOKUP_FAILED;
      const refused = store.getState().sendNote('keep these words');
      await expectRefusedWith(store, refused, SERVER_UNREACHABLE);

      reply.resolve();
      await sendingPicture;

      expectConfirmed(store, 'look at this');
      // The words are still in the box: their reason stays.
      expect(store.getState().notesError).toBe(SERVER_UNREACHABLE);
    });

    it('a Retry still sending leaves the reason a text note was refused with', async () => {
      const store = createTestStore({ partnerLoaded: false });
      uploadAnswers();
      // A picture note whose save never reached the server: failed, with Retry.
      server.outcomes = ['network'];
      await store.getState().sendNote('pic', picture());
      const failed = noteOf(store, 'pic');
      expect(failed).toMatchObject({ error: true, sending: false });
      expect(store.getState().notesError).toBeNull();

      const reply = deferred();
      server.outcomes = [{ hold: reply.promise }];
      const retrying = store.getState().retryFailedMessage(failed!.tempId!);
      await vi.waitFor(() => expect(server.upserts).toBe(2));
      expect(noteOf(store, 'pic')).toMatchObject({ sending: true, error: false });

      server.lookup = LOOKUP_FAILED;
      const refused = store.getState().sendNote('keep these words');
      await expectRefusedWith(store, refused, SERVER_UNREACHABLE);

      reply.resolve();
      await retrying;

      expectConfirmed(store, 'pic');
      expect(store.getState().notesError).toBe(SERVER_UNREACHABLE);
    });

    it('a picture note sent later leaves the reason a text note sent before it was refused with', async () => {
      const store = createTestStore();
      uploadAnswers();
      const refusal = deferred();
      const reply = deferred();
      server.outcomes = [{ reject: '23514', hold: refusal.promise }, { hold: reply.promise }];
      await store.getState().sendNote('words alone');
      await vi.waitFor(() => expect(server.upserts).toBe(1));
      const sendingPicture = store.getState().sendNote('look at this', picture());
      await vi.waitFor(() => expect(server.upserts).toBe(2));

      // The database refuses the text note while the picture note is still sending.
      refusal.resolve();
      await vi.waitFor(() => expect(store.getState().notesError).toBe(NOTE_REFUSED));
      expect(noteOf(store, 'words alone')).toMatchObject({ error: true, sending: false });

      reply.resolve();
      await sendingPicture;

      expectConfirmed(store, 'look at this');
      // The text note still shows Retry: its reason stays.
      expect(store.getState().notesError).toBe(NOTE_REFUSED);
    });
  });

  describe('a note tapped after the banner went up takes it down', () => {
    it.each(PICTURE_REFUSALS)(
      'in one pass of the queue, the note sent before the banner leaves it and the one sent after takes down the reason of a picture refused because %s',
      async (_name, refusePicture) => {
        const store = createTestStore();
        const firstReply = deferred();
        const secondReply = deferred();
        server.outcomes = [{ hold: firstReply.promise }];
        await store.getState().sendNote('sent before');
        await vi.waitFor(() => expect(server.upserts).toBe(1));

        const banner = await refusePicture(store);
        // Pushed only now: a picture the database refused takes the save before it.
        server.outcomes.push({ hold: secondReply.promise });
        const savesBefore = server.upserts;

        // Send is tapped again with the banner up; the note waits its turn.
        await store.getState().sendNote('sent after');

        firstReply.resolve();
        await vi.waitFor(() => expect(server.upserts).toBe(savesBefore + 1));
        expectConfirmed(store, 'sent before');
        expect(store.getState().notesError).toBe(banner);

        secondReply.resolve();
        await store.getState().drainQueuedNotes();
        expectConfirmed(store, 'sent after');
        expect(store.getState().notesError).toBeNull();
      }
    );
  });

  describe('a "You are offline" reason goes when any note lands', () => {
    it('a text note written offline takes down the reason a picture was refused with after it, once it is sent', async () => {
      const store = createTestStore();
      setOnline(false);
      await store.getState().sendNote('words alone');
      expect(noteOf(store, 'words alone')).toMatchObject({ queued: true, sending: false });
      const refused = store.getState().sendNote('look at this', picture());
      await expectRefusedWith(store, refused, IMAGE_NOTE_NEEDS_CONNECTION);
      expect(server.upserts).toBe(0);

      setOnline(true);
      await store.getState().drainQueuedNotes();

      expectConfirmed(store, 'words alone');
      // A note reached the server: the device is online again.
      expect(store.getState().notesError).toBeNull();
    });

    it('a picture note still sending takes down the reason of a text note whose partner read found the device offline', async () => {
      const store = createTestStore({ partnerLoaded: false });
      uploadAnswers();
      const reply = deferred();
      server.outcomes = [{ hold: reply.promise }];
      const sendingPicture = store.getState().sendNote('look at this', picture());
      await vi.waitFor(() => expect(server.upserts).toBe(1));

      // The connection drops: the text note's partner read finds the device offline.
      server.lookup = LOOKUP_OFFLINE;
      const refused = store.getState().sendNote('keep these words');
      await expectRefusedWith(store, refused, TEXT_NOTE_NEEDS_CONNECTION);

      reply.resolve();
      await sendingPicture;

      expectConfirmed(store, 'look at this');
      expect(store.getState().notesError).toBeNull();
    });
  });

  describe('a failed older-page load takes the banner over', () => {
    it("leaves an older-page load's banner up, even one that reads the same as the send's did", async () => {
      const store = createTestStore({ partnerLoaded: false });
      // A note in the thread: the note an older page is asked for above.
      store.setState({ notes: [SHOWN] });
      server.lookup = { status: 'unlinked' };
      const refused = store.getState().sendNote('keep these words');
      await expectRefusedWith(store, refused, NO_PARTNER);
      expect(lookupPartnerId).toHaveBeenCalledTimes(1);

      // The older-page load is answered the same way: the banner is the load's now.
      await store.getState().fetchOlderNotes();
      expect(lookupPartnerId).toHaveBeenCalledTimes(2);
      expect(store.getState().notesIsLoading).toBe(false);
      expect(store.getState().notesError).toBe(NO_PARTNER);

      server.lookup = LOOKUP_LINKED;
      await store.getState().sendNote('keep these words');
      await store.getState().drainQueuedNotes();

      // The note is sent, and the older page has still not loaded.
      expectConfirmed(store, 'keep these words');
      expect(store.getState().notes.map((note) => note.content)).toEqual([
        'already shown',
        'keep these words',
      ]);
      expect(store.getState().notesError).toBe(NO_PARTNER);
    });
  });
});
