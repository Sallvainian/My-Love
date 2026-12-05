/**
 * editWindow — the 15 minutes a note's sender may edit it, as the device sees
 * them (epic 18, stories 1 and 3): inside at 15:00 exactly, outside a
 * millisecond later, inside for a stored time ahead of the device's clock;
 * the hook flips to false as the window ends, with no other render asked for.
 *
 * Only the timers and the clock the hook reads are faked.
 */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EDIT_WINDOW_MS, editWindowOpen, useEditWindowOpen } from '../editWindow';

const STORED = '2026-12-05T10:00:00.000Z';
const storedAt = Date.parse(STORED);

describe('editWindowOpen', () => {
  it('is open at the stored time and at 15:00 exactly', () => {
    expect(editWindowOpen(STORED, storedAt)).toBe(true);
    expect(editWindowOpen(STORED, storedAt + EDIT_WINDOW_MS)).toBe(true);
  });

  it('is closed a millisecond after 15:00', () => {
    expect(editWindowOpen(STORED, storedAt + EDIT_WINDOW_MS + 1)).toBe(false);
  });

  it('counts a stored time ahead of the device clock as inside', () => {
    expect(editWindowOpen(STORED, storedAt - 5 * 60_000)).toBe(true);
  });

  it('counts a stored time it cannot read as outside', () => {
    expect(editWindowOpen('not a time', storedAt)).toBe(false);
  });
});

describe('useEditWindowOpen', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('is true inside the window and turns false as it ends', () => {
    vi.setSystemTime(storedAt + EDIT_WINDOW_MS - 1000);
    const { result } = renderHook(() => useEditWindowOpen(STORED, true));
    expect(result.current).toBe(true);

    act(() => {
      vi.advanceTimersByTime(999);
    });
    expect(result.current, 'still inside at 15:00 exactly').toBe(true);

    act(() => {
      vi.advanceTimersByTime(2);
    });
    expect(result.current, 'outside once 15:00 has passed').toBe(false);
  });

  it('for a stored time 30 days ahead, waits the longest a timer keeps, with no render before it', () => {
    vi.setSystemTime(storedAt - 30 * 24 * 60 * 60_000);
    let renders = 0;
    const { result } = renderHook(() => {
      renders += 1;
      return useEditWindowOpen(STORED, true);
    });
    const afterMount = renders;
    expect(result.current).toBe(true);

    act(() => {
      vi.advanceTimersByTime(2_147_483_646);
    });
    expect(renders, 'no render before the longest delay a timer keeps').toBe(afterMount);
    expect(vi.getTimerCount()).toBe(1);

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(renders, 'one render as it reads the clock again').toBe(afterMount + 1);
    expect(result.current, 'still inside: the stored time is still ahead').toBe(true);
    expect(vi.getTimerCount(), 'and it waits once more').toBe(1);
  });

  it('is false, with no timer, for a note past its window', () => {
    vi.setSystemTime(storedAt + EDIT_WINDOW_MS + 1);
    const { result } = renderHook(() => useEditWindowOpen(STORED, true));
    expect(result.current).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('is false, with no timer, while not enabled', () => {
    vi.setSystemTime(storedAt);
    const { result } = renderHook(() => useEditWindowOpen(STORED, false));
    expect(result.current).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('clears its timer when it unmounts', () => {
    vi.setSystemTime(storedAt);
    const { unmount } = renderHook(() => useEditWindowOpen(STORED, true));
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
