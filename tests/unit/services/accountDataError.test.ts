/**
 * accountDataError — the one wording for an up-front offline refusal
 * (ticket 11, CAP-4): "You are offline. <what> need(s) a connection to <action>."
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CONNECTION_FAILED_MESSAGE } from '../../../src/api/errorHandlers';
import {
  AccountDataError,
  offlineMessage,
  requireOnline,
  toAccountDataError,
} from '../../../src/services/accountDataError';

describe('offlineMessage', () => {
  it('builds the plural sentence, defaulting to "save"', () => {
    expect(offlineMessage('Custom messages')).toBe(
      'You are offline. Custom messages need a connection to save.'
    );
    expect(offlineMessage('Photos', 'upload')).toBe(
      'You are offline. Photos need a connection to upload.'
    );
  });

  it('takes "needs" for a singular subject', () => {
    expect(offlineMessage('A poke', 'be marked as seen', 'needs')).toBe(
      'You are offline. A poke needs a connection to be marked as seen.'
    );
  });
});

describe('requireOnline', () => {
  it('keeps its existing wording, built by the helper', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);

    let thrown: unknown;
    try {
      requireOnline('Couple settings');
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(AccountDataError);
    expect((thrown as AccountDataError).code).toBe('offline');
    expect((thrown as AccountDataError).message).toBe(
      'You are offline. Couple settings need a connection to save.'
    );
    expect(() => requireOnline('Custom messages', 'load')).toThrow(
      'You are offline. Custom messages need a connection to load.'
    );
    expect(() => requireOnline('Partner requests', 'decline')).toThrow(
      'You are offline. Partner requests need a connection to decline.'
    );
  });

  it('does nothing online', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    expect(() => requireOnline('Couple settings')).not.toThrow();
  });
});

describe('toAccountDataError', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows the plain connection sentence for a thrown fetch failure, keeping it as the cause', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const thrown = new TypeError('Failed to fetch');

    const result = toAccountDataError('DailyQuestionApi.fetchDailyHistory', thrown);

    expect(result).toBeInstanceOf(AccountDataError);
    expect(result.code).toBe('transport');
    expect(result.message).toBe(CONNECTION_FAILED_MESSAGE);
    expect(result.cause).toBe(thrown);
    // The request's name and the browser's text go to the log instead.
    expect(errorSpy).toHaveBeenCalledWith(
      '[Supabase] DailyQuestionApi.fetchDailyHistory:',
      'Failed to fetch'
    );
  });

  it('shows the same sentence for the failed-fetch error supabase-js returns', () => {
    // postgrest-js answers a fetch that threw before any response with an
    // empty code and the thrown error's "Name: message".
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const returned = {
      code: '',
      message: 'TypeError: Failed to fetch',
      details: 'TypeError: Failed to fetch\n    at fetch (native)',
      hint: '',
    };

    const result = toAccountDataError('DailyQuestionApi.fetchDailyHistory', returned);

    expect(result).toBeInstanceOf(AccountDataError);
    expect(result.code).toBe('transport');
    expect(result.message).toBe(CONNECTION_FAILED_MESSAGE);
    // A PostgREST-shaped error is kept as its mapped form, which carries the
    // original diagnostics and is flagged as a network failure.
    expect(result.cause).toMatchObject({
      message: CONNECTION_FAILED_MESSAGE,
      details: returned.details,
      isNetworkError: true,
    });
    expect(errorSpy).toHaveBeenCalledWith('[Supabase] DailyQuestionApi.fetchDailyHistory:', returned);
  });

  it('keeps the mapped message for an error the server sent with a code', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = toAccountDataError('DailyQuestionApi.fetchDailyHistory', {
      code: '42501',
      message: 'permission denied for function get_daily_history',
      details: null,
      hint: null,
    });

    expect(result.code).toBe('transport');
    expect(result.message).toBe(
      '[DailyQuestionApi.fetchDailyHistory] Permission denied - check Row Level Security policies'
    );
  });
});
