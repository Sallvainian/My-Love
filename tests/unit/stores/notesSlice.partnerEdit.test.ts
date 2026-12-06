/**
 * notesSlice — the partner's live edit of a note (epic 18, story 2)
 *
 * `applyPartnerEdit` takes an edit the partner's device broadcast
 * (`note_edited`): it changes only the words and `edited_at` of a confirmed
 * note the thread shows whose STORED sender is the partner snapshot and whose
 * receiver is the signed-in user, only when the edit is later than the note's,
 * and rewrites the `love-notes` copy. Anything else changes nothing and logs
 * no error.
 *
 * A thread read never moves a shown note's words back (DW-723): a read sent
 * before an edit (the sender's accepted `editNote`, or the partner's applied
 * edit) and answered with the row as it was keeps the newer words, in state
 * and in the copy. A partner edit of a note the thread does not show while a
 * read is out is held for that read and applied to the pre-edit row it
 * answers with, only for a row the partner sent.
 *
 * The fake server computes a held read's answer when the hold is released, so
 * each read is landed on the rows the server held when it was sent.
 *
 * The same holds for an older page's read (DW-728), and a saved older note
 * waiting on the device to join the thread takes the edit at once, so it
 * joins with the new words and the copy keeps them.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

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
import type { NoteEdit } from '../../../src/stores/slices/notesSlice';
import {
  USER_A,
  USER_B,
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
  holdRead,
  readsHeld,
  deferred,
  READS,
} from './notesSliceCopyFixture';

const OUTSIDER = 'OUTSIDER-ID';
/** The partner's edit, a minute after the time the fake server stamps on this account's edits. */
const PARTNER_EDITED_AT = '2026-09-24T12:06:00.000000+00:00';
const EARLIER = '2026-09-24T12:01:00.000000+00:00';

const partnerEdit = (id: string, overrides: Partial<NoteEdit> = {}): NoteEdit => ({
  id,
  content: `note ${id}, corrected`,
  edited_at: PARTNER_EDITED_AT,
  ...overrides,
});

type Saved = { id: string; content: string; edited_at?: string | null };
const savedNote = (id: string) =>
  (savedCopies.get(key(USER_A)) as Saved[] | undefined)?.find((note) => note.id === id);

/**
 * A thread of three: the partner's note with a picture, this account's note,
 * and a note from someone who is not the partner snapshot (the pairing that
 * came before), all stored and shown.
 */
async function threadOfThree() {
  server.rows = [
    row('1', { image_url: `${PARTNER}/picture.jpg`, idempotency_key: 'key-1' }),
    row('2', { from_user_id: USER_A, to_user_id: PARTNER }),
    row('3', { from_user_id: OUTSIDER }),
  ];
  const store = createTestStore();
  await store.getState().fetchNotes();
  expect(stateIds(store), 'premise: the thread is loaded').toEqual(['1', '2', '3']);
  writeLocalCopy.mockClear();
  return store;
}

describe('notesSlice.applyPartnerEdit', () => {
  beforeEach(async () => {
    await resetCopyFixture();
  });

  it("changes only the words and edited time of the partner's note, keeps its place, and saves the copy", async () => {
    const store = await threadOfThree();
    const before = store.getState().notes[0];
    const others = store.getState().notes.slice(1);

    // The store reads only id, content and edited_at, whatever else is handed to it
    const applied = store.getState().applyPartnerEdit(
      {
        ...partnerEdit('1'),
        from_user_id: OUTSIDER,
        image_url: `${OUTSIDER}/forged.jpg`,
        created_at: '2020-01-01T00:00:00.000Z',
        couple_day_id: 'DAY',
      } as NoteEdit,
      PARTNER
    );

    expect(applied).toBe(true);
    expect(stateIds(store)).toEqual(['1', '2', '3']);
    expect(store.getState().notes[0]).toEqual({
      ...before,
      content: 'note 1, corrected',
      edited_at: PARTNER_EDITED_AT,
    });
    // The other notes are the very same objects
    expect(store.getState().notes.slice(1)).toEqual(others);
    expect(store.getState().notes[1]).toBe(others[0]);
    await vi.waitFor(() =>
      expect(savedNote('1')).toMatchObject({
        content: 'note 1, corrected',
        edited_at: PARTNER_EDITED_AT,
        image_url: `${PARTNER}/picture.jpg`,
      })
    );
    expect(writeLocalCopy).toHaveBeenCalledWith(USER_A, 'love-notes', expect.any(Array));
    expect(store.getState().notesError).toBeNull();
  });

  it('a later edit replaces an earlier one', async () => {
    const store = await threadOfThree();
    store.getState().applyPartnerEdit(partnerEdit('1', { edited_at: EARLIER }), PARTNER);

    const applied = store
      .getState()
      .applyPartnerEdit(partnerEdit('1', { content: 'again' }), PARTNER);

    expect(applied).toBe(true);
    expect(store.getState().notes[0]).toMatchObject({
      content: 'again',
      edited_at: PARTNER_EDITED_AT,
    });
  });

  it.each([
    ['older', EARLIER],
    ['the same', PARTNER_EDITED_AT],
  ])('ignores an edit whose edited time is %s as the words shown', async (_name, editedAt) => {
    const store = await threadOfThree();
    store.getState().applyPartnerEdit(partnerEdit('1', { content: 'the newest words' }), PARTNER);
    writeLocalCopy.mockClear();

    const applied = store
      .getState()
      .applyPartnerEdit(partnerEdit('1', { content: 'stale words', edited_at: editedAt }), PARTNER);

    expect(applied).toBe(false);
    expect(store.getState().notes[0]).toMatchObject({
      content: 'the newest words',
      edited_at: PARTNER_EDITED_AT,
    });
    expect(writeLocalCopy).not.toHaveBeenCalled();
  });

  it.each([
    ["the signed-in account's own note", '2', PARTNER],
    ['a note from someone other than the partner snapshot', '3', PARTNER],
    ["the partner's note, while the channel holds another partner", '1', OUTSIDER],
  ])('ignores an edit of %s', async (_name, id, partnerId) => {
    const store = await threadOfThree();
    const before = store.getState().notes;

    const applied = store.getState().applyPartnerEdit(partnerEdit(id), partnerId);

    expect(applied).toBe(false);
    expect(store.getState().notes).toBe(before);
    expect(writeLocalCopy).not.toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('ignores an edit of a note sent, while it is still unconfirmed', async () => {
    const store = await threadOfThree();
    store.setState({
      notes: [
        ...store.getState().notes,
        { ...row('q'), tempId: 'q', queued: true, sending: false, error: false },
      ],
    });
    const before = store.getState().notes;

    expect(store.getState().applyPartnerEdit(partnerEdit('q'), PARTNER)).toBe(false);
    expect(store.getState().notes).toBe(before);
  });

  it('E18-REQ-20: an edit of a note the thread has not loaded changes nothing and logs no error', async () => {
    const store = await threadOfThree();
    const before = store.getState().notes;

    const applied = store.getState().applyPartnerEdit(partnerEdit('99'), PARTNER);

    expect(applied).toBe(false);
    expect(store.getState().notes).toBe(before);
    expect(writeLocalCopy).not.toHaveBeenCalled();
    expect(console.error).not.toHaveBeenCalled();
    expect(console.warn).not.toHaveBeenCalled();
  });

  it.each([
    ['nobody is signed in', null],
    ['another account holds the session', USER_B],
  ])(
    'refuses the edit and writes no copy when %s: the stored note is not to them',
    async (_name, userId) => {
    const store = await threadOfThree();
    const before = store.getState().notes;
    store.setState({ userId, authSessionVersion: 2 });

    expect(store.getState().applyPartnerEdit(partnerEdit('1'), PARTNER)).toBe(false);
    expect(store.getState().notes).toBe(before);
    expect(writeLocalCopy).not.toHaveBeenCalled();
    }
  );

  it('writes no copy when the session ends between the edit applying and its copy write', async () => {
    const store = await threadOfThree();
    // A sign-out landing on the apply's own state change: the copy write comes
    // after it, and must check the session it was captured for
    const signOut = store.subscribe(() => {
      signOut();
      store.setState({ authSessionVersion: 2 });
    });

    expect(store.getState().applyPartnerEdit(partnerEdit('1'), PARTNER)).toBe(true);

    expect(store.getState().notes[0]).toMatchObject({ content: 'note 1, corrected' });
    expect(store.getState().authSessionVersion).toBe(2);
    expect(writeLocalCopy).not.toHaveBeenCalled();
  });
});

describe('DW-723: a thread read answered with the row as it was before an edit', () => {
  beforeEach(async () => {
    await resetCopyFixture();
  });

  describe.each(READS)('%s', (_name, options) => {
    it("keeps the words of this account's accepted edit, in state and in the copy", async () => {
      const store = await threadOfThree();
      const land = await holdRead(store, undefined, options);

      await store.getState().editNote('2', 'new words');
      expect(store.getState().notes[1]).toMatchObject({
        content: 'new words',
        edited_at: EDITED_AT,
      });

      await land();

      expect(stateIds(store)).toEqual(['1', '2', '3']);
      expect(store.getState().notes[1]).toMatchObject({
        content: 'new words',
        edited_at: EDITED_AT,
      });
      expect(savedNote('2')).toMatchObject({ content: 'new words', edited_at: EDITED_AT });
    });

    it("keeps the words of the partner's applied edit, in state and in the copy", async () => {
      const store = await threadOfThree();
      const land = await holdRead(store, undefined, options);

      expect(store.getState().applyPartnerEdit(partnerEdit('1'), PARTNER)).toBe(true);

      await land();

      expect(store.getState().notes[0]).toMatchObject({
        content: 'note 1, corrected',
        edited_at: PARTNER_EDITED_AT,
      });
      expect(savedNote('1')).toMatchObject({
        content: 'note 1, corrected',
        edited_at: PARTNER_EDITED_AT,
      });
    });
  });

  it("a read sent after the partner's edit has the last word: an unedited row replaces the words", async () => {
    const store = await threadOfThree();
    // Not one the server accepted: its row stays as stored
    expect(store.getState().applyPartnerEdit(partnerEdit('1'), PARTNER)).toBe(true);
    expect(store.getState().notes[0].content).toBe('note 1, corrected');

    await store.getState().fetchNotes();

    expect(store.getState().notes[0].content).toBe('note 1');
    expect(store.getState().notes[0].edited_at ?? null).toBeNull();
    expect(savedNote('1')).toMatchObject({ content: 'note 1', edited_at: null });
  });

  it('a row edited later than the words shown replaces them', async () => {
    const store = await threadOfThree();
    store.getState().applyPartnerEdit(partnerEdit('1', { edited_at: EARLIER }), PARTNER);
    server.rows = server.rows.map((r) =>
      r.id === '1' ? { ...r, content: 'edited again', edited_at: PARTNER_EDITED_AT } : r
    );

    await store.getState().fetchNotes();

    expect(store.getState().notes[0]).toMatchObject({
      content: 'edited again',
      edited_at: PARTNER_EDITED_AT,
    });
  });
});

describe("E18-REQ-20: the partner's edit of a note not yet shown, while a read is out", () => {
  beforeEach(async () => {
    await resetCopyFixture();
  });

  /** A thread whose first read is out: the server holds notes 1 to 3, nothing is shown yet. */
  async function firstReadOut() {
    server.rows = [
      row('1'),
      row('2', { from_user_id: USER_A, to_user_id: PARTNER }),
      row('3', { from_user_id: OUTSIDER }),
    ];
    const store = createTestStore();
    const land = await holdRead(store);
    expect(stateIds(store), 'premise: nothing is shown yet').toEqual([]);
    return { store, land };
  }

  it('is applied to the pre-edit row the read answers with, in state and in the copy', async () => {
    const { store, land } = await firstReadOut();

    expect(store.getState().applyPartnerEdit(partnerEdit('1'), PARTNER)).toBe(false);
    expect(stateIds(store)).toEqual([]);

    await land();

    expect(stateIds(store)).toEqual(['1', '2', '3']);
    expect(store.getState().notes[0]).toMatchObject({
      content: 'note 1, corrected',
      edited_at: PARTNER_EDITED_AT,
    });
    expect(savedNote('1')).toMatchObject({
      content: 'note 1, corrected',
      edited_at: PARTNER_EDITED_AT,
    });
  });

  it('is not applied to a row from another sender', async () => {
    const { store, land } = await firstReadOut();

    store.getState().applyPartnerEdit(partnerEdit('2'), PARTNER);
    store.getState().applyPartnerEdit(partnerEdit('3'), PARTNER);
    await land();

    expect(store.getState().notes[1]).toMatchObject({ content: 'note 2' });
    expect(store.getState().notes[1].edited_at).toBeUndefined();
    expect(store.getState().notes[2]).toMatchObject({ content: 'note 3' });
    expect(store.getState().notes[2].edited_at).toBeUndefined();
  });

  it('gives way to a row the server edited later than the held edit', async () => {
    server.rows = [row('1', { content: 'edited later', edited_at: PARTNER_EDITED_AT })];
    const store = createTestStore();
    const land = await holdRead(store);

    store.getState().applyPartnerEdit(partnerEdit('1', { edited_at: EARLIER }), PARTNER);
    await land();

    expect(store.getState().notes[0]).toMatchObject({
      content: 'edited later',
      edited_at: PARTNER_EDITED_AT,
    });
  });
});

describe("DW-728: the partner's edit of a note on an older page", () => {
  beforeEach(async () => {
    await resetCopyFixture();
  });

  /** Notes 1 to 3 on the server, the newest (3) shown, and an older page read of 1 and 2 out. */
  async function olderReadOut() {
    server.rows = [
      row('1'),
      row('2', { from_user_id: USER_A, to_user_id: PARTNER }),
      row('3'),
    ];
    const store = createTestStore();
    await store.getState().fetchNotes(1);
    expect(stateIds(store), 'premise: only the newest note is shown').toEqual(['3']);
    const answer = deferred();
    server.hold = answer.promise;
    const reading = store.getState().fetchOlderNotes(2);
    await readsHeld(1);
    return {
      store,
      land: async () => {
        answer.resolve();
        await reading;
        expect(store.getState().notesIsLoading).toBe(false);
      },
    };
  }

  it('is applied to the pre-edit row the older page answers with, in state and in the copy', async () => {
    const { store, land } = await olderReadOut();

    expect(store.getState().applyPartnerEdit(partnerEdit('1'), PARTNER)).toBe(false);
    await land();

    expect(stateIds(store)).toEqual(['1', '2', '3']);
    expect(store.getState().notes[0]).toMatchObject({
      content: 'note 1, corrected',
      edited_at: PARTNER_EDITED_AT,
    });
    expect(savedNote('1')).toMatchObject({
      content: 'note 1, corrected',
      edited_at: PARTNER_EDITED_AT,
    });
  });

  it("is not applied to the older page's row from another sender", async () => {
    const { store, land } = await olderReadOut();

    store.getState().applyPartnerEdit(partnerEdit('2'), PARTNER);
    await land();

    expect(stateIds(store)).toEqual(['1', '2', '3']);
    expect(store.getState().notes[1]).toMatchObject({ content: 'note 2' });
    expect(store.getState().notes[1].edited_at).toBeUndefined();
  });

  /**
   * Start-up on a saved copy of notes 0-59: the thread is 10-59 and 0-9 wait
   * on the device. Note 7 is this account's, the rest the partner's.
   */
  async function startUpOnLongCopy() {
    savedCopies.set(
      key(USER_A),
      Array.from({ length: 60 }, (_, i) =>
        i === 7 ? row('7', { from_user_id: USER_A, to_user_id: PARTNER }) : row(String(i))
      )
    );
    const store = createTestStore();
    await store.getState().showSavedNotes();
    expect(store.getState().notesOlderSaved, 'premise: older notes wait').toBe(true);
    expect(stateIds(store), 'premise: note 5 is not shown').not.toContain('5');
    writeLocalCopy.mockClear();
    return store;
  }

  it('a saved note waiting to join takes the edit: the copy keeps it and it joins edited', async () => {
    const store = await startUpOnLongCopy();
    const before = store.getState().notes;

    expect(store.getState().applyPartnerEdit(partnerEdit('5'), PARTNER)).toBe(false);
    expect(store.getState().applyPartnerEdit(partnerEdit('7'), PARTNER)).toBe(false);

    // The thread on screen is untouched; the copy holds the new words now
    expect(store.getState().notes).toBe(before);
    expect(store.getState().notesOlderSaved).toBe(true);
    await vi.waitFor(() =>
      expect(savedNote('5')).toMatchObject({
        content: 'note 5, corrected',
        edited_at: PARTNER_EDITED_AT,
      })
    );
    expect(savedNote('7')).toMatchObject({ content: 'note 7', edited_at: null });

    await store.getState().fetchOlderNotes(10);

    expect(stateIds(store).slice(0, 10)).toEqual(Array.from({ length: 10 }, (_, i) => String(i)));
    expect(store.getState().notes[5]).toMatchObject({
      content: 'note 5, corrected',
      edited_at: PARTNER_EDITED_AT,
    });
    expect(store.getState().notes[7]).toMatchObject({ content: 'note 7' });
    expect(store.getState().notes[7].edited_at ?? null).toBeNull();
  });

  it('a saved note whose page is already joining joins with the edit', async () => {
    const store = await startUpOnLongCopy();

    // The page (0-9) is taken as the join starts; the edit lands before it joins
    const joining = store.getState().fetchOlderNotes(10);
    expect(store.getState().applyPartnerEdit(partnerEdit('5'), PARTNER)).toBe(false);
    await joining;

    expect(store.getState().notesOlderSaved).toBe(false);
    expect(store.getState().notes[5]).toMatchObject({
      id: '5',
      content: 'note 5, corrected',
      edited_at: PARTNER_EDITED_AT,
    });
  });
});
