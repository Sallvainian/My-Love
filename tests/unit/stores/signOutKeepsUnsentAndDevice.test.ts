/**
 * Sign-out keeps what was not sent yet, and what belongs to the device
 *
 * `clearAuth` starts `deleteAccountData` (authSlice.ts), which deletes the
 * outgoing account's saved copies, cached images and synced moods without
 * being awaited. Two things must come through it untouched:
 *
 * - a love note still waiting in `note-queue`, which its owner sends at their
 *   next sign-in (AUTH-16, NOTES-23);
 * - the welcome screen's last-shown time (`lastWelcomeView` in localStorage),
 *   which belongs to the device and not to an account (AUTH-16).
 *
 * Drives the composed `useAppStore` against fake-indexeddb, through the real
 * queue, local-copy and delete services. Only Supabase and the broadcast are
 * faked, by `notesSliceQueueFixture.ts`. Each test first waits for sign-out's
 * deletes and sees the saved thread gone, so "still there" is read after the
 * deletes ran and not before them.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: {
    from: (table: string) => fakeFrom(table),
    auth: {},
    channel: vi.fn(),
    removeChannel: vi.fn(),
  },
  getPartnerId: vi.fn(async () => (server.lookup.status === 'linked' ? server.lookup.partnerId : null)),
  lookupPartnerId: vi.fn(async () => server.lookup),
}));

vi.mock('../../../src/api/ephemeralBroadcast', () => ({
  sendEphemeralBroadcast: (topic: string, event: string, payload: unknown) =>
    sendEphemeralBroadcast(topic, event, payload),
}));

vi.mock('../../../src/services/loveNoteImageService', () => ({
  uploadCompressedBlob: (blob: Blob, userId: string) => uploadCompressedBlob(blob, userId),
  deleteLoveNoteImage: vi.fn(async () => undefined),
}));

// Call-through spies on the sign-out deletes and cancel, so a test can wait for them.
vi.mock('../../../src/services/localCopy', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/services/localCopy')>();
  return { ...actual, deleteAccountCopies: vi.fn(actual.deleteAccountCopies) };
});
vi.mock('../../../src/services/imageCache', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/services/imageCache')>();
  return { ...actual, deleteAccountImages: vi.fn(actual.deleteAccountImages) };
});
vi.mock('../../../src/services/dateReminders', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/services/dateReminders')>();
  return { ...actual, cancelDateReminders: vi.fn(actual.cancelDateReminders) };
});

import { cancelDateReminders } from '../../../src/services/dateReminders';
import { deleteAccountImages } from '../../../src/services/imageCache';
import {
  deleteAccountCopies,
  readLocalCopy,
  writeLocalCopy,
} from '../../../src/services/localCopy';
import { moodService } from '../../../src/services/moodService';
import { enqueueNote, listQueuedNotes } from '../../../src/services/noteQueue';
import { ACCOUNT_OWNER_STORAGE_KEY } from '../../../src/stores/slices/authSlice';
import { LOVE_NOTES_COPY_KIND } from '../../../src/stores/slices/notesSlice';
import { useAppStore } from '../../../src/stores/useAppStore';
import { WELCOME_SPLASH_KEY } from '../../support/helpers/welcome-splash';
import { accountDeletesSettled } from './accountDataFixtures';
import {
  A,
  clearStores,
  fakeFrom,
  PARTNER,
  queued,
  queuedIds,
  SAVED_COPY_ROW,
  sendEphemeralBroadcast,
  server,
  setOnline,
  stubOnline,
  uploadCompressedBlob,
} from './notesSliceQueueFixture';

type SetStateArg = Parameters<typeof useAppStore.setState>[0];

function state() {
  return useAppStore.getState();
}

/** Every delete and cancel sign-out has started so far has finished. */
const signOutDeletesFinished = () =>
  accountDeletesSettled(
    vi.mocked(deleteAccountCopies),
    vi.mocked(deleteAccountImages),
    vi.mocked(moodService.deleteSyncedForUser),
    vi.mocked(cancelDateReminders)
  );

/** The account's saved Love Notes thread on this device, or null when it has none. */
const savedThread = () => readLocalCopy<unknown>(A, LOVE_NOTES_COPY_KIND);

beforeEach(async () => {
  vi.clearAllMocks();
  server.reset();
  setOnline(true);
  stubOnline();
  sendEphemeralBroadcast.mockResolvedValue(undefined);
  vi.spyOn(moodService, 'deleteSyncedForUser');
  localStorage.removeItem(ACCOUNT_OWNER_STORAGE_KEY);
  localStorage.removeItem(WELCOME_SPLASH_KEY);
  // An empty rotation pool keeps a sign-in from starting a pool reload
  // (`reloadRotationPool` in authSlice.ts), so there is none to wait for.
  useAppStore.setState({ messages: [], currentMessage: null } as unknown as SetStateArg);
  state().clearAuth();
  state().setAuthUser(A, 'a@example.com');
  await signOutDeletesFinished();
  // After the identity setup: a sign-out's deletes are not awaited by it.
  await clearStores();
  // The device as this account left it: its thread saved from an earlier read.
  await writeLocalCopy(A, LOVE_NOTES_COPY_KIND, [SAVED_COPY_ROW]);
});

afterEach(async () => {
  // Signed out, so no drain retry timer outlives the test.
  state().clearAuth();
  // Before the spies are restored, which drops their recorded calls.
  await signOutDeletesFinished();
  vi.restoreAllMocks();
  localStorage.removeItem(ACCOUNT_OWNER_STORAGE_KEY);
  localStorage.removeItem(WELCOME_SPLASH_KEY);
  await clearStores();
});

describe('sign-out with a love note still waiting to be sent', () => {
  it('keeps the note through the deletes, and its owner sends it once at the next sign-in', async () => {
    const note = queued('queued-before-sign-out', 'written before signing out');
    await enqueueNote(note);
    // Both are on the device when sign-out runs, or it has nothing to delete or keep.
    expect(await savedThread()).toEqual([SAVED_COPY_ROW]);
    expect(await listQueuedNotes(A)).toEqual([note]);

    state().clearAuth();
    await signOutDeletesFinished();

    // The deletes ran: the saved thread is gone. The unsent note is not.
    expect(state().userId).toBeNull();
    expect(deleteAccountCopies).toHaveBeenCalledExactlyOnceWith(A);
    expect(await savedThread()).toBeNull();
    expect(await listQueuedNotes(A)).toEqual([note]);
    expect(server.upserts).toBe(0);

    state().setAuthUser(A, 'a@example.com');
    await state().drainQueuedNotes();

    expect(
      server.rows.map((row) => [row.from_user_id, row.to_user_id, row.content, row.idempotency_key])
    ).toEqual([[A, PARTNER, 'written before signing out', 'queued-before-sign-out']]);
    expect(server.upserts).toBe(1);
    expect(await queuedIds()).toEqual([]);
  });
});

describe("sign-out and the device's own settings", () => {
  it("keeps the welcome screen's last-shown time", async () => {
    // The device, not the account, saw the welcome screen: the next person to
    // sign in here is not shown it again before the hour is up.
    const lastShown = String(new Date('2026-12-03T15:00:00.000Z').getTime());
    localStorage.setItem(WELCOME_SPLASH_KEY, lastShown);
    expect(await savedThread()).toEqual([SAVED_COPY_ROW]);

    state().clearAuth();
    await signOutDeletesFinished();

    // The deletes ran: the saved thread is gone.
    expect(state().userId).toBeNull();
    expect(deleteAccountCopies).toHaveBeenCalledExactlyOnceWith(A);
    expect(await savedThread()).toBeNull();
    expect(localStorage.getItem(WELCOME_SPLASH_KEY)).toBe(lastShown);
  });
});
