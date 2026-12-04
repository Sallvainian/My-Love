/**
 * notesSlice — the banner when the partner lookup cannot renew an expired
 * sign-in because the server cannot be reached.
 *
 * With the stored access token expired, the lookup's session read has to renew
 * it. When that request gets no answer, the SDK answers no session and its own
 * `AuthRetryableFetchError`, and the session stays stored: nobody is signed
 * out. A send and a thread load then say the server could not be reached, never
 * the SDK's own words ("Failed to fetch") and never a sign-in sentence.
 *
 * Runs the real slice through the real `lookupPartnerId`; only the Supabase SDK
 * is faked, and it answers `getSession()` as the installed auth-js does.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';

let sessionResult: { data: { session: unknown }; error: unknown };
/** Every table a request went to: the lookup must stop at its session read. */
const tablesRead: string[] = [];

vi.mock('@supabase/supabase-js', async (importOriginal) => ({
  // The real check: the lookup asks it what kind of error the session read gave.
  isAuthRetryableFetchError: (await importOriginal<typeof import('@supabase/supabase-js')>())
    .isAuthRetryableFetchError,
  createClient: () => ({
    auth: {
      getSession: async () => sessionResult,
      // `supabaseClient` installs listeners at import time.
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
    from: (table: string) => {
      tablesRead.push(table);
      throw new Error(`unexpected request to ${table}`);
    },
    channel: () => ({ on: () => ({ subscribe: () => {} }) }),
    removeChannel: () => {},
    realtime: { setAuth: async () => {} },
  }),
}));

vi.mock('../../../src/api/ephemeralBroadcast', () => ({
  sendEphemeralBroadcast: vi.fn(async () => undefined),
}));

vi.mock('../../../src/services/loveNoteImageService', () => ({
  uploadCompressedBlob: vi.fn(),
  deleteLoveNoteImage: vi.fn(async () => undefined),
}));

import { NoteRefusedError } from '../../../src/stores/slices/notesSlice';
import {
  clearStores,
  createTestStore,
  queuedIds,
  signOutLiveStores,
} from './notesSliceQueueFixture';

const SERVER_UNREACHABLE = "Couldn't reach the server. Check your connection and try again.";

const picture = () => new File(['x'], 'p.jpg', { type: 'image/jpeg' });

describe('notesSlice: the partner lookup cannot renew an expired sign-in', () => {
  beforeEach(async () => {
    await clearStores();
    tablesRead.length = 0;
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { AuthRetryableFetchError } =
      await vi.importActual<typeof import('@supabase/supabase-js')>('@supabase/supabase-js');
    sessionResult = {
      data: { session: null },
      error: new AuthRetryableFetchError('Failed to fetch', 0),
    };
  });

  afterEach(() => {
    signOutLiveStores();
    vi.restoreAllMocks();
  });

  it('a picture send says the server could not be reached, and nothing is sent', async () => {
    const store = createTestStore();

    const refusal = await store
      .getState()
      .sendNote('look at this', picture())
      .then(
        () => null,
        (error: unknown) => error
      );

    expect(refusal).toBeInstanceOf(NoteRefusedError);
    expect((refusal as Error).message).toBe(SERVER_UNREACHABLE);
    expect(store.getState().notesError).toBe(SERVER_UNREACHABLE);
    expect(store.getState().notes).toEqual([]);
    expect(tablesRead).toEqual([]);
  });

  it('a text send with no partner loaded says the server could not be reached, and nothing is queued', async () => {
    const store = createTestStore({ partnerLoaded: false });

    await expect(store.getState().sendNote('keep these words')).rejects.toBeInstanceOf(
      NoteRefusedError
    );

    expect(store.getState().notesError).toBe(SERVER_UNREACHABLE);
    expect(store.getState().notes).toEqual([]);
    expect(await queuedIds()).toEqual([]);
    expect(tablesRead).toEqual([]);
  });

  it('opening Love Notes says the server could not be reached', async () => {
    const store = createTestStore();

    await store.getState().fetchNotes();

    expect(store.getState().notesIsLoading).toBe(false);
    expect(store.getState().notesError).toBe(SERVER_UNREACHABLE);
    expect(tablesRead).toEqual([]);
  });
});
