/**
 * useLoveNotes: the fetch on mount keeps the older pages already loaded only
 * when asked to (the Back that restores the thread's place), and is the plain
 * `fetchNotes()` otherwise.
 */
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../useRealtimeMessages', () => ({
  useRealtimeMessages: () => ({ status: 'connected' }),
}));

vi.mock('../../stores/slices/notesSlice', async () => {
  const { NO_PARTNER } = await import('../../../tests/support/love-note-sentences');
  return { PARTNER_NOT_CONFIGURED: NO_PARTNER };
});

const state: Record<string, unknown> = {};

vi.mock('../../stores/useAppStore', () => ({
  useAppStore: (selector: (s: Record<string, unknown>) => unknown) => selector(state),
}));

import { useLoveNotes } from '../useLoveNotes';

const fetchNotes = vi.fn(async () => {});

describe('useLoveNotes mount fetch', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.assign(state, {
      notes: [],
      notesIsLoading: false,
      notesError: null,
      notesHasMore: true,
      partner: null,
      fetchNotes,
      fetchOlderNotes: vi.fn(),
      clearNotesError: vi.fn(),
      sendNote: vi.fn(),
      retryFailedMessage: vi.fn(),
      removeFailedMessage: vi.fn(),
      cleanupPreviewUrls: vi.fn(),
    });
  });

  it('keeps the older pages when asked to', () => {
    renderHook(() => useLoveNotes(true, true));

    expect(fetchNotes).toHaveBeenCalledTimes(1);
    expect(fetchNotes).toHaveBeenCalledWith(50, { keepOlder: true });
  });

  it('is the plain fetch otherwise', () => {
    renderHook(() => useLoveNotes());

    expect(fetchNotes).toHaveBeenCalledTimes(1);
    expect(fetchNotes).toHaveBeenCalledWith();
  });
});
