/**
 * Shared fakes and helpers for the notesSlice `love-notes` local-copy specs
 * (`notesSlice.localCopy.test.ts`, `notesSlice.localCopyWrites.test.ts`,
 * `notesSlice.edit.test.ts`, `notesSlice.staleRead.test.ts`,
 * `notesSlice.partnerEdit.test.ts`): the fake server behind `supabase.from` and
 * `supabase.rpc('edit_love_note')`, the `vi.fn`s the per-file mocks of
 * `supabaseClient` and `localCopy` delegate to, the saved-copy map, and the
 * store and assertion helpers. The mocks themselves stay in each test file.
 */
import { expect, vi, type Mock } from 'vitest';
import { create, type StateCreator } from 'zustand';
import { openMyLoveDB } from '../../../src/services/dbSchema';
import type { LoveNote } from '../../../src/types/models';
import {
  createNotesSlice,
  LOVE_NOTES_COPY_KIND,
  type NotesSlice,
} from '../../../src/stores/slices/notesSlice';

export const USER_A = 'USER-A-ID';
export const PARTNER = 'PARTNER-ID';
export const USER_B = 'USER-B-ID';

type Row = Required<Pick<LoveNote, 'id' | 'from_user_id' | 'to_user_id' | 'content' | 'created_at'>> & {
  image_url: string | null;
  /** The view is `select *`: rows carry the key the sender composed with. */
  idempotency_key?: string;
  /** Server time of the last accepted edit (`edit_love_note`), or null. */
  edited_at?: string | null;
};

/** What the fake server answers, and how. */
export const server = {
  rows: [] as Row[],
  /** Hold the next page read until released (account-switch cases). */
  hold: null as Promise<void> | null,
  /** Page reads that have reached `hold` and are parked on it. */
  heldReads: 0,
  /** How many of the next page reads get no answer (see `stalledRead`). */
  stallReads: 0,
  /** Page reads that got no answer and wait on their signal. */
  stalledReads: 0,
  /** What the page read answers with instead of rows: a PostgREST error, or a fetch that failed. */
  readError: null as {
    message: string;
    code?: string;
    details?: string | null;
    hint?: string | null;
  } | null,
  insertError: null as { message: string; code?: string; details?: string; hint?: string } | null,
  removalError: null as { message: string } | null,
  /** Commit the next insert, then hold its reply until released. */
  insertHold: null as Promise<void> | null,
  seq: 0,
  /** What `edit_love_note` answers instead of the edited row: a PostgREST error. */
  editError: null as {
    message: string;
    code: string;
    details?: string | null;
    hint?: string | null;
  } | null,
  /** Hold the next edit's answer (after the row is written) until released. */
  editHold: null as Promise<void> | null,
  /** Every `edit_love_note` call's arguments, in order. */
  editCalls: [] as { p_note_id: string; p_content: string }[],
};

/** The instant the fake server stamps on an accepted edit. */
export const EDITED_AT = '2026-09-24T12:05:00.000000+00:00';

/**
 * `supabase.rpc`: only `edit_love_note`, which writes the row's words and
 * `edited_at` and answers `[{ id, content, edited_at }]`, or `server.editError`.
 */
export function fakeRpc(name: string, args: { p_note_id: string; p_content: string }) {
  if (name !== 'edit_love_note') throw new Error(`unmodelled rpc ${name}`);
  const run = async () => {
    server.editCalls.push(args);
    if (server.editError) return { data: null, error: server.editError };
    // A new row object: the store may hold the one a read answered with
    server.rows = server.rows.map((r) =>
      r.id === args.p_note_id ? { ...r, content: args.p_content, edited_at: EDITED_AT } : r
    );
    if (server.editHold) await server.editHold;
    return {
      data: [{ id: args.p_note_id, content: args.p_content, edited_at: EDITED_AT }],
      error: null,
    };
  };
  return { abortSignal: () => run() };
}

/**
 * A page read on a stalled socket: it answers only when the signal it was
 * given (`abortSignal`) aborts, with the error postgrest-js gives for a fetch
 * its time limit ended, and with no signal it never answers.
 */
function stalledRead(signal: AbortSignal | undefined) {
  return new Promise<{ data: null; error: unknown }>((resolve) => {
    signal?.addEventListener('abort', () =>
      resolve({
        data: null,
        error: { message: 'TimeoutError: signal timed out', details: '', hint: '', code: '' },
      })
    );
  });
}

function readBuilder() {
  let before: string | null = null;
  let take = 50;
  let signal: AbortSignal | undefined;
  const api = {
    select: () => api,
    or: () => api,
    order: () => api,
    lt: (_col: string, value: string) => {
      before = value;
      return api;
    },
    limit: (n: number) => {
      take = n;
      return api;
    },
    abortSignal: (given: AbortSignal) => {
      signal = given;
      return api;
    },
    then(onFulfilled: (r: { data: Row[] | null; error: unknown }) => unknown, onRejected?: (e: unknown) => unknown) {
      const run = async () => {
        if (server.stallReads > 0) {
          server.stallReads -= 1;
          server.stalledReads += 1;
          return stalledRead(signal);
        }
        if (server.hold) {
          server.heldReads += 1;
          await server.hold;
        }
        if (server.readError) return { data: null, error: server.readError };
        const newestFirst = server.rows
          .filter((row) => before === null || row.created_at < before)
          .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
          .slice(0, take);
        return { data: newestFirst, error: null };
      };
      return run().then(onFulfilled, onRejected);
    },
  };
  return api;
}

export function fakeFrom(table: string) {
  if (table === 'love_notes_visible') return readBuilder();
  if (table === 'love_note_removals') {
    return {
      upsert: async () => ({ data: null, error: server.removalError }),
    };
  }
  if (table === 'love_notes') {
    let payload: (Omit<Row, 'id' | 'created_at'> & { idempotency_key: string }) | null = null;
    const api = {
      upsert: (values: Omit<Row, 'id' | 'created_at'> & { idempotency_key: string }) => {
        payload = values;
        return api;
      },
      select: () => api,
      eq: () => api,
      abortSignal: () => api,
      maybeSingle: async () => {
        if (!payload) return { data: null, error: null };
        if (server.insertError) return { data: null, error: server.insertError };
        server.seq += 1;
        const row: Row = {
          id: `server-${server.seq}`,
          from_user_id: payload.from_user_id,
          to_user_id: payload.to_user_id,
          content: payload.content,
          image_url: payload.image_url,
          idempotency_key: payload.idempotency_key,
          created_at: `2026-09-24T12:00:0${server.seq}.000000+00:00`,
        };
        server.rows.push(row);
        if (server.insertHold) await server.insertHold;
        return { data: { ...row }, error: null };
      },
    };
    return api;
  }
  throw new Error(`unmodelled table ${table}`);
}

export const getPartnerId: Mock = vi.fn();
export const lookupPartnerId: Mock = vi.fn();

export const savedCopies = new Map<string, unknown>();
export const readLocalCopy: Mock = vi.fn();
export const writeLocalCopy: Mock = vi.fn();
export const registerLocalCopy: Mock = vi.fn();

/**
 * What every test of a copy spec starts from, for its `beforeEach`: an empty
 * note queue, every mock reset and the console quiet, the fake server and the
 * saved copies as new, and the mocks answering for a linked account whose
 * copies are read from and written to `savedCopies`. A field added to
 * `server` is reset here.
 */
export async function resetCopyFixture() {
  const db = await openMyLoveDB();
  await db.clear('note-queue');
  db.close();
  vi.resetAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  savedCopies.clear();
  server.rows = [];
  server.hold = null;
  server.heldReads = 0;
  server.stallReads = 0;
  server.stalledReads = 0;
  server.readError = null;
  server.insertError = null;
  server.removalError = null;
  server.insertHold = null;
  server.seq = 0;
  server.editError = null;
  server.editHold = null;
  server.editCalls = [];
  readLocalCopy.mockImplementation(async (userId: string, kind: string) =>
    savedCopies.has(`${userId}|${kind}`) ? savedCopies.get(`${userId}|${kind}`) : null
  );
  writeLocalCopy.mockImplementation(async (userId: string, kind: string, value: unknown) => {
    savedCopies.set(`${userId}|${kind}`, value);
  });
  lookupPartnerId.mockResolvedValue({ status: 'linked', partnerId: PARTNER });
  getPartnerId.mockResolvedValue(PARTNER);
}

type TestStore = NotesSlice & { userId: string | null; authSessionVersion: number };

export function createTestStore() {
  const store = create<TestStore>()(createNotesSlice as unknown as StateCreator<TestStore>);
  store.setState({ userId: USER_A, authSessionVersion: 1 });
  return store;
}

export function row(id: string, overrides: Partial<Row> = {}): Row {
  return {
    id,
    from_user_id: PARTNER,
    to_user_id: USER_A,
    content: `note ${id}`,
    image_url: null,
    created_at: `2026-09-20T10:00:${id.padStart(2, '0').slice(-2)}.000000+00:00`,
    ...overrides,
  };
}

export const key = (userId: string) => `${userId}|${LOVE_NOTES_COPY_KIND}`;
export const savedIds = (userId = USER_A) =>
  (savedCopies.get(key(userId)) as { id: string }[] | undefined)?.map((n) => n.id);
export const stateIds = (store: ReturnType<typeof createTestStore>) =>
  store.getState().notes.map((n) => n.id);

export function deferred<T = void>() {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

/** The two reads that redraw the thread: Love Notes opening, and the refresher. */
export const READS = [
  ['the read Love Notes sends as it opens', undefined],
  ['the refresh on signed-in start and reconnect', { keepOlder: true }],
] as const;

/** Waits until `n` page reads in this test are parked on `server.hold`. */
export const readsHeld = (n: number) => vi.waitFor(() => expect(server.heldReads).toBe(n));

/**
 * A read of `store`'s thread, parked on the server. The function it answers
 * with lands the read on the rows the server held when it was sent, or on
 * `rows`.
 */
export async function holdRead(
  store: ReturnType<typeof createTestStore>,
  limit?: number,
  options?: { keepOlder?: boolean }
) {
  const answer = deferred();
  server.hold = answer.promise;
  const reading = store.getState().fetchNotes(limit, options);
  await readsHeld(1);
  const whenSent = [...server.rows];
  return async (rows = whenSent) => {
    server.rows = rows;
    answer.resolve();
    await reading;
    expect(store.getState().notesIsLoading).toBe(false);
  };
}

/**
 * The server cannot be reached while `navigator.onLine` stays true: the
 * partner lookup answers as the real one does when its read gets no answer,
 * with the browser's own error text as the reason, marked unreachable.
 */
export function goOffline() {
  lookupPartnerId.mockResolvedValue({
    status: 'error',
    reason: 'TypeError: Failed to fetch',
    unreachable: true,
  });
  getPartnerId.mockResolvedValue(null);
}
