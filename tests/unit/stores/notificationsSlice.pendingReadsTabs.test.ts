/**
 * The bell's kept reads (`bell-pending-reads`, epic 12) shared by two open tabs:
 * every update of that one copy runs under BELL_PENDING_READS_LOCK, so a visit
 * kept in one tab is never lost to another tab's write. Each "tab" is its own
 * notifications-slice store over one fake-indexeddb, and `navigator.locks` is
 * a same-origin Web Locks stand-in that records who asked for a lock.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { create, type StateCreator } from 'zustand';

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: { from: vi.fn(), auth: {}, channel: vi.fn(), removeChannel: vi.fn(), rpc: vi.fn() },
  getPartnerId: vi.fn(),
  lookupPartnerId: vi.fn(),
  isSeedFallbackName: () => false,
}));

vi.mock('../../../src/services/localCopy', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/services/localCopy')>();
  return { ...actual, readLocalCopyStatus: vi.fn(actual.readLocalCopyStatus) };
});

import { openMyLoveDB } from '../../../src/services/dbSchema';
import { readLocalCopy, readLocalCopyStatus } from '../../../src/services/localCopy';
import { BELL_PENDING_READS_LOCK } from '../../../src/services/syncLock';
import {
  BELL_PENDING_READS_COPY_KIND,
  createNotificationsSlice,
  type NotificationsSlice,
} from '../../../src/stores/slices/notificationsSlice';
import { deferred, setOnline } from './accountDataFixtures';

const A = 'USER-A-ID';
const PARTNER = 'PARTNER-1';

type Tab = NotificationsSlice & {
  userId: string | null;
  authSessionVersion: number;
  partner: { id: string } | null;
  partnerKnown: boolean;
};

/** One open tab of the app, signed in as A and linked to PARTNER. */
function openTab() {
  const store = create<Tab>()(createNotificationsSlice as unknown as StateCreator<Tab>);
  store.setState({ userId: A, authSessionVersion: 1, partner: { id: PARTNER }, partnerKnown: true });
  return store;
}

/** Every lock name asked for, in order, by any tab. */
let lockRequests: string[] = [];

/** A same-origin Web Locks stand-in shared by every tab: a request waits for the holder to let go. */
function stubWebLocks() {
  const held = new Map<string, Promise<void>>();
  Object.defineProperty(navigator, 'locks', {
    configurable: true,
    value: {
      request: async (name: string, fn: (lock: object) => Promise<unknown>) => {
        lockRequests.push(name);
        while (held.has(name)) await held.get(name);
        const release = deferred<void>();
        held.set(name, release.promise);
        try {
          return await fn({ name });
        } finally {
          held.delete(name);
          release.settle();
        }
      },
    },
  });
}

/** Let the next kept-reads read finish, then hold its caller until the gate settles. */
function holdAfterNextCopyRead() {
  const gate = { ...deferred<void>(), reached: false };
  const status = vi.mocked(readLocalCopyStatus);
  const real = status.getMockImplementation()!;
  status.mockImplementationOnce(async (...args) => {
    const read = await real(...args);
    gate.reached = true;
    await gate.promise;
    return read;
  });
  return gate;
}

const savedPending = () => readLocalCopy<unknown>(A, BELL_PENDING_READS_COPY_KIND);

async function clearCopies(): Promise<void> {
  const db = await openMyLoveDB();
  try {
    await db.clear('local-copies');
  } finally {
    db.close();
  }
}

beforeEach(async () => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  lockRequests = [];
  stubWebLocks();
  setOnline(false);
  await clearCopies();
});

afterEach(async () => {
  delete (navigator as { locks?: unknown }).locks;
  setOnline(true);
  vi.restoreAllMocks();
  await clearCopies();
});

describe('two tabs keeping reads in the one copy', () => {
  it("keeps both visits when a second tab keeps one while the first is between its read and its write", async () => {
    const tab1 = openTab();
    const tab2 = openTab();
    const gate = holdAfterNextCopyRead();

    // Tab 1 has read the empty copy and is about to write its visit.
    const first = tab1.getState().markBellKindRead('love_note');
    await vi.waitFor(() => expect(gate.reached).toBe(true));

    // Tab 2 keeps its own visit: it either writes now, or waits for tab 1.
    let secondDone = false;
    const second = tab2
      .getState()
      .markBellKindRead('photo')
      .then(() => {
        secondDone = true;
      });
    await vi.waitFor(() =>
      expect(
        secondDone || lockRequests.filter((name) => name === BELL_PENDING_READS_LOCK).length === 2
      ).toBe(true)
    );

    gate.settle();
    await Promise.all([first, second]);

    expect(await savedPending()).toEqual({
      love_note: { at: expect.any(String), partner_id: PARTNER },
      photo: { at: expect.any(String), partner_id: PARTNER },
    });
  });
});
