/**
 * notesSlice — a note's saved picture is held before the note enters the thread
 * (epic 15, story 15.2)
 *
 * `showSavedNotes`, a server page (`fetchNotes`) and an older page
 * (`fetchOlderNotes`) hold the pictures of the notes they bring
 * (`services/heldImages.ts`) before those notes are `set`, so no row draws a
 * loading box; `removeNote` releases the held picture once the removal is
 * confirmed. `heldImages` is faked here: what is under test is the order and
 * the guards, which a hold held open by hand makes observable. The module's own
 * behaviour is in `src/services/__tests__/heldImages.test.ts`.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const held = vi.hoisted(() => ({
  paths: new Set<string>(),
  hold: vi.fn(),
  release: vi.fn(),
}));

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: { from: (table: string) => fakeFrom(table) },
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
  holdSavedImages: (userId: string, paths: string[], isCurrent: () => boolean) =>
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
import { openMyLoveDB } from '../../../src/services/dbSchema';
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
  savedCopies,
  createTestStore,
  row,
  stateIds,
  deferred,
} from './notesSliceCopyFixture';

const PIC = `${PARTNER}/saved.jpg`;
const OLDER_PIC = `${PARTNER}/older.jpg`;

/** A hold that stays open until the test settles it; reports the thread as it was asked. */
function openHold(store: ReturnType<typeof createTestStore>) {
  const gate = deferred<void>();
  const asked: {
    userId: string;
    paths: string[];
    isCurrent: () => boolean;
    threadThen: string[];
  }[] = [];
  held.hold.mockImplementation(
    async (userId: string, paths: string[], isCurrent: () => boolean) => {
      asked.push({ userId, paths, isCurrent, threadThen: stateIds(store) });
      await gate.promise;
    }
  );
  return { asked, release: () => gate.resolve() };
}

describe('notesSlice holds the saved pictures of the notes it brings', () => {
  beforeEach(async () => {
    const db = await openMyLoveDB();
    await db.clear('note-queue');
    db.close();
    vi.resetAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    held.paths.clear();
    held.hold.mockResolvedValue(undefined);
    savedCopies.clear();
    server.rows = [];
    server.hold = null;
    server.heldReads = 0;
    server.readError = null;
    server.removalError = null;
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
      expect(hold.asked[0].isCurrent()).toBe(true);
      store.setState({ authSessionVersion: 2 });
      expect(hold.asked[0].isCurrent()).toBe(false);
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
  });
});
