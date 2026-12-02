/**
 * What the Past questions error box says when the history read gets no answer
 * from the server. Unlike the sibling `dailyHistorySlice*.test.ts` files, the
 * API module runs for real here: only `supabase.rpc` is faked, answering with
 * the error object supabase-js returns for a fetch that failed before any
 * response (an empty code and "TypeError: Failed to fetch"), so the message
 * the store keeps is the one `toAccountDataError` and `handleSupabaseError`
 * build, not one the test typed.
 */
import { describe, expect, it, vi } from 'vitest';
import 'fake-indexeddb/auto';

/** The answer postgrest-js gives when its fetch throws before any response. */
const FAILED_FETCH = vi.hoisted(() => ({
  code: '',
  message: 'TypeError: Failed to fetch',
  details: 'TypeError: Failed to fetch\n    at fetch (native)',
  hint: '',
}));

const rpc = vi.hoisted(() =>
  vi.fn(() => ({
    abortSignal: () => Promise.resolve({ data: null, error: FAILED_FETCH }),
  }))
);

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: { from: vi.fn(), rpc, auth: {}, channel: vi.fn(), removeChannel: vi.fn() },
  getPartnerId: vi.fn(),
  lookupPartnerId: vi.fn(),
  isSeedFallbackName: () => false,
}));

const fetchDailyHistory = vi.fn();

// Call-through: the real request is made, through the faked `supabase.rpc`.
vi.mock('../../../src/api/dailyQuestionApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/api/dailyQuestionApi')>()),
  fetchDailyHistory: (...args: unknown[]) => fetchDailyHistory(...args),
}));

// Call-through spies on the sign-out deletes, so afterEach can wait for them.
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

import { CONNECTION_FAILED_MESSAGE } from '../../../src/api/errorHandlers';
import { installDailyHistoryHooks, state } from './dailyHistoryFixture';

installDailyHistoryHooks(fetchDailyHistory);

describe('loadDailyHistory when the server cannot be reached', () => {
  it('shows the plain connection sentence, never the request name or the browser text', async () => {
    const actual = await vi.importActual<typeof import('../../../src/api/dailyQuestionApi')>(
      '../../../src/api/dailyQuestionApi'
    );
    fetchDailyHistory.mockImplementation(actual.fetchDailyHistory);

    await state().loadDailyHistory();

    expect(rpc).toHaveBeenCalledWith('get_daily_history');
    expect(state().dailyHistoryError).toBe(CONNECTION_FAILED_MESSAGE);
    expect(state().dailyHistoryErrorOffline).toBe(false);
    expect(state().dailyHistoryLoading).toBe(false);
    // The request's name and the browser's text stay in the console log.
    expect(console.error).toHaveBeenCalledWith(
      '[Supabase] DailyQuestionApi.fetchDailyHistory:',
      FAILED_FETCH
    );
  });
});
