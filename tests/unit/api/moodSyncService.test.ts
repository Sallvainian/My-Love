/**
 * moodSyncService — duplicate-mood spec coverage (Goal A)
 *
 * Drives the real moodApi against an in-memory moods table that enforces the
 * (user_id, created_at) unique key, so "how many rows exist afterwards" is an
 * observable outcome rather than an assertion about call shapes.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeMoodsBackend, fakeUuid } from './fakeMoodsBackend';

const backend = new FakeMoodsBackend();

/** Session the service scopes its IndexedDB read by. Overridden per test. */
let currentSession: { user: { id: string } } | null = null;

vi.mock('@/api/supabaseClient', () => ({
  supabase: {
    from: (table: string) => backend.client().from(table),
    auth: {
      getSession: async () => ({ data: { session: currentSession } }),
    },
  },
  getPartnerId: vi.fn(),
}));

vi.mock('@/services/moodService', () => ({
  moodService: {
    getUnsyncedMoods: vi.fn(),
    markAsSynced: vi.fn(),
  },
}));

/** Every (topic, event, payload) the service handed to the broadcast queue. */
const sentBroadcasts: Array<{ topic: string; event: string; payload: Record<string, unknown> }> =
  [];

vi.mock('@/api/ephemeralBroadcast', () => ({
  sendEphemeralBroadcast: async (
    topic: string,
    event: string,
    payload: Record<string, unknown>
  ) => {
    sentBroadcasts.push({ topic, event, payload });
  },
}));

import { moodSyncService } from '@/api/moodSyncService';
import { getPartnerId } from '@/api/supabaseClient';
import { parseMoodBroadcast } from '@/api/validation/broadcastSchemas';
import { moodSyncFingerprint } from '@/services/moodSyncPayload';
import { moodService } from '@/services/moodService';
import type { MoodEntry } from '@/types';

const mockedMoodService = vi.mocked(moodService);
const mockedGetPartnerId = vi.mocked(getPartnerId);

const USER_ID = fakeUuid(910001);
const LOG_TIME = '2026-01-26T23:52:29.297Z';

function pendingMood(overrides: Partial<MoodEntry> = {}): MoodEntry {
  return {
    id: 1,
    userId: USER_ID,
    mood: 'happy',
    moods: ['happy'],
    note: 'original',
    date: '2026-01-26',
    timestamp: new Date(LOG_TIME),
    synced: false,
    ...overrides,
  };
}

/** Run syncPendingMoods to completion, driving the retry backoff timers */
async function runSync(): Promise<{
  synced: number;
  failed: number;
  deferred: number;
  errors: string[];
}> {
  const pending = moodSyncService.syncPendingMoods();
  await vi.advanceTimersByTimeAsync(30_000);
  return pending;
}

describe('moodSyncService.syncPendingMoods', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    backend.reset();
    sentBroadcasts.length = 0;
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    currentSession = { user: { id: USER_ID } };
    mockedGetPartnerId.mockResolvedValue(null);
    mockedMoodService.markAsSynced.mockResolvedValue('cleared');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('a batch with one invalid sibling', () => {
    /**
     * Syncs one mood with no recognized value next to a valid one that needs
     * normalizing — the scenario swMoodSync.test.ts splits the same way.
     */
    async function syncMixedBatch() {
      const invalid = pendingMood({ id: 2, mood: 'unknown', moods: [null] } as unknown as Partial<MoodEntry>);
      const valid = pendingMood({ mood: 'loved', moods: ['sad', null, 'happy', 'sad'] } as unknown as Partial<MoodEntry>);
      mockedMoodService.getUnsyncedMoods.mockResolvedValue([invalid, valid]);
      const result = await runSync();
      return { invalid, valid, result };
    }

    it('reports one success and one failure, deferring nothing', async () => {
      const { result } = await syncMixedBatch();
      expect(result).toMatchObject({ synced: 1, failed: 1, deferred: 0 });
    });

    it('writes only the valid mood, with normalized values', async () => {
      await syncMixedBatch();
      expect(backend.rows).toHaveLength(1);
      expect(backend.rows[0]).toMatchObject({ mood_type: 'loved', mood_types: ['sad', 'happy', 'sad'] });
    });

    it('marks only the valid mood synced, under its server row and fingerprint', async () => {
      const { valid } = await syncMixedBatch();
      expect(mockedMoodService.markAsSynced).toHaveBeenCalledTimes(1);
      expect(mockedMoodService.markAsSynced).toHaveBeenCalledWith(1, backend.rows[0].id, moodSyncFingerprint(valid));
    });

    it('leaves the invalid source row unmodified', async () => {
      const { invalid } = await syncMixedBatch();
      expect(invalid.mood).toBe('unknown');
    });
  });

  it('rejects a direct invalid sync before any database write', async () => {
    await expect(moodSyncService.syncMood(pendingMood({ mood: 'invalid', moods: [] } as unknown as Partial<MoodEntry>))).rejects.toThrow('recognized');
    expect(backend.rows).toHaveLength(0);
  });

  it('[A: first sync of a new mood] writes one row and binds its id to the record', async () => {
    mockedMoodService.getUnsyncedMoods.mockResolvedValue([pendingMood()]);

    const result = await runSync();

    expect(result).toMatchObject({ synced: 1, failed: 0 });
    expect(backend.rows).toHaveLength(1);
    expect(mockedMoodService.markAsSynced).toHaveBeenCalledWith(1, backend.rows[0].id, moodSyncFingerprint(pendingMood()));
  });

  it('[A: retry after partial success] the retry resolves to the committed row, not a second one', async () => {
    // Vector 1: the insert commits, the response fails validation, so
    // markAsSynced never runs and the retry re-sends the identical record.
    backend.corruptNextWriteResponse = true;
    mockedMoodService.getUnsyncedMoods.mockResolvedValue([pendingMood()]);

    const result = await runSync();

    expect(result).toMatchObject({ synced: 1, failed: 0 });
    expect(backend.rows).toHaveLength(1);
    expect(mockedMoodService.markAsSynced).toHaveBeenCalledTimes(1);
    expect(mockedMoodService.markAsSynced).toHaveBeenCalledWith(1, backend.rows[0].id, moodSyncFingerprint(pendingMood()));
  });

  it('[A: two writers race] a row another writer already committed is adopted, not duplicated', async () => {
    // Vector 2: the service worker (or a second tab) got there first. The main
    // thread cannot see that, so it syncs the same record from scratch.
    const alreadyWritten = backend.seed({ user_id: USER_ID, created_at: LOG_TIME });
    mockedMoodService.getUnsyncedMoods.mockResolvedValue([pendingMood()]);

    const result = await runSync();

    expect(result).toMatchObject({ synced: 1, failed: 0 });
    expect(backend.rows).toHaveLength(1);
    expect(mockedMoodService.markAsSynced).toHaveBeenCalledWith(1, alreadyWritten.id, moodSyncFingerprint(pendingMood()));
  });

  it('[A: edit an already-synced mood] PATCHes the existing row and leaves created_at alone', async () => {
    const existing = backend.seed({ user_id: USER_ID, created_at: LOG_TIME, note: 'original' });
    mockedMoodService.getUnsyncedMoods.mockResolvedValue([
      pendingMood({ supabaseId: existing.id, note: 'edited', mood: 'sad', moods: ['sad'] }),
    ]);

    const result = await runSync();

    expect(result).toMatchObject({ synced: 1, failed: 0 });
    expect(backend.rows).toHaveLength(1);
    expect(backend.rows[0]).toMatchObject({
      id: existing.id,
      created_at: LOG_TIME,
      note: 'edited',
      mood_type: 'sad',
    });
    expect(backend.operations.map((operation) => operation.op)).toEqual(['update']);
  });

  it('[A: edit after failed first sync] the edit collides with the orphaned row and adopts it', async () => {
    // Vector 3: the first sync wrote a row but never bound its id, so the local
    // record still has supabaseId undefined. The edit must not insert again —
    // which only works because updateMood leaves `timestamp` alone.
    const orphaned = backend.seed({ user_id: USER_ID, created_at: LOG_TIME, note: 'original' });
    mockedMoodService.getUnsyncedMoods.mockResolvedValue([
      pendingMood({ supabaseId: undefined, note: 'edited' }),
    ]);

    const result = await runSync();

    expect(result).toMatchObject({ synced: 1, failed: 0 });
    expect(backend.rows).toHaveLength(1);
    expect(backend.rows[0].id).toBe(orphaned.id);
    expect(backend.rows[0].note).toBe('edited');
    expect(backend.rows[0].created_at).toBe(LOG_TIME);
    expect(mockedMoodService.markAsSynced).toHaveBeenCalledWith(
      1,
      orphaned.id,
      moodSyncFingerprint(pendingMood({ note: 'edited' }))
    );
  });

  it('[deferred] counts a mid-flight edit as deferred, not synced', async () => {
    // The counter this produces is what moodSlice keys its second pass on.
    // Without a test, dropping the branch so a deferral falls through to
    // result.synced++ leaves every other test green while the edit is stranded.
    mockedMoodService.getUnsyncedMoods.mockResolvedValue([pendingMood()]);
    mockedMoodService.markAsSynced.mockResolvedValue('deferred');

    const result = await runSync();

    expect(result).toMatchObject({ synced: 0, failed: 0, deferred: 1 });
  });

  it('[missing] a record deleted mid-sync is neither synced nor failed', async () => {
    mockedMoodService.getUnsyncedMoods.mockResolvedValue([pendingMood()]);
    mockedMoodService.markAsSynced.mockResolvedValue('missing');

    const result = await runSync();

    // Counting it as synced would report an upload for a record that no longer
    // exists locally; counting it as failed would retry forever.
    expect(result).toMatchObject({ synced: 0, failed: 0, deferred: 0 });
  });

  it('[A: offline] attempts no write, keeps the record pending and does not throw', async () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    mockedMoodService.getUnsyncedMoods.mockResolvedValue([pendingMood()]);

    const result = await runSync();

    expect(result).toMatchObject({ synced: 0, failed: 0 });
    expect(result.errors).toContain('Device is offline - cannot sync moods');
    expect(backend.rows).toHaveLength(0);
    expect(backend.operations).toHaveLength(0);
    expect(mockedMoodService.markAsSynced).not.toHaveBeenCalled();
  });

  describe('account scoping', () => {
    // The moods store keeps every account that has signed in on this device.
    // An unscoped read did not mislabel anything — each row is uploaded under
    // its own owner — but after an account switch it re-POSTed the other
    // account's rows under this JWT on every pass, burning the full
    // 1s/2s/4s backoff on each before RLS rejected it, and counting them
    // into `failed` forever while the (scoped) pending badge said zero.

    it('reads only the signed-in user’s pending moods', async () => {
      mockedMoodService.getUnsyncedMoods.mockResolvedValue([pendingMood()]);

      await runSync();

      expect(mockedMoodService.getUnsyncedMoods).toHaveBeenCalledWith(USER_ID);
    });

    it('scopes to the user who is signed in now, not the one who was', async () => {
      const OTHER_USER = fakeUuid(910002);
      currentSession = { user: { id: OTHER_USER } };
      mockedMoodService.getUnsyncedMoods.mockResolvedValue([]);

      await runSync();

      expect(mockedMoodService.getUnsyncedMoods).toHaveBeenCalledWith(OTHER_USER);
      expect(mockedMoodService.getUnsyncedMoods).not.toHaveBeenCalledWith(USER_ID);
    });

    it('[no session] reads nothing and writes nothing', async () => {
      currentSession = null;
      mockedMoodService.getUnsyncedMoods.mockResolvedValue([pendingMood()]);

      const result = await runSync();

      expect(mockedMoodService.getUnsyncedMoods).not.toHaveBeenCalled();
      expect(result.errors).toContain('Not authenticated - cannot sync moods');
      expect(backend.operations).toHaveLength(0);
      // Not counted as a failure: the records are still pending and the next
      // pass with a real session will take them.
      expect(result).toMatchObject({ synced: 0, failed: 0, deferred: 0 });
    });
  });
});

/**
 * The mood wire contract, end to end.
 *
 * `broadcastMoodToPartner` hand-lists the six fields it puts on the wire and
 * `MoodBroadcastSchema` hand-lists the fields it requires. Nothing joined the
 * two: every other test on either side builds its own payload, so dropping a
 * field from the producer left 1998 tests green while `parseMoodBroadcast`
 * rejected every real mood and the partner silently stopped receiving them.
 */
describe('mood broadcast producer/receiver round trip', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    backend.reset();
    sentBroadcasts.length = 0;
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
    currentSession = { user: { id: USER_ID } };
    mockedMoodService.markAsSynced.mockResolvedValue('cleared');
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('what the producer sends is what the receiver accepts', async () => {
    const PARTNER_ID = fakeUuid(910003);
    mockedGetPartnerId.mockResolvedValue(PARTNER_ID);
    mockedMoodService.getUnsyncedMoods.mockResolvedValue([
      pendingMood({ moods: ['happy', 'tired'], note: 'a real note' }),
    ]);

    await runSync();

    expect(sentBroadcasts).toHaveLength(1);
    const [sent] = sentBroadcasts;
    expect(sent.topic).toBe(`mood-updates:${PARTNER_ID}`);
    expect(sent.event).toBe('new_mood');

    // The receiver's own identity check: the sender is the partner's partner,
    // which from the recipient's side is this user.
    const parsed = parseMoodBroadcast(sent.payload, { partnerId: USER_ID });

    expect(parsed).not.toBeNull();
    expect(parsed).toMatchObject({
      user_id: USER_ID,
      mood_type: 'happy',
      mood_types: ['happy', 'tired'],
      note: 'a real note',
    });
    // Not on the wire, and substituted from `created_at` by the receiver.
    expect(parsed?.updated_at).toBe(parsed?.created_at);
  });
});

describe('moodSyncService.announcePartnerLinked', () => {
  beforeEach(() => {
    sentBroadcasts.length = 0;
  });

  it("sends the partner-linked event, empty, on the new partner's own mood topic", async () => {
    const partnerId = fakeUuid(910002);

    await moodSyncService.announcePartnerLinked(partnerId);

    // The one topic an unlinked account already listens on, and the one
    // couple_broadcast_partner_can_send lets its new partner publish to.
    expect(sentBroadcasts).toEqual([
      { topic: `mood-updates:${partnerId}`, event: 'partner_linked', payload: {} },
    ]);
  });
});

describe('moodSyncService.announceNotificationsChanged', () => {
  beforeEach(() => {
    sentBroadcasts.length = 0;
  });

  it("sends the notifications-changed event, empty, on the partner's own mood topic", async () => {
    const partnerId = fakeUuid(910003);

    await moodSyncService.announceNotificationsChanged(partnerId);

    expect(sentBroadcasts).toEqual([
      { topic: `mood-updates:${partnerId}`, event: 'notifications_changed', payload: {} },
    ]);
  });

  it('sends nothing without a partner', async () => {
    await moodSyncService.announceNotificationsChanged(null);
    await moodSyncService.announceNotificationsChanged(undefined);

    expect(sentBroadcasts).toEqual([]);
  });
});
