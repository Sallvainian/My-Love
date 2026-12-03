/**
 * Daily closed while its read of the day is still out (DailyQuestion.tsx): the
 * late answer must set nothing on the closed view. When it did, a test file that
 * ended before its last read answered had React run a state update after Vitest
 * had taken the page away, and the run failed with every test green
 * ("ReferenceError: window is not defined", unit run of 2026-12-03).
 */
import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../api/supabaseClient', () => ({
  supabase: { from: vi.fn(), auth: {}, channel: vi.fn(), removeChannel: vi.fn() },
  getPartnerId: vi.fn(),
  lookupPartnerId: vi.fn(),
  isSeedFallbackName: () => false,
}));

vi.mock('../../../hooks/useDailyPickListener', () => ({ useDailyPickListener: () => {} }));

import { useAppStore } from '../../../stores/useAppStore';
import { DailyQuestion } from '../DailyQuestion';

const initialState = useAppStore.getState();

afterEach(() => {
  vi.unstubAllGlobals();
  useAppStore.setState(initialState, true);
});

describe('Daily closed before its read of the day answers', () => {
  it('sets nothing on the closed view when the read answers', async () => {
    let answer!: () => void;
    const read = new Promise<void>((resolve) => {
      answer = resolve;
    });
    const loadDailyDay = vi.fn(() => read);
    useAppStore.setState({ loadDailyDay, loadCoupleStreak: async () => {} });

    const { unmount } = render(<DailyQuestion />);
    expect(loadDailyDay).toHaveBeenCalledTimes(1);
    unmount();

    // The page is gone, as it is once a test file's environment is torn down:
    // a state update on the closed view now throws inside React.
    const rejections: unknown[] = [];
    const onRejection = (reason: unknown) => rejections.push(reason);
    process.on('unhandledRejection', onRejection);
    vi.stubGlobal('window', undefined);
    try {
      answer();
      await read;
      // Node reports a rejection nobody handled after the microtasks are done.
      await new Promise((resolve) => setImmediate(resolve));
    } finally {
      vi.unstubAllGlobals();
      process.off('unhandledRejection', onRejection);
    }

    expect(rejections).toEqual([]);
  });
});
