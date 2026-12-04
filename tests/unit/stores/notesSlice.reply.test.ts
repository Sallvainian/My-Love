/**
 * notesSlice — a reply to a daily question (epic 9, stories 1 and 2)
 *
 * The reveal on Daily starts a draft; the text or picture note sent with it
 * names the day (`couple_day_id`) in the queue row (text) and the insert, shows
 * its question box at once, keeps it through confirm, refresh, the saved copy and a refused queue
 * row, and reads the box of a note that names a day through
 * `fetchDailyDayById`. Runs against fake-indexeddb through the real queue and
 * local-copy services; only Supabase, the broadcast and the day read are faked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { lookupPartnerId } from '../../../src/api/supabaseClient';
import { AccountDataError } from '../../../src/services/accountDataError';
import { readLocalCopy, writeLocalCopy } from '../../../src/services/localCopy';
import { listQueuedNotes } from '../../../src/services/noteQueue';
import {
  IMAGE_NOTE_NEEDS_CONNECTION,
  LOVE_NOTES_COPY_KIND,
  NOTE_REFUSED_MESSAGE,
  NoteRefusedError,
} from '../../../src/stores/slices/notesSlice';
import type { NoteReplyDraft } from '../../../src/types/models';
import { INSUFFICIENT_PRIVILEGE } from '../../support/sqlstate';
import { dailySnapshot, revealSnapshot } from './dailyQuestionFixture';
import {
  A,
  B,
  clearStores,
  createTestStore,
  deferred,
  fakeFrom,
  PARTNER,
  queued,
  sendEphemeralBroadcast,
  server,
  serverRow,
  setOnline,
  signOutLiveStores,
  stubOnline,
  uploadCompressedBlob,
} from './notesSliceQueueFixture';

const fetchDailyDayById = vi.hoisted(() => vi.fn());

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: { from: (table: string) => fakeFrom(table) },
  getPartnerId: vi.fn(async () => (server.lookup.status === 'linked' ? server.lookup.partnerId : null)),
  lookupPartnerId: vi.fn(async () => server.lookup),
}));

vi.mock('../../../src/api/ephemeralBroadcast', () => ({
  sendEphemeralBroadcast: (topic: string, event: string, payload: unknown) =>
    sendEphemeralBroadcast(topic, event, payload),
}));

vi.mock('../../../src/api/dailyQuestionApi', () => ({
  fetchDailyDayById: (dayId: string) => fetchDailyDayById(dayId),
}));

vi.mock('../../../src/services/loveNoteImageService', () => ({
  uploadCompressedBlob: (blob: Blob, userId: string) => uploadCompressedBlob(blob, userId),
  deleteLoveNoteImage: vi.fn(async () => undefined),
}));

vi.mock('../../../src/services/imageCompressionService', () => ({
  imageCompressionService: {
    validateImageFile: vi.fn(() => ({ valid: true })),
    compressImage: vi.fn(async (file: Blob) => ({ blob: file, originalSize: 3, compressedSize: 3 })),
  },
}));

const DAY = dailySnapshot();
const DAY_ID = DAY.day_id;
const OTHER_DAY_ID = '00000000-0000-4000-8000-0000000000d2';

/** What the reveal shows: the draft Daily builds from its snapshot. */
const DRAFT: NoteReplyDraft = {
  dayId: DAY_ID,
  day: '2026-11-05',
  question: { this: 'Beach day', that: 'Mountain day' },
  myChoice: 'this',
  partnerChoice: 'that',
};
const { dayId: _dayId, ...BOX } = DRAFT;

/** A second reply, started while a note sent with the first is still on its way. */
const OTHER_DRAFT: NoteReplyDraft = { ...DRAFT, dayId: OTHER_DAY_ID };

/** The partner's side of the same day: their pick first. */
const READER_BOX = { ...BOX, myChoice: 'that', partnerChoice: 'this' } as const;

function answerWith(snapshot = revealSnapshot('that', 'this')) {
  fetchDailyDayById.mockResolvedValue(snapshot);
}

describe('notesSlice reply to a daily question', () => {
  beforeEach(async () => {
    await clearStores();
    server.reset();
    vi.clearAllMocks();
    fetchDailyDayById.mockReset();
    setOnline(true);
    stubOnline();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    sendEphemeralBroadcast.mockResolvedValue(undefined);
  });

  afterEach(() => {
    signOutLiveStores();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('the draft', () => {
    it('startNoteReply shows the bar state and stopNoteReply clears it', () => {
      const store = createTestStore();

      store.getState().startNoteReply(DRAFT);
      expect(store.getState().noteReplyDraft).toEqual(DRAFT);

      store.getState().stopNoteReply();
      expect(store.getState().noteReplyDraft).toBeNull();
    });
  });

  describe('sending', () => {
    it('online: the stored note names the day, the sender sees the box at once, and the draft is gone', async () => {
      const store = createTestStore();
      store.getState().startNoteReply(DRAFT);

      await store.getState().sendNote('this one!');
      await store.getState().drainQueuedNotes();

      expect(server.rows).toHaveLength(1);
      expect(server.rows[0]).toMatchObject({ content: 'this one!', couple_day_id: DAY_ID });
      expect(store.getState().noteReplyDraft).toBeNull();
      expect(store.getState().notes).toEqual([
        expect.objectContaining({ id: 'server-1', couple_day_id: DAY_ID, replyDay: BOX }),
      ]);
      expect(fetchDailyDayById).not.toHaveBeenCalled();
    });

    it('shows the box on the queued note before the server answers', async () => {
      const store = createTestStore();
      setOnline(false);
      store.getState().startNoteReply(DRAFT);

      await store.getState().sendNote('offline reply');

      expect(store.getState().notes[0]).toMatchObject({
        queued: true,
        sending: false,
        couple_day_id: DAY_ID,
        replyDay: BOX,
      });
      expect(store.getState().noteReplyDraft).toBeNull();
      expect(server.upserts).toBe(0);
    });

    it('broadcasts the stored row with its day id', async () => {
      const store = createTestStore();
      store.getState().startNoteReply(DRAFT);

      await store.getState().sendNote('hello');
      await store.getState().drainQueuedNotes();

      expect(sendEphemeralBroadcast).toHaveBeenCalledWith(
        `love-notes:${PARTNER}`,
        'new_message',
        expect.objectContaining({ message: expect.objectContaining({ couple_day_id: DAY_ID }) })
      );
    });

    it('after X the note is an ordinary one: no day on the row, no box', async () => {
      const store = createTestStore();
      store.getState().startNoteReply(DRAFT);
      store.getState().stopNoteReply();

      await store.getState().sendNote('just a note');
      await store.getState().drainQueuedNotes();

      expect(server.rows[0].couple_day_id).toBeUndefined();
      expect(store.getState().notes[0].couple_day_id).toBeUndefined();
      expect(store.getState().notes[0].replyDay).toBeUndefined();
    });

    it('a note with no draft sends exactly as before', async () => {
      const store = createTestStore();

      await store.getState().sendNote('plain');
      await store.getState().drainQueuedNotes();

      expect(server.rows[0]).not.toHaveProperty('couple_day_id');
      expect(Object.keys(store.getState().notes[0])).not.toContain('replyDay');
    });

    it('a note that could not be queued keeps the draft', async () => {
      const store = createTestStore({ partnerLoaded: false });
      server.lookup = { status: 'unlinked' };
      store.getState().startNoteReply(DRAFT);

      // Thrown, so the composer keeps the typed text.
      await expect(store.getState().sendNote('nobody to send to')).rejects.toBeInstanceOf(
        NoteRefusedError
      );

      expect(store.getState().noteReplyDraft).toEqual(DRAFT);
    });

    describe('while the partner is looked up (not loaded yet)', () => {
      /** A text send that waits on its partner lookup until `release` is called. */
      function sendDuringLookup(content: string) {
        const store = createTestStore({ partnerLoaded: false });
        const hold = deferred();
        vi.mocked(lookupPartnerId).mockImplementationOnce(async () => {
          await hold.promise;
          return { status: 'linked', partnerId: PARTNER };
        });
        store.getState().startNoteReply(DRAFT);
        const sending = store.getState().sendNote(content);
        // The send is waiting on the lookup: the bar changes below land in that wait.
        expect(lookupPartnerId).toHaveBeenCalledTimes(1);
        expect(store.getState().notes).toEqual([]);
        return { store, sending, release: hold.resolve };
      }

      it('X tapped meanwhile: the note still carries the question that showed at Send', async () => {
        const { store, sending, release } = sendDuringLookup('this one!');

        store.getState().stopNoteReply();
        release();
        await sending;

        expect(store.getState().notes[0]).toMatchObject({
          content: 'this one!',
          couple_day_id: DAY_ID,
          replyDay: BOX,
        });
        expect(store.getState().noteReplyDraft).toBeNull();
        await store.getState().drainQueuedNotes();
        expect(server.rows).toHaveLength(1);
        expect(server.rows[0]).toMatchObject({ content: 'this one!', couple_day_id: DAY_ID });
      });

      it('another reply started meanwhile stays in the bar, and the note keeps its own question', async () => {
        const { store, sending, release } = sendDuringLookup('this one!');

        store.getState().startNoteReply(OTHER_DRAFT);
        release();
        await sending;

        expect(store.getState().notes[0]).toMatchObject({
          content: 'this one!',
          couple_day_id: DAY_ID,
          replyDay: BOX,
        });
        expect(store.getState().noteReplyDraft).toEqual(OTHER_DRAFT);
        await store.getState().drainQueuedNotes();
        expect(server.rows).toHaveLength(1);
        expect(server.rows[0]).toMatchObject({ content: 'this one!', couple_day_id: DAY_ID });
      });
    });
  });

  describe('a picture reply', () => {
    const PICTURE = () => new File(['abc'], 'p.jpg', { type: 'image/jpeg' });

    beforeEach(() => {
      uploadCompressedBlob.mockResolvedValue({ storagePath: `${A}/uploaded.jpg`, compressedSize: 3 });
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    });

    it('stores the day, shows the box on the optimistic and the confirmed note, and clears the bar', async () => {
      const store = createTestStore();
      const hold = deferred();
      uploadCompressedBlob.mockImplementation(async () => {
        await hold.promise;
        return { storagePath: `${A}/uploaded.jpg`, compressedSize: 3 };
      });
      store.getState().startNoteReply(DRAFT);

      const sending = store.getState().sendNote('look', PICTURE());
      await vi.waitFor(() => expect(uploadCompressedBlob).toHaveBeenCalled());

      expect(store.getState().notes[0]).toMatchObject({
        sending: true,
        couple_day_id: DAY_ID,
        replyDay: BOX,
      });
      expect(store.getState().noteReplyDraft).toBeNull();

      hold.resolve();
      await sending;

      expect(server.rows[0]).toMatchObject({ image_url: `${A}/uploaded.jpg`, couple_day_id: DAY_ID });
      expect(store.getState().notes).toEqual([
        expect.objectContaining({ id: 'server-1', couple_day_id: DAY_ID, replyDay: BOX }),
      ]);
      expect(sendEphemeralBroadcast).toHaveBeenCalledWith(
        `love-notes:${PARTNER}`,
        'new_message',
        expect.objectContaining({ message: expect.objectContaining({ couple_day_id: DAY_ID }) })
      );
    });

    it('a picture with no text still carries the day', async () => {
      const store = createTestStore();
      store.getState().startNoteReply(DRAFT);

      await store.getState().sendNote('', PICTURE());

      expect(server.rows[0]).toMatchObject({ content: '', couple_day_id: DAY_ID });
      expect(store.getState().notes[0]).toMatchObject({ replyDay: BOX });
      expect(store.getState().noteReplyDraft).toBeNull();
    });

    it('a picture with no bar sends no day and shows no box', async () => {
      const store = createTestStore();

      await store.getState().sendNote('look', PICTURE());

      expect(server.rows[0]).toMatchObject({ image_url: `${A}/uploaded.jpg` });
      expect(server.rows[0]).not.toHaveProperty('couple_day_id');
      expect(Object.keys(store.getState().notes[0])).not.toContain('replyDay');
      expect(Object.keys(store.getState().notes[0])).not.toContain('couple_day_id');
    });

    it('offline it is refused with the bar kept and nothing shown, uploaded or sent', async () => {
      const store = createTestStore();
      setOnline(false);
      store.getState().startNoteReply(DRAFT);

      await expect(store.getState().sendNote('look', PICTURE())).rejects.toThrow(
        IMAGE_NOTE_NEEDS_CONNECTION
      );

      expect(store.getState().noteReplyDraft).toEqual(DRAFT);
      expect(store.getState().notes).toEqual([]);
      expect(uploadCompressedBlob).not.toHaveBeenCalled();
      expect(server.upserts).toBe(0);
    });

    it('a failed upload keeps the day and the box, and a successful Retry inserts with the day', async () => {
      const store = createTestStore();
      uploadCompressedBlob.mockRejectedValueOnce(new Error('network'));
      store.getState().startNoteReply(DRAFT);

      await store.getState().sendNote('look', PICTURE());

      expect(server.upserts).toBe(0);
      expect(store.getState().notes[0]).toMatchObject({
        error: true,
        couple_day_id: DAY_ID,
        replyDay: BOX,
      });
      const tempId = store.getState().notes[0].tempId!;

      await store.getState().retryFailedMessage(tempId);

      expect(server.rows).toHaveLength(1);
      expect(server.rows[0]).toMatchObject({ idempotency_key: tempId, couple_day_id: DAY_ID });
      expect(store.getState().notes[0]).toMatchObject({
        id: 'server-1',
        couple_day_id: DAY_ID,
        replyDay: BOX,
      });
    });

    it("pokes the partner's bell after the note's own broadcast, on a picture send", async () => {
      const store = createTestStore();

      await store.getState().sendNote('look', PICTURE());

      expect(sendEphemeralBroadcast.mock.calls.map(([topic, event]) => [topic, event])).toEqual([
        [`love-notes:${PARTNER}`, 'new_message'],
        [`mood-updates:${PARTNER}`, 'notifications_changed'],
      ]);
    });

    it("pokes the partner's bell after the note's own broadcast, on a Retry", async () => {
      const store = createTestStore();
      uploadCompressedBlob.mockRejectedValueOnce(new Error('network'));
      await store.getState().sendNote('look', PICTURE());
      expect(sendEphemeralBroadcast).not.toHaveBeenCalled();

      await store.getState().retryFailedMessage(store.getState().notes[0].tempId!);

      expect(sendEphemeralBroadcast.mock.calls.map(([topic, event]) => [topic, event])).toEqual([
        [`love-notes:${PARTNER}`, 'new_message'],
        [`mood-updates:${PARTNER}`, 'notifications_changed'],
      ]);
    });

    it('a dropped insert keeps the day and the box, and Retry sends the day', async () => {
      const store = createTestStore();
      server.outcomes = ['network'];
      store.getState().startNoteReply(DRAFT);

      await store.getState().sendNote('look', PICTURE());

      expect(store.getState().notes[0]).toMatchObject({
        error: true,
        couple_day_id: DAY_ID,
        replyDay: BOX,
      });
      expect(store.getState().noteReplyDraft).toBeNull();
      const tempId = store.getState().notes[0].tempId!;

      await store.getState().retryFailedMessage(tempId);

      expect(server.rows[0]).toMatchObject({ idempotency_key: tempId, couple_day_id: DAY_ID });
      expect(store.getState().notes[0]).toMatchObject({ id: 'server-1', replyDay: BOX });
    });

    it('a definite refusal returns the note to the composer and puts the draft back', async () => {
      const store = createTestStore();
      server.outcomes = [{ reject: INSUFFICIENT_PRIVILEGE }];
      store.getState().startNoteReply(DRAFT);

      await expect(store.getState().sendNote('look', PICTURE())).rejects.toBeInstanceOf(
        NoteRefusedError
      );

      expect(store.getState().notes).toEqual([]);
      expect(store.getState().notesError).toBe(NOTE_REFUSED_MESSAGE);
      expect(store.getState().noteReplyDraft).toEqual(DRAFT);
    });

    it('a reply started during the upload is neither cleared nor replaced by a refused note', async () => {
      const store = createTestStore();
      const hold = deferred();
      uploadCompressedBlob.mockImplementation(async () => {
        await hold.promise;
        return { storagePath: `${A}/uploaded.jpg`, compressedSize: 3 };
      });
      server.outcomes = [{ reject: INSUFFICIENT_PRIVILEGE }];
      store.getState().startNoteReply(DRAFT);

      const sending = store.getState().sendNote('look', PICTURE());
      const settled = expect(sending).rejects.toBeInstanceOf(NoteRefusedError);
      await vi.waitFor(() => expect(uploadCompressedBlob).toHaveBeenCalled());
      store.getState().startNoteReply(OTHER_DRAFT);
      hold.resolve();
      await settled;

      expect(store.getState().noteReplyDraft).toEqual(OTHER_DRAFT);
    });

    it('a reply started before the partner lookup settles survives a send that succeeds', async () => {
      const store = createTestStore();
      const hold = deferred();
      vi.mocked(lookupPartnerId).mockImplementationOnce(async () => {
        await hold.promise;
        return { status: 'linked', partnerId: PARTNER };
      });
      store.getState().startNoteReply(DRAFT);

      const sending = store.getState().sendNote('look', PICTURE());
      store.getState().startNoteReply(OTHER_DRAFT);
      hold.resolve();
      await sending;

      expect(store.getState().noteReplyDraft).toEqual(OTHER_DRAFT);
      expect(server.rows[0]).toMatchObject({ couple_day_id: DAY_ID });
    });

    it('a sign-out during the upload inserts nothing and restores no draft', async () => {
      const store = createTestStore();
      const hold = deferred();
      uploadCompressedBlob.mockImplementation(async () => {
        await hold.promise;
        return { storagePath: `${A}/uploaded.jpg`, compressedSize: 3 };
      });
      store.getState().startNoteReply(DRAFT);

      const sending = store.getState().sendNote('look', PICTURE());
      await vi.waitFor(() => expect(uploadCompressedBlob).toHaveBeenCalled());
      signOutLiveStores();
      hold.resolve();
      await sending;

      expect(server.upserts).toBe(0);
      expect(store.getState().noteReplyDraft).toBeNull();
    });
  });

  describe('the queue', () => {
    it('the row keeps the day and its box; an ordinary row has neither', async () => {
      const store = createTestStore();
      setOnline(false);
      store.getState().startNoteReply(DRAFT);
      await store.getState().sendNote('reply');
      await store.getState().sendNote('plain');

      const rows = await listQueuedNotes(A);

      expect(rows[0]).toMatchObject({ content: 'reply', coupleDayId: DAY_ID, replyDay: BOX });
      expect(rows[1]).not.toHaveProperty('coupleDayId');
      expect(rows[1]).not.toHaveProperty('replyDay');
    });

    it('after a reload the queued reply still shows its box, and drains with its day id', async () => {
      const first = createTestStore();
      setOnline(false);
      first.getState().startNoteReply(DRAFT);
      await first.getState().sendNote('written offline');
      signOutLiveStores();

      const reloaded = createTestStore();
      await reloaded.getState().fetchNotes();
      expect(reloaded.getState().notes[0]).toMatchObject({
        queued: true,
        content: 'written offline',
        couple_day_id: DAY_ID,
        replyDay: BOX,
      });

      setOnline(true);
      await reloaded.getState().drainQueuedNotes();

      expect(server.rows).toHaveLength(1);
      expect(server.rows[0]).toMatchObject({ content: 'written offline', couple_day_id: DAY_ID });
      expect(reloaded.getState().notes[0]).toMatchObject({ id: 'server-1', replyDay: BOX });
    });

    it('sends the oldest first, each once, whatever carries a day', async () => {
      const store = createTestStore();
      setOnline(false);
      await store.getState().sendNote('one');
      store.getState().startNoteReply(DRAFT);
      await store.getState().sendNote('two');
      await store.getState().sendNote('three');
      setOnline(true);

      await store.getState().drainQueuedNotes();
      await store.getState().drainQueuedNotes();

      expect(server.rows.map((r) => [r.content, r.couple_day_id ?? null])).toEqual([
        ['one', null],
        ['two', DAY_ID],
        ['three', null],
      ]);
      expect(server.upserts).toBe(3);
    });

    it('a refused reply is marked failed with its day kept, and an accepted Retry shows the box', async () => {
      const store = createTestStore();
      server.outcomes = [{ reject: INSUFFICIENT_PRIVILEGE }];
      store.getState().startNoteReply(DRAFT);

      await store.getState().sendNote('refused');
      await vi.waitFor(() => expect(store.getState().notes[0]?.error).toBe(true));

      const tempId = store.getState().notes[0].tempId!;
      expect(store.getState().notes[0]).toMatchObject({ couple_day_id: DAY_ID, replyDay: BOX });
      expect(await listQueuedNotes(A)).toEqual([
        expect.objectContaining({ id: tempId, failed: true, coupleDayId: DAY_ID, replyDay: BOX }),
      ]);

      await store.getState().retryFailedMessage(tempId);

      expect(server.rows[0]).toMatchObject({ idempotency_key: tempId, couple_day_id: DAY_ID });
      expect(store.getState().notes[0]).toMatchObject({ id: 'server-1', error: false, replyDay: BOX });
      expect(store.getState().notes[0].queued).toBeFalsy();
    });

    it('Retry of a rejected reply whose row is gone queues it again with its day', async () => {
      const store = createTestStore();
      server.outcomes = [{ reject: INSUFFICIENT_PRIVILEGE }];
      store.getState().startNoteReply(DRAFT);
      await store.getState().sendNote('refused');
      await vi.waitFor(() => expect(store.getState().notes[0]?.error).toBe(true));
      const tempId = store.getState().notes[0].tempId!;
      const { removeQueuedNote } = await import('../../../src/services/noteQueue');
      await removeQueuedNote(tempId);

      await store.getState().retryFailedMessage(tempId);

      expect(server.rows[0]).toMatchObject({ idempotency_key: tempId, couple_day_id: DAY_ID });
    });
  });

  describe('reading the box of a note that names a day', () => {
    const replyRow = (id: string, dayId: string | null, createdAt: string) => ({
      ...serverRow({ id, content: `note ${id}`, idempotency_key: `k-${id}`, created_at: createdAt }),
      from_user_id: PARTNER,
      to_user_id: A,
      couple_day_id: dayId,
    });

    it('fetchNotes reads the day from the reader\'s side and puts the box on the note', async () => {
      answerWith();
      server.rows = [replyRow('r1', DAY_ID, '2026-11-05T10:00:00.000000+00:00')];
      const store = createTestStore();

      await store.getState().fetchNotes();

      await vi.waitFor(() => expect(store.getState().notes[0].replyDay).toEqual(READER_BOX));
      expect(fetchDailyDayById).toHaveBeenCalledWith(DAY_ID);
    });

    it('reads each distinct day once, however many notes name it', async () => {
      answerWith();
      server.rows = [
        replyRow('r1', DAY_ID, '2026-11-05T10:00:00.000000+00:00'),
        replyRow('r2', DAY_ID, '2026-11-05T10:01:00.000000+00:00'),
        replyRow('r3', null, '2026-11-05T10:02:00.000000+00:00'),
      ];
      const store = createTestStore();

      await store.getState().fetchNotes();

      await vi.waitFor(() =>
        expect(store.getState().notes.map((n) => n.replyDay)).toEqual([READER_BOX, READER_BOX, undefined])
      );
      expect(fetchDailyDayById).toHaveBeenCalledTimes(1);
    });

    it('a refresh keeps the box and does not read the day again', async () => {
      answerWith();
      server.rows = [replyRow('r1', DAY_ID, '2026-11-05T10:00:00.000000+00:00')];
      const store = createTestStore();
      await store.getState().fetchNotes();
      await vi.waitFor(() => expect(store.getState().notes[0].replyDay).toEqual(READER_BOX));

      await store.getState().fetchNotes();

      expect(store.getState().notes[0].replyDay).toEqual(READER_BOX);
      expect(fetchDailyDayById).toHaveBeenCalledTimes(1);
    });

    it('a refresh that brings a still-sending reply\'s row keeps its box, with no read', async () => {
      const store = createTestStore();
      setOnline(false);
      store.getState().startNoteReply(DRAFT);
      await store.getState().sendNote('in flight');
      const tempId = store.getState().notes[0].tempId as string;
      setOnline(true);
      fetchDailyDayById.mockRejectedValue(new TypeError('Failed to fetch'));
      server.rows = [
        {
          ...serverRow({ id: 'server-9', content: 'in flight', idempotency_key: tempId, created_at: '2026-11-05T10:00:00.000000+00:00' }),
          couple_day_id: DAY_ID,
        },
      ];

      await store.getState().fetchNotes();

      expect(store.getState().notes).toEqual([
        expect.objectContaining({ id: 'server-9', couple_day_id: DAY_ID, replyDay: BOX }),
      ]);
      expect(fetchDailyDayById).not.toHaveBeenCalled();
    });

    it('a day the server no longer gives the reader makes an ordinary note, read once', async () => {
      fetchDailyDayById.mockRejectedValue(new AccountDataError('not-found', 'gone'));
      server.rows = [replyRow('r1', OTHER_DAY_ID, '2026-11-05T10:00:00.000000+00:00')];
      const store = createTestStore();

      await store.getState().fetchNotes();
      await vi.waitFor(() => expect(store.getState().notes[0].replyDay).toBeNull());
      await store.getState().fetchNotes();

      expect(store.getState().notes[0]).toMatchObject({ content: 'note r1', replyDay: null });
      expect(fetchDailyDayById).toHaveBeenCalledTimes(1);
      expect(store.getState().notesError).toBeNull();
    });

    it('a failed read leaves the note unresolved, the thread intact, and the next load tries again', async () => {
      fetchDailyDayById.mockRejectedValueOnce(new AccountDataError('transport', 'down'));
      answerWith();
      server.rows = [
        replyRow('r1', DAY_ID, '2026-11-05T10:00:00.000000+00:00'),
        replyRow('r2', null, '2026-11-05T10:01:00.000000+00:00'),
      ];
      const store = createTestStore();

      await store.getState().fetchNotes();
      await vi.waitFor(() => expect(fetchDailyDayById).toHaveBeenCalledTimes(1));

      expect(store.getState().notes.map((n) => n.id)).toEqual(['r1', 'r2']);
      expect(store.getState().notes[0].replyDay).toBeUndefined();
      expect(store.getState().notesError).toBeNull();

      await store.getState().fetchNotes();
      await vi.waitFor(() => expect(store.getState().notes[0].replyDay).toEqual(READER_BOX));
      expect(fetchDailyDayById).toHaveBeenCalledTimes(2);
    });

    it('a day with a pick missing stays unresolved rather than showing half a box', async () => {
      answerWith(dailySnapshot({ state: 'partner' }));
      server.rows = [replyRow('r1', DAY_ID, '2026-11-05T10:00:00.000000+00:00')];
      const store = createTestStore();

      await store.getState().fetchNotes();
      await vi.waitFor(() => expect(fetchDailyDayById).toHaveBeenCalledTimes(1));

      expect(store.getState().notes[0].replyDay).toBeUndefined();
    });

    it('a live note from the partner is read through the same path', async () => {
      answerWith();
      const store = createTestStore();

      store.getState().addNote({
        id: 'live-1',
        from_user_id: PARTNER,
        to_user_id: A,
        content: 'live reply',
        created_at: '2026-11-05T11:00:00.000000+00:00',
        couple_day_id: DAY_ID,
      });

      await vi.waitFor(() => expect(store.getState().notes[0].replyDay).toEqual(READER_BOX));
    });

    it('offline it reads nothing; the reconnect refresh does', async () => {
      answerWith();
      const store = createTestStore();
      setOnline(false);

      store.getState().addNote({
        id: 'live-1',
        from_user_id: PARTNER,
        to_user_id: A,
        content: 'arrived',
        created_at: '2026-11-05T11:00:00.000000+00:00',
        couple_day_id: DAY_ID,
      });
      await Promise.resolve();
      expect(fetchDailyDayById).not.toHaveBeenCalled();

      setOnline(true);
      server.rows = [replyRow('live-1', DAY_ID, '2026-11-05T11:00:00.000000+00:00')];
      await store.getState().fetchNotes();

      await vi.waitFor(() => expect(store.getState().notes[0].replyDay).toEqual(READER_BOX));
    });

    it('a read answered after sign-out writes nothing', async () => {
      let release: (value: unknown) => void = () => {};
      fetchDailyDayById.mockReturnValue(new Promise((resolve) => (release = resolve)));
      server.rows = [replyRow('r1', DAY_ID, '2026-11-05T10:00:00.000000+00:00')];
      const store = createTestStore();
      await store.getState().fetchNotes();
      await vi.waitFor(() => expect(fetchDailyDayById).toHaveBeenCalled());

      // The next session on this device holds a note naming the same day, so a
      // write the session check failed to stop would put the old answer on it
      const next = { ...replyRow('r1', DAY_ID, '2026-11-05T10:00:00.000000+00:00') };
      store.setState({ authSessionVersion: store.getState().authSessionVersion + 1, notes: [next] });
      await clearStores();
      // A second store asks for the same day after the first did, and is given
      // the same answer. Once its note shows the box, the first store has taken
      // the answer in too: it asked first.
      const witness = createTestStore({ userId: B });
      witness.getState().addNote({
        id: 'w1',
        from_user_id: PARTNER,
        to_user_id: B,
        content: 'the same day',
        created_at: '2026-11-05T10:00:00.000000+00:00',
        couple_day_id: DAY_ID,
      });
      expect(fetchDailyDayById).toHaveBeenCalledTimes(2);
      release(revealSnapshot('that', 'this'));
      await vi.waitFor(() => expect(witness.getState().notes[0].replyDay).toEqual(READER_BOX));

      expect(store.getState().notes).toEqual([next]);
      expect(store.getState().notes[0].replyDay).toBeUndefined();
      expect(await readLocalCopy(A, LOVE_NOTES_COPY_KIND)).toBeNull();
    });
  });

  describe('the saved copy', () => {
    const saved = (extra: Record<string, unknown> = {}) => ({
      id: 'saved-1',
      from_user_id: PARTNER,
      to_user_id: A,
      content: 'saved',
      created_at: '2026-11-04T10:00:00.000000+00:00',
      image_url: null,
      ...extra,
    });

    it('keeps the day and its box, and shows them offline from the copy alone', async () => {
      await writeLocalCopy(A, LOVE_NOTES_COPY_KIND, [
        saved({ couple_day_id: DAY_ID, reply_day: READER_BOX }),
        saved({ id: 'saved-2', couple_day_id: OTHER_DAY_ID, reply_day: null }),
        saved({ id: 'saved-3' }),
      ]);
      setOnline(false);
      const store = createTestStore();

      await store.getState().fetchNotes();

      expect(store.getState().notes).toEqual([
        expect.objectContaining({ id: 'saved-1', couple_day_id: DAY_ID, replyDay: READER_BOX }),
        expect.objectContaining({ id: 'saved-2', couple_day_id: OTHER_DAY_ID, replyDay: null }),
        expect.objectContaining({ id: 'saved-3' }),
      ]);
      expect(store.getState().notes[2].couple_day_id).toBeUndefined();
      expect(fetchDailyDayById).not.toHaveBeenCalled();
    });

    it('an unread day is saved with no box, and a read one with it', async () => {
      answerWith();
      server.rows = [
        { ...serverRow({ id: 'r1', content: 'a', idempotency_key: 'k1', created_at: '2026-11-05T10:00:00.000000+00:00' }), couple_day_id: DAY_ID },
        serverRow({ id: 'r2', content: 'b', idempotency_key: 'k2', created_at: '2026-11-05T10:01:00.000000+00:00' }),
      ];
      const store = createTestStore();

      await store.getState().fetchNotes();
      await vi.waitFor(async () => {
        const copy = await readLocalCopy<Record<string, unknown>[]>(A, LOVE_NOTES_COPY_KIND);
        expect(copy?.[0]).toMatchObject({ id: 'r1', couple_day_id: DAY_ID, reply_day: READER_BOX });
      });
      const copy = (await readLocalCopy<Record<string, unknown>[]>(A, LOVE_NOTES_COPY_KIND))!;
      expect(copy[1]).not.toHaveProperty('couple_day_id');
      expect(copy[1]).not.toHaveProperty('reply_day');
    });

    it('a sent reply is saved with its box', async () => {
      const store = createTestStore();
      store.getState().startNoteReply(DRAFT);

      await store.getState().sendNote('reply');
      await store.getState().drainQueuedNotes();

      await vi.waitFor(async () => {
        const copy = await readLocalCopy<Record<string, unknown>[]>(A, LOVE_NOTES_COPY_KIND);
        expect(copy?.[0]).toMatchObject({ couple_day_id: DAY_ID, reply_day: BOX });
      });
    });

    it('a copy saved before replies existed parses as today, with no box', async () => {
      await writeLocalCopy(A, LOVE_NOTES_COPY_KIND, [saved()]);
      setOnline(false);
      const store = createTestStore();

      await store.getState().fetchNotes();

      expect(store.getState().notes).toHaveLength(1);
      expect(store.getState().notes[0].replyDay).toBeUndefined();
    });

    it('a malformed box makes the whole copy ignored', async () => {
      await writeLocalCopy(A, LOVE_NOTES_COPY_KIND, [
        saved({ couple_day_id: DAY_ID, reply_day: { day: 5 } }),
      ]);
      setOnline(false);
      const store = createTestStore();

      await store.getState().fetchNotes();

      expect(store.getState().notes).toEqual([]);
    });
  });

  it('queued() rows without the new fields still list as ordinary notes', async () => {
    const { enqueueNote } = await import('../../../src/services/noteQueue');
    await enqueueNote(queued('temp-old', 'old row'));
    setOnline(false);
    const store = createTestStore();

    await store.getState().fetchNotes();

    expect(store.getState().notes[0]).toMatchObject({ content: 'old row', queued: true });
    expect(store.getState().notes[0].couple_day_id).toBeUndefined();
  });
});
