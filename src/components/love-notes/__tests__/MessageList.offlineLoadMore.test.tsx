/**
 * MessageList — older notes after an offline scroll (ticket 11, DW-620).
 *
 * Offline the store answers a load-more with no change at all, so a request
 * made offline must not count as asked. Back online, the list asks for the
 * older page itself when the reader is still near the top: at once, or when a
 * load in flight settles. It asks once: a later scroll at the same top, or
 * another load settling, asks for nothing more.
 *
 * Older notes saved on the device (`olderSaved`) join with no connection, so
 * offline the list still asks for them (ticket 12).
 *
 * The real component runs; TanStack Virtual's `useVirtualizer` is stood in for
 * by the kit's, and a scroll is an `onChange` report of the range.
 */
import { act, render, screen } from '@testing-library/react';
import type { HTMLAttributes, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useNetworkStatus } from '../../../hooks/useNetworkStatus';
import type { LoveNote } from '../../../types/models';
import { reportAtEnd, reportRange, resetThread, thread } from './threadListKit';

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children, ...props }: HTMLAttributes<HTMLDivElement> & { children?: ReactNode }) => (
      <div {...props}>{children}</div>
    ),
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

vi.mock('@tanstack/react-virtual', async () => (await import('./threadListKit')).virtualizerMock);

import { MessageList } from '../MessageList';

// Forty notes, so a view can start more than ten rows from the top
const notes: LoveNote[] = Array.from({ length: 40 }, (_, index) => ({
  id: String(index + 1),
  from_user_id: 'partner',
  to_user_id: 'me',
  content: `note ${index + 1}`,
  created_at: new Date(Date.UTC(2026, 8, 20, 10, 0, index)).toISOString(),
}));

/** The page an ask for older notes brings: ten notes from the minute before note 1. */
const olderPage: LoveNote[] = Array.from({ length: 10 }, (_, index) => ({
  id: `older-${index + 1}`,
  from_user_id: 'partner',
  to_user_id: 'me',
  content: `older note ${index + 1}`,
  created_at: new Date(Date.UTC(2026, 8, 20, 9, 59, index)).toISOString(),
}));

/** The network status as the list reads it, on screen for a test to wait on. */
function OnlineProbe() {
  const { isOnline } = useNetworkStatus();
  return <span data-testid="network">{isOnline ? 'online' : 'offline'}</span>;
}

function list(
  onLoadMore: () => void,
  isLoading = false,
  shown: LoveNote[] = notes,
  olderSaved = false
) {
  return (
    <>
      <OnlineProbe />
      <MessageList
        notes={shown}
        currentUserId="me"
        partnerName="Partner"
        userName="Me"
        isLoading={isLoading}
        hasMore
        olderSaved={olderSaved}
        onLoadMore={onLoadMore}
      />
    </>
  );
}

let online = true;

/** The connection returns, and the network status settles after its debounce. */
async function comeBackOnline() {
  online = true;
  await act(async () => {
    window.dispatchEvent(new Event('online'));
    await vi.runAllTimersAsync();
  });
  expect(screen.getByTestId('network')).toHaveTextContent('online');
}

beforeEach(() => {
  vi.useFakeTimers();
  resetThread();
  online = true;
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('MessageList load-more across a reconnect', () => {
  it('asks for nothing offline, and for the older page once in all across the reconnect and the next scroll', async () => {
    online = false;
    const onLoadMore = vi.fn();
    const { rerender } = render(list(onLoadMore));
    reportAtEnd(true);

    // The reader reached the top offline: no load, and a further scroll
    // offline asks for nothing either.
    reportRange(0);
    rerender(list(onLoadMore));
    reportRange(1);
    expect(screen.getByTestId('network')).toHaveTextContent('offline');
    expect(onLoadMore).not.toHaveBeenCalled();

    // Back online: the network status settles after its debounce.
    await comeBackOnline();
    // The next scroll up.
    reportRange(0);

    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('back online near the top, asks for the older page with no scroll', async () => {
    online = false;
    const onLoadMore = vi.fn();
    render(list(onLoadMore));
    reportAtEnd(true);
    reportRange(4);
    expect(screen.getByTestId('network')).toHaveTextContent('offline');
    expect(onLoadMore).not.toHaveBeenCalled();

    await comeBackOnline();

    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('back online far from the top, asks for nothing until the reader scrolls up', async () => {
    online = false;
    const onLoadMore = vi.fn();
    render(list(onLoadMore));
    reportAtEnd(true);
    reportRange(30);

    // The status has settled online (checked in `comeBackOnline`) before the
    // list is checked to have asked for nothing.
    await comeBackOnline();
    expect(onLoadMore).not.toHaveBeenCalled();

    reportRange(4);
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('back online while a load is in flight, asks once when it settles and not when a later load does, even one that brings an older page', async () => {
    online = false;
    const onLoadMore = vi.fn();
    const { rerender } = render(list(onLoadMore));
    reportAtEnd(true);
    reportRange(4);

    // The reconnect's refresh is still loading when the status settles online
    rerender(list(onLoadMore, true));
    await comeBackOnline();
    expect(onLoadMore).not.toHaveBeenCalled();

    rerender(list(onLoadMore));
    expect(onLoadMore).toHaveBeenCalledTimes(1);

    // Another load settling asks for nothing: the reader has not scrolled
    rerender(list(onLoadMore, true));
    rerender(list(onLoadMore));
    expect(onLoadMore).toHaveBeenCalledTimes(1);

    // Nor does the load that brings the page asked for. The thread then starts
    // at a note no page was asked from, so only the reconnect's ask being made
    // once stops a second one. The list took the page (its ten notes now head
    // its rows) before it is checked to have asked for nothing more.
    const countBefore = thread.options?.count ?? 0;
    rerender(list(onLoadMore, true));
    rerender(list(onLoadMore, false, [...olderPage, ...notes]));
    expect(thread.options?.count).toBe(countBefore + olderPage.length);
    expect(thread.options?.getItemKey(0)).toBe('older-1');
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('offline with older notes saved on the device, asks for them at the top', () => {
    online = false;
    const onLoadMore = vi.fn();
    render(list(onLoadMore, false, notes, true));
    reportAtEnd(true);
    expect(screen.getByTestId('network')).toHaveTextContent('offline');

    reportRange(0);

    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('offline with no older notes saved on the device, asks for nothing at the top', () => {
    online = false;
    const onLoadMore = vi.fn();
    render(list(onLoadMore, false, notes, false));
    reportAtEnd(true);
    expect(screen.getByTestId('network')).toHaveTextContent('offline');

    reportRange(0);

    expect(onLoadMore).not.toHaveBeenCalled();
  });

  it('online, loads the older page as before', () => {
    const onLoadMore = vi.fn();
    render(list(onLoadMore));
    reportAtEnd(true);
    reportRange(0);
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });
});
