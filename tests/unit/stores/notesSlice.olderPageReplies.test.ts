/**
 * notesSlice — an older page lands with its question boxes already filled (DW-577)
 *
 * `fetchOlderNotes` reads the reply day of every note in the page that names
 * one before the page goes into `notes`, so no row above a reader grows after
 * the page has landed (the list keeps a reader's place for a page arriving,
 * not for a row above them changing height afterwards). A page asked for
 * before a reply's box kept the thread's place is dropped, whether it finishes
 * before Back or after (epic 15 story 1). Same fakes as
 * `notesSlice.reply.test.ts`; only Supabase, the broadcast and the day read
 * are faked.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { AccountDataError } from '../../../src/services/accountDataError';
import type { LoveNote } from '../../../src/types/models';
import { dailySnapshot, revealSnapshot } from './dailyQuestionFixture';
import {
  A,
  clearStores,
  createTestStore,
  fakeFrom,
  PARTNER,
  sendEphemeralBroadcast,
  server,
  serverRow,
  setOnline,
  signOutLiveStores,
  stubOnline,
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

const DAY_ID = dailySnapshot().day_id;
const OTHER_DAY_ID = '00000000-0000-4000-8000-0000000000d2';
/** A place a reply's box keeps: Virtuoso's snapshot, the tapped note, the list's width. */
const KEPT_PLACE = { snapshot: { ranges: [], scrollTop: 900 }, noteId: 'newer', width: 476 };

/** The partner's side of the same day: their pick first. */
const READER_BOX = {
  day: '2026-11-05',
  question: { this: 'Beach day', that: 'Mountain day' },
  myChoice: 'that',
  partnerChoice: 'this',
} as const;

const answerWith = () => fetchDailyDayById.mockResolvedValue(revealSnapshot('that', 'this'));

const replyRow = (id: string, dayId: string | null, createdAt: string) => ({
  ...serverRow({ id, content: `note ${id}`, idempotency_key: `k-${id}`, created_at: createdAt }),
  from_user_id: PARTNER,
  to_user_id: A,
  couple_day_id: dayId,
});

/** The thread on screen: one newer note, so the page under test is the older one. */
const NEWER: LoveNote = {
  id: 'newer',
  from_user_id: PARTNER,
  to_user_id: A,
  content: 'newer note',
  created_at: '2026-11-06T10:00:00.000000+00:00',
};

function threadWithOlderPage(rows: ReturnType<typeof replyRow>[]) {
  server.rows = rows;
  const store = createTestStore();
  store.setState({ notes: [NEWER], notesHasMore: true });
  return store;
}

/** Wait for a read to start and hold it, returning how to release it. */
function holdTheRead() {
  let release: (value: unknown) => void = () => {};
  fetchDailyDayById.mockReturnValue(new Promise((resolve) => (release = resolve)));
  return () => release(revealSnapshot('that', 'this'));
}

describe('notesSlice an older page lands with its question boxes filled', () => {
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
    vi.restoreAllMocks();
  });

  it('holds the page back, spinner up, until the box read is answered, then lands it with the box on its note', async () => {
    const release = holdTheRead();
    const store = threadWithOlderPage([
      replyRow('o1', DAY_ID, '2026-11-05T10:00:00.000000+00:00'),
      replyRow('o2', null, '2026-11-05T10:01:00.000000+00:00'),
    ]);

    const load = store.getState().fetchOlderNotes();
    await vi.waitFor(() => expect(fetchDailyDayById).toHaveBeenCalledWith(DAY_ID));

    expect(store.getState().notes.map((n) => n.id)).toEqual(['newer']);
    expect(store.getState().notesIsLoading).toBe(true);

    release();
    await load;

    expect(store.getState().notesIsLoading).toBe(false);
    expect(store.getState().notes.map((n) => n.id)).toEqual(['o1', 'o2', 'newer']);
    // The box is on the note in the same write that put the page in: nothing
    // lands plain and fills afterwards
    expect(store.getState().notes[0].replyDay).toEqual(READER_BOX);
    expect(store.getState().notes[1].replyDay).toBeUndefined();
    expect(fetchDailyDayById).toHaveBeenCalledTimes(1);
  });

  it('never has the page in notes without its box, in any state it passes through', async () => {
    answerWith();
    const store = threadWithOlderPage([replyRow('o1', DAY_ID, '2026-11-05T10:00:00.000000+00:00')]);
    const seen: Array<unknown> = [];
    store.subscribe((state) => {
      const page = state.notes.find((n) => n.id === 'o1');
      if (page) seen.push(page.replyDay);
    });

    await store.getState().fetchOlderNotes();

    expect(seen.length).toBeGreaterThan(0);
    expect(seen).not.toContain(undefined);
  });

  it('a failed read lands the page with that note plain; the other note keeps its box', async () => {
    const store = threadWithOlderPage([
      replyRow('o1', DAY_ID, '2026-11-05T10:00:00.000000+00:00'),
      replyRow('o2', OTHER_DAY_ID, '2026-11-05T10:01:00.000000+00:00'),
    ]);
    // Only the first day's read fails; the second answers
    fetchDailyDayById.mockImplementation(async (dayId: string) => {
      if (dayId === DAY_ID) throw new AccountDataError('transport', 'down');
      return revealSnapshot('that', 'this');
    });

    await store.getState().fetchOlderNotes();

    expect(store.getState().notes.map((n) => n.id)).toEqual(['o1', 'o2', 'newer']);
    expect(store.getState().notes[0].replyDay).toBeUndefined();
    expect(store.getState().notes[1].replyDay).toEqual(READER_BOX);
    expect(store.getState().notesError).toBeNull();
    expect(store.getState().notesIsLoading).toBe(false);
  });

  it('a sign-out during the read writes nothing', async () => {
    const release = holdTheRead();
    const store = threadWithOlderPage([replyRow('o1', DAY_ID, '2026-11-05T10:00:00.000000+00:00')]);

    const load = store.getState().fetchOlderNotes();
    await vi.waitFor(() => expect(fetchDailyDayById).toHaveBeenCalled());
    expect(store.getState().notes.map((n) => n.id), 'the page is held back').toEqual(['newer']);
    const next = { ...NEWER, id: 'next-session' };
    store.setState({
      userId: A,
      authSessionVersion: store.getState().authSessionVersion + 1,
      notes: [next],
    });
    release();
    await load;

    expect(store.getState().notes).toEqual([next]);
  });

  it('a thread replaced during the read drops the page', async () => {
    const release = holdTheRead();
    const store = threadWithOlderPage([replyRow('o1', DAY_ID, '2026-11-05T10:00:00.000000+00:00')]);

    const load = store.getState().fetchOlderNotes();
    await vi.waitFor(() => expect(fetchDailyDayById).toHaveBeenCalled());
    expect(store.getState().notes.map((n) => n.id), 'the page is held back').toEqual(['newer']);
    // A refresh replaces the thread: server rows for fetchNotes
    server.rows = [replyRow('fresh', null, '2026-11-06T11:00:00.000000+00:00')];
    fetchDailyDayById.mockClear();
    await store.getState().fetchNotes();
    release();
    await load;

    expect(store.getState().notes.map((n) => n.id)).toEqual(['fresh']);
  });

  it('a place kept during the read (a reply box tapped) drops the page, which a later ask lands', async () => {
    const release = holdTheRead();
    const store = threadWithOlderPage([replyRow('o1', DAY_ID, '2026-11-05T10:00:00.000000+00:00')]);

    const load = store.getState().fetchOlderNotes();
    await vi.waitFor(() => expect(fetchDailyDayById).toHaveBeenCalled());
    store.getState().keepNoteThreadPlace(KEPT_PLACE);
    release();
    await load;

    expect(store.getState().notes.map((n) => n.id), 'nothing lands above the kept place').toEqual([
      'newer',
    ]);
    expect(store.getState().notesIsLoading).toBe(false);
    expect(store.getState().notesHasMore, 'the page is still there to ask for').toBe(true);

    // Back: Love Notes takes the place, and the restored list asks again
    store.getState().dropNoteThreadPlace();
    answerWith();
    await store.getState().fetchOlderNotes();

    expect(store.getState().notes.map((n) => n.id)).toEqual(['o1', 'newer']);
    expect(store.getState().notes[0].replyDay).toEqual(READER_BOX);
  });

  it('a page asked for before the tap, landing after Back has taken the place, is dropped too', async () => {
    const release = holdTheRead();
    const store = threadWithOlderPage([replyRow('o1', DAY_ID, '2026-11-05T10:00:00.000000+00:00')]);

    const load = store.getState().fetchOlderNotes();
    await vi.waitFor(() => expect(fetchDailyDayById).toHaveBeenCalled());
    store.getState().keepNoteThreadPlace(KEPT_PLACE);
    // Back: Love Notes mounts and takes the place before the page lands
    store.getState().dropNoteThreadPlace();
    release();
    await load;

    expect(
      store.getState().notes.map((n) => n.id),
      'nothing lands above the restored place'
    ).toEqual(['newer']);
    expect(store.getState().notesIsLoading).toBe(false);
    expect(store.getState().notesHasMore).toBe(true);
  });

  it('a note removed while its page was read does not land', async () => {
    const release = holdTheRead();
    const store = threadWithOlderPage([
      replyRow('o1', DAY_ID, '2026-11-05T10:00:00.000000+00:00'),
      replyRow('o2', null, '2026-11-05T10:01:00.000000+00:00'),
    ]);

    const load = store.getState().fetchOlderNotes();
    await vi.waitFor(() => expect(fetchDailyDayById).toHaveBeenCalled());
    store.setState({ notesPendingRemoval: ['o2'] });
    release();
    await load;

    expect(store.getState().notes.map((n) => n.id)).toEqual(['o1', 'newer']);
  });

  it('a page with no replies is not delayed: no reply-day read is made', async () => {
    const store = threadWithOlderPage([
      replyRow('o1', null, '2026-11-05T10:00:00.000000+00:00'),
      replyRow('o2', null, '2026-11-05T10:01:00.000000+00:00'),
    ]);

    await store.getState().fetchOlderNotes();

    expect(store.getState().notes.map((n) => n.id)).toEqual(['o1', 'o2', 'newer']);
    expect(fetchDailyDayById).not.toHaveBeenCalled();
  });

  it('reads each distinct day once, however many notes in the page name it', async () => {
    answerWith();
    const store = threadWithOlderPage([
      replyRow('o1', DAY_ID, '2026-11-05T10:00:00.000000+00:00'),
      replyRow('o2', DAY_ID, '2026-11-05T10:01:00.000000+00:00'),
    ]);

    await store.getState().fetchOlderNotes();

    expect(fetchDailyDayById).toHaveBeenCalledTimes(1);
    expect(store.getState().notes.map((n) => n.replyDay)).toEqual([READER_BOX, READER_BOX, undefined]);
  });
});
