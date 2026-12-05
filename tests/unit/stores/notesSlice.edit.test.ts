/**
 * notesSlice — `editNote`, the sender's edit of a note's words (epic 18, story 1)
 *
 * Server first through `edit_love_note`: refused before any request while
 * offline and for a note that is not a confirmed server row; on success the
 * note keeps its id, `created_at` and place, takes the new words and
 * `edited_at`, and the `love-notes` copy is rewritten with them; the server's
 * too-late refusal (`LN001`) goes to `notesError`; any other failure is
 * thrown with the field's sentence; an answer for a session that ended writes
 * nothing. A copy saved before `edited_at` existed still parses.
 *
 * Story 2: an accepted edit is broadcast once to the note's receiver as
 * `note_edited` with its id, words and edited time, never held by the save
 * and never failing it; nothing is broadcast for an edit that did not save.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: {
    from: (table: string) => fakeFrom(table),
    rpc: (name: string, args: { p_note_id: string; p_content: string }) => fakeRpc(name, args),
  },
  getPartnerId: () => getPartnerId(),
  lookupPartnerId: () => lookupPartnerId(),
}));

vi.mock('../../../src/api/ephemeralBroadcast', () => ({
  sendEphemeralBroadcast: vi.fn(async () => undefined),
}));

vi.mock('../../../src/services/localCopy', () => ({
  readLocalCopy: (userId: string, kind: string) => readLocalCopy(userId, kind),
  writeLocalCopy: (userId: string, kind: string, value: unknown) =>
    writeLocalCopy(userId, kind, value),
  registerLocalCopy: (kind: string, refresh: () => Promise<void>) =>
    registerLocalCopy(kind, refresh),
}));

import 'fake-indexeddb/auto';
import { sendEphemeralBroadcast } from '../../../src/api/ephemeralBroadcast';
import {
  NOTE_EDIT_FAILED_MESSAGE,
  NOTE_EDIT_NEEDS_CONNECTION,
  NOTE_EDIT_TOO_LATE_MESSAGE,
  NotesEditError,
} from '../../../src/stores/slices/notesSlice';
import {
  USER_A,
  PARTNER,
  EDITED_AT,
  server,
  fakeFrom,
  fakeRpc,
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
  stateIds,
  deferred,
} from './notesSliceCopyFixture';

/** What supabase-js answers for a fetch that failed before any response. */
const TRANSPORT_FAILURE = {
  code: '',
  message: 'TypeError: Failed to fetch',
  details: '',
  hint: '',
};
const CONNECTION_FAILED = "Couldn't reach the server. Check your connection and try again.";
/** What PostgREST answers, with a 503, while it cannot read the database's schema. */
const SCHEMA_CACHE_FAILURE = {
  code: 'PGRST002',
  message: 'Could not query the database for the schema cache. Retrying.',
  details: null,
  hint: null,
};
/** The function's refusal of empty or overlong words. */
const WORDS_REFUSED = {
  code: '22023',
  message: "A love note's words must be 1 to 1000 characters",
  details: null,
  hint: null,
};

type Saved = { id: string; content: string; created_at: string; edited_at?: string | null };
const savedNote = (id: string) =>
  (savedCopies.get(key(USER_A)) as Saved[] | undefined)?.find((note) => note.id === id);

/** A thread of three: the partner's note, then two the account sent; note 2 is edited. */
async function threadOfThree() {
  server.rows = [
    row('1'),
    row('2', { from_user_id: USER_A, to_user_id: PARTNER, content: 'first words' }),
    row('3', { from_user_id: USER_A, to_user_id: PARTNER }),
  ];
  const store = createTestStore();
  await store.getState().fetchNotes();
  expect(stateIds(store), 'premise: the thread is loaded').toEqual(['1', '2', '3']);
  writeLocalCopy.mockClear();
  return store;
}

/** The rejection `editNote` gave, which must be a `NotesEditError`. */
async function editError(promise: Promise<void>): Promise<NotesEditError> {
  const error = await promise.then(
    () => null,
    (thrown: unknown) => thrown
  );
  expect(error).toBeInstanceOf(NotesEditError);
  return error as NotesEditError;
}

const broadcast = vi.mocked(sendEphemeralBroadcast);

describe('notesSlice.editNote', () => {
  beforeEach(async () => {
    await resetCopyFixture();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('offline, refuses before any request and changes nothing', async () => {
    const store = await threadOfThree();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    const error = await editError(store.getState().editNote('2', 'new words'));

    expect(error.kind).toBe('offline');
    expect(error.message).toBe(NOTE_EDIT_NEEDS_CONNECTION);
    expect(error.message).toBe('You are offline. Edits need a connection to save.');
    expect(server.editCalls).toEqual([]);
    expect(store.getState().notes[1].content).toBe('first words');
    expect(writeLocalCopy).not.toHaveBeenCalled();
  });

  it('on success, patches the note by id, keeps its created_at and place, and saves the copy with edited_at', async () => {
    const store = await threadOfThree();
    const before = store.getState().notes[1];

    await store.getState().editNote('2', 'new words');

    expect(server.editCalls).toEqual([{ p_note_id: '2', p_content: 'new words' }]);
    expect(stateIds(store)).toEqual(['1', '2', '3']);
    const after = store.getState().notes[1];
    expect(after).toEqual({ ...before, content: 'new words', edited_at: EDITED_AT });
    expect(after.created_at).toBe(before.created_at);
    // The other notes are the same objects: nothing else changed
    expect(store.getState().notes[0].edited_at).toBeUndefined();
    expect(savedNote('2')).toMatchObject({
      content: 'new words',
      created_at: before.created_at,
      edited_at: EDITED_AT,
    });
    expect(savedNote('3')?.edited_at).toBeNull();
    expect(store.getState().notesError).toBeNull();
  });

  it('shows nothing new while the answer is held: server first', async () => {
    const store = await threadOfThree();
    const held = deferred();
    server.editHold = held.promise;

    const edit = store.getState().editNote('2', 'new words');
    await vi.waitFor(() => expect(server.editCalls).toHaveLength(1));
    expect(store.getState().notes[1].content).toBe('first words');
    expect(store.getState().notes[1].edited_at).toBeUndefined();
    expect(writeLocalCopy).not.toHaveBeenCalled();

    held.resolve();
    await edit;
    expect(store.getState().notes[1].content).toBe('new words');
  });

  it('refused as too late (LN001), puts the reason in notesError and keeps the old words', async () => {
    const store = await threadOfThree();
    server.editError = {
      code: 'LN001',
      message: 'love note can no longer be edited',
      details: null,
      hint: null,
    };

    const error = await editError(store.getState().editNote('2', 'new words'));

    expect(error.kind).toBe('too-late');
    expect(store.getState().notesError).toBe(NOTE_EDIT_TOO_LATE_MESSAGE);
    expect(store.getState().notesError).toBe('This note can no longer be edited.');
    expect(store.getState().notes[1].content).toBe('first words');
    expect(store.getState().notes[1].edited_at).toBeUndefined();
    expect(writeLocalCopy).not.toHaveBeenCalled();
  });

  it.each([
    ['a server error with no sentence of its own', SCHEMA_CACHE_FAILURE, NOTE_EDIT_FAILED_MESSAGE],
    ['a refusal of the words', WORDS_REFUSED, NOTE_EDIT_FAILED_MESSAGE],
    ['a request that got no answer', TRANSPORT_FAILURE, CONNECTION_FAILED],
  ])(
    'on %s, throws the sentence and leaves the note and banner alone',
    async (_name, failure, sentence) => {
      const store = await threadOfThree();
      server.editError = failure;

      const error = await editError(store.getState().editNote('2', 'new words'));

      expect(error.kind).toBe('failed');
      expect(error.message).toBe(sentence);
      expect(store.getState().notesError).toBeNull();
      expect(store.getState().notes[1].content).toBe('first words');
      expect(writeLocalCopy).not.toHaveBeenCalled();
      expect(console.error).toHaveBeenCalledWith('[NotesSlice] Error editing note:', failure);
    }
  );

  it('writes nothing when the session ended while the answer was out', async () => {
    const store = await threadOfThree();
    const held = deferred();
    server.editHold = held.promise;

    const edit = store.getState().editNote('2', 'new words');
    await vi.waitFor(() => expect(server.editCalls).toHaveLength(1));
    store.setState({ authSessionVersion: 2 });
    held.resolve();
    await edit;

    expect(store.getState().notes[1].content).toBe('first words');
    expect(store.getState().notes[1].edited_at).toBeUndefined();
    expect(writeLocalCopy).not.toHaveBeenCalled();
  });

  it('refuses a note that is not a confirmed server row, before any request', async () => {
    const store = await threadOfThree();
    store.setState({
      notes: [
        ...store.getState().notes,
        { ...row('q'), from_user_id: USER_A, to_user_id: PARTNER, tempId: 'q', queued: true },
      ],
    });

    const error = await editError(store.getState().editNote('q', 'new words'));

    expect(error.kind).toBe('failed');
    expect(server.editCalls).toEqual([]);
  });

  it('reads a copy saved before edited_at existed, and one that carries it', async () => {
    const { edited_at: _none, ...old } = { ...row('1'), edited_at: undefined };
    savedCopies.set(key(USER_A), [
      { ...old, written_at: null },
      {
        ...row('2', { from_user_id: USER_A, to_user_id: PARTNER }),
        written_at: null,
        edited_at: EDITED_AT,
      },
    ]);
    const store = createTestStore();

    await store.getState().showSavedNotes();

    expect(stateIds(store)).toEqual(['1', '2']);
    expect(store.getState().notes[0].edited_at).toBeUndefined();
    expect(store.getState().notes[1].edited_at).toBe(EDITED_AT);
  });

  describe("the partner's live update (story 2)", () => {
    it('broadcasts the accepted edit once, to the note\'s receiver, with its id, words and edited time only', async () => {
      const store = await threadOfThree();

      await store.getState().editNote('2', 'new words');

      // Once: no `notifications_changed` poke goes out beside it (INV-4)
      expect(broadcast).toHaveBeenCalledTimes(1);
      expect(broadcast).toHaveBeenCalledWith(`love-notes:${PARTNER}`, 'note_edited', {
        edit: { id: '2', content: 'new words', edited_at: EDITED_AT },
      });
    });

    it('sends it only once the server has accepted the edit', async () => {
      const store = await threadOfThree();
      const held = deferred();
      server.editHold = held.promise;

      const edit = store.getState().editNote('2', 'new words');
      await vi.waitFor(() => expect(server.editCalls).toHaveLength(1));
      expect(broadcast).not.toHaveBeenCalled();

      held.resolve();
      await edit;
      expect(broadcast).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['offline', () => vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)],
      [
        'refused as too late',
        () => {
          server.editError = { code: 'LN001', message: 'love note can no longer be edited' };
        },
      ],
      [
        'failed',
        () => {
          server.editError = SCHEMA_CACHE_FAILURE;
        },
      ],
    ])('broadcasts nothing for an edit %s', async (_name, arrange) => {
      const store = await threadOfThree();
      arrange();

      await editError(store.getState().editNote('2', 'new words'));

      expect(broadcast).not.toHaveBeenCalled();
    });

    it('broadcasts nothing when the session ended while the answer was out', async () => {
      const store = await threadOfThree();
      const held = deferred();
      server.editHold = held.promise;

      const edit = store.getState().editNote('2', 'new words');
      await vi.waitFor(() => expect(server.editCalls).toHaveLength(1));
      store.setState({ userId: 'USER-B-ID', authSessionVersion: 2 });
      held.resolve();
      await edit;

      expect(broadcast).not.toHaveBeenCalled();
    });

    it('resolves the save while the broadcast is still out: the save is not held for it', async () => {
      const store = await threadOfThree();
      const held = deferred();
      broadcast.mockReturnValueOnce(held.promise);

      await store.getState().editNote('2', 'new words');

      expect(broadcast).toHaveBeenCalledTimes(1);
      expect(store.getState().notes[1].content).toBe('new words');
      expect(savedNote('2')?.content).toBe('new words');
      // A send that succeeds logs nothing, so nothing is left to log after this test
      held.resolve();
      await held.promise;
    });

    it('a refused broadcast still resolves the save, and is logged as non-fatal', async () => {
      const store = await threadOfThree();
      const refusal = new Error('Unauthorized');
      broadcast.mockRejectedValueOnce(refusal);

      await expect(store.getState().editNote('2', 'new words')).resolves.toBeUndefined();

      expect(store.getState().notes[1]).toMatchObject({
        content: 'new words',
        edited_at: EDITED_AT,
      });
      expect(savedNote('2')?.content).toBe('new words');
      await vi.waitFor(() =>
        expect(console.warn).toHaveBeenCalledWith(
          '[NotesSlice] Edit broadcast failed (non-fatal):',
          refusal
        )
      );
    });
  });
});
