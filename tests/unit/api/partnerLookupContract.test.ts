/**
 * DW-88 / DW-92: a transient partner lookup failure must not read as "unlinked".
 *
 * Before this contract split, `getPartnerId` collapsed three different answers
 * into one `null`: "you have no partner", "the `users` read failed", and "any
 * exception at all". The Realtime receivers gate delivery on that value, and
 * both of them clear their snapshot BEFORE the lookup (correctly -- a re-join
 * is exactly when the relationship may have changed). `SUBSCRIBED` fires once
 * on a healthy socket, so nothing re-armed it: one failed round-trip muted a
 * couple's live notes and moods for the life of the mount, with no error shown.
 *
 * These cases drive the real module against a stubbed PostgREST chain, so what
 * is asserted is the CONTRACT -- which answer each failure shape produces, and
 * which of them are retried -- rather than any receiver's use of it.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { REQUEST_TIMEOUT_MS } from '@/services/accountDataError';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const PARTNER_ID = '22222222-2222-4222-8222-222222222222';

const LOOKUP_BACKOFF_MS = [300, 600]; // src/api/supabaseClient.ts LOOKUP_BACKOFF_MS (module-private)

/** Past the whole retry schedule (300 + 600 ms), with 100 ms to spare: 1000 ms. */
const PAST_EVERY_BACKOFF_MS = LOOKUP_BACKOFF_MS.reduce((total, delay) => total + delay, 0) + 100;

/**
 * Five times that: long enough after the last attempt that a fourth one, had
 * the bound slipped, would have run and been counted.
 */
const LONG_AFTER_EVERY_BACKOFF_MS = 5 * PAST_EVERY_BACKOFF_MS;

/** Queue of answers the stubbed users read returns, one per call. */
let singleResults: Array<{ data: unknown; error: unknown }> = [];
let singleCalls = 0;
/** The signal each users read carried through `.abortSignal(...)`. */
let abortSignals: AbortSignal[] = [];
/** When set, a users read stays open until its signal aborts, like a stalled request. */
let hangUntilAborted = false;
let sessionResult: { data: { session: unknown }; error: unknown };
/** Runs as each users read is answered, so a test can end the session mid-read. */
let onRead: (() => void) | null = null;

/**
 * One users read. RLS hides every users row from a request sent without a
 * session, so a read answered after a sign-out sees no row: `.single()` turns
 * that into PGRST116 (a 406 on the wire), `.maybeSingle()` into a null row.
 */
async function answerRead(kind: 'single' | 'maybeSingle') {
  if (hangUntilAborted) {
    const signal = abortSignals.at(-1);
    await new Promise<void>((resolve) => {
      if (signal?.aborted) resolve();
      signal?.addEventListener('abort', () => resolve());
    });
    return {
      data: null,
      error: { code: '', message: 'TimeoutError: The operation was aborted due to timeout' },
    };
  }
  const result = singleResults[singleCalls] ?? singleResults.at(-1);
  singleCalls += 1;
  onRead?.();
  if (result === undefined) throw new Error('no stubbed result');
  if (!sessionResult.data.session) {
    return kind === 'single'
      ? { data: null, error: { code: 'PGRST116', message: 'no rows' } }
      : { data: null, error: null };
  }
  return result;
}

vi.mock('@supabase/supabase-js', async (importOriginal) => ({
  // The real check: the lookup asks it whether a failed session read is the
  // SDK's "could not reach the auth server".
  isAuthRetryableFetchError: (await importOriginal<typeof import('@supabase/supabase-js')>())
    .isAuthRetryableFetchError,
  createClient: () => ({
    auth: {
      getSession: async () => sessionResult,
      // `supabaseClient` installs listeners at import time.
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
    from: () => ({
      select: () => ({
        eq: () => {
          const read = {
            single: () => answerRead('single'),
            maybeSingle: () => answerRead('maybeSingle'),
            // The lookup bounds its read with `.abortSignal(requestTimeout())`.
            abortSignal: (signal: AbortSignal) => {
              abortSignals.push(signal);
              return read;
            },
          };
          return read;
        },
      }),
    }),
    channel: () => ({ on: () => ({ subscribe: () => {} }) }),
    removeChannel: () => {},
    realtime: { setAuth: async () => {} },
  }),
}));

const signedIn = { data: { session: { user: { id: USER_ID } } }, error: null };
const signedOut = { data: { session: null }, error: null };

/** A PostgREST transport failure: not PGRST116, so not an answer about linkage. */
const transportError = {
  data: null,
  error: { code: '500', message: 'upstream request timeout' },
};

const linked = { data: { partner_id: PARTNER_ID }, error: null };

/**
 * What `getSession()` answers when the stored access token has expired and the
 * request that renews it gets no answer: no session, and the SDK's own
 * `AuthRetryableFetchError` (status 0) carrying the browser's error text. The
 * session stays stored. Built from the installed auth-js class.
 */
async function sessionRenewalUnreachable() {
  const { AuthRetryableFetchError } =
    await vi.importActual<typeof import('@supabase/supabase-js')>('@supabase/supabase-js');
  return { data: { session: null }, error: new AuthRetryableFetchError('Failed to fetch', 0) };
}

describe('partner lookup contract', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    singleResults = [];
    singleCalls = 0;
    abortSignals = [];
    hangUntilAborted = false;
    sessionResult = signedIn;
    onRead = null;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('lookupPartnerId classifies the three answers apart', () => {
    it('reports a linked partner', async () => {
      singleResults = [linked];
      const { lookupPartnerId } = await import('@/api/supabaseClient');
      await expect(lookupPartnerId()).resolves.toEqual({
        status: 'linked',
        partnerId: PARTNER_ID,
      });
    });

    it('reports a genuine unlink as unlinked, not as an error', async () => {
      singleResults = [{ data: { partner_id: null }, error: null }];
      const { lookupPartnerId } = await import('@/api/supabaseClient');
      await expect(lookupPartnerId()).resolves.toEqual({ status: 'unlinked' });
    });

    it('reports a missing users row as unlinked while the session holds', async () => {
      singleResults = [{ data: null, error: null }];
      const { lookupPartnerId } = await import('@/api/supabaseClient');
      await expect(lookupPartnerId()).resolves.toEqual({ status: 'unlinked' });
    });

    it('reports a transport failure as an error rather than as unlinked', async () => {
      singleResults = [transportError];
      const { lookupPartnerId } = await import('@/api/supabaseClient');
      await expect(lookupPartnerId()).resolves.toEqual({
        status: 'error',
        reason: 'upstream request timeout',
      });
    });

    it('marks a read that got no answer from the server as unreachable', async () => {
      // What supabase-js answers for a fetch that failed before any response:
      // no code, and the browser's own error as "Name: message".
      singleResults = [
        {
          data: null,
          error: {
            code: '',
            message: 'TypeError: Failed to fetch',
            details: 'TypeError: Failed to fetch\n    at fetch (native)',
            hint: '',
          },
        },
      ];
      const { lookupPartnerId } = await import('@/api/supabaseClient');
      await expect(lookupPartnerId()).resolves.toEqual({
        status: 'error',
        reason: 'TypeError: Failed to fetch',
        unreachable: true,
      });
    });

    it('marks a session read that could not renew an expired sign-in as unreachable, and not one the auth server refused', async () => {
      sessionResult = await sessionRenewalUnreachable();
      singleResults = [linked];
      const { lookupPartnerId } = await import('@/api/supabaseClient');

      await expect(lookupPartnerId()).resolves.toEqual({
        status: 'error',
        reason: 'Failed to fetch',
        unreachable: true,
      });
      // The users table was never asked: the session read came first.
      expect(singleCalls).toBe(0);

      // The auth server answered, and refused the renewal: it was reached.
      const { AuthApiError } =
        await vi.importActual<typeof import('@supabase/supabase-js')>('@supabase/supabase-js');
      sessionResult = {
        data: { session: null },
        error: new AuthApiError(
          'Invalid Refresh Token: Already Used',
          400,
          'refresh_token_already_used'
        ),
      };
      const refused = await lookupPartnerId();
      expect(refused).toEqual({
        status: 'error',
        reason: 'Invalid Refresh Token: Already Used',
      });
      expect(refused).not.toHaveProperty('unreachable');
    });

    it('marks a session read that fails the same way after the users read as unreachable', async () => {
      singleResults = [linked];
      const expired = await sessionRenewalUnreachable();
      // The access token runs out while the users read is in flight.
      onRead = () => {
        sessionResult = expired;
      };
      const { lookupPartnerId } = await import('@/api/supabaseClient');

      await expect(lookupPartnerId()).resolves.toEqual({
        status: 'error',
        reason: 'Failed to fetch',
        unreachable: true,
      });
      expect(singleCalls).toBe(1);
    });

    it('does not mark an error the server answered with as unreachable', async () => {
      // Postgres ended the query: the server was reached, and said so.
      singleResults = [
        {
          data: null,
          error: {
            code: '57014',
            message: 'canceling statement due to statement timeout',
            details: null,
            hint: null,
          },
        },
      ];
      const { lookupPartnerId } = await import('@/api/supabaseClient');
      const answer = await lookupPartnerId();
      expect(answer).toEqual({
        status: 'error',
        reason: 'canceling statement due to statement timeout',
      });
      expect(answer).not.toHaveProperty('unreachable');
    });
  });

  // Every Daily read waits behind one pass per identity, and a pass calls this
  // lookup, so an unbounded lookup would hold the slot for every later read.
  describe('lookupPartnerId bounds its read', () => {
    it('sends the users read with an abort signal', async () => {
      singleResults = [linked];
      const { lookupPartnerId } = await import('@/api/supabaseClient');

      await lookupPartnerId();

      expect(abortSignals).toHaveLength(1);
      expect(abortSignals[0]).toBeInstanceOf(AbortSignal);
      expect(abortSignals[0].aborted).toBe(false);
    });

    it('resolves a stalled read as an error once the timeout aborts it', async () => {
      const timeout = new AbortController();
      vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout.signal);
      hangUntilAborted = true;
      const { lookupPartnerId } = await import('@/api/supabaseClient');

      let settled = false;
      const pending = lookupPartnerId().then((answer) => {
        settled = true;
        return answer;
      });
      await vi.advanceTimersByTimeAsync(0);
      expect(settled).toBe(false);

      timeout.abort();

      // A timeout is no answer from the server either.
      await expect(pending).resolves.toMatchObject({ status: 'error', unreachable: true });
      expect(AbortSignal.timeout).toHaveBeenCalledWith(REQUEST_TIMEOUT_MS);
    });
  });

  // A sign-out landing while the read is in flight: the read goes out without
  // a session, RLS hides the row, and the empty answer is about the signed-out
  // request -- not evidence that the account is unlinked.
  describe('lookupPartnerId when the session changes during the read', () => {
    it('answers error, not unlinked, when the session ends', async () => {
      singleResults = [linked];
      onRead = () => {
        sessionResult = signedOut;
      };
      const { lookupPartnerId } = await import('@/api/supabaseClient');
      await expect(lookupPartnerId()).resolves.toMatchObject({ status: 'error' });
    });

    it('answers error when another account signs in', async () => {
      singleResults = [linked];
      onRead = () => {
        sessionResult = { data: { session: { user: { id: PARTNER_ID } } }, error: null };
      };
      const { lookupPartnerId } = await import('@/api/supabaseClient');
      await expect(lookupPartnerId()).resolves.toMatchObject({ status: 'error' });
    });
  });

  describe('resolvePartnerIdForDelivery retries only the error case', () => {
    it('recovers a partner whose first lookup failed transiently', async () => {
      // The regression, exactly: one failed round-trip used to be permanent.
      singleResults = [transportError, linked];
      const { resolvePartnerIdForDelivery } = await import('@/api/supabaseClient');

      const pending = resolvePartnerIdForDelivery();
      await vi.advanceTimersByTimeAsync(PAST_EVERY_BACKOFF_MS);

      await expect(pending).resolves.toBe(PARTNER_ID);
      expect(singleCalls).toBe(2);
    });

    it('does not retry a genuine unlink, so an unlinked user pays nothing', async () => {
      singleResults = [{ data: { partner_id: null }, error: null }, linked];
      const { resolvePartnerIdForDelivery } = await import('@/api/supabaseClient');

      const pending = resolvePartnerIdForDelivery();
      await vi.advanceTimersByTimeAsync(PAST_EVERY_BACKOFF_MS);

      await expect(pending).resolves.toBeNull();
      // The second stubbed answer is never reached: one call settled it.
      expect(singleCalls).toBe(1);
    });

    it('stays closed, and bounded, when every attempt fails', async () => {
      singleResults = [transportError];
      const { resolvePartnerIdForDelivery } = await import('@/api/supabaseClient');

      const pending = resolvePartnerIdForDelivery();
      await vi.advanceTimersByTimeAsync(LONG_AFTER_EVERY_BACKOFF_MS);

      // Null, not a throw: callers keep their fail-closed drop.
      await expect(pending).resolves.toBeNull();
      // Bounded at three; a receiver must not hold its join open indefinitely.
      expect(singleCalls).toBe(3);
    });

    it('treats a failed getSession as an error, not as a signed-out user', async () => {
      // A failed session read is not evidence of being signed out; collapsing
      // it to "unlinked" was the second half of the same defect.
      sessionResult = { data: { session: null }, error: { message: 'network down' } };
      singleResults = [linked];
      const { resolvePartnerIdForDelivery } = await import('@/api/supabaseClient');

      const pending = resolvePartnerIdForDelivery();
      await vi.advanceTimersByTimeAsync(LONG_AFTER_EVERY_BACKOFF_MS);

      await expect(pending).resolves.toBeNull();
      // It retried rather than accepting the first answer, and never reached
      // the users table because the session never resolved.
      expect(singleCalls).toBe(0);
    });
  });

  it('getPartnerId keeps its original string-or-null contract for its other callers', async () => {
    singleResults = [transportError];
    const { getPartnerId } = await import('@/api/supabaseClient');
    // Unchanged: still one attempt, still null on failure. The 12 callers that
    // only decide what to render are deliberately untouched by this split.
    await expect(getPartnerId()).resolves.toBeNull();
    expect(singleCalls).toBe(1);
  });

  describe('known offline (DW-222)', () => {
    let onLine: ReturnType<typeof vi.spyOn>;
    beforeEach(() => {
      onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    });
    afterEach(() => {
      onLine.mockRestore();
    });

    it('lookupPartnerId answers error without querying the users table', async () => {
      singleResults = [linked];
      const { lookupPartnerId } = await import('@/api/supabaseClient');
      await expect(lookupPartnerId()).resolves.toEqual({
        status: 'error',
        reason: 'offline',
        offline: true,
      });
      expect(singleCalls).toBe(0);
    });

    it('the delivery lookup does not retry or wait out the backoff', async () => {
      singleResults = [linked];
      const { resolvePartnerLookupForDelivery } = await import('@/api/supabaseClient');
      // Fake timers are on: a backoff would leave this promise pending.
      await expect(resolvePartnerLookupForDelivery()).resolves.toMatchObject({ status: 'error' });
      expect(singleCalls).toBe(0);
    });

    it('getPartnerId is null, with no request', async () => {
      singleResults = [linked];
      const { getPartnerId } = await import('@/api/supabaseClient');
      await expect(getPartnerId()).resolves.toBeNull();
      expect(singleCalls).toBe(0);
    });
  });
});
