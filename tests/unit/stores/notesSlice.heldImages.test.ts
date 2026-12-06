/**
 * notesSlice — a note's saved picture is held before the note enters the thread
 * (epic 15, story 15.2)
 *
 * `showSavedNotes`, a server page (`fetchNotes`) and an older page
 * (`fetchOlderNotes`) hold the pictures of the notes they bring
 * (`services/heldImages.ts`) before those notes are `set`, so no row draws a
 * loading box; `removeNote` releases the held picture once the removal is
 * confirmed. Start-up puts only the saved copy's newest page in the thread and
 * holds only its pictures (ticket 12, DW-628); the older saved notes wait and
 * join a page at a time, each page's pictures held before it joins.
 * `heldImages` is faked here: what is under test is the order and the guards,
 * which a hold held open by hand makes observable. The module's own behaviour
 * is in `src/services/__tests__/heldImages.test.ts`.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const held = vi.hoisted(() => ({
  paths: new Set<string>(),
  hold: vi.fn(),
  release: vi.fn(),
}));

/** Every table this test's store has asked the server for, in order. */
const asked = vi.hoisted(() => ({ tables: [] as string[] }));

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: {
    from: (table: string) => {
      asked.tables.push(table);
      return fakeFrom(table);
    },
  },
  getPartnerId: () => getPartnerId(),
  lookupPartnerId: () => lookupPartnerId(),
}));

vi.mock('../../../src/api/ephemeralBroadcast', () => ({
  sendEphemeralBroadcast: vi.fn(async () => undefined),
}));

vi.mock('../../../src/services/loveNoteImageService', () => ({
  uploadCompressedBlob: vi.fn(),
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

vi.mock('../../../src/services/imageCache', () => ({
  deleteCachedImages: vi.fn(async () => undefined),
}));

vi.mock('../../../src/services/heldImages', () => ({
  unheldImagePaths: (_userId: string, paths: Array<string | null | undefined>) =>
    [...new Set(paths.filter((path): path is string => !!path))].filter(
      (path) => !held.paths.has(path)
    ),
  holdSavedImages: (userId: string, paths: string[], isCurrent: (path: string) => boolean) =>
    held.hold(userId, paths, isCurrent),
  releaseImages: (userId: string, paths: string[]) => held.release(userId, paths),
  releaseAllImages: vi.fn(),
}));

vi.mock('../../../src/services/localCopy', () => ({
  readLocalCopy: (userId: string, kind: string) => readLocalCopy(userId, kind),
  writeLocalCopy: (userId: string, kind: string, value: unknown) =>
    writeLocalCopy(userId, kind, value),
  registerLocalCopy: (kind: string, refresh: () => Promise<void>) =>
    registerLocalCopy(kind, refresh),
}));

import 'fake-indexeddb/auto';
import { LOVE_NOTES_COPY_KIND } from '../../../src/stores/slices/notesSlice';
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
  stateIds,
  savedIds,
  deferred,
} from './notesSliceCopyFixture';

const PIC = `${PARTNER}/saved.jpg`;
const OLDER_PIC = `${PARTNER}/older.jpg`;
const OTHER_PIC = `${PARTNER}/other.jpg`;
/** A place a reply's box keeps: Virtuoso's snapshot, the tapped note, the list's width. */
const KEPT_PLACE = { snapshot: { ranges: [], scrollTop: 400 }, noteId: '40', width: 476 };

/** A hold that stays open until the test settles it; reports the thread as it was asked. */
function openHold(store: ReturnType<typeof createTestStore>) {
  const gate = deferred<void>();
  const asked: {
    userId: string;
    paths: string[];
    isCurrent: (path: string) => boolean;
    threadThen: string[];
  }[] = [];
  held.hold.mockImplementation(
    async (userId: string, paths: string[], isCurrent: (path: string) => boolean) => {
      asked.push({ userId, paths, isCurrent, threadThen: stateIds(store) });
      await gate.promise;
    }
  );
  return { asked, release: () => gate.resolve() };
}

/** Note ids `from` to `to - 1`, oldest first. */
const ids = (from: number, to: number) =>
  Array.from({ length: to - from }, (_, index) => String(from + index));

/** Rows `from` to `to - 1`, oldest first, with a picture at the notes `pictures` names. */
const rows = (from: number, to: number, pictures: Record<number, string> = {}) =>
  ids(from, to).map((id) => row(id, { image_url: pictures[Number(id)] ?? null }));

/** Save a copy of notes 0 to `count - 1`, oldest first, as the `love-notes` copy holds them. */
function savedThread(count: number, pictures: Record<number, string> = {}) {
  savedCopies.set(`${USER_A}|${LOVE_NOTES_COPY_KIND}`, rows(0, count, pictures));
}

/** Whether the store has asked the server for a page of notes. */
const readAThreadPage = () => asked.tables.includes('love_notes_visible');

describe('notesSlice holds the saved pictures of the notes it brings', () => {
  beforeEach(async () => {
    await resetCopyFixture();
    held.paths.clear();
    held.hold.mockResolvedValue(undefined);
    asked.tables.length = 0;
  });

  describe('showSavedNotes', () => {
    const saveThread = () =>
      savedCopies.set(`${USER_A}|${LOVE_NOTES_COPY_KIND}`, [
        row('1', { image_url: PIC }),
        row('2'),
        row('3', { image_url: PIC }),
      ]);

    it('holds the saved notes’ pictures, once each, before the notes are shown', async () => {
      saveThread();
      const store = createTestStore();
      const hold = openHold(store);

      const shown = store.getState().showSavedNotes();
      await vi.waitFor(() => expect(hold.asked).toHaveLength(1));

      expect(hold.asked[0].userId).toBe(USER_A);
      expect(hold.asked[0].paths).toEqual([PIC]);
      expect(hold.asked[0].threadThen).toEqual([]);
      expect(stateIds(store)).toEqual([]);

      hold.release();
      await shown;
      expect(stateIds(store)).toEqual(['1', '2', '3']);
      // A copy shorter than a page leaves nothing waiting
      expect(store.getState().notesOlderSaved).toBe(false);
    });

    it('holds only the newest page’s pictures when the copy is longer than a page', async () => {
      // Notes 0-59: the newest page is 10-59; a picture each side of its edge
      savedThread(60, { 5: OLDER_PIC, 30: PIC });
      const store = createTestStore();
      const hold = openHold(store);

      const shown = store.getState().showSavedNotes();
      await vi.waitFor(() => expect(hold.asked).toHaveLength(1));
      hold.release();
      await shown;

      expect(hold.asked).toHaveLength(1);
      expect(hold.asked[0].paths).toEqual([PIC]);
      expect(stateIds(store)).toEqual(ids(10, 60));
      expect(store.getState().notesOlderSaved).toBe(true);
    });

    it('shows the notes with no wait when no picture needs holding', async () => {
      savedCopies.set(`${USER_A}|${LOVE_NOTES_COPY_KIND}`, [
        row('1'),
        row('2', { image_url: PIC }),
      ]);
      held.paths.add(PIC);
      const store = createTestStore();

      await store.getState().showSavedNotes();

      expect(held.hold).not.toHaveBeenCalled();
      expect(stateIds(store)).toEqual(['1', '2']);
    });

    it('drops the saved notes when the account signs out while the pictures are held', async () => {
      saveThread();
      const store = createTestStore();
      const hold = openHold(store);

      const shown = store.getState().showSavedNotes();
      await vi.waitFor(() => expect(hold.asked).toHaveLength(1));
      // The hold is told whose session it serves: a sign-out makes it stop holding
      expect(hold.asked[0].isCurrent(PIC)).toBe(true);
      store.setState({ authSessionVersion: 2 });
      expect(hold.asked[0].isCurrent(PIC)).toBe(false);
      hold.release();
      await shown;

      expect(stateIds(store)).toEqual([]);
    });

    it('does not lay the saved notes over a server answer that came meanwhile', async () => {
      saveThread();
      const store = createTestStore();
      const hold = openHold(store);

      const shown = store.getState().showSavedNotes();
      await vi.waitFor(() => expect(hold.asked).toHaveLength(1));
      store.setState({ notes: [row('9')] });
      hold.release();
      await shown;

      expect(stateIds(store)).toEqual(['9']);
    });
  });

  describe('fetchNotes', () => {
    it('holds the server page’s pictures before the page is shown', async () => {
      server.rows = [row('1', { image_url: PIC }), row('2')];
      const store = createTestStore();
      const hold = openHold(store);

      const fetched = store.getState().fetchNotes();
      await vi.waitFor(() => expect(hold.asked).toHaveLength(1));

      expect(hold.asked[0].paths).toEqual([PIC]);
      expect(hold.asked[0].threadThen).toEqual([]);
      expect(stateIds(store)).toEqual([]);

      hold.release();
      await fetched;
      expect(stateIds(store)).toEqual(['1', '2']);
    });

    it('drops the page when the account signs out while its pictures are held', async () => {
      server.rows = [row('1', { image_url: PIC })];
      const store = createTestStore();
      const hold = openHold(store);

      const fetched = store.getState().fetchNotes();
      await vi.waitFor(() => expect(hold.asked).toHaveLength(1));
      store.setState({ userId: null, authSessionVersion: 2 });
      hold.release();
      await fetched;

      expect(stateIds(store)).toEqual([]);
    });
  });

  describe('fetchOlderNotes', () => {
    it('holds the older page’s pictures before the page joins the thread', async () => {
      server.rows = [row('1', { image_url: OLDER_PIC }), row('2'), row('3'), row('4')];
      const store = createTestStore();
      await store.getState().fetchNotes(2);
      expect(stateIds(store)).toEqual(['3', '4']);
      expect(held.hold).not.toHaveBeenCalled();
      const hold = openHold(store);

      const older = store.getState().fetchOlderNotes(2);
      await vi.waitFor(() => expect(hold.asked).toHaveLength(1));

      expect(hold.asked[0].paths).toEqual([OLDER_PIC]);
      expect(hold.asked[0].threadThen).toEqual(['3', '4']);
      expect(stateIds(store)).toEqual(['3', '4']);

      hold.release();
      await older;
      expect(stateIds(store)).toEqual(['1', '2', '3', '4']);
    });
  });

  describe('removeNote', () => {
    it('releases the removed note’s held picture once the removal is confirmed', async () => {
      server.rows = [row('1', { image_url: PIC }), row('2')];
      const store = createTestStore();
      await store.getState().fetchNotes();

      await store.getState().removeNote('1');

      expect(held.release).toHaveBeenCalledTimes(1);
      expect(held.release).toHaveBeenCalledWith(USER_A, [PIC]);
    });

    it('keeps the held picture when the server refuses the removal', async () => {
      server.rows = [row('1', { image_url: PIC }), row('2')];
      const store = createTestStore();
      await store.getState().fetchNotes();

      server.removalError = { message: 'removal rejected' };
      await expect(store.getState().removeNote('1')).rejects.toThrow();

      expect(held.release).not.toHaveBeenCalled();
    });

    it('releases nothing for a note with no picture', async () => {
      server.rows = [row('1', { image_url: PIC }), row('2')];
      const store = createTestStore();
      await store.getState().fetchNotes();

      await store.getState().removeNote('2');

      expect(held.release).not.toHaveBeenCalled();
    });

    // The fake server keeps answering with a removed note, as a page read
    // sent before the removal committed does.
    it('a page whose pictures were being read as the removal confirmed does not hold the removed note’s picture again', async () => {
      server.rows = [row('1', { image_url: PIC }), row('2', { image_url: OTHER_PIC })];
      const store = createTestStore();
      await store.getState().fetchNotes();
      const hold = openHold(store);

      const refreshing = store.getState().fetchNotes();
      await vi.waitFor(() => expect(hold.asked).toHaveLength(1));
      // The page arrives newest first.
      expect(hold.asked[0].paths).toEqual([OTHER_PIC, PIC]);
      expect(hold.asked[0].isCurrent(PIC)).toBe(true);

      await store.getState().removeNote('1');

      // The removal is confirmed and its picture released: the hold still
      // reading the cache is refused that picture, and only that one.
      expect(held.release).toHaveBeenCalledWith(USER_A, [PIC]);
      expect(hold.asked[0].isCurrent(PIC)).toBe(false);
      expect(hold.asked[0].isCurrent(OTHER_PIC)).toBe(true);
      hold.release();
      await refreshing;
      // DW-754: the page reads the removals only after its pictures are held,
      // so a note removed during that wait stays out of the thread and the copy.
      expect(stateIds(store)).toEqual(['2']);
      expect(savedIds()).toEqual(['2']);
    });

    it('a page read after the removal leaves the removed note’s picture out of what it holds', async () => {
      server.rows = [row('1', { image_url: PIC }), row('2', { image_url: OTHER_PIC })];
      const store = createTestStore();
      await store.getState().fetchNotes();
      await store.getState().removeNote('1');
      held.hold.mockClear();

      await store.getState().fetchNotes();

      expect(held.hold).toHaveBeenCalledTimes(1);
      expect(held.hold.mock.calls[0][1]).toEqual([OTHER_PIC]);
      expect(stateIds(store)).toEqual(['2']);
    });

    it('a page that brings only a removed note’s picture holds nothing', async () => {
      server.rows = [row('1', { image_url: PIC }), row('2')];
      const store = createTestStore();
      await store.getState().fetchNotes();
      await store.getState().removeNote('1');
      held.hold.mockClear();

      await store.getState().fetchNotes();

      // The page has landed (note 2 shows) and nothing was asked of the hold.
      expect(stateIds(store)).toEqual(['2']);
      expect(held.hold).not.toHaveBeenCalled();
    });
  });

  describe('saved notes older than the newest page', () => {
    /**
     * Start-up on a copy of notes 0-59 with a picture at 5 (the older page) and
     * 30 (the newest page): the thread is 10-59 and 0-9 wait on the device.
     */
    async function startUpOnLongCopy() {
      savedThread(60, { 5: OLDER_PIC, 30: PIC });
      const store = createTestStore();
      await store.getState().showSavedNotes();
      expect(stateIds(store), 'premise: the newest page shows').toEqual(ids(10, 60));
      held.hold.mockClear();
      writeLocalCopy.mockClear();
      return store;
    }

    it('an older saved page joins offline with no server read, its pictures held before it does', async () => {
      const offline = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
      try {
        const store = await startUpOnLongCopy();
        const hold = openHold(store);

        const older = store.getState().fetchOlderNotes(5);
        await vi.waitFor(() => expect(hold.asked).toHaveLength(1));

        // The page is the newest five of the waiting notes (5-9), and holding
        // its picture comes first: the thread is as it was, with no spinner
        expect(hold.asked[0].paths).toEqual([OLDER_PIC]);
        expect(hold.asked[0].threadThen).toEqual(ids(10, 60));
        expect(stateIds(store)).toEqual(ids(10, 60));
        expect(store.getState().notesIsLoading).toBe(false);

        hold.release();
        await older;
        expect(stateIds(store)).toEqual(ids(5, 60));
        expect(store.getState().notesOlderSaved).toBe(true);

        // The next page is the rest of the waiting notes, with no picture to hold
        await store.getState().fetchOlderNotes(5);

        expect(stateIds(store)).toEqual(ids(0, 60));
        expect(store.getState().notesOlderSaved).toBe(false);
        expect(held.hold).toHaveBeenCalledTimes(1);
        expect(readAThreadPage()).toBe(false);
        expect(store.getState().notesIsLoading).toBe(false);
      } finally {
        offline.mockRestore();
      }
    });

    it('online, the waiting notes join a page at a time before the server is asked', async () => {
      const store = await startUpOnLongCopy();
      server.rows = rows(0, 60);

      await store.getState().fetchOlderNotes();

      // Up to a page: all ten waiting notes, and no read for them
      expect(stateIds(store)).toEqual(ids(0, 60));
      expect(store.getState().notesOlderSaved).toBe(false);
      expect(held.hold).toHaveBeenCalledTimes(1);
      expect(held.hold.mock.calls[0][1]).toEqual([OLDER_PIC]);
      expect(readAThreadPage()).toBe(false);
    });

    it.each([
      ['the account signs out', (store: ReturnType<typeof createTestStore>) =>
        store.setState({ authSessionVersion: 2 })],
      ['a reply’s box keeps the thread’s place', (store: ReturnType<typeof createTestStore>) =>
        store.getState().keepNoteThreadPlace(KEPT_PLACE)],
      ['the thread is replaced', (store: ReturnType<typeof createTestStore>) =>
        store.getState().setNotes([row('77')])],
    ])('drops the saved page when %s while its pictures are held', async (_case, interrupt) => {
      const store = await startUpOnLongCopy();
      const hold = openHold(store);

      const older = store.getState().fetchOlderNotes();
      await vi.waitFor(() => expect(hold.asked).toHaveLength(1));
      interrupt(store);
      const interrupted = stateIds(store);
      hold.release();
      await older;

      expect(stateIds(store)).toEqual(interrupted);
      expect(stateIds(store).includes('0')).toBe(false);
    });

    it('a place kept while a page was held leaves the notes waiting for the next ask', async () => {
      const store = await startUpOnLongCopy();
      const hold = openHold(store);

      const older = store.getState().fetchOlderNotes();
      await vi.waitFor(() => expect(hold.asked).toHaveLength(1));
      store.getState().keepNoteThreadPlace(KEPT_PLACE);
      hold.release();
      await older;
      expect(stateIds(store)).toEqual(ids(10, 60));
      expect(store.getState().notesOlderSaved).toBe(true);

      held.hold.mockResolvedValue(undefined);
      await store.getState().fetchOlderNotes();
      expect(stateIds(store)).toEqual(ids(0, 60));
    });

    it('a refresh that leaves the waiting notes as they were, landing while a page is held, lets the page join', async () => {
      const store = await startUpOnLongCopy();
      const hold = openHold(store);

      const older = store.getState().fetchOlderNotes();
      await vi.waitFor(() => expect(hold.asked).toHaveLength(1));
      // A reconnect's refresh brings the newest page again; its picture is held
      held.paths.add(PIC);
      server.rows = rows(10, 60, { 30: PIC });
      await store.getState().fetchNotes(50, { keepOlder: true });
      expect(store.getState().notesOlderSaved, 'premise: the notes still wait').toBe(true);
      expect(stateIds(store)).toEqual(ids(10, 60));
      hold.release();
      await older;

      expect(stateIds(store)).toEqual(ids(0, 60));
      expect(store.getState().notesOlderSaved).toBe(false);
    });

    it('a join left from an earlier sign-in is neither handed to the next one nor lets it start a second', async () => {
      const store = await startUpOnLongCopy();
      // The older page's picture waits for the test; the newest page's does not
      const olderHolds: { promise: Promise<void>; resolve: () => void }[] = [];
      held.hold.mockImplementation(async (_userId: string, paths: string[]) => {
        if (!paths.includes(OLDER_PIC)) return;
        const gate = deferred();
        olderHolds.push(gate);
        await gate.promise;
      });

      // The first sign-in's older page is held when the account signs out and back in
      const first = store.getState().fetchOlderNotes();
      await vi.waitFor(() => expect(olderHolds).toHaveLength(1));
      store.setState({ notes: [], authSessionVersion: 2 });
      await store.getState().showSavedNotes();
      expect(stateIds(store), 'premise: the new sign-in shows its newest page').toEqual(ids(10, 60));
      expect(store.getState().notesOlderSaved, 'premise: its older notes wait').toBe(true);

      // The new sign-in's ask holds its own page, not the old sign-in's
      const second = store.getState().fetchOlderNotes();
      await vi.waitFor(() => expect(olderHolds).toHaveLength(2));
      // The old sign-in's join settles first; the new one's is still the one asked for
      olderHolds[0].resolve();
      await first;
      const again = store.getState().fetchOlderNotes();
      expect(olderHolds).toHaveLength(2);

      olderHolds[1].resolve();
      await Promise.all([second, again]);
      expect(stateIds(store)).toEqual(ids(0, 60));
      expect(store.getState().notesOlderSaved).toBe(false);
      expect(held.hold.mock.calls.filter(([, paths]) => paths.includes(OLDER_PIC))).toHaveLength(2);
    });

    it('a server answer that joins keeps the waiting notes, and the copy keeps them all', async () => {
      const store = await startUpOnLongCopy();
      server.rows = rows(10, 60);

      await store.getState().fetchNotes(50, { keepOlder: true });

      expect(stateIds(store)).toEqual(ids(10, 60));
      expect(store.getState().notesOlderSaved).toBe(true);
      expect(savedIds()).toEqual(ids(0, 60));
    });

    it('a server page reaching into the waiting notes takes those it holds off the list', async () => {
      const store = await startUpOnLongCopy();
      // Note 30 was removed on the account's other device: the newest page now
      // reaches note 9, the newest of those waiting
      server.rows = rows(9, 60).filter((note) => note.id !== '30');

      await store.getState().fetchNotes(50, { keepOlder: true });

      const without30 = (list: string[]) => list.filter((id) => id !== '30');
      expect(stateIds(store)).toEqual(without30(ids(9, 60)));
      expect(savedIds()).toEqual(without30(ids(0, 60)));

      await store.getState().fetchOlderNotes();
      expect(stateIds(store)).toEqual(without30(ids(0, 60)));
      expect(store.getState().notesOlderSaved).toBe(false);
      expect(readAThreadPage()).toBe(true);
      // Only the refresh read: the waiting notes joined from the device
      expect(asked.tables.filter((table) => table === 'love_notes_visible')).toHaveLength(1);
    });

    it.each([
      ['a short page', () => rows(40, 60), { keepOlder: true }],
      [
        'a full page that overlaps nothing',
        () => ids(10, 60).map((id) => row(`new-${id}`)),
        { keepOlder: true },
      ],
      ['the read Love Notes sends as it opens', () => rows(10, 60), undefined],
    ] as const)('a server answer that does not join drops the waiting notes: %s', async (
      _case,
      page,
      options
    ) => {
      const store = await startUpOnLongCopy();
      server.rows = page();

      await store.getState().fetchNotes(50, options);

      expect(store.getState().notesOlderSaved).toBe(false);
      expect(savedIds()).toEqual(server.rows.map((note) => note.id));
      expect(stateIds(store).includes('0')).toBe(false);
    });

    it('a removal keeps the waiting notes in the copy', async () => {
      const store = await startUpOnLongCopy();

      await store.getState().removeNote('30');

      expect(savedIds()).toEqual(ids(0, 60).filter((id) => id !== '30'));
      expect(store.getState().notesOlderSaved).toBe(true);
    });

    it('a removal that empties the thread joins the next saved page instead of a server read', async () => {
      const store = await startUpOnLongCopy();
      for (const id of ids(10, 59)) await store.getState().removeNote(id);
      expect(stateIds(store), 'premise: one note left').toEqual(['59']);
      const hold = openHold(store);

      const removing = store.getState().removeNote('59');
      await vi.waitFor(() => expect(hold.asked).toHaveLength(1));
      expect(hold.asked[0].paths).toEqual([OLDER_PIC]);
      expect(hold.asked[0].threadThen).toEqual([]);
      // The flag stays up over the empty thread until the page has joined
      expect(store.getState().notesIsLoading).toBe(true);
      hold.release();
      await removing;

      expect(stateIds(store)).toEqual(ids(0, 10));
      expect(store.getState().notesIsLoading).toBe(false);
      expect(readAThreadPage()).toBe(false);
    });
  });
});
