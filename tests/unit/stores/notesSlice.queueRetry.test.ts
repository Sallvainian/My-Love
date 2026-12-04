/**
 * notesSlice — love-note text saved offline and sent later (story 9, CAP-3):
 * the timed retry after a transient failure while online.
 *
 * Every text note goes into the per-account `note-queue` before it is sent and
 * shows at once as queued; `drainQueuedNotes` sends the queue in order under
 * one key per note. Runs against fake-indexeddb through the real queue and
 * local-copy services; only Supabase and the broadcast are faked, by
 * `notesSliceQueueFixture.ts`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';
import { REQUEST_TIMEOUT_MS } from '../../../src/services/accountDataError';
import { CONNECTION_FAILURE } from '../../support/sqlstate';
import {
  A,
  B,
  clearStores,
  copyWritesEnded,
  createTestStore,
  deferred,
  fakeFrom,
  queuedIds,
  sendEphemeralBroadcast,
  server,
  setOnline,
  signOutLiveStores,
  stubOnline,
  uploadCompressedBlob,
  type Store,
} from './notesSliceQueueFixture';

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: {
    from: (table: string) => fakeFrom(table),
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

/**
 * Every love-notes copy write, as the promise its caller got. The slice starts
 * some of them without awaiting (`void saveNotesCopy`), but always calls
 * `writeLocalCopy` synchronously, so a check that the copy was NOT written
 * awaits every recorded write before reading it back.
 */
const copyWrites = vi.hoisted(() => [] as Promise<unknown>[]);
vi.mock('../../../src/services/localCopy', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/services/localCopy')>();
  return {
    ...actual,
    writeLocalCopy: (...args: Parameters<typeof actual.writeLocalCopy>) => {
      const write = actual.writeLocalCopy(...args);
      copyWrites.push(write);
      return write;
    },
  };
});

vi.mock('../../../src/services/imageCompressionService', () => ({
  imageCompressionService: {
    validateImageFile: vi.fn(() => ({ valid: true })),
    compressImage: vi.fn(async (file: Blob) => ({ blob: file, originalSize: 3, compressedSize: 3 })),
  },
}));

describe('notesSlice offline send queue', () => {
  beforeEach(async () => {
    await clearStores();
    copyWrites.length = 0;
    server.reset();
    vi.clearAllMocks();
    setOnline(true);
    stubOnline();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    sendEphemeralBroadcast.mockResolvedValue(undefined);
  });

  afterEach(async () => {
    // A transient failure leaves a retry timer; it must not drain the next
    // test's queue.
    signOutLiveStores();
    vi.useRealTimers();
    // A send or a drain may have left the thread's copy save running.
    await copyWritesEnded();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  describe('retry after a transient failure while online', () => {
    /** Twice the 60 s backoff cap: long enough that any scheduled retry would have fired. */
    const BEYOND_MAX_BACKOFF_MS = 2 * 60_000;

    /** Yields to IndexedDB (setImmediate, not faked) until `cond` holds. */
    async function until(cond: () => boolean) {
      for (let i = 0; i < 1000 && !cond(); i++) {
        await new Promise((resolve) => setImmediate(resolve));
      }
      expect(cond()).toBe(true);
    }

    /** One note queued offline, then a single online pass that fails transiently. */
    async function failOnce(store: Store, failures: number) {
      server.outcomes = Array.from({ length: failures }, () => 'network' as const);
      setOnline(false);
      await store.getState().sendNote('retried');
      setOnline(true);
      await store.getState().drainQueuedNotes();
      expect(server.upserts).toBe(1);
      expect(vi.getTimerCount()).toBe(1);
    }

    /** The retry is due after exactly `delay` ms: not a millisecond before. */
    async function expectRetryAfter(delay: number, upserts: number) {
      await vi.advanceTimersByTimeAsync(delay - 1);
      expect(server.upserts).toBe(upserts - 1);
      await vi.advanceTimersByTimeAsync(1);
      await until(() => server.upserts === upserts);
    }

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    });

    it('a transient failure is retried after 5 s without any other trigger', async () => {
      const store = createTestStore();
      await failOnce(store, 1);

      await expectRetryAfter(5_000, 2);

      await until(() => store.getState().notes[0]?.id === 'server-1');
      expect(server.rows.map((r) => r.content)).toEqual(['retried']);
      expect(await queuedIds()).toEqual([]);
      // The completed pass leaves no timer behind.
      expect(vi.getTimerCount()).toBe(0);
    });

    /**
     * Seven transient failures, retried through the whole backoff until the
     * eighth attempt lands and the pass completes.
     */
    async function backOffThroughSevenFailures(store: Store) {
      await failOnce(store, 7);

      // [delay before this attempt, upserts after it, timers left behind]: the
      // seventh failure schedules one more retry, and the eighth attempt lands.
      const schedule = [
        [5_000, 2, 1],
        [10_000, 3, 1],
        [20_000, 4, 1],
        [40_000, 5, 1],
        [60_000, 6, 1],
        [60_000, 7, 1],
        [60_000, 8, 0],
      ] as const;
      for (const [delay, upserts, timers] of schedule) {
        await expectRetryAfter(delay, upserts);
        await until(() => vi.getTimerCount() === timers);
      }
      await until(() => store.getState().notes[0]?.id === 'server-1');
      await until(() => vi.getTimerCount() === 0);
    }

    it('backs off 5, 10, 20, 40, then every 60 s', async () => {
      const store = createTestStore();

      await backOffThroughSevenFailures(store);
    });

    it('after a completed pass, the next transient failure retries after 5 s again', async () => {
      const store = createTestStore();
      await backOffThroughSevenFailures(store);

      server.upserts = 0;
      await failOnce(store, 1);

      await expectRetryAfter(5_000, 2);
    });

    it('a save that gets no answer ends the pass when its time runs out, and the retry sends it and the note behind it', async () => {
      // One per time limit a request started (`AbortSignal.timeout`), in order
      const limits: AbortController[] = [];
      vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => {
        const limit = new AbortController();
        limits.push(limit);
        return limit.signal;
      });
      const store = createTestStore();
      server.outcomes = ['stall'];
      setOnline(false);
      await store.getState().sendNote('stalled');
      await store.getState().sendNote('behind it');
      setOnline(true);

      const pass = store.getState().drainQueuedNotes();
      await until(() => server.upserts === 1);

      // The pass waits on the stalled save, under the usual request limit: the
      // note behind it is not sent and no retry is set
      expect(limits).toHaveLength(1);
      expect(AbortSignal.timeout).toHaveBeenCalledExactlyOnceWith(REQUEST_TIMEOUT_MS);
      expect(store.getState().notes.find((note) => note.content === 'stalled')).toMatchObject({
        sending: true,
      });
      expect(vi.getTimerCount()).toBe(0);

      // The limit runs out, as `AbortSignal.timeout` ends a request
      limits[0].abort(new DOMException('signal timed out', 'TimeoutError'));
      await pass;

      // The pass ended as a transient failure: nothing stored, both notes still
      // queued, and one retry set
      expect(server.upserts).toBe(1);
      expect(server.rows).toEqual([]);
      expect(await queuedIds()).toHaveLength(2);
      expect(vi.getTimerCount()).toBe(1);

      await expectRetryAfter(5_000, 2);
      await until(() => server.rows.length === 2);
      expect(server.rows.map((r) => r.content)).toEqual(['stalled', 'behind it']);
      await until(() => store.getState().notes.every((note) => note.id.startsWith('server-')));
      expect(await queuedIds()).toEqual([]);
    });

    it('a second transient failure does not schedule a second retry', async () => {
      const store = createTestStore();
      await failOnce(store, 3);

      server.outcomes = ['network'];
      await store.getState().drainQueuedNotes();
      expect(server.upserts).toBe(2);
      expect(vi.getTimerCount()).toBe(1);
    });

    it('does not schedule a retry when the device is known offline as the pass ends', async () => {
      const store = createTestStore();
      const reply = deferred();
      server.outcomes = [{ reject: CONNECTION_FAILURE, hold: reply.promise }];
      setOnline(false);
      await store.getState().sendNote('dropped connection');
      setOnline(true);

      const run = store.getState().drainQueuedNotes();
      await until(() => server.upserts === 1);
      setOnline(false);
      reply.resolve();
      await run;

      expect(vi.getTimerCount()).toBe(0);
      await vi.advanceTimersByTimeAsync(BEYOND_MAX_BACKOFF_MS);
      expect(server.upserts).toBe(1);
    });

    it('a retry that finds the device offline stops and leaves the online event to drain', async () => {
      const store = createTestStore();
      await failOnce(store, 1);

      setOnline(false);
      await vi.advanceTimersByTimeAsync(5_000);
      await until(() => vi.getTimerCount() === 0);
      await vi.advanceTimersByTimeAsync(BEYOND_MAX_BACKOFF_MS);
      expect(server.upserts).toBe(1);
    });

    it('sign-out cancels the retry, so nothing is drained for anyone', async () => {
      const store = createTestStore();
      await failOnce(store, 1);

      store.setState({ userId: null, authSessionVersion: 2, notes: [] });

      expect(vi.getTimerCount()).toBe(0);
      await vi.advanceTimersByTimeAsync(BEYOND_MAX_BACKOFF_MS);
      expect(server.upserts).toBe(1);
      expect(await queuedIds()).toHaveLength(1);
    });

    it("an account switch cancels the retry: B's session never drains on A's timer", async () => {
      const store = createTestStore();
      await failOnce(store, 1);

      store.setState({ userId: B, authSessionVersion: 2, notes: [] });

      expect(vi.getTimerCount()).toBe(0);
      await vi.advanceTimersByTimeAsync(BEYOND_MAX_BACKOFF_MS);
      expect(server.upserts).toBe(1);
      expect(await queuedIds(A)).toHaveLength(1);
    });
  });
});
